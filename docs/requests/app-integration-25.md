Status: open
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
