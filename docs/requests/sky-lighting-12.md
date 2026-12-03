Status: open
From: cold-start (builder 1)
Owner path: src/render/sky/feature.ts (`loadSky`, `SkyFeatureOptions`, `SkyStatus`, `isIdle`) - the file holds another builder's uncommitted work that waits for the user, so cold-start did not touch it; src/render/sky/probe.ts (`loadAlbedoMap`)
Blocking: YES for T2 (Play within 150 MB: the sky alone is 134.5 MB before it reports idle) and for a deployment without the app's bridge (the sky reads `/sky/...` by address, which only the dev server serves)

## Problem

`loadSky` reads `manifest.json`, the star catalogue and the six Milky Way faces WHOLE (6 x 22.37 MB, one after the
other) by address under `ctx.skyUrl`, and the feature is not idle until the last face is in: 134.5 MB that the
title's picture does not show (EV 14: no star) and that a deployment serves only as the file set `sky` of the
packs. Run c6: the six faces 4 to 22 s each through the app's bridge; Play waits for them.

## Evidence

docs/handoff/app-integration-1.md 5a.1 (the table's first row); docs/handoff/cold-start.md section 3;
deploy/boot-manifest.json (the boot pack holds `sky/manifest.json`, `sky/stars.f32`, `sky/named-stars.json` and of
every face the range from byte 22020096: the levels of 256^2 and below, 349,524 bytes).

## Requested change

The loading is built and tested apart from the feature: src/render/sky/skyLoader.ts (tests/unit/sky/
skyLoader.test.ts). What is left is its use in `loadSky`, about thirty lines:

1. `SkyFeatureOptions.files?: SkyFiles` (default `urlSkyFiles(ctx.skyUrl)`: the dev server's plain files, a face's
   stage with a Range header). The app passes `packSkyFiles(<the page's pack reader>)` on a page that reads packs
   (request app-integration-26: `sharedPackReader(spec)` has `file` and `fileRange`), and the bridge's `/sky/` goes.
2. The manifest and the catalogue through `files.file(...)` (both are in the boot pack: no request).
3. `const plan = milkyWayStages(mw.faceSize, mw.mipLevels, limit, options.milkyWayDetail ?? true)`; create the
   colour texture as today (`plan.faceSize`, `plan.mipLevelCount`). Then per stage of `plan.stages`, in order, for
   the six faces TOGETHER (`Promise.all`: one range each; the reader merges nothing across files but asks them
   side by side): `const bytes = await files.range(mw.files[face], stage.from, stage.length)`, and
   - a colour stage: for each of `stage.mips`: `writeTexture({ texture, mipLevel: m.mipLevel, origin: [0, 0, face] },
     bytes, { offset: bytes.byteOffset + m.offset, bytesPerRow: m.size * 4, rowsPerImage: m.size }, [m.size, m.size, 1])`;
   - the `detail` stage: `rgb9e5LuminanceHalf(new Uint32Array(bytes.buffer, bytes.byteOffset + stage.luminance.offset,
     size * size))` into the r16float texture, as today.
4. AFTER THE COARSE STAGE the cube is complete from `plan.coarseMipLevel` down: bind
   `tex.createView({ dimension: 'cube', baseMipLevel: plan.coarseMipLevel })`, `rebuildSkyGroup()`,
   `probe.setMilkyWay(view, mw.luminanceScale, plan.faceSize >> plan.coarseMipLevel)`, and report it
   (`status.milkyWayStage: 'coarse' | 'colour' | 'detail'`). After the colour stage: the full view, rebuilt in
   place; after the detail stage: the detail view. Nothing is drawn wrong meanwhile: the coarse cube is the same
   sky, blurred (the shader's `textureSampleLevel` then starts at the coarse level; if a level-of-detail bias is
   computed from `milkyWayFaceSize`, feed it the size of the view's base level until the colour stage is in).
5. `isIdle()` stays "everything in" (the reference images are captured idle); the app's Play asks
   `status.milkyWayStage !== null` instead (request app-integration-26, item 4).
6. `probe.ts` `loadAlbedoMap`: the two low-resolution albedo maps (0.37 and 0.38 MB, in the boot pack) through the
   same reader (`file(<tile set>, 'globals/...')`) instead of `/tiles/<set>/...` by address.

Megabytes after it: before the first frame 0 from the network (6 x 0.35 MB, the manifest and the catalogue are the
boot pack's); the colour stage 31.5 MB and the detail stage 100.7 MB after Play.
