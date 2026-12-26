// The one hero object: 216 cells over the bayou proxy. Pages only change what it is told to draw.
(function () {
'use strict';
const BB = window.BB;
const { h, s } = BB.dom;
const COLS = 18, ROWS = 12;
BB.map = function (opts = {}) {
  const B = window.BAYOU;
  const CW = B.CELL * B.KM_PER_DEG.lon, CH = B.CELL * B.KM_PER_DEG.lat, W = COLS * CW, H = ROWS * CH;
  const px = lon => (lon - B.BBOX.lonMin) * B.KM_PER_DEG.lon;
  const py = lat => (B.BBOX.latMax - lat) * B.KM_PER_DEG.lat;
  const x0 = c => c.ix * CW, y0 = c => (ROWS - c.iy - 1) * CH;
  const cx = c => x0(c) + CW / 2, cy = c => y0(c) + CH / 2;
  const active = !!opts.onSelect;

  const svg = s('svg', { class: 'map', viewBox: `-0.5 -0.5 ${W + 1} ${H + 1}`, role: active ? 'application' : 'img',
    tabindex: active ? 0 : null, 'aria-label': opts.label || 'Map of Houston in 216 cells of about 5 km, north up' });
  const layer = cls => svg.appendChild(s('g', { class: cls }));
  const cellLayer = layer('cells'), waterLayer = layer('over'), routeLayer = layer('over'), recordLayer = layer('over'),
    markLayer = layer('over'), labelLayer = layer('over'), pinLayer = layer('over'), selLayer = layer('over');

  const rects = [];
  for (let iy = 0; iy < ROWS; iy++) for (let ix = 0; ix < COLS; ix++) {
    const rect = s('rect', { x: ix * CW, y: (ROWS - iy - 1) * CH, width: CW, height: CH });
    rects[iy * COLS + ix] = cellLayer.appendChild(rect);
  }
  for (const [a, b] of B.BAYOU_PROXY)
    waterLayer.append(s('line', { x1: px(a.lon), y1: py(a.lat), x2: px(b.lon), y2: py(b.lat), class: 'bayou' }));
  const dx = px(B.DOWNTOWN.lon), dy = py(B.DOWNTOWN.lat);
  waterLayer.append(s('circle', { cx: dx, cy: dy, r: .6, class: 'downtown' }));
  labelLayer.append(s('text', { x: dx + .6, y: dy + 2.1, class: 'place' }, 'Downtown'));
  // Town centres as published on each town's Wikipedia page, to orient someone new to Houston.
  for (const [name, lon, lat] of [['Katy', -95.8244, 29.7858], ['Sugar Land', -95.6142, 29.5994], ['Pasadena', -95.1739, 29.6761], ['Humble', -95.2647, 29.9981]])
    labelLayer.append(s('circle', { cx: px(lon), cy: py(lat), r: .35, class: 'downtown town' }),
      s('text', { x: px(lon), y: py(lat) - 1.4, class: 'place town' }, name));
  // Names for two of the hand-drawn lines, so they read as bayous.
  for (const [name, lon, lat] of [['Buffalo Bayou', -95.54, 29.79], ['Brays Bayou', -95.45, 29.685]])
    labelLayer.append(s('text', { x: px(lon), y: py(lat), class: 'place town water-name' }, name));

  const pins = new Map();
  let routeKey = '', cellsById = [];

  function drawMark(kind, c) {
    const x = cx(c), y = cy(c);
    const cross = k => `M${x - k} ${y - k}l${2 * k} ${2 * k}m0 ${-2 * k}l${-2 * k} ${2 * k}`;
    if (kind === 'low') return s('circle', { cx: x, cy: y, r: .9, class: 'mk-low' });
    if (kind === 'high') return s('path', { d: cross(.8), class: 'mk-high' });
    if (kind === 'water') return s('rect', { x: x0(c) + .4, y: y0(c) + .4, width: CW - .8, height: CH - .8, class: 'mk-water' });
    if (kind === 'out') return s('path', { d: cross(1.1), class: 'mk-out' });
    if (kind === 'pick') return s('rect', { x: x0(c) + .45, y: y0(c) + .45, width: CW - .9, height: CH - .9, class: 'mk-pick' });
    return null;
  }

  // spec: fill(c) abstain(c) records(c) mark(c) dim(c) stops[] route selected cells
  function draw(spec) {
    cellsById = spec.cells || BB.model.cells;
    recordLayer.textContent = markLayer.textContent = selLayer.textContent = '';
    rects.forEach((rect, id) => {
      const c = cellsById[id];
      const dim = spec.dim ? spec.dim(c) : false;
      // An abstain cell gets no likelihood shade: the model is not saying.
      const fill = spec.abstain && spec.abstain(c) ? 'na' : spec.fill(c);
      rect.setAttribute('class', `cell ${fill}${dim ? ' dim' : ''}`);
      const count = spec.records && !dim ? spec.records(c) : 0;
      if (count) recordLayer.append(s('circle', { cx: cx(c), cy: cy(c), r: Math.min(1.1, .4 + Math.sqrt(count) * .08), class: 'rec' }));
      const mark = spec.mark && spec.mark(c);
      if (mark) markLayer.append(drawMark(mark, c));
    });

    // Town names would sit on top of the sighting dots, so dotted maps keep only Downtown.
    svg.classList.toggle('dotted', !!recordLayer.childElementCount);
    for (const c of spec.also || []) markLayer.append(drawMark('water', c));
    const stops = spec.stops || [];
    const points = spec.route === false ? [] : stops.map(c => `${cx(c)} ${cy(c)}`);
    const key = points.join(',');
    if (key !== routeKey) {
      routeKey = key;
      routeLayer.textContent = '';
      if (points.length > 1) routeLayer.append(s('path', { d: `M${points.join('L')}`, class: 'route' }));
    }
    const keep = new Set(stops.map(B.cellId));
    for (const [id, pin] of pins) if (!keep.has(id)) { pin.remove(); pins.delete(id); }
    for (const c of stops) {
      const id = B.cellId(c);
      let pin = pins.get(id);
      if (!pin) {
        pin = s('g', { class: 'pin' }, s('circle', { cx: cx(c), cy: cy(c), r: 1.75 }), s('text', { x: cx(c), y: cy(c) }));
        pins.set(id, pinLayer.appendChild(pin));
      }
      pin.classList.toggle('locked', !!c.locked);
      pin.querySelector('text').textContent = c.visit;
    }
    if (spec.selected != null) {
      const c = cellsById[spec.selected];
      selLayer.append(s('rect', { x: x0(c) + .25, y: y0(c) + .25, width: CW - .5, height: CH - .5, class: 'sel' }));
    }
    svg.dataset.selected = spec.selected ?? '';
  }

  if (active) {
    svg.addEventListener('click', e => {
      const pt = new DOMPoint(e.clientX, e.clientY).matrixTransform(svg.getScreenCTM().inverse());
      const ix = Math.floor(pt.x / CW), iy = ROWS - 1 - Math.floor(pt.y / CH);
      if (ix >= 0 && iy >= 0 && ix < COLS && iy < ROWS) opts.onSelect(iy * COLS + ix);
    });
    svg.addEventListener('keydown', e => {
      const at = svg.dataset.selected === '' ? null : +svg.dataset.selected;
      if ((e.key === 'Enter' || e.key === ' ') && at != null && opts.onActivate) { e.preventDefault(); return opts.onActivate(at); }
      const step = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key];
      if (!step) return;
      e.preventDefault();
      if (at == null) return opts.onSelect((ROWS - 1) * COLS);
      const ix = Math.min(COLS - 1, Math.max(0, at % COLS + step[0]));
      const iy = Math.min(ROWS - 1, Math.max(0, Math.floor(at / COLS) + step[1]));
      opts.onSelect(iy * COLS + ix);
    });
  }
  return { node: svg, draw };
};

// Legend entries are only the things the current map actually draws.
BB.legend = function (...keys) {
  const ITEMS = {
    ramp: [h('span', { class: 'ramp' }, [0, 1, 2, 3, 4].map(i => h('i', { class: `s${i}` }))), 'Sighting score: dark under 0.3, brightest 0.6 or more'],
    abstain: [h('span', { class: 'k k-na' }), 'No call (too unsure)'],
    record: [h('span', { class: 'k k-dot' }), 'Has sightings (bigger = more)'],
    route: [h('span', { class: 'k k-pin' }), 'Visit, in number order (straight lines, not roads)'],
    pins: [h('span', { class: 'k k-pin' }), 'Planned visit'],
    bayou: [h('span', { class: 'k k-water' }), 'Bayou (drawn by hand, approximate)'],
    out: [h('span', { class: 'k k-x muted' }), 'Left out by you'],
    low: [h('span', { class: 'k k-low' }), 'Had sightings, scored under 0.5'],
    high: [h('span', { class: 'k k-x' }), 'No sighting, scored 0.5 or higher'],
    water: [h('span', { class: 'k k-near' }), 'Simple near-water rule’s picks (a pin inside means both agree)'],
    pick: [h('span', { class: 'k k-pick' }), 'One of this method’s 12 picks'],
  };
  return h('ul', { class: 'legend', 'aria-label': 'Map key' }, keys.map(k => h('li', null, ITEMS[k])));
};
})();
