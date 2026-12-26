# Roadmap and open questions

The owner wants this to be their complete training app on the phone. Keep this file current: move items when they're done, and add decisions to the log at the bottom with a date. Agree each stage with the owner before building it (summary first, then "let's go").

## The goal

One app that:

1. **Logs** every session: rehab, running, climbing, finger strength, strength, body weight.
2. **Shows progress**: levels, charts, records, test results.
3. **Suggests** what to do today.
4. **Progresses** the training as the owner gets stronger, based on what was logged, and asks before it changes anything.
5. Is built from **training blocks** the owner can edit and move around, and is fun: a game from the start.

Targets: a **1:20 half marathon** (3:47 min/km) by late 2028 and **7c** in climbing by May 2027. Running and climbing are separate tracks in one week: about 3 runs and 3 climbs a week, Sunday always a climb, 6–7 training days with easier periods. The shoulder rehab is still on and keeps its rules (CLAUDE.md): no pull-ups or pulling blocks; straight-arm hangboard hangs are allowed. The calf rehab is on too: marches instead of runs until its running checks pass (docs/calf.md).

## Where things stand (22 December 2026)

Live at https://seti181.github.io/Treningownia/ (public repository github.com/seti181/Treningownia). Every push to `main` runs the tests and publishes only if they pass. Since 22 December 2026 there is also an Android app (an APK built on the laptop and installed over USB) with the whole app inside it (docs/android.md).

**Now:** the owner uses the app from 25 November 2026; the first check (30 November) was all OK. The calf rehab went live on 3 December and goes well (12 December, level unchanged); while it is on, runs are marches, so the 5 km test and everything after it wait.

| Area | State | Docs |
|---|---|---|
| App shell: Treningownia, tabs Dziś / Tydzień / Dziennik / Postęp / Więcej in a bottom bar, installable and offline (PWA), backup file; the "Sportowy" look (Archivo, volt accent, dark player); light, dark or the phone's theme (header button, Ustawienia → Wygląd) | done | architecture.md |
| Shoulder rehab: 5 phases, timed player with voice, morning check, pain rules, gates, breaks and restarts, scale readings worked out from the logged weight, 33 animated exercises; sessions moved, skipped, removed or added per day (warnings for strength or the calf two days in a row); "Koniec rehabilitacji" switch (off until the owner flips it) | done | rehab.md |
| Calf rehab: seven levels right after the shoulder session (Tue, Thu, Sat), proposals up and down, marches instead of runs, running checks, walk-jogs back to running, 12 animated exercises | done | calf.md |
| Body weight: daily entry, 7-day average, chart, goal, pace per week, goal date, "losing too fast" note | done | weight.md |
| Training blocks: library, default week (easy runs only until the 5 km test), planner (move, skip, add, other weeks), log form, block editor | done | blocks.md |
| Animations for every exercise, including running and walking, in the player and the Atlas | done | blocks.md |
| Rep counting in the player: counts out loud to the top of the range at Wolno, Średnio or Szybko (saved per exercise, also in the block editor), one side then the other, counted reps per set in the journal | done | rehab.md, blocks.md |
| Finger blocks with progression: 7/3 repeaters, long hangs, open hand, dumbbells (weights proposed, none bought yet), one-arm hangs after rehab; their steps as proposals; the editor has hangs per set, each side on its own and a weight | done | blocks.md, rehab.md |
| Pull-up path to the one-arm pull-up: seven levels on the door-frame bar after rehab (locked card until then), level up as a proposal from the counted reps, a second question from level 4, pause at shoulder pain 3 and a level down at 4, +25 per new level, the "Jednorącz" badge | done | blocks.md |
| Atlas: search (no Polish letters needed, word stems) and 14 category chips (5 rehab phases, Łydka; Palce, Siła, Drążek, Jednorącz, HIIT, Core, Rozciąganie, Bieganie) | done | architecture.md, blocks.md |
| Pull-up bar blocks (hang now, knee raises from rehab phase 4, pull-ups after rehab), HIIT and prison workouts (Tabata, circuit, "Trening więzienny"; max 2 a week, not the day before a long run), rounds in the player and editor | done | blocks.md |
| Run player: timed segments with voice, 5 km test timed to "Meta", "Dopisz dystans"; training paces from the test | done | blocks.md |
| Training cycle (3 weeks build + 1 recovery) and progression proposals the owner accepts or declines | done | blocks.md |
| Points, badges, day streaks with one rest day a week, weekly challenges, personal records | done | blocks.md |
| Two levels (climbing from 6a, running to 1:20) with real-form lines and a level-up celebration | done | blocks.md |
| Charts: km per week, longest run, half-marathon trend; grade pyramid, places, hardest grade per month | done | blocks.md |
| Route list per climbing session (grade and style: OS, Flash, RP, Próba), pyramid by style, OS/flash record | done | blocks.md |
| Climbing projects: Więcej → Projekty, tries and sends from the route list, +20 per send, badge, Postęp card | done | blocks.md |
| Quality runs after the 5 km test: strides, then tempo (20 → 30 min), one a week, easy in recovery weeks; all as proposals | done | blocks.md |
| Hangboard added weight after rehab: +2 kg steps (backpack), back to 10 s, up to +10 kg; hidden while rehab is on | done | blocks.md |
| Hangboard loads: weight off or added, % of body weight, finger chart, hang records, proposals take 2 kg less off first | done | blocks.md |
| Cloud sync (Firebase over REST) | built and tested against a fake; skipped by the owner (2026-11-25), switched off | sync.md |
| Android app: the same page inside an APK (no website needed, works offline), a hand-written Android project with no libraries; voice (Android's Polish text-to-speech), "Zapisz kopię" through Android's save window, screen on and vibration in the player, the bars' colour and the Back button through a small bridge; built with `npm run android`, installed over USB with `npm run android:install`; Archivo inside the app | done | android.md |

## The approved plan of 24 November 2026

Items 1 to 4 are built and live (see the decision log). Item 5 was the "later and conditional" group:

- Done: the "Koniec rehabilitacji" switch (unlocks pulling, maintenance rehab, no shoulder note on climbing). It stays off until the owner says rehab is finished.
- Skipped: **cloud sync** (the owner's choice, 2026-11-25; data stays on the phone, backup file for safety). Done on 22 December 2026: the **Android app** (no Capacitor, no Android Studio; see the decision log). Waiting on the owner: **Strava/GPX import** (only once there's a watch).

## In progress

- **Android app** (22 December 2026): installed on the owner's phone over USB and the data moved with a backup. The first install found two problems, both fixed (docs/android.md → How it works): the phone closed the app while a file window was open, so the picked backup was lost; and the text was bigger than on the website, because the web view multiplied it by the phone's font size (1.33). Saving and loading a backup across such a restart were checked on the phone, the Polish voice works, and the owner confirmed the size. Still to check in real use: vibration, the screen staying on, Back, light and dark, the keyboard over a form.
- **Two security fixes for the Android app**: built and installed on the owner's phone on 23 December 2026 (version `2026.12.23-e4e4136`; the owner's choice after the security review of 22 December). On the phone, the app opens no page-inspection socket (`webview_devtools_remote`). The tests check both fixes in the source:
  1. Page inspection (`WebView.setWebContentsDebuggingEnabled`) is off in normal builds. `npm run android:install -- --inspect` makes a build with it on, for debugging; its version ends in `-inspect`. Before this, inspection was always on, so with USB debugging on, the trusted laptop could read and change the app's data through it. That is how the restart and text-size problems were found.
  2. Links leave the app only for `https` and `http`, and any error is caught. Another scheme such as `file://` would have crashed the app; none could be made, since data never becomes a link.

  The setup questions, answered by the owner on 23 December 2026:
  - USB debugging (and "Install via USB") goes off between updates.
  - Android's backup of the app's data stays on (`allowBackup`).
  - The old copy in Chrome (seti181.github.io) is already deleted. Not answered yet: were the extra backup files from the restart test deleted?
  - The signing key is backed up encrypted, at the owner's request: gpg, AES-256, a passphrase only the owner knows, run by the owner in the VS Code terminal. The copy is in Documents and checked to decrypt (docs/android.md → Setup). The owner uploads it to Google Drive (OneDrive is not signed in on the laptop).
- The 13 December 2026 request (rep counting with tempo, finger blocks, the pull-up path) is built in three releases; the pull-up path waits for the end of rehab, so its first real check comes then.

## Next (to agree with the owner)

1. **Keep using it** (first check on 30 November 2026: all OK; 12 December 2026: the calf rehab goes well, its level stays), then tune when something comes up: points per block, challenge targets, proposal steps, and the calf rehab doses (docs/calf.md says which numbers are ours). Real phones may show things tests can't (voice, vibration, wake lock, installing).
2. **The 5 km test** (planned for mid-December 2026, now after the calf rehab): the app proposes it after 6 logged runs, but not while the calf rehab is on. After it, strides and then tempo come as proposals (built 25 November 2026, docs/blocks.md); check the first steps with the owner once they appear.
3. **Race plan for the half marathon** (possibly Porto, September 2027): phases counted back from race day (base, build, peak, taper), weekly long-run and volume targets, race-pace sessions.
4. **Treinoteca, a beginner edition in European Portuguese** for a second person (asked on 23 December 2026; who it is for: CLAUDE.local.md). Release 1 (23 December 2026) and release 2 (24 December 2026, her exercises and plan) are built as a separate copy in `c:\Workspace\treinoteca`, a local repository with its own CLAUDE.md and roadmap; installed on her Samsung tablet on 26 December 2026. The plan and the answers are below.

## Idea: a beginner edition in European Portuguese (asked on 23 December 2026)

**What the owner asked for.** The same app, with the same layout and look, built for someone else. At its core it is a workout app that tracks progress, for a beginner whose main goal is weight loss:

- Sessions of at most 20 minutes at first, and not too hard. The training gets harder step by step.
- Everything at home. It can use the rings, the door-frame pull-up bar and a 2 kg dumbbell in each hand.
- Mostly glutes and core, mixed with whole-body fitness.
- Cardio: marches mixed with running, for someone who can't yet run 1 km without stopping.
- The whole app in **European Portuguese** (pt-PT, not Brazilian).
- Installed on that person's Android phone over USB, the same way as the owner's app (docs/android.md).

**Suggested approach (Claude's, to confirm):**

- **A separate copy** (the owner's choice on 23 December 2026, in place of the first idea, one codebase with a build option per edition): `c:\Workspace\treinoteca`, started from this repository at 3656259, local only (no GitHub). The owner's app stays exactly as it is, and the copy can change freely. Its own docs/roadmap.md now tracks the releases.
- **Kept:** the player with voice and rep counting, the animations, blocks, the editor and planner, the journal, weight tracking with its chart and goal, proposals, points, streaks, challenges, records, charts and the backup file.
- **Left out:** both rehabs, climbing and projects, fingers and the hangboard, the pull-up path and the 1:20 running level.
- **Android:** a second APK with its own `applicationId` and app name, so it is a separate app with its own data. The owner's app keeps its `applicationId` and `HOST`. The same signing key can sign both. Built and installed from the laptop with `npm run android:install`; the other phone needs USB debugging, plus "Install via USB" if it is a Xiaomi.
- **Portuguese:** every UI string, exercise name and tip, the spoken cues, the counting and the day and month names. Today the strings are written in Polish inside the builders, so a dictionary per edition is needed. This is the biggest part of the job. The voice uses Android's pt-PT text-to-speech, which must be installed on that phone.
- **Exercises:** squat, lunge, planks, dead bug, ring row, push-up variants, bar hang, marching, jogging and the stretches already exist. New ones, each with an animation:
  - glute bridge (then single-leg, then with the dumbbell);
  - clamshell, side-lying leg raise, donkey kick, fire hydrant, bird dog;
  - sumo squat, dumbbell Romanian deadlift, goblet squat, a squat and a reverse lunge holding the rings, and a hip thrust against the sofa;
  - with the band: banded bridge and clamshell, side steps, band row and pull-apart.
- **Data:** the person's body numbers stay in that app on their phone, never in git.

**Draft starting plan (Claude's, conservative, to confirm before building):**

- **Week:** 4 training days, as the owner set on 23 December 2026. Two are strength days, A (glutes and core) and B (whole body, still mostly glutes and core). Two are walk-runs. They alternate, with rest days between, for example strength on Monday and Thursday and walk-runs on Tuesday and Saturday; any day can be moved in the planner. Every session takes 20 minutes or less.
- **Strength:** 3 minutes of warm-up, then 5–6 exercises of 2 sets each: 8–12 reps, or holds of 15–20 s, with 45–60 s rest. Each set ends with 3–4 reps still in reserve.
- **Walk-run:**
  - Start: 3 minutes of brisk walking, then 5 × (1 min easy jog + 2 min walk), then 2 minutes of walking (about 20 minutes).
  - The jog part grows step by step: 1:30, 2, 3 and 5 minutes, up to about 8–10 minutes in one go, which is 1 km without stopping.
  - After that the goals are 2 km, 3 km and 5 km.
  - An easier step is ready if the start is too hard.
- **Progression:** proposals only, never silent, as in the owner's app. A step comes after two sessions rated easy:
  - reps go up to the top of the range;
  - then a third set;
  - then a harder version (knee plank → full plank, wall push-up → ring push-up → knee push-up, bridge → single-leg bridge);
  - and later longer sessions (20 → 25 → 30 min).
  - The 2 kg dumbbells will soon be too light for the legs, so the legs then progress through reps, slower tempo and one leg at a time.

**Measuring fitness, points and challenges (Claude's draft, to confirm):** the owner wants the points, but different challenges, and overall fitness she can measure.

- **Fitness test ("Teste de forma")** every 4 weeks, in place of one strength day, 20 minutes or less:
  - plank: the longest hold;
  - side plank, each side;
  - squats in 60 s;
  - glute bridges in 60 s;
  - push-ups at her current version, as many as she can with good form;
  - the longest jog without stopping, then the 1 km time once she can run it.

  Each result shows next to the last test, and the best ones become records.
- **Levels:**
  - "Forma", read from the test results;
  - "Corrida": 1 km without stopping, then 2, 3 and 5 km.
- **Challenges, 4 a week:**
  - all 4 training days (+25);
  - jog minutes: the 4-week average + 10%;
  - weight logged on 5 of 7 days;
  - one rotating (a plank total, or every set done).

  Nothing rewards losing weight faster, and the note "losing too fast" stays.
- **Badges:** for example, the first 1 km without stopping, the first full push-up, a 60 s plank, the first fitness test.
- **Measurements:** waist and hips with each test, with a tape measure. Glute work adds muscle while her weight drops, so the scale alone undersells the progress.
- **Weight goal:** she sets it in her app (the number is in CLAUDE.local.md, not in git).

**Answers (owner, 23 December 2026; nothing is open now):**

- Name: **Treinoteca**, the owner's pick from Claude's two proposals (*treino* + *-teca*, as in *biblioteca*; the other was *Treinaria*).
- Injuries and conditions: answered (CLAUDE.local.md).
- 4 training days a week.
- Same home as the owner's equipment (bar, rings), plus her own mat, resistance band and 2 kg dumbbells.
- Points: yes. Challenges: different ones. Fitness: something she can measure. The draft above answers these.
- Portuguese: Claude's pt-PT is enough, no proofreading.
- Food and diet: out of scope for now. Training, weight and measurements only.
- Phone: a Xiaomi like the owner's. The app is built and installed exactly like the owner's: an APK over USB, no web address.
- Days: the defaults stay (Monday, Tuesday, Thursday and Saturday).
- Waist and hip measurements: yes, with each fitness test (a tape measure). They are a new state field, and the results show next to her weight.

**Suggested releases:**

1. **The edition and the APK** (built 23 December 2026 in the copy): the second app (Treinoteca, `io.github.seti181.treinoteca`) and the Portuguese for every screen, with the left-out parts removed. This app was not changed.
2. **Exercises and plan** (built 24 December 2026 in the copy): the new exercises and animations, the library, the default week, the walk-run steps and the proposals. Installed on her Samsung tablet on 26 December 2026 (not her phone).
3. **Fitness test, levels, challenges and badges.**

## Open questions

- Running: is Porto (September 2027) the race? The pace table was agreed as standard multiples of the 5 km pace; check it after the first test.
- Cycle: is 3 + 1 right for the owner's weeks, and should recovery weeks also cut climbing?

## Decision log

- 2026-10-31: one self-contained HTML file, no frameworks; animations are a custom SVG figure engine.
- 2026-11-01: equipment is rings only (no bar, no machines); every hanging and pulling exercise is on rings.
- 2026-11-11: progression counts training days, not calendar days; points are computed from the log, never stored; restart can keep or wipe history (`epoch`).
- 2026-11-12: weight tracking added; it earns no points, deletions sync as markers, and a history wipe keeps it.
- 2026-11-23: moved to a VS Code and GitHub layout (`src/`, `tools/`, `tests/`, `docs/`); the GitHub Pages workflow was added; tests now fail loudly (exit code 1).
- 2026-11-23: the goal is a complete training app: 1:20 half marathon and 7c. Two levels of blocks (a session block and a multi-week phase) laid out in a week planner the owner can change. Running and climbing are separate tracks. Points for every track. Manual entry, no watch.
- 2026-11-23: correction to 2026-11-01: the owner has a door-frame pull-up bar and a hangboard (20 and 15 mm). The rehab exercises stay on rings unless the owner asks to change them.
- 2026-11-24: stage 0 built: Treningownia, five tabs plus pages under Więcej, new storage keys (`treningownia-*`), state v3, `store.js`, Firebase over REST with a version condition on every write, backup file, PWA, tests before deploy.
- 2026-11-24: the main app is the GitHub Pages version on the owner's Android phone, installable and offline. Public repository (free Pages). An Android app (Capacitor) goes on the roadmap. Fresh data; the claude.ai version is retired. Kept: the player, the animation engine and exercises, the rehab logic.
- 2026-11-24: CI: build and deploy in separate jobs (deploying in the upload job failed with "No artifacts named github-pages"); Actions on current versions.
- 2026-11-24: sync on hold; focus on building the app. The owner already climbs and runs, carefully; rehab is still on.
- 2026-11-24: stage 1a built: blocks with four kinds (timed, run, climb, simple); starter library and week confirmed by the owner (3 runs, 3 climbs, Sunday a climb; hangboard with straight arms allowed; push-ups, rings, core, stretching; no pull-ups). Moving is a button, not drag and drop. Points per block from the start (15/15/12/12/6, +2 for a rating).
- 2026-11-24: weekly challenges (4 a week: full week +25, km target = 4-week average + 10%, two rotating) and personal records (+10 per record beaten), at the owner's request.
- 2026-11-24: animations for all 18 block exercises (`ATLAS.MOVES`), in the player and a new Atlas section.
- 2026-11-24: separate levels for climbing (grades from 6a, the owner's current level) and running (named steps to 1:20), each with a real-form line (hardest grade in 30 days; predicted half marathon by Riegel). Rehab, stretching and streaks count only to the total.
- 2026-11-24: the owner approved all five next items, in order: run player and paces, phases and automatic progression, charts, quick wins, then the later/conditional items. Details are confirmed per item before building.
- 2026-11-24: race idea: maybe the Porto half marathon in September 2027; first 5 km test around mid-December; easy runs only until then (the default Wednesday run changed from strides to easy).
- 2026-11-24: item 1 built: run blocks with timed segments, the run player (jogging, fast running and walking animations), the 5 km test timed to "Meta", training paces from the test (standard multiples of 5 km pace), tempo, interval and progression blocks marked "after the test".
- 2026-11-24: item 2 built: training cycle (3 + 1 by default) and progression proposals (hangboard time then 15 mm, reps, run minutes, the 5 km test), never silent, paused by shoulder pain or a red morning.
- 2026-11-24: item 3 built: charts in HTML/CSS (one colour, readout row, table view) for running and climbing.
- 2026-11-24: item 4 built: level-up celebration, one rest day a week keeps the streak, weight pace and goal date, a note when losing more than 1% a week for two weeks.
- 2026-11-24: item 5, partly: the "Koniec rehabilitacji" switch and the locked pull-up block; sync, the Android app and Strava wait on the owner.
- 2026-11-24: Atlas search and categories, at the owner's request: a search box in the sticky bar (name, dose, tips, category; ignores case and Polish letters, matches word stems), the block exercises split into five categories, the animation buttons moved under the intro.
- 2026-11-24: items 4 and 5 of Next built, with the owner's go: a route list per climbing session (OS, Flash, RP, Próba; grade and count come from the list; points per session unchanged; projects later) and hangboard loads (weight off with feet on the bathroom scale, % of body weight from the nearest weight entry, no added weight while rehab is on, proposals take off 2 kg less first). Fixed: a session under 30 s opened its log form with "0" minutes, which the form then refused.
- 2026-11-25: security review and fixes: a strict CSP in the page (only the build's scripts run, data only to Firebase), `esc()` also escapes `'`, `sanitize()` drops a `__proto__` proposal id, CI deploy rights only in the deploy job and actions pinned to SHAs, made-up body weights in tests and docs. Firebase setup hardened before it starts: sign-ups and deletion off, rules pinned to the owner's UID with a size limit, the key restricted to the app's address (docs/sync.md).
- 2026-11-25: cloud sync skipped: losing the phone's data is acceptable to the owner. The sync code stays, switched off (empty `src/config.js`); docs/sync.md keeps the hardened setup in case that changes. The backup file in Ustawienia is the way to keep a copy.
- 2026-11-25: climbing projects built, with the owner's go: Więcej → Projekty (name, grade, start, place, note), tries picked in the route list, the first OS/Flash/RP sends it (+20 on that day, toward the climbing level, badge "Pierwszy projekt"); everything computed from the log.
- 2026-11-25: quality runs after the 5 km test, with the owner's go: proposals change Mój tydzień step by step (an easy run, Wednesday first, → strides; 3 light strides runs → tempo; 2 tempo runs at effort ≤ 7 → +5 min threshold up to 30). One quality run a week; in a recovery week it shows as an easy run. Intervals wait for the race plan.
- 2026-11-25: hangboard added weight after rehab, with the owner's go: a backpack weighed on the bathroom scale (weights and dumbbells later); on 15 mm at 15 s → +2 kg and 10 s, then time to 15 s, up to +10 kg. Nothing of it shows while rehab is on.
- 2026-11-25: second security review. Fixed: `Object.prototype` names (`constructor`, `toString`) passed `sanitize()` as ids, tracks and keys, so a crafted backup broke points and crashed Dziś and Tydzień; a quote in reps text broke the focus restore when accepting a proposal (invalid CSS selector); a backup import can delete (deletion markers, a newer history wipe), which the app and docs denied: the confirmation now counts what would be removed. No HTML injection found in the new screens.
- 2026-11-30: pull-up bar and HIIT, at the owner's request: door-frame bar blocks (straight-arm hang now; hanging knee raises from rehab phase 4; pull-ups after rehab), three HIIT blocks on the Siła track (Tabata, a 3-round circuit, and "Trening więzienny", the prison-style workout Claude picked: 4 rounds of burpees, push-ups, squats, lunges and a plank), full burpees, a warning for more than 2 HIIT a week or HIIT the day before a long run, no proposals for HIIT. New in the player and editor: rounds. 11 new animations. The owner confirmed the same day: knee raises stay locked until phase 4.
- 2026-11-30: first check after five days of use: all OK, nothing to tune yet.
- 2026-12-03: calf rehab built and live, with the owner's go: levels from the text the owner pasted, right after the shoulder session on Tuesday, Thursday and Saturday; runs become marches until the running checks pass, then walk-jogs; the 5 km test, run proposals, HIIT and calf stretches wait; climbing, fingers and strength unchanged. Marches are their own track (10 points, no running records). Which leg is picked in the app, so it stays out of the public code. Fixed on the way: "Wyczyść też historię" also deleted the climbing projects.
- 2026-12-03: scale readings in the shoulder rehab follow the logged weight, with the owner's go: the load on the arms stays as planned, the reading is the body weight minus that load; the gates of phases 1 and 2 follow, the phase 3 gate stays "under 10 kg". Dumbbell loads unchanged. The rehab plan document needs no edit: its readings are labelled with the weight they are for.
- 2026-12-12: new look, picked by the owner from three proposals on a design canvas: "Sportowy" (Archivo wide headings, volt accent, flat cards, segmented bars, a bottom tab bar, the player always dark; new app icon in the same colours). Same screens, words and class names.
- 2026-12-12: rehab sessions can be changed per day, at the owner's request ("they are fixed"): on Tydzień and Dziś each shoulder or calf session can be moved, skipped, removed or added, for that date only, like the blocks. The owner chose warnings over rules: strength or the calf two days in a row shows a line, nothing moves by itself. Doses, the red-morning rule and the pain rules stay.
- 2026-12-12: check on the calf rehab: it goes well; the level stays as it is, nothing to tune.
- 2026-12-13: dark mode as an option, at the owner's request, with the owner's go: a moon or sun button in the header switches light and dark at once; Ustawienia → Wygląd has "Jak w telefonie" (default), "Jasny" and "Ciemny". Kept on the phone like the sound mode, not in the backup. To fit the button on phones, the wordmark next to the logo shows only when there is room. The player stays dark.
- 2026-12-13: the owner asked for harder pull-up progressions (goal: a one-arm pull-up), more finger-strength blocks with progressive overload, every block editable, reps counted while exercising, and slow, medium and fast modes. Agreed plan in three releases (see In progress), with the owner's answers: the pull-up path shows locked during rehab; levels 4–7 need an extra confirmation and stop at shoulder pain ≥ 3; no dumbbells yet, so the app proposes weights to buy; tempos 3 + 3, 2 + 2 and 1 + 1 s are right; +25 points per pull-up level and a badge for the first one-arm pull-up; the default week stays. Release 1 built: rep counting and tempo. Rehab exercises start slow because the plan says "powoli i pod kontrolą"; negatives and calf raises keep the plan's own rhythm; no dose changes.
- 2026-12-13: release 2 built: the finger blocks (7/3, long hangs, open hand, dumbbells, one-arm hangs after rehab) with their own proposal steps; dumbbell steps read the counted reps. Proposed dumbbells to buy: an adjustable 2 × 20 kg set, starting at about 8 kg for finger curls and 2 kg for wrist extensions. The editor gained hangs per set, each side on its own and a weight; saving no longer drops a run's segments and zone or a hang's weight off (both were lost before). One-arm hangs stay out of the hang records and the finger chart. The hangboard animation was fixed: the hands now reach the edge.
- 2026-12-13: release 3 built: the pull-up path to the one-arm pull-up. Seven levels on the rings (scapular pulls, pull-ups and negatives; volume with chin-ups; 8–12 reps with top and 90° holds; archer; ring and towel; one arm with a band plus one-arm negatives; one arm), all after rehab, shown as a locked card in the library until then. A level up is only a proposal, read from the reps counted in the last two sessions; from level 4 it asks a second time; shoulder pain 3 pauses levels 4–7, pain 4 proposes a level down. +25 the first time on each level, the badge "Jednorącz" for the first counted one-arm pull-up. Accepting swaps the level block in Mój tydzień; the default week has no path block. 8 new animations; their Atlas category is called "Jednorącz" because rehab phase 4 already has the chip "Podciąganie".
- 2026-12-13: the owner asked for the pull-up path on the door-frame bar instead of the rings, with the ring core work staying. All seven levels are now on the bar: levels 1–3 use the bar's pull-up and chin-up and two new bar moves (scapular pulls `dr-lopatkowe`, negatives `dr-negatywy`, under Drążek in the Atlas); levels 3–7 keep their exercises, redrawn under the bar (the towel and the band hang from the bar). The ring chin-up is gone (the bar's `dr-podchwyt` replaces it). Doses, levels and gates unchanged. Still on rings: the rehab plan (its F4 ladder too; asked, the owner confirmed the rehab stays on rings), the "Podciąganie" block after rehab (it repeats the F4 ladder), the ring row, and the ring push and core block "Kółka: barki i core".
- 2026-12-14: the owner saw the rehab's pull-ups still on rings in the Atlas and changed the decision of the day before: every hang and pull-up goes on the door-frame bar, the rehab included. Moved: the supported hang and supported scapular pulls (scale on a chair under the bar), the passive hang, the feet-assisted pull-up (the owner chose a platform of about 65–70 cm for the scale, so the legs help up to chin over the bar; on a chair the last ~20 cm would be a full pull-up, which still hurts), and the F4 ladder (active hang, scapular pulls, negatives, band-assisted and full pull-ups). Doses, scale readings, gates and pain rules unchanged; exercise ids kept. Only the ring row stays on rings (the bar is too high for rows), with the ring push and core work. The pull-up path's levels 1–3 use the rehab's scapular pulls, pull-ups and negatives again (now on the bar), so the bar copies `dr-lopatkowe` and `dr-negatywy` from the day before are gone. The rehab plan document was updated to match, with the owner's go.
- 2026-12-22: the owner asked for the app "fully installed and run locally on the mobile itself" (nothing wrong with the web version: "just want to evolve the project"). Built as an Android app, with the owner's go: a hand-written Android project in `android/` (one activity, no Capacitor, no libraries) that serves the same page from inside the APK; what Android's web view can't do goes through a small bridge (voice with Android's Polish text-to-speech, the backup through Android's save window, screen on, vibration, bar colours, Back). The laptop got a portable Java 21 and the Android SDK command-line tools (no Android Studio, no admin rights), and a signing key outside the repository (`~/.treningownia`, to back up). Installed over USB (`npm run android:install`), because Google's 2027 developer verification doesn't cover installs from a computer. Data moves once with a backup; the app doesn't update itself; the website stays as it is.
- 2026-12-22: security review after the move to the phone. The app itself is as safe as the website or safer: its data is in the app's private storage (on the website it shares the seti181.github.io address with every Pages site of the account), it runs only code from the APK, makes no network requests while sync is off, and asks for two permissions. The risks are in the setup: USB debugging left on, the signing key with its password in plain text, plain-text backup files, phone backups. The owner chose to do the two code fixes in the next session (In progress) and got the setup advice.
- 2026-12-23: the owner asked for a beginner edition of the app for a second person: same layout and look, European Portuguese, home workouts of at most 20 minutes to start (glutes and core first, rings, bar, 2 kg dumbbells), and walk-runs up to 1 km without stopping. It is installed over USB on that person's Android phone. Put on the roadmap (Next 4, details in its own section); nothing is built until the owner gives a go. The owner answered every question the same day: the name is Treinoteca, 4 days a week (Monday, Tuesday, Thursday, Saturday), points with their own challenges, a fitness test every 4 weeks with waist and hip measurements, food out of scope, and Claude's pt-PT with no proofreading.
- 2026-12-23: the two Android security fixes, at the owner's request. Page inspection is off in normal builds; `npm run android:install -- --inspect` makes a debugging build with it on (`BuildConfig.INSPECT`, version name ending in `-inspect`). Links leave the app only for https and http, and errors are caught. tests/test-android.js checks both in the source. Waiting: the reinstall and a check on the phone.
- 2026-12-23: Treinoteca as a separate local copy (`c:\Workspace\treinoteca`, no GitHub repository), the owner's choice over one codebase with two editions. Release 1 built there the same day: the copy cut down and translated to pt-PT, its own APK (`io.github.seti181.treinoteca`, signed with the same key). This app is unchanged; Treinoteca's roadmap and decisions are kept in its own repository from now on.
- 2026-12-24: Treinoteca release 2 built and committed there (the owner's "go" on the doses, with step-back proposals and the band block). This app is unchanged.
