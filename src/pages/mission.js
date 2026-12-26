(function () {
'use strict';
const BB = window.BB;
const { h, n, replace } = BB.dom;

(BB.pages = BB.pages || {}).mission = {
  title: 'Start',
  render(root) {
    const M = BB.model, A = M.A, rk = A.ranking, store = BB.store;
    const map = BB.map({ label: 'Map of the current survey plan. Choose a cell to open it on the Survey Map.',
      onSelect: id => { store.set({ selected: id }); location.hash = '#/map'; } });
    const poster = h('dl', { class: 'poster' });
    const stat = (value, label) => h('div', null, h('dd', { class: 'num' }, value), h('dt', null, label));

    root.append(h('div', { class: 'mission' },
      h('div', { class: 'intro' },
        h('h1', { tabindex: -1 }, 'Where should someone look first for invasive water weeds and snails in Houston?'),
        h('p', null, `Water hyacinth, giant salvinia and apple snails are invading Houston’s bayous (slow creeks). These are 12 places to check, picked using ${n(A.recordsUsed)} public sightings.`)),
      h('div', { class: 'mission-map' }, map.node, BB.legend('ramp', 'abstain', ...(store.get().species === 'all' ? [] : ['record']), 'route', 'bayou')),
      h('aside', null, poster,
        h('p', { class: 'catch' }, `Treat it as a lead, not an answer: on hidden test areas, distance from downtown alone usually ranked squares better, and the model’s top ${rk.top.length} found fewer sightings than two simple rules. `, h('a', { href: '#/proof' }, 'See the test.')),
        h('a', { class: 'button', href: '#/plan' }, 'Choose your number of visits'))));

    function update() {
      const state = store.get(), plan = M.plan(state);
      map.draw({ ...M.planSpec(state, plan), selected: null });
      replace(poster,
        stat(String(plan.stops.length), 'places to visit'),
        stat(String(plan.eligibleCount), 'squares (about 5 km) with no sighting yet that could be visited'));
    }
    update();
    return { update };
  },
};
})();
