(function () {
'use strict';
const BB = window.BB;
const { h, f2, f3, n, table, replace } = BB.dom;
const METHODS = [['model', 'BayouBio model'], ['water', 'Distance to water'], ['density', 'Nearby records']];

function dots(host, rows, lo, hi) {
  const at = v => (Math.min(hi, Math.max(lo, v)) - lo) / (hi - lo) * 100;
  replace(host, rows.map(([label, value, folds, cls]) => {
    const mean = h('i', { class: 'mean' });
    mean.style.left = `${at(value)}%`;
    return h('div', { class: `strip ${cls || ''}` }, h('p', null, label, ' ', h('b', { class: 'num' }, f3(value))),
      h('div', { class: 'track' }, folds.map((v, i) => {
        const d = h('i', { class: 'fold', title: `Block group ${i + 1}: ${f3(v)}` });
        d.style.left = `${at(v)}%`;
        return d;
      }), mean));
  }), h('p', { class: 'note num axis-note' }, `axis: AUC ${f2(lo)} to ${f2(hi)}. 0.5 is a coin flip, 1.0 is perfect.`));
}

function swarm(X) {
  const diffs = X.blockings.flatMap(b => [b.model - b.water, b.model - b.density, b.model - b.downtown]);
  const span = Math.ceil(Math.max(...diffs.map(Math.abs)) * 20) / 20;
  const at = v => (v + span) / (2 * span) * 100;
  return h('div', null, [['water', 'distance to water', X.beatsWater], ['density', 'nearby records', X.beatsDensity], ['downtown', 'distance from downtown only', X.beatsDowntown]].map(([key, label, wins]) => {
    const track = h('div', { class: 'track zeroed' }), stack = {};
    for (const b of X.blockings) {
      const d = b.model - b[key], bin = Math.round(at(d) / 3);
      stack[bin] = (stack[bin] || 0) + 1;
      const headline = b.size === 3 && !b.ox && !b.oy;
      const dot = h('i', { class: `${d > 0 ? 'ahead' : 'behind'}${headline ? ' headline' : ''}`, title: `${b.size} by ${b.size} blocks, offset ${b.ox}, ${b.oy}: ${d > 0 ? '+' : ''}${f3(d)}` });
      dot.style.left = `${at(d)}%`;
      dot.style.bottom = `${(stack[bin] - 1) * 11 + 2}px`;
      track.append(dot);
    }
    track.style.height = `${Math.max(...Object.values(stack)) * 11 + 8}px`;
    return h('div', { class: 'strip swarm' }, h('p', null, `Against ${label}: ahead in `, h('b', { class: 'num' }, `${wins} of ${X.blockings.length}`)), track);
  }), h('p', { class: 'note' }, `Each dot is one way of drawing the blocks. Position: model AUC minus the other method’s, from -${f2(span)} (left edge) to +${f2(span)}. Right of the line, the model is ahead. The ringed dot is the setup quoted above.`));
}

(BB.pages = BB.pages || {}).proof = {
  title: 'Test results',
  render(root) {
    const M = BB.model, A = M.A, B = M.B, T = M.T, X = M.X, rk = A.ranking;
    const fold = c => B.blockFold(c);
    let view = 0, marks = 'errors', picks = 'model';
    const map = BB.map({ label: 'Held-out blocks: the chosen block group is scored by a model that never saw it.' });
    const foldChoice = BB.choice('fold', 'Which group is hidden', [{ value: 0, label: 'Group 1' }, { value: 1, label: 'Group 2' }, { value: 2, label: 'Group 3' }, { value: 'all', label: 'All three' }],
      v => { view = v === 'all' ? 'all' : +v; marks = 'errors'; update(); });
    const pickChoice = BB.choice('picks', 'Show the 12 squares each method would pick', METHODS.map(([value, label]) => ({ value, label })),
      v => { picks = v; marks = 'picks'; view = 'all'; update(); });
    const foldScores = h('div'), mapNote = h('p', { class: 'note' }), legend = h('div');

    const score = (title, items, note) => h('section', { class: 'score' }, h('h3', null, title),
      h('dl', null, items.map(([label, value, mine]) => h('div', { class: mine ? 'mine' : '' }, h('dd', { class: 'num' }, value), h('dt', null, label)))),
      h('p', null, note));

    const bins = A.calibration;
    const cal = h('div', { class: 'calibration' }, bins.filter(b => b.n).map(b => {
      const bar = (cls, v) => { const i = h('i', { class: cls }); i.style.width = `${v * 100}%`; return h('div', { class: 'cal-bar' }, i, h('span', { class: 'num' }, f2(v))); };
      return h('div', { class: 'cal-row' }, h('p', null, `Score ${b.lo.toFixed(1)} to ${b.hi.toFixed(1)}`, h('small', null, ` ${b.n} squares`)),
        bar('said', b.meanPred), bar('seen', b.observedRate));
    }), h('p', { class: 'note' }, 'Grey bar: the model’s average score. Cream bar: the share of those hidden squares that had sightings (0 to 1). Equal bars mean the score can be taken at face value. No square scored above 0.8.'));

    const sdMax = Math.max(...A.cells.map(c => c.uncertainty));
    const sdBins = Array.from({ length: 14 }, (_, i) => A.cells.filter(c => Math.min(13, Math.floor(c.uncertainty / .01)) === i).length);
    const tallest = Math.max(...sdBins);
    const spread = h('div', null, h('div', { class: 'columns' }, sdBins.map((k, i) => {
      const bar = h('i', { class: i >= 8 ? 'over' : '', title: `${k} cells with spread ${f2(i / 100)} to ${f2((i + 1) / 100)}` });
      bar.style.height = `${k / tallest * 100}%`;
      return h('div', null, bar);
    })), h('p', { class: 'note num' }, `Across: how much a square’s score swings, 0.00 to ${f2(sdBins.length / 100)}. Up: number of squares (tallest column ${tallest}). Largest swing ${f3(sdMax)}.`),
      h('p', null, 'The data was reshuffled 60 times and the model refit each time. Teal columns are above 0.08, where a middling score gets no call. No square reaches 0.15, where any score would.'));

    const tallowMap = BB.map({ label: 'Chinese tallow records, 185 of 216 cells: nearly everywhere.' });

    const hidden = BB.dom.more('See which squares were hidden', h('p', { class: 'note' }, 'Squares are hidden in blocks about 15 km wide, in three groups, so the model cannot copy from next-door squares (Roberts et al. 2017; Ploton et al. 2020).'),
      h('div', { class: 'holdout' },
        h('div', { class: 'stage' }, map.node, legend),
        h('aside', null, foldChoice.node, foldScores, pickChoice.node, mapNote)));
    root.append(h('div', { class: 'proof' },
      h('div', { class: 'title' }, h('h1', { tabindex: -1 }, 'Does it work?'),
        h('p', null, 'Only partly. We hid parts of the map, then checked the model’s guesses there (spatial-block holdout).')),
      h('div', { class: 'scores' },
        score('In this setup it beats both simple rules', [['BayouBio model', f3(A.aucModelMean), true], ['Distance to water', f3(A.aucWaterMean)], ['Nearby records', f3(A.aucDensityMean)]],
          `AUC: how often a square with sightings is ranked above one without. 0.5 is a coin flip, 1.0 is perfect, so this is a modest win. Three groups: ${A.aucModelFolds.map(f3).join(' / ')}. All pooled: ${f3(A.aucOofPooled)}. Data: ${n(A.recordsUsed)} records in ${A.totalCells} squares.`),
        score('But its top 12 picks find fewer', [['BayouBio model', `${rk.oofCaptureModel}`, true], ['Distance to water', `${rk.oofCaptureWater}`], ['Nearby records', `${rk.oofCaptureDensity}`]],
          'Of each method’s 12 top-ranked hidden squares, how many had sightings (higher is better). The model loses this one. A good AUC does not prove a good plan (Lobo et al. 2008).')),
      h('section', null, h('h2', null, 'Redrawn 29 ways, distance from downtown alone does better'),
        h('p', null, `We redrew the hidden blocks ${X.blockings.length} ways. The model beat distance to water in ${X.beatsWater} and nearby records in ${X.beatsDensity}. But a model that only knows how far a square is from downtown, a stand-in for where people look, lost to ours in just ${X.beatsDowntown} (average ${f3(X.downtownAllLayouts)} against our ${f3(X.modelAllLayouts)}). So we cannot show the model has learned where these species live, beyond where people report things.`), swarm(X)),
      hidden,
      BB.dom.more('Can the scores be trusted?',
      h('section', null, h('h2', null, 'Low scores cannot be trusted'), cal,
        h('p', null, `${Math.round(bins[0].observedRate * 100)}% of the squares scored under 0.2 had sightings, though only 9 cells fall there. Scores from 0.6 to 0.8 were close to what happened.`)),
      h('section', null, h('h2', null, 'Most scores swing by 0.05 to 0.09'), spread)),
      BB.dom.more('A check on Chinese tallow',
      h('section', { class: 'control', id: 'control' },
        h('div', null, h('h2', null, 'Chinese tallow is already almost everywhere'),
          h('p', null, `A check on an invasive tree. Dark squares have a sighting: ${T.presenceCells} of ${T.totalCells}, from ${n(T.recordsUsed)} records. Here the model (AUC ${f3(T.aucModelMean)}) does worse than counting nearby records (${f3(T.aucDensityMean)}).`),
          h('p', null, 'So BayouBio makes no tallow plan.')),
        h('div', { class: 'stage' }, tallowMap.node)))));

    function update() {
      const held = c => view === 'all' || fold(c) === view;
      const oofBand = c => `b${M.band(c.oof)}`;
      if (marks === 'picks') {
        const chosen = new Set(A.captureCells[picks]);
        map.draw({ fill: oofBand, records: c => c.count, mark: c => chosen.has(B.cellId(c)) ? 'pick' : null });
        const hit = A.captureCells[picks].filter(i => M.cells[i].y).length;
        mapNote.textContent = `Outlined: the 12 squares picked by ${METHODS.find(m => m[0] === picks)[1]}. ${hit} of them have sightings.`;
        replace(legend, BB.legend('ramp', 'record', 'pick', 'bayou'));
      } else {
        const miss = c => !held(c) ? null : c.y && c.oof < .5 ? 'low' : !c.y && c.oof >= .5 ? 'high' : null;
        map.draw({ fill: oofBand, records: c => c.count, dim: c => !held(c), mark: miss });
        const list = A.cells.filter(held);
        mapNote.textContent = `${list.length} hidden squares checked. ${list.filter(c => miss(c) === 'low').length} with sightings scored under 0.5, and ${list.filter(c => miss(c) === 'high').length} without sightings scored 0.5 or higher. No sighting may just mean nobody looked.`;
        replace(legend, BB.legend('ramp', 'record', 'low', 'high', 'bayou'));
      }
      const pick = arr => view === 'all' ? null : arr[view];
      dots(foldScores, [
        ['BayouBio model', pick(A.aucModelFolds) ?? A.aucModelMean, view === 'all' ? A.aucModelFolds : [], 'mine'],
        ['Distance to water', pick(A.aucWaterFolds) ?? A.aucWaterMean, view === 'all' ? A.aucWaterFolds : []],
        ['Nearby records', pick(A.aucDensityFolds) ?? A.aucDensityMean, view === 'all' ? A.aucDensityFolds : []],
      ], .5, .7);
      foldScores.prepend(h('p', { class: 'scope' }, view === 'all' ? 'Model ranks best on average (AUC, three groups)' : `Ranking score on hidden group ${view + 1} (AUC)`));
      foldChoice.set(marks === 'picks' ? null : view);
      pickChoice.set(marks === 'picks' ? picks : null);
    }
    tallowMap.draw({ cells: M.tallow, fill: c => c.y ? 'b4' : 'b0' });
    update();
    return {
      update() {},
      set(o) { if (o.view != null) { hidden.open = true; view = o.view; marks = 'errors'; update(); } },
      key(e) { if (e.key === ' ') { view = view === 'all' ? 0 : view === 2 ? 'all' : view + 1; marks = 'errors'; update(); return true; } },
    };
  },
};
})();
