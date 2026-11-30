// Small pure helpers shared by state and UI. No DOM access here.

export const uid = () => Math.random().toString(36).slice(2, 9);

export const newMatchId = () => 'm' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);

export const shortId = (id) => '#' + String(id).slice(-5).toUpperCase();

const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
/** Escape any user-provided text before it joins an HTML string. */
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ESC[c]);

export const clone = (o) => JSON.parse(JSON.stringify(o));

/** Normalised key for comparing names: trimmed, lower-case, single spaces. */
export const norm = (s) => String(s ?? '').trim().toLowerCase().replace(/\s+/g, ' ');

/** Clean a display name: trim, collapse whitespace, strip control characters, cap length. */
export const cleanName = (s, max) =>
  String(s ?? '').replace(/[\u0000-\u001f\u007f]/g, '').replace(/\s+/g, ' ').trim().slice(0, max);

/** Parse a whole number from user input. Returns NaN for anything that is not a finite integer >= 0. */
export const toInt = (v) => {
  if (v === '' || v === null || v === undefined) return NaN;
  const n = Number(v);
  return Number.isFinite(n) ? Math.floor(n) : NaN;
};

export const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));

const pad2 = (n) => ('0' + n).slice(-2);
export const fmtTime = (t) => { const d = new Date(t); return pad2(d.getHours()) + ':' + pad2(d.getMinutes()); };

export const fmtDate = (t) =>
  new Date(t).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }) + ' · ' + fmtTime(t);

export const fmtDay = (t) => new Date(t).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });

export const fmtDur = (ms) => {
  if (!(ms > 0)) return '—';
  const mins = Math.round(ms / 60000);
  if (mins < 1) return '< 1 min';
  if (mins < 60) return mins + ' min';
  return Math.floor(mins / 60) + ' h ' + (mins % 60) + ' min';
};

export const pct = (won, played) => (played ? Math.round((won / played) * 100) + '%' : '—');
