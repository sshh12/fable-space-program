Status: resolved on the flight-ui lab by the lead's line (flight-view round 2: the line is the wait a frame feels - no
raster flush after the mark longer than half a frame at 60 Hz, 8.3 ms): tests/browser/flight-ui/hudWarm.spec.ts, class
gpu, three flights (pages of 9731ca88): the longest flush after the mark WITH THE WARM-UP 3.6 / 3.8 / 2.2 ms (compiles
after it 14 / 14 / 9, 1.3 / 1.3 / 0.8 ms in all), WITHOUT IT 17.2 / 16.8 / 15.9 ms. The 10.5 to 11 ms non-AA fill under
a rounded clip was the ENTRY PANEL'S: a warm copy showed every panel of the left column in one column, which ran off
the foot of the frame where Chrome rasters nothing; the copies' column wraps since 74f0c864 and the fill is gone from
all three warmed flights (it stays in every flight without the warm-up, at the step 'skin near its limit'). The
warm-up's code is src/core/ui/warmRoots.ts since 14f2ec08 (request shell-menu-14). The mission's tli:align was not
flown by this package. Earlier status (round 1): PARTLY CURED (822ee1cb, 7fd53aa7; src/ui/hud/warmRoots.ts and hud.ts `warm`). The
HUD's later looks are rastered at its mount by the shell's rule; the flight-ui lab's trace
(tests/browser/flight-ui/hudWarm.spec.ts, two flights, class gpu, pages of 7ba4d2f0 and e198dc33): the compile time
after the mark fell from 126.6 / 90.5 ms (no warm-up) to 22.9 / 11.3 ms, the longest raster wait after it from 31.5
/ 16.8 to 3.8 / 11.9 ms; the notification's 21 ms and the failure banner's four (6.7 to 47.4 ms) moved to the mount.
NOT 0: 12 'w/ msaa load' passes of 0.0 to 0.2 ms each stay (a partial repaint of a tile; the warm copies' repaint
`touch` did not produce them), and one non-AA fill under a rounded clip (10.5 ms) moved in one flight of two. The
mission's `tli:align` itself was not flown.
From: app-integration-1 (builder 6; the lead's item D of 2026-12-08: name the whole mission's intervals of 33 ms or more)
Owner path: src/ui (the HUD: the DOM drawn first in flight; hud/*, icons.ts); the lead routes
Blocking: yes for the browser mission's frame-interval line in tli:align (red in run m5, m8 and m9: one interval there each time)

## Problem

THE ONE INTERVAL OF THE MISSION THAT RECURS - in `tli:align`, the trans-lunar injection's alignment (run m5 on
54fc4b81: 33.3 ms; run m8 on beea31b0: 76.8 ms, "before the rendering" 67.7; run m9 on 578610c8: 50.0 ms at 7.25 s
into the phase's second entry, the frame function before it 3.2 ms, nothing of the page: no heights, no texture,
no shader work of the page) - IS CHROME'S OWN RASTER OF THE PAGE'S DOM COMPILING A GRAPHITE PIPELINE AT ITS FIRST
USE, as the shell's screens did at the title's key (request shell-menu-12).

The trace (tests/browser/mission/lunar-direct.spec.ts with MISSION_TRACE_PHASES=tli:align, class gpu, the dev
server, pages of 578610c8; out/scratch/app-integration-1/traces/mission-tli-align-2.json; log
out/scratch/app-integration-1/logs/b6-m9-mission-traced-phases.log): in the interval the GPU process's main thread
runs one task of 63.5 ms, `RendererRasterWorker` -> `RasterDecoderImpl::DoEndRasterCHROMIUM::Flush` 62.3 ms,
waiting for a Dawn worker task of 57.3 ms: `CreatePipelineAsyncEvent::InitializeImpl` of the Graphite pipeline
`RP((BGRA8+D16 x1).rgba) + AnalyticRRectRenderStep + LocalMatrix[CoordNormalize[HardwareImage(0)]+PreAlpha] SrcOver
AnalyticClip ...`, two D3D11 shader compiles (FXC 34.5 and 17.7 ms). That pipeline draws AN IMAGE INSIDE A ROUNDED,
CLIPPED BOX - a DOM element first painted in `tli:align`. By the moment, the HUD going to its maneuver hold (the
pictures from the TLI on show "HOLD · MANEUVER" and the burn panel beside the navball); which element exactly is not
proven by the trace (it names Skia's pipeline, not the node).

## Requested change

Every look of the HUD that a flight can first show later (the hold buttons' states, the burn / maneuver panel, the
warnings, any image in a rounded clipped box) is rastered once before it is needed - as shell-menu-12 does for the
next screens (warm roots drawn at an opacity of 0.001 for a few displayed frames; at opacity 0 Chrome rasters
nothing) - where nothing moves or where the page waits anyway: with the HUD's first appearance at the hand-over, or
behind the title. The proof is the mission's `tli:align` with no interval (the spec now prints each interval of a
phase as the page noted it, and traces a phase by name).

The other two intervals of run m8 (deorbit:coast, lunarLiftoff) did not recur in run m9 (deorbit:coast traced, 0
intervals; lunarLiftoff's three of m9 are its own picture stop's frames): not named, not requested.
