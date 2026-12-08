# first-leg: "the page never stalls from the title" - the first leg's cockpit and shell items - RUNNING STATE

Builder of the round, 2026-12-08 (the machine's clock is UTC). Packages: cockpit and shell-menu (both closed; this
round's builder for them). Requests: cockpit-24 (the cabin's upload), shell-menu-12 (Chrome's raster pipelines
before the key), cockpit-23 (the cabin's shake at the entry's peak).

## 0. STATE (read first; the newest line is the truth)

- 2026-12-08, step 2: ITEM 2 (shell-menu-12) BUILT AND COMMITTED, NOT YET FLOWN (the GPU slot holds j2, item 1's
  after-run). shell.ts `warmAhead`: once, while the title stands with the scene's first frame drawn
  (`deps.snapshot()`), the two screens the key leads to (hub/play, deploy/vehicle) are BUILT BY THEIR OWN FUNCTIONS
  on a copy of the selection, framed as the shell frames them (bar tabs/steps via the shared `fillBar`, rail, foot,
  stage, prompts via `promptButtons`, the focus ring where the screen puts it, the scroll cues), their pictures
  decoded, and put into the page in roots of their own BESIDE the shell's root (`.sh-root.sh-warm`: opacity 0 with
  `will-change: opacity` - Blink paints such a layer whatever its opacity and the compositor rasters it ahead and
  draws none of it -, `contain: strict`, inert, aria-hidden, no focus id / test id / scrim / id) for WARM_FRAMES = 3
  displayed frames, then removed. `deps.warmAhead` false leaves it out (the lab's `&warm=0`). Hook:
  `hooks().warm`. Unit: tests/unit/shell, fakes, src/input, boundaries 348 passed. THE PROOF TO FLY:
  tests/browser/menu/warmAhead.spec.ts (two browsers, arm off and on, traced: every raster pipeline the key
  compiles in the arm off is compiled before the key in the arm on; and a warm root moves no pixel of a
  frame-exact title). WHETHER CHROME RASTERS AN OPACITY-0 will-change LAYER IS THE QUESTION THAT RUN ANSWERS.

- 2026-12-08, step 1: ITEM 1 (cockpit-24) BUILT AND COMMITTED, NOT YET FLOWN AFTER. THE BEFORE (job j1, class gpu,
  tests/browser/cockpit/upload.perf.spec.ts, UPLOAD_TAG=before-head, pages of 4444148d - the cockpit as at
  644eedca; log out/scratch/first-leg/logs/j1-upload-before.log, record out/cockpit/upload-before-head.json): the
  cockpit lab, three loads, the six steps' `prepare` (main thread) and the display interval after each:
  | step (HEAD) | load 1 (cold) | loads 2, 3 | interval after it |
  |---|---|---|---|
  | 1 vertex and index buffers (23.5 MB in one step) | 6.68 ms | 6.85, 6.55 | 16.7 |
  | 2 occlusion bake (21.8 MB of BVHs, three dispatches) | 7.81 | 7.23, 7.59 | 16.7 |
  | 3 small buffers | 10.66 | 9.19, 9.33 | 33.3 (load 1) / 16.7 |
  | 4 label atlas painted (main thread) | **36.25** | 1.44, 1.44 | 16.8 |
  | 5 atlas texture, the whole copy (8.4 Mpx), mips | 0.14 | 0.20, 0.23 | **49.9 / 66.7 / 66.7** (the GPU process's) |
  | 6 the groups (ready) | 20.96 | 4.29, 4.29 | 433 (the lab's FIRST DRAW of the cabin, not the upload) |
  The 33 ms of the app's l2 is the atlas's painting on cold code and cold glyphs (the page paints it once: always
  cold); the whole copy holds the display 50 to 67 ms more on the GPU process's side.
  THE CURE (upload.ts, feature.ts `uploadModel`, occlusion.ts `bakeOcclusion`, cabinWorker.ts): the atlas is painted
  IN THE CABIN'S WORKER (atlas.ts unchanged; the system fonts are there - proven by the atlas spec, see below) and
  transferred as an ImageBitmap; every step hands the GPU process at most UPLOAD_STEP_BYTES = 2 MiB (buffers in
  slices, the bake's BVHs in slices and a detail level's dispatch a step, the atlas in bands of 256 rows = 2 MiB of
  the painted canvas, the mips after the last band): 42 steps for the Kestrel (tests/unit/cockpit/upload.test.ts:
  the largest step 2,097,152 bytes, at most 256 rows; the buffers hold their arrays' bytes; the bands cover the
  atlas once; the mips after the last band; each bake dispatch after its BVH). `stats().upload` names each step
  with its bytes, rows and main-thread ms.

- 2026-12-08, step 0: read the three requests, app-integration-1 section 0, the cockpit and shell-menu hand-offs,
  PACKAGE_RULES. NOTHING BUILT OR COMMITTED YET. The l2t trace (out/scratch/app-integration-1/traces/
  legs-l2t-1.json, read with out/scratch/first-leg/trace-frame.mjs): the 42.5 ms frame with `cockpit.prepare`
  33.1 ms is SCRIPT on the page's main thread (5.3 ms of it waiting for command space, the rest no Chrome event:
  JavaScript / canvas calls); which upload step it is, is measured next (item 1).
