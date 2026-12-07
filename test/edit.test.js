// Editing during a match, on the result screen, and in history.
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';

class MemoryStorage {
  constructor() { this.m = new Map(); }
  getItem(k) { return this.m.has(k) ? this.m.get(k) : null; }
  setItem(k, v) { this.m.set(k, String(v)); }
  removeItem(k) { this.m.delete(k); }
  clear() { this.m.clear(); }
}
globalThis.localStorage = new MemoryStorage();

const { ctx, freshState, makeUi } = await import('../src/state/store.js');
const match = await import('../src/state/match.js');
const edit = await import('../src/state/edit.js');
const history = await import('../src/state/history.js');
const { teamTotal } = await import('../src/state/selectors.js');

const m = () => ctx.S.m;
function teams(target = 30) {
  ctx.S = freshState();
  const st = ctx.S.setup;
  st.mode = 'team'; st.target = target; st.teamCount = 2;
  st.teams[0].players = [{ id: 'a1', name: 'Ali' }, { id: 'a2', name: 'Bilal' }];
  st.teams[1].players = [{ id: 'b1', name: 'Zara' }, { id: 'b2', name: 'Omar' }];
  assert.equal(match.startMatch(), '');
}
function solo(target = 20) {
  ctx.S = freshState();
  const st = ctx.S.setup;
  st.mode = 'solo'; st.target = target;
  st.solo = [{ id: 's1', name: 'Ali' }, { id: 's2', name: 'Zara' }, { id: 's3', name: 'Omar' }];
  assert.equal(match.startMatch(), '');
}

beforeEach(() => {
  localStorage.clear();
  ctx.S = freshState(); ctx.H = []; ctx.roster = []; ctx.ui = makeUi();
});

test('a whole edit session is one undo step', () => {
  teams();
  match.pot(5, 'Blue');
  edit.startEdit();
  assert.equal(edit.renamePlayer('a1', 'Ali Khan'), '');
  assert.equal(edit.adjustPoints('b1', 3), '');
  assert.equal(edit.setTarget(50), '');
  assert.equal(edit.finishEdit(), 'changed');
  assert.equal(m().players.a1.name, 'Ali Khan');
  assert.equal(m().stats.b1.pts, 3);
  assert.equal(m().target, 50);
  match.undo();
  assert.equal(m().players.a1.name, 'Ali');
  assert.equal(m().stats.b1.pts, 0);
  assert.equal(m().target, 30);
  assert.equal(m().stats.a1.pts, 5, 'the pot before editing is kept');
});

test('opening and closing the editor without changes adds no undo step', () => {
  teams();
  const n = ctx.S.undo.length;
  edit.startEdit();
  assert.equal(edit.finishEdit(), '');
  assert.equal(ctx.S.undo.length, n);
});

test('renames are validated', () => {
  teams();
  edit.startEdit();
  assert.match(edit.renamePlayer('a1', '   '), /needs a name/);
  assert.match(edit.renamePlayer('a1', 'zara'), /already playing/);
  assert.match(edit.renameTeam(0, 'blue team'), /already called/);
  assert.equal(edit.renameTeam(0, 'Lions'), '');
  assert.equal(m().teams[0].name, 'Lions');
});

test('score corrections merge into one log line and respect the zero floor', () => {
  teams();
  edit.startEdit();
  edit.adjustPoints('a2', 1); edit.adjustPoints('a2', 1); edit.adjustPoints('a2', 1);
  const edits = m().log.filter((e) => e.k === 'edit');
  assert.equal(edits.length, 1);
  assert.match(edits[0].text, /Bilal 0 → 3/);
  edit.setAllowNeg(false);
  edit.adjustPoints('b2', -5);
  assert.equal(m().stats.b2.pts, 0);
  edit.setAllowNeg(true);
  edit.adjustPoints('b2', -5);
  assert.equal(m().stats.b2.pts, -5);
});

test('lowering the target below a score ends the frame when the editor closes', () => {
  teams(100);
  match.pot(7); match.pot(7);
  edit.startEdit();
  edit.setTarget(10);
  assert.equal(edit.finishEdit(), 'won');
  assert.equal(ctx.S.phase, 'over');
  assert.equal(m().winner.name, 'Red Team');
  assert.equal(ctx.H.length, 1);
});

test('players can join and leave mid-match', () => {
  teams();
  edit.startEdit();
  assert.equal(edit.addPlayer(1, 'Hamza'), '');
  const hamza = Object.values(m().players).find((p) => p.name === 'Hamza');
  assert.ok(m().teams[1].pids.includes(hamza.id));
  assert.match(edit.addPlayer(0, 'hamza'), /already playing/);
  match.pot(4); // Ali at the table
  assert.equal(edit.removePlayer('a1'), '');
  assert.equal(m().players.a1, undefined);
  assert.equal(m().active, 'a2', 'table passes to the next player in that team');
  assert.equal(teamTotal(m(), m().teams[0]), 0, 'removed player\'s points leave the team total');
  assert.match(edit.removePlayer('a2'), /at least one player/);
  // Turn order still works after the change
  match.endTurn();
  assert.equal(m().teams[1].pids.includes(m().active), true);
});

test('individual mode keeps at least two players', () => {
  solo();
  edit.startEdit();
  assert.equal(edit.removePlayer('s3'), '');
  assert.match(edit.removePlayer('s2'), /two players/);
});

test('editing a result reopens the frame; undo puts the result back in history', () => {
  solo(10);
  match.pot(7); match.pot(7); // Ali wins 14
  assert.equal(ctx.S.phase, 'over');
  assert.equal(ctx.H.length, 1);
  edit.startEdit();
  assert.equal(ctx.S.phase, 'play');
  assert.equal(ctx.H.length, 0, 'reopened result leaves history while editing');
  assert.equal(m().framesWon.s1, 0);
  edit.adjustPoints('s1', -7);           // Ali actually had 7
  assert.equal(edit.finishEdit(), 'changed');
  assert.equal(ctx.S.phase, 'play', 'no one at target any more, so play continues');
  match.undo();                            // back to the original result
  assert.equal(ctx.S.phase, 'over');
  assert.equal(ctx.H.length, 1);
  assert.equal(m().stats.s1.pts, 14);
});

test('history records can be corrected and the winner is recalculated', () => {
  teams(10);
  match.pot(7); match.pot(7); // Red Team wins 14
  const id = ctx.H[0].id;
  const err = history.editRecord(id, { players: { b1: { pts: 20 }, a1: { name: 'Ali K' } }, teams: { t1: 'Blue Lions' } });
  assert.equal(err, '');
  const r = history.findRecord(id);
  assert.equal(r.winner.name, 'Blue Lions');
  assert.equal(r.winner.score, 20);
  assert.equal(r.players.find((p) => p.id === 'a1').name, 'Ali K');
  assert.equal(r.players.find((p) => p.id === 'b1').won, true);
  assert.equal(r.log[r.log.length - 1].k, 'edit');
  assert.match(history.editRecord(id, { players: { a1: { name: 'Zara' } } }), /same name/);
  assert.match(history.editRecord(id, { players: { a1: { pts: 'x' } } }), /whole number/);
});
