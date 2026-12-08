Status: open
From: app-integration-1 (builder 5; the lead's item 3 of 2026-12-07: the whole mission through the menu, run m5)
Owner path: src/render/core (the core's own part of `render`: what the frame does beside the features' hooks)
Blocking: yes for the browser mission's line "the main thread's p99 within 6 ms" in 8 phases (with the terrain's share: request terrain-render-13); no for the flight

## Problem

The whole mission through the menu (all 17 milestones to splashdown; pages of 54fc4b81, the dev server, 2560 x
1440; log out/scratch/app-integration-1/logs/b4-m5-mission.log, record out/mission/browser-mission-menu.json) is
red on the main thread's p99 in 8 phases, each over the line by its `render` stage. After the terrain's `prepare`
(request terrain-render-13) THE CORE'S OWN PART OF `render` IS THE SECOND SHARE: its p99 (`featuresCpu.core`) and,
in the slowest frame of each phase, `render` less the sum of every feature's hooks:

| Phase (view, warp) | Main thread p99 (line 6 ms) | `render` p99 | core's own p99 | terrain p99 | The slowest frame: total; `render` less all hooks |
|---|---|---|---|---|---|
| vertical (chase, 4) | 12.4 | 10.6 | 3.2 | 5.5 | 13.6; 1.9 |
| touchdown (cockpit, 1) | 12.2 | 11.2 | 3.5 | 6.7 | 15.1; 6.4 |
| loi:tail (chase, 4) | 8.6 | 7.3 | 3.7 | 2.2 | 12.4; 4.7 |
| pitchProgramme (chase, 1 and 4) | 7.9 | 6.2 | 1.1 | 2.9 | 13.4; 6.5 |
| m1Separation (chase, 4) | 7.5 | 6.1 | 2.0 | 2.2 | 13.4; 3.3 |
| lunarLiftoff (chase, 1 and 4) | 7.3 | 6.2 | 1.2 | 3.9 | 13.0; 4.7 |
| terminal (chase, 1) | 6.4 | 5.0 | 0.5 | 3.6 | 9.3; 3.8 |
| tli:tail (chase, 1) | 6.2 | 4.8 | 1.4 | 2.2 | 7.9; 2.1 |

(`render` less the hooks is an upper bound of the core's own in that frame: a garbage collection that falls inside
`render` is counted there too - pitchProgramme's 6.5 ms against a p99 of 1.1 is likely one.) Elsewhere the core's
own p99 is larger still where the line is met only by the median (loi:coast at warp 1000:
5.0; entry at warp 100: 4.4; planeTrim:coast: 3.8). The app's own stages (views, input, controls, map, shell) are
0.0 to 0.1 ms at p99 in all of these; the session's `sim` 0.6 to 1.8, the scripted pilot 0.2 to 1.1 (a test
instrument: no pilot runs in a player's frame).

## Requested change

The core's own part of the frame within its share of the 6 ms (request app-integration-28's core section asked
the same at high warp on the tree of 2026-12-03). The record names no part of the core's own time: a profiled
flight of one of these phases (the owner's choice; `MISSION_UNTIL=<milestone>` flies to it) is the first step.

## How the app will verify

The mission through the menu flown again (class gpu, alone): the per-phase table, the core's column.
