(function () {
'use strict';
const BB = window.BB;
const { h, f2, f3, n, replace } = BB.dom;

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
        h('p', null, 'A bayou is a slow-moving creek or river, and Houston is laced with them. Water hyacinth and giant salvinia (floating plants) and apple snails are invasive there. BayouBio helps a field surveyor or volunteer team choose which 12 places to check, using ',
          `${n(A.recordsUsed)} public sighting records. Finding a new patch early matters: giant salvinia can double in a week.`),
        h('p', null, h('b', null, 'Start here: '), 'the pink numbers on the map are the places to visit, in order. Then choose your own number of visits.')),
      h('div', { class: 'mission-map' }, map.node, BB.legend('ramp', 'abstain', ...(store.get().species === 'all' ? [] : ['record']), 'route', 'bayou')),
      h('aside', null, poster,
        h('p', { class: 'catch' }, `Treat it as a lead, not an answer: on hidden test areas, distance from downtown alone usually ranked squares better, and the model’s top ${rk.top.length} found fewer sightings than two simple rules. `, h('a', { href: '#/proof' }, 'See the test.')),
        h('a', { class: 'button', href: '#/plan' }, 'Choose your number of visits'))));

    function update() {
      const state = store.get(), plan = M.plan(state);
      map.draw({ ...M.planSpec(state, plan), selected: null });
      replace(poster,
        stat(String(plan.stops.length), 'places to visit'),
        stat(String(plan.eligibleCount), 'squares (about 5 km) with no sighting yet that could be visited'),
        stat(f2(plan.expectedDetections), `score total of these squares, out of a possible ${plan.stops.length} (random squares: ${f2(plan.randomExpected)}). The model grading itself, not a count of finds.`));
    }
    update();
    return { update };
  },
};
})();
