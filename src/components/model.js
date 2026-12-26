// What the pages read from the build output. All maths lives in src/lib.js.
(function () {
'use strict';
const BB = window.BB, R = window.RESULTS, B = window.BAYOU;
if (!R || !B || !window.BOOT) return;
const A = R.aquatic;
const byId = list => { const m = []; for (const c of list) m[B.cellId(c)] = c; return m; };
const cells = byId(A.cells);
const species = Object.values(R.species);
const usable = key => R.species[key].usable;

const SPECIES = [
  { key: 'all', label: 'All four species', records: A.recordsUsed },
  { key: 'hyacinth', label: 'Water hyacinth', records: usable('eichhornia') },
  { key: 'salvinia', label: 'Giant salvinia', records: usable('salvinia') },
  { key: 'snail', label: 'Apple snails', records: usable('pomaceaMac') + usable('pomaceaCan') },
];
const VERDICTS = { 'survey-first': 'Survey first', monitor: 'Monitor', 'lower-priority': 'Lower priority', abstain: 'No call' };
const records = (c, key) => key === 'all' ? c.count : c.species[key];
const band = p => p < .3 ? 0 : p < .4 ? 1 : p < .5 ? 2 : p < .6 ? 3 : 4;

function plan(state) {
  const p = B.planFor(A.cells, state);
  const path = B.routeOrder(p.stops).map((c, i) => ({ ...c, visit: i + 1 }));
  return { ...p, path, km: B.routeKm(path) };
}

// The default look of the map on Mission, Map, Planner and the Field Plan.
function planSpec(state, p = plan(state)) {
  const out = new Set(state.excludes);
  return {
    fill: c => `b${band(c.p)}`,
    abstain: c => c.verdict === 'abstain',
    // Dots only when a species is chosen; the Survey Map turns them on always.
    records: state.species === 'all' ? null : c => records(c, state.species),
    stops: p.path,
    selected: state.selected,
    mark: c => out.has(B.cellId(c)) ? 'out' : null,
  };
}

BB.model = { R, A, T: R.tallow, B, X: R.robustness, cells, tallow: byId(R.tallow.cells), boot: window.BOOT,
  SPECIES, VERDICTS, records, band, plan, planSpec, speciesCount: species.length };
})();
