// Shared state for every page. Saved in localStorage so a reload keeps the plan.
(function () {
'use strict';
const BB = window.BB = window.BB || {};
const KEY = 'bayoubio.v1';
const DEFAULTS = Object.freeze({ budget: 12, locks: [], excludes: [], species: 'all', includeAbstain: false, selected: null, visited: [] });
const SPECIES = ['all', 'hyacinth', 'salvinia', 'snail'];
const isCell = n => Number.isInteger(n) && n >= 0 && n < 216;
const cellList = v => Array.isArray(v) ? [...new Set(v.filter(isCell))] : [];

// Anything read from storage is untrusted: clamp or drop it.
function clean(raw) {
  const r = raw && typeof raw === 'object' ? raw : {};
  const excludes = cellList(r.excludes);
  return {
    budget: Number.isFinite(r.budget) ? Math.min(24, Math.max(4, Math.round(r.budget))) : DEFAULTS.budget,
    locks: cellList(r.locks).filter(n => !excludes.includes(n)),
    excludes,
    species: SPECIES.includes(r.species) ? r.species : 'all',
    includeAbstain: r.includeAbstain === true,
    selected: isCell(r.selected) ? r.selected : null,
    visited: Array.isArray(r.visited) ? [...new Set(r.visited.filter(v => typeof v === 'string'))] : [],
  };
}

const storage = () => { try { return window.localStorage; } catch { return null; } };
function load() {
  try { return clean(JSON.parse(storage().getItem(KEY))); } catch { return clean(null); }
}
let state = load();
const subscribers = new Set();
function commit(next) {
  state = clean(next);
  try { storage().setItem(KEY, JSON.stringify(state)); } catch { /* private mode: state lasts for this tab */ }
  for (const fn of subscribers) fn(state);
}

BB.store = {
  get: () => state,
  set: patch => commit({ ...state, ...patch }),
  reset: () => commit({ ...DEFAULTS, visited: state.visited }),
  subscribe: fn => (subscribers.add(fn), () => subscribers.delete(fn)),
  toggleLock(id) {
    const on = state.locks.includes(id);
    commit({ ...state, locks: on ? state.locks.filter(n => n !== id) : [...state.locks, id], excludes: state.excludes.filter(n => n !== id) });
  },
  toggleExclude(id) {
    const on = state.excludes.includes(id);
    commit({ ...state, excludes: on ? state.excludes.filter(n => n !== id) : [...state.excludes, id], locks: state.locks.filter(n => n !== id) });
  },
  clean,
};
})();
