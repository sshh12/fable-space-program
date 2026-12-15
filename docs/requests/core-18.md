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
