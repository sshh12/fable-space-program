Status: open
From: app-integration-1 (builder 7, the lead's item 1 of 2026-12-08: "Choose a craft" on a cold page within seconds)
Owner path: src/render/terrain (feature.ts `TerrainFeature`; the selection of quadtree.ts)
Blocking: no for the line (the app covers the stage meanwhile); yes for a turntable whose planet stays live while its ground arrives

## Problem

The terrain loads the ground of THE CAMERA's view only. Its selection culls every observer's tiles against the camera's
frustum (beyond `NEAR_KEEP_TILES` = 1.25 tile sizes of an observer) and against the camera's HORIZON (quadtree.ts
`belowHorizon`, applied to every child whatever observer it is near); the request-only passes look only two seconds
ahead of the camera and over the active vessel's predicted impact point (feature.ts `prefetchBody`). A host that knows
where the camera WILL be - the menu's turntable on its pad, while the menu still shows the planet from its orbit - has
no way to have the ground of that view loaded before the camera is there: an extra `LodObserver` at the turntable's eye
is culled by the planet's horizon whenever the home pad is on the far side, and outside the frustum keeps only a ring
of 1.25 tiles of each level.

## Evidence

Run q5 (builder 6, the production page of e5cc421e, gpu-quiet, 50 Mbit/s, the candidate boot pack): "Choose a craft"
to the craft drawn 12.94 s (the Pathfinder) / 14.32 s (the lunar stack). Builder 7 took away what the turntable
waited for that was not the ground (the whole home body's heights: src/app/menu.ts `displayCraft`, the pads state
their elevation) and put the full maps behind the craft (delivery.ts `HELD_FOR_HERO`); what is left is the ground of
the turntable's view, which comes in only with the camera at the turntable. The app now goes there UNDER COVER (the
last planet frame held over the canvas at full opacity, menu.ts `cover`, stageFade.ts `hold`) until the view's tiles
and material scales are in, then cross-fades: the planet stands FROZEN for that while. Numbers and pictures:
docs/handoff/app-integration-1.md section 0, builder 7.

## Requested change

A VIEW AHEAD for an eye that is not the camera, on `TerrainFeature`:

    prepareView(bodyId: string, eyeFixed: Vec3, forwardFixed: Vec3, upFixed: Vec3, fovY: number, aspect: number): ViewAhead
    interface ViewAhead {
      /** The tiles that view's selection wants (its own frustum and horizon, the camera's K and cap) and those of them resident; the material scales it would show and those shown. */
      readonly wanted: number; readonly resident: number; readonly scalesNeeded: number; readonly scalesShown: number;
      /** True when every wanted tile is resident and every needed scale is shown: a cut to that eye shows its ground whole. */
      readonly ready: boolean;
      /** Stop asking (the view was reached or given up). */
      release(): void;
    }

a request-only pass of the view's own selection each frame (or when the tree's `version` moved) until released, its
tiles kept resident against eviction while it holds and asked AHEAD of the camera's prefetch passes but behind the
camera's own selection (the planet on screen stays whole), and the near detail scales of the material set asked for it.
The app then asks the turntable's view at the title's key and at every change of the turntable's craft or pad, keeps
the planet LIVE meanwhile, and glides or cross-fades to the turntable when `ready` - no frozen frame.

## Acceptance

A lab or unit proof that `ready` goes true for an eye on the far side of the body from the camera with the camera
unmoved, and that a frame drawn with the camera then at that eye wants no tile it does not hold (`residency()`:
`residentLevel >= wantedLevel`, `resident >= wanted`); the camera's own view is never starved (its tiles asked first).
