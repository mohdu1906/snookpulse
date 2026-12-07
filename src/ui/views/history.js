import { ctx } from '../../state/store.js';
import { filterHistory, findRecord } from '../../state/history.js';
import { header, scorecard, logList, confirmButton } from '../components.js';
import { renderRecordEditor } from './edit.js';
import { esc, fmtDate, fmtDay, fmtTime, fmtDur, shortId } from '../../lib/utils.js';

const MODE_FILTERS = [['all', 'All'], ['team', 'Teams'], ['solo', 'Individual'], ['unfinished', 'Unfinished']];
const DATE_FILTERS = [['all', 'Any date'], ['today', 'Today'], ['7', 'Last 7 days'], ['30', 'Last 30 days']];

const headline = (r) => (r.winner ? esc(r.winner.name) + ' won' : 'Unfinished' + (r.leader ? ' · ' + esc(r.leader.name) + ' led' : ''));
const headScore = (r) => (r.winner ? r.winner.score : r.leader ? r.leader.score : 0);

function card(r) {
  const line = r.mode === 'team'
    ? r.teams.slice().sort((a, b) => b.total - a.total).map((t) => esc(t.name) + ' ' + t.total).join(' · ')
    : r.players.slice().sort((a, b) => b.pts - a.pts).map((p) => esc(p.name) + ' ' + p.pts).join(' · ');
  const top = r.players.reduce((a, p) => (p.high > a.high ? p : a), { high: 0, name: '' });
  return '<button class="hcard" data-a="go" data-v="rec-' + esc(r.id) + '" style="--tc:' + (r.winner ? esc(r.winner.color) : 'var(--line)') + '">' +
    '<div class="top-line"><span>' + fmtDate(r.endedAt) + '</span><span>' + shortId(r.id) + '</span></div>' +
    '<div class="win"><b>' + headline(r) + '</b><span class="num">' + headScore(r) + '<span class="of">/' + r.target + '</span></span></div>' +
    '<div class="who">' + line + '</div>' +
    '<div class="tags">' + (r.status === 'completed' ? '<span class="tag ok">Completed</span>' : '<span class="tag warn">Unfinished</span>') +
    '<span class="tag">' + (r.mode === 'team' ? r.teams.length + ' teams' : 'Individual · ' + r.players.length) + '</span><span class="tag">' + fmtDur(r.durationMs) + '</span>' +
    (top.high ? '<span class="tag">High brk ' + top.high + ' · ' + esc(top.name) + '</span>' : '') + '</div></button>';
}

export function historyList() {
  const { H, ui } = ctx;
  if (!H.length) {
    return '<div class="card emptybox"><div>No matches saved yet.</div><div class="small">Every frame you finish is saved here automatically, with its full scorecard and shot-by-shot timeline.</div><button class="primary narrow" data-a="go" data-v="match">Go to match</button></div>';
  }
  const list = filterHistory(H, { q: ui.hq, mode: ui.hMode, date: ui.hDate });
  if (!list.length) return '<div class="card emptybox">No matches fit these filters.<button class="ghost narrow" data-a="clearFilters">Clear filters</button></div>';
  return '<div class="label">' + list.length + ' of ' + H.length + ' matches · newest first</div><div class="hlist">' + list.map(card).join('') + '</div>';
}

export function renderHistory() {
  const { H, ui } = ctx;
  let h = header('Match history') + '<main class="wrap page">';
  h += '<div><h1>Match history</h1><div class="sub">Saved permanently on this device · ' + H.length + ' matches</div></div>';
  if (H.length) {
    h += '<section class="card filters"><input id="h-search" class="field" type="search" placeholder="Search a player, team or winner" value="' + esc(ui.hq) + '" aria-label="Search matches" enterkeyhint="search">' +
      '<div class="chips sm">' + MODE_FILTERS.map(([v, l]) => '<button class="chip" data-a="hMode" data-v="' + v + '" aria-pressed="' + (ui.hMode === v) + '">' + l + '</button>').join('') + '</div>' +
      '<div class="chips sm">' + DATE_FILTERS.map(([v, l]) => '<button class="chip" data-a="hDate" data-v="' + v + '" aria-pressed="' + (ui.hDate === v) + '">' + l + '</button>').join('') + '</div></section>';
  }
  h += '<div id="h-list" class="stack">' + historyList() + '</div>';
  h += '<section class="card backup"><h2 class="h2">Backup &amp; restore</h2>' +
    '<div class="hint">History lives on this device only. Export a backup file to keep it safe or move it to another phone, then import it there.</div>' +
    '<div class="btn-row"><button class="ghost" data-a="exportFile">⤓ Export backup</button><button class="ghost" data-a="exportCopy">Copy backup</button></div>' +
    '<label class="label" for="bk-text">Import: paste a backup or choose a file</label>' +
    '<textarea id="bk-text" placeholder="Paste backup JSON here">' + esc(ui.importText) + '</textarea>' +
    '<div class="btn-row"><button class="ghost" data-a="importText">Import pasted</button><label class="ghost file-btn">Choose file<input id="bk-file" type="file" accept=".json,application/json,text/plain"></label></div>' +
    (H.length ? confirmButton('deleteAll', 'delall', 'Delete all history', 'Tap again to delete all ' + H.length + ' matches') : '') +
    '</section>';
  return h + '</main>';
}

export function renderRecord(id) {
  const r = findRecord(id);
  let h = header('Match record') + '<main class="wrap page"><button class="back" data-a="go" data-v="history">← All matches</button>';
  if (!r) return h + '<div class="card emptybox">This match is no longer in history. It may have been deleted, or reopened with Undo.</div></main>';
  if (ctx.ui.recEdit === r.id) return h + renderRecordEditor(r) + '</main>';
  const color = r.winner ? esc(r.winner.color) : 'var(--warn)';
  h += '<section class="card hero-win" style="--tc:' + color + '"><div class="label eyebrow">' + shortId(r.id) + ' · ' + (r.status === 'completed' ? 'Completed' : 'Unfinished') + (r.editedAt ? ' · edited' : '') + '</div>' +
    '<h1>' + (r.winner ? esc(r.winner.name) + ' won' : 'No winner') + '</h1><div class="num score">' + headScore(r) + '</div>' +
    '<p>' + (r.winner ? 'Target ' + r.target : r.leader ? esc(r.leader.name) + ' led when play stopped · target ' + r.target : 'Target ' + r.target) + '</p></section>';
  const facts = [
    [fmtDay(r.startedAt), 'Date'], [fmtTime(r.startedAt), 'Started'], [fmtDur(r.durationMs), 'Duration'],
    [r.mode === 'team' ? 'Teams' : 'Individual', 'Mode'], [r.target, 'Target'], [r.allowNeg ? 'Allowed' : 'Off', 'Negatives'],
  ];
  h += '<section class="card pad14"><div class="sgrid facts">' + facts.map(([v, l]) => '<div><b>' + esc(v) + '</b><small>' + l + '</small></div>').join('') + '</div></section>';
  h += scorecard(r);
  h += '<details class="card log timeline" open><summary><span>Scoring timeline <span class="label ml6">' + r.log.length + ' events</span></span><span class="chev">▾</span></summary>' + logList(r.log, true) + '</details>';
  h += '<div class="btns"><button class="primary" data-a="rematch" data-v="' + esc(r.id) + '">Rematch · same players</button>' +
    '<button class="ghost" data-a="editRec" data-v="' + esc(r.id) + '">✎ Edit this record</button>' +
    confirmButton('deleteRec', 'del-' + r.id, 'Delete this record', 'Tap again to delete this match', ' data-v="' + esc(r.id) + '"') + '</div>';
  return h + '</main>';
}
