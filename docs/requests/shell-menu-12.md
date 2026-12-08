Status: resolved (commits 86cac7a4, ddcfccb8, 99c7617b, 2af7e45f; first-leg)
From: app-integration-1 (builder 5; the lead's word of 2026-12-08: the five intervals of the terrain's legs run r2 are this package's to trace)
Owner path: src/shell (the screens' styles: what the hub's and "Choose a craft"'s first paint draws); the lead routes (the shell's package is closed)
Blocking: yes for "the page never stalls from the title" (three intervals of 50 to 100 ms at the title's key)

## Problem

AT THE TITLE'S KEY THE DISPLAY STANDS 50 TO 100 ms THREE TIMES (0.06 to 0.41 s after the key; the legs on the
production page: run l2, gpu-quiet, "THE PAGE: the build of commit e3b987716b9d", 66.7, 66.7 and 100 ms with 59, 63
and 99 ms "before the rendering, in no script"; the terrain's r2 50, 83.3 and 100 ms "in no script"). It is
neither the reader's burst nor the intake (the terrain-core builder) nor the page's script.

THE TRACED RUN (l2t, LEGS_TRACE=1, class gpu, "THE PAGE: the build of commit f60c17d6a62d"; trace
out/scratch/app-integration-1/traces/legs-l2t-1.json; log out/scratch/app-integration-1/logs/b5-l2t-legs-traced.log):
in each of them THE GPU PROCESS'S MAIN THREAD IS BLOCKED 62 TO 101 ms IN CHROME'S OWN RASTER OF THE PAGE
(`RendererRasterWorker` -> `RasterDecoderImpl::DoEndRasterCHROMIUM::Flush`), waiting for Skia Graphite render
pipelines compiled at their first use on D3D11 on a worker thread (`CreatePipelineAsyncEvent::InitializeImpl`,
`ShaderModuleD3D11::Compile`, `CompileShaderFXC` 36 to 97 ms): the descriptions are of the DOM's paint, e.g.
`RP((BGRA8+D16 x1).rgba) + AnalyticRRectRenderStep + BlendCompose[... HardwareImage ...]` and `... +
AnalyticRRectRenderStep + LocalMatrix[LinearGradient4+PreAlpha]+Dither SrcOver`. The screens "hub/play" and
"deploy/vehicle" paint rounded rectangles, images and linear gradients the title never painted; each new kind of
paint is a new Graphite pipeline, compiled the first time a frame draws it, and the GPU process's raster waits for
it. (The hand-over's first HUD frame shows the same, 33.4 ms: `... CoverBoundsRenderStep + ConicalGradient4 ...`,
70.9 ms of raster on the GPU process's main thread - the HUD's paint, request flight-ui's to route.)

## Requested change

The kinds of paint the hub and the first deploy screens use painted once while the title stands (the title has
seconds of idle frames after its key is offered): e.g. a sample of each - the rounded panel, the card's image in
a rounded clip, the gradients - drawn into the page in a corner the title covers or at opacity that still paints,
so that Chrome compiles their pipelines then and not at the key; or those screens drawn with the kinds the title
already uses. Which kinds: the trace's `CreatePipelineAsyncEvent::InitializeImpl` descriptions name them.

## Resolution

first-leg (docs/handoff/first-leg.md section 0; shell.ts `warmAhead`): once, while the title stands with the scene's
first frame drawn, hub/play and deploy/vehicle are built by their own functions on a copy of the selection, framed as
the shell frames them, and put beside the shell's root for three displayed frames at an OPACITY OF 0.001 (inert,
aria-hidden, no focus id / test id / scrim, contain: strict, no pointer). Chrome rasters nothing at opacity 0 (with
will-change, or held by a running animation: traced, none of the compiles moved); 0.001 moves an 8-bit channel by at
most 0.255 of a level (a warm root over a still page of every level: 0 bytes of the PNG differ). tests/browser/menu/
warmAhead.spec.ts (three fresh browsers, traced, run j11): without it 6 raster pipelines compiled after the key
(waits 97.6 / 57.8 / 52.5 ms), with it 0 (every wait after the key 0.5 ms or less) - all six compiled 8.3 s before the
key, where the TITLE'S raster waited up to 126 ms once a profile. The legs fl1 (gpu-quiet, production page): the
first leg 0 intervals of 33 ms or more. A LEGS_TRACE run of the legs was not flown.

## The requester's flights (app-integration-1, builder 6, 2026-12-08)

AT THE KEY, CURED: run l3t (the lunar legs TRACED, class gpu, the production page of 2af7e45f): the title's leg 0 of
33 ms, the GPU process's main thread no event over 6.0 ms there; run q4 (gpu-quiet, the production page of
a44f6430, the legs at both ends): the title's leg 0 of 33 ms in 154 and 153 frames, the shell's raster ahead 'done'
(in at 7.94 s, out at 8.00 s, the key at ~24 s). WHAT MOVED TO THE TITLE: q4's three cold starts have ONE INTERVAL
OF 183.3 / 200 / 183.3 ms at 8.40 to 8.48 s on the page's clock (~0.45 s after the warm roots went in; no
main-thread task over 71 ms in the window; 33 to 50 ms beside it) - by its moment and by this resolution's own
"the TITLE'S raster waited up to 126 ms", the warm roots' compiles, now a stall of the title's picture (c17 had 87
ms near that moment). NOT TRACED by this package (a boot trace is not flown). Not reopened here: the lead weighs
one interval of ~190 ms while the title stands against three at the key.
