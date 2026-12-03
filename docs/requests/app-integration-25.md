Status: CLOSED (app-integration-1 builder 2, 2026-12-03, run a4 on the ocean's 3ae41f96, 1280 x 720, the dev server): the menu test is re-flown WITHOUT its exception and is green - between the title's key and the turntable's craft in view the renderer makes NOTHING (no shader module, no pipeline), and the display's longest interval on that way is 116.7 ms (the hub's first paint, no script in it) where it was 8.6 to 11.1 s. Answered by the ocean at 3ae41f96 (the answer is at the end of this file). Not re-flown at 2560 x 1440 (the mission's menu opening prints the same leg)
From: app-integration-1 (builder 2)
Owner path: src/render/ocean (the feature's shader modules and pipelines `ocean.fieldBake`, `ocean.fieldMip`, `ocean.surface`, `ocean.reactive`)
Blocking: yes for "the page never stalls: no frame of 33 ms or more from the title to control enabled on the pad" (app-integration-1's acceptance): it is the longest stall of the menu path, 8.6 to 10.4 s

## Problem

THE OCEAN MAKES ITS FOUR SHADER MODULES AND PIPELINES AT THEIR FIRST USE, AND THE DISPLAY STANDS STILL FOR THE
COMPILE. On the menu path the page boots on the planet seen from the menu's orbit; the first time the camera
comes down to the coast (the first turntable: "Choose a craft" or the Hangar; without one, the first transit to
a pad) the ocean feature creates

    ShaderModule ocean.fieldBake   RenderPipeline ocean.fieldBake
    ShaderModule ocean.fieldMip    RenderPipeline ocean.fieldMip
    ShaderModule ocean.surface     RenderPipeline ocean.surface
    ShaderModule ocean.reactive    RenderPipeline ocean.reactive

each pipeline with the synchronous `createRenderPipeline`, in the frame that first needs them. Measured:

| Run (pages of) | Where | What the page saw |
|---|---|---|
| m2-part (5c2ab542), 2560 x 1440 | title to "Choose a craft" | ONE FRAME OF 10,434 ms; Chrome's long animation frame: 30 ms in the game loop's callback, 10,425 ms in no script (the browser's own work) |
| m2 (c85a3067), 2560 x 1440 | the same | ONE FRAME OF 8,551 ms; 30 ms of script; shader modules 157 at the title and at the hub, 161 with the craft in view; model textures 69 throughout |
| a3 (3faf5adf), 1280 x 720 | the same | the eight creations above, by label, between the title's key and the turntable's craft in view; nothing else was made |

On the direct path (`?scenario=`, a start on the pad) the same modules are made under the loading screen and
are part of its "shader modules compiled" count, which is why no spec of the ocean's or of the direct path sees
a stall. A craft standing in the scene during the boot does not reach them (tried: app-integration-1's 72bdde76,
taken out again): they are made when the sea is first seen from low down, and the app has no call that asks for
them.

## Evidence

tests/browser/app/menu.spec.ts, the first test ("by keyboard from the title to the pad ..."): it records every
`createShaderModule` and `create*Pipeline[Async]` of the page with its label (tests/browser/app/menuDriver.ts
`recordGpuMade`) and prints what was made between the title's key and the turntable's craft in view. Logs:
out/scratch/app-integration-1/logs/a3-menu.log, m2-mission-menu.log, m2-menu-until-maxq.log (the lines `menu:`).

## Requested change

The four modules and their pipelines made ahead: at the feature's start (`ctx.shaders.warm`, so that
`renderer.warm()` waits for them behind the boot's status line, before the title is interactive), or with the
asynchronous creation and the surface drawn when they exist. The app's spec then loses its exception for these
four labels (menu.spec.ts `requested`) and asserts that nothing is made on the way to the first craft.

## Answer (ocean, 2026-12-03): commit 3ae41f96

EVERY PIPELINE OF THE OCEAN IS CREATED AHEAD AND ASYNCHRONOUSLY FROM THE FEATURE'S `init` ON, NONE IN A FRAME
(`src/render/ocean/pipelines.ts`; hand-off `docs/handoff/ocean.md` section 18.1). The set - `ocean.fieldBake`,
`ocean.fieldMip`, `ocean.surface`, `ocean.reactive`, `ocean.readback`, `ocean.depthRead`, the FFT's four,
`ocean.foamMap`, `ocean.wake` (and since d9cb98a9 `ocean.cloudGrid`) - is handed to `shaders.warm` at the end of
`init`, not awaited there: `renderer.warm()` and the boot's status line (`pendingCompilations()`) wait for it.

- WHY `ocean.surface` WAS MADE AGAIN AT FIRST SIGHT although `init` built it: the chunks `brdf_water` and
  `ocean_water_forward` were registered for no body in `init` and again for the first frame's body list, which left
  the pipeline of `init` stale until its first use (and rebuilt the core's lighting pipeline in the first frame).
  With one ocean in the library the chunk now holds that ocean's constants at every place of the list and is the
  library's from `init` on: no frame replaces it, on any focus system.
- WHAT A FRAME SHOWS WHILE A PIPELINE IS NOT READY (the creation ahead is not done, or a chunk of the ocean's
  pipelines has just been replaced: another feature's `init`, a quality level): THE FAR FORM OF THE SEA - the near
  field is published inactive, the terrain keeps its sea-level sheet and the deferred lighting shades it with
  `brdf_water`, exactly as from above the near field; nothing of the ocean is drawn or computed, nothing is created
  on the spot, the missing pipelines are created ahead again, and the feature reports busy (`isIdle()` false) until
  they exist. The first frame with the pipelines is the first frame of a near field like any descent's.
- THE PROOF: `tests/browser/ocean/ahead.perf.spec.ts` (a page settles at 400 km over the open sea and CUTS to 2 m;
  every `createShaderModule` / `create*Pipeline[Async]` with its label, its time and whether it ran inside a frame
  callback, and every display interval from the cut on; 1280 x 720, the harness clock nominal).

| Pages of | Page | Created after the page settled | Longest display interval from the cut on |
|---|---|---|---|
| 7cc83ccc (before) | the ocean lab | the four modules and four synchronous pipelines, IN A FRAME | 6,284 ms |
| 7cc83ccc (before) | the integration lab (every package) | the same eight, IN A FRAME | 5,817 ms (and one of 450 ms) |
| 3ae41f96 | the ocean lab | NOTHING | 16.8 ms (180 intervals, median 16.67) |
| 3ae41f96 | the integration lab (every package) | NOTHING | 16.9 ms (181 intervals, median 16.67) |

  On 3ae41f96 every pipeline of the ocean is first created with the asynchronous call (the ocean lab: 1.0 s after
  navigation, done 5.7 s later; the integration lab: 8.2 s, done at 14.6 s, under the loading screen) and its
  synchronous call afterwards is answered from the device's cache; none of either is inside a frame callback.
  Log: `out/scratch/ocean/r5/batch1.log`.
