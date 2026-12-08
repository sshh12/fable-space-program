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
