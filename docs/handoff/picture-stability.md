# picture-stability: the picture strobes on single frames, the exposure at sunrise and at entry - hand-off, a RUNNING STATE

Builder of the round, 2026-12-08 (the machine's clock is UTC). Requests core-12, vfx-13, sky-lighting-13; the bugs
B04 to B13 of docs/qa/v2/trailer-platform-feedback.md 2.2 and 2.3.

## 0. STATE (read first; the newest line is the truth)

THE TABLE, scene by scene. "Blinks" = single-frame events at T > 32 levels (luma of frame i over both neighbours),
per 100 frames: all / of 16 px and more / of 256 px and more; the largest event in px; blink pixels per frame; the
period (frames). 360 frames a scene unless said; 2560 x 1440, `scale=1&governor=off`. HEAD = pages of 6f5dc332 (job
A) and 98cb147d (job B: the switches of the experiments, off; no pixel of the game moves).

| scene | blinks before (HEAD) | cause (by experiment) | cure | blinks after |
|---|---|---|---|---|
| a-moon-crescent (B10) | 8.1 / 6.7 / 3.9; largest 1,235 px (5,761 at T>16), a glow ball one frame in 8 to 32 (events on two jitter phases: app frame mod 8 = 3 or 0; NOT the probe's 12); EV flat at -6 | experiments next | - | - |
| b-pad-floodlit (B13, B12), sun 6 deg under the horizon | 2,484 / 8.6 / 0; largest 27 px; 52 px a frame; period 8 (the jitter) | - | - | - |
| c-cockpit-cw (B12), parking orbit, SAS and RCS lamps lit | 284 / 0 / 0; largest 6 px; 3.7 px a frame: THE LAMPS DO NOT STROBE IN A CALM CABIN | - | - | - |
| c-cockpit-entry (B12), the peak heating | 50,000+ / 4,960 / 862 a 100 frames; 18,234 px a frame: EVERY EDGE - the cabin's vibration (cockpits/kestrel.json: 7.3, 11.9 and 17.6 Hz, up to 4 mm) moves the eye each frame | the shake, not the render (cockpit's) | - | - |
| d-lunar-surface (B12) | 1,536 / 0 / 0; largest 8 px; 22 px a frame; period 8 | - | - | - |
| d-lunar-surface-close (13 m) | 564 / 0 / 0; largest 8 px; period 8 | - | - | - |
| e-plume-far (B11) | measuring (fov 8 failed: the terrain's pools, a page error) | - | - | - |
| f-sunrise-leo (B08), 2,400 frames | blinks 1.3 px a frame, largest 18; THE EXPOSURE: target to -7 (EV_MIN) while the disc crosses the geometric limb (sunFromLimb -0.21 to 0), EV 5.2 -> -2.3 in 3 s, mean luma 12 -> 57, then back to 6 in one step | the rules under the sun held by the disc's visible share while the air takes all its light (transmittance 0 along the centre ray): the incident bound and the cap sit at sunny 16 of zero light | METER2 rule 6 (written, unit case green, not flown) | - |
| f-sunrise-moon (B07) | measuring | - | - | - |
| g-entry-chase (B09), night side, held at the peak | 0 blinks (a still frame). EV: target rises to 18 = METER2_EV_MAX (the top of the scale) at 72 km (1.28 MW/m2); at 16 m the sheath is white at EV 18; at 120 m the target is 14.8 and the exposure follows it up at 0.5 EV/s (rule 5) | - | - | - |

- 2026-12-08, step 1: THE MEASURE FLOWN (jobs A and B, class gpu-shared, logs out/scratch/picture-stability/logs/
  j4-head-A.log, j5-head-B.log; pictures out/screens/picture-stability/head/: per scene `<id>.json` (every frame),
  `<id>-heat.png` (every pixel that blinked over the capture, red over T 32, yellow over 16, on the last frame at a
  third), `<id>-ev.png` (EV white, target orange, blink pixels red bars), `<id>-top<k>-f<i>-<px>px-prev-blink-next.png`
  (the largest events: frames i - 1, i, i + 1) and `-full.png`). The capture costs 0.08 ms of the main thread a frame
  and 0.1 to 0.2 ms of joining; the loop runs at 57.3 to 57.5 Hz with and without it (the headless display's rate);
  every run: no counter gap, no duplicate frame.
- 2026-12-08, step 0: THE MEASURE, tests/browser/render-core/pictureStability.spec.ts (the scenes, each with its URL)
  and blinkMeter.ts. How the frames are taken: the game's own loop at 2560 x 1440 (`scale=1&governor=off`, as the
  trailer's takes), a requestAnimationFrame callback after the game's copies each drawn canvas on the GPU
  (`copyExternalImageToTexture`, the renderer's device through `coredebug=1`); K + 2 consecutive frames; the game's
  frame counter must step by one between two captures and no frame may repeat. A blink: luma (Rec. 709 of the
  displayed 8-bit values) of frame i over both i - 1 and i + 1 by more than T = 16 and 32 levels; pixels within 2 px
  are one event. A moving camera (the `-orbit` shots) moves thin structures across pixels and the measure counts that
  too: those shots compare a cure with HEAD, they are not a count of strobes.
