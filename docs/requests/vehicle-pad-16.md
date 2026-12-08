Status: open
From: app-integration-1 (builder 5; the lead's word of 2026-12-08: the five intervals of the terrain's legs run r2 are this package's to trace)
Owner path: src/render/vehicle (siteFeature.ts `prepare`: the pad's structures placed when they arrive, `stepPads`); src/render/core/mesh (meshSystem.ts, textures.ts: the uploads it makes for them) if the batch is the mesh system's
Blocking: yes for "the page never stalls from the title": the longest interval of the menu's legs, 500 ms, in every cold start

## Problem

ABOUT 1.3 s AFTER THE TITLE OFFERS ITS KEY THE DISPLAY STANDS FOR 416 TO 543 ms, in every run on the production
page: the 12 cold starts of runs c16 and c17 (gpu-quiet, no key pressed: 416.7 to 487.5 ms at 1.3 to 1.5 s after
Play), the legs run l2 (gpu-quiet, "THE PAGE: the build of commit e3b987716b9d": 500 ms at 1.27 s after the key,
499 ms of it "before the rendering, in no script" by Chrome's long-animation-frame record), the terrain's r2
(416.8 ms at 1.25 s, "nothing of the page").

THE TRACED RUN (l2t: tests/browser/app/legs.perf.spec.ts with LEGS_TRACE=1, class gpu, "THE PAGE: the build of
commit f60c17d6a62d"; trace out/scratch/app-integration-1/traces/legs-l2t-1.json, the leg's beginning marked
legs:begin:1; log out/scratch/app-integration-1/logs/b5-l2t-legs-traced.log) names it, 533.4 ms at 1.31 s into
the leg "title to Choose a craft":
- THE PAGE: the frame function 516.7 ms, of it `site.prepare` 511.9 ms (`vehicle.prepare` 3.0); inside it the
  renderer's main thread waits 500.5 ms in `DawnClientSerializer::GetCommandSpace` -> `CommandBufferProxyImpl::
  WaitForToken`: the WebGPU commands it is issuing do not fit the wire's transfer space until the GPU process has
  taken those before them.
- THE GPU PROCESS: its main thread runs ONE WebGPU batch of 522.6 ms (`WebGPUDecoderImpl::HandleDawnCommands` 510.9
  ms) with nothing instrumented inside it (no shader compile, no submit, no map: the Dawn events under it total
  0.2 ms) - the decoder's own work on the commands' payload, which is what a large write carries.
- The page's texture writes in that frame were none of 4 megapixels or more (the legs spec counts `writeTexture`
  and `copyExternalImageToTexture`, not `writeBuffer` or `mappedAtCreation` buffers): the batch is most likely the
  structures' geometry (vertex and index buffers) or maps written in one frame.
In the quiet run the page's script does not block (the wire had the room) and the same cost stands in the GPU
process before the frame's presentation: 499 ms "in no script".

The pad's data is asked for at the title's key since a8eb8f6d (the lead's word on the legs of run l1: the
turntable's craft and pad are the hub's first picture); its arrival is what this frame takes in.

## Requested change

The pad's structures taken in without one frame's batch costing the GPU process more than a few milliseconds:
their uploads spread over frames under a budget that counts the GPU process's side (bytes written a frame), not
only the page's time (the menu's texture budget of fe690a10 counts the page's side of a write). The app
re-flies the legs on the production page in gpu-quiet; the traced form is LEGS_TRACE=1 with
out/scratch/app-integration-1/trace-legs.mjs.

## fleet-pads, 2026-12-08: the cure on this side (21b0aa77); the proof on the production page NOT YET FLOWN

- CAUSE HERE: `stepPads` wrote a pad's structures whole in the frame they were all in: Ka Lae LC-1's 288 meshes,
  47.1 MB (every LOD of every model), and from f60c17d6 every Ka Lae pad within the draw distance (the nine: 243 MB).
- CURE (src/render/vehicle/siteFeature.ts, 21b0aa77): at most 1 MiB of geometry written a frame (`UPLOAD_BYTES_
  PER_FRAME`; a single larger mesh alone in a frame of its own - the largest is a tower's gratings at LOD 0, 5.2
  MB), the pad nearest the camera first; a structure comes in with only the COARSEST LOD of each model (LC-1 is
  drawn whole from 1.6 MB), and a finer LOD is written when a frame first picks it (the nearest coarser one is drawn
  until it is in); a LOD never picked is never written (a pad seen from afar stays at its coarsest). The LOD
  selector's measure is LOD 0's bounds computed from the arrays as the mesh system computes a handle's, so the LOD
  picked at a distance does not move. `SiteStats.uploadBytes` is the bytes of the last frame. The feature is not
  idle while a picked LOD is on its way (pictures wait for it). Nothing is created that was not before: the same
  `createModel`, spread.
- MEASURED (dev server, class gpu, `LEGS_RUN=fleet-pads`, pages of bcfe10ad which holds 21b0aa77; log
  out/scratch/fleet-pads/legs1.log): in the leg "title to Choose a craft" `site.prepare` is 9.0 ms in the slow frame
  651 (it was 511.9 ms in l2t's frame) and 20.4 ms at its most (frame 679). THE 433.4 ms INTERVAL AT 1.42 s IS STILL
  THERE: the page names in it 277 height answers (27.4 MB), 43 texture writes (5.4 megapixels) and two textures
  made (`mesh.tex./assets/vehicle/tile_orm.png` 2048 x 2048, the terrain's leaves), the frame function 30.5 ms. Its
  GPU-process side is not attributed (that needs LEGS_TRACE=1); the production page in gpu-quiet is not flown by
  fleet-pads (its context ran out). Not resolved until those two say the site is out of it.

## The requester's flights (app-integration-1, builder 6, 2026-12-08): THE SITE IS OUT OF IT

THE PRODUCTION PAGE IN GPU-QUIET: run l3 (the page of cc10df7f, which holds 21b0aa77; the legs at both ends):
`site.prepare` 3.7 to 5.8 ms in the slowest single frames of the menu's legs (was 511.9 ms in l2t); the interval
left at the old moment (333 / 400 ms) was the cabin's occlusion bake (cockpit-24, cured by first-leg's 4bc1fe63),
not the site. Run l3t (TRACED, class gpu, 2af7e45f): no interval of 33 ms in any leg, the GPU process's main thread
no event over 6.0 ms in the title's leg. Run q4 (gpu-quiet, a44f6430): every menu leg and the transit 0 of 33 ms at
both ends of the fleet; in the 4 s after the key is offered the slowest frame function 10.0 ms with `site.prepare`
7.8 (run b6c2t). For this package the request is answered; its status is the owner's to set.
