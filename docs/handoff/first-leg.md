# first-leg: "the page never stalls from the title" - the first leg's cockpit and shell items - RUNNING STATE

Builder of the round, 2026-12-08 (the machine's clock is UTC). Packages: cockpit and shell-menu (both closed; this
round's builder for them). Requests: cockpit-24 (the cabin's upload), shell-menu-12 (Chrome's raster pipelines
before the key), cockpit-23 (the cabin's shake at the entry's peak).

## 0. STATE (read first; the newest line is the truth)

- 2026-12-08, step 11, WHERE IT STANDS AT THE END OF THIS BUILDER'S SESSION (the context ran short):
  THE IMAGE GATE (j13, compare only, class gpu-shared, BASELINE_ACTUAL_DIR=out/screens/first-leg/baselines, pages of
  4dc72e2e, which hold every commit of this round; log out/scratch/first-leg/logs/j13-gate.log): 28 of 33 the same;
  THE THREE COCKPIT VIEWS EXACT (lunar-surface-cockpit, sweep-cockpit-leo, sweep-app-cockpit: 0 pixels; the bake in
  parts moves none of them). FIVE DIFFER, NONE BY THIS ROUND: pad-noon (6,396 px, up to 138) and pad-sunset (5,028
  px, up to 72) - lc-1's hardware (f60c17d6), the lead's allowance; leo-night (mean 11.6, up to 235, the WHOLE frame:
  an exposure) and leo-nadir-night (mean 0.92, up to 118) - the core's picture-stability rounds (4b47f7f6 names both;
  80da7b3e, ba30fe5f, 109c7f98 report the same two on their gates); shoreline (mean 0.13, up to 163) - the ocean's
  second-site work (907af177 near-shore foam, 9fddc0b6 the bright-bed rule): ATTRIBUTED BY ELIMINATION AND BY THEIR
  OWN GATES, no A/B of mine. The requests cockpit-24, shell-menu-12, cockpit-23 marked resolved with their numbers.
  NOT DONE: a LEGS_TRACE run of the legs (the trace proof of item 2 is warmAhead.spec's, on the shell lab); item A
  (the menu suite's 18 reds: read, sorted in step 9, not built - the lab's turntable, the two legibility lists, the
  pictures of the first three screens with the Pathfinder, the suite on an export); B and C unflown in a browser.
  A RULE BROKEN: one edit of feature.ts was made with sed (the stats' initial value `shake: null`), checked by a
  count and typecheck; every other edit with Edit / Write.

- 2026-12-08, step 10: THE LINE, FIRST LEG CLEAN. RUN fl1, the legs on the production page (GPU-QUIET inside the
  stack fsp-first-leg, cold, the candidate boot pack d5568d26..., WITH THE CANDIDATE BOOT PACK, NOT DEPLOYED, 50
  Mbit/s, packcache=1; "THE PAGE: the build of commit 9d17b75461cd", which holds 97d6b759, c7d1c31a, 4bc1fe63,
  2af7e45f, 929f03d8; log out/scratch/first-leg/logs/j12-legs-quiet-fl1.log, record
  out/app-integration-1/legs-production-fl1.json, pictures out/screens/app-integration-1/legs-fl1-production-*.png):
  | Leg | before: l2 (e3b98771) | l3a (cc10df7f, the app's) | NOW fl1 (9d17b754) |
  |---|---|---|---|
  | title to "Choose a craft" | 7 of 33 ms+ (50-100 x3 Graphite, 33 cockpit, 500 at 1.3 s) | 8 (83, 100 Graphite; 400 at 1.5 s) | **0 in 153 frames, the longest 16.8 ms**; frame function p99 9.0 ms |
  | "Choose a craft" to "Choose a pad" | 0 | 0 | 0 in 146, the longest 16.8 (cockpit.prepare 4.8 ms at most) |
  | "Choose a pad" to the briefing | 0 | 0 | 0 in 146, 16.7 |
  | the launch key, the transit, the hand-over | 0 | 0 | 0 in 849, 16.9 |
  | the first map / back | - | 0 / 0 | 0 in 126 / 0 in 127 |
  The shell's raster ahead was done at 7.9 s on the page's clock, the key at 23.8 s. The craft flown: the Azimuth
  Pathfinder to lc-4 (no cabin: the cabin views not taken). SEEN IN THE LEG'S PICTURE (legs-fl1-production-1-
  craft.png, for item A): "Choose a craft" shows the planet from orbit behind the list, NOT the Pathfinder on its
  turntable (the host's turntable: whether mid-glide or not shown is the app's / item A's to read).

- 2026-12-08, step 9 (the lead's A, B, C begun while the GPU queue held the legs): B BUILT, UNIT-PROVEN, NOT FLOWN
  (929f03d8): every transit intent carries `startView` (screens.ts `startViewFor`: the choice for a craft with
  `VehicleDef.cockpit`, 'chase' for every other), the briefing offers a craft without a cabin no OUTSIDE | CABIN
  segment and says "Outside: this craft has no cabin."; tests/unit/shell/startView.test.ts; tests/unit/shell and
  tests/unit/app/startView.test.ts 112 passed. The request's status is left open until the menu spec's hand-over
  in both choices is flown. C RESTATED ON A STAND-IN (2fb53b03): the shell lab's `&bare=<pad id>` takes a pad's
  structures away in memory; flows #27 reads the first site's second pad made bare; NOT FLOWN. A, READ NOT BUILT:
  of the 18 reds of b5-s1 (pages of 4444148d): flows #27 = C; gallery x10, legibility (day) and menu.spec's Hangar
  wait for `explode === 1` and menu.spec / settings's Graphics test get the hero 'earth' for 'turntable': THE
  SHELL LAB'S (labs/shell/main.ts frames only `presentableVehicles(defs)[0]` on its turntable, every other craft as
  'earth', while the list opens on the Pathfinder) - SPEC heap unless the lab learns the app's turntable; settings
  "Camera" for "Cabin" (a stored start view read on a craft without a cabin) - SPEC heap, and with B the briefing
  has no such choice for it; the two legibility lists (12 and 7 low-contrast texts) - NOT READ YET (product until
  shown otherwise). The pictures of the first three screens with the Pathfinder from the app: the legs' own
  picture of "Choose a craft" (j12) is the first.

- 2026-12-08, step 8: ITEM 2 PROVEN ON THE LAB (j11, class gpu, pages of e6211a2d which hold 2af7e45f: the cue by its
  transition, sh-enter; log out/scratch/first-leg/logs/j11-warm.log; traces
  out/scratch/first-leg/warm-traces/warm-{off,on,held}.json): ARM OFF 6 raster pipelines compiled after the key,
  the key's raster waits 97.6 / 57.8 / 52.5 / 11.5 ms; ARM ON (as shipped) 0 after the key, every wait after the key
  0.5 ms or less - ALL SIX COMPILED AT THE WARM-UP 8.3 s BEFORE THE KEY, where the title's raster waited 126.4,
  93.5, 58.3 ms (THE STALL MOVES TO THE TITLE'S OWN IDLE FRAMES, once a profile: said, not hidden); ARM HELD
  (opacity 0 held by a running animation) moved none. Next: the legs quiet on the production page (j12, fl1).

- 2026-12-08, step 7 (j10, class gpu, pages of b217ab55 = 4bc1fe63 the bake in parts + 99c7617b the warm at 0.001;
  log out/scratch/first-leg/logs/j10-parts-warm.log): ITEM 1 - the upload, 217 steps, EVERY DISPLAY INTERVAL OF
  LOADS 2 AND 3 16.6 TO 16.9 ms (the bake's 50 to 383 ms gone); load 1 (cold code): one 50.0 ms interval after the
  step "label atlas mips" (not after loads 2, 3: a first use on D3D11?) and the ball's occlusion 13.4 ms cold (7.3
  warm); the atlas texel for texel the main thread's (0 differing, 370,737 inked). THE BAKE IN PARTS IS NOT THE ONE
  PASS'S STREAM TO THE BYTE: digest c3d7cde1 against 0b745d42 (j9), the same 3,610,583 non-zero bytes, the same 300
  vertices against the CPU to 16 digits (mean 0.0024905710333784545, 10 flips): a few bytes differ, by how much not
  known (the one pass's stream is no longer servable: the harness serves HEAD); the shader compiler may contract a
  multiply and an add differently in the two shaders. WHETHER A PIXEL MOVES IS THE IMAGE GATE'S (its three cockpit
  views). ITEM 2 - at 0.001 five of six moved (again); the sixth (LinearGradient4 in a rounded box, 135 to 150 ms
  at the key) not; a warm root held at 0 by a running animation: NOTHING moved (Chrome rasters only what it draws).
  The picture test: a warm root styled as the shell styles it over a still page of every level: 0 bytes of the PNG
  differ. Next: j11 (the cue by its transition, sh-enter), then the legs.

- 2026-12-08, step 6: (1) THE BAKE'S GPU TIME, SECOND LOOK (j8, pages of feb274d3, record out/cockpit/upload-after-
  final.json): runs of 2,048 vertices with every ray held the display 33 to 83 ms EACH step (a dispatch's GPU time is
  no less than one vertex's work: 552 rays for the Kestrel). Cured in 4bc1fe63, THE BAKE IN PARTS: 32,768 vertices x
  ONE PART of their work a dispatch (the AO rays in runs of 48, then each window, display and flood), partial sums
  in a scratch buffer added in the one pass's order; 217 steps. The one pass's stream recorded on the pages of
  1a7de7cd (j9: 7,906,728 bytes, FNV-1a 0b745d42, 3,610,583 non-zero; against the CPU mean 0.0025, p99.5 0.002, 10
  flips in 4,800) - the parts' stream is held to it byte for byte by tests/browser/cockpit/bake.spec.ts (j10).
  The app's run l3 (pages of cc10df7f: c5123d90 + 4c9493dd + 86cac7a4, the bake still ONE dispatch a level) has
  "333 / 400 ms about 1.5 s after the key, in no script": that is this bake (the moment of l2's 500 ms).
  (2) ITEM 2's FIRST FLIGHT (j8, warmAhead.spec, three fresh browsers traced): AT OPACITY 0 WITH will-change:
  opacity CHROME RASTERS NOTHING of a warm root - 0 of the 6 raster pipelines the key compiles moved (l3's 83 and
  100 ms are these); drawn at 0.001, 5 of 6 compiled at the warm-up 8 s before the key, the key's raster waits
  105.7 / 59.3 / 54.7 ms -> 103.1 ms, the one left a linear gradient in a rounded box (the list's scroll cue, shown
  in the warm copy only where its list overflowed). 99c7617b: the warm roots at 0.001, every scroll cue on; the
  picture test now on a still page of every level (the lab's title is not frame-exact). In flight: j10.

- 2026-12-08, step 5: ITEM 3 MEASURED (tests/browser/render-core/pictureStability.spec.ts, STABILITY_SCENES=
  c-cockpit-entry, class gpu-shared, 360 consecutive frames at 2560 x 1440; logs out/scratch/first-leg/logs/
  j6-stability-before.log and j7-stability-after1.log; pictures out/screens/picture-stability/first-leg-before/ and
  first-leg-after1/):
  | per 100 frames, T > 32 | BEFORE (pages of 7daf7c5a) | AFTER (ddcfccb8, holds c7d1c31a) |
  |---|---|---|
  | blink pixels | 1,778,107 (17,781 a frame) | 99,148 (991 a frame) |
  | events / of 16 px and more / of 256 px and more | 187,548 / 17,291 / 820.6 | 36,621 / 401 / 35.6 |
  | the largest event | 2,403 px | 1,312 px |
  | T > 16: blink pixels | 3,803,668 | 654,781 |
  The heat maps (c-cockpit-entry-heat.png): before, EVERY edge of the cabin red; after, red only on the displays'
  text, the lit lamps and the window frames' bright edges, the rest yellow (16 to 32 levels) or nothing. The worst
  frames after: top1 f20 (1,312 px, a window frame's lit edge), top2 f126, top3 f292 - each prev | blink | next.
  THE CHOICE: band limit + pixel bound (shake.ts), not a shutter: the core has no motion blur and a shake-only
  blur would be the core's (a request); the band limit removes the component a 60 Hz display cannot show and the
  bound holds each turnaround to a pixel. THE FEEL: at the peak heating (ESTIMATED, not read from the run: q about 16 kPa at
  60 km and 10.1 km/s, 0.96 mm asked, a turn of about 2.2 px at 1440p and fov 70) the shake is shown at about half
  its amplitude with 7.3 and 11.9 Hz; the knob is kestrel.json maxTurnPixels (2 would
  keep twice the amplitude and more blinks) - the lead looks.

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
