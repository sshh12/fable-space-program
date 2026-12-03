Status: open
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
