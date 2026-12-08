Status: open
From: app-integration-1 (builder 5; the lead's item 3 of 2026-12-07: the whole mission through the menu, run m5)
Owner path: src/render/terrain (the feature's `prepare` hook; `drawShadow`)
Blocking: yes for the browser mission's line "the main thread's p99 within 6 ms" in 8 phases (with the core's share: request core-13); no for the flight, which is whole

## Problem

The whole mission through the menu flew to splashdown (all 17 milestones; pages of 54fc4b81, the dev server,
2560 x 1440, warp as the pilot flies it; log out/scratch/app-integration-1/logs/b4-m5-mission.log, record
out/mission/browser-mission-menu.json) and is red on the main thread's p99 in 8 phases. In each of them the stage
over the line is `render`, and THE TERRAIN'S `prepare` IS ITS LARGEST PART (the app's own stages - views, input,
controls, map, shell - are 0.0 to 0.1 ms at p99 in every one of them).

| Phase (view, warp) | Main thread p99 (line 6 ms) | `render` p99 | terrain p99 | core's own p99 | others p99 | The slowest frame: total; `terrain.*` hooks; the rest of `render` |
|---|---|---|---|---|---|---|
| vertical (chase, 4) | 12.4 | 10.6 | 5.5 | 3.2 | vehicle 0.8, vfx 0.7, cockpit 0.6, sky 0.6; sim 1.8, pilot 1.1 | 13.6; terrain.prepare 5.8 + drawShadow 0.5; 1.9 |
| touchdown (cockpit, 1) | 12.2 | 11.2 | 6.7 | 3.5 | cockpit 1.9 | 15.1; 5.4 (prepare 4.9); 6.4 |
| loi:tail (chase, 4) | 8.6 | 7.3 | 2.2 | 3.7 | | 12.4; 3.4; 4.7 |
| pitchProgramme (chase, 1 and 4) | 7.9 | 6.2 | 2.9 | 1.1 | sim 1.0 | 13.4; 2.6; 6.5 |
| m1Separation (chase, 4) | 7.5 | 6.1 | 2.2 | 2.0 | sim 1.8, audio 1.0 | 13.4; 4.8; 3.3 |
| lunarLiftoff (chase, 1 and 4) | 7.3 | 6.2 | 3.9 | 1.2 | sky 0.3 (0.9 to 1.5 in single frames) | 13.0; 5.2; 4.7 |
| terminal (chase, 1) | 6.4 | 5.0 | 3.6 | 0.5 | | 9.3; 3.2; 3.8 |
| tli:tail (chase, 1) | 6.2 | 4.8 | 2.2 | 1.4 | | 7.9; 3.2; 2.1 |

(p99 of a phase = the median over its windows of each window's p99, as the spec judges it; the per-feature
columns are each feature's own p99 over its hooks, `featuresCpu`. In the terminal, touchdown and lunar lift-off
phases the terrain alone is 3.6 to 6.7 ms of the 6.) The single frames: `terrain.prepare` 4.9 to 7.3 ms at the
lunar surface (touchdown, the terminal descent, the lift-off, the craft at -1.9 km), 5.7 to 5.8 ms 0.2 km over the
home pad at warp 4, 4.8 ms at the first stage's separation (76 km).

## Requested change

The terrain's `prepare` within a share of the 6 ms that leaves the core and the other features their room (the
brief's per-phase line; request app-integration-27 of builder 3 asked the same on 76 phases of 78 - this is the
same hook on the tree of 2026-12-04, where 8 phases remain over the line). What `prepare` does in its slow frames
(the selection, the uploads, the intake) is the owner's to read: the record's `windows[].slowest[].hooks` has
every hook of the five slowest frames of each window, with the craft's altitude and warp in `note`.

## How the app will verify

The mission through the menu, flown again (class gpu, alone): the per-phase table of the log, the terrain's
column; a short flight of the phase first where the owner names one (`MISSION_UNTIL=<milestone>`).
