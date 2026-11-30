// Safe localStorage access + validation of everything read back.
// localStorage can throw (blocked, private mode, quota) and its contents can be stale or corrupted,
// so every read is validated and every write reports success.

const store = () => {
  try { return globalThis.localStorage || null; } catch { return null; }
};

export function storageAvailable() {
  const s = store();
  if (!s) return false;
  try { s.setItem('__sp_probe', '1'); s.removeItem('__sp_probe'); return true; } catch { return false; }
}

export function readJSON(key, fallback) {
  const s = store();
  if (!s) return fallback;
  try {
    const raw = s.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

/** @returns {boolean} true when the value was written. */
export function writeJSON(key, value) {
  const s = store();
  if (!s) return false;
  try { s.setItem(key, JSON.stringify(value)); return true; } catch { return false; }
}

export function readFlag(key) {
  const s = store();
  try { return !!s && s.getItem(key) === '1'; } catch { return false; }
}

export function writeFlag(key, on) {
  const s = store();
  try { if (s) s.setItem(key, on ? '1' : '0'); } catch { /* preference only */ }
}

export function removeKey(key) {
  const s = store();
  try { if (s) s.removeItem(key); } catch { /* nothing to clean */ }
}

/* ---------- Validation ---------- */

const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const isNum = (v) => typeof v === 'number' && Number.isFinite(v);
const isStr = (v) => typeof v === 'string';

function validSetup(st) {
  if (!isObj(st)) return false;
  if (st.mode !== 'team' && st.mode !== 'solo') return false;
  if (![2, 3, 4].includes(st.teamCount)) return false;
  if (!Array.isArray(st.teams) || st.teams.length < 4) return false;
  if (!st.teams.every((t) => isObj(t) && isStr(t.name) && Array.isArray(t.players) && t.players.every((p) => isObj(p) && isStr(p.name)))) return false;
  if (!Array.isArray(st.solo) || !st.solo.every((p) => isObj(p) && isStr(p.name))) return false;
  return true;
}

function validStats(s) {
  return isObj(s) && ['pts', 'fouls', 'foulCount', 'high', 'breaks', 'potted'].every((k) => isNum(s[k]));
}

export function validMatch(m) {
  if (!isObj(m)) return false;
  if (m.mode !== 'team' && m.mode !== 'solo') return false;
  if (!isNum(m.target) || m.target < 1) return false;
  if (!isObj(m.players) || !isObj(m.stats) || !Array.isArray(m.log)) return false;
  const ids = Object.keys(m.players);
  if (!ids.length || !ids.every((id) => validStats(m.stats[id]) && isStr(m.players[id].name))) return false;
  if (!m.players[m.active]) return false;
  if (m.mode === 'team') {
    if (!Array.isArray(m.teams) || m.teams.length < 2) return false;
    if (!m.teams.every((t) => Array.isArray(t.pids) && t.pids.length && t.pids.every((id) => m.players[id]))) return false;
  } else if (!Array.isArray(m.order) || m.order.length < 2 || !m.order.every((id) => m.players[id])) {
    return false;
  }
  return isNum(m.curBreak) && Array.isArray(m.breakBalls) && isObj(m.framesWon);
}

/**
 * Validate a saved live state. Broken parts are replaced rather than crashing the app.
 * @returns {{ state: object, warning: string }}
 */
export function sanitizeLive(raw, makeFresh) {
  if (!isObj(raw)) return { state: makeFresh(), warning: '' };
  const fresh = makeFresh();
  const state = {
    phase: ['setup', 'play', 'over'].includes(raw.phase) ? raw.phase : 'setup',
    setup: validSetup(raw.setup) ? raw.setup : fresh.setup,
    m: raw.m ?? null,
    undo: Array.isArray(raw.undo) ? raw.undo.filter((u) => isObj(u) && validMatch(u.m)) : [],
  };
  let warning = '';
  if (state.phase !== 'setup') {
    if (!validMatch(state.m) || (state.phase === 'over' && !state.m.winner)) {
      state.phase = 'setup'; state.m = null; state.undo = [];
      warning = 'The saved match on this device was damaged and could not be restored. Your match history is unaffected.';
    }
  } else {
    state.m = null; state.undo = [];
  }
  return { state, warning };
}

export function validRecord(r) {
  if (!isObj(r) || !isStr(r.id) || !isNum(r.endedAt)) return false;
  if (r.mode !== 'team' && r.mode !== 'solo') return false;
  if (!isNum(r.target) || !Array.isArray(r.players) || !r.players.length) return false;
  return r.players.every((p) => isObj(p) && isStr(p.name) && isNum(p.pts));
}

/** Fill optional fields older or imported records may lack. */
export function normalizeRecord(r) {
  const n = (v) => (isNum(v) ? v : 0);
  return {
    ...r,
    status: r.status === 'unfinished' ? 'unfinished' : 'completed',
    startedAt: isNum(r.startedAt) ? r.startedAt : r.endedAt,
    durationMs: Math.max(0, n(r.durationMs)),
    teams: Array.isArray(r.teams) ? r.teams.filter((t) => isObj(t) && isStr(t.name)).map((t) => ({ ...t, total: n(t.total) })) : [],
    players: r.players.map((p) => ({ ...p, fouls: n(p.fouls), foulCount: n(p.foulCount), breaks: n(p.breaks), high: n(p.high), potted: n(p.potted), won: !!p.won })),
    log: Array.isArray(r.log) ? r.log.filter((e) => isObj(e) && isStr(e.text)) : [],
    winner: isObj(r.winner) ? r.winner : null,
    leader: isObj(r.leader) ? r.leader : null,
  };
}

/** @returns {{ records: object[], dropped: number }} */
export function sanitizeHistory(list) {
  if (!Array.isArray(list)) return { records: [], dropped: 0 };
  const seen = new Set();
  const records = [];
  let dropped = 0;
  for (const r of list) {
    if (!validRecord(r) || seen.has(r.id)) { dropped++; continue; }
    seen.add(r.id);
    records.push(normalizeRecord(r));
  }
  return { records, dropped };
}
