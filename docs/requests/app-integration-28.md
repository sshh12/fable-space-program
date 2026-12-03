Status: open
From: app-integration-1 (builder 3)
Owner path: src/render/vehicle (`vehicle.prepare`), src/session and src/sim (the step in the frames named below), src/render/core (the core's own part of `render` at high warp), src/render/sky (`sky.prepare` in single frames), src/render/vfx (`vfx.prepare` on the pad) - one section per owner; the lead routes
Blocking: yes for the frame-interval line of the browser mission in the vertical climb (12 of 316 frames at 33 ms) and at the ignition (1 of 181); no for the flight

## Problem

The browser mission through the menu (run m2 of app-integration-1, 2026-12-03, pages of c85a3067, 2560 x 1440,
Chrome 158 on the RTX 5090; out/mission/browser-mission-menu.json; the table of every phase:
`node out/scratch/app-integration-1/phases.mjs out/mission/browser-mission-menu.json all`) misses the frame-interval
line in 4 phases of 78 and the main thread's 6 ms line in 76. The terrain's share is request app-integration-27.
What is left, by owner, each with its own numbers (milliseconds; "p99" = the worst 240-frame window of the phase):

## The vehicle (src/render/vehicle): `vehicle.prepare` in the climb

| Phase | warp | Vehicle's hooks, p99 | In the slowest frame |
|---|---|---|---|
| vertical | 4 | 1.5 | `vehicle.prepare` 9.4 of a frame of 32.0 (with `terrain.prepare` 6.4, `sim` 4.3): THE FRAME THAT MISSES 33 ms |
| m2Ascent, pitchProgramme, m1Separation | 4 | 1.3 to 1.5 | 0.7 to 1.0 |
| every later phase | | 0.4 to 1.1 | 0.3 to 0.9 |

The hook is 1.5 ms at p99 and 9.4 ms in single frames of the first seconds off the pad (the stack whole, the
tower and the pad in view, the plume's light on them). Requested: what those single frames do (a rebuild of the
instance lists at the lift-off, the pad's structures entering or leaving the shadow set) spread or made ahead.

## The session and the simulation (src/session, src/sim): the step in three kinds of frame

| Phase | warp | `sim` stage, p99 | In the slowest frame |
|---|---|---|---|
| ignition | 1 | 1.8 | `sim` 11.9 of 24.2: the frame of the ignition (one display interval of 33.3 ms in 181) |
| tei:coast | 1000 | 1.5 | `sim` 12.1 of 24.5 |
| lunarAscent | 4 | 4.9 | `sim` 9.3 of 20.0 (one interval of 33.3 ms in 6,229) |
| vertical | 4 | 5.0 | `sim` 4.3 of 32.0: four steps a frame, every frame of the phase |
| pitchProgramme, braking, m2Ascent, parkingCoast | 4 to 100 | 3.3 to 4.1 | 1.9 to 4.9 |

Request app-integration-13 (open: the step in which a stage fires or the stack leaves the pad) has the ignition's
frame from v1; the figures above are the same frame on the session of today. New here: 12 ms in one frame of a
coast at warp 1000 (tei:coast) and 9 ms in one of the lunar ascent.

## The render core (src/render/core): its own part of `render` at warp

The feature id `core` (the core's own hooks and passes on the main thread): 0.6 to 1.0 ms at p99 in the phases at
warp 1 and in the burns, and 3.1 to 5.9 ms in these phases at warp 4 to 10,000: m2Ascent 5.9, transEarth 5.2, tei:coast 5.1, pitchProgramme 4.6,
loi:coast 4.4, braking 4.4, coastToMoon 4.1, tli:coast 4.1, entry 3.9, coastFromMoon 3.9, vertical 3.6. What the
core does more of when the simulation's clock runs faster is the owner's to say (the frame's own time step is the
display's in every phase).

## The sky (src/render/sky): `sky.prepare` in single frames

loi:tail 3.4 of a frame of 10.2; braking 2.4 of 20.1; p99 of the feature's hooks 1.0 to 1.4 in braking,
transEarth, loi:coast, pitchProgramme; under 1 elsewhere. (Request app-integration-20 is the 617 ms frame of the
Moon's arrival in the URL flight: it did not come in this flight.)

## The effects (src/render/vfx): `vfx.prepare` on the pad

prelaunch: `vfx.prepare` 3.8 of the phase's slowest frame (17.1); p99 of the feature's hooks 1.3 to 1.5 in
prelaunch, vertical, pitchProgramme, m1Separation; under 1 from the parking orbit on.

## Requested change

Each owner: the frames named above inside its own budget of ARCHITECTURE 17.1, or the budget's figure restated
with the reason. The app's own stages (input, views, hud, audio, shell: under 1 ms at p99 in every phase) and its
order of the frame (game.ts) are not in any of these frames.
