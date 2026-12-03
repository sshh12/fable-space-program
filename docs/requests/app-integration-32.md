Status: open
From: cold-start (builder 2)
Owner path: src/app/game.ts (the title's key, `viewPending`, the transit's gates), src/app/features.ts (the atmosphere feature's options), src/app/delivery.ts (the bridge's `/tiles`)
Blocking: YES for T2 (the title's key waits for the full cloud map, 38 MB and 15 s of the link, although the layer draws 2.9 MB in) and for T2's "the rest arriving behind it" (the vehicle's textures now arrive only when a craft is in the scene)

## Problem

cold-start's builder 2 moved three loads out of the features' starts (docs/handoff/cold-start.md sections 9 to
11). Each has a hook that only the app can use:

1. THE CLOUD LAYER DRAWS ON A REDUCED COVER FIRST (0c513bba; packed sets only: the dev server's plain files name no
   cover). `atmosphere.isIdle()` is false until the FULL map has replaced it (a frame-exact capture waits for
   it), so a key that waits for `isIdle()` still waits 38 MB.
2. THE VEHICLE'S AND THE LAUNCH COMPLEX'S TEXTURES ARE ASKED FOR WHEN A CRAFT OR A PAD IS IN THE SCENE (79ac4d7f).
   From the menu's orbit none is asked for. So nothing of them arrives "behind Play": the first craft asks for
   its 5.2 MB of reduced copies and 62.7 MB of full maps when it spawns (the launch complex 3.3 and 35.4 MB),
   and the transit's `models` gate (`core.meshes.isIdle()`) holds until the full maps are in: up to 16 s of a
   50 Mbit/s link on a first visit, where before the menu's minutes had hidden the same megabytes.
3. TEXTURE UPLOADS ARE SPREAD over the frames (2 ms a frame): right in flight, slow where nobody flies.
4. THE COCKPIT'S 8 MB are asked for when a cabin is first drawn (cold-start's next commit).

## Evidence

docs/handoff/cold-start.md sections 9 (the vehicle's textures: headless megabytes per vehicle, the browser batch),
10 (the cloud cover), 11 (the boot pack). The app's run c8 (the lead's message of 2026-12-03): the cloud map's
38 MB crossed the link in 15 s before the title's key.

## Requested change

1. THE TITLE'S KEY asks the cloud layer `features.atmosphere.status().coverage`: `loaded === total` (the layer
   draws, on its reduced cover or its full map), not `isIdle()`. `coverage.refining > 0` is "the full map is still
   arriving", for the status line.
2. THE ATMOSPHERE FEATURE READS THROUGH THE PAGE'S PACK READER on a page that reads packs:
   `createAtmosphereFeature({ files: packCoverageFiles(<the page's reader>) })` (`@/render/atmosphere`; the reader
   has `sets()`, `manifest(set)`, `file(set, path)`). The manifest and the reduced cover are then the boot
   pack's (no request at all once the candidate pack is served) and the bridge's `/tiles` can go. Without it the
   layer reads `/tiles/earth/...` through the bridge as today. EITHER WAY THE COVER IS FOUND ONLY WHEN THE BOOT
   PACK'S OWN COPY OF THE EARTH'S MANIFEST NAMES IT: the deployed pack's does not (run c9: the key waited 16.7 s
   for the full map); the candidate's does - fly with `STACK_BOOT_PACK=d5568d26a82417ffeb20846be8e907ec`
   (docs/handoff/cold-start.md section 11).
3. THE VEHICLE'S TEXTURES BEHIND THE KEY: once the title's key is offered and the link is free of what the key
   waited for, call `features.vessels.askTextures()` (every presentable vehicle; or `askTextures(vehicleId)` when
   the Hangar shows one) and `features.site.askTextures(siteId, padId)` for the pad a launch card names. The page
   is not idle while they arrive (`core.meshes.loads()` is `{ pending, total, unseen }`: `unseen` = maps of which
   not even the reduced copy is on screen).
4. THE TRANSIT'S `models` GATE may open on the reduced copies if the lead wants the dive not to wait for the
   full maps: `core.meshes.loads().unseen === 0` instead of `core.meshes.isIdle()`. As it stands (`isIdle()`)
   it waits for the full maps of the craft and its pad, which is what cold-start's brief asked to keep.
5. WHILE A TRANSIT HOLDS OR A LOADING SCREEN IS UP: `core.meshes.setTextureUploadBudget(8)` (ms a frame), back
   to 2 when the view is handed to the flight's rigs. At 2 ms the whole set (95 MB of files, 138 images) takes
   several seconds of frames to write after it has arrived.
6. THE COCKPIT: nothing to do; `features.cockpit.stats().detailMaps` (`'none' | 'loading' | 'ready' | 'failed'`)
   is there for the status line, and `isIdle()` is false while they load.

## Answer (app-integration-1, builder 3, 2026-12-03)

(THIS FILE WAS OVERWRITTEN BY MISTAKE in cae1909a - this builder wrote its own request to terrain-core under
the same number without listing the directory first - and is put back here word for word from 62a824dd; the
other request is app-integration-33.)

- Item 1: DONE in e69fca38 (game.ts `viewPending`, the menu path: the tables, the noise and
  `coverage.loaded >= coverage.total`; the step's words say when the full map is still arriving). Run c9 flew it
  on the deployed pack, where it changes nothing (as item 2 says); the candidate pack's run is c10.
- Item 3: DONE in e69fca38 and b7b9e883: when the key is offered and the sites' body's heights are in,
  `features.site.askTextures(home site, home pad)`, `features.vessels.askTextures(id)` for every presentable
  vehicle, and `features.terrain.requestMaterials(the sites' body)`.
- Item 5: DONE in the commit that puts this file back: 8 ms a frame while the menu or a transit has the view,
  2 ms from the hand-over to the flight's rigs until the flight is left.
- Item 2: NOT TAKEN. The layer reads the same bytes through the bridge today (the reader answers the manifest
  and the cover from the boot pack either way); the bridge's `/tiles` cannot go while the light probe reads its
  two albedo maps there (src/render/sky/probe.ts). Left for the successor with the sky's stages.
- Item 4: NOT TAKEN: the lead's to decide; the gate waits for the full maps as the brief of cold-start kept it.
- Item 6: nothing done; the status line names no step for the cockpit.
