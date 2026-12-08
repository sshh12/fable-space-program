Status: resolved (commit ce0be86e, first-frame round; the ocean's own proof flew on 2f7c018d - the cold start's re-fly is the app's)
From: app-integration-1 (builder 4, 2026-12-03; the lead's routing of the cold start's run c12)
Owner path: src/render/ocean/oceanFeature.ts (`init`)
Blocking: yes for T1 (the title over the live planet within 8 s) and for T3 (nothing waits without need): the start holds the main thread, and with it the two starts behind it, for half a second

## Problem

THE OCEAN'S START IS ONE TASK OF 539 ms. `init` is synchronous: for every body with an ocean it builds the wave
cascades and their spectra (`buildCascades`, the far waves, the variances) before it registers its chunks and
adds its pipelines. The ocean starts before the first frame - it is in the title's picture by its chunk
(`brdf_water`, which the core's deferred lighting includes) - side by side with the terrain, the sky and the
atmosphere; while its start holds the thread, the sky's and the atmosphere's starts and the creation of their
pipelines wait behind it, and so does every continuation of the terrain's start.

(Run c10's and c11's records booked this task to the terrain's window - "the terrain's one task of 1,136 ms",
"of 590 ms": a long task is booked to the window it began in, and the starts ran one after the other in one
chain of promise jobs. On the staged start the windows are apart.)

## Evidence

Run c12 (2026-12-04 00:14Z; the production build of the tree at d5190506, 50 Mbit/s, a clean profile; record
out/app-integration-1/coldstart-packcache-1-candidate-boot-pack-c12.json, log
out/scratch/app-integration-1/logs/b4-c12-c13-coldstart.log), `bootTimeline.windows`:

- "start of ocean [before the first frame]" 2.42 to 2.96 s (0.54 s), 13 shader modules, 13 pipelines asked for
  asynchronously at its end;
- "THE STARTS BEFORE THE FIRST FRAME": 1 long task, 539 ms (c13: 538 ms; c11: 590 ms);
- "start of sky" begins at 2.98 s and "start of atmosphere" at 3.00 s although the app began them a turn of the
  event loop after the ocean's (src/app/stagedStart.ts): they waited for the thread.

## Requested change

The start gives the thread away between pieces of its own work (the terrain's start does since 08a26929: 8 ms at
a time), or the spectra are built in a worker, or - what the title needs - the chunks are registered and the
pipelines asked for FIRST, and the cascades built behind them (nothing of the near sea is drawn from the menu's
orbit: 0.00 ms of the ocean's passes at the title, run k2). What must not change: `brdf_water` is registered in
the start's first synchronous part (the core's lighting is created once only if every chunk it includes is
there when the first start ends: requests core-11, terrain-render-11), and the constants it is built from.

## Resolution

Commit ce0be86e (first-frame round, docs/handoff/first-frame.md). THE START BUILDS NO TABLE: `brdf_water` is
registered in its first synchronous part, as before, from the same two constants - the roughness field's mean,
now RECORDED in the definition (`roughnessFieldMean` of data/defs/render/earth.ocean.json, held to `fieldMean` to
the bit by tests/unit/ocean/tables.test.ts) and the long-wave layer's slope variance computed without the layer
(`longSlopeVariance`, the layer's own number to the bit, a couple of milliseconds). The near sea's tables (the four
cascades, the long-wave layer, the foam's lace: 415 + 108 + 54 ms on the ocean lab) are built IN A WORKER
(src/render/ocean/tables.ts, tablesWorker.ts: the same functions with the same arguments, handed over without a
copy) when the near sea is begun - a task after the first frame the feature prepares, or when the host asks
(`OceanFeature.beginNearSea()`); the page uploads them a body a task. Until they are in, the far form is drawn
and the feature is busy. The ocean's proofs on the pages of 2f7c018d: tests/browser/ocean/ahead.perf.spec.ts 2 of
2, the GPU budget's ceilings met (out/scratch/first-frame/logs/j1-ocean-ahead-budget.log). The start's task on the
lab: tests/browser/cold-start/featureStarts.perf.spec.ts with STARTS=ocean (the hand-off has the number). Moves
the definitions' hash once (a field of the ocean's render file).
