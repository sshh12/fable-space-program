# core-textures: the mesh store's textures under a budget of bytes a frame - hand-off, kept as a RUNNING STATE

Builder of the round, 2026-12-08 (the machine's clock is UTC). One request: docs/requests/fleet-pads-1.md (the
launch site's maps reach the GPU process whole in one frame: "THE PAGE NEVER STALLS FROM THE TITLE"). Paths:
src/render/core/mesh/{textureLoads,textures,meshSystem}.ts, src/render/core/util/gpu.ts (`MipGenerator`),
src/render/core/index.ts, tests/unit/render-core/textureLoads.test.ts, tests/browser/render-core/**.

## 0. STATE (read first; the newest line is the truth)

- 2026-12-08, step 7, THE ROUND'S END: REQUEST fleet-pads-1 RESOLVED (2746b007 the store, 49f5a2bd the budget).
  Every proof the lead named is run but the production page (the app's, section 3). NOTHING OF MINE IS RED: the
  core's perf spec is red by the post chain's tonemap + exposure line alone (0.309 ms against 0.2;
  picture-stability's own runs j5 / j5b of today read 0.25 to 0.32).
  - (b) THE FRAME'S COST, GPU job 6 (class gpu; pages of 5f50fcde, which hold every commit of the round; log
    out/scratch/core-textures/logs/j6-core-perf.log): THE MESH SYSTEM'S LINES UNCHANGED - G-buffer p99 0.183 ms
    (before 0.179 / 0.180: picture-stability j10 on e9c01435, core-support), shadows amortised 0.214 (before 0.427,
    0.173, 0.375: the line's own spread), together 0.397 of 2.0; 1.695 M triangles; CPU p50 0.73, p99 0.95 ms of
    2.0 (before 0.56 / 1.22).
  - Open, not mine to build: vehicle-pad-17 (the site's geometry in the one budget), fleet-pads-2 (the legs'
    read-out by texture: the exact call written there), RENDER_API section 10 (the lead's document).

- 2026-12-08, step 6: THE STALL, ON THE DEV SERVER, TRACED: GONE IN THIS RUN. GPU job 5 (class gpu, `LEGS_TRACE=1
  LEGS_RUN=core-textures`, tests/browser/app/legs.perf.spec.ts --project=perf; pages of eae17411, which hold every
  commit of this round; the Pathfinder to lc-4; log out/scratch/core-textures/logs/j5-legs-traced.log, record
  out/app-integration-1/legs-dev-core-textures.json, traces out/scratch/app-integration-1/traces/
  legs-core-textures-<n>.json read with out/scratch/core-textures/trace-batches.mjs).
  | | before (fleet-pads legs1, pages of bcfe10ad; the lead's line) | now (eae17411) |
  |---|---|---|
  | the interval about 1.4 s after the key | 433.4 ms at 1.42 s; tile_orm 2048 CREATED in it, 43 writes, 5.4 megapixels (~21 MiB) | NONE: no interval of 33 ms or more in the leg after 1.04 s |
  | the GPU process's longest WebGPU batch, 0 to 3 s after the key | 511 ms (l2t, before the site's geometry cure) | 9.8 ms (at 1.76 s); 5.6 to 7.9 ms at 1.2 to 1.6 s |
  | texture writes a frame | a whole 2048 map and more | at most 2 MiB: in the 33.3 ms interval at 1.04 s two frames' writes, each 2048 x 64, 64, 64, 63 rows (the fourth band cut to the room a mip level left) |
  | the leg title to "Choose a craft" | 7 of 33 ms or more, one of them 433 ms | 7 of 33 ms or more, ALL 33.3 / 33.4 ms (0.09 to 1.04 s; in six of them the heights arrived, the intake 88 to 414 waiting) |
  Other legs (not this round's): "Choose a craft" to "Choose a pad" 83.3 ms at 0.14 s (16 ms of `game.ts loop`),
  33.4 at the pad screen's first frame; the transit 50 ms at the flight screen's first frame; the map 50 ms (its
  glyph atlas). A TRACED DEV-SERVER RUN IS NO NUMBER OF THE LINE: the production page in gpu-quiet is the app's
  builder's to fly (section 3).

- 2026-12-08, step 5: THE IMAGE GATE MOVES NO PIXEL OF MINE. GPU job 4 (gpu-shared, compare only, never recorded;
  pages of feb34dd3, which hold every commit of this round to 30e3f62d; log
  out/scratch/core-textures/logs/j4-image-gate.log, pictures out/screens/core-textures/baselines): 31 OF 33 CLEAN
  (26 exact at 0 pixels, the five within tolerance - lunar-touchdown mean 0.0007). TWO DIFFER, BOTH ON THE LEAD'S
  LIST AS NOT MINE (the exposure round): leo-night (921,386 px, up to 235 levels) and leo-nadir-night (401,176 px,
  up to 118). The rest of the lead's known list compares CLEAN on these pages: the fifteen lunar-marking
  checkpoints, sweep-rails-warp and shoreline. No "ENVIRONMENT CHANGED" line. The legs traced (job 5) are running.

- 2026-12-08, step 4: THE BYTES AT REST ARE THE OLD WAY'S, IN A BROWSER. GPU job 3 (gpu-shared; pages of 109c7f98,
  which hold 49f5a2bd; log out/scratch/core-textures/logs/j3-textureProof.log): tests/browser/cold-start/
  textureProof.spec.ts 2 PASSED - 73 library textures, 810 mip levels compared against the whole image copied
  once and `MipGenerator.generate`: not shown 0, another shape 0, DIFFERING 0 (the chain made a level a frame by
  `generateLevel` is `generate`'s to the byte). The image gate (job 4) is running.

- 2026-12-08, step 3 (this commit): THE BUDGET IS 2 MiB A FRAME, DERIVED. GPU job 2 (class gpu; pages of 28909a10,
  which hold 2746b007 and the spec's 96d53ec1; log out/scratch/core-textures/logs/j2-bands.log; record
  out/core-textures/textureBands.json; traces out/scratch/core-textures/traces/bands-<bytes>.json): two of the
  site's 2048 maps (tile_orm, concrete_albedo: 42.7 MiB with their chains) on the render-core lab at 2560 x 1440,
  per budget, the GPU process's time in `HandleDawnCommands` per display frame:

  | budget | frames that wrote | GPU process a frame, idle p50 / writing p50 / p90 / max (ms) | fit: ms per MiB of bands / of mip levels | intervals of 33 ms (longest while writing) |
  |---|---|---|---|---|
  | 256 KiB | 143 | 0.97 / 1.08 / 1.23 / 4.51 | 0.40 / 0.10 | 0 of 144 (17.8 ms) |
  | 512 KiB | 78 | 0.99 / 1.12 / 1.35 / 2.59 | 0.40 / 0.07 | 0 of 79 (18.3) |
  | 1 MiB | 46 | 0.96 / 1.23 / 2.25 / 4.57 | 0.46 / 0.03 | 0 of 47 (17.3) |
  | 2 MiB | 31 | 1.07 / 1.72 / 1.92 / 3.07 | 0.44 / 0.09 | 0 of 32 (17.4) |
  | 4 MiB | 27 | 1.14 / 1.39 / 3.21 / 3.76 | 0.43 / 0.04 | 0 of 28 (17.9) |
  | 16 MiB (a map a frame) | 13 | 0.97 / 1.18 / 6.41 / 6.75 | 0.29 / 0.69 | 0 of 14 (21.4) |

  All rounds together: 1.06 ms + 0.33 ms per MiB of bands + 0.25 per MiB of mip levels (692 frames); job 1's
  256 KiB round alone fitted 0.83 ms per MiB. THE DERIVATION: the page's uploads were allowed 2 ms a frame
  (ARCHITECTURE 29); the same 2 ms of the GPU process at the dearest rate measured (0.83 ms per MiB) is 2.4 MiB:
  2 MiB, four bands of a 2048-wide map (`TEXTURE_UPLOAD_BYTES_PER_FRAME`); the held transit's figure (8 ms in the
  old unit) is 8 MiB. A mip level is counted at its texels' bytes, five to ten times what it costs the GPU
  process: conservative (a 2048 map's level 1, 4 MiB, is alone in its frame).
  FOUND: ON THE LAB A WHOLE 2048 MAP IN ONE FRAME COSTS THE GPU PROCESS UNDER 7 ms, NOT HUNDREDS: the bands' bytes
  alone do not make the legs' 430 ms interval. What else stands in it is for the legs traced (next).

- 2026-12-08, step 2 (running). GPU job 1 (class gpu; pages of 9d17b754, which hold 2746b007; log
  out/scratch/core-textures/logs/j1-bands.log): the 256 KiB round only (the spec then failed on its own count: the
  read-out keeps 64 frames, fixed in 96d53ec1). ITS NUMBERS: the GPU process's time in WebGPU batches a frame =
  1.17 ms + 0.83 ms per MiB of bands + 0.07 ms per MiB of mip levels; at 256 KiB a frame the writing frames 1.36
  ms (p50), max 1.78; no interval of 33 ms in 144 frames (longest 17.8 ms). Job 2 (all six budgets) is queued.
  Requests written: fleet-pads-2 (the read-out and the exact call, dated section), vehicle-pad-17 (the site's
  geometry in the one budget).

- 2026-12-08, step 1 (this commit). BUILT AND UNIT-PROVEN, NOT FLOWN: the store's writes in bytes, the texture
  made at the decode's end, the mip chain a level a frame, the read-out by texture, one budget with the features
  (`takeUploadBytes`). The budget is the site's 1 MiB until the GPU process's cost of a band is measured (next).
  NOT RUN YET: the measurement (class gpu), the core's perf spec, the legs traced, the texture byte proof in a
  browser, the image gate.

## 1. API (exact)

- `MeshSystem.setTextureUploadBytes(bytes: number): void` - the frame's budget (default
  `TEXTURE_UPLOAD_BYTES_PER_FRAME`, exported from '@/render/core').
- `MeshSystem.setTextureUploadBudget(ms: number): void` - KEPT, in its old unit: `ms / 2` times the default budget
  (the app's 2 -> the default, its held transit's 8 -> four times it).
- `MeshSystem.takeUploadBytes(bytes: number, label: string): boolean` - a feature's own write counted in the
  frame's one budget (true: write now, counted under `label`; false: a later frame). The store writes at the
  frame's beginning (`core.textures`, before the features' `prepare`): a feature takes what the store left.
- `MeshSystem.textureWrites(sinceMs: number): TextureUploadFrame[]` - the frames that wrote since that moment of
  the page's clock: `{ frame, at, budget, bytes, textures: TextureFrameWrite[], features: { label, bytes }[] }`,
  `TextureFrameWrite = { label ('mesh.tex.<url>'), bytes, bands, bandsLeft, mips, mipsLeft }`; the last 64 kept.
- `MeshSystem.textureUploads(): TextureUploadStats` - now `{ pieces, images, bytes, budget, maxFrameBytes,
  maxPieces, lastMs, maxMs }` (`maxPieceMs`, `maxFinishMs` are gone: no end of an image is one piece any more).
- `MipGenerator.generateLevel(texture, level): void` - one level from the one above, `generate`'s pass for it.

## 2. How to run

- `npx vitest run tests/unit/render-core/textureLoads.test.ts`
- The budget's measurement (class gpu): `node tools/dev/heavy.mjs --class=gpu -- npx playwright test
  tests/browser/render-core/textureBands.perf.spec.ts --project=perf` (`BANDS_BUDGETS=<bytes,...>`).
- The bytes at rest: `node tools/dev/heavy.mjs --class=gpu-shared -- npx playwright test
  tests/browser/cold-start/textureProof.spec.ts --project=functional`.

## 3. For the app's builder: the production page in gpu-quiet

`STACK_NAME=fsp-app-integration-1 LEGS_LINK_MBIT=50 LEGS_QUERY=packcache=1 LEGS_RUN=<run> npm run stack --
--page=build --shape=split -- node tools/dev/heavy.mjs --class=gpu-quiet -- npx playwright test
tests/browser/app/legs.perf.spec.ts --project=perf` on a build that holds 49f5a2bd. WHAT IT SHOULD SEE: in "title
to Choose a craft" no interval of hundreds of ms at 1.4 to 1.6 s (l3: 400 / 333 ms there); NO interval that
prints "N texture writes, X megapixels" (the line needs 4 megapixels; the store now writes at most 2 MiB, half a
megapixel, a frame - a 33 ms interval spanning two frames holds 1 megapixel); a texture created in an interval
is created at its decode's end, outside the frames. If an interval of hundreds of ms remains there with no writes
named, the store is not its cause: trace it (LEGS_TRACE=1, class gpu). Once fleet-pads-2 is built, each late
frame's `uploads` names what the store wrote by texture.

## 4. What a material shows while its map arrives (unchanged)

The store's neutral (the material's factor alone: white base colour, flat normal, ORM 1, white emissive) until its
reduced copy, when one is registered, is whole at every level; that copy until the full map is whole at every
level; each switch in one frame (the reference's version, then the material's bind group). No level is ever
sampled while it is written: a texture is bound only after its last mip level is made
(textureLoads.test.ts "A LEVEL IS SAMPLED ONLY WHEN IT IS WHOLE": after every frame the bound texture's every
level is read and equals the file's). WHAT CHANGES IS THE TIME TO WHOLE: a 2048 map at 2 MiB a frame is 19 frames
after its decode (level 0 in 8, level 1 alone, levels 2 to 11 a frame each), where it was one frame; a 512 copy
10 frames. At rest nothing changes (job 3, and the image gate, job 4).

## 5. Limits and what is not done

- A mip level is counted at its texels' bytes, five to ten times its measured cost in the GPU process: a 2048
  map's level 1 (4 MiB) has a frame of its own. Conservative by choice (the lead: "under the same budget").
- THE ORDER WITH THE FEATURES: the store writes at the frame's beginning; a feature that takes from the budget
  (`takeUploadBytes`) gets what the store left. The site does not take yet: request vehicle-pad-17 (with the
  order's consequence for its geometry).
- The legs' read-out by texture is the app's to build: request fleet-pads-2 (the dated section of core-textures
  has the exact call).
- docs/RENDER_API.md section 10 (the lead's document) does not list the new calls; their text is section 1 here.
- Procedural textures (`registerProceduralTexture`) are still written whole when resolved (small, a feature's own).
