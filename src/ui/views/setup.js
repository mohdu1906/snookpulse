import { ctx } from '../../state/store.js';
import { savedPlayers } from '../../state/history.js';
import { header } from '../components.js';
import { LIMITS, TARGETS, TEAM_COLORS, TEAM_NAMES, TEAM_COUNTS } from '../../config/constants.js';
import { esc, norm } from '../../lib/utils.js';

function savedPlayersSection(st) {
  const saved = savedPlayers();
  if (!saved.length) return '';
  const inMatch = (st.mode === 'team' ? st.teams.slice(0, st.teamCount).flatMap((t) => t.players) : st.solo).map((p) => norm(p.name));
  if (st.mode === 'team' && ctx.ui.addTo >= st.teamCount) ctx.ui.addTo = 0;
  const target = st.mode === 'team'
    ? '<div class="label mb8">Tap a name to add it to</div><div class="seg mb12">' +
      st.teams.slice(0, st.teamCount).map((t, i) =>
        '<button data-a="addTo" data-v="' + i + '" aria-pressed="' + (ctx.ui.addTo === i) + '" class="seg-sm"><span style="color:' + TEAM_COLORS[i] + '">●</span> ' + esc(t.name || TEAM_NAMES[i]) + '</button>').join('') + '</div>'
    : '<div class="label mb10">Tap a name to add them to the match</div>';
  const chips = saved.slice(0, LIMITS.savedChips).map((p) => {
    const used = inMatch.includes(norm(p.name));
    return '<button class="chip" data-a="addSaved" data-n="' + esc(p.name) + '"' + (used ? ' disabled aria-pressed="true" title="Already in this match"' : '') + '>' + (used ? '✓ ' : '+ ') + esc(p.name) + '</button>';
  }).join('');
  return '<section class="card saved-pl"><h2>Saved players</h2>' + target + '<div class="chips">' + chips + '</div></section>';
}

function playerRow(p, j, bind, t, canRemove, numbered) {
  return '<div class="row">' + (numbered ? '<span class="num row-n">' + (j + 1) + '</span>' : '') +
    '<input id="p-' + esc(p.id) + '" class="field" aria-label="Player ' + (j + 1) + ' name" value="' + esc(p.name) + '" placeholder="Player name" data-bind="' + bind + '"' + (t !== 'solo' ? ' data-t="' + t + '"' : '') + ' data-p="' + j + '" maxlength="' + LIMITS.nameMax + '" autocomplete="off" enterkeyhint="next">' +
    '<button class="rm" data-a="rmPlayer" data-t="' + t + '" data-p="' + j + '" aria-label="Remove player"' + (canRemove ? '' : ' disabled') + '>×</button></div>';
}

export function renderSetup() {
  const st = ctx.S.setup;
  const targetNum = Number(st.target);
  const isCustom = !TARGETS.includes(targetNum);
  let h = header('Break &amp; Score · match setup') + '<main class="wrap setup"><div class="stack">';

  h += '<section class="card"><h2>Target score</h2><div class="chips">' +
    TARGETS.map((t) => '<button class="chip" data-a="target" data-v="' + t + '" aria-pressed="' + (targetNum === t) + '">' + t + '</button>').join('') +
    '</div><div class="row mt10"><label class="label nowrap" for="target-input">Custom</label>' +
    '<input id="target-input" class="field big' + (isCustom ? ' is-custom' : '') + '" type="number" inputmode="numeric" min="' + LIMITS.targetMin + '" max="' + LIMITS.targetMax + '" step="1" value="' + esc(st.target) + '" data-bind="target"></div></section>';

  h += '<section class="card"><h2>Game mode</h2><div class="seg">' +
    '<button data-a="mode" data-v="team" aria-pressed="' + (st.mode === 'team') + '">Teams</button>' +
    '<button data-a="mode" data-v="solo" aria-pressed="' + (st.mode === 'solo') + '">Individual</button></div>';
  h += st.mode === 'team'
    ? '<div class="label mt14">Number of teams</div><div class="seg mt8">' + TEAM_COUNTS.map((n) => '<button data-a="teamCount" data-v="' + n + '" aria-pressed="' + (st.teamCount === n) + '">' + n + ' teams</button>').join('') + '</div>'
    : '<p class="hint mt12">Everyone plays for themselves. Turns rotate in the order listed.</p>';
  h += '</section>';

  h += savedPlayersSection(st);

  if (st.mode === 'team') {
    st.teams.slice(0, st.teamCount).forEach((t, i) => {
      h += '<section class="card team-edit" style="--tc:' + TEAM_COLORS[i] + '">' +
        '<label class="label" for="tn-' + i + '">Team ' + (i + 1) + ' name</label>' +
        '<input id="tn-' + i + '" class="field team-name mt6" value="' + esc(t.name) + '" placeholder="' + TEAM_NAMES[i] + '" data-bind="tname" data-t="' + i + '" maxlength="' + LIMITS.teamNameMax + '" autocomplete="off">' +
        '<div class="plist">' + t.players.map((p, j) => playerRow(p, j, 'pname', i, t.players.length > 1, false)).join('') + '</div>' +
        '<button class="add" data-a="addPlayer" data-t="' + i + '">+ Add player</button></section>';
    });
  } else {
    h += '<section class="card"><h2>Players</h2><div class="plist">' + st.solo.map((p, j) => playerRow(p, j, 'sname', 'solo', st.solo.length > 2, true)).join('') +
      '</div><button class="add" data-a="addPlayer" data-t="solo">+ Add player</button></section>';
  }

  h += '<section class="card"><div class="toggle"><div><div class="strong">Allow negative scores</div><div class="hint">Off: fouls stop at zero instead of going below.</div></div>' +
    '<button class="switch" data-a="toggleNeg" aria-pressed="' + !!st.allowNeg + '" aria-label="Allow negative scores"></button></div></section>';
  if (ctx.ui.err) h += '<div class="err" role="alert">' + esc(ctx.ui.err) + '</div>';
  h += '</div></main><div class="start-bar"><div class="wrap"><button class="primary" data-a="start">Start match · ' + esc(st.target || '?') + ' pts</button></div></div>';
  return h;
}
