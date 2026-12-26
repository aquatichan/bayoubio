// Build BayouBio results from the frozen GBIF snapshot (data/snapshot/*.json).
// Refresh the snapshot with `node src/fetch.mjs`; rebuild with `node src/build.mjs`.
import { readFileSync, writeFileSync } from 'node:fs';
import { makeGrid, cellIndex, blockFold, auc, trainLogistic, predict, calibrationBins,
         verdict, rankBudget, isDiscoveryEligible, FEATURES, cellId } from './lib.js';
import { toBrowser } from './browser.js';

const SPECIES = {
  eichhornia: { label: 'Water hyacinth (Pontederia/Eichhornia crassipes)', group: 'hyacinth' },
  salvinia:   { label: 'Giant salvinia (Salvinia × molesta)', group: 'salvinia' },
  pomaceaMac: { label: 'Island apple snail (Pomacea maculata)', group: 'snail', file: 'pomacea_maculata' },
  pomaceaCan: { label: 'Channeled apple snail (Pomacea canaliculata)', group: 'snail', file: 'pomacea_canaliculata' },
  triadica:   { label: 'Chinese tallow (Triadica sebifera)', group: 'tallow' },
};
const loaded = {};
const seen = new Set();
let fetched;
for (const [k, s] of Object.entries(SPECIES)) {
  const snap = JSON.parse(readFileSync(new URL(`../data/snapshot/${s.file ?? k}.json`, import.meta.url), 'utf8'));
  fetched = snap.fetched;
  let droppedUnc = 0;
  const pts = [];
  for (const r of snap.records) {
    if (seen.has(r.key)) continue; seen.add(r.key);
    if (r.uncertaintyM > 10000) { droppedUnc++; continue; }
    pts.push(r);
  }
  loaded[k] = { pts };
  const years = pts.map(p => p.year).filter(Boolean);
  const licenses = {};
  for (const p of pts) licenses[p.license] = (licenses[p.license] || 0) + 1;
  Object.assign(s, { gbifCount: snap.gbifCount, usable: pts.length, droppedUnc, licenses,
    yearMin: Math.min(...years), yearMax: Math.max(...years),
    humanObs: pts.filter(p => p.basis === 'HUMAN_OBSERVATION').length });
}

function analyse(name, speciesKeys) {
  const cells = makeGrid();
  const counts = Array(cells.length).fill(0);
  const groups = [...new Set(speciesKeys.map(k => SPECIES[k].group))];
  cells.forEach(c => c.species = Object.fromEntries(groups.map(g => [g, 0])));
  for (const k of speciesKeys) for (const p of loaded[k].pts) {
    const i = cellIndex(p.lon, p.lat);
    if (i >= 0) { counts[i]++; cells[i].species[SPECIES[k].group]++; }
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
  const ranking = rankBudget(cells, budget, isDiscoveryEligible);
  // Honest capture check: rank by OUT-OF-FOLD score, count actual presence cells in top-k
  const topBy = scoreFn => [...cells].sort((a, b) => scoreFn(b) - scoreFn(a)).slice(0, budget);
  const capture = scoreFn => topBy(scoreFn).filter(c => c.y === 1).length;
  const picks = { model: c => c.oof, water: c => -c.distWaterKm, density: c => c.densityBaseline };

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
    model: { w: full.w, b: full.b, mean: full.mean, sd: full.sd },
    boot,
    captureCells: Object.fromEntries(Object.entries(picks).map(([k, f]) => [k, topBy(f).map(cellId)])),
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
      p: +c.p.toFixed(6), uncertainty: +c.uncertainty.toFixed(6), verdict: c.verdict,
      y: c.y, count: c.count, species: c.species, oof: +c.oof.toFixed(6), distWaterKm: +c.distWaterKm.toFixed(3) })),
  };
}

// How much does the headline depend on where the holdout blocks fall, and on
// the observer-effort feature? Same model, same data, moved blocks / dropped features.
function robustness(model) {
  const cells = makeGrid();
  model.cells.forEach(m => Object.assign(cells[m.iy * 18 + m.ix], { count: m.count, y: m.y }));
  const mean = a => a.reduce((s, v) => s + v, 0) / a.length;
  const cv = (features, size, ox, oy) => {
    const scores = { model: [], water: [], density: [], downtown: [] };
    const downtown = ['distDowntownKm', 'effortProximity'];
    for (let fold = 0; fold < 3; fold++) {
      const tr = cells.filter(c => blockFold(c, { size, ox, oy }) !== fold);
      const te = cells.filter(c => blockFold(c, { size, ox, oy }) === fold);
      const m = trainLogistic(tr.map(c => features.map(f => c[f])), tr.map(c => c.y));
      const y = te.map(c => c.y);
      scores.model.push(auc(te.map(c => predict(m, features.map(f => c[f]))), y));
      scores.water.push(auc(te.map(c => -c.distWaterKm), y));
      const d = trainLogistic(tr.map(c => downtown.map(f => c[f])), tr.map(c => c.y));
      scores.downtown.push(auc(te.map(c => predict(d, downtown.map(f => c[f]))), y));
      scores.density.push(auc(te.map(c => tr.reduce((s, o) =>
        s + (Math.abs(o.ix - c.ix) <= 1 && Math.abs(o.iy - c.iy) <= 1 ? o.count : 0), 0)), y));
    }
    return { size, ox, oy, model: mean(scores.model), water: mean(scores.water), density: mean(scores.density), downtown: mean(scores.downtown) };
  };
  const blockings = [];
  for (const size of [2, 3, 4]) for (let ox = 0; ox < size; ox++) for (let oy = 0; oy < size; oy++)
    blockings.push(cv(FEATURES, size, ox, oy));
  const headline = f => cv(f, 3, 0, 0).model;
  return {
    blockings,
    beatsWater: blockings.filter(b => b.model > b.water).length,
    beatsDensity: blockings.filter(b => b.model > b.density).length,
    beatsDowntown: blockings.filter(b => b.model > b.downtown).length,
    modelAllLayouts: mean(blockings.map(b => b.model)),
    downtownAllLayouts: mean(blockings.map(b => b.downtown)),
    distanceFromDowntownOnly: headline(['distDowntownKm', 'effortProximity']),
    withoutDowntown: headline(FEATURES.filter(f => f !== 'distDowntownKm' && f !== 'effortProximity')),
    densityZeroCells: cells.filter(c => c.ix % 3 === 1 && c.iy % 3 === 1).length,
  };
}

const aquatic = analyse('Aquatic invasives pooled (hyacinth + salvinia + apple snails)',
                        ['eichhornia', 'salvinia', 'pomaceaMac', 'pomaceaCan']);
const results = {
  generated: fetched.slice(0, 10),
  source: `GBIF occurrence search API (api.gbif.org/v1/occurrence/search), fetched ${fetched}`,
  query: 'scientificName=<species>&decimalLatitude=29.5,30.1&decimalLongitude=-95.9,-95.0&hasCoordinate=true, paginated limit=300',
  bbox: 'lon [-95.9,-95.0], lat [29.5,30.1] (Houston/Harris County approx.)',
  species: Object.fromEntries(Object.entries(SPECIES).map(([k, s]) => [k,
    { label: s.label, gbifCount: s.gbifCount, usable: s.usable, droppedUncertaintyGt10km: s.droppedUnc,
      yearMin: s.yearMin, yearMax: s.yearMax, humanObservation: s.humanObs, licenses: s.licenses }])),
  aquatic,
  tallow: analyse('Chinese tallow (terrestrial)', ['triadica']),
  robustness: robustness(aquatic),
};
// The 60 bootstrap replicates drive the Uncertainty page; kept out of results.json.
const boot = aquatic.boot.map(cellRuns => cellRuns.map(v => +v.toFixed(3)));
delete aquatic.boot;
delete results.tallow.boot;
writeFileSync(new URL('../boot.js', import.meta.url), 'window.BOOT=' + JSON.stringify(boot) + ';\n');

// What the pages say about where the aquatic records come from.
const aquaticPts = aquatic.speciesKeys.flatMap(k => loaded[k].pts);
const byDecade = {};
for (const p of aquaticPts) if (p.year) byDecade[Math.floor(p.year / 10) * 10] = (byDecade[Math.floor(p.year / 10) * 10] || 0) + 1;
results.provenance = {
  firstFetch: '2026-12-22',
  snapshotFetch: fetched.slice(0, 10),
  inaturalistRecords: aquaticPts.filter(p => p.datasetKey === '50c9509d-22c7-4a22-a47d-8c48425ef4a7').length,
  humanObservations: aquaticPts.filter(p => p.basis === 'HUMAN_OBSERVATION').length,
  undatedRecords: aquaticPts.filter(p => !p.year).length,
  byDecade,
};
writeFileSync(new URL('../data/results.json', import.meta.url), JSON.stringify(results, null, 1));
// The static app reads data.js, not results.json — regenerate both or the
// page silently shows stale numbers after a rebuild.
writeFileSync(new URL('../data.js', import.meta.url),
  'window.RESULTS=' + JSON.stringify(results) + ';\n');
// The page runs from file://, where ES modules are blocked: emit lib.js as a classic script.
writeFileSync(new URL('../lib.browser.js', import.meta.url),
  toBrowser(readFileSync(new URL('./lib.js', import.meta.url), 'utf8')));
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

// SOURCES.md: every GBIF dataset that contributed a used record, with its share.
const datasets = JSON.parse(readFileSync(new URL('../data/snapshot/datasets.json', import.meta.url), 'utf8'));
const used = {};
for (const [k, { pts }] of Object.entries(loaded)) for (const p of pts) {
  const u = used[p.datasetKey] ??= { aquatic: 0, tallow: 0 };
  u[k === 'triadica' ? 'tallow' : 'aquatic']++;
}
const aquaticByNc = aquatic.speciesKeys.reduce((s, k) => s + (SPECIES[k].licenses['by-nc'] ?? 0), 0);
writeFileSync(new URL('../SOURCES.md', import.meta.url), `# Sources

## Occurrence data
GBIF occurrence search API, https://api.gbif.org/v1/occurrence/search, snapshot fetched ${fetched}.
Query per species: \`${results.query}\`.
Records keep their publishers' licences (CC0, CC BY or CC BY-NC; counts per species are in \`data/results.json\`).
${aquaticByNc} of the ${aquatic.recordsUsed} aquatic records are CC BY-NC, so this is a non-commercial student project and the data must not be reused commercially.
The snapshot in \`data/snapshot/\` keeps each record's GBIF key and licence but not observer names. The observer and publisher of any record are at \`https://www.gbif.org/occurrence/<key>\`.
A GBIF derived-dataset DOI has not been registered.

| Aquatic records | Tallow records | Dataset | DOI |
|---:|---:|---|---|
${Object.entries(used).sort((a, b) => b[1].aquatic - a[1].aquatic || b[1].tallow - a[1].tallow).map(([k, n]) =>
  `| ${n.aquatic} | ${n.tallow} | [${(datasets[k]?.title ?? k).replace(/\|/g, '/')}](https://www.gbif.org/dataset/${k}) | ${datasets[k]?.doi?.split('+')[0] ?? 'none listed'} |`).join('\n')}

## Map drawing
Bayou and river lines: USGS National Hydrography Dataset, flowline layer (public domain), https://hydro.nationalmap.gov/arcgis/rest/services/nhd/MapServer/6 , simplified into \`bayous.js\`. They are drawn for orientation only; the model's distances use the hand-drawn lines in \`src/lib.js\`.

## Background reading
- Texas Parks and Wildlife, aquatic invasive plants: https://tpwd.texas.gov/landwater/water/aquatic-invasives/aquatic_invasive_plants.phtml

## Font
Bricolage Grotesque, SIL Open Font License 1.1 (\`fonts/OFL.txt\`).
`);
