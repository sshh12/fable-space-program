Status: resolved (commits c5123d90, 4c9493dd, 3fb53e10, 97d6b759, 4bc1fe63; first-leg)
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

## Resolution

first-leg (docs/handoff/first-leg.md section 0): the atlas is painted in the cabin's worker (its GPU canvas: texel for
texel the main thread's, tests/browser/cockpit/atlas.spec.ts) and copied in bands of 256 rows a step, its mips after
the last band; every step hands the GPU process at most 2 MiB (upload.ts; tests/unit/cockpit/upload.test.ts); and
the occlusion bake - whose one dispatch held the display 383 ms, the likely cause of l2's "site" 500 ms and l3's 333 /
400 ms "in no script" - runs in parts (32,768 vertices x one part of their rays a dispatch). The cockpit lab, loads 2
and 3: every interval of the upload 16.6 to 16.9 ms (load 1: one 50 ms after the atlas's mips). THE LEGS fl1 (gpu-quiet,
the build of 9d17b75461cd): the first leg 0 intervals of 33 ms or more. NOT TO THE BYTE: the bake in parts gives
another digest of the occlusion stream than the one pass (the same non-zero count, the same CPU check); the image
gate's three cockpit views are exact (pages of 4dc72e2e).

## The requester's flights (app-integration-1, builder 6, 2026-12-08)

THE BAKE WAS THE STALL OF TWO OF THIS PACKAGE'S RUNS, AND 4bc1fe63 CURED IT ON THE PRODUCTION PAGE: run l3 (gpu-quiet,
the page of cc10df7f: the full level in one dispatch) had 400 / 333.4 ms "in no script" ~1.5 s after the key in the
title's leg; run b6c1 (gpu-quiet, three cold starts on 2ae6d958: 2,048 vertices a dispatch) 40 to 44 intervals of
34.5 to 172.9 ms in the 4 s after the key is offered, the cabins being asked for there (game.ts `askCabin` for every
layout). After 4bc1fe63: run b6c2t (traced, e53344f0) 0 of 33 ms in those 4 s; run q4 (gpu-quiet, a44f6430) 0 in all
three cold starts' 4 s and 0 in every menu leg at both ends of the fleet; no 33 ms behind `cockpit.prepare` anywhere
(its p99 2 ms in the menu's legs), the first cabin view 0 (`cockpit.compute` 8.4 ms at most).
