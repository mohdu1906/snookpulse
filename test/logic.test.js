// Run with: npm test   (Node's built-in test runner, no extra dependencies)
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';

// Minimal in-memory localStorage for Node.
class MemoryStorage {
  constructor() { this.m = new Map(); this.full = false; }
  getItem(k) { return this.m.has(k) ? this.m.get(k) : null; }
  setItem(k, v) { if (this.full) throw new Error('QuotaExceededError'); this.m.set(k, String(v)); }
  removeItem(k) { this.m.delete(k); }
  clear() { this.m.clear(); }
}
globalThis.localStorage = new MemoryStorage();

const { ctx, freshState, makeUi, loadAll, saveLive } = await import('../src/state/store.js');
const match = await import('../src/state/match.js');
const history = await import('../src/state/history.js');
const { sanitizeLive, sanitizeHistory } = await import('../src/storage/storage.js');
const { teamTotal } = await import('../src/state/selectors.js');
const { KEYS } = await import('../src/config/constants.js');

function setupTeams(names = [['Ali', 'Bilal'], ['Zara', 'Omar']], target = 30) {
  ctx.S = freshState();
  const st = ctx.S.setup;
  st.mode = 'team'; st.target = target; st.teamCount = names.length;
  names.forEach((pl, i) => { st.teams[i].players = pl.map((n, j) => ({ id: 'p' + i + j, name: n })); });
}
function setupSolo(names = ['Ali', 'Zara', 'Omar'], target = 20) {
  ctx.S = freshState();
  const st = ctx.S.setup;
  st.mode = 'solo'; st.target = target;
  st.solo = names.map((n, j) => ({ id: 's' + j, name: n }));
}
const m = () => ctx.S.m;
const active = () => m().players[m().active].name;

beforeEach(() => {
  localStorage.clear(); localStorage.full = false;
  ctx.S = freshState(); ctx.H = []; ctx.roster = []; ctx.ui = makeUi(); ctx.storageOK = true;
});

test('setup validation rejects bad targets and names', () => {
  setupTeams(); ctx.S.setup.target = 0;
  assert.match(match.startMatch(), /at least 1/);
  ctx.S.setup.target = 10000;
  assert.match(match.startMatch(), /at most 9999/);
  ctx.S.setup.target = 'abc';
  assert.match(match.startMatch(), /at least 1/);
  setupTeams([['Ali'], ['  ']]);
  assert.match(match.startMatch(), /needs at least one named player/);
  setupTeams([['Ali'], ['ali ']]);
  assert.match(match.startMatch(), /entered twice/);
  setupTeams(); ctx.S.setup.teams[1].name = ' red   team ';
  assert.match(match.startMatch(), /Two teams are called/);
  setupSolo(['Ali', '']);
  assert.match(match.startMatch(), /at least two named players/);
});

test('empty team name falls back to a default and names are cleaned', () => {
  setupTeams([['  Ali   Khan  '], ['Zara']]); ctx.S.setup.teams[0].name = '   ';
  assert.equal(match.startMatch(), '');
  assert.equal(m().teams[0].name, 'Red Team');
  assert.equal(m().players.p00.name, 'Ali Khan');
});

test('team turn order alternates teams and rotates players', () => {
  setupTeams([['A1', 'A2'], ['B1', 'B2']]);
  match.startMatch();
  const seq = [active()];
  for (let i = 0; i < 4; i++) { match.endTurn(); seq.push(active()); }
  assert.deepEqual(seq, ['A1', 'B1', 'A2', 'B2', 'A1']);
});

test('pots add to player, team and break; end turn records the break', () => {
  setupTeams();
  match.startMatch();
  match.pot(1, 'Red'); match.pot(7, 'Black'); match.pot(1, 'Red');
  assert.equal(m().curBreak, 9);
  assert.equal(teamTotal(m(), m().teams[0]), 9);
  match.endTurn();
  assert.equal(m().stats.p00.high, 9);
  assert.equal(m().stats.p00.breaks, 1);
  assert.equal(m().curBreak, 0);
  assert.equal(active(), 'Zara');
});

test('invalid pot values are ignored', () => {
  setupSolo(); match.startMatch();
  assert.equal(match.pot(0), false);
  assert.equal(match.pot(-3), false);
  assert.equal(match.pot(NaN), false);
  assert.equal(match.pot(501), false);
  assert.equal(m().stats.s0.pts, 0);
});

test('foul ends the break, deducts (negative allowed), and passes the turn', () => {
  setupSolo(); match.startMatch();
  match.pot(5, 'Blue');
  match.foul(7);
  assert.equal(m().stats.s0.pts, -2);
  assert.equal(m().stats.s0.fouls, 7);
  assert.equal(m().stats.s0.high, 5);
  assert.equal(active(), 'Zara');
});

test('foul stops at zero when negative scores are off', () => {
  setupSolo(); ctx.S.setup.allowNeg = false; match.startMatch();
  match.pot(3);
  match.foul(5);
  assert.equal(m().stats.s0.pts, 0);
  assert.equal(m().stats.s0.fouls, 3);
});

test('undo reverses pots, fouls and turn changes', () => {
  setupSolo(); match.startMatch();
  match.pot(4); match.foul(4);
  assert.equal(active(), 'Zara');
  match.undo();
  assert.equal(active(), 'Ali');
  assert.equal(m().stats.s0.pts, 4);
  assert.equal(m().curBreak, 4);
  match.undo();
  assert.equal(m().stats.s0.pts, 0);
  assert.equal(match.undo(), null, 'nothing left to undo after the match started');
});

test('winning archives the match; undo reopens it and removes the record', () => {
  setupSolo(['Ali', 'Zara'], 10); match.startMatch();
  match.pot(7, 'Black'); match.pot(6, 'Pink');
  assert.equal(ctx.S.phase, 'over');
  assert.equal(ctx.H.length, 1);
  assert.equal(ctx.H[0].winner.name, 'Ali');
  assert.equal(ctx.H[0].players.find((p) => p.name === 'Ali').high, 13);
  assert.equal(match.pot(1), false, 'no scoring after the frame is over');
  const r = match.undo();
  assert.equal(r.reopened, true);
  assert.equal(ctx.S.phase, 'play');
  assert.equal(ctx.H.length, 0);
});

test('leaving a frame with scoring saves it as unfinished; empty frames are not saved', () => {
  setupSolo(); match.startMatch();
  match.newFrame();
  assert.equal(ctx.H.length, 0, 'no activity → nothing archived');
  match.pot(3);
  match.backToSetup();
  assert.equal(ctx.H.length, 1);
  assert.equal(ctx.H[0].status, 'unfinished');
  assert.equal(ctx.S.phase, 'setup');
  assert.equal(ctx.S.setup.solo.length, 3, 'roster carried back to setup');
});

test('new frame keeps players, rotates the break-off and counts frames won', () => {
  setupSolo(['Ali', 'Zara'], 5); match.startMatch();
  match.pot(5);
  match.newFrame();
  assert.equal(m().frame, 2);
  assert.equal(active(), 'Zara');
  assert.equal(m().framesWon.s0, 1);
  assert.equal(m().stats.s0.pts, 0);
});

test('reset clears the live match but keeps history', () => {
  setupSolo(['Ali', 'Zara'], 5); match.startMatch(); match.pot(5);
  match.resetMatch();
  assert.equal(ctx.S.phase, 'setup');
  assert.equal(ctx.H.length, 1);
});

test('damaged saved state falls back safely', () => {
  const r1 = sanitizeLive({ phase: 'play', setup: null, m: { mode: 'team' } }, freshState);
  assert.equal(r1.state.phase, 'setup');
  assert.match(r1.warning, /damaged/);
  const r2 = sanitizeLive('garbage', freshState);
  assert.equal(r2.state.phase, 'setup');
  localStorage.setItem(KEYS.live, '{not json');
  localStorage.setItem(KEYS.history, JSON.stringify([{ id: 'x' }, null, 5]));
  loadAll();
  assert.equal(ctx.S.phase, 'setup');
  assert.equal(ctx.H.length, 0);
  assert.match(ctx.ui.notice, /3 damaged history records/);
});

test('live match survives a save/load round trip', () => {
  setupTeams(); match.startMatch(); match.pot(4); match.endTurn();
  assert.equal(saveLive(), true);
  ctx.S = freshState();
  loadAll();
  assert.equal(ctx.S.phase, 'play');
  assert.equal(ctx.S.m.stats.p00.pts, 4);
  assert.equal(ctx.S.undo.length, 2);
});

test('storage full is reported instead of crashing', () => {
  setupSolo(['Ali', 'Zara'], 5); match.startMatch();
  localStorage.full = true;
  match.pot(5);
  assert.equal(ctx.S.phase, 'over');
  assert.match(ctx.ui.storeWarn, /could not be saved/);
});

test('history filters, stats and backup import', () => {
  setupSolo(['Ali', 'Zara'], 5); match.startMatch(); match.pot(5); // Ali wins
  match.newFrame(); match.pot(5);                                   // Zara breaks off frame 2 and wins it
  assert.equal(ctx.H.length, 2);
  assert.equal(history.filterHistory(ctx.H, { q: 'zara' }).length, 2);
  assert.equal(history.filterHistory(ctx.H, { mode: 'team' }).length, 0);
  const A = history.aggregate(ctx.H);
  const ali = A.players.find((p) => p.name === 'Ali');
  assert.equal(ali.played, 2); assert.equal(ali.won, 1);
  const json = history.backupJSON();
  ctx.H = [ctx.H[0]];
  const res = history.importBackup(json);
  assert.equal(res.ok, true);
  assert.equal(res.added, 1);
  assert.equal(res.skipped, 1);
  assert.equal(ctx.H.length, 2);
  assert.equal(history.importBackup('nope').ok, false);
  assert.equal(sanitizeHistory([...ctx.H, ctx.H[0]]).dropped, 1, 'duplicate ids dropped');
});

test('saved players exclude default names and come back most-recent first', () => {
  history.rememberPlayers(['Player 3', 'Ali'], 1);
  history.rememberPlayers(['Zara'], 2);
  assert.deepEqual(history.savedPlayers().map((p) => p.name), ['Zara', 'Ali']);
});
