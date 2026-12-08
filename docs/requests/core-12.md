Status: open
From: the trailer capture effort (docs/qa/v2/trailer-platform-feedback.md; routed by the lead, 2026-12-07: docs/qa/v2/trailer-platform-feedback.routing.md)
Owner path: src/render/core (post/exposure.ts, frame/math.ts, the lighting's specular term)
Blocking: no for the flight; high for every hero view

## Problem
B07 the exposure meter tests the body's mean sphere for the Sun where the image uses terrain (a white-out at sunrise over low terrain); B08 the exposure surges for about 3 s before an orbital sunrise (the target falls to EV_MIN while the disc is geometrically up but extinct); B09 a large emitter (the entry plasma) pulls the target down by about 7 EV and blows out; B12 specular glints, cockpit caution lights and floodlit skin strobe for single frames (no specular anti-aliasing under the jitter; or the meter's lit-fraction thresholds flipping).

## Evidence
Each bug's section of docs/qa/v2/trailer-platform-feedback.md names the repro URL, the take and the file and line (line numbers of commit 54fc4b81); takes are under C:\devable-trailer\out	railer\shots.

## Requested change
Each bug cured where its cause is, or its cause found where the feedback says "not located"; a case that is red before the cure; the pictures looked at. A cure that is meant to move pixels is told to the lead before the image gate is flown (the lead re-records).

## 2026-12-08, picture-stability (docs/handoff/picture-stability.md: the table, the measure, the experiments)
- B08 CURED: METER2 rule 6 (f2b28840). The LEO sunrise's target never under 4.15 (it sat at EV_MIN -7 for 3 s).
- B09: METER2 rule 7 (f2b28840) for the trailer's case (a sheath of 10 % of the frame and more under a sun over the
  limb, held down by rule 4's half-released bounds; unit case). The measured entry is at night: there the target is
  at the top of the scale (18, METER2_EV_MAX) and the sheath at 16 m wants 19.6 - the scale's top is the lead's
  decision of the curve A/B, not changed.
- B07: the meter's sun from its own test of the disc against the depth (bf261018), the larger of it and the spheres'
  share (2d7d0a5e). In the measured lunar sunrise the white frame's own cause is the small bright lit area under
  LIT_PRIOR_ONLY (0.42 % of the frame at EV 11.6, the prior alone, at the dark floor): not changed (a rule of the look).
- B12: the glint ball (4,381 px for a frame on the lander's leg joint under a turning camera) CURED by the bloom's
  history (e5f3d3bc): 18 px; the lamps of a calm cockpit do not strobe; the entry's cockpit is the cabin's shake
  (request cockpit-23). The still lander's small shimmer (8 px events, the jitter's period) stays.
- Still open: the image gate's re-record (the lead's), the exposure of the night entry at 16 m (the scale's top).
