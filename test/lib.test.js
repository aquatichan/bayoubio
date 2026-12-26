import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { auc, trainLogistic, predict, calibrationBins, verdict, rankBudget,
         makeGrid, cellIndex, blockFold, distToSegmentKm,
         abstainReason, isDiscoveryEligible, nearestOnBayou, cellFeatures, planCsv,
         cellId, planPool, planFor, nearWaterPlan, expectedCurve, routeOrder, routeKm, contributions } from '../src/lib.js';
import { toBrowser } from '../src/browser.js';

test('auc: perfect, reversed, tied, single-class', () => {
  assert.equal(auc([0.9, 0.8, 0.1, 0.2], [1, 1, 0, 0]), 1);
  assert.equal(auc([0.1, 0.2, 0.9, 0.8], [1, 1, 0, 0]), 0);
  assert.equal(auc([0.5, 0.5], [1, 0]), 0.5);
  assert.ok(Number.isNaN(auc([0.5], [1])));
});

test('logistic regression separates a linearly separable toy set', () => {
  const rows = [[0], [1], [2], [8], [9], [10]];
  const labels = [0, 0, 0, 1, 1, 1];
  const m = trainLogistic(rows, labels);
  assert.ok(predict(m, [10]) > 0.8);
  assert.ok(predict(m, [0]) < 0.2);
  assert.equal(auc(rows.map(r => predict(m, r)), labels), 1);
});

test('spatial blocks: neighbours share a fold, all 3 folds used', () => {
  const cells = makeGrid();
  assert.equal(cells.length, 216);
  const folds = new Set(cells.map(blockFold));
  assert.deepEqual([...folds].sort(), [0, 1, 2]);
  const a = cells.find(c => c.ix === 4 && c.iy === 4);
  const b = cells.find(c => c.ix === 5 && c.iy === 4); // same 3x3 block
  assert.equal(blockFold(a), blockFold(b));
});

test('cellIndex maps bbox corners and rejects outside', () => {
  assert.equal(cellIndex(-95.9, 29.5), 0);
  assert.ok(cellIndex(-95.01, 30.09) >= 0);
  assert.equal(cellIndex(-96.5, 29.7), -1);
  assert.equal(cellIndex(-95.4, 31.0), -1);
});

test('distance to segment: on-segment ~0, perpendicular sane', () => {
  const a = { lon: -95.5, lat: 29.7 }, b = { lon: -95.3, lat: 29.7 };
  assert.ok(distToSegmentKm({ lon: -95.4, lat: 29.7 }, a, b) < 0.01);
  const d = distToSegmentKm({ lon: -95.4, lat: 29.8 }, a, b); // 0.1 deg lat ~ 11.1 km
  assert.ok(d > 10 && d < 12);
});

test('calibration bins count every cell once', () => {
  const probs = [0.05, 0.15, 0.35, 0.55, 0.75, 0.95, 1.0];
  const bins = calibrationBins(probs, [0, 0, 1, 0, 1, 1, 1]);
  assert.equal(bins.reduce((s, b) => s + b.n, 0), probs.length);
  assert.equal(bins[4].observedRate, 1);
});

test('three-state verdict incl. abstention', () => {
  assert.equal(verdict(0.9, 0.02), 'survey-first');
  assert.equal(verdict(0.1, 0.02), 'lower-priority');
  assert.equal(verdict(0.5, 0.02), 'monitor');
  assert.equal(verdict(0.9, 0.20), 'abstain');   // high uncertainty overrides high p
  assert.equal(verdict(0.5, 0.10), 'abstain');   // mid p + shaky = abstain
});

test('ranking respects budget and expected-coverage math', () => {
  const cells = [
    { p: 0.9, uncertainty: 0 }, { p: 0.8, uncertainty: 0 },
    { p: 0.1, uncertainty: 0 }, { p: 0.0, uncertainty: 0 },
  ];
  const r = rankBudget(cells, 2);
  assert.equal(r.top.length, 2);
  assert.ok(Math.abs(r.expectedDetections - 1.7) < 1e-9);
  assert.ok(Math.abs(r.coverageShare - 1.7 / 1.8) < 1e-9);
  assert.ok(Math.abs(r.randomExpected - 0.9) < 1e-9);
  // uncertainty discount can demote a higher-p cell
  const r2 = rankBudget([{ p: 0.9, uncertainty: 0.5 }, { p: 0.6, uncertainty: 0 }], 1);
  assert.equal(r2.top[0].p, 0.6);
});

test('ranking eligibility: discovery pool excludes recorded/abstain cells', () => {
  const cells = [
    { p: 0.95, uncertainty: 0, count: 37, verdict: 'survey-first' }, // already known
    { p: 0.90, uncertainty: 0, count: 0, verdict: 'abstain' },        // too uncertain
    { p: 0.70, uncertainty: 0, count: 0, verdict: 'survey-first' },
    { p: 0.60, uncertainty: 0, count: 0, verdict: 'monitor' },
  ];
  const r = rankBudget(cells, 2, c => c.count === 0 && c.verdict !== 'abstain');
  assert.equal(r.eligibleCount, 2);
  assert.deepEqual(r.top.map(c => c.p), [0.70, 0.60]);
  assert.ok(Math.abs(r.randomExpected - 1.3) < 1e-9); // pool mean, not all-cell mean
});

test('results.json: real-data provenance + honest validation fields', () => {
  const r = JSON.parse(readFileSync(new URL('../data/results.json', import.meta.url), 'utf8'));
  assert.match(r.source, /GBIF/);
  assert.match(r.query, /api\.gbif|scientificName/);
  assert.equal(r.species.eichhornia.gbifCount, 336);
  assert.equal(r.species.salvinia.gbifCount, 41);
  assert.equal(r.species.triadica.gbifCount, 2951);
  assert.ok(r.aquatic.aucModelMean > r.aquatic.aucWaterMean);
  assert.ok(r.aquatic.aucModelMean > r.aquatic.aucDensityMean);
  assert.equal(r.aquatic.ranking.top.length, r.aquatic.budget);
  assert.equal(r.aquatic.ranking.eligibleCells, 81);
  assert.ok(r.aquatic.ranking.top.every(c => c.records === 0 && c.verdict !== 'abstain'));
  assert.equal(r.aquatic.ranking.oofCaptureDensity, 8); // OOF-trained baseline, no fold-0 leakage
  const v = Object.values(r.aquatic.verdictCounts).reduce((s, n) => s + n, 0);
  assert.equal(v, 216);
});

test('labeling: docs carry AI disclosure and presence-only caveat, README the team size', () => {
  const readme = readFileSync(new URL('../README.md', import.meta.url), 'utf8');
  const writeup = readFileSync(new URL('../writeup.md', import.meta.url), 'utf8');
  assert.match(readme, /team/i);
  for (const doc of [readme, writeup]) {
    assert.match(doc, /AI disclosure/i);
    assert.match(doc, /presence-only/i);
    assert.match(doc, /GBIF/);
  }
  assert.match(readme, /teams of up to four/);
});

test('abstain reason names the rule that fired', () => {
  assert.equal(abstainReason(0.9, 0.20), 'spread');
  assert.equal(abstainReason(0.5, 0.10), 'coinflip');
  assert.equal(abstainReason(0.9, 0.02), null);
  // abstainReason and verdict can never disagree
  for (let p = 0; p <= 1; p += 0.01) for (let u = 0; u <= 0.3; u += 0.005)
    assert.equal(abstainReason(p, u) !== null, verdict(p, u) === 'abstain');
});

test('discovery eligibility: unrecorded and not abstain', () => {
  assert.equal(isDiscoveryEligible({ count: 0, verdict: 'monitor' }), true);
  assert.equal(isDiscoveryEligible({ count: 2, verdict: 'survey-first' }), false);
  assert.equal(isDiscoveryEligible({ count: 0, verdict: 'abstain' }), false);
});

test('nearest bayou point agrees with the distance feature', () => {
  const p = { lon: -95.775, lat: 29.775 };
  const q = nearestOnBayou(p);
  const km = Math.hypot((p.lon - q.lon) * 96.5, (p.lat - q.lat) * 110.9);
  assert.ok(Math.abs(km - cellFeatures(p.lon, p.lat).distWaterKm) < 1e-9);
});

test('plan CSV: header, one row per stop, caveat travels with the file', () => {
  const csv = planCsv([{ lat: 29.775, lon: -95.775, p: 0.739, uncertainty: 0.081, distWaterKm: 2.47, rank: 3, verdict: 'survey-first', locked: true }]);
  const lines = csv.trim().split('\n');
  assert.match(lines[0], /^# .*recorded-presence.*not occupancy.*unsurveyed.*proxy/);
  assert.equal(lines[1], 'visit,priority_rank,lat,lon,recorded_presence_likelihood,bootstrap_sd,verdict,locked,km_to_bayou_proxy');
  assert.equal(lines[2], '1,3,29.775,-95.775,0.739,0.081,survey-first,yes,2.5');
  assert.equal(planCsv([]).trim().split('\n').length, 2); // empty plan: caveat + header only
});

const results = () => JSON.parse(readFileSync(new URL('../data/results.json', import.meta.url), 'utf8'));

test('browser ranking on shipped data.js reproduces the build ranking', () => {
  const w = {};
  new Function('window', readFileSync(new URL('../data.js', import.meta.url), 'utf8'))(w);
  new Function('window', readFileSync(new URL('../lib.browser.js', import.meta.url), 'utf8'))(w);
  const A = w.RESULTS.aquatic;
  const r = w.BAYOU.rankBudget(A.cells, 12, w.BAYOU.isDiscoveryEligible);
  assert.equal(r.eligibleCount, 81);
  assert.equal(r.expectedDetections.toFixed(2), '7.66');
  assert.equal(r.randomExpected.toFixed(2), '5.23');
  assert.deepEqual(r.top.map(c => [+c.lat.toFixed(3), +c.lon.toFixed(3)]), A.ranking.top.map(c => [c.lat, c.lon]));
  // end state: visiting every eligible cell, ranking cannot beat random
  const all = w.BAYOU.rankBudget(A.cells, 81, w.BAYOU.isDiscoveryEligible);
  assert.ok(Math.abs(all.expectedDetections - all.randomExpected) < 1e-9);
});

test('lib.browser.js is generated from src/lib.js and not stale', () => {
  const src = readFileSync(new URL('../src/lib.js', import.meta.url), 'utf8');
  assert.equal(readFileSync(new URL('../lib.browser.js', import.meta.url), 'utf8'), toBrowser(src));
});

test('headline facts are unchanged by the rebuild', () => {
  const r = results(), A = r.aquatic;
  assert.equal(A.recordsUsed, 1100);
  assert.equal(A.totalCells, 216);
  assert.equal(A.presenceCells, 106);
  assert.equal(A.aucModelMean.toFixed(3), '0.638');
  assert.equal(A.aucWaterMean.toFixed(3), '0.579');
  assert.equal(A.aucDensityMean.toFixed(3), '0.563');
  assert.deepEqual([A.ranking.oofCaptureModel, A.ranking.oofCaptureWater, A.ranking.oofCaptureDensity], [7, 9, 8]);
});

test('per-species cell counts add up to the pooled count', () => {
  for (const c of results().aquatic.cells)
    assert.equal(c.species.hyacinth + c.species.salvinia + c.species.snail, c.count);
});

test('robustness and ablation figures quoted in the app', () => {
  const x = results().robustness;
  assert.equal(x.blockings.length, 29);
  assert.equal(x.beatsWater, 27);
  assert.equal(x.beatsDensity, 19);
  assert.equal(x.beatsDowntown, 9);
  assert.equal(x.modelAllLayouts.toFixed(3), '0.616');
  assert.equal(x.downtownAllLayouts.toFixed(3), '0.634');
  assert.equal(x.distanceFromDowntownOnly.toFixed(3), '0.604');
  assert.equal(x.withoutDowntown.toFixed(3), '0.603');
});

test('the written results match the build', () => {
  const r = results(), A = r.aquatic, x = r.robustness;
  for (const file of ['../writeup.md', '../demo.md', '../README.md']) {
    const doc = readFileSync(new URL(file, import.meta.url), 'utf8');
    for (const v of [A.aucModelMean.toFixed(3), A.aucWaterMean.toFixed(3), A.aucDensityMean.toFixed(3),
      A.ranking.expectedDetections.toFixed(2), A.ranking.randomExpected.toFixed(2),
      x.distanceFromDowntownOnly.toFixed(3), x.modelAllLayouts.toFixed(3), x.downtownAllLayouts.toFixed(3), `${r.tallow.presenceCells} of ${r.tallow.totalCells}`,
      String(x.beatsWater), String(x.beatsDensity)]) assert.ok(doc.includes(v), `${file}: ${v}`);
  }
});

test('salvinia is clustered in one cell', () => {
  const cells = results().aquatic.cells;
  assert.equal(Math.max(...cells.map(c => c.species.salvinia)), 37);
});

// ---- planner, route, explanations, state ----
const aq = () => results().aquatic;
const ids = list => list.map(cellId);

test('planFor with no locks is the verified ranking: 7.66 vs 5.23 over 81 cells', () => {
  const A = aq(), p = planFor(A.cells, { budget: 12 });
  assert.equal(p.eligibleCount, 81);
  assert.equal(p.expectedDetections.toFixed(2), '7.66');
  assert.equal(p.randomExpected.toFixed(2), '5.23');
  assert.deepEqual(p.stops.map(c => [+c.lat.toFixed(3), +c.lon.toFixed(3)]), A.ranking.top.map(c => [c.lat, c.lon]));
  assert.deepEqual(p.stops.map(c => c.rank), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
});

test('locks go in, exclusions stay out, recorded cells can never be locked in', () => {
  const cells = aq().cells;
  const pool = planPool(cells);
  const weakest = cellId([...pool].sort((a, b) => a.p - b.p)[0]);
  const best = cellId(planFor(cells).stops[0]);
  const recorded = cellId(cells.find(c => c.count > 0));
  const p = planFor(cells, { budget: 12, locks: [weakest, recorded], excludes: [best] });
  assert.equal(p.stops.length, 12);
  assert.ok(ids(p.stops).includes(weakest));
  assert.ok(!ids(p.stops).includes(best));
  assert.ok(!ids(p.stops).includes(recorded));
  assert.equal(p.eligibleCount, 80);
  assert.ok(p.expectedDetections < planFor(cells).expectedDetections);
});

test('more locks than budget: the plan keeps the budget and says how many are left out', () => {
  const cells = aq().cells, locks = ids(planPool(cells).slice(0, 6));
  const p = planFor(cells, { budget: 4, locks });
  assert.equal(p.stops.length, 4);
  assert.equal(p.locksLeftOut, 2);
});

test('allowing abstain cells widens the pool from 81 to 110', () => {
  const cells = aq().cells;
  assert.equal(planPool(cells).length, 81);
  assert.equal(planPool(cells, { includeAbstain: true }).length, 110);
  assert.equal(planFor([], { budget: 12 }).stops.length, 0);
  assert.equal(planFor([], { budget: 12 }).randomExpected, 0);
});

test('expected curve: starts at zero, never falls, meets random when every cell is visited', () => {
  const curve = expectedCurve(aq().cells);
  assert.equal(curve.length, 82);
  assert.equal(curve[0].expected, 0);
  for (let n = 1; n < curve.length; n++) assert.ok(curve[n].expected >= curve[n - 1].expected);
  assert.equal(curve[12].expected.toFixed(2), '7.66');
  assert.ok(Math.abs(curve[81].expected - curve[81].random) < 1e-9);
});

test('route: visits every stop once and is no longer than rank order', () => {
  const stops = planFor(aq().cells, { budget: 24 }).stops;
  const path = routeOrder(stops);
  assert.deepEqual(ids(path).sort((a, b) => a - b), ids(stops).sort((a, b) => a - b));
  assert.ok(routeKm(path) <= routeKm(stops));
  assert.deepEqual(routeOrder([]), []);
  assert.equal(routeKm(stops.slice(0, 1)), 0);
});

test('feature contributions add back up to each cell likelihood', () => {
  const A = aq();
  for (const c of A.cells) {
    const { base, groups } = contributions(A.model, c);
    const p = 1 / (1 + Math.exp(-(base + groups.reduce((s, g) => s + g.push, 0))));
    assert.ok(Math.abs(p - c.p) < 1e-5);
  }
});

test('shipped bootstrap replicates reproduce every cell spread', () => {
  const w = {};
  new Function('window', readFileSync(new URL('../boot.js', import.meta.url), 'utf8'))(w);
  assert.equal(w.BOOT.length, 216);
  for (const c of aq().cells) {
    const runs = w.BOOT[cellId(c)], mu = runs.reduce((s, v) => s + v, 0) / runs.length;
    assert.equal(runs.length, 60);
    assert.ok(Math.abs(Math.sqrt(runs.reduce((s, v) => s + (v - mu) ** 2, 0) / runs.length) - c.uncertainty) < 0.002);
  }
});

test('the 12 cells shown for each method reproduce the 7 / 9 / 8 capture', () => {
  const A = aq(), byId = new Map(A.cells.map(c => [cellId(c), c]));
  const hits = k => A.captureCells[k].filter(i => byId.get(i).y).length;
  assert.deepEqual(['model', 'water', 'density'].map(hits), [7, 9, 8]);
  assert.ok(Math.abs(auc(A.cells.map(c => c.oof), A.cells.map(c => c.y)) - A.aucOofPooled) < 1e-4);
});

test('near-water comparison: 6 of 12 shared; agreement did not beat either method on hidden areas', () => {
  const A = aq(), byId = new Map(A.cells.map(c => [cellId(c), c]));
  const model = ids(planFor(A.cells, { budget: 12 }).stops), near = ids(nearWaterPlan(A.cells, { budget: 12 }));
  assert.equal(model.filter(i => near.includes(i)).length, 6);
  const agreed = A.captureCells.model.filter(i => A.captureCells.water.includes(i));
  assert.deepEqual([agreed.length, agreed.filter(i => byId.get(i).y).length], [5, 3]);
});

test('saved state is treated as untrusted and clamped', () => {
  const w = {};
  new Function('window', readFileSync(new URL('../src/store.js', import.meta.url), 'utf8'))(w);
  const { clean } = w.BB.store;
  assert.equal(clean(null).budget, 12);
  assert.equal(clean('junk').species, 'all');
  assert.equal(clean({ budget: 999 }).budget, 24);
  assert.equal(clean({ budget: -3 }).budget, 4);
  assert.equal(clean({ species: 'tallow' }).species, 'all');
  assert.deepEqual(clean({ locks: [1, 1, 500, 'x', 2], excludes: [2] }).locks, [1]);
  assert.equal(clean({ selected: 216 }).selected, null);
  assert.equal(clean({ includeAbstain: 'yes' }).includeAbstain, false);
});

// ---- what the app and the submission are allowed to say ----
const read = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const UI = ['index.html', 'src/tour.js', 'src/main.js', ...['dom', 'model', 'map', 'dossier'].map(n => `src/components/${n}.js`),
  ...['mission', 'map', 'plan', 'proof', 'uncertainty', 'method', 'export'].map(n => `src/pages/${n}.js`)];
// Required negations and the two paper titles may contain otherwise banned words.
const allowed = s => s.replace(/not occupancy/g, '').replace(/not clean/g, '').replace(/no species-specific (model|ranking)/g, '')
  .replace(/Presence-only modelling using MAXENT[^'\n]*|A statistical explanation of MaxEnt for ecologists/g, '');

test('claim language: no banned claims in the app, the Devpost draft or the video script', () => {
  const banned = /occupancy|prevalence|probability|\bclean\b|\babsent\b|infested|accuracy|maxent|species-specific/i;
  for (const f of [...UI, 'writeup.md', 'demo.md']) {
    const hit = allowed(read(f)).match(banned);
    assert.equal(hit, null, `${f}: ${hit?.[0]}`);
  }
});

test('required wording is on screen', () => {
  const ui = UI.map(read).join('\n');
  for (const phrase of ['Presence-only GBIF records — recorded-presence likelihood, not occupancy.', 'presence/background', 'unsurveyed',
    'abstain', 'Spatial-block holdout', 'not a count of']) assert.ok(ui.toLowerCase().includes(phrase.toLowerCase()), phrase);
});

test('no banned decoration or title separators', () => {
  for (const f of UI) assert.doesNotMatch(read(f), /[·•]|\s\|\s/, f);
  for (const f of ['tokens', 'layout', 'pages', 'print'])
    assert.doesNotMatch(read(`src/styles/${f}.css`), /gradient\(|backdrop-filter|box-shadow|text-shadow|blur\(|text-transform\s*:\s*uppercase|999px/, f);
});

test('all ten references appear on the Method page and in the README', () => {
  const dois = ['10.1111/geb.12268', '10.1111/2041-210x.12004', '10.1890/07-2153.1', '10.1214/10-AOAS331', '10.1111/j.1472-4642.2010.00725.x',
    '10.1016/j.ecoinf.2013.11.002', '10.1111/ecog.02881', '10.1111/2041-210X.13107', '10.1038/s41467-020-18321-y', '10.1111/j.1466-8238.2007.00358.x'];
  for (const f of ['src/pages/method.js', 'README.md']) for (const d of dois) assert.ok(read(f).includes(d), `${f}: ${d}`);
});

test('numbers typed by hand into page copy match the build', () => {
  const r = results(), A = r.aquatic;
  const has = (f, text) => assert.ok(read(f).includes(text), `${f}: ${text}`);
  has('src/pages/method.js', `${A.ranking.expectedDetections.toFixed(2)} is a sum of model scores`);
  has('src/pages/method.js', `only ${r.species.salvinia.usable} records`);
  has('src/pages/proof.js', `only ${A.calibration[0].n} cells fall`);
  has('src/pages/proof.js', `${r.tallow.presenceCells} of ${r.tallow.totalCells} cells: nearly everywhere`);
  assert.equal(A.calibration[4].n, 0);                                         // "No cell scored above 0.8"
  assert.ok(Math.max(...A.cells.map(c => c.uncertainty)) < 0.15);               // "No cell reaches the 0.15 rule"
  const [, , , band] = A.calibration;
  assert.ok(Math.abs(band.meanPred - band.observedRate) < 0.03);                // "Close in the 0.6 to 0.8 band"
  assert.ok(A.ranking.oofCaptureModel < Math.min(A.ranking.oofCaptureWater, A.ranking.oofCaptureDensity)); // "The model loses"
  const species = r.provenance;
  assert.ok(species.inaturalistRecords > A.recordsUsed / 2);
});

test('Method page states the real number of tests', () => {
  const count = read('test/lib.test.js').match(/^test\(/gm).length;
  assert.equal(+read('src/pages/method.js').match(/const TESTS = (\d+)/)[1], count);
});
