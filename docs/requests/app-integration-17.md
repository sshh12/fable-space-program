Status: BUILT by session-switch round 3 (69138983), NOT YET SEEN IN A BROWSER: measured headless per part (the collision surface under the cold pad was 246 ms of 341, the analysis 17 to 29 ms at every spawn); with `SessionOptions.launchSliceVertices` (1,024) the surface is warmed before the commit point one slice of that many vertices per call of `advance` (a count of work, no clock and no timer in the session: the first form, 69138983, used turns of the event loop and was cured on the lead's word), the analysis is made once and kept, and not at all with `SessionOptions.vehicleFacts`; the craft is the same to the bit (tests/unit/session/spawnSlices.test.ts). Largest tasks after, Node, the first launch into the empty universe: 29 ms (the commit, with the session's first island), 23 ms (the first placement and the ground's request), 11 ms (the analysis). The app's spec says whether a task of 33 ms is left in Chrome
From: app-integration-1
Owner path: src/session/local.ts (`spawn`, lines 1558 to 1700: what runs before its first await and in its continuation), with what it calls (src/sim/vessel/analyze.ts `analyzeVehicle`, src/sim/island/start.ts `placeStart`, `settleLanded`, `warmStartSurface`)
Blocking: yes for "the page never stalls: no frame at or above 33 ms from the title to control enabled on the pad" (app-integration-1's acceptance); no for the deploy flow, which works

## Problem

A LAUNCH THROUGH THE MENU HOLDS THE MAIN THREAD FOR HALF A SECOND IN ONE TASK. `UniverseCommands.spawn` of a
`LocalSession` is called by the shell in the key's (or the click's) own task; everything it does before its
first await, and (when the ground under the pad is already in memory) its whole continuation to the seat, runs
in that task: the vehicle's analysis under the rules, the pad choice, `placeStart` twice (the surface the
authority has now, then the final one), `settleLanded`, the entry into the universe, the seat, the roll-back of
an unflown craft, `warmStartSurface`. Measured in the app (real Chrome, RTX 5090, dev server, 1280 x 720):

| Run (pages of) | The display's longest interval in the transit | Where | Main-thread tasks of 50 ms or more since the launch key | The frame function's slowest frame in the same transit |
|---|---|---|---|---|
| batch 2 (c5c57e5f) | 524.2 ms | not located | not recorded | not recorded |
| b3 (5cb6eb4e) | 471.9 ms (2 intervals of 33 ms or more) | not located | not recorded | 18.5 ms (terrain.prepare 8.0) |
| b4 (39214106) | 523.7 ms | frame 0 of 508, 0.00 s into the transit | ONE: 527 ms at 0.00 s | (as b3) |

So the stall is one task at the launch key, outside the app's frame function (which is why the app's own
frame timing never saw it), and every other frame of the 9.4 s transit is under 33 ms. On the direct path
(`?scenario=`) the same work is paid under the loading screen, where nobody sees it. The shell lab never met
it: its session is the fake, whose spawn does nothing.

Which part of the task is the half second was NOT separated by this builder (candidates, by what each does:
`analyzeVehicle` with the reach ladder over the 32 bodies, which the session runs again at every spawn although
the menu's host has the same analysis cached per vehicle and rules; the two `placeStart` assemblies; the
collision surface warmed by `warmStartSurface`, which the direct path counts in "ground under the vehicle for
the physics").

## Evidence

`tests/browser/app/menu.spec.ts`, first test ("by keyboard from the title to the pad ..."): it prints the
transit's intervals of 33 ms or more with their place, every `longtask` entry since the launch key, and the
slowest frames of the frame function with their stages and hooks. Logs:
out/scratch/app-integration-1/logs/b2-menu-direct-requests.log, b3-deploy.log, b4-deploy-resume.log. The
launch was to Ka Lae LC-2 from a universe whose LC-1 holds the mission scenario's craft (`&menuscenario=lunar-direct`).

## Requested change

The spawn's work in pieces that each fit a frame (or off the main thread): at least the analysis not repeated
per spawn (one per vehicle and rules document), and the commit's own work (the assembly, the settle, the warm
collision surface) either done ahead while the request waits for its ground, or spread over the frames of the
transit's first second, where its gate "the craft's models are in / the ground is in" already holds the
camera above the pad (the app's transit waits for `terrainPending() === null && !held` and for the models).
A headless measure of `universe.spawn` per part (ms of main thread, cold and warm) would say which piece it is.
The app's spec then asserts no interval of 33 ms or more from the launch key to the hand-over.
