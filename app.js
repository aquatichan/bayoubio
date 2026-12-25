const R = window.RESULTS, A = R.aquatic;
const grid = document.getElementById('grid');
const info = document.getElementById('cellinfo');
// render north-up: highest iy first
[...A.cells].sort((a, b) => b.iy - a.iy || a.ix - b.ix).forEach(c => {
  const d = document.createElement('div');
  d.className = 'cell' + (c.verdict === 'abstain' ? ' abstain' : '');
  const t = Math.max(0, Math.min(1, (c.p - 0.15) / 0.65));
  d.style.background = `rgb(${Math.round(220 - 206 * t)},${Math.round(232 - 125 * t)},${Math.round(216 - 137 * t)})`;
  if (c.y) d.innerHTML = '<span class="dot">●</span>';
  const label = `${c.lat.toFixed(2)}°N, ${Math.abs(c.lon).toFixed(2)}°W — p=${c.p}, ` +
    `uncertainty ±${c.uncertainty}, verdict: ${c.verdict}, records: ${c.count}`;
  d.title = label;
  d.setAttribute('role', 'button');
  d.setAttribute('aria-label', label);
  d.tabIndex = -1;
  d.addEventListener('mouseenter', () => info.textContent = label);
  d.addEventListener('click', () => info.textContent = label);
  d.addEventListener('focus', () => info.textContent = label);
  grid.appendChild(d);
});

// keyboard access: one tab stop for the grid, arrow keys move between cells
const cellEls = [...grid.children];
if (cellEls.length) cellEls[0].tabIndex = 0;
grid.addEventListener('keydown', e => {
  const i = cellEls.indexOf(document.activeElement);
  if (i < 0) return;
  const cols = 18;
  const next = { ArrowRight: i + 1, ArrowLeft: i - 1, ArrowDown: i + cols, ArrowUp: i - cols }[e.key];
  if (next === undefined || next < 0 || next >= cellEls.length) return;
  e.preventDefault();
  cellEls[i].tabIndex = -1;
  cellEls[next].tabIndex = 0;
  cellEls[next].focus();
});

const rk = A.ranking;
document.getElementById('budgetmath').textContent =
  `Discovery plan: only unrecorded, non-abstain cells are eligible (${rk.eligibleCells} of 216) — ` +
  `a crew sent to a cell that already has records discovers nothing. Ranking those by p discounted ` +
  `by uncertainty, 12 visits expect ${rk.expectedDetections.toFixed(2)} recorded-presence cells vs ` +
  `${rk.randomExpected.toFixed(2)} for 12 random eligible cells (model-internal expectation), covering ` +
  `${(rk.coverageShare * 100).toFixed(1)}% of the eligible pool's predicted presence mass. ` +
  `Out-of-fold reality check below.`;
document.querySelector('#ranking tbody').innerHTML = rk.top.map((c, i) =>
  `<tr><td>${i + 1}</td><td>${c.lat}°N, ${Math.abs(c.lon)}°W</td><td>${c.p}</td>` +
  `<td>${c.uncertainty}</td><td>${c.verdict}</td><td>${c.records}</td><td>${c.distWaterKm} km</td></tr>`).join('');

const f3 = v => v.toFixed(3);
document.querySelector('#validation tbody').innerHTML = [
  ['BayouBio logistic model', A.aucModelFolds, A.aucModelMean, rk.oofCaptureModel],
  ['Baseline: distance-to-water only', A.aucWaterFolds, A.aucWaterMean, rk.oofCaptureWater],
  ['Baseline: historical record density', A.aucDensityFolds, A.aucDensityMean, rk.oofCaptureDensity],
].map(([n, folds, mean, cap]) =>
  `<tr><td>${n}</td><td>${folds.map(f3).join(' / ')}</td><td><strong>${f3(mean)}</strong></td>` +
  `<td>${cap} of 12</td></tr>`).join('');

document.querySelector('#calibration tbody').innerHTML = A.calibration.map(b =>
  `<tr><td>${b.lo.toFixed(1)}–${b.hi.toFixed(1)}</td><td>${b.n}</td>` +
  `<td>${b.meanPred == null ? '—' : b.meanPred.toFixed(2)}</td>` +
  `<td>${b.observedRate == null ? '—' : b.observedRate.toFixed(2)}</td></tr>`).join('');

// AUC chart + bayou-proxy overlay (coords mirror src/lib.js BAYOU_PROXY).
document.getElementById('aucchart').innerHTML = [
  ['BayouBio model', A.aucModelMean], ['Distance-to-water', A.aucWaterMean],
  ['Historical density', A.aucDensityMean],
].map(([n, v]) => `<div class="auc-row"><span class="lab">${n}</span>` +
  `<div class="auc-bar"><span style="width:${((v - 0.5) / 0.5 * 100).toFixed(1)}%"></span></div>` +
  `<strong>${v.toFixed(3)}</strong></div>`).join('') +
  '<p class="note">Mean spatial-block holdout AUC; bar starts at 0.5 (chance). ' +
  'The model wins AUC and still loses top-12 capture — see table.</p>';
const BAYOU = [[[-95.75,29.78],[-95.37,29.76]],[[-95.37,29.76],[-95.28,29.73]],
  [[-95.55,29.85],[-95.37,29.77]],[[-95.65,29.68],[-95.35,29.71]],
  [[-95.55,29.62],[-95.30,29.68]],[[-95.65,29.95],[-95.25,29.82]],
  [[-95.15,29.60],[-95.05,29.55]],[[-95.45,29.52],[-95.08,29.55]],
  [[-95.35,30.05],[-95.15,29.85]],[[-95.05,29.95],[-95.02,29.75]]];
const gx = lon => ((lon + 95.9) / 0.05).toFixed(2), gy = lat => ((30.1 - lat) / 0.05).toFixed(2);
document.getElementById('bayou-overlay').innerHTML =
  BAYOU.map(([[x1,y1],[x2,y2]]) =>
    `<line x1="${gx(x1)}" y1="${gy(y1)}" x2="${gx(x2)}" y2="${gy(y2)}"/>`).join('') +
  `<circle cx="${gx(-95.37)}" cy="${gy(29.76)}" r="0.28" class="downtown"/>`;

document.getElementById('honesty').textContent =
  `Honest read: the model wins on mean holdout AUC (${f3(A.aucModelMean)} vs ` +
  `${f3(A.aucWaterMean)} water-only, ${f3(A.aucDensityMean)} density) but loses the ` +
  `out-of-fold top-12 capture test (${rk.oofCaptureModel} vs ${rk.oofCaptureWater}/` +
  `${rk.oofCaptureDensity}). With presence-only, effort-biased records, treat the ` +
  `ranking as a survey hypothesis — especially in abstain cells — not ground truth.`;
