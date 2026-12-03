# cold-start (round 1): what a first visitor waits for - hand-off, kept as a RUNNING STATE

Builder 1. The map this package starts from is docs/handoff/app-integration-1.md, sections 5a and 5a.1 (run c6:
the title on black at 3.66 s and 4.98 MB, the planet's first frame at 98.2 s and 283.65 MB, Play at 378.9 s and
433.86 MB; the terrain feature 278 s through its workers' pack sources).

THE LEAD'S TARGETS: (T1) the title over the live planet inside 8 s and 25 MB at 50 Mbit/s from a clean profile;
(T2) Play within 30 s and 150 MB, the rest arriving behind it, coarse first, refined in place; (T3) no step waits
for another's data without need.

## 0. STATE (read first; the newest line is the truth)

- 2026-12-03 17:00 UTC. BUILT AND COMMITTED (sections 2, 3, 5): the page's ONE READER OF PACKS and everything the
  terrain's workers do with it; the streamer's order; the cloud loader's error word; the sky's stages as a module;
  five requests (app-integration-26, sky-lighting-12, vehicle-pad-14, platform-delivery-4, atmosphere-clouds-14).
  MEASURED: the workers' pattern headless BEFORE (section 1). QUEUED BEHIND THE GPU SLOT (the ocean's batch has
  held it since 16:36): the browser batch on ranged requests (tests/browser/cold-start/ranges.spec.ts). NOT YET
  MEASURED: the workers' pattern headless AFTER, the cold start on the production build AFTER, the image gate.
  NOT MET, said first: T1, T2 and T3 are the app's order (request app-integration-26) plus the requests above;
  nothing of src/app was changed by this package, so the title is still drawn before the planet and Play still
  waits for every feature.

## 1. THE TERRAIN'S 278 SECONDS ON PACKS: THE CAUSE

What run c6 did not show (read from the code, then measured):

- THE HTTP CACHE WAS OFF FOR THE PAGE AND ON FOR THE WORKERS. tests/browser/app/coldstart.spec.ts sends
  `Network.setCacheDisabled` and the emulated link to the PAGE's session; a worker is another target. So the
  height authority's 36 merged ranges went past the browser's cache, and the eight tile workers' thousands of
  ranges into the same few pack objects (up to 256 MiB each, declared `immutable` by the stand-in as by the
  bucket) went through it.
- EVERY WORKER HAD A PACK SOURCE OF ITS OWN: its own pack list and index reads, its own resident pyramid (levels
  0..2 of the Earth and the Moon), no boot pack, and a read-only origin-private cache (the page opens the cache
  first and is its one writer: NOTHING A WORKER READ WAS EVER KEPT FOR THE NEXT VISIT).
- A worker runs one job at a time and a job's reads are merged with nobody else's: every neighbour a bake reads
  (heights for its border, the eight night-light tiles around it) is fetched again by every worker that needs it.

HEADLESS, BEFORE (out/scratch/cold-start/workerPattern.ts: the real pack source and the real height authority,
EIGHT SOURCES as the workers had them, against the bucket stand-in over data/packs in `ranges` mode, 20 ms added
to every request, no bandwidth limit; the menu's view as a job list: the Earth's levels 0..3 whole (510 tiles),
the Moon's 0..2 (126), and the Earth's levels 4..6 inside the horizon's angle from 800 km, halved per level (232):
868 jobs, each asking what tileWorker.ts `runJob` asks; no bake, no decode):

| Phase | Requests | MB received | MB asked | Reads | Seconds |
|---|---|---|---|---|---|
| The eight workers' start (index, resident pyramids, sampled discs) | 360 | 226.30 | 209.34 | 3,488 | 2.52 |
| The view's 868 jobs | 5,474 | 404.31 | 355.61 | 14,959 | 6.22 |
| Together | 5,834 | 630.6 | 564.95 | 18,447 | 8.7 |

6.3 requests a job, a request's median 52,680 bytes (p90 182 kB, largest 717 kB), at most 192 in flight at the
start (eight sources of 24 each) and 88 during the jobs. SO THE PACK SOURCE'S OWN LOGIC IS NOT THE 278 s: in Node,
with 20 ms a request, the view is resident in 8.7 s - what plain files take. WHAT IT IS, is 630 MB AND 5,834
REQUESTS for a view whose different bytes are about 130 MB (a 50 Mbit/s link needs 101 s for 630 MB: run c6 did
not see that either, the workers' requests were outside the emulated link), and whatever a browser adds to a
ranged request: section 1a.

### 1a. THE BROWSER BATCH (tests/browser/cold-start/ranges.spec.ts) - PENDING, the GPU slot

Eight workers, a job at a time, six ranges a job, into the four largest pack objects of the Earth's set, from the
stand-in: through the HTTP cache (a plain ranged fetch, what the pack source sent), past it (`cache: 'no-store'`),
and the origin-private file system in a worker (a miss, a put, a hit). out/cold-start/ranges.json.

## 2. THE CURE (what is built)

ONE READER OF PACKS FOR THE PAGE. `src/terrain/packReader.ts` (headless: the protocol, `servePackReader`,
`connectPackReader`, the factory `setPackReaderFactory` / `packReaderFor`), `src/render/terrain/packReaderWorker.ts`
(the reader as a module worker: it owns the pack source, the cache, the boot pack once handed over, 96 MiB of
recent reads) and `src/render/terrain/sharedReader.ts` (`sharedPackReader(spec)`: one reader per pack description,
started by the first that asks; importing the module installs the factory; `window.__packReaders()` returns the
readers' counters). THE SINGLE PLACES TOUCHED:

- `src/terrain/tileSource.ts` `createTileSource`: a `pack` description is answered with the installed reader's
  client (the terrain feature's main-thread source is therefore the reader's, with no change to feature.ts);
- `src/render/terrain/streamer.ts` (the constructor): each tile worker gets a port of the reader in its init
  message; `src/render/terrain/workerProtocol.ts` `WorkerInit.port`; `src/render/terrain/tileWorker.ts` `init`:
  `connectPackReader(msg.port)` instead of a source of its own;
- `src/terrain/packSource.ts`: `memoryCacheBytes` (a memory of recent reads, least recently used out first,
  entries of at most 1 MiB; default 0), `rangeCacheMode` (default 'no-store': a ranged request neither reads nor
  writes the browser's HTTP cache; whole slices are left to it), `PackSourceStats.fromMemory` and `memoryBytes`.

What one client asks in one turn travels as one message and reaches the source in one turn, so a job's
neighbouring ranges are merged as before. An error of the source is the client's error with its words; a reader
whose worker fails rejects every read (`fail`).

THE WORKERS ARE READY ON WHAT THE BOOT PACK HOLDS (tileWorker.ts `WORKER_RESIDENT_LEVEL = 0`, was 2): a bake asks
for every tile it reads itself (`BodyTerrain.tileRequests`: levels 0..its own of every layer over its widened
footprint), so what is resident in a worker changes no bake; it decided when a worker was ready (26 MB of both
bodies, 20 of them not in the boot pack).

THE STREAMER'S ORDER (streamer.ts `rank`, `setResidentLevels`): the always-resident levels first, coarse before
fine, and of each level what a view wants now before the rest; then what the views want by their own priority;
the level loaded AHEAD (level 3 of the near body: 384 tiles) LAST. Before, every one of the 636 coarse tiles of
both bodies went before the first tile under the camera, and of the coarse ones the visible went last (a
selection pass overwrote their priority with its own small one). Only the order changes: what is resident when
the feature is idle is the same set.

TESTS: tests/unit/platform/packReader.test.ts (9: byte identity through the ports; EIGHT CLIENTS ASKING FOR THE
SAME TILES COST THE NETWORK WHAT ONE COSTS; one turn, few ranges; the boot pack handed over by one client answers
all; errors; the factory; the memory's budget and order; `no-store`). tests/unit/platform/packs.test.ts and
src/terrain/tileSource.test.ts green (28), tools/dev/boundaries.test.ts green.

## 3. THE ORDER OF THE BOOT: WHAT THE TITLE'S PICTURE NEEDS, WHAT WAS DEFERRED

- THE CLOUD LAYER'S SILENT FALLBACK IS CURED: `src/render/atmosphere/coverageSource.ts` is the one place that
  tells "this body has no cloud map" (a set the listing does not name; a manifest without the map) from "the map
  could not be read" (a manifest that does not answer, a 404 included: thrown, and reported by the cloud system
  as `cloud coverage map of earth: /tiles/earth/manifest.json: HTTP 404`). tests/unit/atmosphere/
  coverageSource.test.ts (5). The map was never awaited by the feature's start: it blocks Play, not the frame.
- THE SKY IN STAGES: `src/render/sky/skyLoader.ts` (4 tests): `milkyWayStages` - coarse (256^2 and below: 349,524
  bytes a face, exactly the range the boot pack holds), colour (1024^2 and 512^2: 5.24 MB a face, 31.5 MB), detail
  (2048^2 as luminance: 16.78 MB a face, 100.7 MB) - and the two places the bytes come from (`packSkyFiles`,
  `urlSkyFiles`). NOT WIRED: feature.ts holds another builder's uncommitted work; request sky-lighting-12 has the
  thirty lines.
- THE HEIGHT AUTHORITY'S 99.66 MB before the first frame: `createTerrainProvider(..., { preload: [] })` already
  makes every body lazy (`loadBody`, `loadDisc`); the call is the app's (request app-integration-26, item 2).
- THE VEHICLE'S 95 MB: the textures are made with the materials at the feature's start, in the core's mesh store:
  not a loader this package could reorder without a stand-in for an untextured material (request vehicle-pad-14).
- THE MATERIAL SETS (29.2 MB) are still awaited by the terrain feature's start (`createBody`): an unloaded set
  would be drawn as black detail near the ground; the stand-in is the look's owner's (app-integration-26, item 3).
- WHAT THE TITLE'S PICTURE NEEDS AND ITS SIZE: PENDING (section 4's run and the headless list of the footprint).

## 4. THE NEW NUMBERS - PENDING

## 5. THE FILE SETS A DEPLOYMENT DOES NOT SERVE: THE DELIVERY EACH SHOULD HAVE

| Set | Bytes | Needed | Delivery | Client side |
|---|---|---|---|---|
| The sky's manifest, catalogue, named stars | 0.30 MB | the first frame of a night sky; not the title (EV 14) | THE BOOT PACK (they are in it) | skyLoader.ts built; wiring: sky-lighting-12 |
| The Milky Way's six faces | 134.2 MB | coarse with the first frame, the rest after Play | coarse stage (6 x 0.35 MB) in THE BOOT PACK (it is); the faces in the pack set `sky` (it exists), read by range | skyLoader.ts built; wiring: sky-lighting-12 |
| The cloud map | 38.35 MB | THE TITLE'S PICTURE | a 2048 x 1024 reduction of the same map in THE BOOT PACK (about 2.4 MB: platform-delivery-4), the full map a file of the pack set `earth` (it is), until the procedural cover replaces both | the error word built; coarse first: atmosphere-clouds-14 |
| The probe's two low-resolution albedo maps | 0.75 MB | the first frame's light | THE BOOT PACK (they are in it) | by address through the app's bridge today; sky-lighting-12, item 6 |
| The terrain's material sets | 29.2 MB (Earth 12, Moon 17) | the pad (the Earth's); the Moon's at the Moon | STATIC FILES OF THE CLIENT BUILD: a set is made with the program (`set.json` carries what the shader's uniforms read) | as today; the pack path (`packMaterialFiles`) is built and unused |
| The vehicle's textures | 95.15 MB, 69 files | the Hangar's turntable, a craft in the scene | STATIC FILES OF THE CLIENT BUILD, asked when a craft is shown, a reduced set first | vehicle-pad-14 |
| The cockpit's, the sound | 8.04, 11.01 MB | the flight; the sound at Play | STATIC FILES OF THE CLIENT BUILD (as today) | - |

THE PACKED `assets` SET IS STALE (found while wiring the material sets to it; the wiring was taken out again,
dba73f7c): packed 2026-11-12, 135.6 MB (vehicle 92.29, terrain 27.09, audio 10.99, cockpit 5.23); of its 143
terrain and vehicle files 54 differ from the client build's of today and ten of today's are not in it
(out/scratch/cold-start/stale.ts). Nothing checks a file set against its source (request platform-delivery-4).

## 6. PUBLIC API ADDED

```ts
// src/terrain/packReader.ts
interface ReaderPort { postMessage(message: unknown, transfer?: any[]): void; onmessage: ((ev: { data: any }) => void) | null }
interface PackReaderClient extends PackTileSource { stats(): PackSourceStats; readStats(): Promise<PackSourceStats>; fail(reason: string): void }
function servePackReader(source: PackTileSource, port: ReaderPort): void
function connectPackReader(port: ReaderPort, makeChannel?: () => { port1: ReaderPort; port2: ReaderPort }): PackReaderClient & { connect(): ReaderPort }
interface PackSpec { packListUrl: string; cache?: { kind: 'opfs'; maxBytes: number } | null }
function setPackReaderFactory(f: ((spec: PackSpec) => (PackReaderClient & { connect(): ReaderPort }) | null) | null): void
function packReaderFor(spec: PackSpec): (PackReaderClient & { connect(): ReaderPort }) | null
// src/terrain/packSource.ts
PackSourceOptions.memoryCacheBytes?: number; PackSourceOptions.rangeCacheMode?: 'no-store' | 'default'
PackSourceStats.fromMemory: number; PackSourceStats.memoryBytes: number; const MEMORY_ENTRY_MAX_BYTES = 1048576
// src/render/terrain/sharedReader.ts
const READER_MEMORY_BYTES = 96 * 1024 * 1024
function sharedPackReader(spec: PackSpec): (PackReaderClient & { connect(): MessagePort }) | null
function packReaderStats(): Promise<{ packListUrl: string; stats: PackSourceStats }[]>     // also window.__packReaders
// src/render/terrain/workerProtocol.ts
WorkerInit.port?: MessagePort
// src/render/terrain/materials.ts
const ASSETS_FILE_SET = 'assets'; type MaterialFiles = (setId: string, file: string) => Promise<Uint8Array>
function packMaterialFiles(source: { file(set: string, relPath: string): Promise<Uint8Array> }): MaterialFiles
function loadMaterialSet(ctx: RenderContext, setId: string, files?: MaterialFiles): Promise<MaterialSet>
// src/render/atmosphere/coverageSource.ts
function listBakedTileSets(fetchFn, tilesUrl: string): Promise<string[] | null>
function resolveCoverageMap(fetchFn, tilesUrl: string, tileset: string, mapName: string, baked: readonly string[] | null): Promise<{ url: string; global: GlobalMapManifest } | null>
// src/render/sky/skyLoader.ts
interface SkyFiles { file(path: string): Promise<Uint8Array>; range(path: string, from: number, length: number): Promise<Uint8Array> }
function packSkyFiles(source: { file; fileRange }, set?: string): SkyFiles;  function urlSkyFiles(base: string, fetchFn?): SkyFiles
function milkyWayStages(faceSize: number, mipLevels: number, limit: number, wantDetail: boolean, coarseSize?: number): MilkyWayPlan
```

## 7. HOW TO RUN

- `npx vitest run tests/unit/platform/packReader.test.ts tests/unit/atmosphere/coverageSource.test.ts tests/unit/sky/skyLoader.test.ts`
- headless, the workers' pattern: `node tools/dev/heavy.mjs --class=cpu -- npx tsx out/scratch/cold-start/workerPattern.ts 20 separate 8` (before) and `... 20 shared 8 "{\"memoryCacheBytes\":100663296}" 0` (the reader);
- the browser batch on ranged requests: `node tools/dev/heavy.mjs --class=gpu -- npx playwright test tests/browser/cold-start/ranges.spec.ts --project=functional`;
- the cold start with the reader's bytes: `STACK_NAME=fsp-cold-start node tools/dev/heavy.mjs --class=gpu -- npm run stack -- --page=build --shape=split -- npx playwright test tests/browser/cold-start/coldstart.spec.ts --project=functional`
  (THE STACK'S BUILD IS OF THE WORKING TREE, `npm run stack:client`: other builders' saved work is in it).

## 8. REQUESTS FILED

app-integration-26 (the order in src/app: one reader, lazy heights, parallel starts, Play), sky-lighting-12 (the
sky's stages wired), vehicle-pad-14 (the vehicle's textures), platform-delivery-4 (the stale `assets` set, the
reduced cloud map, the boot pack's list), atmosphere-clouds-14 (the procedural cover; coarse first until then).
