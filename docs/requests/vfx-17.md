Status: resolved (commit eedb945c; not flown by vfx - the core's round 8 flies the night lift-off before | after on it)
From: core (round picture-stability 7, item 3; the lead's decision of 2026-12-15 on round 6's sheet of the night lift-off)
Owner path: src/render/vfx/feature.ts (the plume's emitter hint: `emissiveHint`, `plumeHint`)
Blocking: no for a flight; yes for the night lift-off's picture (the meter's rule 11 acts only on an emitter that says it)

# Request vfx-17: the plume's flame says that it lights the scene, and tells its region

## Why

The lead looked at round 6's sheet of the night lift-off from the ground (out/screens/picture-stability-6/j3-night/
sheet-night-stops.png: the meter's EV, two stops more open, four) and decided: AN EMITTER THAT LIGHTS A SCENE MAY CLIP BY
TWO STOPS - from 2.8 km the middle picture is the one (the stack, the towers and the steam read in the flame's light, the
steam keeps its billows); as metered the launch is a spark in black. The core has built it as the meter's rule 11
(docs/RENDER_API.md section 13.1, rule 11; src/render/core/post/exposure.ts `EMITTER_LIGHTS_STOPS`): where an emitter
SAYS that it lights the scene, no sun lights the view and the emitter is not the scene, its hint is metered two stops
dimmer, and where it tells its region, rule 7's aim by night aims its hottest part two stops higher. Only the feature
that draws the flame knows that it also lights the steam, the stack and the ground with it (the plume's local lights):
the meter cannot tell a flame that lights its scene from a sheath that is the subject and lights nothing (the night
entry keeps round 5's aim), so the rule acts on what the hint says, and today no hint says it.

## Requested change (about ten lines in src/render/vfx/feature.ts)

1. THE FLAME'S HINT SAYS IT LIGHTS: in `emissiveHint`, for the plume's flame hint (`plumeHint`), pass the new fifth
   argument of the core's API (src/render/core/coreApi.ts):
   `coreOf(ctx).addEmissiveHint(luminance, coverage, false, h.region, h.lights === true)`, with `lights?: boolean` added
   to `EmitterHint` (volumes.ts) and `lights: true` set by `plumeHint`. NOT for the steam's glow (smoke.ts's hint: the
   steam is what the flame lights - the thing the rule lets read - not an emitter that lights), not for the entry's
   sheath (plasma.ts: the subject, it lights nothing), not for a splash crown or a fireball unless it puts light on
   what stands about it.
2. THE FLAME TELLS ITS REGION: `region: boxRegion(corners, frame.view, frame.projUnjittered)` of the flame's box - its 8
   corners from the nozzles' origin, the axis, the length and the radius the hint already computes - as plasma.ts does
   for the sheath (round 6 counted it at about ten lines). The meter measures what is drawn in the region of the LARGEST
   told hint that has one (renderer.ts: by coverage), so the steam's hint must not tell a region of its own (or the
   steam's drawing would be measured as the emitter).

## What the core does with it, and how to see it

- By day nothing moves (the rule's weight is 0 exactly with the sun at the camera: unit-tested on every recorded day
  input); an emitter whose hint covers 10 to 20 % of the frame and more is the scene (rule 4) and is not dimmed - the
  night chase's flame, whose hint covers 28 % of the frame, keeps its exposure.
- On round 6's recorded meter input of the night lift-off from the ground at 2.8 km (out/screens/picture-stability-6/
  j3-night/c6-plume-night-ground-meter-look4-aim.json) the flame told: target EV 15.41 -> 13.65.
- Before the change lands, the core's measurement stage shows it: on a page with `coredebug=1`,
  `__core.setStages({ meterLightsAssumed: true })` takes the frame's brightest exterior hint for one that lights the
  scene (the flame on the night lift-off's pages). Round 7's job j3 flew the night lift-off from the chase camera and
  from the ground at 2.8 and 10 km before | after with it: out/screens/picture-stability-7/j3-night/ (see the core's
  hand-off, docs/handoff/picture-stability.md, ROUND 7).
- Your check after the change: the same scene without the stage must give the stage's pictures (tests/browser/
  render-core/pictureStability.spec.ts, `STABILITY_SCENES=c7-night-lights`).

## Resolution

vfx round 2 of 2026-12-15, commit eedb945c (the lead's word: at the end of the round's list; the core's round 8 flies
the check above on it):
1. `EmitterHint.lights` (src/render/vfx/volumes.ts); `emissiveHint` passes `h.lights === true` as addEmissiveHint's fifth
   argument; `plumeHint` sets `lights: true` (every plume cluster's flame hint). Not the steam's hint (smoke.ts), not the
   sheath's (plasma.ts).
2. `plumeHint` tells its `region`: volumes.ts `cylinderRegion(origin, axisX, axisY, axisZ, length, radius, view,
   projUnjittered)` - the eight corners of the hint's own cylinder (the length and radius it already computed) through
   `boxRegion`; none when the box is out of the frame. The steam's hint tells no region (point 2 of this request; the
   lead's message of 13:47Z read "the steam's hint its region too" - not done, for the reason this request gives: the
   largest told hint with a region is the one measured, and the cloud's would take the flame's place; one line if the
   lead wants it).
Unit: tests/unit/vfx/hintRegion.test.ts (the region of a flame ahead, behind the eye, out of the frame); tests/unit/vfx +
boundaries 165 passed. NOT FLOWN by vfx: the night lift-off with the stage off must now give the stage's pictures -
the core's round 8.
