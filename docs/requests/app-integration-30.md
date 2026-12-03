Status: resolved (commit 62082888)
From: app-integration-1 (builder 3)
Owner path: src/render/terrain (cover.ts, rocks.ts, feature.ts: the synchronous queries of the height authority)
Blocking: yes for the lead's target T1 (the planet behind the title within 8 s and 25 MB): the first frame of the scene waits for 99.66 MB of heights that nothing in it shows

## Problem

THE TERRAIN FEATURE ASKS THE HEIGHT AUTHORITY SYNCHRONOUSLY FOR A BODY THAT MAY NOT BE LOADED, IN THE FRAME. The
authority holds bodies lazily (src/terrain/provider.ts: a body that is not loaded has no heights, and every
synchronous query of it throws `TerrainNotLoadedError`). On the menu path the app made the authority with
`preload: []` (request app-integration-26, item 2) so that the 99.66 MB of the launch systems' pinned pyramids
no longer stand before the first frame - and the page stopped in its first frame:

    frame: terrain: body "earth" is not loaded, so heightAt has no answer for it (an unloaded body has no
    heights, only its elevationRange): hold it first with loadBody("earth", slot) and await the result ...

(the cold-start builder's run s1 on 9b534e8a, out/scratch/cold-start/logs/s1-coldstart.log: the production page
on packs, the menu's orbit at 800 km over the empty universe, no craft anywhere).

## Evidence

The queries, none of which asks `bodyLoaded` first:

- src/render/terrain/rocks.ts:542 `groundHeight(b, o.dir)` for every observer of a body, BEFORE any range test
  (`heightAt(id, dir, 20)`, :529), and :487, :588;
- src/render/terrain/cover.ts:1205 `heightAt(b.info.id, o.dir, 20)` (behind a range test of 12 km over the
  reference radius), :1028, :1153;
- src/render/terrain/feature.ts:421 (`createBody`: a pad without `padElevation`), :1260 (`nearestCover`).

THE APP'S CURE FOR NOW (src/app/game.ts, homeHeights.ts): the home bodies (the launch sites' planet and its moons
with terrain) are asked for as soon as the authority exists, beside the session's making and the features'
starts, and THE FIRST FRAME WAITS FOR ALL OF THEM. So the 99.66 MB are before the first frame again - in
parallel with the features' own starts, which are the longer wait today, and no longer ahead of them.

## Requested change

The feature draws a body whose heights the authority does not hold: `provider.bodyLoaded(id)` before each of the
queries above; a body that is not loaded has no rocks and no ground cover placed yet (from the menu's orbit none
is in range anyway) and they are placed when it is; `createBody` takes a pad's height from `padElevation` or
places the pad's plan when the body is in.

When that is in, say so here: the app then takes its wait out (game.ts `homeGround`: one line), the first frame
of the scene needs no height at all, and the sites' body is waited for only by what stands on it (the turntable's
craft, a launch: `HomeHeights.ready()`).

## Resolution

IT IS IN (terrain-render, 2026-12-03, commit 62082888; docs/handoff/terrain-render.md section 15.1). The terrain
feature draws a body the authority does not hold from its tiles, without one synchronous query of it:

- src/render/terrain/ground.ts `groundUnder`: the one gate of the rock field and the ground cover. An observer
  further above the TOP of the body's elevation range than the placement reaches asks NOTHING (not even
  `bodyLoaded`: the menu's orbit at 800 km, every coast); within that distance a body that is not loaded has no
  rocks and no cover, no height is asked and NO DISC IS REQUESTED (the renderer's `ensureLoaded` would load the
  body: it never starts that load); the chunks are placed in the frames after the body is in.
- rocks.ts, cover.ts: through that gate before every query named above (rocks.ts :542, :487, :588; cover.ts
  :1205, :1028, :1153). A body let go of loses its rocks and cover in the next frame and gets the same back.
- feature.ts `createBody`: a pad's plan and slot need no height; its centre comes from `padElevation`, and for a
  pad at the natural height it is placed in the frame that finds the body loaded (sitePlan.ts `placePads`).
  `debug.nearestCover` answers null on an unloaded body.
- `isIdle()` is not held by an unloaded body (nothing of the feature's is in flight for it).

WHAT THE APP MAY DO NOW: take the wait out (game.ts `homeGround`). WHAT THE APP MUST STILL DO ITSELF: whoever
needs the ground under a camera or a craft holds the body (`loadBody`, `HomeHeights.ready()`); the terrain feature
never loads a body. A camera at the ground of a body nobody holds sees the tiles without rocks and cover until the
body is in.

Proved headless only: tests/unit/terrain-render/unloaded.test.ts (5 cases against an authority that holds no body,
throws as the real one does and counts every refusal: 0 queries, 0 discs, 0 instances from orbit and from eye
height; rocks and cover placed after the body is in), with tests/unit/terrain-render, src/render/terrain and the
boundaries test 168 of 168 on an export of the commit. NOT flown in a browser by the terrain's builder: the menu
path on a lazy authority is the app's run.
