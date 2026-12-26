// The one hero object: 216 cells over the bayou proxy. Pages only change what it is told to draw.
(function () {
'use strict';
const BB = window.BB;
const { h, s } = BB.dom;
const COLS = 18, ROWS = 12;
let mapCount = 0;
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

  const hatch = `hatch-${++mapCount}`;
  svg.prepend(s('defs', null, s('pattern', { id: hatch, class: 'hatch', width: 1.4, height: 1.4, patternUnits: 'userSpaceOnUse', patternTransform: 'rotate(45)' },
    s('rect', { width: 1.4, height: 1.4 }), s('path', { d: 'M.7 0V1.4' }))));
  const rects = [];
  for (let iy = 0; iy < ROWS; iy++) for (let ix = 0; ix < COLS; ix++) {
    const rect = s('rect', { x: ix * CW, y: (ROWS - iy - 1) * CH, width: CW, height: CH });
    rects[iy * COLS + ix] = cellLayer.appendChild(rect);
  }
  // Mapped waterways (USGS), for orientation only. The model's distances use the hand-drawn lines in lib.js.
  const waters = window.NHD.map(([name, line]) => [name, line.map(([lon, lat]) => [px(lon), py(lat)])]);
  for (const cls of ['bayou casing', 'bayou'])
    for (const [, pts] of waters) waterLayer.append(s('path', { d: `M${pts.join('L')}`, class: cls }));
  const dx = px(B.DOWNTOWN.lon), dy = py(B.DOWNTOWN.lat);
  waterLayer.append(s('circle', { cx: dx, cy: dy, r: .6, class: 'downtown' }));
  // Town centres as published on each town's Wikipedia page, to orient someone new to Houston.
  // Each name lists the places it may sit; after every draw it takes the first one that touches nothing.
  const labels = [];
  const label = (name, cls, spots) => labels.push({ name, spots, node: labelLayer.appendChild(s('text', { class: cls }, name)) });
  const around = (x, y, name) => { const side = name.length * .5 + .9; return [[x, y - 1.3], [x, y + 2.5], [x + side, y + .6], [x - side, y + .6], [x, y - 3.2], [x, y + 4.4]]; };
  label('Downtown', 'place', [...around(dx, dy, 'Downtown'), [dx + 5, dy - 2.6], [dx - 5, dy - 2.6], [dx + 5, dy + 3.8], [dx - 5, dy + 3.8]]);
  for (const [name, lon, lat] of [['Katy', -95.8244, 29.7858], ['Sugar Land', -95.6142, 29.5994], ['Pasadena', -95.1739, 29.6761], ['Humble', -95.2647, 29.9981]]) {
    labelLayer.append(s('circle', { cx: px(lon), cy: py(lat), r: .35, class: 'downtown town' }));
    label(name, 'place town', around(px(lon), py(lat), name));
  }
  // Two names, so the blue lines read as bayous.
  for (const name of ['Buffalo Bayou', 'Brays Bayou']) {
    const pts = waters.filter(w => w[0] === name).flatMap(w => w[1]).filter(([x, y]) => x > 6 && x < W - 6 && y > 3 && y < H - 3);
    label(name, 'place town water-name', pts.flatMap(([x, y]) => [[x, y - 1], [x, y + 2.4], [x, y - 2.6], [x, y + 4]]));
  }

  function placeLabels(stops) {
    const size = matchMedia('(max-width:640px)').matches ? 3.2 : 1.7;
    const segs = waters.flatMap(([, p]) => p.slice(1).map((q, i) => [...p[i], ...q]));
    for (let i = 1; i < stops.length; i++) segs.push([cx(stops[i - 1]), cy(stops[i - 1]), cx(stops[i]), cy(stops[i])]);
    const boxes = [...svg.querySelectorAll('.mk-water, .mk-pick, .mk-low, .mk-high, .mk-out, .sel, .pin circle, .rec, .downtown')]
      .map(el => el.getBBox()).filter(r => r.width).map(r => [r.x, r.y, r.x + r.width, r.y + r.height]);
    const hits = ([l, t, r, b]) => (l < 0 || t < 0 || r > W || b > H ? 100 : 0) +
      boxes.filter(q => l < q[2] && r > q[0] && t < q[3] && b > q[1]).length +
      segs.filter(([x1, y1, x2, y2]) => { for (let k = 0; k <= (Math.hypot(x2 - x1, y2 - y1) > 3 ? 80 : 6); k++) { const x = x1 + (x2 - x1) * k / (Math.hypot(x2 - x1, y2 - y1) > 3 ? 80 : 6), y = y1 + (y2 - y1) * k / (Math.hypot(x2 - x1, y2 - y1) > 3 ? 80 : 6); if (x > l && x < r && y > t && y < b) return true; } return false; }).length;
    for (const { name, spots, node } of labels) {
      node.style.display = '';
      const w = name.length * size * .56 + .5;
      const boxAt = ([x, y]) => [x - w / 2, y - size * .85, x + w / 2, y + size * .3];
      const scored = spots.map(p => [hits(boxAt(p)), p]);
      const best = scored.reduce((m, c) => c[0] < m[0] ? c : m);
      // A name with nowhere clear to go is left off, except Downtown, which the model uses.
      if (best[0] && name !== 'Downtown') { node.style.display = 'none'; continue; }
      node.setAttribute('x', best[1][0]); node.setAttribute('y', best[1][1]);
      boxes.push(boxAt(best[1]));
    }
  }

  const pins = new Map();
  let routeKey = '', cellsById = [], lastStops = [];

  function drawMark(kind, c) {
    const x = cx(c), y = cy(c);
    const cross = k => `M${x - k} ${y - k}l${2 * k} ${2 * k}m0 ${-2 * k}l${-2 * k} ${2 * k}`;
    if (kind === 'low') return s('circle', { cx: x, cy: y, r: .9, class: 'mk-low' });
    const halo = (tag, attrs) => s('g', null, s(tag, { ...attrs, class: `${attrs.class} halo` }), s(tag, attrs));
    if (kind === 'high') return halo('path', { d: cross(.8), class: 'mk-high' });
    if (kind === 'water') { // corner ticks, so blue keeps meaning water
      const l = x0(c) + .5, t = y0(c) + .5, r = x0(c) + CW - .5, b = y0(c) + CH - .5, k = 1.2;
      return halo('path', { d: `M${l} ${t + k}V${t}h${k}M${r - k} ${t}H${r}v${k}M${r} ${b - k}V${b}h${-k}M${l + k} ${b}H${l}v${-k}`, class: 'mk-water' });
    }
    if (kind === 'out') return s('path', { d: cross(1.1), class: 'mk-out' });
    if (kind === 'pick') return halo('rect', { x: x0(c) + .45, y: y0(c) + .45, width: CW - .9, height: CH - .9, class: 'mk-pick' });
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
      rect.style.fill = fill === 'na' && !dim ? `url(#${hatch})` : '';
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
      for (const cls of ['sel halo', 'sel']) selLayer.append(s('rect', { x: x0(c) + .25, y: y0(c) + .25, width: CW - .5, height: CH - .5, class: cls }));
    }
    lastStops = spec.route === false ? [] : stops;
    placeLabels(lastStops);
    requestAnimationFrame(() => placeLabels(lastStops)); // boxes measure as empty until the map is on screen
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
  // A map inside a closed "details" has no size yet; place its names once it does.
  new ResizeObserver(() => cellsById.length && placeLabels(lastStops)).observe(svg);
  return { node: svg, draw };
};

// Legend entries are only the things the current map actually draws.
BB.legend = function (...keys) {
  const ITEMS = {
    ramp: [h('span', { class: 'ramp' }, [0, 1, 2, 3, 4].map(i => h('i', { class: `s${i}` }))), 'Score: pale under 0.3, dark 0.6 or more'],
    abstain: [h('span', { class: 'k k-na' }), 'No call'],
    record: [h('span', { class: 'k k-dot' }), 'Has sightings'],
    route: [h('span', { class: 'k k-pin' }), 'Visits, in order'],
    pins: [h('span', { class: 'k k-pin' }), 'Planned visit'],
    bayou: [h('span', { class: 'k k-water' }), 'Bayou or river (USGS)'],
    out: [h('span', { class: 'k k-x muted' }), 'Left out by you'],
    low: [h('span', { class: 'k k-low' }), 'Had sightings, scored under 0.5'],
    high: [h('span', { class: 'k k-x' }), 'No sighting, scored 0.5 or higher'],
    water: [h('span', { class: 'k k-near' }), 'Near-water rule’s picks'],
    pick: [h('span', { class: 'k k-pick' }), 'One of this method’s 12 picks'],
  };
  return h('ul', { class: 'legend', 'aria-label': 'Map key' }, keys.map(k => h('li', null, ITEMS[k])));
};
})();
