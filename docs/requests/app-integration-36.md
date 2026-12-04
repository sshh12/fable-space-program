Status: open
From: core-round (the render core's and the definition library's builder of 2026-12-04; the lead's items 1 and 2 on the cold start's run c12)
Owner path: src/app (main.ts: the page's entry; game.ts: the staged start)
Blocking: yes for T1 (the title over the live planet within 8 s): both are the app's half of requests core-11 and lead-18

## Problem

The core's halves of requests core-11 (the deferred lighting created twice, one behind the other) and lead-18 (the
definitions as one file) are built. Each needs one thing of the app's entry or of its staged start, and neither
changes anything for a page that does not do it.

## 1. THE DEFINITIONS: ONE CALL IN THE ENTRY (src/app/main.ts)

```ts
import { bundledDefinitions } from '@/core/defs/bundle';

// The production page names its definitions bundle; every other page (the dev server, the labs) names none.
const definitions = bundledDefinitions() ?? definitionsAhead('/defs', ahead.issued);
```

- `bundledDefinitions(): DefSource | null` (src/core/defs/bundle.ts). On a page that names a bundle it begins
  the ONE request at the call and returns a `DefSource` over it - `list()` and `read(path)` answer from the
  bundle exactly as `fetchDefSource('/defs')` answers from the index and the files, so `loadDefs` is handed
  it as it is and `countedDefSource` counts its reads as before. On a page that names none it returns null:
  the files, as today.
- THE URL'S RULE: the production build (tools/server/dataPlugin.ts, by `npm run stack:client` and CI's build)
  writes the bundle as `assets/defs-<16 hex digits of the SHA-256 of its text>.json` - a hashed asset, immutable
  like the program's chunks - and names it in the built index.html: `<meta name="fsp-defs"
  content="/assets/defs-<hash>.json">`, as the page names its other documents (`fsp-status`, `fsp-credits`,
  `fsp-main`). `defBundleUrl()` reads it. The dev server's page and every lab have no such element. Nothing is
  preloaded by the page itself: the gate's rule (no request of the program before the gate has decided;
  tools/server/gatePlugin.ts `earlyRequests`) stands, and the entry chunk asks.
- The module imports nothing at run time (types only): it may be part of the entry chunk
  (tests/unit/app/entry.test.ts).
- THE LIBRARY AND ITS HASH ARE THE FILES': `hashLibrary` is taken of the LOADED library, and the loader is a
  function of its source's answers; src/core/defs/bundle.test.ts builds the bundle from data/defs, loads from
  it and from the files, and holds the two libraries equal to the value and to the order of every key, with one
  hash. The server reads its definitions from disk as before.
- What may wait: asking for it BEFORE the endpoint document or the boot pack is the app's order to choose (it
  is one request of about 0.1 MB compressed; `definitionsAhead`'s `after` has no counterpart here).

## 2. THE STAGE: TWO CALLS IN THE STAGED START (src/app/game.ts)

```ts
renderer.stageBegins();        // before the first stage's first start is begun (menu path)
// ... stageStarts(...) begins the first stage's starts side by side ...
renderer.stageRegistered();    // when every first-stage feature that replaces a default chunk has registered its own
```

- `CoreRenderer.stageBegins()`: from here on a pipeline that includes a default chunk of the core
  (`brdf_terrain`, `brdf_regolith`, `brdf_water`: the deferred lighting's) is only NOTED, not created.
- `CoreRenderer.stageRegistered()`: its creation begins at once, from the sources of the stage, on the
  browser's worker threads. The call does not wait; `renderer.warm()` waits for it as before, and ends a stage
  that was not ended (so a path that forgets the second call loses time, not the pipeline).
- WHEN TO SAY IT: the ocean registers `brdf_water` in the first statements of its start. The terrain registers
  `brdf_terrain` / `brdf_regolith` behind its first reads today (request terrain-render-11: before its first
  await). With that, the call belongs right behind the loop that begins the first stage's starts
  (`stageStarts`: when the last first-stage start has begun). Until then: when the terrain has registered
  (`core.shaders.chunkVersion('brdf_terrain') > 1`, and of `brdf_regolith` where the library has a Hapke
  surface), or simply leave it to `renderer.warm()`.
- A chunk registered after `stageRegistered()` still works: the pipelines that include it are created again,
  the new source at once (the stale creation is no longer waited for).
- THE DIRECT PATH (`?scenario=`: one start after the other) needs no call and draws what it drew.

## Evidence

- Unit: `npx vitest run src/core/defs/bundle.test.ts tools/server/dataPlugin.test.ts
  tests/unit/render-core/shaderLibrary.test.ts tests/unit/platform/shellEncoding.test.ts`.
- The lab that starts the terrain and the ocean as the first stage does, with the two calls and without:
  `/labs/render-core/start/?stage=1` (tests/browser/render-core/lightingStart.perf.spec.ts; its numbers are in
  docs/handoff/core-round.md when they are flown).

## Requested change

The two edits above. What must not change: a page without a bundle reads the files; the direct path's order.
