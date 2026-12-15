Status: open
From: picture-stability (the render core's round 5, 2026-12-15; docs/handoff/picture-stability.md, ROUND 5, item 1), by the lead's list
Owner path: src/render/cockpit (the displays' emission: shaders.ts, the brightness of the MFDs, the navball, the caution lamps' faces) and data/defs/visuals/cockpits/kestrel.json (`lighting.displayLuminance`, `displayMinBrightness`, `displayFullAmbient`)
Blocking: no

## Problem
THE RULE (the lead's, 2026-12-15): A DISPLAY'S WHITE NEVER STANDS OVER THE PANEL'S WHITE CARD IN THE CABIN'S LIGHT - a
real display is dimmed to its surround. In the cabin by day it does not hold: with the cabin's exposure now right (the
meter's rule 9, core 1dbd9e34: the cabin's brightest tenth at 0.6 pre-exposed, under the display curve's knee at 0.7),
the displays' faces still stand one to three stops over the knee, and their saturated colours pale on the curve's
shoulder - the ADI's ground a peach-salmon, its sky near white, the systems page's green bars pale.

## Evidence (the checkpoint sweep-cockpit-leo: the parking orbit, the seat's view, the sun on the cabin's upper walls; pages of 414353e7; tests/browser/render-core/cabinTenth.spec.ts)
- Pictures, before | after the core's rule 9 (the after is the game's): out/screens/picture-stability-5/cabin/
  sheet-sweep-cockpit-leo.png (full size), crop-sweep-cockpit-leo-adi.png (the ADI at 3x),
  crop-sweep-cockpit-leo-mfd2-orbit.png, crop-sweep-cockpit-leo-sunlit-face-right.png.
- The exposure: EV 4.39 (1 pre-exposed = 25.2 cd/m^2). Pre-exposed luminance by box, the resolved HDR image
  (<name>-meter-after.json, `hdrBoxes`):

  | box (x, y, w, h at 1280 x 720) | p50 | p90 | p99 | share over the knee (0.7) | display levels, mean luma / p90 |
  |---|---|---|---|---|---|
  | the ADI (60, 270, 170, 170) | 1.10 (28 cd/m^2) | 2.98 (75) | 4.69 (118) | 52 % | 153 / 225; 52 % of its pixels at 217 and over |
  | MFD 2, the orbit page (490, 245, 300, 220) | 0.02 | 0.95 | 3.23 (81) | 12 % | 70 / 213 |
  | MFD 3, the systems page (990, 245, 290, 220) | 0.13 | 2.76 (70) | 5.06 (128) | 26 % | - |
  | the console face between the MFDs, in shade (360, 170, 100, 330) | 0.14 (3.5 cd/m^2) | 0.16 | 0.17 | 0 % | - |
  | the sunlit upper wall, right (1040, 0, 240, 110) | 0.85 (21.5) | 1.30 (33) | 1.60 | 64 % | 216 / 237 |
  | the sunlit upper wall, left (0, 0, 200, 110) | 0.74 (18.7) | 0.95 | 1.04 | 57 % | 204 / 230 |
  | the whole frame | 0.14 | 0.63 | 3.41 | 9 % | 111 / 207 |

  The displays' whites (their p99, 81 to 128 cd/m^2) stand 2 to 2.5 stops over the sunlit cloth of the upper walls'
  median and four and a half to five stops over the console face they are set in. A white card on that console face,
  in its light, stands near 0.25 pre-exposed (6 cd/m^2; ESTIMATED from the face's level, 0.14, with the paint of
  kestrel.json's `structure`, albedo 0.5, against a card of 0.9 - the cockpit knows the face's material and the
  illuminance there exactly): the displays' whites stand some four stops over it.
- The settings: kestrel.json `displayLuminance` 450 cd/m^2 at full brightness, `displayMinBrightness` 0.06,
  `displayFullAmbient` 3000 lux; shaders.ts: brightness = clamp(sqrt(E_cabin / 3000), 0.06, 1), E_cabin from the
  cabin's ambient pass. The square root keeps a display at a third of full brightness at a tenth of the full ambient,
  where a white card under that light is a tenth of what it is at full: the display rises over the card as the
  cabin dims, which is the opposite of the rule.
- The other two cabin checkpoints: sweep-app-cockpit (the pad, the ADI's p99 0.64 pre-exposed: under the knee) and
  lunar-surface-cockpit (no display in the frame) do not show the fault.

## Requested change
The displays' emission (each MFD, the navball, the lit faces of the caution lamps and the readouts) capped by the
light on the panel around them: a display's white (its image at 1.0) is never brighter than a white card (albedo
0.9) at the display's place under the cabin's light there, L_white <= 0.9 E / pi with E the illuminance the cockpit
already computes for that panel (its ambient pass), and never under the night floor the cockpit has now (the
displays stay readable in a dark cabin, where that floor is what the eye adapts to). The colours of a page keep their
ratios (a cap on the whole image, not per channel). Say in the hand-off the luminance of the ADI's white and of the
panel's white card at the seat of sweep-cockpit-leo before and after.
MUST NOT CHANGE: the cabin at night (the displays and floods as the night checkpoints and the night key show them),
the core's meter (rule 9 is the core's and stays), anything outside the cabin. The checkpoints sweep-cockpit-leo and
sweep-app-cockpit move by design: the lead re-records them after a look.
