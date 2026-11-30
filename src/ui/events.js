// User actions (data-a="...") and DOM listeners. Each action changes state, then commits or renders.

import { ctx, saveLive } from '../state/store.js';
import * as match from '../state/match.js';
import { findRecord, removeRecord, clearHistory, importBackup, backupJSON, backupFilename } from '../state/history.js';
import { render, commit, syncDockHeight } from './render.js';
import { historyList } from './views/history.js';
import { currentView, go } from './router.js';
import { toast } from './feedback.js';
import { exportTextFile, keepAwake } from '../platform/native.js';
import { KEYS, LIMITS, TARGETS, BALL_BY_VALUE } from '../config/constants.js';
import { writeFlag } from '../storage/storage.js';
import { toInt, clamp } from '../lib/utils.js';

const { ui } = ctx;
let armTimer = null;

function arm(key) {
  ui.armed = key;
  clearTimeout(armTimer);
  armTimer = setTimeout(() => { ui.armed = null; render(); }, 3500);
}
function disarm() { clearTimeout(armTimer); ui.armed = null; }

function navigate(view) {
  ui.menu = false;
  disarm();
  if (!go(view)) { render(); window.scrollTo(0, 0); }
}

function focus(id) { document.getElementById(id)?.focus(); }

function readInput(id) { return document.getElementById(id)?.value ?? ''; }

function applyImport(text) {
  const r = importBackup(text);
  if (!r.ok) { toast(r.error, true); render(); return; }
  ui.importText = '';
  toast('Imported ' + r.added + ' match' + (r.added === 1 ? '' : 'es') + (r.skipped ? ' · ' + r.skipped + ' already here or invalid' : ''));
  render();
}

const actions = {
  /* Setup */
  target: (d) => { ctx.S.setup.target = Number(d.v); ui.err = ''; commit(); },
  mode: (d) => { ctx.S.setup.mode = d.v === 'solo' ? 'solo' : 'team'; ui.err = ''; commit(); },
  teamCount: (d) => { ctx.S.setup.teamCount = clamp(toInt(d.v) || 2, 2, 4); ui.err = ''; commit(); },
  toggleNeg: () => { ctx.S.setup.allowNeg = !ctx.S.setup.allowNeg; commit(); },
  addPlayer: (d) => { const id = match.addPlayerRow(d.t); commit(); focus('p-' + id); },
  rmPlayer: (d) => { if (match.removePlayerRow(d.t, d.p)) commit(); },
  addTo: (d) => { ui.addTo = toInt(d.v) || 0; render(); },
  addSaved: (d) => { match.addSavedPlayer(d.n, ui.addTo); ui.err = ''; commit(); },
  start: () => {
    keepAwake();
    const err = match.startMatch();
    ui.err = err;
    if (!err) { ui.pad = 'balls'; window.scrollTo(0, 0); }
    commit();
  },

  /* Scoring */
  pot: (d) => {
    keepAwake();
    const ball = BALL_BY_VALUE[toInt(d.v)];
    if (ball && match.pot(ball.v, ball.n)) commit();
  },
  potCustom: (d) => { ui.pad = 'balls'; match.pot(toInt(d.v)); commit(); },
  addCustom: () => {
    const v = toInt(readInput('custom-input'));
    if (!(v >= 1) || v > LIMITS.customPointsMax) { toast('Enter a whole number from 1 to ' + LIMITS.customPointsMax, true); render(); focus('custom-input'); return; }
    ui.pad = 'balls';
    match.pot(v);
    commit();
  },
  pad: (d) => { ui.pad = d.v; render(); if (d.v === 'custom') focus('custom-input'); },
  foul: (d) => { if (match.foul(toInt(d.v))) { ui.pad = 'balls'; commit(); } },
  foulCustom: () => {
    const v = toInt(readInput('foul-input'));
    if (!(v >= 1) || v > LIMITS.foulMax) { toast('Enter a whole number from 1 to ' + LIMITS.foulMax, true); render(); focus('foul-input'); return; }
    if (match.foul(v)) { ui.pad = 'balls'; commit(); }
  },
  endTurn: () => { if (match.endTurn()) { ui.pad = 'balls'; commit(); } },
  setActive: (d) => { if (match.setActive(d.p)) { ui.pad = 'balls'; commit(); } },
  undo: () => {
    const r = match.undo();
    if (!r) return;
    ui.pad = 'balls'; ui.menu = false;
    toast(r.reopened ? 'Result reopened · removed from history' : 'Undone: ' + r.label);
    commit();
  },

  /* Match flow */
  menu: () => { ui.menu = true; disarm(); render(); },
  closeMenu: () => { ui.menu = false; disarm(); render(); },
  newFrame: () => { if (match.newFrame()) { ui.menu = false; ui.pad = 'balls'; window.scrollTo(0, 0); commit(); } },
  editPlayers: () => { match.backToSetup(); ui.menu = false; ui.err = ''; window.scrollTo(0, 0); commit(); },
  reset: () => {
    if (ui.armed !== 'reset') { arm('reset'); render(); return; }
    disarm();
    match.resetMatch();
    ui.menu = false; ui.pad = 'balls'; ui.err = '';
    toast('Current match cleared · history kept');
    window.scrollTo(0, 0);
    commit();
  },
  dismissNotice: () => { ui.notice = ''; render(); },

  /* Navigation + history */
  go: (d) => navigate(d.v),
  hMode: (d) => { ui.hMode = d.v; render(); },
  hDate: (d) => { ui.hDate = d.v; render(); },
  clearFilters: () => { ui.hq = ''; ui.hMode = 'all'; ui.hDate = 'all'; render(); },
  statTab: (d) => { ui.statTab = d.v === 'teams' ? 'teams' : 'players'; render(); },
  statFilter: (d) => { ui.hq = d.n; ui.hMode = 'all'; ui.hDate = 'all'; navigate('history'); },
  rematch: (d) => {
    const rec = findRecord(d.v);
    if (!rec) return;
    match.loadSetupFromRecord(rec);
    ui.err = '';
    toast('Players loaded · check and start');
    commit();
    navigate('match');
  },
  deleteRec: (d) => {
    if (ui.armed !== 'del-' + d.v) { arm('del-' + d.v); render(); return; }
    disarm();
    removeRecord(d.v);
    toast('Match deleted from history');
    navigate('history');
  },
  deleteAll: () => {
    if (ui.armed !== 'delall') { arm('delall'); render(); return; }
    disarm();
    clearHistory();
    toast('All match history deleted');
    render();
  },

  /* Backup */
  exportFile: () => {
    const count = ctx.H.length;
    exportTextFile(backupFilename(), backupJSON())
      .then((how) => {
        if (how === 'cancelled') return;
        toast((how === 'shared' ? 'Backup ready · ' : 'Backup downloaded · ') + count + ' matches');
        render();
      })
      .catch(() => { toast('Could not create the backup file · use Copy backup', true); render(); });
  },
  exportCopy: () => {
    const json = backupJSON();
    const fallback = () => {
      ui.importText = json;
      render();
      const t = document.getElementById('bk-text');
      if (t) { t.focus(); t.select(); }
      toast('Backup placed in the box below · select all and copy');
    };
    try {
      navigator.clipboard.writeText(json).then(() => { toast('Backup copied · ' + ctx.H.length + ' matches'); render(); }, fallback);
    } catch { fallback(); }
  },
  importText: () => applyImport(readInput('bk-text') || ui.importText),
};

/* ---------- Android back button ---------- */

/** @returns {boolean} true when the press was handled inside the app. */
export function handleBack() {
  const v = currentView();
  if (ui.menu) { ui.menu = false; render(); return true; }
  if (ui.armed) { disarm(); render(); return true; }
  if (v.startsWith('rec-')) { navigate('history'); return true; }
  if (v !== 'match') { navigate('match'); return true; }
  if (ctx.S.phase === 'play' && ui.pad !== 'balls') { ui.pad = 'balls'; render(); return true; }
  return false;
}

/* ---------- Listeners ---------- */

export function bindEvents(root) {
  root.addEventListener('click', (e) => {
    const el = e.target.closest('[data-a]');
    if (!el || el.disabled) return;
    if (el.classList.contains('scrim') && e.target.closest('[data-stop]')) return; // taps inside the sheet
    const fn = actions[el.dataset.a];
    if (fn) fn(el.dataset);
  });

  root.addEventListener('input', (e) => {
    const el = e.target;
    if (el.id === 'h-search') {
      ui.hq = el.value;
      const box = document.getElementById('h-list');
      if (box) box.innerHTML = historyList();
      return;
    }
    if (el.id === 'bk-text') { ui.importText = el.value; return; }
    const k = el.dataset && el.dataset.bind;
    if (!k) return;
    const st = ctx.S.setup;
    if (k === 'target') {
      const n = toInt(el.value);
      st.target = Number.isFinite(n) ? n : '';
      el.classList.toggle('is-custom', !TARGETS.includes(n));
      const btn = document.querySelector('[data-a="start"]');
      if (btn) btn.textContent = 'Start match · ' + (st.target || '?') + ' pts';
      document.querySelectorAll('[data-a="target"]').forEach((c) => c.setAttribute('aria-pressed', String(Number(c.dataset.v) === n)));
    } else if (k === 'tname') st.teams[toInt(el.dataset.t)].name = el.value;
    else if (k === 'pname') st.teams[toInt(el.dataset.t)].players[toInt(el.dataset.p)].name = el.value;
    else if (k === 'sname') st.solo[toInt(el.dataset.p)].name = el.value;
    ctx.ui.err = '';
    saveLive();
  });

  root.addEventListener('change', (e) => {
    const el = e.target;
    if (el.id !== 'bk-file' || !el.files || !el.files[0]) return;
    const file = el.files[0];
    if (file.size > 20 * 1024 * 1024) { toast('That file is too large to be a SnookPulse backup', true); render(); return; }
    const fr = new FileReader();
    fr.onload = () => applyImport(String(fr.result || ''));
    fr.onerror = () => { toast('Could not read that file', true); render(); };
    fr.readAsText(file);
  });

  root.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter') return;
    const el = e.target;
    if (el.id === 'custom-input') { e.preventDefault(); actions.addCustom(); }
    else if (el.id === 'foul-input') { e.preventDefault(); actions.foulCustom(); }
    else if (el.dataset && (el.dataset.bind === 'pname' || el.dataset.bind === 'sname')) {
      e.preventDefault();
      actions.addPlayer({ t: el.dataset.bind === 'sname' ? 'solo' : el.dataset.t });
    } else if (el.dataset && el.dataset.bind === 'target') { e.preventDefault(); el.blur(); }
  });

  root.addEventListener('toggle', (e) => {
    if (e.target.id !== 'log') return;
    ui.logOpen = e.target.open;
    writeFlag(KEYS.logOpen, ui.logOpen);
    const list = document.getElementById('log-list');
    if (list) list.scrollTop = list.scrollHeight;
  }, true);

  window.addEventListener('hashchange', () => { ui.menu = false; disarm(); render(); window.scrollTo(0, 0); });
  window.addEventListener('resize', syncDockHeight);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && ctx.S.phase === 'play') keepAwake();
  });
}
