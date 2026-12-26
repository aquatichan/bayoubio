(function () {
'use strict';
const BB = window.BB;
const { h, n } = BB.dom;

(BB.pages = BB.pages || {}).map = {
  title: 'Survey Map',
  render(root) {
    const M = BB.model, store = BB.store, B = M.B;
    let focus = 'all';
    const map = BB.map({ onSelect: id => store.set({ selected: id }),
      label: 'Survey map. Arrow keys move between cells. Enter locks or unlocks an eligible cell.',
      onActivate: id => { const c = M.cells[id]; if (!c.count && (c.verdict !== 'abstain' || store.get().includeAbstain)) store.toggleLock(id); } });
    const species = BB.choice('species', 'Sightings shown', M.SPECIES.map(s => ({ value: s.key, label: s.label, count: n(s.records) })), v => store.set({ species: v }));
    const verdicts = BB.choice('verdict', 'Highlight a recommendation', [{ value: 'all', label: 'All', count: M.A.totalCells },
      ...Object.entries(M.VERDICTS).map(([value, label]) => ({ value, label, count: M.A.verdictCounts[value] }))], v => { focus = v; update(); });
    const toggle = BB.abstainToggle();
    const panel = h('aside', { class: 'dossier', 'aria-live': 'polite' });
    const dossier = BB.dossier(panel);

    root.append(h('div', { class: 'three' },
      h('div', { class: 'title' }, h('h1', { tabindex: -1 }, 'Survey map'),
        h('p', null, 'The map is cut into 216 squares (cells) about 5 km wide. Brighter squares look more like places where these species have been reported. Click one to see why. One model covers all four species, so the species list only changes which sightings you see.')),
      h('div', { class: 'tools' }, species.node, verdicts.node, toggle.node),
      h('div', { class: 'stage' }, map.node, BB.legend('ramp', 'abstain', 'record', 'pins', 'bayou', 'out')),
      panel));

    function update() {
      const state = store.get(), plan = M.plan(state);
      const spec = { ...M.planSpec(state, plan), records: c => M.records(c, state.species), route: false };
      if (focus !== 'all') spec.dim = c => c.verdict !== focus;
      map.draw(spec);
      species.set(state.species);
      verdicts.set(focus);
      toggle.set(state, plan);
      dossier(state, plan);
    }
    const first = M.plan(store.get()).stops[0];
    if (store.get().selected == null && first) store.set({ selected: B.cellId(first) });
    update();
    return { update, set: o => { if (o.focus) { focus = o.focus; update(); } } };
  },
};
})();
