# Calf rehab module (łydka)

Built on 3 December 2026 at the owner's request: calf exercises done right after the shoulder rehab, marches instead of runs, and a way back to running. Which leg and how it feels is on the phone and in CLAUDE.local.md, never in tracked files.

Code: `src/calf.js` (logic, `window.CALF`), `src/calf-views.js` (screens, added to `window.VIEWS`), the `calf-*` actions and the player parts in trainer.js, the exercises at the end of `src/core.js` (`EX`, `ph: 'lydka'`).

## Where the numbers come from

The owner pasted the plan (Sports Injury Bulletin and a study on PubMed Central). From it: the order of the four raise levels, straight and bent knees at every level, seated raises with a backpack, 20–25 one-leg raises before any weight, then weight → jumps → hops → running, "sharp pain or a tighter calf the next morning: go back a level", and the running checks.

Ours, conservative, to tune with the owner: sets and repetitions, "3 good sessions" per level, the backpack weights, the walk-jog steps, and the pain limits in numbers. The "good / same / worse" limits match the shoulder's.

## Levels (`LEVELS`, `STEPS`)

| Level | Exercise | Dose | Next level after |
|---|---|---|---|
| 1 | both legs, floor | 3 × 15 | 3 good sessions |
| 2 | both legs, edge of a step | 3 × 15 | 3 good sessions |
| 3 | one leg, floor | 3 × 8–12 | 3 good sessions |
| 4 | one leg, edge of a step | 3 × 8, 10, 12, then 2 × 15, 18, 20 | 2 good sessions per step; 20 in one set opens level 5 |
| 5 | one leg with a backpack | 3 × 8–12 | 3 good sessions |
| 6 | small two-leg hops | 3 × 10 | 3 good sessions |
| 7 | one-leg hops | 3 × 8 | the running checks |

- Every session also has seated raises with a backpack on the knees (3 × 15). Levels 1–5 include bent-knee raises; levels 5–7 start with a light warm-up set. A session takes 15–18 min. One-leg sets start with the sore leg.
- `calf.step` is the index in `STEPS` (12 steps; level 4 has six).
- **Good session:** finished, calf pain 0–3, and no "tighter" answer the next morning. Pain 4–5 keeps the level and restarts the count. An unrated or interrupted session neither counts nor breaks the row.
- **Up and down are proposals** (card "Propozycje" on Dziś, `CALF.proposals`, merged into `BLOCKS.proposals`), never automatic. Up appears only after the next morning. Down appears at once after pain 6+ or a tighter calf in the morning. They also show in a recovery week. A declined "up" comes back after 7 days. On level 1 there is nothing below, so Dziś advises 2–3 days off.
- The level can be set by hand on the calf page.

## Days and the player

- Tuesday, Thursday and Saturday (`DAYS`). `PLAN.dayPlan()` appends the calf session after the day's shoulder session. The day after a calf session is always free, so a late session moves the rest day with it. "Zacznij teraz" on the calf page runs it on any day.
- Like the shoulder sessions, the calf session can be moved, skipped, removed or added on any day (docs/rehab.md → Changes per day; stored as `rdays[day].c`). The day after a session planned by hand is free too, as after a done one. The calf on two days in a row only warns ("Łydka dwa dni z rzędu (Cz i Pt). Plan daje łydce dzień przerwy.").
- The shoulder session's done screen has "Dalej: łydka", which continues in the same player (`nextCalf()`); the shoulder and the calf get their own pain rating. In rehab phase 1 that is the after-work session.
- Sessions are stored in `log[day].lydka`, next to the shoulder's. `hasLog()` ignores them, so they don't move shoulder phases, breaks or the shoulder's morning check.
- Morning question on Dziś the day after a calf session (or a walk-jog): "Jak zwykle" or "Bardziej napięta albo boli" (`calf.am`).
- Points: 6 per session, +2 for the pain rating, +2 for the morning answer. They count to the total only.

## What changes while it is on

`CALF.mode(st, day)`: `''` off, `'rehab'` until the running checks, `'run'` after them. It works per day, so past days keep what was planned then.

| | `rehab` | `run` |
|---|---|---|
| Runs in Mój tydzień | **Marsz** (40 min), long runs **Długi marsz** (55 min) | **Marszobieg** |
| HIIT (jumps) | hidden in the library, dropped from Mój tydzień, a warning if planned by hand | back |
| Calf stretch in the stretching blocks | left out (`BLOCKS.dayBlock`) | back |
| Run proposals, 5 km test | paused | paused |
| Weekly challenges | no km or long-run goals; "Łydka regularnie" instead (every calf day of the week: planned, skipped ones included, or done; a moved session keeps the target, a removed one lowers it); marches count in "Pełny tydzień" | same |

- A day changed by hand before the injury gets marches too; a day changed later stays as set. A run already logged on the start day stays in its place.
- Runs and marches ask about **calf** pain (`cp` in the entry), so it never counts as shoulder pain.
- Climbing, fingers and strength don't change.

## Back to running

1. At level 7 the checklist opens ("Sprawdzian przed bieganiem", `CHECKS`). The first five are required: walking, one-leg hops and one-leg raises without pain, no pain when pressing or stretching the calf. The sixth is the tougher sport target (30+ one-leg raises, the sore leg within 10%).
2. "Wracam do biegania" turns the runs into **Marszobieg**. Steps (`JOG`): 8 × 1 min jog / 2 min walk, 8 × 2 / 1, 5 × 5 / 1. Three without pain (0–2) → the next step is proposed; pain 4+ or a tighter morning → one step back, or marches again.
3. After the last step the app proposes normal runs, which ends the calf rehab. It can also be ended by hand, and started again later.

## State

```
calf: { side: null | 'r' | 'l', start, run, end: null | 'YYYY-MM-DD', step: 0..11, since: ms, t0: ms, checks: [bool × 6], am: { day: 'ok' | 'bad' }, at: ms }
```

`start` = first day, `run` = checks passed, `end` = finished; `since` = last change of step (older sessions don't count), `t0` = when it was started. Merge: the later `at` wins for the settings, mornings are combined. A wipe of the shoulder history keeps all of it. `at: 0` means never used: Dziś asks once which leg ("Nie potrzebuję" hides the question).

## Screens

- **Dziś:** the one-time start question, the morning question, the calf card under "Rehabilitacja barku i łydki" (Zacznij, Przenieś, Pomiń), a line under "Trening" saying why there are marches.
- **Tydzień:** a "Łydka" row on its days, with the same menu as the shoulder rows.
- **Więcej → Rehabilitacja łydki:** level and count, the seven levels, set by hand, the running checks, the calf pain chart, pain rules, end.
- **Atlas:** category "Łydka" (`#ruchy-lydka`), 12 exercises, drawn close up on the legs (docs/rehab.md → animation engine).

## Tests

`tests/test-calf-logic.js` (Node) and `tests/test-calf.js` (Playwright, screenshots `shots/l-*.png`); moving, adding and the warnings also in `tests/test-rehab-days.js` (`shots/rd-*.png`).
