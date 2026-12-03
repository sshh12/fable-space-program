# cold-start (round 1): what a first visitor waits for - hand-off, kept as a RUNNING STATE

Builder 1. The map this package starts from is docs/handoff/app-integration-1.md, sections 5a and 5a.1 (run c6:
the title on black at 3.66 s and 4.98 MB, the planet's first frame at 98.2 s and 283.65 MB, Play at 378.9 s and
433.86 MB; the terrain feature 278 s through its workers' pack sources).

THE LEAD'S TARGETS: (T1) the title over the live planet inside 8 s and 25 MB at 50 Mbit/s from a clean profile;
(T2) Play within 30 s and 150 MB, the rest arriving behind it, coarse first, refined in place; (T3) no step waits
for another's data without need.

## 0. STATE (read first; the newest line is the truth)

- 2026-12-03 18:50 UTC, BUILDER 2, RUNNING. BUILT AND COMMITTED: the vehicle's textures (79ac4d7f, 57479f32;
  section 9): asked for when a craft or a pad is in the scene, reduced copies first, written to the GPU in
  pieces inside a frame budget. Headless: 95.22 MB at the features' start BEFORE; AFTER nothing from the menu's
  orbit, 5.21 MB then 62.72 MB for the lunar stack, 3.31 MB then 35.43 MB for the launch complex. In the browser
  (the vehicle lab's pad scene at 50 Mbit/s): every map on screen from its reduced copy 1.5 s after the first
  request, idle on the full maps after 17 s; the longest frame's upload was 3.37 ms with the first piece size,
  the piece is now a quarter of it and the budget the terrain's 2 ms - NOT YET FLOWN with it.
  LEFT, IN ORDER: (2) the cloud map coarse first (clouds.ts, coverageSource.ts; the reduced cover is made by the
  pack tool as a DERIVED file of the pack, because the tile set's own manifest cannot name it: its contentHash
  covers `globals` and is the identity the proven bounds, the pads' record and pack-sets.json hold); (3) the
  boot pack's list and the `assets` set per build, locally; (4) the sky's thirty lines stay written out
  (request sky-lighting-12); (B, the lead's addition) `vehicle.prepare` in the frames after the lift-off
  (request app-integration-28). NOT RUN: the image gate on any of this.

- 2026-12-03 18:20 UTC, THE LAST LINE OF BUILDER 1. Every path of the package is committed; nothing of it runs.
  MET: item 1 (the terrain's 278 s: the cause found and cured, section 1a and 2; 278 s -> 22.1 s in the browser,
  5,834 requests and 630.6 MB -> 2,204 and 132.9 MB headless); the cloud loader's error word with its test; the
  delivery per file set (section 5); five requests filed.
  NOT MET, said plainly:
  - T1, T2, T3 (section 4): the planet behind the title at 58.7 s, Play at 95.1 s and 571 MB, nothing arrives
    after Play. What is left is the order in src/app (request app-integration-26: its builder has items 1, 2, 4, 5
    built and unflown; the page of 9b534e8a stops before its first frame on the menu path, the terrain feature's
    cover and rocks ask the lazy height authority) and the four other requests.
  - ITEM 4's MEASUREMENT WITH THE READER'S BYTES AND THE CACHE ON IS NOT MADE (run s1 met that stop). The numbers
    of section 4 are the app's run c7 on a build with the reader, `packcache=0`.
  - The sky's stages are a module, not wired (feature.ts was not to be touched); the vehicle's textures and the
    material sets are still read at their features' starts.
  THE IMAGE GATE (compare only, pages of 43f52f91, out/scratch/cold-start/logs/g1-image-gate.log): 28 OF 33 THE
  SAME, every view of the terrain among them (the pads, the ascents, the five LEO views, the translunar pair, the
  five lunar ones, the shoreline, the reentry, the sweeps): the workers' level 0 and the streamer's order moved no
  pixel. FIVE DIFFER, with the pixel counts of the ocean builder's own gate of 17:18 UTC to the pixel: the four
  views of the daylit sea of the ocean's running round (`parachute-descent` 459,323, `splashdown` 510,995,
  `ocean-climb-2m` 872,361, `ocean-climb-200m` 824,535) and `ascent-cloud-deck` (909 pixels by one level, in the
  plume's trail: docs/handoff/ocean.md 18.3 has it as a sighting of 2026-12-02's cluster, the lead's request
  ocean-18). NOT SHOWN BY A RUN OF MY OWN: that `ascent-cloud-deck` differed before 253dd21d (the last gate that
  had it the same is of 14:28 UTC, before the ocean's commits of 16:10 to 16:36 and before mine).
  KNOWN LIMITS: a reader whose worker dies fails the page's client (`fail`), but the tile workers' reads on their
  own ports wait for ever; a read of the network is answered after its write to the cache (0.88 ms a 100 kB put);
  the reader's memory is 96 MiB beside each worker's 96 MiB of decoded tiles.
  THE NEXT BUILDER'S FIRST THREE: (1) the cold start with the reader's bytes once the app's page starts
  (section 7's command; out/cold-start/coldstart.json); (2) request sky-lighting-12's thirty lines when feature.ts
  is free; (3) the material sets and the vehicle's textures out of the features' starts with their owners.

- 2026-12-03 17:30 UTC. THE CAUSE OF THE TERRAIN'S 278 s IS FOUND AND CURED (sections 1a and 2): the page's
  emulated link reaches its workers, and eight pack sources that shared nothing carried about 1.5 GB over it; with
  ONE reader the same view is 132.9 MB and 2,204 requests headless (630.6 MB and 5,834 before), and the terrain's
  step of the boot is 22.1 s in the app's run c7 (278 s in c6). The HTTP cache and the origin-private cache, my
  first suspects, are measured and cleared. RUNNING: this package's own cold-start run on the stack
  (out/scratch/cold-start/logs/s1-coldstart.log), then the image gate. The line below is superseded where they differ.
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
with 20 ms a request and no limit on the bytes, the view is resident in 8.7 s - what plain files take. WHAT IT
IS, is 630 MB AND 5,834 REQUESTS for a view whose different bytes are 121.6 MB.

### 1a. THE BROWSER BATCH: THE CAUSE IS THE LINK, CARRYING EVERY BYTE UP TO EIGHT TIMES

tests/browser/cold-start/ranges.spec.ts (runs b1 and b2, Chrome 158, no game page: eight workers, a job at a time,
six ranges of 30 to 180 kB a job, 1,200 requests into the four largest pack objects of the Earth's set, from the
bucket stand-in; out/cold-start/ranges.json):

| How the eight workers' 1,200 ranges (126 MB) were asked | Seconds | A request, median |
|---|---|---|
| Past the HTTP cache (`cache: 'no-store'`), twice | 0.46 to 0.73 | 16 to 25 ms |
| THROUGH THE HTTP CACHE (a plain ranged fetch: what the pack source sends) | 0.51, 0.75 | 13, 27 ms |
| UNDER THE PAGE'S EMULATED LINK (the cold-start spec's two CDP commands on the page's session) | 22.16 | 450 ms |

The origin-private file system in a worker: a miss 0.07 ms, a put of 100 kB 0.88 ms (0.34 ms each of 100 at
once), a hit 0.42 ms.

- THE HTTP CACHE IS NOT THE CAUSE (my first suspect, refuted: the option that kept ranged requests out of it was
  taken out again, 4a31b22a), AND NEITHER IS THE ORIGIN-PRIVATE CACHE (run c7 of the app's builder, `packcache=0`,
  is confounded: its build already had the reader).
- THE PAGE'S EMULATED LINK REACHES ITS WORKERS. 124 MB at 50 Mbit/s are 19.9 s; the workers took 22.2 s. The
  app's hand-off (5a.1) took the workers to be outside the link because their requests are outside the page's
  byte COUNT (they are: a worker is another target for `Network.loadingFinished`); the throttle applies to them.
- SO THE 278 s WERE BYTES: at 6.25 MB/s, 252 s of a link the terrain had to itself (123.6 to 376.2 s) are about
  1.5 GB. Eight pack sources, none sharing anything: every worker's own index and coarse pyramid, and every
  neighbour's tile once per worker whose bake reads it. (The headless list above is 630 MB for 868 jobs; the real
  view of the page asks for more tiles than that list.) "About 8 s on the dev server" was measured WITHOUT an
  emulated link: on plain files the same redundancy is hidden by the browser's HTTP cache (a tile is a URL, the
  second worker to ask is answered locally).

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
  entries of at most 1 MiB; default 0), `PackSourceStats.fromMemory` and `memoryBytes`.

HEADLESS, AFTER (the same script, the same 868 jobs, 20 ms a request: ONE source with 96 MiB of memory for the
eight, the workers at level 0; no boot pack and no origin-private cache, which would take more off):

| Phase | Requests before -> after | MB received before -> after | Seconds before -> after |
|---|---|---|---|
| The eight workers' start | 360 -> 11 | 226.30 -> 1.67 | 2.52 -> 0.40 |
| The view's 868 jobs | 5,474 -> 2,193 | 404.31 -> 131.23 (120.08 asked; the rest is merged gaps) | 6.22 -> 6.36 |
| Together | 5,834 -> 2,204 | 630.6 -> 132.9 | 8.7 -> 6.8 |
| The link's own time at 50 Mbit/s for those bytes | | | 101 s -> 21 s |

12,472 reads, 8,020 of them answered from the reader's memory; 2.5 requests a job. The view's different bytes are
121.6 MB (the memory's content with a budget of 512 MiB): WITH 96 MiB NO BYTE IS FETCHED TWICE; with 32 MiB 12 %
more (134.0 MB). IN THE BROWSER: the terrain's step of the boot, 278 s in run c6, is 22.1 s in the app's run c7
(58.7 to 80.8 s; a build of the working tree at 253dd21d's content, `packcache=0`) - about 138 MB of a 50 Mbit/s
link. Section 4 has this package's own run.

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
- WHAT THE TITLE'S PICTURE NEEDS AND ITS SIZE (headless: the footprint of the view from 800 km as a job list
  with everything else withheld - the Earth's tiles that touch the horizon's cap at levels 0 to 3 and those inside
  it at 4 (whole), 5 (half the angle) and 6 (a quarter): 290 jobs = 3 + 6 + 12 + 37 + 84 + 76 + 72; no Moon, no
  level loaded ahead; `VIEW_ONLY=1` of the script): 54.0 MB OF DIFFERENT BYTES OF TERRAIN (59.7 MB received in
  970 requests; 9.5 s of a 50 Mbit/s link), of which the boot pack holds the images of levels 0 to 2 and the
  heights of levels 0 and 1. Beside the terrain: THE CLOUD MAP (38.35 MB as baked; about 2.4 MB reduced to
  2048 x 1024), the atmosphere's tables (computed), the two low-resolution albedo maps (0.75 MB, in the boot
  pack). NOT NEEDED: the sky's faces and catalogue (EV 14: no star), the Moon, the material sets (nothing of them
  from 800 km), the vehicle's textures, the cockpit, the height authority's pyramid (the picture collides with
  nothing), the sound. SO: at full detail the title's picture is 5 MB of program + 54 MB of terrain + 38 MB of
  cloud map = 97 MB, 16 s of the link: IT DOES NOT FIT T1's 25 MB. THE FLOOR OF T1 is the planet at LEVEL 1
  (20 km a texel: what the boot pack's heights allow; level 2 needs 9.38 MB of heights that do not fit) under
  the reduced cloud map, inside 5 + 20 MB, refined in place over the next 15 s. T2's 150 MB hold the full title
  picture (97 MB) and the sound (11 MB) with 40 MB to spare, IF the app defers the rest (app-integration-26).

## 4. THE NEW NUMBERS, AGAINST T1 TO T3

MEASURED ON THE PRODUCTION BUILD WITH THE READER: THE APP'S RUN c7 (2026-12-03 17:01 UTC, the app's spec, the
stack's split shape, 50 Mbit/s and 20 ms, a clean profile; a build of the working tree that held this package's
253dd21d and the app's and the sky's uncommitted work of that minute; `packcache=0`; green, no error;
out/app-integration-1/coldstart-packcache-0.json). Megabytes are the page's own requests; the reader's are not in
them (the app's spec does not read `window.__packReaders()`; about 138 MB by the terrain step's 22.1 s of link):

| Moment | Run c6 (before) | Run c7 (the reader) | Target |
|---|---|---|---|
| The title (wordmark and status line), on black | 3.66 s, 4.98 MB | 3.58 s, 5.01 MB | - |
| THE PLANET BEHIND THE TITLE (the first frame of the scene, coarse) | 98.2 s, 283.65 MB | 58.7 s, 282.87 MB | T1: 8 s, 25 MB - NOT MET |
| The terrain feature's first view (the boot's `terrain` step) | 278.1 s | 22.1 s | - |
| PLAY | 378.9 s, 433.86 MB (+ about 1.5 GB of the workers') | 95.1 s, 433.08 MB (+ about 138 MB of the reader's) | T2: 30 s, 150 MB - NOT MET |
| After Play | nothing: everything is read before it | nothing | T3 - NOT MET |

WHERE c7's 95 s GO: they are the link. 433 MB of the page's and 138 MB of the reader's at 6.25 MB/s are 91 s. The
first frame waits for the features' starts in series with their data (the height authority's 99.66 MB to 22.5 s,
then the vehicle's 95 MB, the material sets' 29 MB, the cockpit's 8 MB); Play waits for the sky's 134.5 MB (to
93.1 s) and the cloud map's 38.35 MB (to 82.4 s), both through the app's bridge. None of it is the terrain's any
more, and all of it is the ORDER: request app-integration-26.

THIS PACKAGE'S OWN RUN (s1, tests/browser/cold-start/coldstart.spec.ts, which adds the reader's bytes to every
mark; 17:36 UTC, build add457859957250f) DID NOT REACH THE FIRST FRAME: the working tree by then held the app's
9b534e8a (request 26's items 1, 2, 4, 5: "built, not yet flown"), and its menu path stops with `frame: terrain:
body "earth" is not loaded, so heightAt has no answer for it` - a frame hook asks the lazy height authority. The
finding is in the request. THE MEASUREMENT WITH THE READER'S BYTES, AND WITH THE CACHE ON, IS THEREFORE NOT MADE:
the first thing the next builder does, once the app's page starts again (section 7 has the command).

WHAT THE TARGETS NEED, BY THE BYTES (section 3): T2 is reachable - the title's full picture is 97 MB (program 5,
terrain 54, cloud map 38) and the sound 11: 108 MB, 17 s of the link, when the app reads nothing else before Play.
T1 is NOT reachable at full detail: its floor is a level-1 planet under a reduced cloud map from a boot pack
re-listed for it (platform-delivery-4), refined in place over the next 15 s.

THE IMAGE GATE (33 checkpoints, compare only) on HEAD: see section 0's newest line.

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
