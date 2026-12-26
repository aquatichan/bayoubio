(function () {
'use strict';
const BB = window.BB;
const { h, f2, n, table, replace } = BB.dom;

(BB.pages = BB.pages || {}).uncertainty = {
  title: 'How sure',
  render(root) {
    const M = BB.model, A = M.A, B = M.B, boot = M.boot, P = M.R.provenance;
    const RUNS = boot[0].length;
    let run = null, timer = null, group = null;
    const map = BB.map({ label: 'Bootstrap replicates: the same map refitted on resampled cells.' });
    const GROUPS = [
      ['recorded', 'Has sightings', 'At least one. A visit would add nothing new.', c => c.count > 0],
      ['eligible', 'No sightings, ranked', 'The model will rank it for a visit. Maybe nobody has looked.', c => !c.count && c.verdict !== 'abstain'],
      ['abstain', 'No sightings, no call', 'The model is too unsure to rank it.', c => !c.count && c.verdict === 'abstain'],
    ];
    const recordedAbstain = A.cells.filter(c => c.count && c.verdict === 'abstain').length;
    const caption = h('p', { class: 'num replicate', 'aria-live': 'off' });
    const play = h('button', { type: 'button', onclick: () => timer ? stop() : start() });
    const scrub = h('input', { type: 'range', min: 1, max: RUNS, 'aria-label': 'Reshuffle number', oninput: e => { stop(); run = +e.target.value - 1; draw(); } });
    const reset = h('button', { type: 'button', class: 'quiet', onclick: () => { stop(); run = null; draw(); } }, 'Back to main model');
    const explain = h('div', { class: 'states' }, GROUPS.map(([key, label, text, test]) =>
      h('button', { type: 'button', 'aria-pressed': 'false', 'data-group': key, onclick: () => { group = group === key ? null : key; draw(); } },
        h('b', { class: 'num' }, A.cells.filter(test).length), h('span', null, label), h('small', null, text))));

    function draw() {
      const test = group && GROUPS.find(g => g[0] === group)[3];
      map.draw({
        fill: c => `b${M.band(run == null ? c.p : boot[B.cellId(c)][run])}`,
        records: c => c.count, dim: test ? c => !test(c) : null,
      });
      caption.textContent = run == null ? `Showing the main model. ${RUNS} reshuffled versions to play.` : `Reshuffle ${run + 1} of ${RUNS}`;
      play.textContent = timer ? 'Pause' : 'Play the reshuffles';
      scrub.value = run == null ? 1 : run + 1;
      for (const b of explain.children) b.setAttribute('aria-pressed', String(b.dataset.group === group));
    }
    function step() { run = run == null ? 0 : (run + 1) % RUNS; draw(); }
    function start() { step(); timer = setInterval(step, 350); draw(); }
    function stop() { clearInterval(timer); timer = null; draw(); }

    // Observer effort: what share of cells have records, by distance from downtown.
    const bands = [[0, 15], [15, 25], [25, 35], [35, 45], [45, 999]].map(([lo, hi]) => {
      const list = A.cells.filter(c => { const d = B.haversineKm(c, B.DOWNTOWN); return d >= lo && d < hi; });
      return { label: hi > 900 ? `${lo} km or more` : `${lo} to ${hi} km`, cells: list.length,
        share: list.filter(c => c.count).length / list.length, per: list.reduce((s, c) => s + c.count, 0) / list.length };
    });
    const hbar = (label, value, text) => {
      const i = h('i'); i.style.width = `${value * 100}%`;
      return h('div', { class: 'hbar' }, h('p', null, label), h('div', null, i), h('b', { class: 'num' }, text));
    };
    const decades = Object.entries(P.byDecade), most = Math.max(...decades.map(d => d[1]));
    const years = Object.values(M.R.species).slice(0, 4);

    root.append(h('div', { class: 'two uncertainty' },
      h('div', { class: 'title' }, h('h1', { tabindex: -1 }, 'How sure is it?'),
        h('p', null, 'Press play. Squares whose shade flickers are the ones to trust least.')),
      h('div', { class: 'stage' }, map.node, BB.legend('ramp', 'record', 'bayou')),
      h('aside', null, caption, h('div', { class: 'row' }, play, reset), scrub,
        h('h2', null, 'Three states, not two'), explain,
        BB.dom.more('What this shows', h('p', { class: 'note' }, 'Each version relearns from a random re-draw of the 216 squares (bootstrap). Space plays or pauses.'),
          h('p', { class: 'note' }, 'A square with no sighting is not confirmed clear. Maybe nobody looked, it is hard to reach, or the species really is not there. The model cannot tell these apart (Guillera-Arroita et al. 2015).'),
          h('p', { class: 'note' }, `The model makes no call on ${A.verdictCounts.abstain} squares in all. ${recordedAbstain} of them already have sightings.`)))),
    BB.dom.more('The map partly shows where people look', h('section', { class: 'prose' },
      h('p', null, `${n(P.inaturalistRecords)} of the ${n(A.recordsUsed)} records are iNaturalist research-grade observations, and ${n(P.humanObservations)} are human observations. People record where they go (Beck et al. 2014).`),
      h('h3', null, 'Squares 25 to 35 km from downtown have sightings most often (% of squares)'),
      bands.map(b => hbar(`${b.label}, ${b.cells} squares`, b.share, `${Math.round(b.share * 100)}%`)),
      h('p', null, `A model that knows only the distance from downtown scores ${BB.dom.f3(M.X.distanceFromDowntownOnly)} on the same ranking score (AUC, 0.5 is a coin flip), against ${BB.dom.f3(A.aucModelMean)} for the full model. Much of what it learns is where people look.`))),
    BB.dom.more('Some records are old', h('section', { class: 'prose' },
      h('p', null, `Water hyacinth records run from ${years[0].yearMin} to ${years[0].yearMax}. An old record may not describe the water today. All years stay in the model.`),
      h('h3', null, 'Most dated records are from the 2020s (records per decade)'),
      decades.map(([d, k]) => hbar(`${d}s`, k / most, n(k))),
      h('p', { class: 'note' }, `${n(P.undatedRecords)} records have no year and are not in this chart.`))));
    draw();
    return {
      update() {},
      set(o) { if (o.group !== undefined) group = o.group; if (o.play) start(); else draw(); },
      key(e) { if (e.key === ' ') { timer ? stop() : start(); return true; } },
      destroy: () => clearInterval(timer),
    };
  },
};
})();
