# core-textures: the mesh store's textures under a budget of bytes a frame - hand-off, kept as a RUNNING STATE

Builder of the round, 2026-12-08 (the machine's clock is UTC). One request: docs/requests/fleet-pads-1.md (the
launch site's maps reach the GPU process whole in one frame: "THE PAGE NEVER STALLS FROM THE TITLE"). Paths:
src/render/core/mesh/{textureLoads,textures,meshSystem}.ts, src/render/core/util/gpu.ts (`MipGenerator`),
src/render/core/index.ts, tests/unit/render-core/textureLoads.test.ts, tests/browser/render-core/**.

## 0. STATE (read first; the newest line is the truth)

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
