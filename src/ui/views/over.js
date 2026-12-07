import { ctx } from '../../state/store.js';
import { findRecord, buildRecord } from '../../state/history.js';
import { header, scorecard, logList, confirmButton } from '../components.js';
import { esc, fmtDur, shortId } from '../../lib/utils.js';

export function renderOver() {
  const m = ctx.S.m;
  const w = m.winner;
  const rec = findRecord(m.id);
  const card = rec || buildRecord(m, 'completed');
  let h = header('Frame ' + m.frame + ' result') + '<main class="wrap over">';
  h += rec
    ? '<div class="saved-badge" role="status"><span>✓ Saved to match history · ' + shortId(rec.id) + '</span><button data-a="go" data-v="rec-' + esc(rec.id) + '">View record</button></div>'
    : '<div class="banner" role="alert">This result could not be saved to history on this device. Export a backup from the History tab.</div>';
  const over = w.score - m.target;
  h += '<section class="card hero-win" style="--tc:' + w.color + '"><div class="label eyebrow">Frame ' + m.frame + ' · target ' + m.target + ' · ' + fmtDur(card.durationMs) + '</div>' +
    '<h1>' + esc(w.name) + ' wins</h1><div class="num score">' + w.score + '</div>' +
    '<p>' + (over > 0 ? 'Finished ' + over + ' over the target' : 'Hit the target exactly') + '</p></section>';

  const sides = m.mode === 'team'
    ? m.teams.map((t) => ({ id: t.id, name: t.name, color: t.color }))
    : m.order.map((id) => ({ id, name: m.players[id].name, color: m.players[id].color }));
  h += '<section class="card pad14"><div class="label mb8">Frames won this session</div><div class="frames">' +
    sides.map((s) => '<span class="pill big" style="--tc:' + s.color + '"><i></i>' + esc(s.name) + ' <span class="num">' + (m.framesWon[s.id] || 0) + '</span></span>').join('') + '</div></section>';

  h += scorecard(card);
  h += '<div class="btns"><button class="primary" data-a="newFrame">Next frame · same players</button>' +
    '<button class="ghost" data-a="openEdit">✎ Edit result · names, scores, target</button>' +
    '<button class="ghost" data-a="undo">↶ Undo last shot and keep playing</button>' +
    '<button class="ghost" data-a="editPlayers">New match · change players or target</button>' +
    confirmButton('reset', 'reset', 'Full reset (history is kept)', 'Tap again to clear the current match') + '</div>';
  h += '<details class="card log" id="log"' + (ctx.ui.logOpen ? ' open' : '') + '><summary><span>Frame log <span class="label ml6">' + m.log.length + ' entries</span></span><span class="chev">▾</span></summary>' + logList(m.log) + '</details>';
  return h + '</main>';
}

export function renderMenu() {
  const m = ctx.S.m;
  return '<div class="scrim" data-a="closeMenu"><div class="sheet" role="dialog" aria-modal="true" aria-label="Match menu" data-stop="1">' +
    '<h3>Match</h3><p>Frame ' + m.frame + ' · target ' + m.target + ' · progress saves automatically on this device.</p>' +
    '<div class="btn-row"><button class="ghost" data-a="go" data-v="history">History · ' + ctx.H.length + '</button><button class="ghost" data-a="go" data-v="stats">Player stats</button></div>' +
    '<button class="ghost" data-a="openEdit">✎ Edit players, scores &amp; target</button>' +
    '<button class="ghost" data-a="newFrame">Start new frame · same players</button>' +
    '<button class="ghost" data-a="editPlayers">New match · change players or target</button>' +
    confirmButton('reset', 'reset', 'Full reset (history is kept)', 'Tap again to clear the current match') +
    '<p class="m0">Leaving a match before anyone wins saves it to History as unfinished.</p>' +
    '<button class="ghost" data-a="closeMenu">Close</button></div></div>';
}
