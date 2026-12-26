// Judge Tour: the two-minute demo, run live on the real controls.
(function () {
'use strict';
const BB = window.BB;
const { h } = BB.dom;

function steps() {
  const M = BB.model, A = M.A, B = M.B, rk = A.ranking;
  const first = () => B.cellId(M.plan(BB.store.get()).stops[0]);
  const refused = B.cellId(A.cells.find(c => !c.count && c.verdict === 'abstain' && c.iy > 3 && c.ix > 3));
  const f = BB.dom.f2;
  const at = budget => { BB.store.set({ budget }); const p = M.plan(BB.store.get()); return `${budget} visits: score total ${f(p.expectedDetections)} against ${f(p.randomExpected)} for random squares. The model is grading its own picks.`; };
  return [
    ['mission', 25, () => `12 places to check, from ${BB.dom.n(A.recordsUsed)} public sightings. Test results are modest: AUC ${BB.dom.f3(A.aucModelMean)} (0.5 is a coin flip), against ${BB.dom.f3(A.aucWaterMean)} and ${BB.dom.f3(A.aucDensityMean)} for two simple rules.`],
    ['map', 15, () => { BB.store.set({ selected: first() }); BB.page().set({ focus: 'all' }); return 'A “survey first” square: no sighting yet, a high score, and the reasons beside it.'; }],
    ['map', 15, () => { BB.store.set({ selected: refused }); BB.page().set({ focus: 'abstain' }); return `A “no call” square. The model is too unsure on ${A.verdictCounts.abstain} squares.`; }],
    ['plan', 8, () => at(12)],
    ['plan', 8, () => at(6)],
    ['plan', 9, () => at(18)],
    ['proof', 5, () => { BB.page().set({ view: 0 }); return 'Group 1 is hidden from the model, then checked.'; }],
    ['proof', 5, () => { BB.page().set({ view: 1 }); return 'Then group 2.'; }],
    ['proof', 5, () => { BB.page().set({ view: 2 }); return 'Then group 3. Hiding whole blocks reduces copying from neighbours; it does not remove it.'; }],
    ['proof', 10, () => { document.querySelector('.scores').scrollIntoView({ block: 'center' }); return `Top 12: model ${rk.oofCaptureModel}, distance to water ${rk.oofCaptureWater}, nearby records ${rk.oofCaptureDensity}. The model ranks better overall but loses here.`; }],
    ['uncertainty', 10, () => { BB.page().set({ group: 'eligible', play: true }); return 'No sighting does not mean an area is clear.'; }],
    ['export', 5, () => { BB.store.set({ budget: 12 }); return 'The 12-visit plan a surveyor carries, with its caveats.'; }],
  ];
}

let active = null;
function start() {
  if (active) return end();
  const saved = BB.store.get();
  BB.store.set({ locks: [], excludes: [], includeAbstain: false, budget: 12, species: 'all' });
  const list = steps();
  const text = h('p', { 'aria-live': 'polite' }), count = h('span', { class: 'num' });
  const pause = h('button', { type: 'button', class: 'quiet', onclick: () => { active.paused = !active.paused; schedule(); } });
  const next = h('button', { type: 'button', onclick: () => active.i === list.length - 1 ? end() : go(active.i + 1) });
  const bar = h('div', { class: 'tour', role: 'region', 'aria-label': 'Judge tour' }, count, text,
    h('div', { class: 'row' },
      h('button', { type: 'button', class: 'quiet', onclick: () => go(active.i - 1) }, 'Back'), pause,
      next,
      h('button', { type: 'button', class: 'link', onclick: end }, 'End tour')));
  document.body.append(bar);
  document.body.classList.add('touring');
  active = { i: 0, paused: matchMedia('(prefers-reduced-motion: reduce)').matches, saved, bar, timer: null };

  function schedule() {
    clearTimeout(active.timer);
    pause.textContent = active.paused ? 'Auto-play' : 'Pause';
    if (!active.paused && active.i < list.length - 1) active.timer = setTimeout(() => go(active.i + 1), list[active.i][1] * 1000);
  }
  function go(i) {
    active.i = Math.min(list.length - 1, Math.max(0, i));
    const [route, , run] = list[active.i];
    BB.go(route);
    scrollTo(0, 0);
    if (innerWidth <= 640) document.querySelector('main .map')?.scrollIntoView();
    text.textContent = run();
    next.textContent = active.i === list.length - 1 ? 'Finish' : 'Next';
    pause.hidden = active.i === list.length - 1;
    count.textContent = `${active.i + 1}/${list.length}`;
    schedule();
  }
  go(0);
}
function end() {
  if (!active) return;
  clearTimeout(active.timer);
  active.bar.remove();
  document.body.classList.remove('touring');
  const { locks, excludes, includeAbstain, budget, species, selected } = active.saved;
  active = null;
  BB.store.set({ locks, excludes, includeAbstain, budget, species, selected });
}
BB.tour = { start, end, running: () => !!active };
})();
