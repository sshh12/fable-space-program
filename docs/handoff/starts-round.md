# starts-round: the starts and a few frames of the effects, the map view and the ocean - hand-off, kept as a RUNNING STATE

One builder over three render features nobody else has open: THE EFFECTS (`src/render/vfx`), THE MAP VIEW's
render feature (`src/map`, its overlay renderer `src/map/gpu/overlayRenderer.ts`) and THE OCEAN
(`src/render/ocean`). The round is what the app's cold start (runs c12 / c13) and its flight measured against
their starts and a few of their frames. Requests behind it: `vfx-12`, `map-view-8`, `ocean-20` (the starts),
`app-integration-31` (the exhaust cloud that stays), `app-integration-28` (the effects' section: `vfx.prepare`
on the pad). The features' own hand-offs (`vfx.md`, `map-view.md`, `ocean.md`) point here.

## 0. STATE (read first; the newest line is the truth)

- 2026-12-07: THIS ROUND'S BUILDER WAS CUT OFF (the account's spend limit). Its uncommitted ocean work (items 3:
  the tables in a worker; the near sea begun behind the first frame) was finished and committed by the
  first-frame round (ce0be86e); the flights of items 1 and 2 (f3c7bc31, 09de34da) are that round's too. THE
  RUNNING STATE IS docs/handoff/first-frame.md. The lines below are as this round left them.

- 2026-12-04 00:55 UTC. NOTHING OF THE ROUND IS FLOWN YET, AND THE TWO STARTS BELOW ARE NOT COMMITTED ON PURPOSE.
  - IN THE GPU'S LINE (class gpu, behind cold-start's job E; log `out/scratch/starts-round/logs/j1-starts-before.log`):
    THE BEFORE - `STARTS=vfx,map,ocean STARTS_LABEL=before ... featureStarts.perf.spec.ts --project=perf`. It
    snapshots HEAD when it starts, so the two starts below stay uncommitted until its header is printed.
    Commit d174235f added to that spec (the cold-start package's; told to the lead): the three pages, EVERY
    INTERVAL OF 50 ms OR MORE IN WHICH THE DISPLAY STOOD (the page's animation frames, a loop of its own) with the
    main thread's busy time inside it, and THE GPU PROCESS'S SIDE OF THE SAME TRACE (its threads' busy time and
    longest task, its events by name) - for "the display stood 1.1 s with no long task". The map lab notes its
    feature's start (`lab.start:map`).
  - ITEM 1, THE EFFECTS' START - IN THE WORKING TREE, NOT COMMITTED, NOT FLOWN (typecheck OK; `tests/unit/vfx`
    137 of 137). All 26 pipelines are added to ONE `PipelineSet` (`VfxCommon.pipes`, common.ts) by the classes'
    constructors and created from the end of `init` on, ahead and asynchronously (`common.start()`); the two
    noise volumes are generated when the pipelines exist (noise.ts `generate`; the first frame with the
    pipelines generates them itself if the continuation has not run). A frame asks `common.drawable()` once, in
    `prepare`; when it does not hold the frame DRAWS, LIGHTS AND COMPUTES NOTHING of the effects (every hook
    returns) and `isIdle()` is false (`common.settled()`). `VfxDebug.restartPipelines(append?)` registers the
    shared chunk again (the start's spec: frames beside the creation; a line that does not compile).
    `vfx.plume.slice` (a debug read-out of the tests) is still made on its first use, outside a start.
  - ITEM 2, THE MAP'S START - IN THE WORKING TREE, NOT COMMITTED, NOT FLOWN (typecheck OK). The overlay's four
    pipelines through a `PipelineSet` of the feature (mapView.ts), explicit layouts for the icons and the glyphs
    (they were 'auto'), bind groups from the layouts; a frame draws the overlay only when `pipes.ready()`;
    `isIdle()` is `pipes.settled()`; `MapViewApi.stats().drawn`. `MapViewOptions.pipelineHost` (default
    `coreOf(ctx)`): the map lab has no renderer and makes the core's shader library itself - from the module's
    own path until the core's index exports `createShaderLibrary` (ASKED OF THE LEAD, one line). The lab awaits
    the library's `warmed()` before its first frame, as the lab kit awaits the renderer's; `?ahead=frames` runs
    the frames beside the creation and `__mapLab.startLog()` says what each drew.
  - ITEM 3, THE OCEAN'S 539 ms TASK - MEASURED HEADLESS ONLY (`out/scratch/starts-round/oceanInit.ts`, cold
    code): the four cascade spectra 17 to 20 ms each, the long-wave layer 21 ms, `fieldMean` 94 ms (57,600
    evaluations of the roughness field), `buildFarWaves` 0.2 ms: 185 ms of the 539. The rest is the trace's to
    say (the job above). `brdf_water` is built from `fieldMean` and from the long-wave layer's slope variance,
    so those two are what the start's first synchronous part needs; the four cascades are not.
  - ITEMS 4 AND 5: NOT STARTED. Read so far: while a frame has no focus vessel `particles.prepare` is not called
    and `particles.compute` runs again with the last frame's births (the cloud stands frozen); the smoke's box
    is kept.
- WHO WAS TOLD WHAT: the lead - the spec's additions (d174235f), the export asked of the core.

## 1. How to run

```
npm run typecheck:paths -- src/render/vfx src/map src/render/ocean labs/vfx labs/map-view labs/ocean
node tools/dev/heavy.mjs --class=cpu -- npx vitest run tests/unit/vfx tests/unit/ocean tests/unit/map-view tools/dev/boundaries.test.ts
STARTS=vfx,map,ocean STARTS_LABEL=<label> node tools/dev/heavy.mjs --class=gpu -- npx playwright test tests/browser/cold-start/featureStarts.perf.spec.ts --project=perf
node tools/dev/heavy.mjs --class=cpu -- npx tsx out/scratch/starts-round/oceanInit.ts
```
