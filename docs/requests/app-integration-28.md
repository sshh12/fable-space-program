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

## Answer for "The vehicle" (cold-start, builders 2 and 3, 2026-12-04; IN PART: the section stays open)

- CUT (d8b9b23d, builder 2): the hook's garbage - 132.7 kB allocated a frame in the feature's prepare headless,
  now 60.9 kB, and about 93 kB a frame less in the mesh batches; poses and rows bit-identical by unit test; the
  image gate on it 26 of 33 with every view of a craft at 0.
- CUT (96b7325e, builder 3): the feature generates no geometry at its start and none in a frame (a worker;
  a craft is drawn when every part of it is in), and the textures go up in bands (cfe5e30d: the longest frame's
  upload 1.93 ms where it was 4.72).
- NOT SHOWN, NOT FOUND: WHAT THE 9.4 ms FRAMES OF THE CLIMB ARE. The measurement
  (tests/browser/cold-start/vehiclePrepare.perf.spec.ts) has not recorded a climb in five flights (its waits:
  docs/handoff/cold-start.md section 0, the line of 2026-12-04 00:45). What it has: on the pad, two seconds,
  `vehicle.prepare` 0.41 ms at the median and 0.54 at the maximum on HEAD (0.50 and 1.01 on 77297b22), and
  collections of 8 to 9.5 ms on the page every fifth of a second at warp 100 - of the size of the frame the
  request names, none of them inside a frame of the vehicle's in that record.

## Answer for "The session and the simulation" (contact-docking, builder 6, 2026-12-03; IN PART: the request stays open)

Measured headless with `tools/sim/stepCost.ts` (the app's frame: `advance(1/60, onControlTick)` with the scripted
pilot, then `snapshot()`; docs/handoff/contact-docking.md section 13 has the tables). The browser's stage is 1.2
to 1.7 times the headless one, and its single frames are the same frames.

- THE STEP IS NOT A MILLISECOND: at warp 4 a 60 Hz frame makes EIGHT steps; a step is 47 us at the median in the
  vertical climb (59 at the mean), 20 in the pitch programme, 7 to 15 in space. HALF OF THE STAGE IS THE
  SNAPSHOT (`Presenter.build` 38 to 82 % of every phase), and this flight builds THREE a frame at warp 4: the
  frame's, and one for each `peek()` of the scripted pilot's two control ticks. A player's frame builds one: the
  vertical climb's stage is 0.72 ms at the median and 1.92 at the p99 with the pilot's ticks, 0.49 and 1.44
  without. THE LEAD'S DECISION (2026-12-03): no object is shared between two snapshots; the player's frame is
  the product's number; THE BROWSER MISSION'S THREE BUILDS ARE THE TEST DRIVER'S COST AND ARE TO BE SHOWN AS
  SUCH - REQUESTED OF THE APP: its frame timer counts the scripted pilot's control ticks (`pilot.onControlTick`:
  the `peek()` and the pilot's update) under the pilot, not under `sim` (the app's next builder).
- CUT (commits 53120397, eb9170f1; the flight's state and every number a snapshot shows are HEAD's over all
  382,603 snapshots, but for `terrain.complete` / `pending`): the bodies' states once a build, the radar
  altitude's probes, no collision warming under a climb, and THE IMPACT HINT NO LONGER FOLLOWS A MARKER THAT
  RUNS (197 terrain requests in the flight where 3,715 were, each half a millisecond inside a step: the step's
  p99 in the pitch programme 456 > 98 us, in the lunar ascent 556 > 57, in the entry 309 > 60). FOR THE APP TO
  FLY: a landing on a commit with eb9170f1 without the headless loop's wait for terrain (the disc under the
  craft is asked for as before; the prefetch around the impact marker starts when the marker slows below 300
  m/s). A cabin page that showed "Terrain FINAL" at altitude may show "COARSE": that is this.
- `ignition`, 11.9 ms: THE CLAMPS' SPLIT AND WHAT FOLLOWS IT IN ONE STEP, AND FIVE SIXTHS OF IT IS THE FIRST RUN
  OF THAT CODE (the same ascent again in one process: 12.0 ms, then 2.0, then 1.5). REQUESTED OF THE APP: A
  REHEARSAL before the first flight - a second `LocalSession` of the scenario on the same terrain authority,
  its first stage fired at once with the throttle open, flown in frames until `clampsReleased` and two seconds
  more, disposed (`tools/sim/stepCost.ts --rehearse` does exactly this: 330 ms to open it, 170 ms for its 299
  frames, its largest frame 20 ms; the flight after it is the same flight to the hash, its ignition frame 2.3
  ms, the vertical climb's p99 1.27 ms). Half a second of work in frames of its own. THE LEAD'S DECISION: the
  session offers the rehearsal as slices counted in work, and the app calls it during the transit to the pad
  or behind the title's key (the session's half is contact-docking's next builder's: NOT BUILT yet).
- `tei:coast` at warp 1000, 12.1 ms, and `lunarAscent`, 9.3 ms: THE GARBAGE COLLECTOR, not work of those frames
  (headless: 1,825 scavenges and 38 collections of the old generation in the flight, pauses up to 10.8 ms; the
  flight allocates 0.74 MB a frame, 73 % of it in the snapshot builds; the same frames of a second run cost
  0.6 to 1.8 ms). They stay until a build allocates a fraction of what it does; a double buffer is not safe as
  the readers stand (the render core keeps the previous snapshot, the vehicle feature the snapshots of vessels
  that are gone for many frames, the view manager and the HUD the last one).
- The frames after a staging (5 to 10 ms each at warp 4 for five to ten frames after the fairing's jettison): the
  pair pass's distance queries between the panels and the stack. An exact pre-test before GJK is in (commit
  e2896fe6: nine in ten of such pairs are parted by an axis without a distance). Headless after it
  (`tools/sim/stepCost.ts --until-phase seco`): the frames after the jettison that were 3.5 to 5.8 ms each are
  gone from the list of the largest but for the first (3.9 ms); the frame of the jettison itself 8.7 > 6.5 ms.
