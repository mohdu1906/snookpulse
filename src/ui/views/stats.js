import { ctx } from '../../state/store.js';
import { aggregate } from '../../state/history.js';
import { header } from '../components.js';
import { esc, pct } from '../../lib/utils.js';

const record = (x) => x.played + ' played · ' + x.won + ' won · ' + (x.played - x.won) + ' lost';

function playerCard(p, i) {
  return '<button class="card scard" data-a="statFilter" data-n="' + esc(p.name) + '" style="--tc:' + (i === 0 ? 'var(--accent)' : 'var(--line)') + '">' +
    '<div class="head"><div class="minw0"><div class="nm">' + (i + 1) + '. ' + esc(p.name) + '</div><div class="sub">' + record(p) + '</div></div>' +
    '<div class="rate"><span class="num">' + pct(p.won, p.played) + '</span><span class="label">Win rate</span></div></div>' +
    '<div class="sgrid">' +
    '<div><b' + (p.pts < 0 ? ' class="neg"' : '') + '>' + p.pts + '</b><small>Total pts</small></div>' +
    '<div><b>' + Math.round((p.pts / p.played) * 10) / 10 + '</b><small>Avg / match</small></div>' +
    '<div><b class="accent">' + p.high + '</b><small>Highest brk</small></div>' +
    '<div><b>' + p.breaks + '</b><small>Breaks</small></div>' +
    '<div><b>' + p.potted + '</b><small>Balls potted</small></div>' +
    '<div><b' + (p.fouls ? ' class="neg"' : '') + '>' + (p.fouls ? '−' + p.fouls : 0) + '</b><small>Fouls ×' + p.foulCount + '</small></div>' +
    '</div></button>';
}

function teamCard(t, i) {
  return '<button class="card scard" data-a="statFilter" data-n="' + esc(t.name) + '" style="--tc:' + esc(t.color) + '">' +
    '<div class="head"><div class="minw0"><div class="nm">' + (i + 1) + '. ' + esc(t.name) + '</div><div class="sub">' + record(t) + '</div></div>' +
    '<div class="rate"><span class="num">' + pct(t.won, t.played) + '</span><span class="label">Win rate</span></div></div>' +
    '<div class="sgrid"><div><b>' + t.pts + '</b><small>Total pts</small></div><div><b>' + Math.round(t.pts / t.played) + '</b><small>Avg / match</small></div><div><b>' + t.best + '</b><small>Best total</small></div></div>' +
    '<div class="sub m0">Players: ' + t.members.map(esc).join(', ') + '</div></button>';
}

export function renderStats() {
  const A = aggregate(ctx.H);
  let h = header('Career stats') + '<main class="wrap page"><div><h1>Career stats</h1><div class="sub">Totals from every completed match saved on this device</div></div>';
  if (!A.completed) {
    return h + '<div class="card emptybox"><div>No completed matches yet.</div><div class="small">Finish a frame and every player\'s wins, points, fouls and best breaks start adding up here.</div><button class="primary narrow" data-a="go" data-v="match">Go to match</button></div></main>';
  }
  h += '<div class="tiles">' +
    '<div class="card tile"><span class="label">Matches</span><span class="num">' + A.completed + '</span><small>' + A.unfinished + ' unfinished not counted</small></div>' +
    '<div class="card tile"><span class="label">Best break ever</span><span class="num accent">' + (A.best ? A.best.high : 0) + '</span><small>' + (A.best ? esc(A.best.name) : 'No breaks yet') + '</small></div>' +
    '<div class="card tile"><span class="label">Players</span><span class="num">' + A.players.length + '</span><small>' + A.teams.length + ' teams</small></div>' +
    '<div class="card tile"><span class="label">Points scored</span><span class="num">' + A.total + '</span><small>All players, all matches</small></div></div>';
  const tab = ctx.ui.statTab;
  h += '<div class="seg"><button data-a="statTab" data-v="players" aria-pressed="' + (tab === 'players') + '">Players</button><button data-a="statTab" data-v="teams" aria-pressed="' + (tab === 'teams') + '">Teams</button></div>';
  if (tab === 'teams') {
    h += A.teams.length ? A.teams.map(teamCard).join('') : '<div class="card emptybox">No team matches yet. Play in Teams mode to see team records.</div>';
  } else {
    h += A.players.map(playerCard).join('');
  }
  return h + '<div class="sub center">Tap a player or team to see their matches in History.</div></main>';
}
