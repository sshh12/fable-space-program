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

## 2026-12-08, picture-stability round 2 (the lead's decisions on round 1's open questions; docs/handoff/picture-stability.md, ROUND 2)
- B07 CURED where the terrain is HIGHER than the sphere (qa-lunar-orbit's sunrise; METER2 rule 8, 680e51c6 and
  db2ff300; the meter's sun from the picture's share, 680e51c6; the share summed over the jitter's cycle, 5b9c0c17):
  0 frames over mean luma 40 (614 on HEAD e2935d37), target never under 5.0 (it sat at -6), 1-s rise 2.68 EV (13.11).
  Where the terrain is LOWER (the trailer's case, found by the height authority: Mare Smythii's limb, scene
  f-sunrise-moon-low): no white frame since 862d2b4f (46 frames over luma 40 before it: the flare's veil grew with
  the exposure); the exposure still moves 14.55 EV in the second after the disc comes out (the light at the camera
  rises from none to the sun; the file's fast law), the frame dark throughout.
- B08 not worse (target never under 4.15; 1-s +1.96 EV).
- B09: METER2_EV_MAX 18 -> 21 (the sheath at its data's flux asks 20.0 from 16 m; a stop of margin). The night entry
  at 16, 60, 120 m: EV 19.63, 19.66, 19.74, nothing clipped. The SUNLIT entry (qa-entry-day): the sheath at 16 m is
  one white ball by day - the sheath's hint (now told by day, 9173644c) covers 3 % of the frame, under rule 7's 10 %:
  NOT CURED.
- B13 (the pad's lamps, request vehicle-pad-15): measured at night in the trailer's framing, the lamp heads at the
  metered exposure (EV 11.52) are 3.4 stops over display white, far under any clip; their glow shrinks with the
  compensation (130 -> 107 px of white from 0 to -3). The clip in exposed units (BLOOM_CLIP_STOPS 11.5, 862d2b4f)
  bounds the sun's glow, bloom and flare, at exposures more open than sunny 16.
- The image gate: leo-night and leo-nadir-night move (rule 8: the night side's lit geometry counts by its share);
  nothing else. Status: open for the sunlit entry and the lead's re-record.

## 2026-12-08, picture-stability round 3 (docs/handoff/picture-stability.md, ROUND 3)
- Rule 8 (b)'s log weight is for SUNLIT geometry only (the lead's correction; 4b47f7f6): the lighting writes each
  pixel's sunlit share ('scene.sunLit'), the meter counts it. leo-night and leo-nadir-night are back on their
  references (the gate: 0 px); the lunar sunrise's cure stands (0 frames over luma 40, 2.68 EV in a second; the low
  limb: no white frame).
- B09 BY DAY: NOT CURED. The meter now measures what the effects draw (848cb65c); at 16 m the sheath is drawn over 2.7 %
  of the frame (level 3.2e5 cd/m^2) where its hint says 10.4 %: rule 7 cannot act on a drawn share. The white ball is
  the sheath 2.8 stops over look 3's white at the daylight exposure. A decision on rule 7 for the lead.
- The tonemap + exposure line (0.31 ms p99): the histogram pass costs 0.018 ms, the disc test nothing; the excess is the
  tonemap pass's p99 while the meter runs (a stall of the canvas pass in ~1 % of frames). Not cured.
