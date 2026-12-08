Status: open
From: the trailer capture effort (docs/qa/v2/trailer-platform-feedback.md; routed by the lead, 2026-12-07: docs/qa/v2/trailer-platform-feedback.routing.md)
Owner path: src/render/sky (shaders.ts, probe.ts; feature.ts and flare.ts are HELD for the user)
Blocking: no for the flight; high for first impressions

## Problem
B04 the flare discards the whole solar disc even where terrain hides it (a black disc at sunrise); B05 the flare's visibility test samples jittered depth at unjittered positions (a 30 Hz strobe at first light); B10 the Moon is a glare ball for 1 frame in 12 from LEO in the Earth's shadow (the probe's cycle of 12: the far-body impostor's star-wing term, a hypothesis). B06 (the normaliser's freeze) is the uncommitted cure that waits for the user.

## Evidence
Each bug's section of docs/qa/v2/trailer-platform-feedback.md names the repro URL, the take and the file and line (line numbers of commit 54fc4b81); takes are under C:\devable-trailer\out	railer\shots.

## Requested change
Each bug cured where its cause is, or its cause found where the feedback says "not located"; a case that is red before the cure; the pictures looked at. A cure that is meant to move pixels is told to the lead before the image gate is flown (the lead re-records).

## 2026-12-08, picture-stability (the render core's round; docs/handoff/picture-stability.md)
- B10, CAUSE FOUND, NOT THE SKY'S: the measure (tests/browser/render-core/pictureStability.spec.ts a-moon-crescent:
  bench-leo-terminator + 490 s, fov 62, the eye 22 km behind the craft, the Moon 11.6 px, EV flat at -6) finds the
  glow ball on two of the eight jitter phases (not one frame in twelve: the probe cycles on with the jitter frozen,
  and then there is no blink at all). The bloom off leaves 5 px; the resolve without history makes it 6 times worse.
  The crescent is clipped white either way (the impostor's ADDITIVE_CAP); what blinks is the bloom of an energy the
  resolve keeps or loses with the phase. CURED IN THE CORE (e5f3d3bc, the bloom's history): 0 blinks at T 32 and at
  T 16 where it was 1,235 px. Nothing to do in the impostor or the probe for B10.
- B05, CURED in src/render/sky/shaders.ts (669fbd2f): FLARE_VIS_CS projects the disc's points with the frame's
  jittered projection (the depth was rasterised with it) and follows the visible share over two frames (half the
  step a frame, when the frame before measured it; flareState.visible.w holds that frame's index).
- B04, CURED in src/render/sky/shaders.ts (669fbd2f): the starburst and the ghosts are left out only where the pixel
  shows the disc itself (its cone with the sky behind it, `showsDisc`); where the ground stands in front of the disc
  they are drawn as elsewhere. feature.ts and flare.ts are not touched (the user's change).
- Not yet measured by the spec after these two (a sunrise behind a skyline with the flare on): the round's next
  flight; the image gate holds them (job 8).
