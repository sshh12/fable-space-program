Status: open
From: app-integration-1 (builder 4, 2026-12-03; the lead's routing of the cold start's run c12)
Owner path: src/render/vfx (feature.ts `init`, common.ts, volumes.ts, particles.ts, plasma.ts: where pipelines are created)
Blocking: yes for "the page never stalls" behind the title: the display stands still for 1.2 s, 1.2 s after the planet first appears

## Problem

THE EFFECTS' START MAKES 26 PIPELINES SYNCHRONOUSLY, AND THE DISPLAY STANDS STILL FOR 1,167 ms BEHIND IT - with
no task of 50 ms on the main thread. Since abed7a6f the effects start BEHIND the title's first frame (they are
not in its picture), one feature at a time with a frame between two. The start itself returns in 20 ms; the
frame after it is 1.2 s late. A pipeline made with `createRenderPipeline` is compiled where the GPU process gets
to it, and the frames queued behind it wait. Before the staged start this stood in front of the first frame,
where nobody saw it.

## Evidence

Run c12 (2026-12-04 00:14Z; the production build of the tree at d5190506, 50 Mbit/s, a clean profile; record
out/app-integration-1/coldstart-packcache-1-candidate-boot-pack-c12.json), `bootTimeline.windows` and
`bootTimeline.framesOf33`:

- "start of vfx [BEHIND THE FIRST FRAME]" 10.21 to 10.23 s: 23 shader modules, 26 pipelines made synchronously,
  0 asynchronously, no long task;
- the next display interval of 33 ms or more: 1,166.7 ms, the frame at 11.41 s (so the display stood from 10.24
  to 11.41 s); the cockpit's start (23 pipelines, all asynchronous) was under way meanwhile, 10.24 to 12.98 s,
  and the display ran through the rest of it (96 frames in its window, one other interval of 33.3 ms);
- no task of 50 ms in the effects' window or in the cockpit's; in the whole window "the first frame to the key"
  (12.2 s) there is one, of 69 ms.
- Run c13 (the deploy manifest's pack; coldstart-packcache-1-c13.json): the same - "start of vfx" 10.06 to
  10.08 s, then 1,133.8 ms.

## Requested change

Every pipeline of the package through the core's `PipelineSet` (src/render/core/shaders/pipelineSet.ts: created
ahead with `create...PipelineAsync` from the end of `init`; a frame asks `ready()` and draws nothing of the
effects before; the feature is busy until the set has settled - the title's key waits for that), as the ocean,
the atmosphere, the cockpit and the terrain do. Explicit layouts where 'auto' stands (the set's rule). What must
not change: the effects' pictures; nothing is drawn half-made.
