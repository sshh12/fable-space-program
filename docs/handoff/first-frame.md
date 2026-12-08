# first-frame: the first frame waits for its own picture alone - hand-off, kept as a RUNNING STATE

Builder of the round, 2026-12-07 (the machine's clock is UTC). Takes over the uncommitted work of the core round
(docs/handoff/core-round.md) and of the starts round (docs/handoff/starts-round.md), both cut off by the account's
spend limit. The lead's items: (0) the tree typechecks again; (1) the first frame waits for its own picture's
pipelines alone - (a) the core's wait by name, (b) the ocean's near sea begun behind the first frame (request
ocean-21), (c) whether `core.lighting` and `ocean.surface` compile one behind the other; (2) the ocean's start
off the main thread (request ocean-20); (3) fly what is unflown; (4) the map's first frame, `vfx.prepare` on the
pad, the core at warp.

## 0. STATE (read first; the newest line is the truth)

- 2026-12-07, step 3.
  - ITEM 1(c) ANSWERED, GPU job 2 (class gpu; pages of 0e5f87bf; log out/scratch/first-frame/logs/j2-together.log,
    record out/core-round/lightingStart-ff-j2.json): `core.lighting` AND `ocean.surface` COMPILE SIDE BY SIDE, ON
    TWO THREADS OF THE GPU PROCESS (Dawn's `CreatePipelineAsyncEvent::InitializeImpl` of the two overlap; alone,
    one after the other, every creation ran on one thread), NOT ONE BEHIND THE OTHER: EACH IS THAT SLOW ALONE.
    From sources the device has not seen: the lighting alone 3,650 and 4,281 ms (131,976 characters), the
    surface alone 7,851 and 8,120 ms (199,426 characters); begun in the same turn lighting 4,790 + surface 9,669
    ms, and surface 7,866 + lighting 3,818 ms (some contention in one pair of two, none in the other). So the
    order of beginning does not matter; what matters is not to wait for the surface (ce0be86e). THE LIGHTING'S
    OWN TIME IS NOT CUT IN THIS ROUND: the one candidate on hand, the 'loop' form (2.4 s), moves 144 pixels in
    each view; its cost is the water's BRDF inside it (4.6 s with it, 0.41 s without: the core round's job 1).
    A candidate for a later round, judged by the image gate: the deferred lighting split by material into two
    pipelines (they would compile side by side).
  - IMAGE GATE (GPU job 3, gpu-shared, compare only, out/screens/first-frame/baselines): RUNNING.

- 2026-12-07, step 2 (the commits after ce0be86e).
  - FLOWN, GPU job 1 (class gpu; pages of 2f7c018d, which holds ce0be86e; log
    out/scratch/first-frame/logs/j1-ocean-ahead-budget.log): 3 PASSED. tests/browser/ocean/ahead.perf.spec.ts
    both: nothing created after the page settled, nothing of the ocean's in a frame, every pipeline of the
    ocean asynchronous first; the longest display interval from the cut on 16.9 ms (ocean lab) and 16.7 ms
    (integration lab), the near field active after the cut (549 / 542 patches). The ocean's GPU budget at
    1440p (ocean.perf.spec.ts): splashdown near pass p50 0.705 ms (ceiling 0.73), its ocean 0.799 (0.9); coast
    near pass 0.892 (0.94), its ocean 0.986 (1.03); LEO 0.000. In the ocean lab the near sea was begun at
    3,024 ms (behind the first frame) and its 13 pipelines built at 8,269 ms.
  - ITEM 1(a), THE CORE'S WAIT BY NAME (committed in step 2; unit-tested, NOT FLOWN): `renderer.warm({ first })`
    and `CoreShaderLibrary.warmedOnly(named)` (the predecessor's, kept and given its three cases in
    tests/unit/render-core/shaderLibrary.test.ts). THE APP MUST MAKE THE CALL: request app-integration-<n>.
  - ITEM 1(c): the lab's `__start.together(names)` and the spec's test "each alone and both begun together"
    (lightingStart.perf.spec.ts) with the GPU process's thread of every creation; the ocean's
    `debug.surfaceProbe()`. NOT RUN YET.
  - FOUND IN THE CORE ROUND'S OWN JOB 1 (it ran on 54fc4b81, after its builder was cut off; log
    out/scratch/core-round/logs/j1-lightingStart.log): the lighting alone from a fresh source 4.6 s, with the
    water's BRDF taken out of it 0.41 s (direct term out: 1.49 s; ambient out: 3.17 s; the land's and the
    regolith's out: 4.59 s); the 'loop' form 2.4 s, BUT IT MOVES 144 PIXELS (largest difference 228 levels) in
    each of three views: not a candidate under "no pixel moves". The compiler is DXC (Chrome 158, D3D12).

- 2026-12-07, step 1 (ce0be86e).
  - ITEM 0: the predecessors' diffs are saved under out/scratch/first-frame/ (`core-uncommitted.diff`,
    `ocean-uncommitted.diff`, the WIP copies `*.wip.ts`, the three new files). The tree typechecks
    (`npx tsc --noEmit -p tsconfig.json`: 0 errors).
  - ITEM 1(b) + ITEM 2, THE OCEAN (this commit; unit-tested, type-checked, NOT FLOWN):
    - `init` builds NO TABLE and begins NO PIPELINE. `brdf_water` is registered in it as before, from two numbers
      that need no table: the roughness field's mean RECORDED in the definition (`roughnessFieldMean` of
      data/defs/render/earth.ocean.json; tests/unit/ocean/tables.test.ts holds it to `fieldMean` to the bit) and
      the long-wave layer's slope variance (`longSlopeVariance`, the layer's own number to the bit). Adding the
      field MOVES THE DEFINITIONS' HASH (`hashLibrary` covers the bodies with their ocean's render file): a
      client and a server must be of commits on the same side of this one.
    - THE NEAR SEA (every pipeline of the package and its tables: the four cascades, the long-wave layer, the foam's
      lace) IS BEGUN in a task after the first frame the feature prepares (outside any frame), or earlier when the
      host asks (`OceanFeature.beginNearSea()`; before `init` it is begun at the end of `init`, and the host's
      `renderer.warm()` then waits for its pipelines as before). THE TABLES ARE BUILT IN A WORKER
      (src/render/ocean/tables.ts, tablesWorker.ts: the same functions, the same arguments, the tables to the bit,
      handed over without a copy); the page uploads them a body a task, the lace's two largest levels a task each.
    - Until the near sea is in, a frame draws the far form (the near field published inactive) and the feature is
      busy (`isIdle()`), as it was while its pipelines were being created.
    - THE BOOT'S TIMELINE CHANGES WITH THIS COMMIT: the ocean's start is no longer a task of 539 to 706 ms and the
      host's `renderer.warm()` no longer waits for `ocean.surface` (nothing of the app changes).
  - ITEM 1(a), THE CORE'S WAIT BY NAME: the predecessor's `warmedOnly` and `renderer.warm({ first })` are IN THE
    WORKING TREE, NOT COMMITTED, under review (src/render/core/renderer.ts, shaders/library.ts).
  - NOT RUN: every browser run of the round.

## 1. API of the round (exact)

- `OceanFeature.beginNearSea(): void`.
- src/render/ocean/tables.ts: `OceanTablesRequest`, `OceanTables`, `OceanTablesAnswer`,
  `buildOceanTables(request): OceanTables`, `tablesTransfer(tables): ArrayBuffer[]`.
- src/render/ocean/cascades.ts: `layerLengths(t): number[]`, `longSlopeVariance(t): number`.
- src/render/ocean/spectrum.ts: `longWaveSlopeVariance(length, params, seed, swellSlopeVariance): number`.
- `OceanTunables.roughnessFieldMean` (the definition's `roughnessFieldMean`, required).
- `OceanFft.setSpectra(cascades)`, `OceanFoamMap.setSpectrum(cascades)` (the constructors no longer take the
  cascades).

## 2. How to run

```
npx tsc --noEmit -p tsconfig.json
node tools/dev/heavy.mjs --class=cpu -- npx vitest run tests/unit/ocean tests/unit/render-core tools/dev/boundaries.test.ts
```
