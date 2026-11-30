// Hash routes: '' (match) · #history · #stats · #rec-<id>

export function currentView() {
  const h = (location.hash || '').replace(/^#/, '');
  if (h === 'history' || h === 'stats') return h;
  if (/^rec-[a-z0-9]+$/.test(h)) return h;
  return 'match';
}

/**
 * Navigate to a view.
 * @returns {boolean} true when a 'hashchange' event will follow; false when the caller must re-render itself.
 */
export function go(view) {
  if (view === 'match') {
    if (location.hash) history.replaceState(null, '', location.pathname + location.search);
    return false;
  }
  if (location.hash === '#' + view) return false;
  location.hash = view;
  return true;
}
