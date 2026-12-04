Status: open
From: app-integration-1 (builder 4, 2026-12-03; the lead's routing of the cold start's run c12: a core builder is on it)
Owner path: src/render/core (shaders/library.ts `warm`; renderer.ts `warmCore`, `addFeature`; lighting/deferred.ts)
Blocking: yes for T1 (the title over the live planet within 8 s: 10.28 s in run c12, with the candidate boot pack, not deployed)

## Problem

THE FIRST FRAME WAITS 5.7 s FOR TWO PIPELINE CREATIONS AND NOTHING ELSE. In run c12 every other pipeline of the
title's picture exists 2.1 s after the starts begin; from 4.47 s to 10.2 s on the page's clock two creations are
outstanding. Read with the code (not yet proven by label: the next run's record has every asynchronous creation
with its label and its two moments): it is THE DEFERRED LIGHTING PIPELINE, CREATED TWICE, ONE AFTER THE OTHER.

- `addFeature` sets `lightingAhead` and calls `warmCore()` when the FIRST feature's start ends. On the staged
  start that is the ocean's (2.96 s), which has registered `brdf_water`; the terrain's `brdf_terrain` and
  `brdf_regolith` are still the core's defaults (the terrain registers its own behind its first reads: request
  terrain-render-11). So the lighting is created on a source that will be replaced.
- `shaders.warm` follows a chunk replaced while a run is under way ONLY AT ITS NEXT ROUND, and a round ends when
  every creation it started has resolved (`await Promise.all(work.flatMap(...))`). The terrain's chunks are
  registered at 4.04 s; the stale lighting resolves at 7.06 s; the creation of the new source begins THERE and
  takes 3.1 s more.
- A lighting pipeline takes 3.1 to 4.1 s to exist, alone on the machine's compile threads (the RTX 5090, Chrome
  158).

The staged start did not make this: run c11 (the old order, one start after the other) has the same tail - two
creations outstanding from 9.47 s to 13.76 s (the terrain's start ended first there, the ocean's `brdf_water`
replaced the default behind it).

## Evidence

Record out/app-integration-1/coldstart-packcache-1-candidate-boot-pack-c12.json (run c12, 2026-12-04 00:14Z, the
production build of the tree at d5190506, 50 Mbit/s, a clean profile; log
out/scratch/app-integration-1/logs/b4-c12-c13-coldstart.log):

- `bootTimeline.compilationsOverTime` ([s, created, outstanding]): 2.98 74/74; 3.07 121/75; 3.67 121/10; 3.88
  121/4; 4.47 121/2; 5.27 137/7 (the terrain's set); 5.77 137/2; 7.06 139/2 (two more begun); 9.17 139/1; 10.2
  139/0.
- `bootTimeline.windows`: the starts before the first frame 2.41 to 5.53 s (ocean 2.42 to 2.96, sky 2.98,
  atmosphere 3.00, terrain 2.41 to 5.53); "the wait for the pipelines made ahead (renderer.warm of what has
  started)" 5.53 to 10.11 s: 4.59 s, in which 1 shader module and 1 asynchronous pipeline are created; the first
  frame at 10.18 s.
- `bootTimeline.steps`: `terrain.init.tileSets` ends at 4.04 s (the registration is the next statement).
- Run c13 (the deploy manifest's pack; coldstart-packcache-1-c13.json): the terrain's start ends at 7.04 s, the
  wait is 2.88 s more (one creation, begun when the stale one had resolved), the first frame at 9.99 s.
- Run c11 (before the staged start; ...-c11-before.json): 208/2 at 9.47 s, 208/1 at 12.77, 208/0 at 13.76.

## Requested change

1. A WARM RUN BEGINS THE SOURCE OF A REPLACED CHUNK AT ONCE: when a chunk an item's pipelines include is
   registered again while their creation is under way, the creation of the new source starts then (beside the
   stale one, which cannot be taken back), not when the stale one has resolved.
2. THE LIGHTING IS NOT WARMED BEFORE THE HOST SAYS THE CHUNKS ARE THERE: a call the host makes when every
   feature that replaces a chunk of the lighting has registered (the lead's word: an explicit call; the app
   calls it when its first stage's starts have all begun and the terrain has registered - or at once, when
   request terrain-render-11 has the terrain register before its first await). `renderer.warm()` keeps waiting
   for it as it does.
3. WHY ONE LIGHTING PIPELINE TAKES 3 TO 4 s (the lead asks): its module includes the land's, the regolith's and
   the water's BRDF, the shadows, the cloud shadow, the local lights and the atmosphere's common chunk.

What must not change: a frame that comes before a pipeline exists builds what is missing as it does; the
direct path's pages (`?scenario=`: every start before the first frame, one after the other) draw what they drew.

THE APP'S SIDE WHEN THE CALL EXISTS: src/app/game.ts makes it where the first stage's starts have begun
(`stageStarts`, `onBegin` of the last first-stage feature) - tell this package its name.
