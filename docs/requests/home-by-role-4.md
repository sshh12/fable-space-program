Status: open
From: home-by-role (the fix round after review 1 of bodies-activation, 2026-12-03)
Owner path: src/map and the world drawn behind the map (map-view today; map-multiplayer's brief); the exposure and the lens in map view (the render core's meter, src/render/sky's flare and veil)
Blocking: no        (the Earth-Moon mission's map is the picture of before; this is the first thing a map of the solar system meets)

## Problem

THE MAP ZOOMED OUT TO THE PLANETS IS UNDER THE STAR'S GLARE (review 1, finding 8), and three things of a
home-system map were never decided (9i). None is a regression; they are the only places the 32 bodies show in
the map. What this round DID cure in the map is finding 1 (the occluders are chosen by the view, commit
12345c27).

## Evidence

docs/qa/v2/bodies-activation.review-1.md sections 5.1 and 5.2 (pictures under
`out/scratch/review-activation/shots/map-*.png`, the integration lab on a real session at `qa-translunar`,
`mapCamera(home, 30, 55, d)`, 1280 by 720):

- `map-out-20` (3.97e10 m from the Earth): THE WHOLE PICTURE IS WASHED TO WHITE, the star 49 degrees from the
  view's axis, just outside the picture. `map-out-400` (7.9e11 m): the star's rays across half the picture and
  A LENS FLARE'S GHOSTS over the inner system.
- THE PLANETS' LINES COME IN AS A STEP: nothing at 0.995 of the home body's sphere, the Earth's own orbit as a
  straight line through the picture and another planet's arc at 1.005.
- A HOME-SYSTEM MAP NAMES THE PLANETS BEHIND IT: in 51 of 120 camera directions a planet's dot and name are
  drawn where three bodies drew none (up to four in one view), their moons are in the scene too, and from
  1.6e9 m out the home body's own sphere of influence is drawn (`soi:earth`). No reference view holds either.
- THE MAP'S FRAME ON THE CPU is 1.8 to 1.9 times on a real snapshot of 32 bodies (median 0.14 ms against
  0.08; p99 0.53 to 0.59 against 0.18 to 0.51, in Node beside other jobs: provisional). The map's perf spec
  flies `scene=synthetic`, three bodies on either library: NO PERF LINE HOLDS THE MAP ON A REAL SNAPSHOT. This
  round adds one sort of the occluders (34 entries) to each build.

## Requested change

1. In map view no flare and no veiling light (the sky feature knows the camera's kind: it already leaves the
   flare out of the cockpit), and an exposure that does not adapt to a black picture.
2. The lead's word on whether a home-system map names the planets behind it and draws the home body's sphere,
   and on the step (a fade, or the lines coming in from the picture's edge with the zoom).
3. A perf line of the map on a real session's snapshot (32 bodies), beside the synthetic one.

What must NOT change: `sweep-map-translunar` and the map of the Earth-Moon mission.
