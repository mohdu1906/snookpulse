// Edit screens: the live match editor (bottom sheet) and the saved-record editor (form).

import { ctx } from '../../state/store.js';
import { savedPlayers } from '../../state/history.js';
import { removeBlocker } from '../../state/edit.js';
import { LIMITS, TARGETS } from '../../config/constants.js';
import { esc, norm } from '../../lib/utils.js';

function playerRow(m, pid) {
  const p = m.players[pid];
  const st = m.stats[pid];
  const armed = ctx.ui.armed === 'rm-' + pid;
  const blocked = removeBlocker(pid);
  return '<div class="ed-row' + (pid === m.active ? ' is-active' : '') + '">' +
    '<input class="field ed-name" value="' + esc(p.name) + '" aria-label="Name" data-edit="pname" data-p="' + esc(pid) + '" maxlength="' + LIMITS.nameMax + '" autocomplete="off" enterkeyhint="done">' +
    '<div class="stepper"><button class="step" data-a="adj" data-p="' + esc(pid) + '" data-v="-1" aria-label="One point less for ' + esc(p.name) + '">−</button>' +
    '<input class="field ed-pts num' + (st.pts < 0 ? ' neg' : '') + '" type="number" inputmode="numeric" step="1" value="' + st.pts + '" aria-label="Points for ' + esc(p.name) + '" data-edit="pts" data-p="' + esc(pid) + '" enterkeyhint="done">' +
    '<button class="step" data-a="adj" data-p="' + esc(pid) + '" data-v="1" aria-label="One point more for ' + esc(p.name) + '">+</button></div>' +
    '<button class="rm' + (armed ? ' armed' : '') + '" data-a="rmLive" data-p="' + esc(pid) + '"' + (blocked ? ' disabled title="' + esc(blocked) + '"' : '') + ' aria-label="Remove ' + esc(p.name) + '">' + (armed ? 'Sure?' : '×') + '</button></div>';
}

function addRow(m, where) {
  const inMatch = new Set(Object.values(m.players).map((p) => norm(p.name)));
  const quick = savedPlayers().filter((p) => !inMatch.has(norm(p.name))).slice(0, 6);
  return '<div class="row mt8"><input id="add-' + where + '" class="field" placeholder="Add a player" aria-label="New player name" maxlength="' + LIMITS.nameMax + '" autocomplete="off" enterkeyhint="done" data-addto="' + where + '">' +
    '<button class="ghost small-btn" data-a="addLive" data-t="' + where + '">Add</button></div>' +
    (quick.length ? '<div class="quick">' + quick.map((p) => '<button class="qchip" data-a="quickLive" data-t="' + where + '" data-n="' + esc(p.name) + '">+ ' + esc(p.name) + '</button>').join('') + '</div>' : '');
}

export function renderEditSheet() {
  const m = ctx.S.m;
  const isPreset = TARGETS.includes(m.target);
  let h = '<div class="scrim" data-a="closeEdit"><div class="sheet edit-sheet" role="dialog" aria-modal="true" aria-label="Edit match" data-stop="1">' +
    '<div class="sheet-head"><h3>Edit match</h3><button class="done-btn" data-a="closeEdit">Done</button></div>' +
    '<p>Changes apply straight away. One tap on Undo reverses everything changed here.</p>';

  h += '<div class="label">First to</div><div class="chips">' +
    TARGETS.map((t) => '<button class="chip" data-a="editTarget" data-v="' + t + '" aria-pressed="' + (m.target === t) + '">' + t + '</button>').join('') +
    '<input class="field chip-input' + (isPreset ? '' : ' is-custom') + '" type="number" inputmode="numeric" min="' + LIMITS.targetMin + '" max="' + LIMITS.targetMax + '" value="' + (isPreset ? '' : m.target) + '" placeholder="Other" aria-label="Custom target" data-edit="target" enterkeyhint="done"></div>';

  h += '<div class="label mt14">Players · names, points</div>';
  if (m.mode === 'team') {
    m.teams.forEach((t, ti) => {
      h += '<div class="ed-team" style="--tc:' + t.color + '">' +
        '<input class="field team-name" value="' + esc(t.name) + '" aria-label="Team name" data-edit="tname" data-t="' + ti + '" maxlength="' + LIMITS.teamNameMax + '" autocomplete="off" enterkeyhint="done">' +
        t.pids.map((pid) => playerRow(m, pid)).join('') + addRow(m, ti) + '</div>';
    });
  } else {
    h += '<div class="ed-team" style="--tc:var(--accent)">' + m.order.map((pid) => playerRow(m, pid)).join('') + addRow(m, 'solo') + '</div>';
  }

  h += '<div class="toggle mt14"><div><div class="strong">Allow negative scores</div><div class="hint">Off: scores stop at 0.</div></div>' +
    '<button class="switch" data-a="editNeg" aria-pressed="' + !!m.allowNeg + '" aria-label="Allow negative scores"></button></div>';
  h += '<button class="primary mt14" data-a="closeEdit">Done</button></div></div>';
  return h;
}

/** Form for correcting a saved match. Values are read when the person taps Save. */
export function renderRecordEditor(r) {
  const row = (p) => '<div class="rec-row">' +
    '<input class="field" value="' + esc(p.name) + '" aria-label="Player name" data-rec="name" data-p="' + esc(p.id) + '" maxlength="' + LIMITS.nameMax + '" autocomplete="off">' +
    '<label class="mini"><span>Pts</span><input class="field num" type="number" inputmode="numeric" step="1" value="' + p.pts + '" data-rec="pts" data-p="' + esc(p.id) + '" aria-label="Points for ' + esc(p.name) + '"></label>' +
    '<label class="mini"><span>Fouls</span><input class="field num" type="number" inputmode="numeric" min="0" step="1" value="' + p.fouls + '" data-rec="fouls" data-p="' + esc(p.id) + '" aria-label="Foul points for ' + esc(p.name) + '"></label></div>';
  let h = '<section class="card pad14 rec-edit"><h2 class="h2">Edit match record</h2><p class="hint">Fix names, points or foul points. Team totals and the winner update when you save.</p>';
  if (r.mode === 'team') {
    for (const t of r.teams) {
      h += '<div class="ed-team" style="--tc:' + esc(t.color) + '"><input class="field team-name" value="' + esc(t.name) + '" aria-label="Team name" data-rec="team" data-t="' + esc(t.id) + '" maxlength="' + LIMITS.teamNameMax + '">' +
        r.players.filter((p) => p.teamId === t.id).map(row).join('') + '</div>';
    }
  } else {
    h += '<div class="ed-team" style="--tc:var(--accent)">' + r.players.map(row).join('') + '</div>';
  }
  h += '<div class="btn-row mt14"><button class="ghost" data-a="cancelRec">Cancel</button><button class="primary" data-a="saveRec" data-v="' + esc(r.id) + '">Save</button></div></section>';
  return h;
}
