Status: open
From: app-integration-1
Owner path: src/render/sky (the star catalogue and the Milky Way faces), src/render/atmosphere (the cloud coverage map), src/render/terrain (materials), src/audio, src/render/vehicle and src/render/cockpit (their assets), tools/pack and deploy/local (what the built page serves) - and src/app for its own part (below); the lead routes
Blocking: YES for the cold start on the production build (app-integration-1's acceptance: "bytes and seconds to the title ... ON THE PRODUCTION CLIENT BUILD"): the game does not start there at all

## Problem

THE GAME CANNOT START ON THE PAGE THE LOCAL STACK SERVES WITH `--page=build`. The built page
(`data/stack/client/<hash>/`: `index.html`, `assets/`, `defs/`, `tiles/index.json`, `gate-csp.json`) has no
tile files and no `/sky`: on the dev server both come from `tools/server/dataPlugin.ts` (`/tiles/**` from
data/tiles, `/sky/**` from data/sky); on a stack and on a deployment the tiles, the sky and the large assets
are PACKS behind the endpoint document (`/endpoints.json`: `bootPack`, and the pack list at `<api>/packs.json`;
docs/handoff/platform-delivery.md: "The client does not use the boot pack or the pack source yet
(app-integration-2 and presentation-sweep)"; "The sky and assets are packed as file sets (`sky`, `assets`):
read them with `file(set, path)`").

Seen (run c2, the stack's page of 12bc732f, real Chrome, 50 Mbit/s): the page shows its boot screen, the
program starts, and 12.9 s into the test it stops with its own word: `tile set "earth": manifest HTTP 404`
(the height authority's `createFetchTileSource('/tiles')` in src/app/game.ts). Behind that first stop stand,
by reading the code: the terrain render feature (`fetchTileSourceSpec(ctx.tilesUrl)` unless it is given
`options.tileSource`), the sky feature's `/sky/...` files, the atmosphere's `/tiles/earth/globals/cloudCoverage.png`.

## Evidence

out/scratch/app-integration-1/logs/c2-coldstart.log; `ls data/stack/client/82c6fa11550758d7`;
`tests/browser/app/coldstart.spec.ts` (it writes out/app-integration-1/coldstart-stopped.json with what the
page reached and its word when it stops).

## Requested change

1. src/app (this package's successor; not a request to others): choose the page's tile source from the
   endpoint document - `{ kind: 'pack', packListUrl: <api[0]>/packs.json, cache }` when `/endpoints.json` is
   served, `{ kind: 'fetch', baseUrl: '/tiles' }` on the dev server - hand `createTileSource(spec)` to
   `createTerrainProvider` and the same spec to `createTerrainFeature(..., { tileSource })`.
2. The features that fetch by URL what a deployment serves as packs read it through the tile source's file
   sets (`file(set, path)`, `fileRange` for the low mips): the sky's catalogue and Milky Way faces, the cloud
   coverage map, the terrain materials; and the title's picture needs only what the boot pack holds (request
   capability-settings-6 lists each item and its megabytes; deploy/boot-manifest.json says what is in the pack).
3. Until 2 is in, either the stack's `--page=build` serves `/sky` and the plain tile tree as the dev server does
   (then the cold start can be MEASURED on the production program, with the data path of the dev server), or
   the acceptance line waits for 2. The lead's word which.
