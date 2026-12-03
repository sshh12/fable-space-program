Status: open
From: cold-start (builder 1)
Owner path: src/app/delivery.ts (the page's pack source), src/app/game.ts (the order of the boot, `viewPending`), src/app/features.ts, tests/browser/app/coldstart.spec.ts
Blocking: YES for the lead's targets T1 (the title over the live planet in 8 s and 25 MB), T2 (Play in 30 s and 150 MB) and T3 (no step waits for another's data): what is left of them after cold-start's own changes is the order in src/app

## Problem

Run c6 (docs/handoff/app-integration-1.md 5a.1): the planet behind the title at 98.2 s and 283.65 MB, Play at 378.9 s
and 433.86 MB. cold-start has cured what is in the loaders and the pack source (docs/handoff/cold-start.md): the
page now has ONE reader of packs (a worker; the terrain feature and its eight tile workers read through it), the
workers are ready on what the boot pack holds, a view's tiles go before the level loaded ahead, the material sets
come from the packs' `assets` set. What stands between that and the targets is in src/app, four things, in the
order of what each buys:

1. THE PAGE STILL HAS A SECOND PACK SOURCE, AND IT HOLDS THE BOOT PACK AND THE CACHE'S OWNERSHIP. `resolveDelivery`
   makes its own `createPackTileSource({ packListUrl, cache: openOpfsCache(...) })` on the main thread
   (delivery.ts:298). It opens the origin-private cache first and so is its ONE writer: the reader's cache is
   read-only, and NOTHING THE TERRAIN READS IS EVER KEPT FOR THE NEXT VISIT (every tile of every session is
   downloaded again; so it was before cold-start too: the workers' caches were read-only). The boot pack is in the
   app's source only: the reader fetches from the network what the pack already holds (the Earth's albedo, masks
   and night lights of levels 0 to 2 and its masks of level 3, the Moon's albedo, both bodies' heights of levels 0
   and 1: 16.6 MB of the pack's 19.97, deploy/boot-manifest.json).
2. THE HEIGHT AUTHORITY READS 99.66 MB BEFORE THE FIRST FRAME (`createTerrainProvider(defs, deps.delivery.source)`,
   game.ts:280, awaited at :314 before the session and the features exist): levels 0 to 3 of the Earth AND the
   Moon, pinned. The menu's view collides with nothing; a flight needs the pad's disc and the body's pyramid when
   the pad is chosen.
3. THE FEATURES START ONE AFTER THE OTHER, EACH AWAITING ITS DATA (`for (const f of features.list) await
   renderer.addFeature(...)`, game.ts:459-470): the terrain's material sets (29.2 MB), the vehicle's 69 textures
   (95.15 MB), the cockpit's (8.04 MB) cross the link in series before the first frame, 3.3 s to 98 s in run c6.
4. PLAY WAITS FOR EVERY FEATURE TO BE IDLE (`viewPending`, game.ts:626-660): the sky's full Milky Way (134.5 MB),
   the Moon's material set, the level-3 tiles of the far side of the planet, the vehicle's textures - none of
   which the title's picture or the Hangar shows.

## Finding on the first build of it (cold-start, 2026-12-03 17:37 UTC; for the app's builder 3)

THE PAGE OF 9b534e8a STOPS BEFORE ITS FIRST FRAME ON THE MENU PATH (items 1, 2, 4, 5 "built, green in Node, not yet
flown"): cold-start's run s1 of tests/browser/cold-start/coldstart.spec.ts on the stack's build add457859957250f
(the working tree at 17:36, src/app clean) reached the title and then the page's own word:
`frame: terrain: body "earth" is not loaded, so heightAt has no answer for it (an unloaded body has no heights,
only its elevationRange): hold it first with loadBody("earth", slot) ...`. A frame hook asks the lazy authority
for a height in the menu's universe (item 2's warning). out/scratch/cold-start/logs/s1-coldstart.log.
WHO ASKS (the terrain render feature's synchronous queries of the authority it is handed; none asks `bodyLoaded`
first): src/render/terrain/cover.ts:1205 (`b.ground = this.provider.heightAt(...)`, the ground under each
observer, every frame) and :1028, :1153; rocks.ts:529, :487 and `rocksNear` at :455; feature.ts:421 (a pad
without `padElevation`, at the feature's start) and :1260. Either those ask `provider.bodyLoaded(id)` and draw no
cover and no rocks of a body that is not loaded (the terrain render's owner: from 800 km neither is seen), or the
menu path keeps `preload` as it was until they do. cold-start changed none of them (the look's files).

## Evidence

docs/handoff/cold-start.md sections 1 to 4 (the headless measurement of the workers' requests, the browser batch
on ranged requests, the new run of the cold-start spec). out/app-integration-1/coldstart.json (run c6).

## Requested change

1. ONE READER (delivery.ts). Replace the page's own source by a client of the page's reader:

   ```ts
   import { sharedPackReader } from '@/render/terrain/sharedReader';
   // was: const packs = createPackTileSource({ packListUrl: list.url, cache: cache ? openOpfsCache({ maxBytes: PACK_CACHE_BYTES }) : null });
   const packs = sharedPackReader({ packListUrl: list.url, cache: spec.cache })!;   // the same description the terrain feature gets: the same reader
   ```

   `packs` keeps the shape used there (`manifest`, `tile`, `file`, `fileRange`, `sets`, `addBootPack(bytes)`: the
   bytes are handed to the reader, which then answers the page AND the tile workers from them). Two differences:
   `packs.stats()` is the reader's counters as last heard, `await packs.readStats()` asks for them now (use it in
   `report()` or just before the spec reads `__delivery()`); and `openOpfsCache` is no longer opened on the main
   thread (the reader is the cache's one writer: what the terrain reads is kept for the next visit).
   `window.__packReaders()` (sharedReader.ts) returns the same counters without the app.
   The boot pack must reach the reader BEFORE the terrain feature starts its workers, or the first tiles are
   fetched from the network although the pack holds them: start `begin()` (the pack's fetch) with the boot, not
   with the first read of the height authority (today the first read is what starts it, delivery.ts:306).
2. LAZY HEIGHTS (game.ts:280). `createTerrainProvider(defs, deps.delivery.source, { preload: [] })`: no body is
   read at creation; the session's spawn already asks `loadDisc` for the pad (and with it the body's resident
   pyramid), a transit's gate already waits for `sim.terrainPending()`. What must be checked on the app's side:
   every synchronous query of the authority on a body that is not loaded THROWS `TerrainNotLoadedError` (provider.ts,
   the module comment): the menu's camera, the map and any feature that asks `heightAt` in the menu's universe must
   ask `bodyLoaded` first or hold the body (`loadBody(bodyId, 'menu')` costs the Earth's 47.9 MB: if the menu needs
   it, ask it AFTER the first frame, never before). The Moon's 50.4 MB are then read when a flight first names it.
3. THE FEATURES' STARTS IN PARALLEL, AND THE FIRST FRAME ON THE TERRAIN'S COARSE TILES. Either `await
   Promise.all(features.list.map((f) => renderer.addFeature(...)))` if the renderer's registration order allows it
   (the core's builder says), or keep the order and take the data out of the starts: the terrain feature's start
   awaits `loadMaterialSet` per body (src/render/terrain/feature.ts `createBody`; cold-start left it awaited: an
   unloaded set would be drawn as black detail near the ground - the owner of the look decides the stand-in), the
   vehicle's materials are made with every texture at the feature's start (src/render/vehicle/materials.ts through
   the core's mesh store: the vehicle's owner; request vehicle-pad-14).
4. PLAY (game.ts `viewPending`): offer the key when THE MENU'S data is in, and name the rest on the status line as
   still arriving:
   - the terrain: `features.terrain.residency(<the near body>)` reports `residentLevel >= wantedLevel` (every tile
     the view wants is resident), not `isIdle()` (which also waits for the level loaded ahead: 384 tiles of the
     whole globe, and for the Moon's);
   - the sky: its catalogue and the coarse cube (after request sky-lighting-12 the feature reports them apart from
     the full faces: `status.milkyWayStage`); not the 134.5 MB;
   - the cloud layer's map, the sound, the shaders: as today;
   - not: the vehicle's textures, the cockpit's, the Moon's materials (the Hangar and the transit have their own
     gates: `models`, `ground`).
   What is still arriving after Play (the list `busy` of the test hook already has it) belongs on the shell's
   status line in small type ("still arriving: the sky, the far side").
5. THE MEASUREMENT (tests/browser/app/coldstart.spec.ts). THE PAGE'S EMULATED LINK DOES REACH THE WORKERS
   (tests/browser/cold-start/ranges.spec.ts: eight workers' 124 MB of ranged requests in 22.2 s under the page's
   `Network.emulateNetworkConditions`, 0.7 s without): section 5a.1's "the workers' requests are outside the
   page's network emulation ... so this is not the 50 Mbit/s link" holds for the byte COUNT only, and the 278 s
   were the link (docs/handoff/cold-start.md 1a). What the spec cannot see is the workers' BYTES: add to the
   report `await page.evaluate(() => window.__packReaders?.())` and count `bytesReceived` to the megabytes of each
   mark (tests/browser/cold-start/coldstart.spec.ts does it). Run c7 (`packcache=0`) was flown on a build that
   already had the reader: its 95.1 s to Play are the reader's, not the cache's.
