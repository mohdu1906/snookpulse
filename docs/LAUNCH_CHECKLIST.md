# Pre-launch QA & release checklist

Tick everything on a **real Android phone** running the **signed release build** (`app-release.apk` or the closed-testing install from Play), not just in a browser.

---

## A. Automated checks (run before every build)
- [ ] `npm ci` installs cleanly.
- [ ] `npm run check` shows 26 passing tests and a successful build.
- [ ] `npm run cap:sync` completes without errors.

## B. Gameplay edge cases
**Setup**
- [ ] Target 0, empty, letters or 10000 → clear error; the match does not start.
- [ ] Custom target such as 37 works; the "Start match · 37 pts" button updates.
- [ ] Team with all names blank → "needs at least one named player".
- [ ] Same player name twice, in any letter case or with extra spaces → "entered twice".
- [ ] Two teams with the same name → error. A blank team name falls back to "Red Team" and so on.
- [ ] Individual mode with only one named player → "Add at least two named players".
- [ ] 4 teams × 6 players, and individual mode with 8 players, are both playable and readable.
- [ ] Very long names (24 characters) don't break the layout; Urdu names display correctly.
- [ ] Saved-player chips add names into the chosen team and grey out once used.

**Scoring**
- [ ] Each ball adds the right points to the player **and** the team total; the break and ball dots grow.
- [ ] Custom points: 0, negative, decimals and 501 are rejected with a message; 1–500 accepted.
- [ ] End turn saves the break (highest break updates) and resets it to 0.
- [ ] Team turn order: A1 → B1 → A2 → B2 → A1. Tapping a player hands them the table.
- [ ] Foul −4…−7 and custom (1–100): ends the break, deducts points, passes the turn, red flash, logged.
- [ ] With "negative scores" on, a score can go below zero and shows red. With it off, the score stops at 0 and the log says "(stopped at 0)".
- [ ] Reaching the target, or going over it, ends the frame immediately; the winner screen shows "Saved to match history".

**Editing (every stage)**
- [ ] Setup: Play again starts the last line-up in one tap; quick-add chips fill a team in one tap; + Add team / × removes a team.
- [ ] Live: ✎ Edit → rename a player and a team, − / + and typed points, add a player, remove a player (two taps), change the target. Done closes on the first tap even right after typing.
- [ ] One Undo reverses the whole edit session.
- [ ] Lowering the target below a score and tapping Done ends the frame with the right winner.
- [ ] Result: ✎ Edit result → change a score → Done continues the frame if no one reaches the target; Undo brings the original result back to History.
- [ ] History: ✎ Edit this record → change points so the other side wins → Save: the winner and Stats update; the record shows "edited".

**Undo**
- [ ] Undo reverses, one step at a time: a pot, a foul (points and turn restored), an end turn, a player switch.
- [ ] Undo on the winner screen reopens the frame and removes it from History.
- [ ] Undo after "New frame" returns to the previous frame.

**Frames, matches and history**
- [ ] Next frame keeps the players, swaps who breaks off, and counts frames won.
- [ ] Leaving a frame with scores in it (new frame, new match, full reset) saves it as **Unfinished**; leaving an empty frame saves nothing.
- [ ] Full reset clears the match in progress but **keeps** History.
- [ ] History: search, Teams/Individual/Unfinished filters, date filters, opening a record, Rematch, deleting one record (two taps), Delete all (two taps).
- [ ] Stats: win %, highest break, fouls and averages add up for a test player. Tapping a player filters History.

**Persistence and backup**
- [ ] Mid-break, swipe the app away and reopen it: the same player, break and score are back.
- [ ] Restart the phone: the match in progress and History are intact.
- [ ] Export backup opens the share sheet; saving to Drive or Files works; cancelling shows no error.
- [ ] Import that file on a fresh install: matches appear; importing again adds 0 duplicates.
- [ ] Importing a random non-backup file shows "not a valid SnookPulse backup".

## C. UI and touch usability
- [ ] All buttons are easy to hit one-handed, and the ball dock sits above the gesture bar.
- [ ] Nothing hides under the status bar, camera cutout or navigation bar (check gesture **and** 3-button navigation).
- [ ] The keyboard doesn't cover the custom points / foul input.
- [ ] Android back button: closes the menu → leaves a record → returns to the match → closes the foul/custom pad → exits the app.
- [ ] The screen doesn't dim or lock during a match.
- [ ] Readable at the largest system font size, with no horizontal scrolling on a small (360 dp) phone.
- [ ] The app stays in portrait when the phone is rotated (it's locked; the scoring dock needs the height).
- [ ] Airplane mode on a fresh install: everything works and the fonts look correct.
- [ ] Haptic tap on each pot, a different buzz for fouls and for a win.

> Portrait is locked by `android:screenOrientation="portrait"` in `android/app/src/main/AndroidManifest.xml`. On tablets and foldables, Android 16 may still allow rotation; the layout stays usable there because the screen is tall enough.

## D. Android build verification
- [ ] `applicationId` is final (it can't change after the first upload).
- [ ] `versionCode` is higher than any previous upload, and `versionName` is updated.
- [ ] `targetSdkVersion` meets Play's current requirement (this project targets **36**; check the requirement in Play Console → Policy status).
- [ ] The release build is signed with your **upload key**: `apksigner verify --print-certs app-release.apk` shows your name, not `CN=Android Debug`.
- [ ] `webContentsDebuggingEnabled` is `false` in `capacitor.config.json`.
- [ ] The launcher icon looks right on the home screen (round and squircle masks) and the splash screen is black with the logo.
- [ ] The app name under the icon reads "SnookPulse".
- [ ] Uninstall, then install the release APK: it launches straight to setup with no leftover data.
- [ ] The keystore and passwords are backed up in two places and are **not** in git.

## E. Play Console store assets
| Asset | Spec | Ready file |
|---|---|---|
| App icon | 512 × 512 PNG, ≤ 1 MB | `store-assets/play-icon-512.png` ✅ |
| Feature graphic | 1024 × 500, PNG/JPEG, no transparency | `store-assets/feature-graphic-1024x500.png` ✅ |
| Phone screenshots | 2–8, 9:16, ≥ 1080 px wide is ideal | `store-assets/screenshots/` (7) ✅ |
| App name / short / full description | 30 / 80 / 4000 characters | `docs/PLAY_STORE_LISTING.md` ✅ |
| Privacy policy URL | public web page | host `docs/privacy-policy.html` ⬜ |
| Support email | public | ⬜ |

## F. Closed testing, required for new personal developer accounts
Google requires personal developer accounts created after 13 November 2023 to run a **closed test with at least 12 testers who stay opted in for at least 14 days in a row** before they can apply for production. Play Console shows your exact requirement and progress under **Dashboard → "Apply for production"**. Organisation accounts don't have this requirement.

1. [ ] **Testing → Closed testing → Create track** (or use the default "Alpha").
2. [ ] Testers: create an email list with **15–20 people** (a buffer in case some drop out). Each needs a Google account on an Android phone.
3. [ ] Upload the `.aab`, add release notes, then **Review release → Start rollout**. Wait for review (often 1–3 days for a first submission).
4. [ ] Send testers the **opt-in link** (Testing → Closed testing → Testers → "Join on Android" / "Join on the web"). Each tester must open it, tap **Become a tester**, then install from Play.
5. [ ] Check that **12 or more** testers show as opted in. The 14-day clock only counts days with at least 12 opted in, so don't let anyone leave early.
6. [ ] Ask testers to actually play a few frames and send feedback, because Google asks about this. Ship at least one update during the test (bump `versionCode`) to show active development.
7. [ ] After 14 days: **Dashboard → Apply for production**. Answer the questions about how you recruited testers, what feedback you got, and what you changed. Approval usually takes up to about 7 days.
8. [ ] Once approved: **Production → Create new release** → upload the latest `.aab` → choose countries (Pakistan, plus any others) → roll out (a staged rollout, for example 20%, is optional).

## G. Launch day
- [ ] The store listing preview looks right on a phone (Play Console → Store listing → Preview).
- [ ] Install from the live Play listing on a clean phone and play one full frame.
- [ ] Share the Play link with your club and testers; ask regular players for honest reviews (never offer rewards for reviews).
- [ ] Watch **Quality → Android vitals** for crashes or ANRs in the first week.
