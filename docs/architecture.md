# Architecture

## Build (`tools/build.js`)

- Inlines the scripts in this order, each in its own `<script>`: `core.js`, `ui.js`, `plan.js`, `calf.js`, `blocks.js`, `store.js`, `views.js`, `blocks-views.js`, `calf-views.js`, `config.js`, `sync.js`, `trainer.js`; plus `page.css` and `player.css`. It refuses to build if any source (or `sw.js`) contains `</script`.
- Prerenders the first frame of every atlas card and the Dziś panel for `BUILD_DAY`. The date is fixed so builds are reproducible; the app re-renders for the real date as soon as it loads.
- Writes `dist/web/` (GitHub Pages publishes this folder):
  - `index.html`: the whole app in one file (`lang="pl"`, charset, viewport, `theme-color` for light and dark, a tiny script that applies the theme chosen on this phone before the page draws, manifest and icon links). Google Fonts load without blocking (`media="print" onload=…`), so a hanging network doesn't delay the page.
  - `manifest.webmanifest`: name and short name "Treningownia", `start_url`, `scope` and `id` "./", `display: standalone`, icons 192 and 512 plus a maskable 512.
  - `sw.js`: `src/sw.js` with the version (a hash of the page, manifest and icons) and the file list filled in.
  - `icons/`: copied from `src/icons/`. The PNGs are drawn once by `npm run icons` (tools/icons.js, Playwright) and kept in git.
- Also writes `dist/android/www/` for the Android app (docs/android.md): the same page from the same template (`page(app)`), but Archivo comes from `fonts/` next to it (copied from `src/fonts/`: two woff2 files, `archivo.css` inlined in the `<style>`, the OFL licence), and there is no manifest, no icon or Google Fonts link and no service worker. `npm run android` (tools/android.js) packs it into the APK. The website build is unchanged by this.
- Also in build.js: the atlas phase sections (`PH`), the tab and player icons (`ICO`), the player markup, and the rehab plan document URL in the footer.
- If you only have a built `index.html`: its twelve inline `<script>` blocks are the twelve source files, in order.

## Runtime modules

| File | Exposes | Role |
|---|---|---|
| `core.js` | `window.ATLAS = { EX, MOVES, render, view, evalAt, stillTime, prep }` | animation engine, the 45 rehab exercises (`EX`: 33 for the shoulder, docs/rehab.md, and 12 for the calf, docs/calf.md) and the block exercises (`MOVES`, docs/blocks.md) |
| `ui.js` | nothing | atlas cards: about 30 fps, only visible cards, tap a card to pause it, global pause and ½× speed; skips drawing while `body.in-player` is set |
| `plan.js` | `window.PLAN` | date helpers, rehab sessions and calendar, plan actions, points engine, weight helpers, `defaults()` |
| `calf.js` | `window.CALF` | calf rehab: levels, sessions, proposals, running checks, back to running (docs/calf.md) |
| `blocks.js` | `window.BLOCKS` | training blocks: tracks, catalogue, built-in blocks and week, day plan and changes, block log, points per entry, weekly challenges, personal records, training paces, cycle and proposals, route lists and projects, hangboard loads, chart data (docs/blocks.md) |
| `store.js` | `window.STORE` | the storage key, `sanitize`, `merge`, `canon`, backup file (`backup`, `readBackup`) |
| `views.js` | `window.VIEWS` | pure HTML builders: header chip, Dziś, Dziennik, Postęp, Więcej, Waga (with the chart SVG), Rehabilitacja, Ustawienia |
| `blocks-views.js` | adds to `window.VIEWS` | block cards and proposals on Dziś, the Tydzień planner, the log form, the library with Mój tydzień and the cycle, the block editor, climbing projects, charts |
| `calf-views.js` | adds to `window.VIEWS` | calf questions on Dziś, the Rehabilitacja łydki page |
| `config.js` | `window.CONFIG` | deployment settings: the Firebase project (`apiKey`, `projectId`); empty = no sync |
| `sync.js` | `window.CLOUD = { create }` | Firebase Auth and Firestore over REST (docs/sync.md) |
| `trainer.js` | nothing (IIFE); in the Android app `window.__appNative` | navigation, event handling, the session player, forms, sounds and voice, wake lock, storage, sync, backup, service worker registration; in the Android app (`NATIVE` = `window.TreningowniaAndroid`) voice, vibration, screen, backup saving and the phone's bars go through Android, and the Back button calls `androidBack()` (docs/android.md) |
| `sw.js` | (service worker) | offline cache (below) |

core, plan, calf, blocks, store, views, blocks-views, calf-views, config and sync end with `if (typeof module !== 'undefined' && module.exports) module.exports = API;`, so tests and the build can `require()` them, in that order: each one reads the earlier ones from globals.

## Navigation

- Tab bar (`TABS`), fixed at the bottom of the screen: Dziś, Tydzień, Dziennik, Postęp, Więcej. Five tabs fill a 320px screen; anything new goes under Więcej or into an existing tab.
- Pages under Więcej (`SUB`): `bloki`, `blok` (editor), `projekty`, `waga`, `atlas`, `plan` (Rehabilitacja barku), `lydka` (Rehabilitacja łydki), `ustawienia`. While one is open, the Więcej tab stays selected, and the page has a back button. `wpis` (the block log form) belongs to the page it was opened from (`topOf()`), and its back button returns there.
- Every page is a `<section id="tab-<name>" role="tabpanel">`; rendered ones have a `<div id="<name>-in">`. The Atlas is static markup from the build; only the scale readings on three cards are filled in from the logged weight (`paintFeet`). A new page needs all of: `panel()` in build.js, `panels` (top of trainer.js), `stale`, `SUB` and a line in `renderPanel()`; without `panels` it silently stays empty.
- A `#hash` opens any page (`#waga`, `#ustawienia`); `#faza-2`, `#rozgrzewka` or `#ruchy-core` (and the other `ruchy-` categories) opens the Atlas at that section.
- Atlas: a sticky bar with the search box (`#atlas-q`) and one scrolling row of 14 category chips (rehab phases, Łydka, then Palce, Siła, Drążek, Jednorącz, HIIT, Core, Rozciąganie, Bieganie); the animation buttons sit under the intro. Search (`filterAtlas` in trainer.js) matches every word against each card's `data-q` (name, internal id, dose, load, tips, category), without case or Polish letters, and by stem for words of 5+ letters (`łydki` finds `łydek`); it hides empty sections and their chips, says the count in an `aria-live` line, and Escape or × clears it. Arrow keys move along the tab bar (from a sub page they start at Więcej). Any element with `data-act="tab" data-v="<page>"` opens a page.

## Controller (`trainer.js`)

- `renderPanel(name)` rebuilds one panel and restores focus (by id, by `data-act` plus `data-i/v/s/d`, or by name and value) and the text caret. `stale` marks panels to rebuild when shown; `renderAll()` runs after every commit.
- One delegated click handler switches on `data-act`. `change`, `input` and `keydown` handlers cover the form fields. Drafts live in `ui`: the restart and stage forms, the sound mode, the weight forms, the login e-mail, the backup being imported.
- `typing()`: while an input in the current panel has focus, automatic re-renders (the minute tick, data from the cloud) wait until focus leaves (`pendingRender`).
- `commit()` sets `updated`, saves locally, schedules a sync and re-renders. `toast(text)` shows a short status line.
- The session player is described in docs/rehab.md.

## State

```
{ v: 3, epoch: ms | 0, start: 'YYYY-MM-DD', phase: 1..5, phaseStart: 'YYYY-MM-DD', dayOffset: 0..60, rung: 1..5, rungGreen: 0..2,
  snooze: null | 'YYYY-MM-DD', breakAck: null | 'YYYY-MM-DD',
  gates: { '1': [bool, …] }, morning: { 'YYYY-MM-DD': 'green' | 'yellow' | 'red' },
  log: { 'YYYY-MM-DD': { <sessionId>: { done: true, at: ms, dur: s, pain: 0..10 | null, label, partial?, note? } } },
  events: [ { k: 'phase', p, d, via: 'gate' | 'manual' | 'back' } | { k: 'rung', r, d, s } | { k: 'restart', d } ],
  weight: { 'YYYY-MM-DD': { kg, at } | { del: true, at } }, weightGoal: null | kg, weightGoalAt: ms | 0,
  blocks: { id: block | { del, at } }, week: null | { 0..6: [blockId] }, weekAt: ms | 0,
  days: { 'YYYY-MM-DD': { items: [ { k, b, skip? } ], at } }, blog: { 'YYYY-MM-DD': { k: entry | { del, at } } },
  projects: { id: { id, name, grade, start, place?, note?, at } | { del, at } },
  climbBase: grade (default '6a'), runBase: 0..15, levelsAt: ms | 0,
  cycle: null | { start: Monday, build: 1..8, recover: 0..3 }, cycleAt: ms | 0, props: { id: { s: 'ok' | 'no', d, at, text } },
  rehabDone: null | 'YYYY-MM-DD', rehabDoneAt: ms | 0,
  calf: { side, start, run, end, step, since, t0, checks, am, at },   // docs/calf.md; its sessions are in log[day].lydka
  rdays: { 'YYYY-MM-DD': { b?: [ { s, skip? } ], ph?: 1..5, c?: 'on' | 'skip' | 'off', at } | { del, at } },   // rehab day changes, docs/rehab.md
  tempo: { <exId>: { v: 's' | 'm' | 'f', at } },   // counting tempo per exercise (Wolno, Średnio, Szybko), docs/rehab.md
  pull: { lv: 1..7, up: { '2'..'7': 'YYYY-MM-DD' }, at },   // pull-up path: level, first day on each level, docs/blocks.md
  updated: ms }
```

- `defaults(day)` in plan.js creates it. `STORE.sanitize(o, fallbackDay)` validates everything read from storage, the cloud or a backup file, and builds a fresh object with the known keys only.
- Nothing derived is stored: `progress(state, today)` computes points, grade, streak and badges; `weightStats()` and `weightWindow()` compute the averages.
- The block keys are described in docs/blocks.md. Each new key goes into `defaults()`, `sanitize()` and `merge()` with a test (tests/test-store.js or tests/test-blocks-logic.js).

## Storage, sync and backup

- localStorage keys: `treningownia-v1` (the state), `treningownia-dzwiek` (sound mode), `treningownia-motyw` (theme: `light` or `dark`; missing means the phone decides), `treningownia-konto` (the signed-in account and its tokens). Every read and write is wrapped in try/catch. The app started fresh under these keys in November 2026; never rename them, or the saved data is lost.
- After the first saved change, the app asks the browser to keep its storage (`navigator.storage.persist()`), so it isn't cleared when the phone runs low on space.
- On GitHub Pages all of the account's repositories share one origin (`<user>.github.io`), which is why every key starts with `treningownia-`.
- The Android app keeps the same keys under its own address (`https://appassets.androidplatform.net`, in the app's storage, separate from Chrome's). Moving between the website and the app is a backup and restore (docs/android.md).
- The device copy is always the working copy. When signed in, the trainer syncs it with one cloud document per user (docs/sync.md): read, `merge`, write the merged state if it differs, with a version condition so two devices can't overwrite each other.
- `merge(a, b)`:
  - If `epoch` differs (history was wiped somewhere), the newer epoch wins outright for the plan.
  - Otherwise the newer `updated` wins, and logs, morning answers and events are combined from both sides (events de-duplicated, sorted, last 300 kept).
  - Weight is merged in both cases: for each day the later `at` wins, deletion markers included, and the goal follows the later `weightGoalAt`.
  - Blocks, days and the block log are merged in both cases too (per item, later `at` wins); the week pattern follows the later `weekAt`.
  - Calf rehab is merged in both cases: settings by the later `at`, morning answers and calf sessions from both sides.
  - Rehab day changes (`rdays`) are merged in both cases, per day by the later `at`; so is the counting tempo (`tempo`), per exercise. The pull-up path (`pull`) too: the level by the later `at`, the level dates from both sides (the earlier date stays).
- Compare states with `canon()` (sorted-key JSON), never with plain `JSON.stringify`.
- Backup: Więcej → Ustawienia → Kopia zapasowa. "Zapisz kopię" downloads `treningownia-kopia-YYYY-MM-DD.json` = `{ app: 'treningownia', format: 1, exported, state }` (in the Android app: Android's "Save as" window); "Wyślij kopię" uses the share sheet where the phone supports sharing files (not in the Android app). "Wczytaj kopię" reads a file (through `sanitize()`), shows a summary and, after a confirmation, merges it with `merge()`. The merge applies the file's deletion markers and a newer history wipe (`epoch`), so an import can remove things; `STORE.lossOf(local, merged)` counts them first and the confirmation warns ("Uwaga: wczytanie usunie z tego telefonu N pozycji … Wczytuj tylko własne kopie"). Your own backups normally remove nothing.
- Size: everything lives in one document (Firestore allows 1 MiB). Years of daily entries stay far below that; keep bulky data (GPS tracks, photos) out of the state.

## Security

- **CSP**: build.js puts a Content-Security-Policy `<meta>` in the page (GitHub Pages can't send headers). Scripts run only if their sha256 is in the list, which the build computes from the inline scripts (the app scripts and the theme script in `<head>`, `THEME_JS`), plus the font link's `onload` (`'unsafe-hashes'`). Data can go only to the page's own origin and the three Firebase endpoints (`connect-src`); styles from the page and Google Fonts. No inline `on…=` handlers, `eval` or new external hosts without adding them to `cspFor()` in build.js; a violation shows as a console error, which fails the Playwright tests. tests/test-pwa.js checks that an injected script and a request to another host are blocked. The Android app's page has the same policy with fonts only from itself (`font-src 'self'`) and no `'unsafe-hashes'`, manifest or worker entries (tests/test-android.js).
- **Android bridge**: `MainActivity` exposes `window.TreningowniaAndroid` to the page it serves from the APK. The web view never navigates anywhere else (other links open outside the app), so only the app's own scripts can call it, and its methods only speak, vibrate, keep the screen on, colour the bars or open the system "Save as" window. Its answers come back as plain values through `window.__appNative` (frozen; strings quoted with `JSONObject.quote`). The website page has neither object.
- **Untrusted text**: everything from localStorage, the cloud or a backup file goes through `STORE.sanitize()` (known keys, checked values, length limits); every value in HTML goes through `esc()` (escapes `& < > " '`). Keep both rules for new fields.
- **Object.prototype names**: `sanitize()` never lets `constructor`, `toString`, `__proto__` or any other `Object.prototype` name in as an id or key (`idRe` wraps the BID/KID/SID patterns; tracks and zones are checked as own keys), and `getBlock`, `getProject`, `entryOf` and `exOf` look up own keys only. `rdays` keys must be dates, and the rehab day actions (`rSkip`, `rRemove`, `rAdd`, `rMove`) accept only a real date and a known session id. Before this, a crafted backup file could make points read "NaNfunction Object()…" and crash Dziś and Tydzień on every start. tests/test-blocks-logic.js imports such a file.
- **Selectors from data**: `renderPanel()` restores focus with a selector built from `data-*` values, which can hold user text (a proposal id carries the reps text). Values go through `CSS.escape` (`cssEsc`), and `querySelector` is wrapped in try/catch, here and in `focusIn()`. tests/test-blocks.js (12) accepts a proposal whose id has a quote.
- **Shared origin**: every GitHub Pages site of the account runs on `<user>.github.io` and can read this app's localStorage (state and the sync refresh token). Don't host third-party code on that account's Pages.
- **CI**: only the deploy job may publish (`pages: write`, `id-token: write`); the test job, which installs npm packages, can only read. Actions are pinned to commit SHAs (the tag is in a comment); to update one, resolve the new tag with `git ls-remote https://github.com/<action>.git refs/tags/<tag>`.
- **Firebase**: the key is public; sign-ups off, rules pinned to the owner's UID and a key restricted to the app's address (docs/sync.md).

## Offline (`sw.js`)

- Registered from trainer.js on https and on localhost only (never from a `file:` page).
- The page: network first with a 4 s limit, so a new deploy arrives as soon as there's a connection; without a network, the cached copy.
- The manifest and icons: from the cache. Google Fonts: cached on first use in `treningownia-fonty`, kept across versions.
- The cache name carries the build hash; `activate` deletes old versions. Firebase requests are never cached.

## Design system ("Sportowy", chosen by the owner on 12 December 2026)

- Font: Archivo from Google Fonts (variable: width 75–125%, weight 400–900), with system fallbacks when it can't load. Headings, big numbers and badges use it wide (`font-stretch: 125%`, weight 900, uppercase); body text at normal width. `--display`, `--body` and `--mono` all point to it.
- Colour tokens on `:root` in page.css, with a dark set under `prefers-color-scheme: dark` and `data-theme`. The player is always dark: `.player` carries the dark set.
- Theme (owner, 13 December 2026): "Jak w telefonie" (the default: no `data-theme`, the phone's setting decides), "Jasny" or "Ciemny" (`data-theme` on `<html>`). The header button (`#theme-btn`, `aria-pressed` = dark now) switches light ↔ dark; Ustawienia → Wygląd has all three. The choice stays on this phone (`treningownia-motyw`), outside the state and the backup, like the sound mode. `THEME_JS` in build.js applies it in `<head>` before the first paint and sets both `theme-color` tags to the chosen background; trainer.js (`paintTheme`) keeps `data-theme`, the `theme-color` tags (their own colour is in `data-c`), the button and the radios in step, and follows the phone's change while on "Jak w telefonie". CSS picks the moon or sun icon, so it is right from the first frame.
  - `--bg --surface --surface-2 --stage --ink --muted --line --outline --radius`
  - `--volt` (#D7FF3F) and `--on-volt`: the accent fill (main buttons, the active tab's pill, the player's timer and state tag, earned badges). `--accent` is the accent for text: dark olive in light mode, volt in dark.
  - `--hi`, `--hi-far`: the red of the left (injured) arm in the animations and the hand trail.
  - Track colours: `--p0` … `--p5` (march grey, stretching teal, running sky, fingers violet, climbing amber, strength pink), `--rehab` (shoulder) and `--calf`. The Atlas phase sections use `--p0` … `--p4`.
  - `--ok --warn --bad --info`: traffic lights, only for good/bad states (`--warn-bg --warn-line --warn-ink` for warning boxes).
  - `--wt --wt-dot`: the weight chart's line and dots. `--logo-bg --logo-ink`: the header logo, the same in both themes.
- The app icon: the ring logo with the left ring in volt on black (tools/icons.js); light and dark `theme-color` follow `--bg`.
- Motifs: solid rounded badges (`.tape`, `.sess-ico`) with the track or phase letter; grade tags (`.gtag`: climbing amber; `.rtag`: running sky); segmented progress bars (`span.bar`, a CSS mask; the SVG figures use the class `bar` for the pull-up bar, so bar styles are scoped to `span.bar`); flat cards with a 16px radius and a thin line, no shadows. No `data:` images in CSS (the CSP allows images from the page's own address only).
- Navigation: a bottom tab bar (`.tabs`, fixed; `--nav-h` is kept free at the bottom of the page; the active tab has a pill behind its icon, `.tpill`). Tab labels clip a word that doesn't fit (ellipsis), so they have a taller line (1.5) that keeps accents ("DZIŚ") inside the clip: some web views cut them with the tight one (seen in Treinoteca on a Samsung tablet, 26 December 2026). Toasts sit above it and let taps pass through (`pointer-events: none`), so a toast never blocks a button under it. The Atlas adds its own sticky chip bar at the top. Menu rows (`.menu-i`) for the Więcej page; `.back-btn` on sub pages.
- Layout: mobile first, 16px side margins, no horizontal scroll down to 320px; breakpoints at 640, 560 and 380px. Header: the logo, the wordmark, the level chip and the theme button; the wordmark wraps to a second line that `.brand` clips (fixed height, `overflow: hidden`) when it doesn't fit, so on most phones only the logo shows and nothing is ever cut mid-word. The player: top bar with a progress line, the figure, the state tag and a big timer with a segmented track, the controls in a fixed bottom bar (Wstecz, Pauza in volt, Dalej); on a wide landscape screen it uses two columns.
- Class names are global: `.badge` is used by the progress badges and by the atlas card's animation label (`.stage .badge` overrides it). Scope new styles.
- Charts: at most one coloured mark, thin lines, gray context, text in ink colours, a readout row that doubles as the legend, every value also in a table, drawn in real pixels for the measured width (docs/weight.md).

## Tests

| File | Covers |
|---|---|
| `tests/check.js` | `check(name, cond, extra)` prints ok/FAIL and sets exit code 1; `finish(errors)`; `built()`; `ignorable()` for blocked-font errors; `KEY`; `go(page, name)` opens a tab or a page under Więcej; in GitHub Actions every FAIL line is also printed as an `::error` annotation |
| `tests/test-plan.js` | Node only: weekly pattern and session lengths per phase, yellow and red mornings, scale readings and gates worked out from the logged weight, rehab day changes (skip, move, remove, add, warnings, red and yellow mornings, phase changes), the Today panel HTML, counting and tempo (top of the range, what is counted, rhythms, defaults, saving a tempo, sides) |
| `tests/test-store.js` | Node only: sanitize, merge between two devices, deletion markers, history wipe, the backup file round trip, the counting tempo, block items with hangs per set, side and weight, the pull-up path level and dates |
| `tests/test-blocks-logic.js` | Node only: default week, no pulling in built-ins, what each rehab phase unlocks, rounds and HIIT limits, move/skip/add/remove, pattern changes, logging, points and the full-week bonus, challenge targets and rotation, records, levels, the cycle and the proposals, route lists, projects, hangboard loads, time and km parsing, editing/copying/resetting blocks, sanitize and merge of the block keys, counted reps in entries, crafted backup files; the finger blocks: 7/3 and one-side steps and times, every finger proposal path, dumbbell steps from counted reps, one-arm hangs kept out of records and the chart, the editor's start dose; the pull-up path: locked during rehab, every rule for a level up (two full counted sessions, effort, pain, recovery week), the second confirmation from level 4, the pause at pain 3 and the step down at pain 4, Mój tydzień swapped on accepting, +25 once per level, the one-arm badge, sanitize |
| `tests/test-calf-logic.js` | Node only: calf rehab days, levels, proposals up and down, marches instead of runs, challenges, running checks, walk-jogs, sanitize and merge, every screen in every phase |
| `tests/test-sync.js` | a fake Firebase (Auth and Firestore REST) and two devices: login errors, first write, reading on a second device, a write conflict, an expired token, offline and back, no write loops, logout, a revoked session, backup to file and import on a third device |
| `tests/test-offline.js` | the page opened as a file with a hanging network: renders, a full session, saves, reopens |
| `tests/test-pwa.js` | served on localhost: manifest and icons, the service worker takes control, then with the server stopped and the browser offline the app still loads and saves |
| `tests/test-app.js` | every tab and page, the back button, arrow keys, break alert, restart, manual stage, a full session with points, the journal, a single atlas exercise, dark desktop, 320px, the weight flows and the scale readings that follow the weight (scenarios 7 and 8) |
| `tests/test-blocks.js` | a Tuesday on the phone: block cards, a timed block in the player, logging a climb and yesterday's run (pace, errors, Enter), hangboard load from the done screen (% of body weight, errors), a climb with a route list (add, remove, styles), the finger chart and new records, moving, adding, skipping, other weeks, Mój tydzień, editing and creating blocks, the journal entry outside the plan, Postęp; 320px and dark |
| `tests/test-run.js` | the run player (segments, "Dopisz dystans"), the 5 km test timed to "Meta", training paces, the charts' readout, a progression proposal accepted on Dziś, the cycle setting, the level-up celebration, ending and undoing rehab |
| `tests/test-calf.js` | calf rehab on the phone: the start question, shoulder then calf in one go, the morning question, a march with calf pain, the calf page, the running checks and the end; the Atlas category; 320px and dark |
| `tests/test-theme.js` | theme: the `<head>` script in Node (saved dark or light, nothing saved, junk, blocked storage; its hash in the CSP), then the header button on a light and a dark phone, a reload, Ustawienia → Wygląd, the phone's own switch, `theme-color`, the player still dark, the header at 320px; screenshots `th-*.png` |
| `tests/test-count.js` | counting reps in the player: a block set counted at medium tempo, switching to fast from the next rep, "Koniec serii", a set ending by itself, a paused set waiting for "Wznów", the counts saved in the entry (an interrupted set too), shown in Dziennik and kept when the entry is corrected, the tempo in the block editor; in the atlas a slow rehab exercise one side at a time, a walk not counted, the calf rhythm; 320px; screenshots `cnt-*.png` |
| `tests/test-fingers.js` | the finger blocks: 7/3 hangs in the player (hang, short rest, next hang, set rest), dumbbell curls one hand at a time with the weight in the dose and the weaker hand saved; the editor's hangs per set, rest in the set, each side on its own, weight (and a wrong weight), a hang's weight off and a run's segments kept on save, the start dose for a new exercise; 320px dark; screenshots `fing-*.png` |
| `tests/test-pull.js` | the pull-up path on the phone: the locked card while rehab is on, the Atlas category Jednorącz, a level-2 proposal accepted with +25 and its journal lines, the path card after rehab, the second question for level 4 ("Jeszcze nie", then "Tak"), a paused level on Dziś, archer pull-ups in the player one arm at a time; 390px light, 320px dark; screenshots `pull-*.png` |
| `tests/test-rehab-days.js` | rehab day changes on the phone: skip and restore on Dziś, moving the calf to another day (the next day becomes free), "Dodaj" with the rehab group, the shoulder row menu, the strength and calf warnings, after a reload; 320px and dark |
| `tests/test-android.js` | the Android app's page (`dist/android/www`) at its address `https://appassets.androidplatform.net/` with a fake `TreningowniaAndroid`: nothing loaded from outside, Archivo from the files, the CSP, no service worker, the version in Ustawienia, the voice reported later, "Zapisz kopię" and its answers, the Back button (pages, tabs, level-up window, player), the screen kept on, Polish speech and vibration in the player, the bars' colour, the phone switching to dark; the website page exposes none of it; screenshots `and-*.png` |
| `tests/shots-weight.js` | screenshots only, for looking at |

- Seed a state with `page.addInitScript` writing `localStorage[KEY]`. Control time with `page.clock.install({ time })` and `page.clock.runFor(ms)`.
- Sync tests set `window.__TEST_FIREBASE = { apiKey, projectId }` before the page loads, and answer the Google endpoints with `context.route`. The page clock doesn't move network replies, so they advance the clock in small steps with short real pauses (`settle()`).
- Use `reducedMotion: 'reduce'` for full sessions; animation frames make fast-forwarding slow.
- Screenshots go to `shots/` (not in git). After a UI change, open them and look for label collisions, overflow and dark-mode problems. Tab highlights caught half-faded are the CSS transition, not a bug.
- CI: .github/workflows/pages.yml runs `npm ci`, installs Chromium and runs `npm test` on every push; then a build job uploads `dist/web` and a separate deploy job publishes it (deploying in the same job as the upload sometimes failed with "No artifacts named github-pages"). The job log needs a GitHub sign-in, but the failed checks can be read without one as annotations: find the job id under `api.github.com/repos/<owner>/<repo>/actions/runs/<run id>/jobs`, then open `api.github.com/repos/<owner>/<repo>/check-runs/<job id>/annotations`.
- Not covered by automated tests: real phones (beeps, Polish voice, vibration, wake lock, installing), the Android app's Java side (`MainActivity.java`, checked on the phone; docs/android.md → Tests), iPhone Safari, and the real Firebase project. The APK itself is built on the laptop only (`npm run android`), not in CI.
