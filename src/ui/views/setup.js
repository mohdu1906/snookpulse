import { ctx } from '../../state/store.js';
import { savedPlayers } from '../../state/history.js';
import { header } from '../components.js';
import { LIMITS, TARGETS, TEAM_COLORS, TEAM_NAMES } from '../../config/constants.js';
import { esc, norm } from '../../lib/utils.js';

const QUICK_ADD_MAX = 8;

/** Most recent saved match, offered as a one-tap "Play again". */
function lastMatch() {
  return ctx.H.reduce((a, r) => (!a || r.endedAt > a.endedAt ? r : a), null);
}

function lineup(rec) {
  if (rec.mode === 'team') {
    return rec.teams.map((t) => rec.players.filter((p) => p.teamId === t.id).map((p) => esc(p.name)).join(' & ')).join(' vs ');
  }
  return rec.players.map((p) => esc(p.name)).join(', ');
}

function playAgainCard() {
  const rec = lastMatch();
  if (!rec) return '';
  return '<button class="card again" data-a="playAgain" data-v="' + esc(rec.id) + '">' +
    '<span class="again-icon" aria-hidden="true">▶</span>' +
    '<span class="minw0"><b>Play again</b><small>' + lineup(rec) + ' · first to ' + rec.target + '</small></span></button>';
}

function quickAdd(st, t) {
  const inMatch = new Set((st.mode === 'team' ? st.teams.slice(0, st.teamCount).flatMap((x) => x.players) : st.solo).map((p) => norm(p.name)));
  const list = savedPlayers().filter((p) => !inMatch.has(norm(p.name))).slice(0, QUICK_ADD_MAX);
  if (!list.length) return '';
  return '<div class="quick"><span class="label">Tap to add</span>' +
    list.map((p) => '<button class="qchip" data-a="quickAdd" data-t="' + t + '" data-n="' + esc(p.name) + '">+ ' + esc(p.name) + '</button>').join('') + '</div>';
}

function playerRow(p, j, bind, t, canRemove) {
  return '<div class="row">' +
    '<input id="p-' + esc(p.id) + '" class="field" aria-label="Player ' + (j + 1) + ' name" value="' + esc(p.name) + '" placeholder="Player name" data-bind="' + bind + '"' + (t !== 'solo' ? ' data-t="' + t + '"' : '') + ' data-p="' + j + '" maxlength="' + LIMITS.nameMax + '" autocomplete="off" enterkeyhint="next">' +
    '<button class="rm" data-a="rmPlayer" data-t="' + t + '" data-p="' + j + '" aria-label="Remove player"' + (canRemove ? '' : ' disabled') + '>×</button></div>';
}

export function renderSetup() {
  const st = ctx.S.setup;
  const targetNum = Number(st.target);
  const isCustom = !TARGETS.includes(targetNum);
  let h = header('Break &amp; Score · new match') + '<main class="wrap setup"><div class="stack">';

  h += playAgainCard();

  // Mode + target in one compact card
  h += '<section class="card"><div class="seg">' +
    '<button data-a="mode" data-v="team" aria-pressed="' + (st.mode === 'team') + '">Teams</button>' +
    '<button data-a="mode" data-v="solo" aria-pressed="' + (st.mode === 'solo') + '">Individual</button></div>' +
    '<div class="label mt14">First to</div><div class="chips mt8">' +
    TARGETS.map((t) => '<button class="chip" data-a="target" data-v="' + t + '" aria-pressed="' + (targetNum === t) + '">' + t + '</button>').join('') +
    '<input id="target-input" class="field chip-input' + (isCustom ? ' is-custom' : '') + '" type="number" inputmode="numeric" min="' + LIMITS.targetMin + '" max="' + LIMITS.targetMax + '" step="1" value="' + (isCustom ? esc(st.target) : '') + '" placeholder="Other" aria-label="Custom target score" data-bind="target" enterkeyhint="done">' +
    '</div></section>';

  if (st.mode === 'team') {
    st.teams.slice(0, st.teamCount).forEach((t, i) => {
      h += '<section class="card team-edit" style="--tc:' + TEAM_COLORS[i] + '">' +
        '<div class="row team-head"><input id="tn-' + i + '" class="field team-name" aria-label="Team ' + (i + 1) + ' name" value="' + esc(t.name) + '" placeholder="' + TEAM_NAMES[i] + '" data-bind="tname" data-t="' + i + '" maxlength="' + LIMITS.teamNameMax + '" autocomplete="off">' +
        (st.teamCount > 2 ? '<button class="rm" data-a="removeTeam" data-t="' + i + '" aria-label="Remove ' + esc(t.name || TEAM_NAMES[i]) + '">×</button>' : '') + '</div>' +
        '<div class="plist">' + t.players.map((p, j) => playerRow(p, j, 'pname', i, t.players.length > 1)).join('') + '</div>' +
        '<button class="add" data-a="addPlayer" data-t="' + i + '">+ Add player</button>' + quickAdd(st, i) + '</section>';
    });
    if (st.teamCount < 4) h += '<button class="add add-team" data-a="addTeam">+ Add team</button>';
  } else {
    h += '<section class="card"><div class="plist">' + st.solo.map((p, j) => playerRow(p, j, 'sname', 'solo', st.solo.length > 2)).join('') +
      '</div><button class="add" data-a="addPlayer" data-t="solo">+ Add player</button>' + quickAdd(st, 'solo') + '</section>';
  }

  h += '<details class="card more"><summary>More options</summary><div class="toggle mt12"><div><div class="strong">Allow negative scores</div><div class="hint">Off: fouls stop at zero instead of going below.</div></div>' +
    '<button class="switch" data-a="toggleNeg" aria-pressed="' + !!st.allowNeg + '" aria-label="Allow negative scores"></button></div></details>';
  if (ctx.ui.err) h += '<div class="err" role="alert">' + esc(ctx.ui.err) + '</div>';
  h += '</div></main><div class="start-bar"><div class="wrap"><button class="primary" data-a="start">Start · first to ' + esc(st.target || '?') + '</button></div></div>';
  return h;
}
