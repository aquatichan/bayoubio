// GENERATED from src/lib.js by src/build.mjs. Do not edit.
(function () {
// BayouBio core math — pure functions, unit-tested in test/lib.test.js
const BBOX = { lonMin: -95.9, lonMax: -95.0, latMin: 29.5, latMax: 30.1 };
const CELL = 0.05; // degrees, ~5 km

function haversineKm(a, b) {
  const R = 6371, rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad, dLon = (b.lon - a.lon) * rad;
  const h = Math.sin(dLat / 2) ** 2 +
    Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

const KM_PER_DEG = { lon: 96.5, lat: 110.9 }; // near Houston

// Nearest point to p on segment a-b (local equirectangular approx — fine at city scale)
function nearestOnSegment(p, a, b) {
  const { lon: kx, lat: ky } = KM_PER_DEG;
  const px = p.lon * kx, py = p.lat * ky;
  const ax = a.lon * kx, ay = a.lat * ky, bx = b.lon * kx, by = b.lat * ky;
  const dx = bx - ax, dy = by - ay;
  const t = dx === 0 && dy === 0 ? 0 :
    Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy)));
  return { lon: (ax + t * dx) / kx, lat: (ay + t * dy) / ky, km: Math.hypot(px - (ax + t * dx), py - (ay + t * dy)) };
}
const distToSegmentKm = (p, a, b) => nearestOnSegment(p, a, b).km;

// Hand-digitized APPROXIMATE bayou centerline proxy (not authoritative hydrography).
// Endpoints eyeballed from general Houston geography; labeled as proxy everywhere.
const BAYOU_PROXY = [
  [{ lon: -95.75, lat: 29.78 }, { lon: -95.37, lat: 29.76 }], // Buffalo Bayou W
  [{ lon: -95.37, lat: 29.76 }, { lon: -95.28, lat: 29.73 }], // Buffalo Bayou E / ship channel
  [{ lon: -95.55, lat: 29.85 }, { lon: -95.37, lat: 29.77 }], // White Oak Bayou
  [{ lon: -95.65, lat: 29.68 }, { lon: -95.35, lat: 29.71 }], // Brays Bayou
  [{ lon: -95.55, lat: 29.62 }, { lon: -95.30, lat: 29.68 }], // Sims Bayou
  [{ lon: -95.65, lat: 29.95 }, { lon: -95.25, lat: 29.82 }], // Greens Bayou
  [{ lon: -95.15, lat: 29.60 }, { lon: -95.05, lat: 29.55 }], // Armand Bayou
  [{ lon: -95.45, lat: 29.52 }, { lon: -95.08, lat: 29.55 }], // Clear Creek
  [{ lon: -95.35, lat: 30.05 }, { lon: -95.15, lat: 29.85 }], // San Jacinto R / Lake Houston
  [{ lon: -95.05, lat: 29.95 }, { lon: -95.02, lat: 29.75 }], // Cedar Bayou
];
const DOWNTOWN = { lon: -95.37, lat: 29.76 }; // observer-effort proxy anchor

function nearestOnBayou(p) {
  return BAYOU_PROXY.map(([a, b]) => nearestOnSegment(p, a, b))
    .reduce((best, q) => q.km < best.km ? q : best);
}

function cellFeatures(lon, lat) {
  const p = { lon, lat };
  const distWaterKm = Math.min(...BAYOU_PROXY.map(([a, b]) => distToSegmentKm(p, a, b)));
  const distDowntownKm = haversineKm(p, DOWNTOWN);
  return {
    distWaterKm, distDowntownKm,
    waterProximity: Math.exp(-distWaterKm / 3),      // habitat suitability decays fast from water
    effortProximity: Math.exp(-distDowntownKm / 15), // observer-effort proxy decay
    lat, lon,
  };
}
const FEATURES = ['distWaterKm', 'waterProximity', 'distDowntownKm', 'effortProximity', 'lat', 'lon'];

function makeGrid() {
  const cells = [];
  const nx = Math.round((BBOX.lonMax - BBOX.lonMin) / CELL);
  const ny = Math.round((BBOX.latMax - BBOX.latMin) / CELL);
  for (let iy = 0; iy < ny; iy++) for (let ix = 0; ix < nx; ix++) {
    const lon = BBOX.lonMin + (ix + 0.5) * CELL;
    const lat = BBOX.latMin + (iy + 0.5) * CELL;
    cells.push({ ix, iy, lon, lat, ...cellFeatures(lon, lat) });
  }
  return cells;
}
function cellIndex(lon, lat) {
  const nx = Math.round((BBOX.lonMax - BBOX.lonMin) / CELL);
  const ix = Math.floor((lon - BBOX.lonMin) / CELL);
  const iy = Math.floor((lat - BBOX.latMin) / CELL);
  if (ix < 0 || iy < 0 || ix >= nx || iy >= Math.round((BBOX.latMax - BBOX.latMin) / CELL)) return -1;
  return iy * nx + ix;
}

// Spatial block fold: 3x3-cell blocks (~15 km), 3 folds — neighbouring cells
// share a fold, which reduces (does not remove) proximity leakage.
// size/ox/oy move the blocks for the robustness sweep; defaults are the headline blocking.
function blockFold(cell, { size = 3, ox = 0, oy = 0 } = {}) {
  const bx = Math.floor((cell.ix + ox) / size), by = Math.floor((cell.iy + oy) / size);
  return (bx + 2 * by) % 3;
}

function auc(scores, labels) {
  const pos = scores.filter((_, i) => labels[i] === 1);
  const neg = scores.filter((_, i) => labels[i] === 0);
  if (!pos.length || !neg.length) return NaN;
  let wins = 0;
  for (const p of pos) for (const n of neg) wins += p > n ? 1 : p === n ? 0.5 : 0;
  return wins / (pos.length * neg.length);
}

// Logistic regression, standardized features, L2, full-batch gradient descent.
function trainLogistic(rows, labels, { l2 = 1.0, iters = 800, lr = 0.3 } = {}) {
  const d = rows[0].length;
  const mean = Array(d).fill(0), sd = Array(d).fill(0);
  rows.forEach(r => r.forEach((v, j) => mean[j] += v / rows.length));
  rows.forEach(r => r.forEach((v, j) => sd[j] += (v - mean[j]) ** 2 / rows.length));
  sd.forEach((v, j) => sd[j] = Math.sqrt(v) || 1);
  const X = rows.map(r => r.map((v, j) => (v - mean[j]) / sd[j]));
  let w = Array(d).fill(0), b = 0;
  for (let it = 0; it < iters; it++) {
    const gw = Array(d).fill(0); let gb = 0;
    X.forEach((x, i) => {
      const z = b + x.reduce((s, v, j) => s + v * w[j], 0);
      const p = 1 / (1 + Math.exp(-z));
      const e = p - labels[i];
      x.forEach((v, j) => gw[j] += e * v / rows.length);
      gb += e / rows.length;
    });
    w = w.map((v, j) => v - lr * (gw[j] + l2 * v / rows.length));
    b -= lr * gb;
  }
  return { w, b, mean, sd };
}
function predict(model, row) {
  const z = model.b + row.reduce((s, v, j) => s + ((v - model.mean[j]) / model.sd[j]) * model.w[j], 0);
  return 1 / (1 + Math.exp(-z));
}

function calibrationBins(probs, labels, bins = 5) {
  const out = [];
  for (let k = 0; k < bins; k++) {
    const lo = k / bins, hi = (k + 1) / bins;
    const idx = probs.map((p, i) => i).filter(i =>
      probs[i] >= lo && (k === bins - 1 ? probs[i] <= hi : probs[i] < hi));
    out.push({
      lo, hi, n: idx.length,
      meanPred: idx.length ? idx.reduce((s, i) => s + probs[i], 0) / idx.length : null,
      observedRate: idx.length ? idx.reduce((s, i) => s + labels[i], 0) / idx.length : null,
    });
  }
  return out;
}

// Three-state verdict. Abstain = model should not be trusted for this cell yet.
function verdict(p, uncertainty) {
  if (abstainReason(p, uncertainty)) return 'abstain';
  if (p >= 0.6) return 'survey-first';
  if (p <= 0.25) return 'lower-priority';
  return 'monitor';
}

// Which abstention rule fired: 'spread' (resamples disagree), 'coinflip'
// (mid likelihood and shaky), or null (not abstaining).
function abstainReason(p, uncertainty) {
  if (uncertainty > 0.15) return 'spread';
  if (p >= 0.35 && p <= 0.65 && uncertainty > 0.08) return 'coinflip';
  return null;
}

// A visit to a cell that already has records discovers nothing.
// The simple rule shown beside the model's plan: the same eligible cells, nearest a drawn bayou first.
function nearWaterPlan(cells, { budget = 12, excludes = [], includeAbstain = false } = {}) {
  const out = new Set(excludes);
  return planPool(cells, { includeAbstain }).filter(c => !out.has(cellId(c)))
    .sort((a, b) => a.distWaterKm - b.distWaterKm).slice(0, budget);
}

const isDiscoveryEligible = c => c.count === 0 && c.verdict !== 'abstain';

const cellId = c => c.iy * Math.round((BBOX.lonMax - BBOX.lonMin) / CELL) + c.ix;

function planCsv(stops) {
  return ['# BayouBio survey plan. Model estimate of recorded-presence likelihood (not occupancy) from presence-only GBIF data. An unrecorded cell may be unsurveyed. Bayou distance uses a hand-drawn proxy; cell centres are not checked for access.',
    'visit,priority_rank,lat,lon,recorded_presence_likelihood,bootstrap_sd,verdict,locked,km_to_bayou_proxy',
    ...stops.map((c, i) => [i + 1, c.rank ?? i + 1, c.lat.toFixed(3), c.lon.toFixed(3), c.p.toFixed(3), c.uncertainty.toFixed(3),
      c.verdict ?? '', c.locked ? 'yes' : 'no', c.distWaterKm.toFixed(1)].join(',')),
  ].join('\n') + '\n';
}

// Rank cells under a fixed visit budget by p discounted by uncertainty.
// `eligible` restricts the pool (BayouBio's discovery plan: unrecorded,
// non-abstain cells only — sending a crew to a cell with 37 records
// already in it discovers nothing). Random/coverage baselines are
// computed over the eligible pool, not all cells.
function rankBudget(cells, budget, eligible = () => true) {
  const pool = cells.filter(eligible);
  const ranked = [...pool].sort((a, b) =>
    (b.p * (1 - b.uncertainty)) - (a.p * (1 - a.uncertainty)));
  const top = ranked.slice(0, budget);
  const totalP = pool.reduce((s, c) => s + c.p, 0);
  return {
    top,
    eligibleCount: pool.length,
    expectedDetections: top.reduce((s, c) => s + c.p, 0),
    coverageShare: totalP ? top.reduce((s, c) => s + c.p, 0) / totalP : 0,
    randomExpected: pool.length ? budget * (totalP / pool.length) : 0,
  };
}

// ---- planning on top of the verified ranking (nothing above is re-fitted) ----
const score = c => c.p * (1 - c.uncertainty);

// Cells a plan may use. includeAbstain is a counterfactual: it lets the plan
// use cells the model said not to trust.
function planPool(cells, { excludes = [], includeAbstain = false } = {}) {
  const out = new Set(excludes);
  return cells.filter(c => (includeAbstain ? c.count === 0 : isDiscoveryEligible(c)) && !out.has(cellId(c)));
}

// Locked cells go in first, the ranking fills the rest of the budget.
function planFor(cells, { budget = 12, locks = [], excludes = [], includeAbstain = false } = {}) {
  const pool = planPool(cells, { excludes, includeAbstain });
  const want = new Set(locks);
  const locked = pool.filter(c => want.has(cellId(c))).sort((a, b) => score(b) - score(a));
  const kept = locked.slice(0, budget);
  const rest = rankBudget(pool.filter(c => !want.has(cellId(c))), budget - kept.length).top;
  const stops = [...kept, ...rest].sort((a, b) => score(b) - score(a))
    .map((c, i) => ({ ...c, rank: i + 1, locked: want.has(cellId(c)) }));
  const total = pool.reduce((s, c) => s + c.p, 0);
  return {
    stops,
    eligibleCount: pool.length,
    expectedDetections: stops.reduce((s, c) => s + c.p, 0),
    randomExpected: pool.length ? Math.min(budget, pool.length) * total / pool.length : 0,
    locksLeftOut: locked.length - kept.length,
  };
}

// Model-internal expectation for every budget from 0 to the whole pool.
function expectedCurve(cells, opts = {}) {
  const size = planPool(cells, opts).length;
  return Array.from({ length: size + 1 }, (_, n) => {
    const r = planFor(cells, { ...opts, budget: n });
    return { n, expected: r.expectedDetections, random: r.randomExpected };
  });
}

// A short straight-line visiting order (nearest neighbour, then 2-opt), starting
// at the stop nearest downtown. It is not a road route.
function routeOrder(stops) {
  if (stops.length < 3) return [...stops];
  const rest = [...stops];
  const nearest = from => rest.reduce((best, c, i) => haversineKm(from, c) < haversineKm(from, rest[best]) ? i : best, 0);
  const path = rest.splice(nearest(DOWNTOWN), 1);
  while (rest.length) path.push(...rest.splice(nearest(path[path.length - 1]), 1));
  for (let better = true; better;) {
    better = false;
    for (let i = 1; i < path.length - 1; i++) for (let j = i + 1; j < path.length; j++) {
      const a = path[i - 1], b = path[i], c = path[j], d = path[j + 1];
      const now = haversineKm(a, b) + (d ? haversineKm(c, d) : 0);
      const then = haversineKm(a, c) + (d ? haversineKm(b, d) : 0);
      if (then < now - 1e-9) { path.splice(i, j - i + 1, ...path.slice(i, j + 1).reverse()); better = true; }
    }
  }
  return path;
}
const routeKm = path => path.reduce((s, c, i) => i ? s + haversineKm(path[i - 1], c) : 0, 0);

// Each feature group's push on the log-odds, from the fitted model's own weights.
const FEATURE_GROUPS = [
  { name: 'Distance to a hand-drawn bayou line', features: ['distWaterKm', 'waterProximity'] },
  { name: 'Distance from downtown (observer effort)', features: ['distDowntownKm', 'effortProximity'] },
  { name: 'Position on the map', features: ['lat', 'lon'] },
];
function contributions(model, cell) {
  const x = cellFeatures(cell.lon, cell.lat);
  const push = f => { const j = FEATURES.indexOf(f); return (x[f] - model.mean[j]) / model.sd[j] * model.w[j]; };
  return { base: model.b, groups: FEATURE_GROUPS.map(g => ({ name: g.name, push: g.features.reduce((s, f) => s + push(f), 0) })) };
}
window.BAYOU = { BBOX, CELL, haversineKm, KM_PER_DEG, nearestOnSegment, distToSegmentKm, BAYOU_PROXY, DOWNTOWN, nearestOnBayou, cellFeatures, FEATURES, makeGrid, cellIndex, blockFold, auc, trainLogistic, predict, calibrationBins, verdict, abstainReason, nearWaterPlan, isDiscoveryEligible, cellId, planCsv, rankBudget, planPool, planFor, expectedCurve, routeOrder, routeKm, FEATURE_GROUPS, contributions };
})();
