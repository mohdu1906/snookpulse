// Editing a match in progress (or a just-finished result): target, names, players, score corrections.
// One "Edit" session = one undo step, so a single Undo reverses everything changed in the editor.
// Every action returns '' on success or a message explaining why it was refused.

import { ctx } from './store.js';
import { snapshot, log, endBreak, declareWinner, sidesAtTarget } from './match.js';
import { removeRecord } from './history.js';
import { teamIndexOf } from './selectors.js';
import { LIMITS, TEAM_COLORS } from '../config/constants.js';
import { uid, norm, cleanName, toInt } from '../lib/utils.js';

const M = () => ctx.S.m;

function editable() {
  return !!M() && ctx.S.phase === 'play';
}

/** Take the undo snapshot once, on the first change of this edit session. */
function touch() {
  if (!ctx.ui.editSnap) {
    snapshot('Edit match');
    ctx.ui.editSnap = true;
  }
}

/** Open the editor. From the result screen this reopens the frame (Undo puts the result back). */
export function startEdit() {
  const m = M();
  if (!m) return 'There is no match to edit.';
  ctx.ui.editSnap = false;
  if (ctx.S.phase === 'over' && m.winner) {
    snapshot('Edit result');
    ctx.ui.editSnap = true;
    removeRecord(m.id);
    m.framesWon[m.winner.id] = Math.max(0, (m.framesWon[m.winner.id] || 0) - 1);
    log('edit', 'Result reopened to edit (was ' + m.winner.name + ' ' + m.winner.score + ')');
    m.winner = null;
    ctx.S.phase = 'play';
  }
  return '';
}

/**
 * Close the editor. If a side now meets the target, the frame ends.
 * @returns {'won'|'changed'|''}
 */
export function finishEdit() {
  const changed = !!ctx.ui.editSnap;
  ctx.ui.editSnap = false;
  if (!editable()) return '';
  const [top] = sidesAtTarget(M());
  if (top) { declareWinner(top); return 'won'; }
  return changed ? 'changed' : '';
}

const nameTaken = (m, name, exceptPid) =>
  Object.values(m.players).some((p) => p.id !== exceptPid && norm(p.name) === norm(name));

export function setTarget(value) {
  if (!editable()) return 'Nothing to edit.';
  const n = toInt(value);
  if (!(n >= LIMITS.targetMin) || n > LIMITS.targetMax) return 'Target must be a whole number from ' + LIMITS.targetMin + ' to ' + LIMITS.targetMax + '.';
  const m = M();
  if (n === m.target) return '';
  touch();
  log('edit', 'Target changed: ' + m.target + ' → ' + n);
  m.target = n;
  return '';
}

export function setAllowNeg(on) {
  if (!editable()) return 'Nothing to edit.';
  const m = M();
  if (m.allowNeg === !!on) return '';
  touch();
  m.allowNeg = !!on;
  log('edit', on ? 'Negative scores allowed' : 'Scores now stop at 0');
  if (!on) {
    for (const [id, st] of Object.entries(m.stats)) {
      if (st.pts < 0) { log('edit', m.players[id].name + ' score raised from ' + st.pts + ' to 0'); st.pts = 0; }
    }
  }
  return '';
}

export function renamePlayer(pid, raw) {
  if (!editable()) return 'Nothing to edit.';
  const m = M();
  const p = m.players[pid];
  if (!p) return 'That player is no longer in the match.';
  const name = cleanName(raw, LIMITS.nameMax);
  if (!name) return 'A player needs a name.';
  if (name === p.name) return '';
  if (nameTaken(m, name, pid)) return '"' + name + '" is already playing. Use a different name.';
  touch();
  log('edit', 'Renamed ' + p.name + ' → ' + name);
  p.name = name;
  return '';
}

export function renameTeam(ti, raw) {
  if (!editable()) return 'Nothing to edit.';
  const m = M();
  const t = m.teams[ti];
  if (!t) return 'That team is no longer in the match.';
  const name = cleanName(raw, LIMITS.teamNameMax);
  if (!name) return 'A team needs a name.';
  if (name === t.name) return '';
  if (m.teams.some((x, i) => i !== ti && norm(x.name) === norm(name))) return 'Another team is already called "' + name + '".';
  touch();
  log('edit', 'Team renamed ' + t.name + ' → ' + name);
  t.name = name;
  return '';
}

/** Correct a player's score by `delta` points (tap −/+). Consecutive taps merge into one log line. */
export function adjustPoints(pid, delta) {
  if (!editable()) return 'Nothing to edit.';
  const m = M();
  const st = m.stats[pid];
  const d = toInt(Math.abs(delta)) * Math.sign(delta);
  if (!st || !d) return '';
  let next = st.pts + d;
  if (!m.allowNeg && next < 0) next = 0;
  if (next === st.pts) return m.allowNeg ? '' : 'Score can\'t go below 0 (negative scores are off).';
  touch();
  const last = m.log[m.log.length - 1];
  const from = last && last.k === 'edit' && last.adjPid === pid ? last.adjFrom : st.pts;
  st.pts = next;
  const text = 'Score corrected: ' + m.players[pid].name + ' ' + from + ' → ' + next;
  if (last && last.k === 'edit' && last.adjPid === pid) { last.text = text; last.t = Date.now(); }
  else log('edit', text, { adjPid: pid, adjFrom: from });
  return '';
}

/** Add a player mid-match. `where` is a team index, or 'solo'. */
export function addPlayer(where, raw) {
  if (!editable()) return 'Nothing to edit.';
  const m = M();
  const name = cleanName(raw, LIMITS.nameMax);
  if (!name) return 'Type a name first.';
  if (nameTaken(m, name)) return '"' + name + '" is already playing.';
  const id = uid();
  let color;
  let teamId = null;
  if (m.mode === 'team') {
    const t = m.teams[toInt(where)];
    if (!t) return 'Choose a team.';
    color = t.color; teamId = t.id;
  } else {
    color = TEAM_COLORS[m.order.length % TEAM_COLORS.length];
  }
  touch();
  m.players[id] = { id, name, teamId, color };
  m.stats[id] = { pts: 0, fouls: 0, foulCount: 0, high: 0, breaks: 0, potted: 0 };
  if (teamId) m.teams.find((t) => t.id === teamId).pids.push(id);
  else { m.order.push(id); m.framesWon[id] = 0; }
  log('edit', name + ' joined' + (teamId ? ' ' + m.teams.find((t) => t.id === teamId).name : ' the match'));
  return '';
}

/** Can this player be removed? Returns '' or the reason not. */
export function removeBlocker(pid) {
  const m = M();
  if (!m || !m.players[pid]) return 'Not in the match.';
  if (m.mode === 'team') {
    const t = m.teams[teamIndexOf(m, pid)];
    if (t.pids.length <= 1) return 'Each team needs at least one player.';
  } else if (m.order.length <= 2) {
    return 'At least two players are needed.';
  }
  return '';
}

/** Remove a player mid-match. Their points leave the team total. */
export function removePlayer(pid) {
  if (!editable()) return 'Nothing to edit.';
  const block = removeBlocker(pid);
  if (block) return block;
  const m = M();
  touch();
  const p = m.players[pid];
  const pts = m.stats[pid].pts;
  if (m.active === pid) {
    endBreak();
    if (m.mode === 'team') {
      const t = m.teams[teamIndexOf(m, pid)];
      const i = t.pids.indexOf(pid);
      m.active = t.pids[(i + 1) % t.pids.length];
    } else {
      const i = m.order.indexOf(pid);
      m.active = m.order[(i + 1) % m.order.length];
    }
  }
  if (m.mode === 'team') {
    const t = m.teams[teamIndexOf(m, pid)];
    t.pids = t.pids.filter((x) => x !== pid);
    t.ptr = t.ptr % t.pids.length;
  } else {
    m.order = m.order.filter((x) => x !== pid);
    delete m.framesWon[pid];
  }
  delete m.players[pid];
  delete m.stats[pid];
  log('edit', p.name + ' removed from the match' + (pts ? ' (' + pts + ' pts taken off)' : ''));
  return '';
}
