Status: open
From: first-frame (the render core and the ocean, 2026-12-07; the lead's item 1 on run c14)
Owner path: src/app/game.ts (the wait before the first frame: `await renderer.warm()`)
Blocking: no for T1 by itself (see 1); yes for the guard the lead asked for (the first frame waits for its own picture's pipelines alone)

## Problem

The title's first frame waited for EVERY pipeline begun before it (`renderer.warm()` is the core's wait for all of
them): in run c14 for `ocean.surface` (6.42 s), which the menu's orbit never draws. Two changes answer it, one in
the ocean (done, nothing of the app changes) and one in the core (done, the app must make one call):

1. FROM COMMIT ce0be86e THE OCEAN BEGINS NOTHING OF ITS NEAR SEA IN ITS START (request ocean-21, ocean-20): its
   pipelines and its tables (built in a worker now) are begun in a task after the first frame it prepares. Its
   start registers `brdf_water` as before and is no longer a task of 539 to 706 ms. So the app's `renderer.warm()`
   as it stands no longer waits for `ocean.surface`. THIS NEEDS NO CALL: re-fly the cold start on it.
2. FROM COMMIT 0e5f87bf THE CORE HAS THE WAIT BY NAME: `renderer.warm({ first })`. Without the option the wait is
   what it was.

## Evidence

- Run c14 (record out/app-integration-1/coldstart-packcache-1-candidate-boot-pack-c14.json):
  `slowestPipelinesBeforeTheFirstFrame` `ocean.surface` 3.17 -> 9.59 s; the first frame at 9.69 s.
- The ocean's ahead proof on the pages of 2f7c018d (holds ce0be86e; out/scratch/first-frame/logs/
  j1-ocean-ahead-budget.log): the near sea begun at 3,024 ms in the ocean lab, behind its first frame, none of it
  in a frame; 2 of 2 passed.
- tests/unit/render-core/shaderLibrary.test.ts: the three `warmedOnly` cases.

## Requested change

In src/app/game.ts, where the menu path waits before its first frame (`await renderer.warm()`), name the title
picture's pipelines by the labels of their descriptors (`<package>.<name>`):

```ts
await renderer.warm({ first: (label) => TITLE_PIPELINES.some((p) => label.startsWith(p)) });
```

with the prefixes of the packages the title's picture draws with (features.ts `titlePicture`: today `terrain.`,
`sky.`, `atmosphere.` - the ocean's part of the picture is `brdf_water` inside the core's lighting, and the core's
own pipelines are always waited for). Take the list from the boot timeline's labels, not from this note: a
pipeline the first frame needs and that is not named is built by its owner when the frame asks for it - from the
device's cache when it exists, otherwise on the spot, inside the frame.

What it does: the call resolves when the core's own pipelines exist and those the host names; every other creation
begun ahead goes on behind the first frame and is not waited for. `isIdle()` stays false while anything is being
created, so the title's key and every capture wait for everything as today.

What must not change: the direct path (`?scenario=`) keeps the plain `renderer.warm()`; a feature whose pipelines
come in a `PipelineSet` is ready as a whole, so name every label of a set or none.

THE PRICE OF 1 WITHOUT 2, MEASURED (out/scratch/first-frame/logs/j4-exact-starts.log, the ocean lab on 7fb96127):
the near sea's surface (7.9 to 8.1 s to create alone) now BEGINS AFTER THE FIRST FRAME, so the moment everything
is idle comes later - on the ocean lab 10,465 ms where it was 6,671 ms (its first frame earlier by the wait it no
longer makes). On the menu path that is the title's key, unless other starts behind the first frame are later still.
TO HAVE BOTH (the first frame not waiting for the sea, the sea created from the start beside the rest): call
`OceanFeature.beginNearSea()` where the first stage's starts begin (before or after the ocean's `addFeature`), AND
make the call of 2 without the ocean's labels. The two creations then run side by side on two threads of the GPU
process (measured: out/scratch/first-frame/logs/j2-together.log); in one pair of two the lighting took 4.8 s beside
the surface where it takes 3.7 s alone, in the other no longer - fly it and choose by the record.

Without the call of 2, `beginNearSea()` before the first frame brings the old wait back (the plain
`renderer.warm()` waits for every creation begun).

THE APP'S SIDE WHEN DONE: tell the first-frame builder (docs/handoff/first-frame.md) the run that flew it.
