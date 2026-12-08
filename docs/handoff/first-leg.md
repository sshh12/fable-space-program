# first-leg: "the page never stalls from the title" - the first leg's cockpit and shell items - RUNNING STATE

Builder of the round, 2026-12-08 (the machine's clock is UTC). Packages: cockpit and shell-menu (both closed; this
round's builder for them). Requests: cockpit-24 (the cabin's upload), shell-menu-12 (Chrome's raster pipelines
before the key), cockpit-23 (the cabin's shake at the entry's peak).

## 0. STATE (read first; the newest line is the truth)

- 2026-12-08, step 4: ITEM 1 FLOWN ONCE (j2, class gpu, pages of e2935d37 = c5123d90 + 4c9493dd; log
  out/scratch/first-leg/logs/j2-upload-after.log, record out/cockpit/upload-after-c5123d90.json): 44 steps, the
  largest main-thread step 6.41 ms (the ball's occlusion rays), every other under 2.7 ms, the atlas's bands 0.03 to
  0.38 ms and every interval after them 16.7 ms. TWO FINDINGS: (1) THE BAKE'S GPU TIME: one dispatch of the full
  level (293,979 vertices) held the display 383 ms four frames after it in all three loads (HEAD's 433 ms "after
  the last step" was this, not a first draw) - cured in 3fb53e10 (2048 vertices a dispatch, a step each; 203
  steps). THE APP'S l2t "site.prepare 511.9 ms waiting while the GPU process runs one WebGPU batch of 510.9 ms" came
  three frames after the cockpit's bake step there: it may be (partly) THIS bake on D3D11 - to be read from the
  next legs. (2) atlas.spec FAILED with an EMPTY atlas: the test's readback was invalid (the atlas texture has no
  COPY_SRC usage, so copyTextureToBuffer failed validation and read zeros); probes (out/scratch/first-leg/logs/
  j3-, j4-, j5-atlas-probe*.log): the cabin worker's atlas holds 370,737 inked texels = the main thread's; a
  worker's GPU canvas copied in bands, before or after the worker ends, is texel for texel the main thread's
  canvas copied whole (0 differing); a CPU canvas (willReadFrequently) is NOT (2,157 texels, up to 49 levels):
  the worker keeps the default (GPU) canvas. The atlas texture gets COPY_SRC (next commit).

- 2026-12-08, the lead's word (after items 1 to 3, in this order): (A) tests/browser/menu is red on 4444148d (36
  passed, 18 failed, 7 skipped; the craft list opens on the Azimuth Pathfinder): sort into SPEC faults (name the
  craft, expectations for it) and PRODUCT faults (cured in the shell); pictures of the first three screens with
  the Pathfinder in out/screens/first-leg/; the suite green on an export; say which of the 18 were which.
  (B) request shell-menu-11: the transit's intent carries the chosen view; no OUTSIDE / CABIN choice for a craft
  without a cabin; build the shell's side to the text the app's builder 6 writes into the request. (C) flows #27's
  "a pad with no model": restate on a stand-in from the fakes or drop with its reason.

- 2026-12-08, step 3b: item 1's CPU steps apart (4c9493dd): the ball's occlusion rays a step of their own; 44
  steps for the Kestrel (the commit message says 45: it is 44, tests/unit/cockpit/upload.test.ts prints it).
  QUEUE (one GPU job of mine at a time): j2 (class gpu: upload.perf + atlas specs) waits behind another builder's
  gpu-shared menu run; then j3 the stability BEFORE (c-cockpit-entry, gpu-shared) on a HEAD without item 3; then
  item 3's commit; then j4 (gpu: warmAhead spec + the upload spec again), j5 the stability after, the legs
  (gpu-quiet in a stack, fsp-first-leg) and the traced legs (gpu), the image gate (gpu-shared).
- 2026-12-08, step 3: ITEM 3 (cockpit-23) BUILT, NOT COMMITTED (waits for its BEFORE run on HEAD: the measure's
  c-cockpit-entry scene). FOUND: THE SHAKE WAS ALREADY IN THE MOTION THE RESOLVE KNOWS - the cabin's previous
  transform carries the previous frame's offset (feature.ts `prevOrigin` with `prevVib`; shaders.ts interior vertex
  `prevClip = frame.prevViewProj * toRoot(cabin.q*, pp)`), so the velocity holds the shake and the history follows
  it; what blinks is the PICTURE'S OWN TURNAROUNDS (a sampled sine's second difference: A 4 sin^2(pi f / fps), at
  60 Hz 1.27 A for 17.6 Hz, 0.68 A for 11.9, 0.28 A for 7.3). THE CURE (shake.ts, data in kestrel.json
  `experience.vibration.display`): each component's gain falls from 1 at 0.4 of the Nyquist rate to 0 at 0.55 (a
  raised cosine), at the frame rate the frames are drawn at (smoothed): at 60 Hz 7.3 and 11.9 Hz whole, 17.6 Hz
  gone; at 120 Hz all three, as before to the bit (unit case); the remaining components share the amplitude (unit
  sum of squares: the shake keeps its strength); the frame-to-frame turn is bounded to 1 px of the frame at 0.6 m
  (the console from the seat), a larger shake scaled to it. stats().shake. tests/unit/cockpit/shake.test.ts.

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
