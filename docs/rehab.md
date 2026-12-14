# Rehab module (left shoulder)

The original purpose of the app. The clinical source of truth is the owner's plan document (Polish, private Claude doc): https://claude.ai/artifact/1szy4nNPxGoVVRGnDQ9Mgd. Doses, session lengths, gates and pain rules in the app must match it. Claude Code can read and edit the document with the Claude Docs connector, but only changes it when the owner agrees. Without the connector, tell the owner exactly what to change there.

The calf has its own rehab, done right after the shoulder session (docs/calf.md). This page is about the shoulder, the player and the animation engine.

Keep three places consistent: the sessions in `src/plan.js`, the exercise cards in `src/core.js` (`EX[].dose`, `load` or `arms`, `cues`) and the plan document. Don't change clinical content (doses, progressions, gates, pain rules, exercise choice) unless the owner asks.

## Phases

Nominal lengths in **training days**: F1 7, F2 21, F3 21, F4 21, then F5 (maintenance, open-ended).

- **Training days, not calendar days.** `phaseDay(state, date)` = `dayOffset` + the number of days with a logged session between `phaseStart` and `date`. Phase 1 doses and the gate alert use it, so a break never pushes the owner onto harder doses.
- **Break.** `breakInfo()` raises "Ostatni trening… X dni temu" after 3 or more days without training, with three choices: continue, start over, or go back a phase.
- **End of rehab.** Only the owner decides: Rehabilitacja barku → "Koniec rehabilitacji" sets `rehabDone`, moves to phase 5 and unlocks pulling blocks (docs/blocks.md → After rehab). It can be undone. The rehab plan document stays the source of truth for when.
- **Climbing notes.** `dayPlan()` still returns the plan's easy-climbing notes, but Dziś no longer shows them: climbing is a block (docs/blocks.md) and its card carries the shoulder reminder. The swimming notes still show.
- **Gates.** The owner moves up a phase through the gate checklist (`GATES`, in the Postęp tab) or by hand on the Rehabilitacja barku page (Więcej). When the training day reaches the phase length, an alert appears; "Zostaję jeszcze tydzień" snoozes it for 7 days, and "Wróć" goes back a phase and restarts its day count. The gates are self-reported checkboxes.
- **Plan actions** mutate the state, then `commit()`:
  - `actAdvance` (through the gates; logs a `phase` event with `via: 'gate'`) and `actBack`.
  - `actRestart(state, date, wipe, now)`: phase 1 from `date`. With `wipe` it clears the shoulder history and its points and sets a new `epoch`, but keeps the weight entries and goal, the training blocks and their log, the climbing projects, the calf rehab and the rehab day changes (`rdays`).
  - `actSetStage(state, phase, day, today, rung)`: set by hand; earns no points.
- **Practice mode.** Before `start` the app shows day-1 sessions and logs nothing.

## Week pattern (`dayPlan(date, state)`)

| Phase | Sessions | Length |
|---|---|---|
| F1 | every day: `rano` "Rano" and `wieczor` "Po pracy" (adds a half-way push-up hold and the armpit stretch); Saturday shows an easy-climbing note | about 16 and 19 min at the start, 17 and 21 at the end |
| F2 | strength `sila` on Mon/Wed/Fri, light day `lekki` otherwise; Tuesday swim note, Saturday climb note | about 48 min, light day 10 min |
| F3 | same pattern as F2 | about 56 min |
| F4 | ladder session `drabinka` on Mon/Thu, `lekki` otherwise | about 36 min |
| F5 | maintenance on Mon/Thu, `lekki` otherwise | about 19 min |

tests/test-plan.js checks this table; update both together. After "Koniec rehabilitacji" the plan has only the maintenance sessions, no light days.

## Changes per day (owner, 12 December 2026)

The table above is the default week. Any day can be changed by hand, like the blocks (docs/blocks.md):

- **Tydzień:** each rehab session has its own row with a "⋯" menu: Zacznij (today only), Przenieś (another day of that week, or a week later), Pomiń or Przywróć, Usuń z dnia. "Dodaj" on every day offers the current phase's sessions the day doesn't have, and the calf while its rehab is on.
- **Dziś:** every card has Zacznij, Przenieś (opens Tydzień with the day list) and Pomiń; a skipped card stays with "Przywróć". "Zmień dni" next to the heading opens Tydzień.
- A change applies to that date only: `PLAN.rSkip`, `rRemove`, `rAdd`, `rMove`; `rehabAddable(st, day)` lists what a day can get. They ignore anything but a real date and a known session id.
- **Stored** per day in `rdays`: `{ 'YYYY-MM-DD': { b?: [ { s, skip? } ], ph?: 1..5, c?: 'on' | 'skip' | 'off', at } | { del, at } }`. The shoulder part `b` counts only while `ph` is the current phase, so after a phase change that day follows the plan again. The calf part `c` counts only if it was made after the calf rehab started (`at >= calf.t0`). Shoulder and calf are stored apart, so changing one never freezes the other. Merge: per day, the later `at` wins, in both branches of `merge()` (a history wipe elsewhere keeps them); "Zacznij od nowa" keeps them too.
- **Doses don't change:** a moved or added session gets the dose of that day and phase. A red morning still turns the shoulder part of the day into one light session ("Dziś lżej"); skipping or removing it skips the shoulder that day. A yellow morning trims added sessions too. A session done that day stays listed even if the plan changes.
- **Warnings only, nothing moves:** strength (`sila`, `drabinka`) or the calf on two days in a row shows a line on Tydzień and on that day's card ("Siła barku dwa dni z rzędu (Wt i Śr). Plan daje dzień przerwy między treningami siły."), `PLAN.rehabNotes(st, from, days, today)`. Only pairs whose second day is today or later count; past days come from the log.
- `dayPlan()` returns `sessions` (still to do) and `all` (in order; skipped ones carry `skip: true`).

## F1 dose by training day

Rest between holds 10 s, gap between exercises 15 s. The shoulder-blade setting exercise is 6 × 10 s. The supported active hang is 5 sets with 20 s rest.

| Days | Isometrics (5 directions) | Effort | Hang hold | On the arms | Push-up hold |
|---|---|---|---|---|---|
| 0–1 | 6 × 10 s | about 30% | 10 s | 15–20 kg | 3 × 20 s |
| 2–3 | 5 × 15 s | 40–50% | 15 s | about 23 kg | 3 × 20 s |
| 4–5 | 4 × 20 s | 50–60% | 20 s | about 27 kg | 3 × 25 s |
| 6+ | 3 × 30 s | 50–70% | 20 s | about 32 kg | 3 × 30 s |

**Scale readings.** In the supported hangs and pulls the feet stand on a bathroom scale, which shows the weight left on the legs. On the door-frame bar the scale stands on a chair under the bar (supported hangs, scapular pulls) or on a platform of about 65–70 cm (feet-assisted pull-ups: standing straight, the chin is over the bar, so the legs help all the way up; on a chair the last part would be a full pull-up). The plan sets the load on the arms (`arms`), and the app works out the reading: the logged weight minus that load (`PLAN.feet`, `PLAN.bodyKg`: the weight from the nearest day, up to 30 days away). Without a logged weight it says how much less than your weight the scale should show.

- The same in F2 (32 → 45 kg on the arms) and F3 (30 → 50 kg), in the player and on the Atlas cards.
- The gates of F1 and F2 show the reading of that phase's last dose. The F3 gate stays "under 10 kg", because F4 starts with a full hang.
- Dumbbell loads don't follow the weight: they are a starting point. The plan document gives its readings for one body weight; at that weight the app shows the same numbers.

## Morning check and pain

- **Morning check** (asked when yesterday has a logged session):
  - Green: no change.
  - Yellow: in F1, yesterday's dose at about 30% effort; in F2 and later, one set fewer on every reps exercise.
  - Red: only the light session ("Dziś lżej"), with no climbing or swim notes.
- **Pain after a session** (0–10):
  - 0–3: green.
  - 4–5: yellow, "same level, lighter".
  - 6+: red, "drop the exercise and step back; sharp pain, clicking or tingling means see a physio".

## F4 ladder

Rungs: active hang 5 × 15 s, full scapular pull-ups 3 × 6–8, negatives 3 × 3–5, band-assisted pull-ups 3 × 5, pull-ups 3 × 3–5. All on the door-frame bar (owner, 14 December 2026; before that on rings).

- Pain ≤ 2 adds 1 to `rungGreen`; at 2 the rung goes up (max 5) and the counter resets.
- Pain 3: no change. Pain 4–5: counter back to 0. Pain ≥ 6: counter 0 and down a rung (min 1).
- The update is computed from the rung state when the session started, so changing the pain answer doesn't apply it twice.
- A rung increase is logged as an event keyed to the session, so its +30 points come once. The rung can also be set by hand on the Rehabilitacja barku page.

## Points (`progress(state, today)`)

Computed from the log every time; nothing is stored.

- Sessions: rano and wieczór 10, lekki 6, siła 20, drabinka 25, łydka 6. A partial session earns half. +2 when pain is rated (any value, so honest answers are never penalised).
- +2 per morning check. Streak milestones at 3/7/14/21/30/45/60/90 days: +10/25/50/75/100/125/150/200. +15 for a comeback after 5+ days off.
- New phase through the gates: +50/+100/+150/+200, once per phase. New ladder rung: +30. Manual stage changes earn nothing.
- Grades (`GRADES`): 4a 0, 4b 30, 4c 70, 5a 120, 5b 180, 5c 250, 6a 330, 6a+ 450, 6b 600, 6b+ 780, 6c 990, 6c+ 1250, 7a 1700, then 7a+ to 8a. A consistent run reaches about 5c after F1, 6b+ after F2, 6c+ after F3, and 7a during F4.
- 29 badges (`BADGES`; 12 of them are for training blocks, docs/blocks.md), each with the date it was earned.
- Weight entries earn no points.

## Sessions and the player

- A session is `{ id, label, short, title, gap, blocks[], ladder? }`. Block kinds: `hold` `{ sets, hold, rest, rep?, repRest?, side? }`, `reps` `{ sets, reps: '12–15', rest, side?, kg? }`, `time` `{ dur }`. `singleSession(exId)` builds a one-exercise session for "Ćwicz z zegarem" in the atlas (not logged, no points). The rehab plans use no `rep` and no hold `side`; training blocks do (docs/blocks.md → Kinds).
- `steps(session)` produces `prep` (10 s, then `gap`) → `work` / `rest` … → `done`.
- A hold with `rep` (7/3 repeaters: 6 hangs of 7 s with 3 s between) makes, inside each set, a `work` step per hang (`h` of `hs`) and a short `rest` between them (`short: true`, `repRest`, default 3 s); a hold with `side` makes the hangs of the first side, a 10 s `rest` to switch (`sw: true`, `SWITCH`), then the other side (`sd` 0 or 1). The set rest comes after both. Labels: "Seria 1 z 3 · Zwis 2 z 6" ("Powtórzenie" for holds that aren't hangs), the side name ("Lewa", "Prawa"), "Zmiana strony" for the switch; "Dalej: zwis 2 z 6, 7 s". Voice: the side name on the first hang of each side, otherwise "Trzymaj" on the first hang of set 1 only (later hangs start with a tone), nothing on the short rests, "Zmiana. Prawa" on the switch.
- Duration estimates (`seconds`, `repSec`, `blockSec`): about 4 s per rep, clamped to 20–75 s per set; walks count as 40 s; exercises done one side at a time count double; holds count every hang, short rest and switch.
- Timing is based on `Date.now()`, with pause and resume. If a step overruns, the extra time carries into the next one (up to 15 s). Leaving the page pauses; coming back within 15 s carries on, after that it waits for "Wznów".
- Step labels: `prep` "Przygotuj się" (cues and the next exercise), `hold` "Trzymaj" (countdown), `time`/`reps` "Ćwicz" (reps are counted, see below; walks and hops show a target and a "Seria zrobiona" button), `rest` "Przerwa" (animation dimmed).
- Controls: Back (restarts the step after 3 s, otherwise the previous step), Main (pause; "Koniec serii" or "Zmień stronę" while counting, "Wznów" when paused; "Seria zrobiona" for walks and hops), Next, "+15 s" during prep and rest, "Pomiń to ćwiczenie". Keyboard: Space/Enter main, ← → back and next, Esc opens the exit sheet ("Wróć do treningu" / "Zakończ i oceń ból" / "Wyjdź bez zapisu").

### Counting reps and tempo (owner, 13 December 2026)

- **What is counted:** every `reps` set with a number of reps (`countable(b)`), in the rehab, the calf rehab, training blocks and the atlas. Not counted: distances ("30 m", "20 m na rękę") and hops (`NOCOUNT`). `repTop` takes the top of the range: "10–12" counts to 12.
- **How:** the count starts 2 s after the set starts. Each rep is one cycle of its tempo; a short low tone marks each change of phase (down, up) and the number is spoken at the end of the rep (a high tone in "Sygnały", a short vibration when silent). The big number is the count, the unit "z 12", the thin bar the current rep, the line under it the tempo ("Średnio · 4 s na powtórzenie"). The animation moves in step with the count, one loop per rep (`perLoop: 2` when a loop shows two reps, as the lunge does).
- **End of a set:** it ends by itself just after the last number (0.9 s, so the number is heard). "Koniec serii" ends it early and keeps the count; Next skips the rest and keeps what was counted; ending the workout from the exit sheet keeps the count of the set in progress. Pausing (the exit sheet, a longer leave) stops the count until "Wznów".
- **One side at a time** (`side: 'Lewa ręka, potem prawa'` → `sidesOf`: Lewa, then Prawa; any other side text → "Pierwsza strona", "Druga strona"): the first side is counted, then the last rep or "Zmień stronę" switches sides with 3 s to change; the set's result is the weaker side, and a set without both sides stays uncounted.
- **Tempo** (`rhythm(exId, t)`, seconds per phase): Wolno 3 + 3, Średnio 2 + 2, Szybko 1 + 1. Own rhythms where the plan gives one: negatives (and the bar negatives of the pull-up path) lower in 5, 4 or 3 s and go back up in 3 s ("opuszczanie 3–5 s"), one-arm negatives (pull-up path) in 6, 5 or 4 s; calf raises 1 s up, 1 s on the toes, 3 s down when slow (medium 1 + 0,5 + 2, fast 0,5 + 0,5 + 1); push-ups with a pause stop for 2 s halfway up (down 3, 2 or 1 s, then up in two halves).
- **Default tempo:** rehab exercises (shoulder and calf) start slow, because the plan says "powoli i pod kontrolą"; all other exercises start medium (`tempoDefault`). The tempo button next to the set line cycles Wolno → Średnio → Szybko; the change applies from the next rep and is saved for that exercise everywhere it appears (`state.tempo[exId] = { v, at }`, `tempoOf`, `setTempo`). The block editor sets it too (docs/blocks.md).
- Counting changes no dose: sets, ranges and rests stay as the plan says. Rehab sessions keep no per-rep record; training blocks save the counted reps in their journal entry (docs/blocks.md → State).
- The time left in the player follows the tempo: 2 s + the top of the range × seconds per rep, twice (plus 3 s) for one side at a time. Cards and the planner keep the plain estimate (`repSec`).
- Sound: WebAudio triangle tones started on the first tap; 3-2-1 ticks before prep, rest and long holds end; start, end and finish tones; Polish speech only when a `pl` voice exists. Modes: voice, beeps, silent (set in Więcej → Ustawienia, saved under `treningownia-dzwiek`). Vibration where supported.
- Screen: asks for a wake lock; when the browser refuses, it shows a tip to extend the phone's auto-lock.
- End screen: points earned (breakdown, level-up, new badges), pain 0–10 and an optional note. On calf days "Dalej: łydka" continues with the calf session in the same player; the pain question then asks about the calf (also after runs and marches while calf rehab is on). The session is logged as soon as it ends; pain and note are added after. Redoing a session already done that day earns nothing new.
- Accessibility: the player is `role=dialog` and the rest of the page is `inert` while it's open; an `aria-live` region announces each step; with `prefers-reduced-motion` the animations show still frames.

## Animation engine (`src/core.js`)

- **World frame** is the person's own body frame: x = the person's LEFT, y = up, z = forward. Units roughly cm. Body sizes in `L`, line widths in `W`.
- **Pose:** `STAND` plus overrides through `P({...})`:
  - `root` (pelvis position), `pitch`/`roll`/`yaw` in degrees (`T = rY(rX(rZ(v, roll), pitch), yaw)`), `head` direction, `scap.l/.r = [elevation, protraction]`.
  - Limbs `lA rA lL rL`: FK directions `{a: upper, b: lower}` or 2-bone IK `{ik: [x, y, z], pole: [x, y, z]}`. Feet are `lF`/`rF`.
  - `mix()` interpolates poses: slerp for directions, lerp for positions.
- **Exercise fields:** `id, ph (0–4, or 'lydka'), name, dose, load (or arms: kg on the arms, see Scale readings), cues[], view?, cam {az, el}, zoom?, props[], seq[], rep?, floor?, shadow?, path?`. `zoom` is a height in cm above the floor: the frame ends there, a close-up for small foot movements (the calf exercises). Each `seq` step is `{p: pose, m: move seconds, h: hold seconds, eff, glow, badge, mbadge, cut}`.
- **Props:** `box` (`layer: 'mid'` sorts it with the body), `scale`, `bar`, `band` (`k: 'towel'` draws a towel instead), `cable`, `pulley`, `hbar`, `towel`, `db`, `scap`, `arrow`, `glow`, `rings` (`{x, y: ring height, z, vis: visible strap length}`; straps run out of the frame upwards), `pack` (backpack, `on: 'knees' | 'back'`). Anchor points for `glow` and `arrow` include `lCalf` and `rCalf`.
- **Calf poses:** `CALF({one, knee, a, step, up, free, full})` puts the toes in place and works out the ankle, hips and knees from the heel angle `a`; `calfRep` and `calfHop` build the loops.
- **Equipment rule (owner, 14 December 2026):** every hang and pull-up is on the door-frame bar (`DOOR`, bar at `DBY` = 212 cm), the rehab included: the supported hangs and scapular pulls (`HS`, scale on a chair, `CHAIR_SC`), `kolka-z-nogami` (feet-assisted pull-up, scale on a 65–70 cm platform, `PLAT_SC`; the id is kept from the rings so saved tempos stay), the passive and active hangs (`D_BOX` from the box behind, `D_PAS`, `D_ACT`) and the whole F4 ladder (`pullSeq`, `negSeq`, the band from the bar to the knee). Only `australijskie` (ring row) stays on rings, because the bar is too high for rows; the ring push and core moves stay too. The bar helpers sit before the exercise list in core.js, so the rehab, the bar blocks and the pull-up path share them. Until 14 December 2026 the rehab was drawn on rings, as the plan document was written. `wallBar()` is no longer used.
- **Rendering:** orthographic camera, depth-sorted SVG strings. Body parts are tapered capsules (`capsule()`, radii in `RAD`) with a halo outline in the stage colour (`.halo`) so overlaps stay readable. Far-side limbs get class `far`; the left arm gets class `L` (accent red). Floor and shadow are radial gradients (`#fl-uid`, `#sh-uid`) applied through inline `style="fill:url(#…)"`. A dashed trail shows the left hand's path over the loop (`handPath`, cached; `path: false` turns it off). A gentle breathing motion runs all the time (3.8 s period). About 0.2 ms per frame.
- `render(ex, t, uid, {full: true})` returns `{svg, badge}` (the badge is an HTML overlay). `view(ex)` gives a 4:3 viewBox from sampled bounds; `stillTime(ex)` the representative frame.
- **Check visually** after any pose or camera change: `npm run sheet -- id1,id2`, open `shots/sheet0.svg` in a browser, and look for limbs hidden behind props, unreadable rotations and badges cut off.

## Known gaps

- Ladder rung 1 holds are fixed at 5 × 15 s, while the plan document says to build from 10 to 30 s.
- "Zrób jeszcze raz" overwrites that session's log entry.
- F2 and F3 sessions run 48–56 min. Trim them only if the owner asks.
