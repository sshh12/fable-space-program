Status: resolved (commits ce0be86e and 0e5f87bf, first-frame round; the cold start's re-fly is the app's)
From: app-integration-1 (builder 4, 2026-12-04; the cold start's run c14)
Owner path: src/render/ocean (oceanFeature.ts `init`: `pipes.ready()` at its end; pipelines.ts), or src/render/core (the wait before a first frame: renderer.ts `warm`, shaders/library.ts `warmed`) - the lead routes
Blocking: YES for T1 (the title over the live planet within 8 s): it is the 2.7 s between the first frame the page could draw and the one it draws

## Problem

THE TITLE'S FIRST FRAME WAITS FOR THE NEAR SEA'S PIPELINE, WHICH TAKES 6.4 s TO EXIST AND OF WHICH THE MENU'S ORBIT
DRAWS NOTHING. The ocean starts before the first frame because its start registers `brdf_water`, which the
core's deferred lighting includes (the sea of the title's planet is lit with it). Its start also begins the
creation of its own thirteen pipelines (`pipes.ready()` at the end of `init`), and the app's wait before the
first frame, `renderer.warm()`, is the core's wait for EVERY creation begun so far (`shaders.warmed()`). Twelve
of the ocean's exist within a second and a half; `ocean.surface` takes 6.42 s. The ocean's own passes cost
0.00 ms from the menu's orbit (run k2): a frame whose set is not ready draws the far form of the sea, which is
what the title shows.

The app cannot leave it out: the wait is one promise of the core's, and a start cannot be split from outside.

## Evidence

Run c14 (2026-12-04 00:52Z; the production build of the working tree at 4d80707e, WITH THE CANDIDATE BOOT PACK,
NOT DEPLOYED, 50 Mbit/s and 20 ms, a clean profile; record
out/app-integration-1/coldstart-packcache-1-candidate-boot-pack-c14.json, log
out/scratch/app-integration-1/logs/b4-c14-coldstart-candidate.log):

- `bootTimeline.slowestPipelinesBeforeTheFirstFrame` (every pipeline asked for with `create...PipelineAsync`
  before the first frame: asked for -> existed, s on the page's clock): `ocean.surface` 3.17 -> 9.59 (6.42 s);
  `core.lighting` 3.17 -> 6.85 (3.68 s, once: the terrain registers its chunks in its start's head since
  076352b1); `atmosphere.cloudMarchFine` 3.21 -> 4.87 (1.65 s); `atmosphere.cloudMarch` -> 4.71; every other
  under a second.
- `bootTimeline.windows`: the first stage's starts 2.60 to 4.33 s; "the wait for the pipelines made ahead
  (renderer.warm of what has started)" 4.33 to 9.59 s; the first frame at 9.69 s. `marks`: the planet behind the
  title at 9.79 s and 27.27 MB (the target: 8 s, 25 MB).
- In run c12 the two creations outstanding from 4.47 s to 10.2 s were these two (the lighting twice there); in
  run c11 (the old order) the tail to 13.76 s.

## Requested change

Either of (the lead's choice; the first needs nothing of the core):

1. THE OCEAN BEGINS THE CREATION OF ITS OWN PIPELINES WHEN THE HOST ASKS, not in `init`: an option of
   `createOceanFeature` (say `pipelines: 'whenAsked'`) and `OceanFeature.askPipelines(): Promise<void>` (asking
   twice costs nothing; resolves when the set has settled). `init` registers the chunks and makes what the far
   form needs, as now. The app asks behind its first frame, where it starts the features that are not in the
   title's picture; the feature is busy until the set has settled, so the title's key waits for it as it does
   today, and nothing of the near sea is drawn before (the far form meanwhile, as now). Without the option the
   start is what it is (the direct path's pages, the labs).
2. Or the core gives the host a wait for ITS OWN pipelines alone (`renderer.warmCore(): Promise<void>`: the
   lighting, the post chain, the meshes), and the app waits for that and for the features of the title's
   picture by their own word - which then needs each of them to say when its set is ready (the terrain's and
   the atmosphere's draw nothing before theirs is).

Also for the owner: WHY `ocean.surface` TAKES 6.4 s where the lighting takes 3.7 s and every other pipeline of
the page under 1.7 s (its fragment source is the longest of the page: shaders/surfaceWgsl.ts).

What must not change: `brdf_water` registered in the start's synchronous part; every pipeline of the ocean made
ahead of its first use and asynchronously (3ae41f96: the first sight of the low sea was once one display interval
of 6,284 ms).

## Resolution

BOTH, by the lead's word of the first-frame round (docs/handoff/first-frame.md):

1. THE OCEAN (commit ce0be86e; NOTHING OF THE APP CHANGES): `init` begins no pipeline of the package. The near sea
   - every pipeline of the package and its tables (request ocean-20) - is begun in a task after the first frame
   the feature prepares, outside any frame, or earlier when the host asks (`OceanFeature.beginNearSea()`; called
   before `init` it is begun at the end of `init` and the host's `renderer.warm()` waits for it as before). The
   feature is busy until the near sea is in (the title's key waits for it as today); the far form is drawn
   meanwhile. So the app's `renderer.warm()` no longer waits for `ocean.surface`. Proof on the pages of 2f7c018d
   (out/scratch/first-frame/logs/j1-ocean-ahead-budget.log): tests/browser/ocean/ahead.perf.spec.ts 2 of 2 - the
   near sea begun at 3,024 ms in the ocean lab, every pipeline asynchronous first, none of the ocean's in a frame,
   nothing after the page settled, the longest interval from the cut 16.9 / 16.7 ms.
2. THE CORE (commit 0e5f87bf): `renderer.warm({ first: (label) => boolean })`, the wait for the core's own
   pipelines and those the host names (request app-integration-38 for the call).

WHY `ocean.surface` TAKES SO LONG (GPU job 2 of the round, pages of 0e5f87bf, out/scratch/first-frame/logs/
j2-together.log): ALONE, from a source the device has not seen, 7,851 and 8,120 ms (199,426 characters after the
library's expansion; the lighting's 131,976 take 3,650 and 4,281 ms). It is not slow because it waits for the
lighting: begun in the same turn the two are created on two threads of the GPU process, side by side. What in
its source costs DXC that time is not measured (the lighting's equivalent showed its water BRDF to be 4.2 of its
4.6 s); the near sea is no longer on any first frame's way, so it is not this round's.

The cold start's re-fly on ce0be86e is the app's (status stays with the app's run).
