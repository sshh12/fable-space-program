Status: open
From: app-integration-1 (builder 3)
Owner path: src/render/terrain (the feature's `prepare` hook; `drawShadow`)
Blocking: yes for the brief's per-phase lines of the browser mission (the frame-interval line in the vertical climb at warp 4; the main thread's p99 over 6 ms in 76 phases of 78); no for the flight, which is whole

## Problem

THE TERRAIN FEATURE'S HOOKS ARE THE LARGEST MAIN-THREAD ITEM OF THE FLIGHT IN 72 PHASES OF 78 (larger at p99 than
every other feature's and than the simulation's stage), and alone over the whole 6 ms line in 19 of them. In the browser mission through the menu (run m2 of app-integration-1,
2026-12-03, pages of c85a3067, real Chrome 158 on the RTX 5090, 2560 x 1440, `/?menu=1&pilot=1&scale=1&governor=off`,
698 windows of 240 frames; out/mission/browser-mission-menu.json) the app's own stages (input, views, hud, audio,
shell) are under 1 ms at p99 in every phase; what is over the line is `render`, and of `render` the terrain's hooks.

## Evidence

Per phase: the main thread's frame (p50 / p99, the worst window), the terrain feature's hooks (p99 of a window,
the worst window of the phase), and the slowest frame of the phase with its `terrain.prepare`. Milliseconds.

| Phase | warp | Frame p50 / p99 | Terrain's hooks, p99 | Slowest frame: total, of it `terrain.prepare` |
|---|---|---|---|---|
| terminal (the last 2 km to the lunar surface) | 1 | 6.6 / 25.4 | 21.6 | 26.4, 22.5 |
| approach | 1 | 6.4 / 14.8 | 12.1 | 19.9, 15.9 |
| lunarAscent | 4 | 7.0 / 17.6 | 9.1 | 20.0, 7.0 |
| vertical (the climb off the pad) | 4 | 13.6 / 20.6 | 8.7 | 32.0, 6.4 (and `vehicle.prepare` 9.4: request app-integration-28) |
| braking | 4 | 5.4 / 15.4 | 8.4 | 20.1, 9.0 |
| tei:coast | 1000 | 4.5 / 15.0 | 8.3 | 24.5, 5.2 |
| prelaunch (on the pad) | 5 | 6.3 / 12.8 | 8.3 | 17.1, 1.1 |
| lunarLiftoff | 4 | 7.9 / 14.2 | 7.3 | 19.9, 6.5 |
| surface (parked on the Moon) | 100 | 7.2 / 11.3 | 7.2 | 12.2, 6.9 |
| touchdown, from the cockpit | 100 | 7.5 / 13.3 | 7.2 | 14.4, 5.9 |
| transEarth | 10000 | 4.7 / 14.4 | 7.2 | 20.8, 7.4 |
| loi:coast | 1000 | 3.7 / 15.3 | 7.1 | 16.8, 5.6 |
| splashdown | 4 | 7.4 / 12.4 | 6.8 | 15.6, 10.0 |
| coastFromMoon | 1000 | 4.3 / 12.3 | 6.7 | 13.1, 6.3 |
| touchdown | 1 | 6.8 / 10.6 | 6.5 | 11.4, 6.6 |
| pitchProgramme | 4 | 8.7 / 16.2 | 6.4 | 22.0, 5.9 |
| m2Ascent | 4 | 5.7 / 17.2 | 6.3 | 18.9, 5.7 |
| coastToMoon | 10000 | 4.9 / 13.5 | 6.3 | 14.6, 4.7 |
| entry | 100 | 5.2 / 13.3 | 6.1 | 16.7, 5.9 |
| pdiCoast | 100 | 4.6 / 11.1 | 5.2 | 12.9, 9.6 |
| deorbit:coast | 100 | 4.6 / 11.5 | 5.4 | 16.9, 7.8 |
| the other 55 phases over the line | | p99 6.0 to 14.4 | 1.1 to 5.9 | 6.2 to 24.2, `terrain.prepare` 1.2 to 5.7 |

The whole table (every phase, every feature's hooks, the slowest frame's four largest hooks):
`node out/scratch/app-integration-1/phases.mjs out/mission/browser-mission-menu.json all` (the script reads the
mission's own record; out/scratch/app-integration-1/phases-menu.md is its output for run m2).

Three kinds of phase stand out:

1. NEAR THE GROUND OF THE MOON (terminal 21.6, approach 12.1, lunarLiftoff 7.3, surface 7.2, touchdown 6.5 to
   7.2): the hook is at its worst where the selection goes deepest (data level 12 of 12 under the lander), and
   it stays at 7 ms with the craft PARKED (surface: a camera that does not move).
2. COASTS AT HIGH WARP FAR FROM ANY GROUND (tei:coast 8.3, transEarth 7.2, loi:coast 7.1, coastFromMoon 6.7,
   coastToMoon 6.3): the craft is tens of thousands of kilometres from the nearest surface and the hook still
   costs 5 to 8 ms in its worst windows.
3. THE CLIMB (vertical 8.7 at warp 4, pitchProgramme 6.4, m2Ascent 6.3): with the session's four steps a frame
   and `vehicle.prepare`, this is the one phase that misses the frame-interval line itself (12 of 316 frames at
   33 ms).

## Requested change

The hook's own breakdown is the owner's to make (the app's timer wraps the hook whole: src/app/featureTiming.ts).
What the flight's lines need of it: `terrain.prepare` at or under 2 ms at p99 in a phase whose camera does not
cross a tile boundary (parked, a coast), and no frame of it over 6 ms on the way down to a surface (the work of a
deeper selection spread over frames, as the uploads already are: `uploadTiles`, `uploadMs`).

The visual round of the terrain that is coming touches the same code: these are the phases and the figures to
measure it against. To fly one of them alone: `/?scenario=lunar-direct&pilot=1&scale=1&governor=off` with
`MISSION_UNTIL=<milestone>` of tests/browser/mission/lunar-direct.spec.ts (three minutes to MAX_Q), or any
scenario of the direct path that starts where the figure is wanted (tests/browser/app/app.perf.spec.ts opens
`/?scenario=<id>&scale=1&governor=off&mute=1`): on either page `window.__app.cpu()` gives the per-hook p99 and
`window.__app.cpuSlowest()` the slowest frames with their hooks.

## Resolution (in part; the request stays open for the lead's decision named below)

terrain-render, 2026-12-03, commits d1369e2c (the breakdown), 06b7bd9d (the cures), 4b830da3 (a selection kept
at rest); docs/handoff/terrain-render.md section 15.2 has the tables and what each cure is.

THE BREAKDOWN: `TerrainDebug.stats().cpu` (through `window.__app.terrainStats().cpu`) carries, per frame,
`prepare` and the parts that add up to it (`select`, `prefetch`, `stream` with `upload` of it, `records`,
`lists`, `rocksPrepare`, `coverPrepare`) and `uploads`. tests/browser/terrain/flight.perf.spec.ts reads it in the
app's own pages (the QA captures of the nominal flight; 2560 x 1440, scale 1, governor off; under the pilot by
phase and clock rate) and asserts the two lines softly:
`node tools/dev/heavy.mjs --class=gpu -- npx playwright test tests/browser/terrain/flight.perf.spec.ts --project=perf`.

WHAT IT WAS (BEFORE, the same spec): the way down's spikes were the ROCK FIELD (a chunk's query of 8 to 12.6 ms
in one frame below 250 m: terminal p99 12.89, 81 frames of 2048 over 6 ms); at rest the rock lists were made
again in every frame while two bodies are in the frame; a tile's record was built in the frame that first drew
it (1.8 to 2.8 ms after a batch of uploads); a craft left on a surface is an observer for the rest of the flight.
The mission's own figures (surface 7.2, the far coasts 6 to 8) were NOT reproduced by the QA pages: that run had
three vessels and every CPU slot busy; the same phases are 2 to 5 times cheaper in these runs, before and after.

AFTER (pages of a28ecd65, run a, 2026-12-03 21:13Z, other builders' CPU jobs running), `terrain.prepare`:
- NO FRAME OVER 6 ms ON THE WAY DOWN: 0 of the 16,953 frames of the powered descent (96 before); terminal
  1.90 / 3.65 / 5.49 ms (p50 / p99 / max; 1.37 / 12.89 / 13.42 before), approach max 4.30 (9.58), braking max
  4.41 and 5.91 (11.18 and 5.05). None either in the 13,000 frames of the lift-off, the ascent and the coasts
  after it (2 before). The line is met in this run with a thin margin in three frames (5.91, 5.74, 5.49).
- AT REST, p99 <= 2 ms: parked on the Moon 1.27 and 1.31 ms at 1x and 100x (2.60 and 2.53 before); the far
  coasts 0.11 to 0.74. NOT MET in five groups: parked under the pilot at 50x and 10x (2.24, 2.05; 2.00 at
  100x), and the low lunar orbit coasts at 50x, 10x and 1000x (2.83, 2.23, 2.58), where tiles are uploaded.

WHAT IS LEFT, AND WHOSE IT IS: after the lunar lift-off the descent stage stays an observer of the terrain
(src/camera/listener.ts: every vessel within 2 km of a surface) and the tile pools stay FULL with the ground
around it (1280 of 1280, level 18, seen from a 100 km orbit), so the camera's own tiles are evicted and streamed
again in every pass (400 tiles in 203 frames at 1000x). The terrain could cap an observer by what the camera can
resolve of its ground, but tests/browser/integration/pad-pools.spec.ts asserts the ground under a craft DRAWN at
its deepest level under the map camera: which observers hold tiles, and how deep when the camera is far, is the
lead's decision. Also not shown: the selection kept at rest does not take effect parked on the Moon (the
selection is 0.78 ms at p50 there, as walked; not investigated: the pools are full in that view).

## Second round (terrain-render's second builder, 2026-12-03/04; docs/handoff/terrain-render.md section 16)

THE LEAD'S DECISION (18926bbe: a craft left behind is no LOD observer for a camera further than 20 km from it)
FLOWN ALONE (run b, pages b698bbaa): of the five groups over the rest line four are met (parked under the pilot
at 50x and 10x 1.61 and 1.33 ms; the low lunar coast at 10x 1.97; tei:coast at 1000x 1.75, with 122 tiles
uploaded where 400 were) and the low lunar coast at 50x is not (2.12); at the end of the flight the live demand
on the tile pool is the always-resident levels alone.
PARKED: the kept selection was taken in NO frame of any flight - the craft's bias and the frustum's planes were
compared exactly and are never equal from one frame to the next in a flight. With a tolerance (08a26929) it is
kept in every parked frame and `terrain.prepare` is p99 0.64 and 0.66 ms parked without the pilot (run c, pages
1d7854b9; 1.27 and 1.31 in the first round's run, 1.48 and 2.50 in run b) and 0.42 to 0.79 under it.
THE WAY DOWN'S LINE IS NOT MET IN RUNS b AND c (4 and 5 frames over 6 ms in 16,956; 0 in the first round's
run): one frame at the clock's drop from 50x to 10x (5.74, 6.23, 6.28 ms in the three runs: cured in code by
fa09d4a1, not flown), and in run c four upload passes that uploaded no tile (this round's own fault, cured in
code by a35cb943, not flown). What run b found on the way down beside it: the camera selection wanted a tile
in every frame of approach, terminal and touchdown, 168 tiles were given up for want of a layer and the landed
craft stood on level 17 of 18; with 2379fdfd (what a view needs comes first in a full pool) level 18, none
given up. Upload passes of 3.9 to 4.6 ms for two or three tiles remain in every run and are not attributed.
The two coasts that stream tiles stand at 2.18 and 2.01 ms (the upload pass may take 2 ms by itself).
THE REQUEST STAYS OPEN for those two lines.
