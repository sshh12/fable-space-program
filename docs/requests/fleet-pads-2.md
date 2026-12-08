Status: BUILT (app-integration-1, builder 6, a7886783): `LongInterval.uploads = core.meshes.textureWrites(now - ms)` (src/app/game.ts `noteInterval`); the legs print the store's writes by texture and feature against its budget, and every texture write by its destination's label (menuDriver.ts `recordGpuMade`: `<w>x<h>x<n> <label>`); the mission spec prints the same for each phase's intervals. The interval it was asked for (the Pathfinder's first map, 33.4 ms in run q4) did not recur in run q5 (gpu-quiet, e5cc421e: 0 intervals in every leg), so it is not named.
From: fleet-pads (builder 2, 2026-12-08; the lead's item 2: every write of the site's counted and named in the legs' read-out)
Owner path: tests/browser/app/menuDriver.ts (`recordGpuMade`), tests/browser/app/legs.perf.spec.ts (`causesOf`)
Blocking: no (the read-out counts the writes; it cannot say whose they are)

## Problem

The legs' read-out of an interval says "43 texture writes, 5.4 megapixels" and not whose: `recordGpuMade` keeps a
write as its size only (`${w}x${h}x${n}`), though every texture of the page has a label (the mesh store's maps are
`mesh.tex.<url>`: the site's are `mesh.tex./assets/vehicle/<file>`).

## Evidence

out/scratch/fleet-pads/legs1.log line 238 (builder 1, dev server): "43 texture writes, 5.4 megapixels" in the
433 ms interval of vehicle-pad-16; the textures CREATED in it are named ("Texture
mesh.tex./assets/vehicle/tile_orm.png 2048x2048"), the writes are not.

## Requested change

In `recordGpuMade` keep the destination's label with each write: `writeTexture(destination, ...)` -
`destination.texture.label`; `copyExternalImageToTexture(source, destination, size)` - `destination.texture.label`
(e.g. `label: \`${dest.texture.label ?? '(no label)'} ${w}x${h}x${n}\``), and in `causesOf` print the writes by
label with their count and megapixels ("43 texture writes, 5.4 megapixels: mesh.tex./assets/vehicle/tile_orm.png
32 x 2048x64, ..."). The site's writes are then named as the site's in every read-out the legs print.

## 2026-12-08, core-textures: THE MESH STORE NAMES ITS OWN WRITES (commit 2746b007; request fleet-pads-1)

The store now keeps, for each of the last 64 frames that wrote, what it handed to the GPU, by texture - the
writes are no longer whole maps in a frame (a budget of bytes a frame, default 1 MiB: docs/handoff/core-textures.md):

```ts
core.meshes.textureWrites(sinceMs: number): TextureUploadFrame[]   // frames whose writes began at or after sinceMs (performance.now())
// TextureUploadFrame = { frame, at /* ms, the frame's upload */, budget, bytes /* store + features */,
//   textures: { label /* 'mesh.tex.<url>' */, bytes, bands, bandsLeft, mips, mipsLeft }[],
//   features: { label, bytes }[] /* a feature's geometry taken from the same budget: MeshSystem.takeUploadBytes */ }
```

THE EXACT CALL for the app (src/app/game.ts `noteInterval`, where a late frame's `LongInterval` is pushed - the
frame before the interval began at `now - ms`, and its writes are stamped inside it):

```ts
      uploads: core.meshes.textureWrites(now - ms),
```

(`LongInterval.uploads: TextureUploadFrame[]`, the type from '@/render/core'), and in the legs spec's `causesOf`:

```ts
  for (const f of l.uploads ?? []) if (f.bytes > 0) out.push(`the store wrote ${(f.bytes / 1048576).toFixed(2)} MiB (budget ${(f.budget / 1048576).toFixed(2)}): ${[...f.textures.map((t) => `${t.label} ${t.bands} bands${t.mips ? ' + a mip level' : ''} (${t.bandsLeft} bands, ${t.mipsLeft} levels left)`), ...f.features.map((x) => `${x.label} ${(x.bytes / 1048576).toFixed(2)} MiB`)].join('; ')}`);
```

The size-only line of `recordGpuMade` stays useful for writes the store does not make (the cabin's atlas, the
terrain's tiles); the label of the destination (this request's own change) still names those.
