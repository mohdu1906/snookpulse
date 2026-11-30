import { ctx, saveLive } from '../state/store.js';
import { currentView } from './router.js';
import { renderSetup } from './views/setup.js';
import { renderPlay } from './views/play.js';
import { renderOver, renderMenu } from './views/over.js';
import { renderHistory, renderRecord } from './views/history.js';
import { renderStats } from './views/stats.js';
import { esc } from '../lib/utils.js';

let root = null;

export function mount(el) { root = el; }

function viewHTML() {
  const { S } = ctx;
  const v = currentView();
  if (v === 'history') return renderHistory();
  if (v === 'stats') return renderStats();
  if (v.startsWith('rec-')) return renderRecord(v.slice(4));
  if (S.phase === 'over' && S.m && S.m.winner) return renderOver();
  if (S.phase === 'play' && S.m) return renderPlay();
  return renderSetup();
}

function syncDockHeight() {
  const dock = document.querySelector('.dock');
  document.documentElement.style.setProperty('--dock-h', dock ? dock.offsetHeight + 'px' : '0px');
}

export function render() {
  if (!root) return;
  const { ui, S } = ctx;
  let html = viewHTML();
  if (ui.menu && S.m && currentView() === 'match') html += renderMenu();
  if (ui.toast) {
    // Re-rendering recreates the toast; a negative delay keeps its fade where it was.
    const elapsed = Math.min(2000, Date.now() - ui.toast.id);
    html += '<div id="toast" class="toast' + (ui.toast.bad ? ' bad' : '') + '" role="status" style="animation-delay:-' + elapsed + 'ms">' + esc(ui.toast.text) + '</div>';
  }
  const y = window.scrollY;
  root.innerHTML = html;
  window.scrollTo(0, y);
  ui.fx = null;
  const list = document.getElementById('log-list');
  if (list) list.scrollTop = list.scrollHeight;
  syncDockHeight();
}

/** Persist the live state, then redraw. */
export function commit() {
  saveLive();
  render();
}

export { syncDockHeight };
