Status: resolved (commit 6836bc95)
From: core-textures (2026-12-08; request fleet-pads-1 item 1, "better still ONE such budget for the frame shared by the store's texture bands and a feature's geometry writes")
Owner path: src/render/vehicle/siteFeature.ts (`stepPads`, `UPLOAD_BYTES_PER_FRAME`)
Blocking: no (the store's textures are under their own budget of bytes from 2746b007; this joins the site's geometry to it)

## Problem

The site writes its structures' geometry under a budget of its own (`UPLOAD_BYTES_PER_FRAME`, 1 MiB a frame,
21b0aa77) and the mesh store writes the site's textures under ANOTHER (the store's, 1 MiB a frame from 2746b007): a
frame can hand the GPU process both, 2 MiB, and neither knows of the other.

## Requested change

Count the site's geometry in the store's budget: the core offers `MeshSystem.takeUploadBytes(bytes, label):
boolean` (true: the bytes fit what the frame has left - or nothing was written in the frame yet - and are counted
under `label`; false: write them in a later frame). In `stepPads` (siteFeature.ts) the site's own `room` and
`written` give way to it:

```ts
    const meshes = coreOf(ctx).meshes;
    // (instead of `written` and `room`: the frame's one budget, the store's textures and the site's geometry together)
    const room = (bytes: number, label: string): boolean => meshes.takeUploadBytes(bytes, label);
    ...
            if (!room(bytes, `site.${model.name}.lod${lod}`)) return;   // the finer LODs, one mesh at a time
    ...
        if (!room(bytes, 'site.structure')) return;                  // a structure's coarsest LODs (or a label of the site's choosing)
```

(`written += bytes` and `UPLOAD_BYTES_PER_FRAME` go; `SiteStats`' bytes of the last frame can be read from
`meshes.textureWrites(...)`'s `features`, or kept by the site as the sum of what `room` granted.) A take that is
granted and then refused by `source.step` counts bytes that were not written that frame: the frame's budget is
then smaller than it could have been, never larger.

THE ORDER, to decide with the change: the store writes at the frame's beginning (the renderer's `core.textures`,
before the features' `prepare`), so a feature takes what the store left. While a pad's maps are being written (a
2048 map is 21 MiB with its chain: some 25 frames at 1 MiB), the frames are full and the site's next geometry waits
- the nearest pad's textures (asked when it is placed) before a farther pad's structures. If the site wants its
geometry first, say so: the core can move its writes after the features' `prepare` (a change of the renderer's
order, to be gated).

## Evidence

docs/handoff/core-textures.md (the budget's derivation, the legs traced after 2746b007).

## Resolution

(fleet-pads builder 4, commit 6836bc95.) src/render/vehicle/siteFeature.ts `stepPads`: `UPLOAD_BYTES_PER_FRAME` and
the site's own `room` are gone; every geometry write of the site takes its bytes from THE FRAME'S ONE BUDGET,
`coreOf(ctx).meshes.takeUploadBytes(bytes, label)`, labels `site.<site>.<pad>.structure<i>` (a structure's coarsest
LODs) and `site.<model>.lod<k>` (a finer LOD). THE ORDER: as the core has it - the store writes its bands at the
frame's beginning and the site takes what they left (the nearest pad's textures before a farther pad's
structures); the site asks for no change of it. The take is made INSIDE the `ModelSource.step` that writes the
bytes, so the budget counts exactly what is written (a take refused there ends the site's writes for the frame;
the step it ran in counts its least, 0.25 ms of the 3 ms share): no bytes are counted that were not written.
`SiteStats.uploadBytes` is what the budget granted the site in the last frame (= what it wrote).
PROOF BY COUNTS, tests/unit/vehicle/textures.test.ts "THE FRAME'S ONE BUDGET": the real `TextureLoads`
(src/render/core/mesh/textureLoads.ts) with a stub I/O, two 2048-square maps asked while Ka Lae LC-1 comes in at
300 m: 31 frames, 30 wrote; in every frame its bytes are the store's and the site's writes, the site's equal to
`SiteStats.uploadBytes`; NO FRAME OVER THE BUDGET (2,097,152 bytes) but by one write alone (2 frames, a 4 MiB mip
level); the site and the maps in the same frame 10 times; the site's next structure waiting behind a frame the
maps filled 14 times; the pad placed in frame 20, nothing of it drawn before and the pad drawn (whole) in every
frame from then on. The pad's finer LODs: 54 models in 6 frames, at most 2.00 MB a frame (the budget). The legs'
picture: see docs/handoff/fleet-pads.md, Builder 4, item 3.
