// Reusable HTML fragments. All user text goes through esc().

import logoSvg from '../assets/logo.svg?raw';
import { ctx } from '../state/store.js';
import { currentView } from './router.js';
import { BALL_BY_VALUE } from '../config/constants.js';
import { esc, fmtTime } from '../lib/utils.js';

const LOGO = logoSvg.replace('<svg ', '<svg class="logo" aria-hidden="true" focusable="false" ');

function tabs() {
  const { S, H } = ctx;
  const v = currentView();
  const live = S.m && S.phase === 'play';
  const items = [
    ['match', live ? '<span class="live"></span>Live match' : 'Match'],
    ['history', 'History · ' + H.length],
    ['stats', 'Stats'],
  ];
  return '<nav class="wrap tabs" aria-label="Sections">' + items.map(([id, label]) => {
    const cur = v === id || (id === 'history' && v.startsWith('rec-'));
    return '<button data-a="go" data-v="' + id + '"' + (cur ? ' aria-current="page"' : '') + '>' + label + '</button>';
  }).join('') + '</nav>';
}

/** Sticky app header: logo, subtitle, undo/menu on the match screens, section tabs elsewhere. */
export function header(sub) {
  const { S, ui } = ctx;
  const view = currentView();
  const controls = view === 'match' && S.phase !== 'setup' && !!S.m;
  const showTabs = !(view === 'match' && S.phase === 'play');
  const last = S.undo[S.undo.length - 1];
  return '<header class="top"><div class="wrap">' + LOGO +
    '<div class="brand">Snook<span>Pulse</span><small>' + sub + '</small></div>' +
    (controls
      ? '<button class="icon-btn undo" data-a="undo"' + (last ? '' : ' disabled') + ' aria-label="Undo last action" title="' + esc(last ? 'Undo: ' + last.label : 'Nothing to undo') + '">↶<span class="txt"> Undo</span></button>' +
        '<button class="icon-btn" data-a="menu" aria-label="Match menu">☰</button>'
      : '') +
    '</div>' + (showTabs ? tabs() : '') + '</header>' +
    (ui.storeWarn ? '<div class="wrap" style="padding-top:12px"><div class="banner" role="alert">' + esc(ui.storeWarn) + '</div></div>' : '') +
    (ui.notice ? '<div class="wrap" style="padding-top:12px"><div class="banner info" role="status"><span>' + esc(ui.notice) + '</span><button data-a="dismissNotice" aria-label="Dismiss">✕</button></div></div>' : '');
}

export function statCells(st) {
  return '<span class="stat"><b class="' + (st.pts < 0 ? 'neg' : '') + '">' + st.pts + '</b><small>Pts</small></span>' +
    '<span class="stat"><b>' + st.high + '</b><small>High brk</small></span>' +
    '<span class="stat f"><b class="' + (st.fouls ? '' : 'zero') + '">' + (st.fouls ? '−' + st.fouls : '0') + '</b><small>Fouls' + (st.foulCount ? ' ×' + st.foulCount : '') + '</small></span>';
}

const LOG_DOT = { foul: 'var(--danger)', break: 'var(--accent)', win: 'var(--accent)', undo: 'var(--warn)', end: 'var(--warn)' };

/** Chronological event list. `full` = record timeline (no auto-scroll id). */
export function logList(entries, full = false) {
  if (!entries.length) return '<ol><li class="empty">No shots yet. Every pot, break and foul will appear here.</li></ol>';
  return '<ol' + (full ? '' : ' id="log-list"') + '>' + entries.map((e) => {
    const ball = e.k === 'pot' && e.ball ? BALL_BY_VALUE[e.v] : null;
    const dot = ball ? ball.c : LOG_DOT[e.k] || 'var(--line)';
    const text = e.k === 'break' || e.k === 'win' ? '<b>' + esc(e.text) + '</b>' : esc(e.text);
    return '<li class="' + esc(e.k) + '"><time>' + fmtTime(e.t) + '</time><span class="dot" style="--bc:' + dot + '"></span><span>' + text + '</span></li>';
  }).join('') + '</ol>';
}

/** Player/team scorecard table for a history record. */
export function scorecard(rec) {
  const row = (p) => '<tr><td>' + (p.won ? '<span class="star">★ </span>' : '') + esc(p.name) + '</td>' +
    '<td class="n' + (p.pts < 0 ? ' neg' : '') + '">' + p.pts + '</td><td class="n">' + p.high + '</td><td class="n">' + p.breaks + '</td><td class="n">' + p.potted + '</td>' +
    '<td class="n' + (p.fouls ? ' neg' : '') + '">' + (p.fouls ? '−' + p.fouls + ' (' + p.foulCount + ')' : '0') + '</td></tr>';
  const byPts = (a, b) => b.pts - a.pts;
  let body = '';
  if (rec.mode === 'team') {
    for (const t of rec.teams.slice().sort((a, b) => b.total - a.total)) {
      const status = t.total >= rec.target ? 'reached ' + rec.target : rec.target - t.total + ' short of ' + rec.target;
      body += '<tr class="grp"><td><span class="pill" style="--tc:' + esc(t.color) + '"><i></i>' + esc(t.name) + '</span></td><td class="n">' + t.total + '</td><td colspan="4" class="grp-note">' + status + '</td></tr>';
      body += rec.players.filter((p) => p.teamId === t.id).sort(byPts).map(row).join('');
    }
  } else {
    body = rec.players.slice().sort(byPts).map(row).join('');
  }
  return '<section class="card scorecard"><div class="tbl-wrap"><table><thead><tr><th>Player</th><th>Pts</th><th>High brk</th><th>Breaks</th><th>Balls</th><th>Fouls</th></tr></thead><tbody>' + body + '</tbody></table></div></section>';
}

/** A destructive button that needs two taps. */
export function confirmButton(action, armedKey, label, confirmLabel, extra = '') {
  const armed = ctx.ui.armed === armedKey;
  return '<button class="ghost danger' + (armed ? ' armed' : '') + '" data-a="' + action + '"' + extra + '>' + (armed ? confirmLabel : label) + '</button>';
}
