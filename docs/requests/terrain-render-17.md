Status: open
From: app-integration-1 (builder 7, the lead's item 4 of 2026-12-08: the image gate's ascent-cloud-deck timed out)
Owner path: src/render/terrain (the feature's `isIdle()` on the integration lab's page of checkpoint ascent-cloud-deck)
Blocking: yes for the image gate's ascent-cloud-deck (one load in three fails at the gate's 180 s wait for idle)

## Problem

On the page of checkpoint ascent-cloud-deck (tests/browser/baselines.manifest.json: the integration lab's FakeSim ascent
over LC-1, 180 frames stepped with the loop stopped, then frozen; a ground camera 1.2 km north of the pad) THE TERRAIN
FEATURE IS THE ONE THAT DOES NOT GO IDLE, for tens of seconds and sometimes past the gate's 180 s: the render core's own
list of who is at work names `terrain` alone, before, during and after the capture's lead-in.

## Evidence

- The gate, compare only, three flights (gpu-shared; logs out/scratch/app-integration-1/logs/b7-s1-gate-1..3.log):
  pages of 8ad23609 CLEAN (0 pixels), the next CLEAN (0 pixels), pages of 380805c6 "FAILED: ascent-cloud-deck:
  page.waitForFunction: Timeout 180000ms exceeded" (builder 6's gate of 2026-12-08 timed out the same way; b5's gate
  on 72ee29c1 was clean).
- The diagnosis, three loads (tests/browser/app/checkpointBusy.diag.spec.ts, DIAG_CHECKPOINT=ascent-cloud-deck,
  gpu-shared, pages of 06b35ea5; log b7-d1-busy.log): the setup's steps 1-6 ok, then the wait for idle (step 7):
  `CoreRenderer.exactInfo()` after a capture of 4 frames, every 15 s: {"busyBefore":["terrain"],"busyAfter":
  ["terrain"],"busyLeadIn":["terrain"]}; idle after 73.5 s, 35.2 s and 34.3 s. Nothing else is ever on the list.
- Commits of src/render/terrain since b5's clean gate (not bisected): cfb93dac (the ground cover's scatter in parts,
  "not yet flown"), 69995aae, 9e73c14c (request terrain-render-13), 681f6ba4 (request terrain-render-15, a tile of a
  level loaded ahead), 94f2621e (a region's own material table). The ground cover's build spread over frames is
  the first suspect: a page that renders few frames while it waits (the loop stopped and started by the setup) takes
  that much longer to finish it.

## Requested change

Find which part of the feature stays busy on that page (the terrain's own report: streamer, rocks, cover, materials),
and make its work finish within the gate's wait on that page as it did on 72ee29c1 - or say which checkpoint setup
change the gate needs (the lead's manifest), with the time it then takes.
