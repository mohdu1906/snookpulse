// App-wide constants. Changing a storage key orphans existing user data, so treat KEYS as frozen.

export const APP_NAME = 'SnookPulse';

export const KEYS = Object.freeze({
  live: 'snooker-tracker-v1',          // live match + setup + undo stack
  history: 'snookpulse-history-v1',     // archive of finished / unfinished matches
  players: 'snookpulse-players-v1',     // saved player names for quick setup
  logOpen: 'snooker-tracker-v1:log',    // UI preference: match log expanded
});

export const SCHEMA_VERSION = 1;

export const LIMITS = Object.freeze({
  undo: 80,             // undo steps kept per match
  targetMin: 1,
  targetMax: 9999,
  customPointsMax: 500, // largest single custom score entry
  foulMax: 100,         // largest single custom foul
  nameMax: 24,
  teamNameMax: 30,
  savedChips: 40,       // saved-player chips shown on setup
});

export const BALLS = Object.freeze([
  { v: 1, n: 'Red', c: '#d1262c' },
  { v: 2, n: 'Yellow', c: '#f3cf1d', ink: '#2a2200' },
  { v: 3, n: 'Green', c: '#1d9a4a' },
  { v: 4, n: 'Brown', c: '#80512b' },
  { v: 5, n: 'Blue', c: '#2a68d8' },
  { v: 6, n: 'Pink', c: '#f08cb3', ink: '#3a0f20' },
  { v: 7, n: 'Black', c: '#0d0d0d' },
]);

export const BALL_BY_VALUE = Object.freeze(Object.fromEntries(BALLS.map((b) => [b.v, b])));

export const FOUL_VALUES = Object.freeze([4, 5, 6, 7]);
export const QUICK_CUSTOM = Object.freeze([8, 10, 12, 15]);
export const TARGETS = Object.freeze([20, 30, 40, 50, 100, 147]);

export const TEAM_COLORS = Object.freeze(['#ff4f6d', '#3d9bff', '#ffc53d', '#b383ff']);
export const TEAM_NAMES = Object.freeze(['Red Team', 'Blue Team', 'Gold Team', 'Violet Team']);
export const TEAM_COUNTS = Object.freeze([2, 3, 4]);
