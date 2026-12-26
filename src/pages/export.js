(function () {
'use strict';
const BB = window.BB;
const { h, f2, n, table, replace } = BB.dom;

function download(name, type, text) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  h('a', { href: url, download: name }).click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

(BB.pages = BB.pages || {}).export = {
  title: 'Field Plan',
  render(root) {
    const M = BB.model, A = M.A, store = BB.store, B = M.B, R = M.R;
    const map = BB.map({ label: 'Field plan map with visits numbered in order' });
    const sheet = h('article', { class: 'sheet' });
    const caveats = plan => [
      'Score (0 to 1): how much a square looks like places where sightings were recorded. It is not the chance the species lives there.',
      'A square with no sighting is not confirmed clear.',
      `These squares have a score total of ${f2(plan.expectedDetections)} (random squares: ${f2(plan.randomExpected)}). That is the model grading its own picks, not a count of what will be found. No visit has been made.`,
      'On hidden test areas, distance from downtown alone usually ranked squares better than the model, and the model’s top 12 had fewer sightings than two simple rules.',
      'Bayou distances use hand-drawn lines. Square centres are not checked for access and may be water or private land.',
    ];
    const payload = (state, plan) => ({
      product: 'BayouBio field plan', dataFetched: R.provenance.snapshotFetch, budget: state.budget,
      abstainCellsAllowed: state.includeAbstain, target: 'Water hyacinth, giant salvinia, island or channeled apple snail (one pooled model)',
      scoreTotal: +plan.expectedDetections.toFixed(2), randomSquaresScoreTotal: +plan.randomExpected.toFixed(2),
      straightLineKm: +plan.km.toFixed(1), caveats: caveats(plan),
      visits: plan.path.map(c => ({ visit: c.visit, priorityRank: c.rank, lat: c.lat, lon: c.lon, recordedPresenceLikelihood: +c.p.toFixed(3),
        bootstrapSd: +c.uncertainty.toFixed(3), verdict: c.verdict, locked: c.locked, kmToBayouProxy: +c.distWaterKm.toFixed(1) })),
    });
    let current;

    root.append(h('div', { class: 'export' },
      h('div', { class: 'title' }, h('h1', { tabindex: -1 }, 'Field plan'),
        h('p', null, 'A printable sheet for the person doing the visits. It follows your choices on the Planner.'),
        h('div', { class: 'row' },
          h('button', { type: 'button', onclick: () => window.print() }, 'Print or save as PDF'),
          h('button', { type: 'button', class: 'quiet', onclick: () => download(`bayoubio-plan-${current.state.budget}-visits.csv`, 'text/csv', B.planCsv(current.plan.path)) }, 'Download CSV'),
          h('button', { type: 'button', class: 'quiet', onclick: () => download(`bayoubio-plan-${current.state.budget}-visits.json`, 'application/json', JSON.stringify(payload(current.state, current.plan), null, 1)) }, 'Download JSON'),
          h('a', { href: '#/plan' }, 'Change the plan'))),
      sheet));

    function update() {
      const state = store.get(), plan = M.plan(state);
      current = { state, plan };
      map.draw({ ...M.planSpec(state, plan), selected: null });
      const shown = M.SPECIES.find(s => s.key === state.species);
      replace(sheet,
        h('header', null, h('h2', null, `BayouBio field plan, ${plan.path.length} visits`),
          h('p', null, `Records fetched ${R.provenance.snapshotFetch}. ${plan.path.length ? `About ${plan.km.toFixed(0)} km in straight lines, not by road.` : ''}`),
          h('p', null, 'Look for water hyacinth, giant salvinia, island or channeled apple snail. One pooled model, no species-specific ranking.'),
          state.includeAbstain && h('p', { class: 'warn' }, 'Warning: this plan may include squares where the model makes no call.')),
        map.node,
        h('p', { class: 'note' }, `Brighter or darker shade: higher sighting score. Grey: no call.${state.species === 'all' ? '' : ` Dots: ${shown.label.toLowerCase()} records.`}`),
        plan.path.length ? table(['Visit', 'Square centre', 'Rank', 'Score (0-1)', 'Swing', 'Verdict', 'km to bayou', 'Visited', 'Seen'],
          plan.path.map(c => [c.visit, `${c.lat.toFixed(3)}, ${c.lon.toFixed(3)}`, c.locked ? `${c.rank} locked` : c.rank, f2(c.p), f2(c.uncertainty),
            M.VERDICTS[c.verdict], c.distWaterKm.toFixed(1), h('span', { class: 'box' }), h('span', { class: 'box' })]), 'plan-table')
          : h('p', { class: 'empty' }, 'No cell is eligible. Allow some excluded cells on the Planner.'),
        h('section', { class: 'found' }, h('h3', null, 'If you find one'),
          h('ul', null,
            h('li', null, 'Photograph it (for snails, an adult or the bright pink egg masses) and record the GPS position. Leave live plants and snails where they are, and wash your hands after touching snails or eggs.'),
            h('li', null, 'Giant salvinia or apple snail: use the Report It! form at ', h('a', { href: 'https://texasinvasives.org/action/report.php' }, 'texasinvasives.org/action/report.php'), '.'),
            h('li', null, 'Water hyacinth: email the location and photo to invasives@shsu.edu.'),
            h('li', null, 'Texas Parks and Wildlife also takes aquatic invasive sightings at AquaticInvasives@tpwd.texas.gov.'))),
        h('footer', null, h('h3', null, 'Before you rely on this'), h('ul', null, caveats(plan).map(t => h('li', null, t))),
          h('p', { class: 'note' }, 'Guillera-Arroita et al. 2015; Beck et al. 2014; Roberts et al. 2017; Lobo et al. 2008. Full references on the Method page. Data: GBIF, credited in SOURCES.md.')));
    }
    update();
    return { update };
  },
};
})();
