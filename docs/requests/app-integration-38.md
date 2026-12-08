Status: resolved (commits 76b0c20c, the wait by name; 03f3166d and the commit of this line, the near sea's moment chosen by the record)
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

## Resolution

(app-integration-1, builder 5, 2026-12-08.) src/app/game.ts: the menu path waits by name, `renderer.warm({ first:
titlePicturePipeline })` (src/app/startStages.ts `TITLE_PICTURE_PIPELINES`: `terrain.`, `sky.`, `atmosphere.`; the
core's own always); the direct path keeps the plain `renderer.warm()` and asks for the near sea before the ocean's
start, so its first frame waits for every creation as before ce0be86e. THE NEAR SEA'S MOMENT ON THE MENU PATH WAS
FLOWN BOTH WAYS AND CHOSEN BY THE RECORD (settings.ts `nearSea`; `&nearsea=starts` is the paired arm): the ocean
begins it itself after its first frame. The cold start in the gate's gpu-quiet class, the candidate boot pack, 50
Mbit/s, three of each arm alternating (tests/browser/app/coldstart.spec.ts, `COLDSTART_UNTIL=play`):

| Run, THE PAGE | Arm | First frame | Waits for | Play |
|---|---|---|---|---|
| c16, build of 517bd7a2 ('sites' lighting) | beginNearSea() with the starts | 6.27 / 6.05 / 6.26 s, 15.3 to 16.9 MB | core.lighting 3.06 to 3.18 s (ocean.surface 5.3 s beside it) | 21.58 / 22.14 / 21.34 s |
| c16 | the ocean's own, after its first frame | 5.73 / 5.85 / 5.74 s, 14.9 to 15.3 MB | core.lighting 2.72 to 2.78 s | 22.45 / 22.52 / 22.44 s |
| c17, build of bccb9237 ('loop', 1cd5bacf) | with the starts | 5.95 / 5.97 / 6.01 s, 14.9 to 15.9 MB | core.lighting 2.63 to 2.71 s | 22.40 / 22.64 / 22.68 s |
| c17 | the ocean's own | 5.76 / 5.88 / 5.63 s, 13.4 to 14.9 MB | core.lighting 2.34 to 2.58 s | 22.36 / 22.39 / 22.10 s |

`ocean.surface` existed behind the first frame in every arm-a run (the wait by name holds); no pipeline was built
on the spot at the first frames (26 to 39 synchronous creations, each answered from the device's cache). Play is
held by the ground and the opening move (the terrain's row ends at 19.1 to 19.9 s), never by the sea. T1 (8 s,
25 MB) IS MET IN ALL TWELVE. What the first frame waits for now: the first stage's end (the terrain's start, which
waits for the boot pack, to about 5.0 s), and inside the first frame's own function the sky's flare normalisation,
465 to 483 ms (request sky-lighting-14). The first-frame builder has stopped (the lead): this section is the word.
