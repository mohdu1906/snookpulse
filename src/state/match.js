// Match rules: setup validation, scoring, fouls, turn order, undo, frames.
// Every exported action mutates ctx.S; the caller persists and re-renders.

import { ctx, effects, freshState } from './store.js';
import { playerName, teamIndexOf, teamTotal, nextPlayer, hasActivity } from './selectors.js';
import { archive, rememberPlayers, removeRecord, findRecord } from './history.js';
import { LIMITS, TEAM_COLORS, TEAM_NAMES } from '../config/constants.js';
import { uid, clone, newMatchId, norm, cleanName, toInt } from '../lib/utils.js';

const S = () => ctx.S;
const M = () => ctx.S.m;
const nm = (pid) => playerName(M(), pid);

/* ---------- Setup ---------- */

/**
 * Validate the setup form and build the match roster.
 * @returns {{ ok: true, roster: object } | { ok: false, error: string }}
 */
export function validateSetup(st) {
  const target = toInt(st.target);
  if (!Number.isFinite(target) || target < LIMITS.targetMin) return { ok: false, error: 'Set a target score of at least ' + LIMITS.targetMin + '.' };
  if (target > LIMITS.targetMax) return { ok: false, error: 'The target can be at most ' + LIMITS.targetMax + '.' };

  const players = {};
  const teams = [];
  const order = [];
  const seen = new Map();
  const addName = (raw) => {
    const name = cleanName(raw, LIMITS.nameMax);
    if (!name) return null;
    if (seen.has(norm(name))) return { dup: name };
    seen.set(norm(name), true);
    return { name };
  };

  if (st.mode === 'team') {
    const teamSeen = new Set();
    for (let i = 0; i < st.teamCount; i++) {
      const t = st.teams[i];
      const tname = cleanName(t.name, LIMITS.teamNameMax) || TEAM_NAMES[i];
      if (teamSeen.has(norm(tname))) return { ok: false, error: 'Two teams are called "' + tname + '". Give each team its own name.' };
      teamSeen.add(norm(tname));
      const team = { id: t.id, name: tname, color: TEAM_COLORS[i], pids: [], ptr: 0 };
      for (const p of t.players) {
        const r = addName(p.name);
        if (!r) continue;
        if (r.dup) return { ok: false, error: '"' + r.dup + '" is entered twice. Each player needs a different name.' };
        players[p.id] = { id: p.id, name: r.name, teamId: t.id, color: TEAM_COLORS[i] };
        team.pids.push(p.id);
      }
      if (!team.pids.length) return { ok: false, error: tname + ' needs at least one named player.' };
      teams.push(team);
    }
  } else {
    for (const p of st.solo) {
      const r = addName(p.name);
      if (!r) continue;
      if (r.dup) return { ok: false, error: '"' + r.dup + '" is entered twice. Each player needs a different name.' };
      players[p.id] = { id: p.id, name: r.name, teamId: null, color: TEAM_COLORS[order.length % TEAM_COLORS.length] };
      order.push(p.id);
    }
    if (order.length < 2) return { ok: false, error: 'Add at least two named players.' };
  }
  return { ok: true, roster: { target, players, teams, order } };
}

/** @returns {string} an error message, or '' when the match started. */
export function startMatch() {
  const st = S().setup;
  const v = validateSetup(st);
  if (!v.ok) return v.error;
  const { target, players, teams, order } = v.roster;
  const framesWon = {};
  (st.mode === 'team' ? teams.map((t) => t.id) : order).forEach((id) => { framesWon[id] = 0; });
  rememberPlayers(Object.values(players).map((p) => p.name));
  ctx.S.m = { mode: st.mode, target, allowNeg: !!st.allowNeg, players, teams, order, frame: 0, framesWon };
  ctx.S.undo = [];
  beginFrame();
  ctx.S.phase = 'play';
  return '';
}

export function beginFrame() {
  const m = M();
  m.frame += 1;
  m.id = newMatchId();
  m.startedAt = Date.now();
  m.stats = {};
  for (const id of Object.keys(m.players)) m.stats[id] = { pts: 0, fouls: 0, foulCount: 0, high: 0, breaks: 0, potted: 0 };
  m.curBreak = 0;
  m.breakBalls = [];
  m.winner = null;
  m.log = [];
  if (m.mode === 'team') {
    m.teams.forEach((t) => { t.ptr = 0; });
    const team = m.teams[(m.frame - 1) % m.teams.length]; // who breaks off rotates each frame
    m.active = team.pids[0];
    team.ptr = 1;
  } else {
    m.active = m.order[(m.frame - 1) % m.order.length];
  }
  log('frame', 'Frame ' + m.frame + ' started · target ' + m.target + ' · ' + nm(m.active) + ' breaks off');
}

/* ---------- Internals ---------- */

export function log(k, text, extra) {
  M().log.push({ t: Date.now(), k, text, ...(extra || {}) });
}

export function snapshot(label) {
  const s = S();
  s.undo.push({ label, phase: s.phase, m: clone(s.m) });
  if (s.undo.length > LIMITS.undo) s.undo.shift();
}

function advance() {
  const m = M();
  const n = nextPlayer(m);
  if (n.ti >= 0) { const t = m.teams[n.ti]; t.ptr = (t.ptr % t.pids.length) + 1; }
  m.active = n.pid;
}

/** Close the current visit, recording the break if it scored. */
export function endBreak() {
  const m = M();
  const st = m.stats[m.active];
  if (m.curBreak > 0) {
    st.breaks += 1;
    const best = m.curBreak > st.high;
    if (best) st.high = m.curBreak;
    log('break', nm(m.active) + ' break of ' + m.curBreak + (best && m.curBreak >= 10 ? ' · personal best this frame' : ''), { pid: m.active, brk: m.curBreak });
  }
  m.curBreak = 0;
  m.breakBalls = [];
}

/** Every side that has reached the target, highest score first. */
export function sidesAtTarget(m) {
  const sides = m.mode === 'team'
    ? m.teams.map((t) => ({ type: 'team', id: t.id, name: t.name, score: teamTotal(m, t), color: t.color }))
    : m.order.map((id) => ({ type: 'player', id, name: m.players[id].name, score: m.stats[id].pts, color: m.players[id].color }));
  return sides.filter((s) => s.score >= m.target).sort((a, b) => b.score - a.score);
}

function checkWin() {
  const m = M();
  let winner = null;
  if (m.mode === 'team') {
    const t = m.teams[teamIndexOf(m, m.active)];
    const tot = teamTotal(m, t);
    if (tot >= m.target) winner = { type: 'team', id: t.id, name: t.name, score: tot, color: t.color };
  } else {
    const s = m.stats[m.active].pts;
    if (s >= m.target) winner = { type: 'player', id: m.active, name: nm(m.active), score: s, color: m.players[m.active].color };
  }
  if (!winner) return false;
  declareWinner(winner);
  return true;
}

/** End the frame with `winner`, save it to history. */
export function declareWinner(winner) {
  const m = M();
  endBreak();
  m.winner = winner;
  m.framesWon[winner.id] = (m.framesWon[winner.id] || 0) + 1;
  log('win', winner.name + ' wins frame ' + m.frame + ' with ' + winner.score);
  ctx.S.phase = 'over';
  archive('completed');
  effects.haptic('win');
}

const playing = () => ctx.S.phase === 'play' && !!ctx.S.m;

/* ---------- Scoring actions ---------- */

/** Add points to the player at the table. @returns {boolean} whether anything changed */
export function pot(value, ballName = null) {
  const v = toInt(value);
  if (!playing() || !(v >= 1)) return false;
  if (v > LIMITS.customPointsMax) { effects.toast('A single score can be at most ' + LIMITS.customPointsMax, true); return false; }
  const m = M();
  snapshot('+' + v + ' ' + (ballName || 'points') + ' · ' + nm(m.active));
  const st = m.stats[m.active];
  st.pts += v;
  st.potted += 1;
  m.curBreak += v;
  m.breakBalls.push(v);
  log('pot', nm(m.active) + ' · ' + (ballName ? ballName + ' ' : '') + '+' + v + ' (break ' + m.curBreak + ')', { pid: m.active, v, ball: ballName });
  ctx.ui.fx = 'pop';
  effects.haptic('tap');
  checkWin();
  return true;
}

/** Foul by the player at the table: ends the break, deducts points, passes the turn. */
export function foul(value) {
  const v = toInt(value);
  if (!playing() || !(v >= 1)) return false;
  if (v > LIMITS.foulMax) { effects.toast('A foul can be at most ' + LIMITS.foulMax + ' points', true); return false; }
  const m = M();
  const offender = m.active;
  snapshot('Foul −' + v + ' · ' + nm(offender));
  endBreak();
  const st = m.stats[offender];
  const deducted = m.allowNeg ? v : Math.min(v, Math.max(0, st.pts));
  st.pts -= deducted;
  st.fouls += deducted;
  st.foulCount += 1;
  const note = deducted < v ? ' (stopped at 0)' : '';
  log('foul', 'FOUL ' + nm(offender) + ' −' + deducted + note + ' → ' + st.pts, { pid: offender, v: deducted });
  advance();
  log('turn', 'Turn → ' + nm(m.active));
  ctx.ui.fx = 'foul';
  effects.toast('Foul −' + deducted + ' · ' + nm(offender) + note, true);
  effects.haptic('foul');
  return true;
}

export function endTurn() {
  if (!playing()) return false;
  const m = M();
  snapshot('End turn · ' + nm(m.active));
  const prev = m.active;
  const scored = m.curBreak > 0;
  endBreak();
  if (!scored) log('turn', nm(prev) + ' no score this visit');
  advance();
  log('turn', 'Turn → ' + nm(m.active));
  effects.haptic('light');
  return true;
}

/** Hand the table to a specific player (corrects a missed turn change). */
export function setActive(pid) {
  if (!playing()) return false;
  const m = M();
  if (!m.players[pid] || pid === m.active) return false;
  snapshot('Switch to ' + nm(pid));
  endBreak();
  m.active = pid;
  const ti = teamIndexOf(m, pid);
  if (ti >= 0) m.teams[ti].ptr = m.teams[ti].pids.indexOf(pid) + 1;
  log('turn', 'Turn → ' + nm(pid) + ' (chosen)');
  return true;
}

/**
 * Reverse the last action. Reopening an archived match removes it from history.
 * @returns {{ label: string, reopened: boolean } | null}
 */
export function undo() {
  const s = S();
  const u = s.undo.pop();
  if (!u) return null;
  s.phase = u.phase;
  s.m = u.m;
  log('undo', 'Undo: ' + u.label);
  ctx.ui.editSnap = false;
  const reopened = s.phase === 'play' && removeRecord(s.m.id);
  // Undoing an "Edit result" puts the finished frame back, so it belongs in history again.
  if (s.phase === 'over' && s.m.winner && !findRecord(s.m.id)) archive('completed');
  return { label: u.label, reopened };
}

/* ---------- Frames and matches ---------- */

/** If the live frame has any scoring and no winner, save it to history as unfinished. */
export function archiveUnfinished() {
  if (ctx.S.phase !== 'play' || !hasActivity(ctx.S.m)) return false;
  endBreak();
  log('end', 'Match stopped before anyone reached ' + ctx.S.m.target);
  archive('unfinished');
  return true;
}

/** Next frame with the same players. Undoable. */
export function newFrame() {
  if (!ctx.S.m) return false;
  snapshot('New frame');
  archiveUnfinished();
  beginFrame();
  ctx.S.phase = 'play';
  return true;
}

/** Leave the match and return to setup with the same roster filled in. */
export function backToSetup() {
  archiveUnfinished();
  const m = ctx.S.m;
  const st = ctx.S.setup;
  if (m) {
    st.mode = m.mode; st.target = m.target; st.allowNeg = m.allowNeg;
    if (m.mode === 'team') {
      st.teamCount = m.teams.length;
      m.teams.forEach((t, i) => {
        st.teams[i] = { id: 't' + i, name: t.name, players: t.pids.map((id) => ({ id, name: m.players[id].name })) };
      });
    } else {
      st.solo = m.order.map((id) => ({ id, name: m.players[id].name }));
    }
  }
  ctx.S.phase = 'setup';
  ctx.S.m = null;
  ctx.S.undo = [];
}

/** Clear the live match and setup. History and saved players are kept. */
export function resetMatch() {
  if (ctx.S.m) archiveUnfinished();
  ctx.S = freshState();
}

/** Fill setup from a saved record (rematch). */
export function loadSetupFromRecord(rec) {
  if (ctx.S.m && ctx.S.phase === 'play') archiveUnfinished();
  const st = ctx.S.setup;
  st.mode = rec.mode;
  st.target = rec.target;
  st.allowNeg = rec.allowNeg !== false;
  if (rec.mode === 'team' && rec.teams.length >= 2) {
    st.teamCount = Math.min(4, rec.teams.length);
    rec.teams.slice(0, 4).forEach((t, i) => {
      const pl = rec.players.filter((p) => p.teamId === t.id).map((p) => ({ id: uid(), name: p.name }));
      st.teams[i] = { id: 't' + i, name: t.name, players: pl.length ? pl : [{ id: uid(), name: '' }] };
    });
  } else {
    st.mode = 'solo';
    st.solo = rec.players.map((p) => ({ id: uid(), name: p.name }));
    while (st.solo.length < 2) st.solo.push({ id: uid(), name: '' });
  }
  ctx.S.phase = 'setup';
  ctx.S.m = null;
  ctx.S.undo = [];
}

/* ---------- Setup form edits ---------- */

const listFor = (st, t) => (t === 'solo' ? st.solo : st.teams[Number(t)].players);

/** @returns {string} id of the new empty player row */
export function addPlayerRow(t) {
  const p = { id: uid(), name: '' };
  listFor(ctx.S.setup, t).push(p);
  return p.id;
}

export function removePlayerRow(t, index) {
  const list = listFor(ctx.S.setup, t);
  if (list.length <= (t === 'solo' ? 2 : 1)) return false;
  list.splice(Number(index), 1);
  return true;
}

/** Put a saved name into team `t` (index) or 'solo': fills the first empty or default "Player N" slot, else appends. */
export function addSavedPlayer(name, t) {
  const st = ctx.S.setup;
  const list = t === 'solo' ? st.solo : st.teams[Math.min(Number(t), st.teamCount - 1)].players;
  const slot = list.find((p) => !p.name.trim() || /^player \d+$/i.test(p.name.trim()));
  if (slot) slot.name = name; else list.push({ id: uid(), name });
}

export function addTeam() {
  const st = ctx.S.setup;
  if (st.teamCount >= 4) return false;
  const t = st.teams[st.teamCount];
  if (!t.players.length) t.players.push({ id: uid(), name: '' });
  st.teamCount += 1;
  return true;
}

/** Remove a team from the setup (minimum two). Later teams move up. */
export function removeTeam(index) {
  const st = ctx.S.setup;
  const i = Number(index);
  if (st.teamCount <= 2 || !(i >= 0 && i < st.teamCount)) return false;
  st.teams.splice(i, 1);
  st.teams.push({ id: '', name: '', players: [{ id: uid(), name: '' }] });
  st.teams.forEach((t, k) => {
    t.id = 't' + k;
    if (!t.name.trim() || TEAM_NAMES.includes(t.name.trim())) t.name = TEAM_NAMES[k]; // default names follow the colour
  });
  st.teamCount -= 1;
  return true;
}
