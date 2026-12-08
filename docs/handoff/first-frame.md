# first-frame: the first frame waits for its own picture alone - hand-off, kept as a RUNNING STATE

Builder of the round, 2026-12-07 (the machine's clock is UTC). Takes over the uncommitted work of the core round
(docs/handoff/core-round.md) and of the starts round (docs/handoff/starts-round.md), both cut off by the account's
spend limit. The lead's items: (0) the tree typechecks again; (1) the first frame waits for its own picture's
pipelines alone - (a) the core's wait by name, (b) the ocean's near sea begun behind the first frame (request
ocean-21), (c) whether `core.lighting` and `ocean.surface` compile one behind the other; (2) the ocean's start
off the main thread (request ocean-20); (3) fly what is unflown; (4) the map's first frame, `vfx.prepare` on the
pad, the core at warp.

## 0. STATE (read first; the newest line is the truth)

- 2026-12-07, step 1 (this commit). NOTHING OF THIS ROUND HAS RUN IN A BROWSER YET.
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
