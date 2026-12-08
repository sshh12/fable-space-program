Status: resolved, the feel for the lead to look at (commit c7d1c31a; first-leg)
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

## Resolution

first-leg (src/render/cockpit/shake.ts; kestrel.json `experience.vibration.display`): the shake was already in the
motion vectors (the cabin's previous transform carries the previous offset); what blinked was the picture's own
turnarounds. Each component's gain falls from 1 at 0.4 to 0 at 0.55 of the Nyquist rate of the frame rate the
frames are drawn at (60 Hz: 7.3 and 11.9 Hz whole, 17.6 Hz gone; 120 Hz: all, as before), the remaining components
share the amplitude, the frame-to-frame turn is bounded to 1 px at 0.6 m. c-cockpit-entry, T > 32, per 100 frames:
blink pixels 1,778,107 -> 99,148 (18x fewer), events of 256 px and more 820.6 -> 35.6; heat maps and the worst
frames in out/screens/picture-stability/first-leg-before/ and first-leg-after1/. The knob is maxTurnPixels.
