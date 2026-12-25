import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { auc, trainLogistic, predict, calibrationBins, verdict, rankBudget,
         makeGrid, cellIndex, blockFold, distToSegmentKm } from '../src/lib.js';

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

test('labeling: README/writeup carry team flag, AI disclosure, presence-only caveat', () => {
  const readme = readFileSync(new URL('../README.md', import.meta.url), 'utf8');
  const writeup = readFileSync(new URL('../writeup.md', import.meta.url), 'utf8');
  for (const doc of [readme, writeup]) {
    assert.match(doc, /team/i);
    assert.match(doc, /AI disclosure/i);
    assert.match(doc, /presence-only/i);
    assert.match(doc, /GBIF/);
  }
  assert.match(readme, /UNRESOLVED/);
});
