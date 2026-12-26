(function () {
'use strict';
const BB = window.BB = window.BB || {};
const SVG = 'http://www.w3.org/2000/svg';

function add(node, kids) {
  for (const kid of kids.flat()) if (kid != null && kid !== false) node.append(kid);
  return node;
}
// h('button', { class: 'go', onclick: fn }, 'Label')
function h(tag, attrs, ...kids) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) node.addEventListener(k.slice(2), v);
    else node.setAttribute(k, v === true ? '' : v);
  }
  return add(node, kids);
}
function s(tag, attrs, ...kids) {
  const node = document.createElementNS(SVG, tag);
  for (const [k, v] of Object.entries(attrs || {})) if (v != null && v !== false) node.setAttribute(k, v);
  return add(node, kids);
}
const table = (head, rows, cls) => h('div', { class: 'scroll' },
  h('table', { class: cls },
    h('thead', null, h('tr', null, head.map(t => h('th', { scope: 'col' }, t)))),
    h('tbody', null, rows.map(r => h('tr', null, r.map(v => h('td', null, v)))))));

// Fine print sits behind one of these.
const more = (summary, ...kids) => h('details', { class: 'more' }, h('summary', null, summary), ...kids);

BB.dom = {
  h, s, table, more,
  f2: v => v.toFixed(2),
  f3: v => v.toFixed(3),
  n: v => v.toLocaleString('en-US'),
  coord: c => `${c.lat.toFixed(3)} N, ${Math.abs(c.lon).toFixed(3)} W`,
  replace: (node, ...kids) => { node.textContent = ''; return add(node, kids); },
};
})();
