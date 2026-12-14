# Training blocks

A block is a reusable training unit: a run, a march, a climbing session, a finger session, a strength session, a stretch. Blocks fill the week from a default pattern ("Mój tydzień"); any single day can then be changed (move, skip, add, remove). Every completed block goes into the log and earns points. The shoulder rehab stays as it was and runs alongside (docs/rehab.md).

Code: `src/blocks.js` (logic, `window.BLOCKS`), `src/blocks-views.js` (screens, added to `window.VIEWS`), the block actions in trainer.js (`blockAction`, `openLog`, `saveLog`, `openEditor`, `saveEditor`, `startBlock`).

## Tracks and points

| Track (`t`) | Name | Tape | Colour | Points |
|---|---|---|---|---|
| `bieg` | Bieg | B | `--p2` | 15 |
| `marsz` | Marsz | M | `--p0` | 10 |
| `wspin` | Wspinanie | W | `--p4` | 15 |
| `palce` | Palce | P | `--p3` | 12 |
| `sila` | Siła | S | `--accent` | 12 |
| `rozc` | Rozciąganie | R | `--p1` | 6 |

- +2 for rating effort (1–10) or pain (0–10; shoulder, or calf on runs and marches while calf rehab is on) on the entry. An interrupted timed block earns half.
- Weekly challenges and personal records (below).
- The day streak and its bonuses count every training day: rehab sessions and blocks.
- Badges: first run, first climb, first finger session, full week, 50 km, 100 km, 10 climbs, first project sent, first challenge, 10 challenges, first record, 10 records, first one-arm pull-up ("Jednorącz").
- +25 the first time on each new level of the pull-up path (below).
- Points are computed from the log in `PLAN.progress()` (which reads `BLOCKS.entries()`), never stored. The grade path on Postęp goes to 7c.

## Runs: segments, the run player and training paces

- A run block can hold timed segments (`items`, same shape as timed blocks) with extra fields: `lbl` (the state label and voice instead of "Ćwicz"/"Trzymaj", e.g. "Trucht", "Szybko", "Tempo"), `restLbl` (instead of "Przerwa", e.g. "Marsz"), `doneLbl` (button text for an open-ended leg, e.g. "Meta"), `measure` (this leg's time goes to the log), `est` (seconds, for the time estimate of an open-ended leg). Run blocks also have `zone` (`easy`, `steady`, `tempo`, `interval`, `test`) and `after: 'test'` (makes sense only after a 5 km test).
- "Zacznij z zegarem" runs the segments in the player with the jogging, fast-running or walking animation (`trucht`, `bieg-szybko`, `marsz` in `ATLAS.MOVES`). At the end the run is logged with its time (or the measured leg), and "Dopisz dystans" opens the log form to add km and effort.
- The 5 km test (`bieg-test5`): 10 min warm-up, then an open-ended test leg that ends on "Meta" (only this leg is timed), then a walk.
- **Training paces** (`BLOCKS.paces`): from the latest believable 5 km test (4,9+ km, 2:30–15:00 per km, last 120 days). Zones as multiples of the test pace: easy 1,22–1,32, steady 1,12–1,18, tempo 1,04–1,08, interval 0,97–1,01, strides 0,88–0,94. Shown on run cards (`paceText`), in the library and on Postęp ("Tempa treningowe"). Without a test, easy runs say "na rozmowę" and the after-test blocks carry a note.
- **Marches** (track `marsz`, kind `run`): "Marsz" 40 min and "Długi marsz" 55 min, logged with distance and time. Their own track keeps them out of km, pace, records, the running level and the predicted half marathon. "Marszobieg" (walk-jog) is a run. While calf rehab is on, they replace the runs in the plan (docs/calf.md).
- Built-in runs: easy run 40 min, long run 55 min, 5 km test; after the test: strides, tempo (10 + 20 + 10 min), intervals 6 × 3 min with 2 min jog, progression run. The default week has easy runs only until the test (owner, 24 November 2026).

## Training cycle and progression proposals

- `cycle = { start (Monday), build, recover }`, default 3 weeks build + 1 week recovery from the first Monday (`phaseOf`). Shown on Dziś and Tydzień ("Budowanie · tydzień 2 z 3"), changed on the Bloki page ("Cykl treningowy"; "bez cyklu" turns it off).
- A recovery week: the km challenge target drops to 60% of the 4-week average, the long-run challenge is swapped out, no increases are proposed, and a run from the tempo zones in Mój tydzień (tempo, intervals, progression: `HARD_ZONE`) shows as "Bieg spokojny" that week (`dayItems`; a day changed by hand stays as it is).
- While calf rehab is on there are no run proposals and no 5 km test, and the calf's own proposals come first, also in a recovery week (docs/calf.md).
- **Proposals** (`proposals`, card "Propozycje" on Dziś, "Przyjmij" / "Nie teraz"). Nothing changes on its own; a declined proposal comes back after 7 days (`props[id] = { s, d, at, text }`); accepted ones change the block (like the editor) or the day plan and show in Dziennik as "Zmiana planu".
  - Hangboard: last 2 sessions of the block (since its last change) rated effort ≤ 6 and pain ≤ 2 → first 2 kg less weight off per step (while hanging with weight off), then +2 s per hang up to 15 s, then 20 mm → 15 mm at 10 s (the load is cleared, to be measured again). **After "Koniec rehabilitacji"** (owner, 25 November 2026): on 15 mm at 15 s with a measured load ≥ 0 → **+2 kg added** (a backpack, weighed on the bathroom scale) and back to 10 s, then +2 s per hang to 15 s, then +2 kg again; it stops at +10 kg (`HANG_ADD_MAX`) until the owner decides more. A fingers card with added weight ahead says "Plecak z obciążeniem: zważ go na wadze łazienkowej przed treningiem."
  - The other finger blocks (owner, 13 December 2026; `fingerStep`, one step at a time, same "two easy sessions" rule; the proposal id holds the state it starts from, so the same numbers in a later cycle give a new proposal):
    - **7/3 repeaters** (a hold with `rep`): less weight off (2 kg a step) → +1 set up to 5 → 15 mm with 3 sets → after rehab +2 kg and back to 3 sets, up to +10 kg.
    - **Long hangs** (hold ≥ 20 s): +5 s per hang up to 30 s → less weight off and back to 20 s → 15 mm at 20 s. No added weight.
    - **Open hand** (`zwis-otwarty-20`): like the 20 mm hangs, on to `zwis-otwarty-15` (`NEXT_MM`).
    - **One arm** (`zwis-1r`, after rehab only): less weight off only; the next step is a talk with the owner.
  - **Dumbbells** (`weightStep`, any finger block with a reps item that has `kg`): the last 2 sessions rated effort ≤ 7, pain ≤ 2, and every set counted at the top of the range in both (a one-hand set counts the weaker hand) → +1 kg below 5 kg, +2,5 kg from 5 kg (a 1,25 kg plate each side). Nothing counted, no step: the player has to count. Id `hantle:<block>:<exercise>:<kg>`.
  - Strength blocks: last 2 sessions effort ≤ 6, pain ≤ 2 → +1 rep in every reps item, +5 s on holds (max 60 s). Not for HIIT and not for the pull-up path blocks, which move by levels (below).
  - Pull-up path: a level up or down (below).
  - Easy runs: last 2 runs effort ≤ 4 → +5 min (max 60). Long run: last run effort ≤ 5 → +5 min (max 120).
  - 5 km test: after 6 logged runs, no test in 8 weeks → replace the next easy run from next Monday with the test.
  - **Quality runs after the test** (owner, 25 November 2026), only while a believable test is in `paces()` (last 120 days), one quality run a week (`QUALITY`), each step a change to Mój tydzień (`week: { dw, from, to }`):
    1. no quality run in the pattern → an easy run becomes **Bieg z przebieżkami** (Wednesday first, `QUALITY_DAYS`; id `bieg:q1`);
    2. the last 3 strides runs since that was accepted rated effort ≤ 6 → strides become **Bieg w tempie progowym** (`bieg:q2`);
    3. the last 2 tempo runs rated effort ≤ 7 → the threshold part +5 min (20 → 25 → 30, then it stops; `tempo:bieg-tempo:<s>`).
    Intervals are not proposed; they wait for the race plan. Shoulder pain ≥ 4 or a red morning in the last 7 days pauses these too.
  - Paused when any block in the last 7 days had shoulder pain ≥ 4 or a morning check was red (`shoulderAlarm`).

## Charts (Postęp: "Bieganie w liczbach", "Wspinanie w liczbach")

- HTML/CSS columns (`colChart`) and horizontal bars (`hBars`) in blocks-views.js: one colour per chart (running `--p2`, climbing `--p4`), bars from zero, a readout row above the plot (tap a column; data-act `cc`, no re-render), axis labels every few columns, and a table under each chart.
- Running (`runWeeks`, 12 weeks): km per week, longest run per week, predicted half marathon per week (dots, faster is higher, dashed 1:20 line).
- Climbing (`climbStats`): sent routes per grade over 90 days with their styles under each bar (pyramid; a session without a route list counts its hardest grade once), sessions by place over 90 days, hardest grade per month over 6 months (dots, dashed 7c line).
- Fingers (`fingerWeeks`, "Palce w liczbach"): the strongest hang per week in % of body weight, one chart for 20 mm and one for 15 mm once there is a 15 mm session (dots, dashed 100% "pełna waga" line).
- Careful with class names: the plot type class is `cc-k-bar` / `cc-k-dot`, because `cc-bar` is the bar itself.

## Route list (climbing)

- The climbing log form has "Drogi": pick a grade and a style, "Dodaj drogę"; each route can be removed (×). Styles (`STYLES`): **OS** (first try, no beta), **Flash** (first try with beta), **RP** (sent after tries), **Próba** (not sent).
- With a list, the entry's `grade` (hardest sent route, `routeSum`) and `routes` (all routes, tries included) are filled in from it, and the manual fields hide. Without a list the old fields stay: hardest route and number of routes.
- Shown as "max 6a+ · 3 drogi · 1 OS, 1 RP, 1 próba" on Dziś, Tydzień and Dziennik. Points per session are unchanged (owner, 24 November 2026). Climbing level and real form keep using the hardest sent grade.
- Record "Najtrudniejszy OS albo flash" (`os`).
- **Projects** (Więcej → Projekty, `projects`): a route being worked on: name, grade, start date, optional place and note. Add, edit and delete (with a confirmation; a deletion marker syncs).
  - In the climbing log form a "Projekt" picker sits above the grade (only when there are projects); picking one sets and locks the grade, and each route added gets `p: <projectId>`. The list shows "RP · Rysa".
  - Computed from the log every time (`BLOCKS.projectList`): tries (routes with that `p`), sessions, last try, and the send: the first OS, Flash or RP on it (date, style, which try). Tries after the send don't count. Deleting the send's entry reopens the project.
  - A send earns **+20** (`PROJECT_PTS`) on its day, counts to the climbing level, gives the badge "Pierwszy projekt", and shows as a toast, a "Projekt: …" line in Dziennik and on the Postęp card "Projekty" (active ones, last sends). Deleting a sent project removes its points (owner, 25 November 2026: +20 and a badge, tries earn nothing extra).
  - The Dziś climbing card names up to two active projects with their tries; the session detail says "Rysa: 2 próby + RP".

## Hangboard loads

- A finger entry from a block with a 20 or 15 mm hang (`hangOf`) stores `mm` and `kg`: negative = weight off (feet on the bathroom scale while hanging: the reading is the weight off), 0 = full body weight, positive = added weight. **Added weight only after "Koniec rehabilitacji"**: the "Dociążenie" choice is hidden while rehab is on, and if rehab is switched back on, `hangKg` turns a saved added weight into full weight (0), so the player never logs added weight during rehab.
- % of body weight = (body weight + kg) / body weight, with the weight logged nearest that day (`bodyKg`, up to 30 days away). Computed when shown, never stored.
- The player logs the next load by itself (`hangKg`: the newer of the last session on that edge and the block's target `kg`, which a proposal sets); the done screen says it ("Zapisane: odciążenie 10 kg, 86% wagi") with "Zmień obciążenie" / "Dopisz obciążenie", which opens the log form on the load field (live readout "Wisisz na 60 kg z 70 kg: 86% wagi").
- The Dziś card shows the load for the next session. Records: "Najmocniejszy zwis 20 mm" and "… 15 mm" (`zwis20`, `zwis15`, in % of body weight); losing weight shows up as progress.
- Open-hand hangs, 7/3 repeaters and long hangs log on their edge like the 20 mm hangs. One-arm hangs (`ONE_ARM`) log their load too, but stay out of the records and the finger chart (`twoHands`): their % of body weight isn't comparable with two hands.

## After rehab (`rehabDone`)

- Rehabilitacja barku page → "Koniec rehabilitacji" (with a confirmation; can be undone). Sets `rehabDone` (date, synced by `rehabDoneAt`) and moves the rehab to phase 5 (maintenance).
- Effects: blocks with `afterRehab` appear (the built-in "Podciąganie": active hang 3 × 10 s, pull-ups 4 × 3–5, ring rows 3 × 8–10, doses from the rehab plan's last phase; "Drążek: podciąganie" on the door-frame bar: overhand 4 × 3–5, underhand 3 × 3–5, hanging leg raises 3 × 5; "Palce: jednorącz", one-arm hangs; the seven levels of the pull-up path and its proposals); the climbing card loses the shoulder reminder (`climbNote`); Dziś and Tydzień show only the maintenance sessions, not the light days.
- While rehab is on, `afterRehab` blocks are hidden everywhere (library, pickers, pattern editor).
- `fromPhase: n` unlocks a block from rehab phase n (or after rehab): "Drążek: brzuch" (hanging knee raises need an active hang, which the rehab plan brings in phase 4). Before that the library names it under Siła ("Od fazy 4 rehabilitacji: …"). The owner confirmed this gate on 30 November 2026.

## Pull-up bar, HIIT and rounds (owner, 30 November 2026)

- **Door-frame bar** (`dr-*` exercises, bar at 212 cm in the animations): "Drążek: zwis" any time (straight-arm hang 4 × 15 s, hollow 3 × 20 s), "Drążek: brzuch" from rehab phase 4 (hang 2 × 15 s, knee raises 3 × 6–8, hollow), "Drążek: podciąganie" after rehab.
- **HIIT** (track Siła, +12 pkt like any strength block, `hiit: true`): "HIIT: Tabata" (3 min jumping jacks, then squats, mountain climbers, lunges, burpees, each 8 × 20 s work / 10 s rest, 1 min between), "HIIT: obwód" (3 rounds of 5 × 40 s work / 20 s rest, 1 min between rounds), "Trening więzienny" (4 rounds: 5 burpees, 8 push-ups, 15 squats, 20 lunges, 30 s plank; 1 min between rounds). Burpees are the full version (owner).
- **HIIT limit:** at most `HIIT_MAX` = 2 a week, and not the day before a long run (a run block of 50+ min) or the 5 km test. `BLOCKS.hiitNotes(st, monday)` returns the warnings (skipped items don't count); Tydzień shows them under the week summary and Dziś on the HIIT card. Only a warning: nothing moves by itself.
- HIIT blocks get no progression proposals.
- **Rounds:** a timed block may have `rounds` (2–10) and `roundRest` (0–300 s): the player runs the whole list that many times (`PL.steps` repeats it, each step carries `ii` item, `r` round, `rounds`; `bi` stays unique per step so "Pomiń to ćwiczenie" skips one exercise in one round). The player shows "Runda 2 z 3" next to the state and "Przerwa" between rounds. The editor has "Rundy" and "Przerwa między rundami (s)"; saving keeps the HIIT mark and the item labels (`lbl` "Pracuj", `restLbl`).

## Pull-up path to the one-arm pull-up (owner, 13 December 2026)

Seven levels on the door-frame bar (the owner moved them from the rings on 13 December 2026, and the rehab's hangs and pull-ups on 14 December 2026; the ring row, push and core work stays on rings), each a built-in block in track Siła (`podciag-p1` … `podciag-p7`, `path: n`, all `afterRehab`, so hidden until "Koniec rehabilitacji"). Each starts with 2 min of arm circles; 60 s between exercises. `BLOCKS.PULL` lists the levels with their main exercise (`podciaganie`, the rehab's pull-up, for levels 1–3).

| Level | Exercises | Next level when the main exercise reaches |
|---|---|---|
| 1 Podstawa | scapular pulls 2 × 8, pull-ups 5 × 3–5, negatives 2 × 3 (the F4 rehab exercises, on the bar) | pull-ups 5 × 5 |
| 2 Objętość | pull-ups 5 × 5–8, chin-ups 2 × 5–8 (`dr-podchwyt`) | 5 × 8 |
| 3 Siła | pull-ups 4 × 8–12, top hold 3 × 5 s, elbows-at-90° hold 3 × 5 s | 4 × 12 |
| 4 Łucznik | archer pull-ups 4 × 3–5 per arm (hands wide, by the door frame) | 4 × 5 per arm |
| 5 Nierówne | one hand on the bar, the other on a towel hung over it, 4 × 3–5 per arm | 4 × 5 per arm |
| 6 Jednorącz z pomocą | one arm with a band, 4 × 2–3 per arm; one-arm negatives 3 × 1 per arm | 4 × 3 per arm |
| 7 Jednorącz | one-arm pull-ups 5 × 1–3 per arm | the goal |

- **Level up** (a proposal, `pullProps`): the last 2 sessions of the current level's block (since the level or the block last changed; interrupted ones left out) both hit the top of the range in every set of the main exercise, counted in the player (a one-arm set counts the weaker arm), rated effort ≤ 7 and shoulder pain ≤ 2. Only in a build week and while increases aren't paused (`shoulderAlarm`). Nothing counted, no step. Id `pull:up:<level>:<pull.at>`, title "Podciąganie: poziom 2, objętość".
- **Levels 4–7** (one arm, `PULL_CONFIRM`): "Przyjmij" asks again ("Na pewno? …" with "Tak, poziom 4" and "Jeszcze nie"; `ui.prConfirm`). Shoulder pain ≥ 3 (`PULL_STOP`) in the last session of the level pauses the path: no step up, and the Dziś card and the library say "droga wstrzymana" (`pullPause`). The level notes say to stop a session at 3/10.
- **Level down:** shoulder pain ≥ 4 (`PULL_DOWN`) in the last session of the level → a proposal one level down, always (in a recovery week and with the alarm on too). Id `pull:down:<level>:<date>`.
- **Accepting** (`setPull`): the level changes; in Mój tydzień the old level's block becomes the new one (if today's old-level block is already done, today stays as it was); the first time on a level stores its date. The default week has no path block (owner): add the level to Mój tydzień in the library.
- **Points:** +25 (`PULL_PTS`) on the day of the first time on each level 2–7, counted to the climbing level (`pullUps`, `progress().pullUps`); going down and up again earns nothing more. Dziennik shows "Podciąganie: nowy poziom 2 · Objętość +25" next to the plan change. The badge "Jednorącz" comes with the first counted one-arm pull-up (`firstOneArm`: a `podciag-1r` set with at least 1 on both arms).
- **Screens:** the library (under Siła) has the card "Droga do podciągania jednorącz": while rehab is on, the seven levels locked and a line that they come after rehab; after it, the current level, the goal for the next one, the rules and the levels with the current one marked. The Dziś card of a level block: "Poziom 4 z 7 · dalej po dwóch treningach 4 × 5 na rękę" (or "Twój poziom: 2" on another level's block) and the pause line.
- Every level block can be edited like any block; the proposals read the edited block's main exercise and its range.

## Levels: climbing and running (`progress().climb`, `progress().run`)

Two separate level paths, plus the total points.

- **Climbing** (`PLAN.climbLevel`): route grades from the starting grade (`climbBase`, default 6a) upwards; each step costs a bit more (`CLIMB_STEP`, 6a → 7c is 2340 points, about 23 full weeks). Points: climbing, finger and strength blocks, the challenges `drogi`, `palce2`, `sila2`, and the records for grade and routes.
- **Running** (`PLAN.runLevel`): named steps from Start to 1:20 (`RUN_LEVELS`, short names for tags; `RUN_STEP`, 6990 points, about 2 years). Points: runs, the challenges `km` and `dlugi`, and the running records. The names are game steps, not measured times.
- **Total:** everything, including rehab, stretching, the mixed challenges (`pelny`, `dni5`, `plan`, `rozc3`) and the day streak.
- **Real form**, next to each level on Postęp: climbing = hardest logged grade in the last 30 days (`BLOCKS.climbForm`); running = predicted half marathon from the best run of 3+ km with a time in the last 60 days, by Riegel's formula T2 = T1 · (D2/D1)^1.06, with the gap to 1:20 (`BLOCKS.runForm`).
- Starting levels are set in Ustawienia → Poziomy startowe (`climbBase`, `runBase`, synced by the later `levelsAt`). Changing them doesn't remove points.
- Shown in the header (climbing tag, running tag, total points from 560px up, streak), on Dziś (small card with both bars), on Postęp (two level cards, the climbing path and the running path), in toasts ("wspinanie: nowy poziom 6a+") and on the player's done screen (the level of the block's track).
- **Level-up celebration:** when either level goes up, a full-screen moment (`#lvup`: new tag, sound and vibration, "Dalej" or Escape closes it; reduced motion skips the animation). It waits until the player closes, and changing a starting level doesn't trigger it. Tests that aren't about it set `window.__NO_LEVELUP = true`.
- **Day streak protection:** one rest day per Monday–Sunday week doesn't break the streak (`progress().shields` lists those days); the streak stays alive the day after a rest day if that week still has its rest day.

## Weekly challenges (`BLOCKS.challenges(st, monday)`)

Four per Monday–Sunday week, shown on Dziś (compact), Tydzień (for the week on screen) and Postęp; completed ones earn points on the day they're reached (`progress().chDone`), and appear in Dziennik.

| Id | Challenge | Target | Points |
|---|---|---|---|
| `pelny` | Pełny tydzień (always) | 3 runs and 3 climbs (marches count as runs while calf rehab is on) | 25 |
| `km` | Kilometry tygodnia (always) | average of the 4 weeks before + 10%, at least 10 km | 20 |
| `dlugi` | Długi bieg | one run of the longest of the 4 weeks before + 1 km (8 to 21 km) | 15 |
| `palce2` | Palce dwa razy | 2 finger sessions | 15 |
| `sila2` | Siła dwa razy | 2 strength blocks | 15 |
| `rozc3` | Rozciąganie trzy razy | 3 stretching blocks | 10 |
| `dni5` | Pięć dni | 5 days with blocks | 15 |
| `drogi` | Drogi | routes of the 4 weeks before + 10%, at least 15 | 15 |
| `plan` | Plan bez pomijania | every planned block of the week done | 20 |
| `lydka` | Łydka regularnie (only while calf rehab is on, instead of `km`) | every calf session of the week | 15 |

- The two rotating ones come from `CH_POOL` by the week number counted from Monday 5 January 2026 (`i % 7` and `(i + 3) % 7`), so they change every week.
- Targets come only from the 4 weeks before the week, so they don't move while the week runs. The +10% keeps the running volume growing at a safe rate.

## Personal records (`BLOCKS.records(entries)`)

Longest run, best pace on runs of 5+ km and of 10+ km, most km in a week, hardest grade, most routes in one session, hardest OS or flash, strongest hang on 20 mm and on 15 mm (% of body weight, both hands). The climbing and finger records count towards the climbing level. The first value only sets the bar; each later improvement is an event worth +10 (`REC_PTS`) on its day (`progress().recordEvents`). A week-km record counts once per week. Postęp lists the current records; Dziennik shows each record on its day; the toast after saving and the player's done screen name new records and challenges.

## Kinds

| Kind | Logged as | Example |
|---|---|---|
| `timed` | runs in the player (voice, timer, rests); or "Zapisz bez zegara" | fingers, push-ups, rings, core, stretching |
| `run` | distance (km), time (`34:10`, `1:05:30` or minutes), pace computed | easy run, strides, long run, 5 km test, march, walk-jog |
| `climb` | where (Hala, Ściana, Skała, TRS), minutes, hardest grade, routes | Wspinanie |
| `simple` | minutes | anything else |

All kinds take effort and a note. All but runs and marches also take shoulder pain; runs and marches take calf pain instead, only while calf rehab is on.

A timed block's items have the rehab session shape (`hold`, `reps`, `time`; docs/rehab.md), so the player runs them unchanged. Exercises come from the rehab atlas (`ATLAS.EX`) or from `BLOCKS.CAT`. Three item fields came with the finger blocks (13 December 2026): a hold can repeat inside a set (`rep` 2–20 times, `repRest` 1–60 s between, like 7/3 repeaters); a hold or reps item with `side` runs each side on its own (reps: left, then right, counted; holds: left, then a 10 s switch, then right); a reps item can carry a dumbbell weight (`kg`, shown in the dose: "3 × 12–15 · 8 kg").

Reps items are counted in the player at the exercise's tempo (Wolno, Średnio, Szybko; docs/rehab.md → Counting reps and tempo). The counted reps per set go into the block's journal entry (`reps`), show in Dziennik as "Pompka 12, 11, –, 9" ("–" = a set not counted) and stay when the entry is corrected in Wpis. An exercise with no counted set is left out. The dumbbell steps and the pull-up path read these counts.

### Block exercises and their animations

`BLOCKS.CAT` holds the block exercises (name, track, three cues). Each has an animation in the engine, `ATLAS.MOVES` in core.js (dose and load for the atlas card, camera, props, key poses); `CAT[id]` is that same object with the name, cues and track added, so the player, the atlas cards and "Ćwicz z zegarem" all use it. An exercise without an entry in `MOVES` falls back to `plain` (the player draws a simple stage with the track's icon). tests/test-blocks-logic.js checks that every block exercise has an animation and renders with a finite frame.

- Moves: finger warm-up; hangboard hang (20 and 15 mm, feet on a chair, shoulders active; the open-hand hangs reuse it); one-arm hang (feet on the bathroom scale); finger curl and wrist extension with a dumbbell (seated, forearm on the thigh); push-up; ring support hold; ring push-up; ring plank; knee tucks with feet in rings; plank; side plank (right forearm, left hand on the hip); hollow hold; dead bug; calf, hamstring, quad, hip-flexor and glute stretches; child's pose; on the door-frame bar: hang, knee raise, leg raise, overhand and underhand pull-up; also on the bar (pull-up path): top hold, elbows-at-90° hold, archer pull-up, bar and towel, one arm with a band, one-arm negative (5 s down), one-arm pull-up; squat, jumping jacks, lunge, mountain climbers, burpee, high knees (skip A); jogging, fast running and walking.
- Helpers for these: `DOOR` (frame and bar), `DB` (hang pose), `SQ`, `JJ`, `LUNGE`, `PLANK_IK` (plank with IK legs, so it blends into a crouch), `CROUCH`, `JUMP`, `KNEE_UP`.
- New engine pieces: the `footrings` prop (rings around the ankles, straps up to an anchor), and the anchor points `lFt`, `rFt` (ankles) and `core` (mid-torso, for the glow).
- Helpers next to the moves: `HG` (hangboard pose), `HG1` (one-arm hang), `WR` and `WR_CHAIR` (seated wrist work), `RS` (ring support), `fplank` (forearm plank), `BACK` (lying on the back, head towards −z).
- Engine pieces for the wrist: an FK arm may give `w`, the hand's direction from the wrist (`wl` its length), so a wrist can bend while the forearm stays still; poses blend it. Anchor `lFa`: the middle of the left forearm (glow).
- For the pull-up path (all on the bar, `DOOR`, bar at `DBY` = 212 cm; the helpers sit with the rehab's bar helpers, docs/rehab.md → Equipment rule): `BG` (a pose under the bar, knees bent back like `DB`), `ON(x, y)` (a hand on the bar, or on the towel or band lower down, by IK), `FREE_ARM` (the free arm bent in front of the body), `B_HANG` (dead hang), `B_BOX` (the chair to step up from), `negSeq` (a negative: top, lower, cut back to the top). Heights: hang 105, elbows at 90° 123, chin over the bar 152, like `pullSeq`. The towel and the band are `band` props from the bar to the right hand (`k: 'towel'` draws a towel). The one-arm negative has its own counting rhythm (docs/rehab.md → Counting reps and tempo).
- The Atlas shows them in eight categories after the rehab phases: Palce (`#ruchy-palce`), Siła (`#ruchy-sila`), Drążek (`#ruchy-drazek`, including the path's chin-up), Jednorącz (`#ruchy-podciag`, the rest of the pull-up path; its pull-ups, scapular pulls and negatives are the rehab's, under Faza 4), HIIT (`#ruchy-hiit`), Core (`#ruchy-core`), Rozciąganie (`#ruchy-rozc`), Bieganie (`#ruchy-bieg`); the old `#bloki-ruchy` link opens Palce. The lists are in tools/build.js (`CORE`, `HIIT`, `BAR`, `PULL`).
- To tune a pose: `npm run sheet -- kolka-kolana,deska-bok` renders three frames (start, middle, hold) of any rehab or block exercise to shots/sheetN.svg.

## Starter library (`BUILTIN`, conservative, confirmed by the owner on 24 November 2026)

- Bieg spokojny 30–40 min (effort 3–4); Bieg z przebieżkami (30 min + 6 × 20 s); Długi spokojny bieg 50–60 min; Test 5 km.
- Wspinanie, with a fixed reminder on the card: no left-arm lock-offs or long reaches, no pulling, shoulder pain above 3/10 means off the route.
- Zwisy na palcach 20 mm: warm-up 3 min, then 6 × 10 s, 2 min rest, about 7/10, feet on a chair if needed. Both hands, straight arms, no pulling.
- Finger blocks with progression (owner, 13 December 2026), both hands and straight arms like the hangs above, no added weight during rehab:
  - Palce: powtórzenia 7/3: warm-up 3 min, then 3 sets of 6 hangs on 20 mm (7 s on, 3 s off), 3 min between sets, about 6/10 (13 min).
  - Palce: zwisy długie: warm-up 3 min, then 4 × 20 s on 20 mm, 1 min rest, about 5/10 (9 min).
  - Palce: otwarty chwyt: warm-up 3 min, then 6 × 10 s open hand on 20 mm, 2 min rest (15 min).
  - Palce: hantle: warm-up 2 min, finger curls 3 × 12–15 at about 8 kg and wrist extensions 2 × 15 at about 2 kg, one hand at a time (15 min). The owner has no dumbbells yet: the block's note proposes an adjustable 2 × 20 kg set (two handles, plates from 0,5 to 5 kg; `HANTLE_NOTE`), and the weights can be changed in the editor.
  - Palce: jednorącz (`afterRehab`): warm-up 3 min, then 5 × 7 s one arm on 20 mm, left then right, 2 min rest, feet on the bathroom scale to take weight off (14 min).
- Pompki: push-ups 4 × 10–12, push-up plus 2 × 12.
- Kółka: barki i core: ring support hold 3 × 15 s, ring push-ups 3 × 8, ring plank 3 × 30 s, knee tucks 3 × 10.
- Core: plank, side plank, hollow hold, dead bug.
- Rozciąganie po biegu (about 7 min) and Rozciąganie pełne (about 13 min, with the armpit stretch from the rehab).

No pull-ups, ring rows or hanging pulls in any block: those stay inside the rehab plan until the owner says rehab is done. tests/test-blocks-logic.js checks this. The later additions (pull-up bar, HIIT, marches, the pull-up path after rehab) are described above.

Default week (`DEFAULT_WEEK`, 0 = Sunday): Pn bieg spokojny + rozciąganie, Wt palce + wspinanie, Śr bieg spokojny + rozciąganie, Cz wspinanie, Pt długi bieg + rozciąganie, So pompki + kółka + rozciąganie pełne, Nd wspinanie.

## State

```
blocks: { <id>: block | { del: true, at } }     // own blocks ('u…') and changed built-ins (same id as the built-in)
projects: { <id>: { id, name, grade, start, place?, note?, at } | { del: true, at } }   // climbing projects ('p…'), merged per id by at
week:   null | { 0..6: [blockId, …] }, weekAt   // null = DEFAULT_WEEK
days:   { 'YYYY-MM-DD': { items: [ { k, b, skip? } ], at } }   // a changed day replaces the pattern for that date
blog:   { 'YYYY-MM-DD': { <k>: entry | { del: true, at } } }
block = { id, name, kind, t, min, km?, note, gap?, items?, rounds?: 2..10, roundRest?: 0..300, hiit?: true, at }
entry = { b, t, kind, name, done: true, at, dur?, km?, sec?, rpe?, pain? (shoulder), cp? (calf), grade?, routes?, rl?: [ { g: grade, s: 'os' | 'fl' | 'rp' | 'pr', p?: projectId } ], place?, kg?: -100..60, mm?: 20 | 15, reps?: [ { ex, n: [reps or null per set] } ], note?, partial? }
hold item in a block: … kg? (target load set by an accepted proposal), rep?: 2..20, repRest?: 1..60 (hangs per set and the rest between them)
reps item in a block: … kg?: 0.5..60 (dumbbell weight)
hold or reps item: side? (text such as 'Lewa ręka, potem prawa': each side on its own, PLAN.sidesOf reads the order)
tempo:  { <exId>: { v: 's' | 'm' | 'f', at } }   // counting tempo per exercise, shared by blocks and the rehab
pull:   { lv: 1..7, up: { '2'..'7': 'YYYY-MM-DD' }, at }   // pull-up path: current level, first day on each level (points)
```

- Item keys `k`: `p<i>-<blockId>` for items from the pattern, `a<time>` for added ones. A moved item keeps its key (with a suffix if the target day already has it). An entry logged outside the plan gets an added item, so it shows on its day.
- A deletion marker on a built-in id means "back to the start version"; on an own block it means deleted (it's also removed from the pattern).
- Merge (store.js `mergeBlocks`): per block, per day, per entry and per exercise tempo the later `at` wins, markers included; the pattern follows the later `weekAt`; the pull-up level follows the later `pull.at`, and the level dates come from both sides (the earlier date stays). These keys merge in both branches of `merge()`, so a rehab history wipe (new epoch) keeps them, and so does "Zacznij od nowa" with "Wyczyść też historię".
- The rehab plan's "easy climbing" notes are no longer shown on Dziś: climbing is a block now, and its card carries the shoulder reminder.

## Screens

- **Dziś:** "Trening" with today's blocks (start, log, move, skip; done ones show their details and "Popraw wpis"), then the day's rehab sessions ("Rehabilitacja barku", with "i łydki" on calf days; start, move, skip, docs/rehab.md → Changes per day). The 7-day strip shows the block tracks.
- **Tydzień:** the planner, Monday to Sunday with ‹ › for other weeks; the week's runs, climbs, km and the full-week bonus. Each day: the rehab sessions, one row each with their own "⋯" menu (docs/rehab.md → Changes per day), the blocks with a "⋯" menu (start or log, move to another day of that week or a week later, skip or restore, remove), and "Dodaj": the rehab sessions the day can get first (group "Rehabilitacja"), then the blocks by track. Warnings (HIIT, strength or calf two days in a row) sit under the week summary.
- **Wpis** (page, opened from Dziś, Tydzień or Dziennik; the tab it came from stays selected): the form for one block entry. "Dodaj trening spoza planu" in Dziennik opens it with a day and a block to choose.
- **Więcej → Bloki treningowe:** "Mój tydzień" (remove and add blocks per weekday, back to the start week) and the library by track (edit, copy, delete own, back to the start version, new block); under Siła the card "Droga do podciągania jednorącz".
- **Blok** (editor page): name, track, how it's logged, description; minutes and target km for untimed blocks; for timed blocks the gap between exercises, rounds and the rest between them, and the exercises (type, sets, seconds or reps, rest, notes, and the counting tempo for reps; reorder, remove, add from the catalogue). Every block can be edited, built-ins included ("Przywróć" brings a built-in back). The tempo is saved for the exercise, so it also applies in other blocks and in the rehab.
  - Holds also have "Razy w serii" (1 = a plain hold) and, from 2 times, "Przerwa w serii (s)" (shown without a re-render, so the keyboard stays). Holds and reps have "Każda strona osobno" (ticked keeps the block's own side text, otherwise "Lewa, potem prawa"). Reps have "Ciężar (kg)" (optional, 0,5–60, decimal comma; a wrong value says "Ciężar: od 0,5 do 60 kg albo puste pole." and nothing is saved).
  - Saving keeps what the editor doesn't show: a hang's weight off or added weight (set by the log and the proposals), the player's labels, and for runs the zone, "after the test" and the segments (`runItems`; with one timed segment its time follows "Czas (min)", with several the page says they stay as they are).
  - An exercise added from the catalogue gets the dose from the first starter block that has it (`itemFor`: sets, reps or seconds, rest, side, weight, hangs per set), otherwise 3 × 10 or 3 × 20 s like the one before.
- **Dziennik:** block entries with their details and points, the full-week bonus, accepted plan changes and new pull-up levels, a link back into each entry.
- **Postęp** ("Droga do 7c i 1:20"): the two level cards, training paces, this week's runs, climbs, km and the bonus, totals, challenges, records, the climbing and running paths, charts, badges, weight and the points table.
