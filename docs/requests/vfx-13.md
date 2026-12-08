Status: open
From: the trailer capture effort (docs/qa/v2/trailer-platform-feedback.md; routed by the lead, 2026-12-07: docs/qa/v2/trailer-platform-feedback.routing.md)
Owner path: src/render/vfx (plume glow, smoke.ts)
Blocking: no now; yes for concurrent launches

## Problem
B11 far rocket plumes flash a glow ball on alternate frames while low (seen from 6 to 14 km); B31 one pad-smoke volume for the whole world, ground effects for the active vessel only, the flame of a pad without hardware pointing into the ground; B27 one dropped capture frame about 70 ms after LIFTOFF in every take.

## Evidence
Each bug's section of docs/qa/v2/trailer-platform-feedback.md names the repro URL, the take and the file and line (line numbers of commit 54fc4b81); takes are under C:\devable-trailer\out	railer\shots.

## Requested change
Each bug cured where its cause is, or its cause found where the feedback says "not located"; a case that is red before the cure; the pictures looked at. A cure that is meant to move pixels is told to the lead before the image gate is flown (the lead re-records).

## 2026-12-08, picture-stability (the render core's round; docs/handoff/picture-stability.md)
- B11, NOT REPRODUCED BY DAY: the measure's e-plume-far (lunar-direct with the test pilot, a ground camera 5 km north
  and 5 km east of LC-1, 20 m up, fov 16, 1,200 frames from the ignition) finds no glow ball: the largest single-frame
  event is 204 px at T 32, the ground moving under the tracking camera (heat map out/screens/picture-stability/head/
  e-plume-far-heat.png). The trailer's takes were telephoto and at dusk; a night lift-off is not measured this
  round (it needs the pilot started after a warp to the night on the pad).
- The likely mechanism, if it is the same as the Moon's and the glints' (B10, B12): a far plume's core is a few pixels
  over the display range, and the bloom spread the jitter-dependent part of its energy for one frame. The core's
  e5f3d3bc (the bloom's history, reprojected) damps exactly that; nothing is changed in src/render/vfx.
- At fov 8 and 2560 x 1440 the page fails at its start: "terrain: no free texture layer for an always-resident tile of
  earth (pools too small)" (src/render/terrain/streamer.ts:571) - the terrain's, told here because a far telephoto of
  a lift-off is where it shows.

## 2026-12-08, fleet-pads (the launch hardware of every pad; docs/handoff/fleet-pads.md)
- B31, THE FLAME OF A PAD WITHOUT HARDWARE: every pad now stands its vehicle on a launch mount over a flame trench
  (structures `pad.launchMount` and `pad.flameTrench` in each pad's entry of data/defs/sites/<site>.json; the deck at the
  pad's `mountHeight` with the exhaust opening, the deflector under it, the trench running north-south, heading 0
  or 180). The flame now goes down the opening into the trench on every pad; smoke.ts:944 already finds the trench
  of the pad that burns. What it does not yet read from that pad, and is asked here:
  1. The trench's size: `trenchLength` of plumes.json is LC-1's. Each pad's `pad.flameTrench` states its own:
     `halfLength` (heavy 78, medium 56, light 26 m), `halfWidth` (6, 4.5, 1.6 m), `deflectorHeight` (5.4, 3.8,
     1.6 m). Read them from the structure found at smoke.ts:944 instead of the tunable.
  2. The jet: `jetRadius` is one value for a 9 m stack. A light pad's vehicle is 2.2 m across (five small engines);
     a medium one 6.6 m. The pad's `pad.launchMount` states the circle its clamps stand on (`clampCircle`: 5.6,
     4.31, 1.34 m) - a measure of the stack it carries - or the firing vessel's engines give it directly.
  3. The deluge's steam: `steam.yield` is LC-1's water. Scaled with the trench (its `halfWidth`) a light pad does
     not raise a heavy pad's cloud.
  4. A second launch from another pad gets no steam: the one volume stays anchored to the first pad that burned
     for `linger` (240 s). With 25 pads dressed, the anchor should move to the pad of the vessel the camera follows
     (or the burning pad nearest the camera) as soon as the first pad's source has stopped, not after `linger`; and
     the ground effects of a vessel that is not the active one (a second player's launch) need a source of their own.
- B14 (vehicle-pad-15, routed here by fleet-models and the lead): THE TEAL AND CYAN STRIPES ON A CUT CANOPY ON THE
  WATER ARE THE SEA SHOWING THROUGH IT. A cut canopy that comes down on the water is drawn as a rigid dome flattened
  along its axis to 7 % (chutes.ts:587, `Y = Yunit * (1 - 0.93 * flat)`) at the one height of its domain's origin;
  the sea under it is the ocean's displaced surface, which heaves with the swell. Wherever a crest rises above the
  flattened cloth - first along the skirt, the lowest ring of the dome - the water (teal under the sky) is drawn in
  front of the cloth, in bands that follow the swell: the take `c23-chutes-splash` at 376 s
  (C:\dev\fable-trailer\out\trailer\shots\c23-chutes-splash.contact.jpg, last frame) shows the band along the rim of
  the canopy on the right. Nothing in the cloth's own shading makes cyan (its albedo is the style's orange and
  white, `shred` is 0 for a cut canopy so no gore is discarded). The cure is the canopy's: on the water each vertex
  follows the sea's surface (the ocean's height at its position, plus the cloth's float of a few centimetres), or at
  the least the flattened dome stands on the highest crest under its footprint. To confirm before the cure: in the
  take the stripes move with the swell and are absent on a flat sea (`ocean` amplitude 0).

## 2026-12-08, picture-stability round 2 (docs/handoff/picture-stability.md, ROUND 2)
- B11 REPRODUCED AT NIGHT (scene e-plume-night: bench-pad-dawn warped to the night, the sun under -20 deg; full
  throttle and the first stage without the pilot; a ground camera 7 km north and 7 km east of LC-1, 20 m up, fov 16;
  1,200 frames from the ignition; pages of fff85740, out/screens/picture-stability/r2-after2/e-plume-night*): the
  blinks have PERIOD 2 (autocorrelation 0.94), 74.5 events of 16 px and more per 100 frames at T 32, 406 frames with
  one; the largest 269 px. What blinks (the three largest events' pictures, frames i - 1, i, i + 1): the flame-lit
  apron left of the stack is lit further in one frame than in the frames beside it - a lit patch of ground that
  comes and goes on alternate frames, not a glow ball of the bloom (the bloom's history, e5f3d3bc, holds a glow).
  The likely place, NOT proven: the frame's 16 local lights - the pad's 12 floodlights take 12 (siteFeature.ts),
  leaving 4 of the plume's 6 candidates (3 lines along the flame, 3 points of the ground ring, src/render/vfx/
  feature.ts plumeLights, sorted by power); two candidates of near-equal power trade the last slot. The round's
  next flight records the frame's lights with every frame (the spec's e-plume-night extra) to tell; the first
  attempt failed at its start on the terrain's upload errors (request terrain-render-15, since resolved).
- The night lift-off's exposure: from the ignition the target goes to EV 15 (the flame-lit apron, a small lit area
  brighter than the prior, now counts by its share: METER2 rule 8): the frame near black but for the lit pad and
  the flame (mean luma 0.2 to 0.9). For the lead (a consequence of rule 8, not changed).

## 2026-12-08, picture-stability round 3 (docs/handoff/picture-stability.md, ROUND 3)
- B11 AT NIGHT: THE FRAME'S CAP OF 16 LIGHTS IS NOT ITS CAUSE. Flown at e-plume-night's own lens (fov 16, 10 km) with the
  frame's lights recorded every frame, on one job: the effects' old choice (e-plume-night-oldlights) 143.5 blink events
  of 16 px and more per 100 frames at T 32, period 2, largest 315 px; the effects' lights chosen with a memory
  (src/render/vfx/lightChoice.ts, 85eeb623: hysteresis 1.5, a light that leaves fades over 0.25 s) 143.25, period 2,
  largest 268 px - the same. The effects' four lights stay the same set over long stretches while the blinks go on at
  period 2; what blinks is a bright patch at the foot of the flame on the lower edge of the steam cloud. NOT CURED; the
  next flight records the simulation's clock and the effects' particle counters every frame.
- The night lift-off's exposure is again the meter's of before round 2 on every frame (item 1 of round 3): EV 7.1 to
  15.0 in two seconds (the lit cloud covers 2 % and more, vfx-3's rule) and back to 11.0; the stack, the flame and the
  lit steam read against the night.
