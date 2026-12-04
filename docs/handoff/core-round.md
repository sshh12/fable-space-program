# core-round: the shared core against the cold start and the flight - hand-off, kept as a RUNNING STATE

Builder of the round, 2026-12-03/04 (the machine's clock is UTC). The lead's three items: (1) the deferred
lighting's pipeline at the cold start (requests core-11); (2) the definitions as one file in the production
build, and the stack's shell sending compressed text (request lead-18); (3) the core's own part of `render` at
warp (request app-integration-28, "The render core"). Paths: `src/render/core/**`, `src/core/defs/**`,
`labs/render-core/**`, `tests/unit/render-core/**`, `tests/browser/render-core/**`, and by the lead's word for
item 2 `tools/dev/build-client.mjs`, `tools/server/dataPlugin.ts`, `deploy/roles/shell.ts`.

## 0. STATE (read first; the newest line is the truth)

- 2026-12-04, step 1 (this commit). NOTHING OF THIS ROUND HAS RUN IN A BROWSER YET.

  NOT MET / NOT RUN, FIRST:
  1. Item 1 (c), why one lighting pipeline takes 3 to 4 s: NOT MEASURED YET. The measurement is written
     (labs/render-core/start, tests/browser/render-core/lightingStart.perf.spec.ts) and is the next GPU job.
  2. The form 'loop' of the lighting shader is a CANDIDATE BEHIND A SWITCH, OFF (`corelighting=loop`,
     `VITE_CORE_LIGHTING=loop`, `RendererOptions.lightingForm`): not flown, not judged by the image gate. The
     default form 'sites' is HEAD's shader token for token (comments and white space apart: checked by
     out/scratch/core-round/sitesIsHead.ts against `git show 8f271a23:src/render/core/lighting/deferred.ts`,
     8,492 characters equal).
  3. The image gate and the budget table on this commit: NOT RUN.
  4. Items 2 and 3: NOT BEGUN.

  BUILT (unit-tested and type-checked only):
  - (a) A REPLACED CHUNK'S NEW SOURCE BEGINS AT ONCE (src/render/core/shaders/library.ts `warm`): a
    registration wakes every warm run; an item whose chunk was replaced lets its creations go (not waited
    for, not counted in `pendingCompilations`, the result dropped when it comes) and the creation of the new
    source is begun in the same turn. It was begun when the stale one had resolved.
  - (b) THE HOST'S WORD: `CoreRenderer.stageBegins()` before a stage's first `addFeature`,
    `CoreRenderer.stageRegistered()` when every feature of the stage that replaces a default chunk has
    registered its own. Between the two, a pipeline that includes a DEFAULT (`brdf_terrain`, `brdf_regolith`,
    `brdf_water`: `CoreShaderLibrary.declareDefaults`) is only noted (`CoreShaderLibrary.hold` / `release`);
    the release begins its creation at once. `renderer.warm()` ends a stage that was not ended. Without the
    calls nothing changes for a host. The lighting has a warm line of its own (it no longer queues behind the
    core's other pipelines).
  - `createShaderLibrary` and `ShaderLibraryOptions` are exported from '@/render/core' (c4122663; asked by the
    starts builder for the map's lab).
  - The lab kit: `LabAppOptions.features` is handed the renderer's context as a third argument;
    `LabAppOptions.startFeatures` lets a page start its features its own way (side by side, with the host's
    calls).

  WHAT THE CORE NEEDS OF THE TERRAIN (one line, for its builder; request terrain-render-11 is the app's): register
  `brdf_terrain` / `brdf_regolith` in `init` BEFORE ITS FIRST AWAIT - then the app can say `stageRegistered()`
  the moment its first stage's starts have begun, and the lighting's one creation runs beside the starts.

## 1. How to run

- Unit: `npx vitest run tests/unit/render-core/shaderLibrary.test.ts tests/unit/render-core/lightingForms.test.ts
  tests/unit/render-core/pipelineSet.test.ts` (the library's follow-at-once, the hold, the forms as text).
- The measurement (class gpu): `START_LABEL=<label> node tools/dev/heavy.mjs --class=gpu -- npx playwright test
  tests/browser/render-core/lightingStart.perf.spec.ts --project=perf` - record
  out/core-round/lightingStart-<label>.json, pictures out/screens/core-round/start-*.png.
- The lab: `/labs/render-core/start/?stage=1` (its parameters are in labs/render-core/start/main.ts).
