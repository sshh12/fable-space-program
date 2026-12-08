Status: open
From: picture-stability (the render core's round on single-frame blinks; docs/handoff/picture-stability.md, round 1 and round 2)
Owner path: src/render/terrain (streamer.ts: the texture pools of the always-resident tiles)
Blocking: no for the game's own lenses; yes for a player's long lens (a telephoto option, a ground camera of footage) at 2560 x 1440

## Problem

At a narrow field of view and a large frame the game's page fails at its start: the terrain gives up waiting for a
texture layer for a tile it must keep resident and fails the page ("pools too small"). A narrow lens at 2560 x
1440 (fov 8 deg: about 5.6e-5 rad a pixel) asks for finer levels over the view than the pools were sized for; a
player with a long-lens option, or a footage camera, meets a page that does not open (a crash, from the player's
side), not a blurrier picture.

## Evidence

- The page, at a 2560 x 1440 viewport (`test.use({ viewport: { width: 2560, height: 1440 } })`), pages of commit
  6f5dc332 (2026-12-08):

      /?scenario=lunar-direct&pilot=1&pilotwarp=0&view=chase&fov=8&scale=1&governor=off&calibrate=0&hud=0&mute=1&pilotlabel=0&capturepill=0&coredebug=1

  fails in `openPage` (tests/browser/harness.ts:82, `window.__test.errors` at the ready check):

      Error: page failed to initialise: ["terrain: no free texture layer for an always-resident tile of \"earth\" (pools too small)"]

  and the console: `[test-api] terrain: no free texture layer for an always-resident tile of "earth" (pools too small)`.
  The run: out/scratch/picture-stability/logs/j4-head-A.log (lines 57 and 77-83), the round's scene e-plume-far as
  it then was (its ground camera was to be set after the page opened, 6 km north and 6 km east of LC-1, 20 m up).
- The message is src/render/terrain/streamer.ts:571: a pinned (always-resident) tile that found no room for more
  than 20 s.
- The same page at fov 16 opens and flies (round 1's e-plume-far, 1,200 frames). The round's measure re-runs the
  fov 8 page as scene `i-fov8` (tests/browser/render-core/pictureStability.spec.ts): its result on the current tree
  is added below when it has flown.

## Requested change

The page opens and flies at any field of view the game or its footage options allow (fov 8 at least: a lift-off seen from 6
to 14 km as the trailer's telephoto takes saw it, B11) at 2560 x 1440 and at the 4K frame: the always-resident levels
fit the pools whatever the lens, or the pools grow (or the finest levels a narrow view asks for degrade) instead of
failing the page. What must NOT change: the picture and the pools' size at the game's own lenses (fov 50 to 70) and
the reference images.

## 2026-12-08, picture-stability round 2: the same page on the current tree (pages of d728c210)

The measure's `i-fov8` opened the page above (2560 x 1440) on the pages of commit d728c210: it no longer fails at
its start; instead the terrain's uploads fail GPU validation and the page stops making frames. The console, in
order (out/scratch/picture-stability-2/logs/j2a-after-sunrises.log):

    [test-api] GPU uncaptured error: The color attachment [TextureView of Texture "terrain.normals"] has read-write or
    write-write conflict with another attachment.
     - While validating colorAttachments[2].
     - While encoding [CommandEncoder "terrain.upload"].BeginRenderPass([RenderPassDescriptor ""terrain.mipgen.terrain.normals""]).
     - While finishing [CommandEncoder "terrain.upload"].
    [test-api] GPU uncaptured error: [Invalid CommandBuffer from CommandEncoder "terrain.upload"] is invalid due to a
    previous error.
     - While calling [Queue].Submit([[Invalid CommandBuffer from CommandEncoder "terrain.upload"]])

and the same for colorAttachments[4] of "terrain.normals" and colorAttachments[6] of "terrain.night" (22 such
errors in 3 s); after them the page's frame loop made no frame the test could wait for in 19 minutes (the test's
timeout). The same tree at fov 50 (the round's two sunrises, in the same run) shows none of it. As the error
reads it (not looked at in the terrain's code): the mip generation's render pass has colour attachments that are
views of one and the same texture, which a narrow view's many tiles in one upload bring about.

## 2026-12-08, picture-stability round 2: the same errors at fov 16 (pages of 2ae6d958)

Not the lens alone: the round's night lift-off (scene `e-plume-night`: `/?scenario=bench-pad-dawn&view=chase&fov=16`
with the measure's settings, a warp of the pad to the night, then the ground camera 7 km north and 7 km east of
LC-1, 20 m up, fov 16) failed after 36 s on the pages of 2ae6d958 with the same validation error
(`terrain.mipgen.terrain.normals`, colorAttachments[5], then the invalid "terrain.upload" command buffer;
out/scratch/picture-stability-2/logs/j2d-low-limb-liftoff.log), where the same scene flew without an error on
the pages of fff85740 an hour before (out/scratch/picture-stability-2/logs/j2c-day-entry-night-liftoff.log).

## 2026-12-08, the owner (second-site builder 2): BUILT in 681f6ba4, headless; the flight pending

The causes and the rules now: docs/handoff/second-site.md B2.2. In short: a tile of a level LOADED AHEAD counted as
always resident - uploaded among a view's tiles and its layer taken again in the same pass (one layer twice: two
attachments of one mip pass, the frame's whole upload invalid) and, in pools a long lens had filled, failing the
page after 20 s as an always-resident tile with no room. Now a tile loaded ahead is held ahead; a tile keeps its
layers in the pass that wrote them; the always-resident tiles' layers are kept free (and they may take a view's);
the fit's floor follows the lens (K's own floor at any lens) and a rising K is taken when the view at the K in use
has streamed in, no further than the pools have room for. `tests/unit/terrain-render/lens.test.ts` (9; 8 red on
the old code): the settled demand at 55 / 25 / 16 / 8 / 4 degrees under the fit's band in three scenes, a zoom in
steps, the validating device, the always-resident tiles. The two pages flown: `tests/browser/terrain/lens.spec.ts`
(class gpu-shared), its result in the hand-off. Status stays open until it has flown green.
