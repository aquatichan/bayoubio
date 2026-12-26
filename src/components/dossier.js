// Everything the repo can say about one cell, used by the Survey Map and the Planner.
(function () {
'use strict';
const BB = window.BB;
const { h, f2, coord, replace } = BB.dom;
const NAMES = { hyacinth: 'water hyacinth', salvinia: 'giant salvinia', snail: 'apple snails' };

let scale = 0;
function widest() {
  const M = BB.model;
  if (!scale) for (const c of M.A.cells) for (const g of M.B.contributions(M.A.model, c).groups) scale = Math.max(scale, Math.abs(g.push));
  return scale;
}

function why(c) {
  const M = BB.model;
  const { groups } = M.B.contributions(M.A.model, c);
  return h('div', { class: 'why' },
    h('h3', null, 'What raises or lowers its score'),
    groups.map(g => {
      const bar = h('i', { class: g.push >= 0 ? 'up' : 'down' });
      bar.style.width = `${Math.abs(g.push) / widest() * 50}%`;
      return h('div', { class: 'why-row' },
        h('p', null, g.name, ' ', h('b', { class: 'num' }, `${g.push >= 0 ? '+' : ''}${f2(g.push)}`)),
        h('div', { class: 'why-track' }, bar));
    }),
    BB.dom.more('How to read these bars', h('p', { class: 'note' }, `Right of the line raises the score, left lowers it (model units, log-odds). This square is ${c.distWaterKm.toFixed(1)} km from the nearest hand-drawn line the model uses, which is not the mapped bayou shown. These are patterns, not causes.`)));
}

BB.dossier = function (host, { showWhy = true } = {}) {
  const M = BB.model;
  return function (state, plan) {
    if (state.selected == null) return replace(host, h('p', { class: 'empty' }, 'No square selected. Click the map, or use the arrow keys on it.'));
    const c = M.cells[state.selected];
    const id = state.selected;
    const reason = M.B.abstainReason(c.p, c.uncertainty);
    const stop = plan.path.find(s => M.B.cellId(s) === id);
    const locked = state.locks.includes(id), excluded = state.excludes.includes(id);
    const lockable = c.count === 0 && (state.includeAbstain || c.verdict !== 'abstain');
    const full = !locked && state.locks.length >= state.budget;
    const parts = Object.entries(c.species).filter(([, n]) => n).map(([k, n]) => `${n} ${NAMES[k]}`);
    const status = excluded ? 'You excluded it from the plan.'
      : stop ? `Visit ${stop.visit} of ${plan.path.length}, priority rank ${stop.rank}${locked ? ', locked by you' : ''}.`
      : c.count ? 'Not planned: it already has sightings, so a visit would add nothing new.'
      : !lockable ? 'Not planned: the model makes no call here.'
      : 'Not planned at this budget.';
    replace(host,
      h('p', { class: 'coord num' }, coord(c)),
      h('p', { class: `verdict v-${c.verdict}` }, M.VERDICTS[c.verdict]),
      reason && h('p', { class: 'reason' }, reason === 'spread' ? 'No call: the score swings too much when the data is reshuffled.' : 'No call: the score is near the middle and swings when the data is reshuffled.'),
      h('dl', { class: 'pair' },
        h('div', null, h('dt', null, 'Sighting score, 0 to 1 (higher looks more like reported places)'), h('dd', { class: 'num' }, f2(c.p))),
        h('div', null, h('dt', null, 'Score swing when data is reshuffled (lower is steadier)'), h('dd', { class: 'num' }, f2(c.uncertainty)))),
      h('p', null, c.count ? `${c.count} ${c.count === 1 ? 'sighting' : 'sightings'}: ${parts.join(', ')}.` : 'No sightings. Maybe nobody has looked.'),
      h('p', null, status),
      (lockable || excluded) && h('div', { class: 'row' },
        lockable && h('button', { type: 'button', class: 'quiet', 'aria-pressed': String(locked), disabled: full,
          title: full ? 'Every visit is already locked' : null, onclick: () => BB.store.toggleLock(id) }, locked ? 'Stop keeping' : 'Keep in plan'),
        h('button', { type: 'button', class: 'quiet', 'aria-pressed': String(excluded), onclick: () => BB.store.toggleExclude(id) },
          excluded ? 'Allow again' : 'Leave out')),
      showWhy && why(c),
      BB.dom.more('What the labels mean', h('p', { class: 'note' }, 'Survey first: score 0.6 or more. Monitor: in between. Lower priority: 0.25 or less. No call: the score is too unsteady.')));
  };
};

// Radio group drawn as underlined words.
BB.choice = function (name, legend, options, onPick) {
  const inputs = options.map(o => h('input', { type: 'radio', name, value: o.value, onchange: () => onPick(o.value) }));
  const node = h('fieldset', { class: 'choice' }, h('legend', null, legend),
    options.map((o, i) => h('label', null, inputs[i], h('span', null, o.label, o.count != null && h('small', { class: 'num' }, ` ${o.count}`)))));
  return { node, set: value => inputs.forEach(i => i.checked = i.value === String(value)) };
};

// The counterfactual shared by Map and Planner: should plans use abstain cells?
BB.abstainToggle = function () {
  const box = h('input', { type: 'checkbox', onchange: e => {
    const includeAbstain = e.target.checked, { locks } = BB.store.get();
    // A lock on an abstain cell means nothing once abstain cells are off again.
    BB.store.set({ includeAbstain, locks: includeAbstain ? locks : locks.filter(id => BB.model.cells[id].verdict !== 'abstain') });
  } });
  const count = h('p', { class: 'note' });
  const node = h('div', { class: 'toggle' }, h('label', null, box, h('span', null, 'Also plan visits to "no call" squares')), count);
  return { node, set(state, plan) {
    box.checked = state.includeAbstain;
    count.textContent = `${plan.eligibleCount} squares can be visited.` + (state.includeAbstain ? ' Some of these have scores the model says not to trust.' : '');
    count.classList.toggle('warn', state.includeAbstain);
  } };
};
})();
