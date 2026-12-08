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
