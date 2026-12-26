// Hash router: one page module at a time, shared state in the store.
(function () {
'use strict';
const BB = window.BB;
const view = document.getElementById('view');
const ROUTES = ['mission', 'map', 'plan', 'proof', 'uncertainty', 'method', 'export'];

if (!BB || !BB.model || !BB.pages) {
  view.textContent = 'The app did not load. Keep index.html in the same folder as data.js, boot.js, lib.browser.js and src, then reload.';
  return;
}

const links = [...document.querySelectorAll('nav a')];
const route = () => { const m = location.hash.match(/^#\/(\w+)/); return m && ROUTES.includes(m[1]) ? m[1] : 'mission'; };
let page = null, shown = null;

function show(focus) {
  const id = route();
  page?.destroy?.();
  page = null;
  view.textContent = '';
  shown = id;
  view.dataset.page = id;
  page = BB.pages[id].render(view);
  document.title = `BayouBio — ${BB.pages[id].title}`;
  const { visited } = BB.store.get();
  if (!visited.includes(id)) BB.store.set({ visited: [...visited, id] });
  for (const a of links) {
    const to = a.hash.slice(2);
    a.classList.toggle('visited', BB.store.get().visited.includes(to));
    if (to === id) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
  }
  if (focus) { scrollTo(0, 0); view.querySelector('h1')?.focus({ preventScroll: true }); }
}

BB.page = () => page;
// Used by the tour: change page now instead of waiting for the hashchange event.
BB.go = id => {
  if (shown === id) return;
  history.pushState(null, '', `#/${id}`);
  show(false);
};

addEventListener('hashchange', () => { if (route() !== shown) show(true); });
addEventListener('popstate', () => { if (route() !== shown) show(true); });
BB.store.subscribe(() => page?.update?.());

addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  const n = Number(e.key);
  if (n >= 1 && n <= ROUTES.length) { location.hash = `#/${ROUTES[n - 1]}`; return; }
  if (e.key === 'Escape') { if (BB.tour.running()) BB.tour.end(); else if (BB.store.get().selected != null) BB.store.set({ selected: null }); return; }
  if (e.defaultPrevented || e.target.closest('button, a, input, summary')) return;
  if (page?.key?.(e)) e.preventDefault();
});
document.getElementById('tour').addEventListener('click', () => BB.tour.start());
document.getElementById('reset').addEventListener('click', () => { BB.tour.end(); BB.store.reset(); show(false); });
document.querySelector('.skip').addEventListener('click', e => { e.preventDefault(); view.focus(); });

show(false);
})();
