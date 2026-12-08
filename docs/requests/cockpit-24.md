Status: open
From: app-integration-1 (builder 5; the lead's question of 2026-12-08 on the 33 ms behind `cockpit.prepare`)
Owner path: src/render/cockpit (feature.ts `uploadModel`: the label atlas's steps; atlas.ts `paintLabelAtlas`)
Blocking: yes for "the page never stalls from the title" (one interval of 33 ms at the title's key)

## Problem

AT THE TITLE'S KEY ONE INTERVAL OF 33 ms STANDS BEHIND A FRAME WHOSE FUNCTION IS 35 TO 43 ms, OF IT `cockpit.prepare`
32.2 TO 33.1 ms (the legs on the production page: run l2, gpu-quiet, "THE PAGE: the build of commit e3b987716b9d",
33.3 ms at 0.75 s after the key behind a 35.4 ms frame; the traced run l2t, 33.4 ms at 0.77 s behind 42.5 ms with
`cockpit.prepare` 33.1). The cabins are asked for at the key (`features.cockpit.askCabin` for every layout, since
a8eb8f6d) and arrive behind it; `uploadModel` takes them in a step a frame.

THE MENU'S TEXTURE BUDGET DOES NOT COUNT IT: the app's budget (fe690a10: 2 ms a frame wherever frames are watched,
8 ms while a transit holds) is the mesh system's (`core.meshes.setTextureUploadBudget`); the cabin's upload is the
cockpit's own generator, which takes ONE STEP A FRAME WHATEVER THE STEP COSTS. Two of its steps are whole
megapixel jobs:
- "Label atlas: painted once (a step of its own: a canvas of eight megapixels)" - `paintLabelAtlas` on the main
  thread, 2048 x 4096;
- the next step: `copyExternalImageToTexture` of the whole atlas and `core.mips.generate` - 8.4 megapixels handed
  to the GPU process in one frame.
Which of the two is the 33 ms is not separated by the frame's hooks (one hook: `cockpit.prepare`).

## Requested change

The cabin's upload under a per-frame budget that counts what a step hands the GPU process, with the atlas's two
jobs sliced:
- the copy BY BANDS OF ROWS, a band a frame: `copyExternalImageToTexture({ source: painted, origin: [0, y] },
  { texture: atlas, origin: [0, y] }, [ATLAS_WIDTH, rows])` - the painted canvas is kept until the last band (e.g.
  256 rows, 0.5 megapixels, a frame: 16 frames), the mips generated after the last band;
- the painting off the main thread (an OffscreenCanvas in the cabin's worker, which builds its geometry already)
  or in bands of labels a frame.
The app re-flies the legs on the production page in gpu-quiet (tests/browser/app/legs.perf.spec.ts) and reads the
leg "title to Choose a craft".
