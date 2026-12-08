# core-round: the shared core against the cold start and the flight - hand-off, kept as a RUNNING STATE

Builder of the round, 2026-12-03/04 (the machine's clock is UTC). The lead's three items: (1) the deferred
lighting's pipeline at the cold start (request core-11; restated by the lead on run c14: the host waits for
its first picture's pipelines alone, why `core.lighting` and `ocean.surface` take seconds); (2) the
definitions as one file in the production build, and the stack's shell sending compressed text (request
lead-18); (3) the core's own part of `render` at warp (request app-integration-28, "The render core"). Paths:
`src/render/core/**`, `src/core/defs/**`, `labs/render-core/**`, `tests/unit/render-core/**`,
`tests/browser/render-core/**`, and by the lead's word for item 2 `tools/dev/build-client.mjs`,
`tools/server/dataPlugin.ts` (+ its test), `deploy/roles/shell.ts`, `tests/unit/platform/shellEncoding.test.ts`.

## 0. STATE (read first; the newest line is the truth)

- 2026-12-07: THIS ROUND'S BUILDER WAS CUT OFF (the account's spend limit). Its uncommitted "host's wait by
  label" was finished and committed by the first-frame round (0e5f87bf: `renderer.warm({ first })`); its GPU job
  1 DID RUN after the cut (on 54fc4b81, log out/scratch/core-round/logs/j1-lightingStart.log, 4 passed) and is
  read in docs/handoff/first-frame.md and request core-11. THE RUNNING STATE IS docs/handoff/first-frame.md.

- 2026-12-04 01:10Z, step 2 (this commit). NOTHING OF THIS ROUND HAS RUN IN A BROWSER YET: GPU job 1 (the
  measurement of step 1, log out/scratch/core-round/logs/j1-lightingStart.log) waits in the GPU's line.

  NOT MET / NOT RUN, FIRST:
  1. Item 1 as the lead restated it on run c14: (a) THE HOST'S WAIT FOR ITS FIRST PICTURE'S PIPELINES ALONE
     is NOT BUILT (`renderer.warm()` still waits for every warm begun); (c) `core.lighting` and
     `ocean.surface` alone and together: NOT MEASURED (the lab creates the lighting alone, part by part; the
     sea's surface pipeline and the two together are not in it yet).
  2. The form 'loop' of the lighting shader is a CANDIDATE BEHIND A SWITCH, OFF (`corelighting=loop`,
     `VITE_CORE_LIGHTING=loop`, `RendererOptions.lightingForm`): not flown, not judged by the image gate. The
     default form 'sites' is the shader of 8f271a23 token for token (out/scratch/core-round/sitesIsHead.ts).
  3. The image gate and the budget table on this round's commits: NOT RUN.
  4. Item 2 IN A BROWSER: NOT FLOWN (the stack's page with the bundle and the compressed text is the app's
     cold start to fly, once src/app/main.ts makes the one call: request app-integration-36). Built once by
     `npm run stack:client` on the working tree (below).
  5. Item 3 (the core at warp): NOT BEGUN beyond a reading.

  BUILT, ITEM 2 (unit-tested, type-checked, the build run once):
  - THE DEFINITIONS AS ONE FILE. src/core/defs/bundle.ts: a bundle is every JSON file of a defs root, parsed,
    by its path (`{ v: 1, files }`); `bundleDefSource` answers `list()` and `read(path)` as the source it was
    built from did. The production build (tools/server/dataPlugin.ts) emits it as
    `assets/defs-<16 hex digits of the SHA-256 of its text>.json` (a hashed asset: immutable under the shell's
    rule) and names it in the built page, `<meta name="fsp-defs" content="/assets/defs-<hash>.json">`; the
    files and the index are still emitted. THE ONE CALL for the page's entry: `bundledDefinitions():
    DefSource | null` (null on a page that names none: the dev server, the labs, every headless reader -
    they read the index and the files as before). Request app-integration-36 hands it to the app.
  - THE LIBRARY AND THE DEFINITIONS' HASH: `hashLibrary` (src/core/defs/hash.ts) is canonical JSON of the
    LOADED library (refs resolved, vehicles flattened, rules completed), hashed to 64 bits; the server takes
    it of the library it loads from data/defs on disk, the client of the library it loaded. The loader is a
    function of its source's answers and the bundle gives the files' answers, so THE BUNDLE CANNOT CHANGE THE
    HASH WITHOUT CHANGING A DEFINITION. src/core/defs/bundle.test.ts: data/defs through the bundle's text and
    from the files - the two libraries equal to the value and to the order of every key, one hash, the loader's
    questions and the answers' sizes the same (235 files).
  - THE BUILD'S TEXT COMPRESSED (the lead's addition). tools/dev/build-client.mjs writes `<file>.br` (brotli
    11) and `<file>.gz` (gzip 9) beside every text file of a kilobyte or more (not the source maps, not the
    data of public/assets, which the build's file set is packed from byte for byte: 27 kB of text in all);
    deploy/roles/shell.ts sends the form a request accepts (brotli first) with `Content-Encoding`, `Vary:
    Accept-Encoding`, an ETag of that form and its length, the budgets counting the bytes sent; a form is not
    an address (`/assets/x.js.br` is 404). Nothing of deploy/local changed: `STACK_BOOT_PACK` is as it was.
  - THE BUILD OF THE WORKING TREE, once (`npm run stack:client`, data/stack/client/83e5235d790700e7, 7.7 s):
    the page names `/assets/defs-e20b87d2a9d31b4f.json`; the bundle 552,785 bytes, 88,049 as brotli (117,733
    gzip) - the 235 files and their index were 0.87 MB in 236 requests; the program's chunk 3,977,406 bytes,
    1,214,899 as brotli; the page 24,361 and 8,039; all text with forms 6.43 MB, 1.90 MB as brotli.
  - FOR THE COLD START'S RECORDS, ONE SENTENCE: from a build of this commit on the stack's shell sends text
    compressed as a production host does (brotli to Chrome), so megabytes "on the wire" are COMPRESSED bytes
    for the page, the program's chunks and the definitions (the program 1.21 MB where 3.98 MB were counted,
    the definitions 0.09 MB in one request where 0.87 MB in 236), and unchanged for everything binary (the
    boot pack, the packs, textures, sound).

  BUILT, ITEM 1 (step 1, b31ec636; unit-tested and type-checked only):
  - A REPLACED CHUNK'S NEW SOURCE BEGINS AT ONCE (src/render/core/shaders/library.ts `warm`): a registration
    wakes every warm run; an item whose chunk was replaced lets its creations go (not waited for, not counted
    in `pendingCompilations`, the result dropped when it comes) and the new source is begun in the same turn.
  - THE HOST'S WORD ABOUT DEFAULTS: `CoreRenderer.stageBegins()` before a stage's first `addFeature`,
    `stageRegistered()` when its features have registered their chunks; between the two a pipeline that
    includes a default (`brdf_terrain`, `brdf_regolith`, `brdf_water`: `CoreShaderLibrary.declareDefaults`,
    `hold`, `release`) is only noted. `renderer.warm()` ends a stage that was not ended. Without the calls no
    host changes. The lighting has a warm line of its own. (Run c14 shows the double creation gone already by
    the terrain's registration before its first await, b141ea8b: the two calls are then the guard against the
    next feature that registers late, and what lets the lighting begin before any start has ended.)
  - `createShaderLibrary`, `ShaderLibraryOptions` exported from '@/render/core' (c4122663).
  - The lab kit: `LabAppOptions.features` gets the renderer's context; `LabAppOptions.startFeatures`.

  WHAT THE CORE NEEDS OF THE TERRAIN (one line): register `brdf_terrain` / `brdf_regolith` in `init` BEFORE ITS
  FIRST AWAIT (done at b141ea8b by its builder, by the lead's line on c14).

## 1. API of the round (exact)

- `CoreRenderer.stageBegins(): void`, `CoreRenderer.stageRegistered(): void` (RENDER_API section 5).
- `CoreRenderer.lightingForm: LightingForm`, `CoreRenderer.lightingProbe(form?)`; `RendererOptions.lightingForm`;
  `LightingForm = 'sites' | 'loop'`, `LIGHTING_FORM_DEFAULT` ('sites').
- `CoreShaderLibrary.declareDefaults(names)`, `hold()`, `release()`, `holding`.
- src/core/defs/bundle.ts: `DefBundle`, `buildDefBundle(source)`, `defBundleText(bundle)`,
  `parseDefBundle(text)`, `bundleDefSource(bundle | Promise<bundle>)`, `fetchDefBundle(url)`,
  `DEF_BUNDLE_META` ('fsp-defs'), `defBundleUrl(doc?)`, `bundledDefinitions(doc?)`.
- tools/server/dataPlugin.ts: `defsBundleOf(defsRoot): { fileName, text, files }`.
- deploy/roles/shell.ts: `acceptsCoding(header, coding)`, `formToSend(file, acceptEncoding)`, `ENCODED_FORMS`.
- tools/dev/build-client.mjs prints `text: { files, bytes, brBytes, gzBytes }` in its line of JSON and keeps
  it in `.build-complete.json`.

## 2. How to run

- Unit: `npx vitest run tests/unit/render-core src/core/defs/bundle.test.ts tools/server/dataPlugin.test.ts
  tests/unit/platform/shellEncoding.test.ts tests/unit/platform/roles.test.ts`.
- The lighting's measurement (class gpu): `START_LABEL=<label> node tools/dev/heavy.mjs --class=gpu -- npx
  playwright test tests/browser/render-core/lightingStart.perf.spec.ts --project=perf` - record
  out/core-round/lightingStart-<label>.json, pictures out/screens/core-round/start-*.png.
- The lab: `/labs/render-core/start/?stage=1` (its parameters are in labs/render-core/start/main.ts).
- The stack's client: `npm run stack:client` (prints the build's directory and the text's sizes).
