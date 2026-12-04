Status: open
From: app-integration-1 (builder 4, 2026-12-03; the lead's routing of the cold start's run c12)
Owner path: src/render/terrain/feature.ts (`init`: where the two BRDF chunks are registered; where the pipeline set's creation begins; what of the start reads through the reader)
Blocking: yes for T1 (the title over the live planet within 8 s: 10.28 s in run c12, with the candidate boot pack, not deployed)

## Problem

THE TERRAIN'S START IS THE LAST OF THE TITLE'S PICTURE TO BEGIN ITS GPU WORK, AND THE CORE'S LIGHTING PIPELINE IS
CREATED TWICE BECAUSE OF WHERE THE START REGISTERS ITS CHUNKS. Since abed7a6f the app starts terrain, ocean, sky and
atmosphere side by side before the first frame, and only the terrain's start waits for the boot pack (its reads
go to the page's reader directly; the app's factory of the height authority answers when the pack is with the
reader, and the feature asks for the authority before anything else). Three things in the start then cost the
first frame:

1. `brdf_terrain` and `brdf_regolith` ARE REGISTERED BEHIND TWO AWAITS (the authority, then `listTileSets`). The
   core warms its deferred lighting pipeline, which includes both, when the FIRST feature's start ends - the
   ocean's, 0.55 s after the starts begin - on the core's default chunks; the terrain replaces them a second or
   more later, and the lighting is created again (the core's library begins the new source only when the stale
   creation has resolved: that half is the core's, request core-11).
2. THE CREATION OF THE TERRAIN'S OWN PIPELINES BEGINS AT THE END OF THE START (`pipes.ready()` after the bodies,
   the rocks and the cover: step `pipelinesBegun`), 2.8 s after the start began in c12, 1.2 s after its first
   read: they compile while nothing else of the start waits for them only from there on.
3. THE START'S OWN STEPS ON A 50 Mbit/s LINK: the Earth's material set 0.54 s (`body.earth.set`), the Moon's
   colour map 0.32 s (`body.moon.colour`), the root tiles 0.32 s.

## Evidence

Run c12 (2026-12-04 00:14Z; the production build of the tree at d5190506, 50 Mbit/s and 20 ms, a clean profile;
record out/app-integration-1/coldstart-packcache-1-candidate-boot-pack-c12.json, log
out/scratch/app-integration-1/logs/b4-c12-c13-coldstart.log):

- `bootTimeline.steps` (the feature's own measures `terrain.init.*`, s on the page's clock): provider 2.41 to
  3.99 (the wait for the boot pack: the app's, being cut - the entry asks for the pack beside the program since
  6e79b367); tileSets 3.99 to 4.04 (THE CHUNKS ARE REGISTERED HERE, 1.63 s after the start began and 1.08 s after
  the ocean's start ended at 2.96); body.earth 4.07 to 4.73 (set 0.54); body.moon 4.73 to 5.11 (colour 0.32);
  rocks, cover to 5.20; `pipelinesBegun` at 5.20; roots to 5.53.
- `bootTimeline.compilationsOverTime` ([s, created, outstanding]): 121/2 at 4.47, 137/7 at 5.27 (the terrain's
  set begun), 137/2 at 5.77 (the terrain's own exist half a second later), 139/2 at 7.06 (two more begun: the
  lighting on the terrain's chunks), 139/0 at 10.2. The first frame is at 10.18 s; `renderer.warm()` waited 5.53
  to 10.11 s.
- Run c13 (the deploy manifest's boot pack, 19.97 MB): the provider's wait 3.52 s, the chunks registered at
  6.08 s, the first frame at 9.99 s.
- From the next cold start on the record lists every pipeline created asynchronously with the moment it was asked
  for and the moment it existed (`bootTimeline.slowestPipelinesBeforeTheFirstFrame`): the labels of the two that
  are outstanding from 4.47 s on.

## Requested change

1. Register `brdf_regolith` and `brdf_terrain` BEFORE THE FIRST AWAIT of `init` - from the definitions (a body
   with terrain and a surface of that kind is defined), not from the sets the source serves: the chunk is the
   package's version of the BRDF whether or not a body of its kind is drawn on this page. Then every feature of
   the first stage has registered its chunks when the first start ends, and the lighting is created once.
2. Begin the creation of the pipelines that need no body's data (the G-buffer, the water, the shadow) as soon as
   they are added, not after the bodies, the rocks and the cover (a second `ready()` after those are added
   follows them: the set's own rule).
3. What the app's side needs to know to stop holding the WHOLE start for the boot pack: which of the start's
   steps read through the reader (`listTileSets`, the manifests, the material set, the colour map, the root
   tiles) - if the feature took the reader's readiness as an option (`TerrainFeatureOptions.readerReady:
   Promise<void>`, awaited in front of its first read), its streamer, buffers, noise volume, layouts and
   pipelines would be made beside the pack's download. Until then the app's factory of the authority is the
   gate (src/app/features.ts `readerReady`).

What must not change: nothing of the terrain is drawn before its set is ready; the feature is busy until then.

## Resolution (in code; the request stays open until the cold start has re-flown on it)

terrain-render, second round, 2026-12-04, commits **076352b1** (points 1 and 2) and **b141ea8b** (point 3);
docs/handoff/terrain-render.md section 16.2b. Headless: 214 of 214 in 18 files, typecheck:paths OK. In a
browser: the terrain's start spec and the image gate on these two commits are queued, not yet flown.

1. `brdf_regolith` and `brdf_terrain` are registered in the synchronous head of `init` (`begin()` in
   feature.ts), from the definitions: a body with terrain and a surface of that kind is defined.
2. EVERY pipeline of the package begins in the same head, not only the three that need no body's data: the
   rock field's two and the ground cover's three as well (their layouts and pipelines need no data either:
   `RockRenderer.pipelines`, `CoverRenderer.pipelines`), then one `ready()`. The start's first measure is
   `terrain.init.pipelinesBegun`.
3. `TerrainFeatureOptions.readerReady: Promise<void>`, awaited in front of the start's first read through
   the reader. THE APP NEED NOT CHANGE TO GET THE EFFECT: the feature asks its factory for the authority at
   its first step and waits for the answer at that same place, so today's factory
   (`readerReady.then(() => terrain)`) no longer holds the rest of the start. With the option passed
   (`createTerrainFeature(ctx, () => deps.terrain, { tileSource, readerReady: deps.readerReady })`) the
   factory can answer at once.
   - Beside the wait: the chunks and the pipelines; the pools, the four mip pipelines and the tile workers
     (their script loads; they are told what to read behind the wait); the buffers and meshes; the list of
     the sets; THE MATERIAL SETS of the bodies the source serves (`body.earth.set`, 0.54 s in c12, is no
     longer on the path behind the pack); the noise volume; the rock and cover meshes.
   - Behind it: the manifests, the colour maps of both bodies (asked together: `body.moon.colour` no longer
     waits for the Earth's body), the workers' first reads, the root tiles.
   - WHICH STEPS READ THROUGH THE READER: the manifests, the colour maps, the workers' start (level 0 of each
     body and the manifests) and every tile. NOT through the reader: `listTileSets` (the page's own request
     for the pack list, `cache: 'no-cache'` - in the app a second, conditional request for a document the
     entry already has; it is asked at the start's first step now), the material sets and the leaf atlas
     (plain files under `<assetsUrl>/terrain/<set>/`).

What did not change: nothing of the terrain is drawn before its pipelines and its root tiles are there, and
`isIdle()` is false until the set has settled.
