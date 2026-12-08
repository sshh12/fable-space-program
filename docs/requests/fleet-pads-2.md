Status: open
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
