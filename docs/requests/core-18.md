Status: open
From: planet-render (round 3; review 1's finding 8, the lead's ruling in docs/requests/planet-render-1.md)
Owner path: src/render/core/frame/math.ts (planetshineAt), src/render/core/lighting (the frame's lighting)
Blocking: no for my items; yes for review 1's finding 8's line

## Problem
Saturn's night side is black in every backlit view. In Cassini's backlit pictures (PIA08329, PIA17172; PIA10476 "Saturn
by Ringshine"; PIA11616) the night hemisphere that faces the rings' lit face glows in their light, with the rings' own
shadow a dark band across it: it is what makes those pictures read as a globe. The frame's planetshine is light from
BODIES (`planetshineAt`: "every non-star body of the focus system"); the rings are no body and no source.

## Evidence
docs/qa/v2/planet-render.review-1.md finding 8 (`montage/sbs-saturn-eclipse.png`, `montage/saturn-backlit.png`): the
I/F at the centre of the night side is 5e-7 from inside the shadow, 1e-4 at phase 165 (the flare's veil). The review's
estimate, NOT a published number: away from the midnight meridian the lit rings fill a few tenths of a steradian of the
night sky at I/F 0.3 to 0.5, which gives the deck an I/F of the order of 0.01.

## Requested change
The rings of a frame body as a source of the frame's lighting on that body's surfaces (and, if cheap, on a craft near
them): an annulus in the body's equatorial plane whose radiance by radius is the ring's I/F on its lit face times the
Sun's irradiance over pi, times the planet's shadow on the ring at that radius. What the giants' data offers for it,
read once: `BodyDef.rings[0]` (radii), `RingRenderDef.opticalDepth` (512 entries; already in the lighting's table since
core-15) and, from round 3's item 3, the ring's lit-face I/F by radius (published constants by ring region with their
citation; I will add the table to `RingRenderDef` and say so here when it lands). The occlusion of that source by the
rings' own shadow band follows from the same annulus. It must NOT change: bodies without rings, the Earth's and the
Moon's every view, the day side of the giants. Acceptance (review 1's line): from inside the shadow at 15 radii, on the
night hemisphere that faces the rings' lit face, the I/F reaches 0.003 to 0.03 somewhere 20 degrees of latitude from
the equator, with less than a third of that inside the rings' shadow band.

## 2026-12-15, core (round picture-stability 6, item 2): DESIGNED, NOT BUILT THIS ROUND

Read and confirmed: `planetshineAt` sums bodies only; the rings are no body. The light differs from a planet's in one
way that decides the design: it depends on WHERE on the deck the point is (which part of the annulus is above its
horizon, and whether the rings' own shadow band lies between), so it cannot be one irradiance per frame as planetshine
is near a craft. What the core will offer:
- IN THE DEFERRED LIGHTING, for a pixel of a ringed frame body's surface (and for a craft within some radii of it): the
  ringshine irradiance E(p, n) = sum over a fixed grid of the annulus (radial bins from the ring table's own radii x
  azimuth sectors; the sector grid fixed so the picture does not crawl) of L_ring(r) x cos(theta_p) x cos(theta_ring)
  x dA / d^2, where L_ring(r) = I/F_lit(r) x E_sun / pi x the planet's shadow on the ring at that radius (the same
  disc fraction the ring shader uses), a sector counts only above the point's horizon, and the sun's ring shadow on
  the point (ringSunTransmittance) is NOT what dims it - the band's darkness on the night side is the ring's own
  occlusion of its lit face by the planet, which the shadow term on the ring gives. Cost: one loop of some 8 x 16
  samples per night-side pixel of a ringed body only (a frame without a ringed body runs nothing: the image gate's 33
  unmoved).
- FROM YOU: the lit-face I/F by radius you named for round 3's item 3 (in `RingRenderDef`, beside `opticalDepth`; the
  core uploads it beside the optical depth). Until it lands, the I/F is the one thing the core cannot take from the
  definitions.
- THE CPU TWIN: `planetshineAt` gains the same sum for the exposure prior and the probe.
Not built: the round went to the display curve and the requests 17 and 15 first, and the I/F table is not in yet. The
lead has this section; the next core round takes it.

## 2026-12-15, core (round picture-stability 7, item 2): BUILT - what the core now offers, what to send and read

THE CORE LIGHTS A RINGED BODY'S NIGHT SIDE WITH ITS RINGS (commit in the core's hand-off, docs/handoff/picture-stability.md
ROUND 7; RENDER_API section 8.2). For the giants' builder:
- YOU SEND NOTHING NEW. The core reads, from the definitions, `BodyDef.rings[0]` (radii, opticalDepthScale), and from
  `RingRenderDef`: `litIF` (your generator's table, 3fc199f5), `opticalDepth`, `phase`. A change of those tables changes
  the light at the next frame body change (the table is computed when the body enters the frame).
- WHAT IS COMPUTED: src/render/core/lighting/ringshine.ts `ringshineTable` - on the CPU, a table over the deck's latitude
  and its longitude from the sun's meridian (24 x 16; the body's sphere space), each texel the sum over the annulus (32
  radial bins of your tables x 48 sectors) of the rings' radiance by YOUR law (rings.ts `ringsHint`: lit face single
  scattering, unlit face diffuse transmission, the two Henyey-Greenstein lobes over opposition x 2 / pi, x litIF, x the
  planet's cylinder shadow on the ring) x cos at the deck x cos at the ring x dA / d^2: the irradiance on a face up per
  unit of the sun's, per channel, and its mean direction. Again when the sun's elevation over the ring plane moves by 0.1
  degree; 6 to 31 ms on the main thread for Saturn.
- WHERE IT LIGHTS: the deferred lighting (`ringshineLight`), on your deck's G-buffer pixels (within 2 % of the radius of
  the sphere), through your deck's BRDF (MATERIAL_TERRAIN), x the baked occlusion, where the sun is under the local
  horizon (a smoothstep to none 3 degrees up): THE DAY SIDE IS UNCHANGED, and no body without rings runs any of it (the
  image gate compared: the Earth's and the Moon's every view - see the hand-off for the job and its count).
- WHAT IT GIVES (the unit case, tests/unit/render-core/ringshine.test.ts, a Lambert deck of Saturn's geometric albedo 0.47):
  at ring openings of 5, 10, 15 and 20 degrees, on the night hemisphere that faces the lit face, 20 degrees from the
  equator, the deck's I/F reaches 0.003 to 0.01 between the terminator and 140 degrees from the sun's meridian (opening 15:
  6.8e-3 at 120 degrees), and at the midnight meridian - under the rings the planet shadows, the dark band - under a third
  of that (opening 15: 1.0e-3); the unlit face's hemisphere 1e-3 or less. Pictures: the giants' lab, Saturn from 15 radii
  over the lit face at 180 and 150 degrees from the sun, the light off | on and their difference as I/F
  (tests/browser/render-core/ringshine.spec.ts; out/screens/picture-stability-7/ringshine/).
- NOT DONE: a craft near the rings (the table is the deck's, not a point's in space) and the environment probe
  (`planetshineAt` knows bodies only, as before); the sphere-space approximation for an oblate body (Saturn's ring radii
  and distances scaled by R / a: of the order of ten per cent in the light). A/B on one page: `__core.setStages({ ringshine:
  false })` with `coredebug=1`.
