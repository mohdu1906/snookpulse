# SnookPulse: Break & Score

Offline snooker points, break and foul tracker. A plain JavaScript web app (Vite) packaged for Android with Capacitor 8.

- Team mode (2–4 teams, unlimited players) and individual mode
- Live break counter, ball buttons, custom points, fouls (−4…−7 or custom), any target score
- Undo for every action, match log, permanent match history, career stats, JSON backup/restore
- No account, no ads, no network. Everything is stored on the device (`localStorage`).

## Quick start

```bash
npm ci
npm run dev        # develop in the browser
npm run check      # 26 logic tests + production build
npm run cap:sync   # build and copy into the Android project
npm run cap:open   # open in Android Studio
```

Full Android/Play instructions: **[docs/ANDROID_RELEASE.md](docs/ANDROID_RELEASE.md)**

## Project structure

```
snookpulse/
├── index.html                  App shell (viewport-fit=cover for edge-to-edge)
├── vite.config.js              Relative base path for the Android WebView
├── capacitor.config.json       App ID, name, SystemBars/SplashScreen settings
├── package.json                Scripts for dev, tests, sync and Android builds
├── src/
│   ├── main.js                 Entry: load data → render → wire events → native init
│   ├── config/constants.js     Storage keys, limits, balls, team colours, targets
│   ├── lib/utils.js            Pure helpers: escaping, ids, name cleaning, formatting
│   ├── storage/storage.js      Safe localStorage + validation of saved data
│   ├── state/
│   │   ├── store.js            In-memory store, defaults, load/save, UI effects hook
│   │   ├── selectors.js        Pure match queries (turn order, team totals)
│   │   ├── match.js            Rules: setup validation, pots, fouls, breaks, undo, frames
│   │   ├── edit.js             Mid-match / result editing (one undo step per edit session)
│   │   └── history.js          Archive, saved players, filters, career stats, backup
│   ├── ui/
│   │   ├── render.js           View dispatcher + commit (save and redraw)
│   │   ├── events.js           Action handlers, input listeners, Android back button
│   │   ├── router.js           Hash routes (#history, #stats, #rec-<id>)
│   │   ├── feedback.js         Toasts and haptics
│   │   ├── components.js       Header, tabs, scorecard, log list
│   │   └── views/              setup · play · over (+menu) · edit · history (+record) · stats
│   ├── platform/native.js      Capacitor: haptics, splash, back button, share/export
│   ├── styles/                 tokens · layout · setup · play · results · utilities
│   └── assets/logo.svg         Header logo
├── public/icon.svg             Favicon
├── test/                      logic.test.js + edit.test.js (Node test runner, no extra dependencies)
├── assets/                     Sources for launcher icon + splash (@capacitor/assets)
│   └── brand/                  Emblem SVG, app icon SVG, full logo PNG
├── android/                    Generated Capacitor project (signing, keep-screen-on, icons applied)
├── store-assets/               Play icon 512, feature graphic 1024×500, 7 screenshots
└── docs/
    ├── ANDROID_RELEASE.md      Build, sign, test and upload, step by step
    ├── PLAY_STORE_LISTING.md   Names, descriptions (EN + Urdu notes), graphics
    ├── privacy-policy.md/.html Privacy policy (fill in name + email, then host)
    ├── DATA_SAFETY.md          Data safety form + all App content answers
    └── LAUNCH_CHECKLIST.md     QA, build checks, store assets, 14-day closed test
```

## Data and storage

| Key | Contents |
|---|---|
| `snooker-tracker-v1` | live match, setup form, undo stack (up to 80 steps) |
| `snookpulse-history-v1` | archived matches (completed and unfinished) |
| `snookpulse-players-v1` | saved player names for quick setup |

Everything read back from storage is validated (`src/storage/storage.js`). Damaged data is skipped with an on-screen notice instead of crashing, and a full storage shows a warning banner.

## Rules implemented

- A foul ends the break, deducts points from the offender (and so from their team total) and passes the turn. Negative scores are allowed or stop at 0, depending on the setup toggle.
- Team turn order alternates teams and rotates players within each team. Who breaks off rotates each frame.
- The first side to reach or pass the target wins. The result is saved to history immediately; Undo on the result screen reopens the frame and removes that record.
- Leaving a frame with scoring in it (new frame, new match, reset) saves it as *Unfinished*.

## Editing at every stage

| Stage | How | What can change |
|---|---|---|
| Setup | the form itself | mode, target, teams (add/remove), players, saved-player quick add |
| Live match | **✎ Edit** on the "At the table" card (or ☰ menu) | target, negative scores, team and player names, any player's points (− / + or type), add or remove players |
| Result screen | **✎ Edit result** | same as live; the frame reopens, and closing the editor re-checks for a winner |
| History | **✎ Edit this record** | player and team names, points, foul points; totals and winner are recalculated |

Everything changed in one live edit session is a single Undo step. Undo after "Edit result" restores the original result to History.
