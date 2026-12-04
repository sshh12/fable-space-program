Status: open
From: app-integration-1 (builder 4, 2026-12-03; the lead's routing of the cold start's run c12)
Owner path: src/map (mapView.ts `init`, the map renderer's pipelines)
Blocking: yes for "the page never stalls" behind the title: two display intervals of 183 and 67 ms behind the map's start

## Problem

THE MAP'S START MAKES FOUR PIPELINES SYNCHRONOUSLY, AND THE DISPLAY IS LATE BEHIND IT: 183.3 ms and 66.6 ms, with
no task of 50 ms on the main thread. Since abed7a6f the map view starts BEHIND the title's first frame, the last
of five features started one at a time. Its start returns at once; the frames after it wait for the GPU process
to compile what was made with `createRenderPipeline`.

## Evidence

Run c12 (2026-12-04 00:14Z; the production build of the tree at d5190506, 50 Mbit/s, a clean profile; record
out/app-integration-1/coldstart-packcache-1-candidate-boot-pack-c12.json), `bootTimeline.windows` and
`bootTimeline.framesOf33`: "start of map [BEHIND THE FIRST FRAME]" at 12.99 s: 3 shader modules, 4 pipelines made
synchronously; the display's intervals of 33 ms or more behind it: 183.3 ms (the frame at 13.19 s) and 66.6 ms
(13.31 s). Run c13 (coldstart-packcache-1-c13.json): the map's start at 12.80 s, then 138.7 ms and 70.1 ms.
(The effects' start has the same fault at 26 pipelines and 1,167 ms: request vfx-12.)

## Requested change

The map's pipelines through the core's `PipelineSet` (src/render/core/shaders/pipelineSet.ts: created ahead and
asynchronously from the end of `init`; a frame asks `ready()` before it draws with them; the feature is busy
until the set has settled), with explicit layouts. What must not change: the map's picture.
