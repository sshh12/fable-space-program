Status: open
From: picture-stability (the render core's round, 2026-12-08; docs/handoff/picture-stability.md), on B12 of docs/qa/v2/trailer-platform-feedback.md (the cockpit's caution-and-warning lamps: 119 single-frame blinks in one segment, E18)
Owner path: src/render/cockpit (the cabin's vibration) and data/defs/visuals/cockpits/kestrel.json (`experience.vibration`)
Blocking: no

## Problem
The cockpit's lamps do not strobe in a calm cabin, but at the entry's peak heating EVERY EDGE of the cabin blinks for
single frames, the lamps and their glow with them: the eye shakes. The vibration of kestrel.json (frequencies 7.3,
11.9 and 17.6 Hz, up to 4 mm) moves the eye by a few pixels from one frame to the next at 60 Hz; the 17.6 Hz term
has 3.4 frames a period, so an edge is on one side in one frame and on the other in the next.

## Evidence (tests/browser/render-core/pictureStability.spec.ts, 360 consecutive frames of the game's own loop at 2560 x 1440)
- c-cockpit-cw: qa-leo, the seat's view, SAS and RCS lamps lit, no shake: 3.7 blink pixels a frame, the largest
  single-frame event 6 px (out/screens/picture-stability/head/c-cockpit-cw-heat.png).
- c-cockpit-entry: qa-entry with the test pilot, the simulation held at the peak heating (60 km, 2.4 MW/m2), the seat's
  view: 18,234 blink pixels a frame, 8.6 events of 256 px and more a frame; the heat map outlines every edge of the
  cabin (out/screens/picture-stability/after1/c-cockpit-entry-heat.png: 19,781 px a frame on that run).

## Requested change
A shake that reads as a shake and not as a strobe at 60 Hz: its frequencies under about a third of the frame rate
(the highest at 17.6 Hz is the strobe), or its high part damped by the frame interval (the eye's offset low-passed
over a frame or two). The render core's bloom history (e5f3d3bc) does not help here: the edges themselves move.
