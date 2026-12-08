# picture-stability: the picture strobes on single frames, the exposure at sunrise and at entry - hand-off, a RUNNING STATE

Builder of the round, 2026-12-08 (the machine's clock is UTC). Requests core-12, vfx-13, sky-lighting-13; the bugs
B04 to B13 of docs/qa/v2/trailer-platform-feedback.md 2.2 and 2.3.

## 0. STATE (read first; the newest line is the truth)

| scene | blinks before (HEAD) | cause (by experiment) | cure | blinks after |
|---|---|---|---|---|
| a-moon-crescent (B10) | not measured yet | - | - | - |
| b-pad-floodlit (B13, B12) | not measured yet | - | - | - |
| c-cockpit-cw (B12) | not measured yet | - | - | - |
| d-lunar-surface (B12) | not measured yet | - | - | - |
| e-plume-far (B11) | not measured yet | - | - | - |
| f-sunrise-leo (B08) | not measured yet | - | - | - |
| f-sunrise-moon (B07) | not measured yet | - | - | - |
| g-entry-chase (B09) | not measured yet | - | - | - |

- 2026-12-08, step 0 (this commit): THE MEASURE, written, not yet flown. tests/browser/render-core/pictureStability.spec.ts
  (the scenes, each with its URL) and blinkMeter.ts (the capture and the numbers). How the frames are taken: the
  game's own loop at 2560 x 1440 (`scale=1&governor=off`, as the trailer's takes), a requestAnimationFrame callback
  after the game's copies each drawn canvas on the GPU (`copyExternalImageToTexture`, the renderer's device through
  `coredebug=1`); K + 2 consecutive frames; the game's frame counter must step by one between two captures and no
  frame may repeat. A blink: luma (Rec. 709 of the displayed 8-bit values) of frame i over both i - 1 and i + 1 by
  more than T = 16 and 32 levels; pixels within 2 px are one event.
