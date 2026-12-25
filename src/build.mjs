// Build BayouBio results from fetched GBIF records (data/*.json, fetched 2026-12-22).
// Query per species: api.gbif.org/v1/occurrence/search?scientificName=<name>
//   &decimalLatitude=29.5,30.1&decimalLongitude=-95.9,-95.0&hasCoordinate=true (paginated, limit=300)
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { makeGrid, cellIndex, blockFold, auc, trainLogistic, predict,
         calibrationBins, verdict, rankBudget, FEATURES } from './lib.js';

const DATA = new URL('../data/', import.meta.url);
function load(prefixes) {
  const seen = new Set(); const pts = []; let raw = 0, droppedUnc = 0;
  for (const f of readdirSync(DATA)) {
    if (!prefixes.some(p => f.startsWith(p)) || f.startsWith('pontederia')) continue;
    const d = JSON.parse(readFileSync(new URL(f, DATA), 'utf8'));
    for (const r of d.results) {
      raw++;
      const key = r.key ?? r.gbifID;
      if (seen.has(key)) continue; seen.add(key);
      if (r.coordinateUncertaintyInMeters > 10000) { droppedUnc++; continue; }
      pts.push({ lon: r.decimalLongitude, lat: r.decimalLatitude, year: r.year ?? null,
                 basis: r.basisOfRecord, dataset: r.datasetName ?? null });
    }
  }
  return { pts, raw, droppedUnc };
}

const SPECIES = {
  eichhornia: { label: 'Water hyacinth (Pontederia/Eichhornia crassipes)', prefixes: ['eichhornia'], gbifCount: 336 },
  salvinia:   { label: 'Giant salvinia (Salvinia × molesta)', prefixes: ['salvinia'], gbifCount: 41 },
  pomaceaMac: { label: 'Island apple snail (Pomacea maculata)', prefixes: ['pomacea_maculata'], gbifCount: 701 },
  pomaceaCan: { label: 'Channeled apple snail (Pomacea canaliculata)', prefixes: ['pomacea_canaliculata'], gbifCount: 38 },
  triadica:   { label: 'Chinese tallow (Triadica sebifera)', prefixes: ['triadica'], gbifCount: 2951 },
};
const loaded = {};
for (const [k, s] of Object.entries(SPECIES)) {
  loaded[k] = load(s.prefixes);
  const years = loaded[k].pts.map(p => p.year).filter(Boolean);
  s.usable = loaded[k].pts.length; s.droppedUnc = loaded[k].droppedUnc;
  s.yearMin = Math.min(...years); s.yearMax = Math.max(...years);
  s.humanObs = loaded[k].pts.filter(p => p.basis === 'HUMAN_OBSERVATION').length;
}

function analyse(name, speciesKeys) {
  const cells = makeGrid();
  const counts = Array(cells.length).fill(0);
  for (const k of speciesKeys) for (const p of loaded[k].pts) {
    const i = cellIndex(p.lon, p.lat); if (i >= 0) counts[i]++;
  }
  cells.forEach((c, i) => { c.count = counts[i]; c.y = counts[i] > 0 ? 1 : 0; c.fold = blockFold(c); });
  const rows = cells.map(c => FEATURES.map(f => c[f]));
  const labels = cells.map(c => c.y);

  // Out-of-fold predictions (spatial-block holdout, 3 folds) + baselines per fold
  const oof = Array(cells.length).fill(null);
  const foldAucs = [], baseWaterAucs = [], baseDensityAucs = [];
  for (let fold = 0; fold < 3; fold++) {
    const tr = cells.map((c, i) => i).filter(i => cells[i].fold !== fold);
    const te = cells.map((c, i) => i).filter(i => cells[i].fold === fold);
    const model = trainLogistic(tr.map(i => rows[i]), tr.map(i => labels[i]));
    te.forEach(i => oof[i] = predict(model, rows[i]));
    // historical-density baseline: smoothed TRAIN record count in 3x3 neighbourhood
    const trainCounts = Array(cells.length).fill(0);
    tr.forEach(i => trainCounts[i] = counts[i]);
    const density = cells.map(c => {
      let s = 0;
      for (const o of cells) if (Math.abs(o.ix - c.ix) <= 1 && Math.abs(o.iy - c.iy) <= 1)
        s += trainCounts[o.iy * 18 + o.ix];
      return s;
    });
    foldAucs.push(auc(te.map(i => oof[i]), te.map(i => labels[i])));
    baseWaterAucs.push(auc(te.map(i => -cells[i].distWaterKm), te.map(i => labels[i])));
    baseDensityAucs.push(auc(te.map(i => density[i]), te.map(i => labels[i])));
    te.forEach(i => cells[i].densityBaseline = density[i]); // OOF: baseline for a cell is trained without its fold (was fold-0-only = leakage for folds 1-2)
  }
  const mean = a => a.reduce((s, v) => s + v, 0) / a.length;

  // Final model on all cells + bootstrap uncertainty (seeded, deterministic)
  const full = trainLogistic(rows, labels);
  let seed = 42; const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
  const boot = cells.map(() => []);
  for (let b = 0; b < 60; b++) {
    const idx = Array.from({ length: cells.length }, () => Math.floor(rnd() * cells.length));
    const m = trainLogistic(idx.map(i => rows[i]), idx.map(i => labels[i]), { iters: 400 });
    cells.forEach((c, i) => boot[i].push(predict(m, rows[i])));
  }
  cells.forEach((c, i) => {
    c.p = predict(full, rows[i]); c.oof = oof[i];
    const mu = mean(boot[i]);
    c.uncertainty = Math.sqrt(mean(boot[i].map(v => (v - mu) ** 2)));
    c.verdict = verdict(c.p, c.uncertainty);
  });

  const budget = 12;
  const ranking = rankBudget(cells, budget, c => c.count === 0 && c.verdict !== 'abstain');
  // Honest capture check: rank by OUT-OF-FOLD score, count actual presence cells in top-k
  const capture = scoreFn => [...cells].sort((a, b) => scoreFn(b) - scoreFn(a))
    .slice(0, budget).filter(c => c.y === 1).length;

  return {
    name, speciesKeys,
    recordsUsed: speciesKeys.reduce((s, k) => s + loaded[k].pts.length, 0),
    presenceCells: labels.reduce((s, v) => s + v, 0), totalCells: cells.length,
    aucModelFolds: foldAucs, aucModelMean: mean(foldAucs),
    aucWaterFolds: baseWaterAucs, aucWaterMean: mean(baseWaterAucs),
    aucDensityFolds: baseDensityAucs, aucDensityMean: mean(baseDensityAucs),
    aucOofPooled: auc(oof, labels),
    calibration: calibrationBins(oof, labels),
    coefficients: Object.fromEntries(FEATURES.map((f, j) => [f, full.w[j]])),
    verdictCounts: Object.fromEntries(['survey-first', 'monitor', 'lower-priority', 'abstain']
      .map(v => [v, cells.filter(c => c.verdict === v).length])),
    budget,
    ranking: {
      eligibleCells: ranking.eligibleCount,
      expectedDetections: ranking.expectedDetections,
      coverageShare: ranking.coverageShare,
      randomExpected: ranking.randomExpected,
      oofCaptureModel: capture(c => c.oof),
      oofCaptureWater: capture(c => -c.distWaterKm),
      oofCaptureDensity: capture(c => c.densityBaseline),
      top: ranking.top.map(c => ({ lon: +c.lon.toFixed(3), lat: +c.lat.toFixed(3),
        p: +c.p.toFixed(3), uncertainty: +c.uncertainty.toFixed(3),
        verdict: c.verdict, records: c.count, distWaterKm: +c.distWaterKm.toFixed(1) })),
    },
    cells: cells.map(c => ({ ix: c.ix, iy: c.iy, lon: +c.lon.toFixed(3), lat: +c.lat.toFixed(3),
      p: +c.p.toFixed(3), uncertainty: +c.uncertainty.toFixed(3), verdict: c.verdict,
      y: c.y, count: c.count })),
  };
}

const results = {
  generated: '2026-12-22',
  source: 'GBIF occurrence search API (api.gbif.org/v1/occurrence/search), fetched 2026-12-22T23:03Z',
  query: 'scientificName=<species>&decimalLatitude=29.5,30.1&decimalLongitude=-95.9,-95.0&hasCoordinate=true, paginated limit=300',
  bbox: 'lon [-95.9,-95.0], lat [29.5,30.1] (Houston/Harris County approx.)',
  species: Object.fromEntries(Object.entries(SPECIES).map(([k, s]) => [k,
    { label: s.label, gbifCount: s.gbifCount, usable: s.usable, droppedUncertaintyGt10km: s.droppedUnc,
      yearMin: s.yearMin, yearMax: s.yearMax, humanObservation: s.humanObs }])),
  aquatic: analyse('Aquatic invasives pooled (hyacinth + salvinia + apple snails)',
                   ['eichhornia', 'salvinia', 'pomaceaMac', 'pomaceaCan']),
  tallow: analyse('Chinese tallow (terrestrial)', ['triadica']),
};
writeFileSync(new URL('../data/results.json', import.meta.url), JSON.stringify(results, null, 1));
// The static app reads data.js, not results.json — regenerate both or the
// page silently shows stale numbers after a rebuild.
writeFileSync(new URL('../data.js', import.meta.url),
  'window.RESULTS=' + JSON.stringify(results, null, 1) + ';\n');
for (const m of [results.aquatic, results.tallow]) {
  console.log(m.name);
  console.log(`  records ${m.recordsUsed}, presence cells ${m.presenceCells}/${m.totalCells}`);
  console.log(`  AUC model folds ${m.aucModelFolds.map(v => v.toFixed(3)).join('/')} mean ${m.aucModelMean.toFixed(3)} pooled-OOF ${m.aucOofPooled.toFixed(3)}`);
  console.log(`  AUC water-only mean ${m.aucWaterMean.toFixed(3)} | density mean ${m.aucDensityMean.toFixed(3)}`);
  console.log(`  verdicts ${JSON.stringify(m.verdictCounts)}`);
  console.log(`  budget ${m.budget}: expected ${m.ranking.expectedDetections.toFixed(2)} vs random ${m.ranking.randomExpected.toFixed(2)}, coverage ${(m.ranking.coverageShare * 100).toFixed(1)}%`);
  console.log(`  OOF top-${m.budget} capture: model ${m.ranking.oofCaptureModel}, water ${m.ranking.oofCaptureWater}, density ${m.ranking.oofCaptureDensity}`);
  console.log(`  calibration ${m.calibration.map(b => `[${b.lo}-${b.hi} n=${b.n} pred=${b.meanPred?.toFixed(2)} obs=${b.observedRate?.toFixed(2)}]`).join(' ')}`);
}
console.log(JSON.stringify(results.species, null, 1));
