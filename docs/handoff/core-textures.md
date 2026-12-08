# core-textures: the mesh store's textures under a budget of bytes a frame - hand-off, kept as a RUNNING STATE

Builder of the round, 2026-12-08 (the machine's clock is UTC). One request: docs/requests/fleet-pads-1.md (the
launch site's maps reach the GPU process whole in one frame: "THE PAGE NEVER STALLS FROM THE TITLE"). Paths:
src/render/core/mesh/{textureLoads,textures,meshSystem}.ts, src/render/core/util/gpu.ts (`MipGenerator`),
src/render/core/index.ts, tests/unit/render-core/textureLoads.test.ts, tests/browser/render-core/**.

## 0. STATE (read first; the newest line is the truth)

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
