// Single in-memory store. Game logic mutates ctx.S / ctx.H / ctx.roster; the UI layer
// re-renders after every action. `effects` lets the UI plug in toasts and haptics without
// the logic modules importing any DOM or native code (keeps them unit-testable in Node).

import { KEYS, TEAM_NAMES } from '../config/constants.js';
import { uid, newMatchId, norm } from '../lib/utils.js';
import { readJSON, writeJSON, readFlag, storageAvailable, sanitizeLive, sanitizeHistory } from '../storage/storage.js';

export function defaultSetup() {
  let n = 1;
  return {
    mode: 'team',
    target: 100,
    allowNeg: true,
    teamCount: 2,
    teams: TEAM_NAMES.map((name, i) => ({
      id: 't' + i,
      name,
      players: [{ id: uid(), name: 'Player ' + n++ }, { id: uid(), name: 'Player ' + n++ }],
    })),
    solo: [1, 2, 3, 4, 5].map((i) => ({ id: uid(), name: 'Player ' + i })),
  };
}

export const freshState = () => ({ phase: 'setup', setup: defaultSetup(), m: null, undo: [] });

export const makeUi = () => ({
  pad: 'balls',          // 'balls' | 'foul' | 'custom' — what the scoring dock shows
  menu: false,
  armed: null,           // id of a destructive button waiting for its confirming second tap
  err: '',               // setup validation message
  logOpen: false,
  toast: null,
  fx: null,              // one-shot animation: 'pop' | 'foul'
  storeWarn: '',         // persistent storage failure
  notice: '',            // one-time message after loading (e.g. damaged data skipped)
  hq: '', hMode: 'all', hDate: 'all',
  statTab: 'players',
  addTo: 0,
  importText: '',
  editing: false,        // live match editor open
  editSnap: false,       // undo snapshot already taken for this edit session
  recEdit: null,         // id of the history record being edited
});

export const ctx = {
  S: freshState(),
  H: [],          // match history records
  roster: [],     // [{ name, last }]
  ui: makeUi(),
  storageOK: true,
};

export const effects = {
  toast: (_text, _bad) => {},
  haptic: (_kind) => {},
};

export const WARN_BLOCKED = 'Storage is blocked on this device, so scores will not survive closing the app and history cannot be kept.';
export const WARN_LIVE = 'The live match could not be saved (device storage is full). Export a backup from History and delete old records.';
export const WARN_HISTORY = 'Match history could not be saved (device storage is full). Export a backup from History and delete old records.';

export function loadAll() {
  ctx.storageOK = storageAvailable();
  const { state, warning } = sanitizeLive(readJSON(KEYS.live, null), freshState);
  ctx.S = state;
  if (ctx.S.m && !ctx.S.m.id) {
    ctx.S.m.id = newMatchId();
    ctx.S.m.startedAt = ctx.S.m.log[0]?.t || Date.now();
  }
  const { records, dropped } = sanitizeHistory(readJSON(KEYS.history, []));
  ctx.H = records;
  const roster = readJSON(KEYS.players, []);
  ctx.roster = Array.isArray(roster) ? roster.filter((r) => r && typeof r.name === 'string' && norm(r.name)) : [];
  ctx.ui.logOpen = readFlag(KEYS.logOpen);
  if (!ctx.storageOK) ctx.ui.storeWarn = WARN_BLOCKED;
  const notes = [];
  if (warning) notes.push(warning);
  if (dropped) notes.push(dropped + ' damaged history record' + (dropped > 1 ? 's were' : ' was') + ' skipped.');
  ctx.ui.notice = notes.join(' ');
}

function setWarn(ok, msg) {
  if (!ctx.storageOK) return;
  if (!ok) ctx.ui.storeWarn = msg;
  else if (ctx.ui.storeWarn === msg) ctx.ui.storeWarn = '';
}

export function saveLive() {
  const ok = writeJSON(KEYS.live, ctx.S);
  setWarn(ok, WARN_LIVE);
  return ok;
}

export function saveHistory() {
  const ok = writeJSON(KEYS.history, ctx.H);
  setWarn(ok, WARN_HISTORY);
  return ok;
}

export function saveRoster() {
  return writeJSON(KEYS.players, ctx.roster);
}
