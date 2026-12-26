(function () {
'use strict';
const BB = window.BB;
const { h, s, f2, coord, replace } = BB.dom;
const W = 320, H = 190, L = 30, R = 8, T = 22, BOT = 26;

// Sum of model scores against budget, for the plan and for random picks. Not a count of finds.
function curveChart(curve, budget, onPick) {
  const max = curve.length - 1, top = Math.max(1, curve[max].expected, curve[max].random);
  const x = n => L + n / Math.max(1, max) * (W - L - R);
  const y = v => H - BOT - v / top * (H - T - BOT);
  const line = key => curve.map((p, i) => `${i ? 'L' : 'M'}${x(p.n).toFixed(1)} ${y(p[key]).toFixed(1)}`).join('');
  const here = curve[Math.min(budget, max)];
  const svg = s('svg', { viewBox: `0 0 ${W} ${H}`, class: 'curve', role: 'img',
    'aria-label': `At ${budget} visits the picks have a score total of ${f2(here.expected)} and random squares ${f2(here.random)}.` },
    s('path', { d: `M${L} ${T}V${H - BOT}H${W - R}`, class: 'axis' }),
    [0, .5, 1].map(k => s('text', { x: L - 5, y: y(top * k) + 3, class: 'tick end' }, Math.round(top * k))),
    [0, 24, max].map(v => s('text', { x: x(v), y: H - BOT + 12, class: 'tick' }, v)),
    s('text', { x: (L + W) / 2, y: H - 2, class: 'tick' }, 'number of visits'),
    s('text', { x: 2, y: 9, class: 'tick start' }, 'score total'),
    s('path', { d: line('random'), class: 'random' }), s('path', { d: line('expected'), class: 'expected' }),
    s('text', { x: x(max * .66), y: y(curve[Math.round(max * .66)].expected) - 8, class: 'name expected-name end' }, 'model’s picks'),
    s('text', { x: x(max * .66), y: y(curve[Math.round(max * .66)].random) + 15, class: 'name start' }, 'random squares'),
    s('line', { x1: x(here.n), x2: x(here.n), y1: T, y2: H - BOT, class: 'cursor' }),
    s('circle', { cx: x(here.n), cy: y(here.random), r: 3.5, class: 'dot-random' }),
    s('circle', { cx: x(here.n), cy: y(here.expected), r: 4, class: 'dot-expected' }));
  svg.addEventListener('click', e => {
    const box = svg.getBoundingClientRect();
    onPick(((e.clientX - box.left) / box.width * W - L) / (W - L - R) * max);
  });
  return svg;
}

(BB.pages = BB.pages || {}).plan = {
  title: 'Planner',
  render(root) {
    const M = BB.model, store = BB.store, B = M.B;
    const map = BB.map({ onSelect: id => store.set({ selected: id }),
      label: 'Planner map. Arrow keys move between cells. Enter locks a cell into the plan.',
      onActivate: id => { const c = M.cells[id]; if (!c.count && (c.verdict !== 'abstain' || store.get().includeAbstain)) store.toggleLock(id); } });
    const slider = h('input', { type: 'range', id: 'budget', min: 4, max: 24, step: 1, oninput: e => store.set({ budget: +e.target.value }) });
    const big = h('output', { class: 'num huge', for: 'budget' });
    const numbers = h('dl', { class: 'pair' }), gain = h('p', { class: 'note' }), chart = h('div'), lists = h('div', { class: 'lists' }), both = h('p', { class: 'note' });
    const toggle = BB.abstainToggle();
    const cellPanel = h('div', { class: 'dossier compact', 'aria-live': 'polite' });
    const dossier = BB.dossier(cellPanel, { showWhy: false });
    const chips = (title, ids, action, label) => ids.length > 0 && h('div', null, h('h3', null, title),
      h('ul', { class: 'cells-list' }, ids.map(id => h('li', null, h('span', { class: 'num' }, coord(M.cells[id])),
        h('button', { type: 'button', class: 'link', onclick: () => action(id) }, label)))));

    root.append(h('div', { class: 'two' },
      h('div', { class: 'title' }, h('h1', { tabindex: -1 }, 'Plan your visits'),
        h('p', null, 'Drag the slider to the number of visits you can make.')),
      h('div', { class: 'stage' }, map.node, BB.legend('ramp', 'abstain', ...(store.get().species === 'all' ? [] : ['record']), 'route', 'water', 'bayou', 'out')),
      h('aside', null,
        h('label', { class: 'budget', for: 'budget' }, 'Number of visits you can make'), h('div', { class: 'budget-row' }, big, slider),
        numbers,
        h('p', { class: 'note' }, 'The model grading its own picks, not a count of finds. No visit has been made.'),
        cellPanel, lists,
        BB.dom.more('Compare with going nearest a bayou', both),
        BB.dom.more('Score totals and route length', gain, chart, h('p', { class: 'note' }, 'Click the chart to set the number.')),
        BB.dom.more('Options', h('p', { class: 'note' }, 'Click a square on the map to keep it in the plan or leave it out.'), toggle.node),
        h('a', { class: 'button', href: '#/export' }, 'Open the field plan'))));

    function update() {
      const state = store.get(), plan = M.plan(state);
      const near = B.nearWaterPlan(M.A.cells, state);
      map.draw({ ...M.planSpec(state, plan), also: near });
      const ids = new Set(near.map(B.cellId));
      const shared = plan.stops.filter(c => ids.has(B.cellId(c))).length;
      // The same comparison on hidden test areas, so agreement is not oversold.
      const water = new Set(M.A.captureCells.water);
      const agreed = M.A.captureCells.model.filter(i => water.has(i));
      const hits = agreed.filter(i => M.cells[i].y).length, rk = M.A.ranking;
      replace(both, h('b', null, `${shared} of ${plan.stops.length} visits are also picked by a simple rule: go nearest a bayou (corner marks). `),
        `Agreement is not proof. In the hidden-area test with 12 picks each, squares both chose had sightings ${hits} of ${agreed.length} times, the model ${rk.oofCaptureModel} of 12 and the near-water rule ${rk.oofCaptureWater} of 12. The near-water list is a fair alternative.`);
      slider.value = state.budget;
      big.textContent = state.budget;
      replace(numbers,
        h('div', null, h('dt', null, 'Score total of your picks'), h('dd', { class: 'num' }, f2(plan.expectedDetections))),
        h('div', null, h('dt', null, 'Score total of random squares'), h('dd', { class: 'num' }, f2(plan.randomExpected))));
      const curve = B.expectedCurve(M.A.cells, state);
      const here = Math.min(state.budget, curve.length - 1);
      gain.textContent = (here ? `The last visit adds ${f2(curve[here].expected - curve[here - 1].expected)} to the total. The route is ${plan.km.toFixed(0)} km in straight lines, not by road.` : 'Every square is left out. Allow some to make a plan.') +
        (plan.stops.length < state.budget ? ` Only ${plan.stops.length} squares can be visited.` : '') +
        (plan.locksLeftOut ? ` ${plan.locksLeftOut} locked ${plan.locksLeftOut === 1 ? 'square does' : 'squares do'} not fit this budget.` : '');
      replace(chart, h('h3', null, 'Its picks score higher than random squares'), curveChart(curve, state.budget, v => store.set({ budget: v })));
      replace(lists, chips('Locked', state.locks, store.toggleLock, 'unlock'), chips('Excluded', state.excludes, store.toggleExclude, 'allow'));
      toggle.set(state, plan);
      dossier(state, plan);
    }
    update();
    return { update };
  },
};
})();
