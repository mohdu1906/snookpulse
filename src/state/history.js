// Match history archive, saved players, career stats and backup import/export.

import { ctx, effects, saveHistory, saveRoster } from './store.js';
import { teamTotal, allPlayerIds } from './selectors.js';
import { norm } from '../lib/utils.js';
import { sanitizeHistory } from '../storage/storage.js';
import { APP_NAME, SCHEMA_VERSION } from '../config/constants.js';

/** Snapshot the current match into a permanent, self-contained record. */
export function buildRecord(m, status, now = Date.now()) {
  const teams = m.mode === 'team'
    ? m.teams.map((t) => ({ id: t.id, name: t.name, color: t.color, total: teamTotal(m, t), pids: t.pids.slice() }))
    : [];
  const wid = m.winner ? m.winner.id : null;
  const players = allPlayerIds(m).map((id) => {
    const p = m.players[id];
    const s = m.stats[id];
    const team = teams.find((t) => t.id === p.teamId);
    return {
      id, name: p.name, teamId: p.teamId, teamName: team ? team.name : null, color: p.color,
      pts: s.pts, fouls: s.fouls, foulCount: s.foulCount, breaks: s.breaks, high: s.high, potted: s.potted,
      won: !!wid && (m.mode === 'team' ? p.teamId === wid : id === wid),
    };
  });
  let leader = null;
  if (!m.winner) {
    const sides = m.mode === 'team'
      ? teams.map((t) => ({ name: t.name, score: t.total, color: t.color }))
      : players.map((p) => ({ name: p.name, score: p.pts, color: p.color }));
    leader = sides.reduce((best, s) => (!best || s.score > best.score ? s : best), null);
  }
  return {
    v: SCHEMA_VERSION, id: m.id, status, startedAt: m.startedAt, endedAt: now,
    durationMs: Math.max(0, now - (m.startedAt || now)),
    mode: m.mode, target: m.target, allowNeg: m.allowNeg, frame: m.frame,
    winner: m.winner ? { type: m.winner.type, id: m.winner.id, name: m.winner.name, score: m.winner.score, color: m.winner.color } : null,
    leader, teams, players, log: m.log.slice(),
  };
}

/** Save the current match to history (replacing any earlier copy with the same id). */
export function archive(status) {
  const rec = buildRecord(ctx.S.m, status);
  ctx.H = ctx.H.filter((r) => r.id !== rec.id);
  ctx.H.push(rec);
  const ok = saveHistory();
  if (!ok) effects.toast('Could not save to history: storage is full', true);
  else effects.toast(status === 'completed' ? 'Saved to match history ✓' : 'Unfinished match saved to history');
  return ok;
}

export const findRecord = (id) => ctx.H.find((r) => r.id === id) || null;

export function removeRecord(id) {
  const n = ctx.H.length;
  ctx.H = ctx.H.filter((r) => r.id !== id);
  if (ctx.H.length === n) return false;
  saveHistory();
  return true;
}

export function clearHistory() {
  ctx.H = [];
  return saveHistory();
}

/* ---------- Saved players ---------- */

export function rememberPlayers(names, now = Date.now()) {
  for (const raw of names) {
    const name = String(raw ?? '').trim();
    const k = norm(name);
    if (!k) continue;
    const ex = ctx.roster.find((r) => norm(r.name) === k);
    if (ex) { ex.name = name; ex.last = now; } else ctx.roster.push({ name, last: now });
  }
  saveRoster();
}

/** Names from the roster and history, most recently used first, without default "Player N" names. */
export function savedPlayers() {
  const map = new Map();
  for (const r of ctx.roster) map.set(norm(r.name), { name: r.name, last: r.last || 0 });
  for (const rec of ctx.H) {
    for (const p of rec.players) {
      const k = norm(p.name);
      const prev = map.get(k);
      if (!prev || prev.last < rec.endedAt) map.set(k, { name: p.name, last: Math.max(rec.endedAt, prev ? prev.last : 0) });
    }
  }
  return [...map.values()].filter((p) => !/^player \d+$/i.test(p.name)).sort((a, b) => b.last - a.last);
}

/* ---------- Browsing ---------- */

export function filterHistory(list, { q = '', mode = 'all', date = 'all' } = {}, now = Date.now()) {
  const query = norm(q);
  let start = 0;
  if (date === 'today') { const d = new Date(now); d.setHours(0, 0, 0, 0); start = d.getTime(); }
  else if (date === '7') start = now - 7 * 864e5;
  else if (date === '30') start = now - 30 * 864e5;
  return list
    .filter((r) => {
      if (mode === 'team' && r.mode !== 'team') return false;
      if (mode === 'solo' && r.mode !== 'solo') return false;
      if (mode === 'unfinished' && r.status !== 'unfinished') return false;
      if (start && r.endedAt < start) return false;
      if (query) {
        const hay = [r.winner?.name, r.leader?.name, ...r.teams.map((t) => t.name), ...r.players.map((p) => p.name)].join(' | ').toLowerCase();
        if (!hay.includes(query)) return false;
      }
      return true;
    })
    .sort((a, b) => b.endedAt - a.endedAt);
}

/* ---------- Career stats (completed matches only) ---------- */

export function aggregate(list) {
  const P = new Map();
  const T = new Map();
  const done = list.filter((r) => r.status === 'completed').sort((a, b) => a.endedAt - b.endedAt);
  let best = null;
  let total = 0;
  for (const rec of done) {
    for (const p of rec.players) {
      const k = norm(p.name);
      const a = P.get(k) || { name: p.name, color: p.color, played: 0, won: 0, pts: 0, fouls: 0, foulCount: 0, high: 0, breaks: 0, potted: 0 };
      a.name = p.name; a.played++; if (p.won) a.won++;
      a.pts += p.pts; a.fouls += p.fouls; a.foulCount += p.foulCount; a.breaks += p.breaks; a.potted += p.potted;
      a.high = Math.max(a.high, p.high);
      P.set(k, a);
      total += p.pts;
      if (p.high > 0 && (!best || p.high > best.high)) best = { high: p.high, name: p.name };
    }
    for (const t of rec.teams) {
      const k = norm(t.name);
      const a = T.get(k) || { name: t.name, color: t.color, played: 0, won: 0, pts: 0, best: null, members: new Set() };
      a.name = t.name; a.color = t.color; a.played++;
      if (rec.winner && rec.winner.type === 'team' && rec.winner.id === t.id) a.won++;
      a.pts += t.total;
      a.best = a.best === null ? t.total : Math.max(a.best, t.total);
      rec.players.filter((p) => p.teamId === t.id).forEach((p) => a.members.add(p.name));
      T.set(k, a);
    }
  }
  const rank = (a, b) => b.won - a.won || b.won / b.played - a.won / a.played || b.pts - a.pts;
  return {
    players: [...P.values()].sort(rank),
    teams: [...T.values()].map((t) => ({ ...t, members: [...t.members] })).sort(rank),
    completed: done.length,
    unfinished: list.length - done.length,
    best,
    total,
  };
}

/* ---------- Backup ---------- */

export function backupJSON(now = new Date()) {
  return JSON.stringify({
    app: APP_NAME,
    format: SCHEMA_VERSION,
    exportedAt: now.toISOString(),
    matches: ctx.H,
    savedPlayers: ctx.roster,
    liveMatch: { phase: ctx.S.phase, setup: ctx.S.setup, m: ctx.S.m },
  }, null, 2);
}

export const backupFilename = (now = new Date()) => 'snookpulse-backup-' + now.toISOString().slice(0, 10) + '.json';

/**
 * Merge a backup into history. Existing matches (same id) are kept, invalid ones skipped.
 * @returns {{ ok: boolean, added: number, skipped: number, error?: string }}
 */
export function importBackup(text) {
  let data;
  try { data = JSON.parse(text); } catch { return { ok: false, added: 0, skipped: 0, error: 'That is not a valid SnookPulse backup.' }; }
  const list = Array.isArray(data) ? data : data && (data.matches || data.history);
  if (!Array.isArray(list)) return { ok: false, added: 0, skipped: 0, error: 'No matches were found in that backup.' };
  const { records, dropped } = sanitizeHistory(list);
  const have = new Set(ctx.H.map((r) => r.id));
  const fresh = records.filter((r) => !have.has(r.id));
  const before = ctx.H;
  ctx.H = before.concat(fresh);
  if (!saveHistory()) {
    ctx.H = before;
    return { ok: false, added: 0, skipped: 0, error: 'Import failed: device storage is full.' };
  }
  if (data && Array.isArray(data.savedPlayers)) rememberPlayers(data.savedPlayers.map((p) => p && p.name).filter(Boolean));
  return { ok: true, added: fresh.length, skipped: dropped + (records.length - fresh.length) };
}

/* ---------- Editing a saved record ---------- */

/**
 * Correct a saved match: player names, points and foul points, team names.
 * Team totals, the winner (completed matches) or leader (unfinished) are recalculated.
 * @param {string} id
 * @param {{ players?: Record<string, {name?: string, pts?: number|string, fouls?: number|string}>, teams?: Record<string, string> }} changes
 * @returns {string} '' when saved, otherwise the reason it was refused
 */
export function editRecord(id, changes) {
  const rec = findRecord(id);
  if (!rec) return 'This match is no longer in history.';
  const next = JSON.parse(JSON.stringify(rec));
  const pc = changes.players || {};
  for (const p of next.players) {
    const c = pc[p.id];
    if (!c) continue;
    if (c.name !== undefined) {
      const name = String(c.name).replace(/\s+/g, ' ').trim().slice(0, 24);
      if (!name) return 'Every player needs a name.';
      p.name = name;
    }
    if (c.pts !== undefined) {
      const v = Number(c.pts);
      if (!Number.isInteger(v) || Math.abs(v) > 99999) return 'Points for ' + p.name + ' must be a whole number.';
      p.pts = v;
    }
    if (c.fouls !== undefined) {
      const v = Number(c.fouls);
      if (!Number.isInteger(v) || v < 0 || v > 99999) return 'Foul points for ' + p.name + ' must be a whole number, 0 or more.';
      p.fouls = v;
      if (v === 0) p.foulCount = 0; else if (!p.foulCount) p.foulCount = 1;
    }
  }
  const names = next.players.map((p) => norm(p.name));
  const dup = names.find((n, i) => names.indexOf(n) !== i);
  if (dup) return 'Two players have the same name. Each player needs a different name.';
  const tc = changes.teams || {};
  for (const t of next.teams) {
    if (tc[t.id] === undefined) continue;
    const name = String(tc[t.id]).replace(/\s+/g, ' ').trim().slice(0, 30);
    if (!name) return 'Every team needs a name.';
    t.name = name;
  }
  const tnames = next.teams.map((t) => norm(t.name));
  if (tnames.some((n, i) => tnames.indexOf(n) !== i)) return 'Two teams have the same name.';

  // Recalculate totals and the result.
  for (const t of next.teams) t.total = next.players.filter((p) => p.teamId === t.id).reduce((s, p) => s + p.pts, 0);
  for (const p of next.players) if (p.teamId) p.teamName = next.teams.find((t) => t.id === p.teamId)?.name ?? p.teamName;
  const sides = next.mode === 'team'
    ? next.teams.map((t) => ({ type: 'team', id: t.id, name: t.name, score: t.total, color: t.color }))
    : next.players.map((p) => ({ type: 'player', id: p.id, name: p.name, score: p.pts, color: p.color }));
  const best = Math.max(...sides.map((s) => s.score));
  const top = sides.filter((s) => s.score === best);
  if (next.status === 'completed') {
    const keep = next.winner && top.find((s) => s.id === next.winner.id);
    const w = keep || top[0];
    next.winner = { type: w.type, id: w.id, name: w.name, score: w.score, color: w.color };
    for (const p of next.players) p.won = next.mode === 'team' ? p.teamId === w.id : p.id === w.id;
  } else {
    next.leader = { name: top[0].name, score: top[0].score, color: top[0].color };
  }
  const now = Date.now();
  next.log.push({ t: now, k: 'edit', text: 'Record edited' });
  next.editedAt = now;

  const before = ctx.H;
  ctx.H = before.map((r) => (r.id === id ? next : r));
  if (!saveHistory()) { ctx.H = before; return 'Could not save: device storage is full.'; }
  return '';
}
