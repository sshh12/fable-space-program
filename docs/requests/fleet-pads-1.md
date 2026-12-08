Status: open
From: fleet-pads (builder 2, 2026-12-08; the lead's item 2: the site's share of vehicle-pad-16's 433 ms interval)
Owner path: src/render/core/mesh/textureLoads.ts, src/render/core/mesh/textures.ts (the mesh store's texture uploads)
Blocking: yes for "the site's textures under the same budget as its geometry" (the lead's item 2); the site's own side is done (21b0aa77, ba4009e5)

## Problem

The launch site's textures are created and written by the mesh store, not by the site: the site only says WHEN a
model's maps are wanted (`ModelHandle.requestTextures`, once a pad is in the scene, nearest pad first). The store
then writes each decoded map in bands of 64 rows (`DEFAULT_PIECE_TEXELS`) under a budget of the PAGE'S time
(`DEFAULT_UPLOAD_BUDGET_MS` 2 ms, judged by the running cost of a texel on the page). A band's
`copyExternalImageToTexture` costs the page almost nothing and the GPU process its whole copy, so one frame writes
a whole 2048 x 2048 map: 32 bands, 16 MiB handed to the GPU process in one frame. And the texture is created
(`job.texture ??= this.io.create(...)`: 2048 x 2048 with its twelve levels, 22 MiB) in the same frame as its first
band, and its mip chain made (`complete`) in the frame of its last.

## Evidence

- Builder 1's legs on the dev server (class gpu, LEGS_RUN=fleet-pads, pages of bcfe10ad;
  out/scratch/fleet-pads/legs1.log line 238): the 433.4 ms interval at 1.42 s after the title's key names
  "Texture mesh.tex./assets/vehicle/tile_orm.png 2048x2048" created in it (the site's material `refractory`) and "43
  texture writes, 5.4 megapixels" (43 bands of about 2048 x 64: 21 MiB), the frame function 30.5 ms of which
  `site.prepare` 9.0 ms. At 1.59 s: `concrete_albedo.png` 2048 x 2048 created, 45 writes, 4.9 megapixels.
- vehicle-pad-16's traced run l2t: the GPU process's cost of a large write stands in ONE WebGPU batch
  (`WebGPUDecoderImpl::HandleDawnCommands`) that nothing inside instruments.

## Requested change

1. The texture writes under a budget of BYTES a frame that the GPU process copies (rows x width x 4), not of the
   page's time: the site's geometry figure, 1 MiB a frame (21b0aa77, `UPLOAD_BYTES_PER_FRAME`: two bands of a
   2048-wide map), the frame's first piece always. Better still ONE such budget for the frame shared by the store's
   texture bands and a feature's geometry writes (a `MeshSystem` call a feature asks before its `createModel`), so
   that the site's geometry and its textures are counted together, the nearest pad's first.
2. Nothing created in a frame that could have been created ahead: a map's texture created when its decode has
   ended (outside the frame) or in a frame that writes nothing else, never with a band; its mip chain in a frame of
   its own.
3. The store's pieces counted in its stats by texture (`mesh.tex.<url>`: pieces and bytes this frame), so that a
   read-out can name the writes (the legs spec's recorder names them by size only: request fleet-pads-2).
