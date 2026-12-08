Status: open
From: planet-render (round 1, 2026-12-08; decision P3 of the round: the hand-over from the far image to a giant's deck is continuous in light)
Owner path: src/render/sky (feature.ts `prepareImpostors`, `lambertAlbedoOf`; shaders.ts `IMPOSTOR_WGSL`, the test "does this pixel show the body's own geometry")
Blocking: no (the steps it causes are measured and stated in docs/handoff/planet-render.md; the far image is right for the bodies it was made for)

## Problem
A giant's deck (src/render/giants) is the ellipsoid of `BodyDef.shape`; the far image assumes the sphere of
`BodyDef.radius` in two places:

1. **Its size.** The far image's disc and its flux use `R = def.radius` (the mean radius), the deck's disc is the
   ellipsoid's projection: seen from the equatorial plane pi a c, from a pole pi a^2. Against pi R^2: Jupiter
   -2.2 % / +4.6 %, Saturn -3.4 % / +7.1 %, Uranus -0.8 % / +1.6 %, Neptune -0.6 % / +1.2 %. The light of the two
   differs by that at the hand-over (both at the same geometric albedo per unit of projected area).
2. **"Over the geometry".** A pixel counts as the body's own when `distance(pos, centre) < R x 1.02 + 2e-6 |centre|`.
   The deck's equator lies at a / R = 1.0226 (Jupiter) and 1.0350 (Saturn): an equatorial band of the deck is not
   recognised as the body there and the image is ADDED to it instead of replacing it. At hand-over sizes (4 to
   12 px) the band is a fraction of a pixel; it grows with the body.

And one assumption the deck cannot give (a finding of the round, not the sky's error): the far image is a Lambert
sphere of the geometric albedo, coloured by `render.meanColor`. A Lambert deck under its Rayleigh shell does not
reach the published geometric albedos with albedos at or under 1 (the G-buffer's ceiling): measured in the
hand-over below. Whether the far image follows the deck (its law and its measured full-phase brightness) or the
deck gains a backscattering law (request core-14's owner, the lighting) is the lead's decision.

## Evidence
src/render/sky/feature.ts lines 341-347 (`lambertAlbedoOf`), 399-404 (`R = def.radius`, `diameterPx`);
src/render/sky/shaders.ts line 350 (the 1.02 test). Shapes: data/defs/bodies/{jupiter,saturn,uranus,neptune}.json.
The hand-over measured in the giants lab: tests/browser/giants/giants.spec.ts ("the hand-over from the far
image"), its numbers in out/screens/planet-render/measures.json under `jupiter-handover` and in
docs/handoff/planet-render.md (acceptance d).

MEASURED (giants lab, Jupiter at phase 0.5 degrees, fov 60 at 1280 x 720, stars off; the light of everything in a
box of +-(radius + 64) px about the body, as geometric albedo: E_camera / (E_sun (R / d)^2), R = BodyDef.radius;
pages of 4203eba5, out/screens/planet-render/measures.json `jupiter-handover`):

| diameter px | far image weight | measured p | r / Y, b / Y |
|---|---|---|---|
| 3 | 1.00 | 0.165 | 1.025, 0.895 |
| 4 | 1.00 | 0.247 | 1.016, 0.905 |
| 5 | 0.79 | 0.232 | 1.039, 0.894 |
| 6 | 0.32 | 0.320 | 1.026, 0.909 |
| 7 | 0.01 | 0.369 | 1.018, 0.916 |
| 8 to 14 | 0 | 0.358 - 0.374 | 1.014 - 1.022, 0.909 - 0.920 |

The deck alone (7 px and over) holds 0.36-0.37 (its normalisation stops at the G-buffer's ceiling: 0.30 by its
model, request core-14 and the round's hand-off). The FAR IMAGE where it alone stands (3-4 px, weight 1) holds
0.17-0.25, a third to a half of the 0.52 it is made to carry, and its share grows with its size: the light rises
by half across the hand-over. Please look at the far image's flux with this measure (a body at 3 to 6 px against a
black sky): if the measure is wrong, say how, and the giants spec takes the right one. The colour holds within
2 % across the hand-over (r / Y 1.02-1.04, b / Y 0.89-0.92; render.meanColor's b / Y is 0.84: the shell adds
blue).

## Requested change
For a body with `BodyDef.shape`:
1. The far image's disc and flux from the ellipsoid's projected area as the camera sees it: the projected ellipse
   has the semi-axes a and c' = sqrt(a^2 sin^2(e) + c^2 cos^2(e)), e the camera's elevation over the equatorial
   plane, and the area pi a c'; its radius in pixels the equatorial one (or the ellipse itself).
2. The geometry test against the ellipsoid (the body's sphere space: scale the offset by R / a across the spin
   axis and R / c along it before comparing with R x 1.02), or against `max(a, c) x 1.02`.
What must NOT change: every body without a shape, to the bit.
