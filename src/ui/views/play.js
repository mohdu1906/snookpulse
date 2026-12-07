import { ctx } from '../../state/store.js';
import { teamIndexOf, teamTotal, nextPlayer, sideScore } from '../../state/selectors.js';
import { header, statCells, logList } from '../components.js';
import { BALLS, BALL_BY_VALUE, FOUL_VALUES, QUICK_CUSTOM, LIMITS } from '../../config/constants.js';
import { esc } from '../../lib/utils.js';

function activeCard(m) {
  const { ui } = ctx;
  const a = m.active;
  const st = m.stats[a];
  const ti = teamIndexOf(m, a);
  const team = ti >= 0 ? m.teams[ti] : null;
  const remaining = Math.max(0, m.target - sideScore(m, a));
  const nx = nextPlayer(m);
  return '<section class="card active' + (ui.fx === 'foul' ? ' foul-flash' : '') + '" aria-live="polite">' +
    '<div class="label accent">At the table</div>' +
    '<button class="edit-pill" data-a="openEdit" aria-label="Edit players, scores and target">✎ Edit</button>' +
    '<div class="who mt4"><div class="name">' + esc(m.players[a].name) + '</div>' +
    (team ? '<span class="pill" style="--tc:' + team.color + '"><i></i>' + esc(team.name) + '</span>' : '') + '</div>' +
    '<div class="grid"><div><div class="label">Current break</div><div id="brk" class="num brk' + (ui.fx === 'pop' ? ' pop' : '') + '">' + m.curBreak + '</div></div>' +
    '<div><div class="label">' + (team ? 'Own pts' : 'Score') + '</div><div class="num val' + (st.pts < 0 ? ' neg' : '') + '">' + st.pts + '</div></div>' +
    '<div><div class="label">To win</div><div class="num val">' + remaining + '</div></div></div>' +
    '<div class="balls-line" aria-label="Balls in this break">' + m.breakBalls.map((v) => '<span style="--bc:' + (BALL_BY_VALUE[v] ? BALL_BY_VALUE[v].c : 'var(--muted)') + '" title="' + v + '"></span>').join('') + '</div>' +
    '<div class="next">Next up: <b>' + esc(m.players[nx.pid].name) + '</b>' + (m.mode === 'team' ? ' · ' + esc(m.teams[nx.ti].name) : '') + ' &nbsp;·&nbsp; tap any player to hand them the table</div>' +
    '</section>';
}

function teamBoard(m) {
  const totals = m.teams.map((t) => teamTotal(m, t));
  const lead = Math.max(...totals);
  return '<div class="board multi">' + m.teams.map((t, i) => {
    const tot = totals[i];
    const rem = Math.max(0, m.target - tot);
    const pct = Math.max(0, Math.min(100, (tot / m.target) * 100));
    const fw = m.framesWon[t.id] || 0;
    return '<section class="card team' + (t.pids.includes(m.active) ? ' on' : '') + '" style="--tc:' + t.color + '">' +
      '<div class="head"><div class="minw0"><div class="tname">' + esc(t.name) + (tot === lead && tot > 0 ? ' <span class="label accent">Leads</span>' : '') + '</div>' +
      '<div class="num total' + (tot < 0 ? ' neg' : '') + '">' + tot + '</div></div>' +
      '<div class="rem"><b>' + rem + '</b> to win' + (m.frame > 1 || fw ? '<br>Frames ' + fw : '') + '</div></div>' +
      '<div class="bar" role="img" aria-label="' + Math.round(pct) + '% of target"><i style="width:' + pct + '%"></i></div>' +
      '<div class="players">' + t.pids.map((id) =>
        '<button class="prow' + (id === m.active ? ' on' : '') + '" data-a="setActive" data-p="' + esc(id) + '"><span class="pn">' + esc(m.players[id].name) +
        (id === m.active ? '<small>Playing · break ' + m.curBreak + '</small>' : '') + '</span>' + statCells(m.stats[id]) + '</button>').join('') +
      '</div></section>';
  }).join('') + '</div>';
}

function soloBoard(m) {
  const sorted = m.order.slice().sort((x, y) => m.stats[y].pts - m.stats[x].pts);
  return '<section class="card team" style="--tc:var(--accent)"><div class="head"><div class="tname">Standings</div><div class="rem">Target <b>' + m.target + '</b></div></div><div class="players">' +
    sorted.map((id, i) => {
      const st = m.stats[id];
      const rem = Math.max(0, m.target - st.pts);
      const pct = Math.max(0, Math.min(100, (st.pts / m.target) * 100));
      const fw = m.framesWon[id] || 0;
      return '<button class="prow' + (id === m.active ? ' on' : '') + '" data-a="setActive" data-p="' + esc(id) + '">' +
        '<span class="pn">' + (i + 1) + '. ' + esc(m.players[id].name) + '<small>' + rem + ' to win' + (fw ? ' · frames ' + fw : '') + (id === m.active ? ' · playing' : '') + '</small>' +
        '<span class="bar mini" style="--tc:' + m.players[id].color + '"><i style="width:' + pct + '%"></i></span></span>' + statCells(st) + '</button>';
    }).join('') + '</div></section>';
}

function dock(m) {
  const { ui } = ctx;
  const name = esc(m.players[m.active].name);
  let pad;
  if (ui.pad === 'foul') {
    pad = '<div class="pad-title"><span>Foul by <b>' + name + '</b> · ends the break, deducts points, passes the turn</span></div>' +
      FOUL_VALUES.map((v) => '<button class="ball foulb" data-a="foul" data-v="' + v + '" aria-label="Foul minus ' + v + '"><b>−' + v + '</b></button>').join('') +
      '<div class="custom"><input id="foul-input" class="field" type="number" inputmode="numeric" min="1" max="' + LIMITS.foulMax + '" step="1" placeholder="Other" aria-label="Custom foul points" enterkeyhint="done"><button class="go danger" data-a="foulCustom">Deduct</button></div>';
  } else if (ui.pad === 'custom') {
    pad = '<div class="pad-title"><span>Add custom points to <b class="accent">' + name + '</b> (adds to break)</span></div>' +
      '<div class="custom"><input id="custom-input" class="field" type="number" inputmode="numeric" min="1" max="' + LIMITS.customPointsMax + '" step="1" placeholder="Points" aria-label="Custom points" enterkeyhint="done"><button class="go" data-a="addCustom">Add</button><button class="cancel" data-a="pad" data-v="balls" aria-label="Back to balls">✕</button></div>' +
      QUICK_CUSTOM.map((v) => '<button class="ball alt" data-a="potCustom" data-v="' + v + '" aria-label="Plus ' + v + ' points"><b>+' + v + '</b></button>').join('');
  } else {
    pad = BALLS.map((b) => '<button class="ball' + (b.v === 7 ? ' black' : '') + '" style="--bc:' + b.c + (b.ink ? ';--bi:' + b.ink : '') + '" data-a="pot" data-v="' + b.v + '" aria-label="' + b.n + ' plus ' + b.v + '"><b>+' + b.v + '</b></button>').join('') +
      '<button class="ball alt" data-a="pad" data-v="custom" aria-label="Custom points"><b>+#</b></button>';
  }
  return '<div class="dock"><div class="wrap"><div class="pad">' + pad + '</div><div class="actions">' +
    '<button class="act foul" data-a="pad" data-v="' + (ui.pad === 'foul' ? 'balls' : 'foul') + '" aria-pressed="' + (ui.pad === 'foul') + '">' + (ui.pad === 'foul' ? 'Cancel' : 'Foul −') + '</button>' +
    '<button class="act end" data-a="endTurn">End turn ▸</button></div></div></div>';
}

export function renderPlay() {
  const m = ctx.S.m;
  let h = header('Frame ' + m.frame + ' · to ' + m.target) + '<main class="wrap play">';
  h += activeCard(m);
  h += m.mode === 'team' ? teamBoard(m) : soloBoard(m);
  h += '<details class="card log" id="log"' + (ctx.ui.logOpen ? ' open' : '') + '><summary><span>Match log <span class="label ml6">' + m.log.length + ' entries</span></span><span class="chev">▾</span></summary>' + logList(m.log) + '</details>';
  h += '</main>' + dock(m);
  return h;
}
