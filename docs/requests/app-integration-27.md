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
