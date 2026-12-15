Status: open
From: planet-render (round 3; review 1's finding 5, the lead's ruling in docs/requests/planet-render-1.md)
Owner path: src/render/core/post/exposure.ts, src/render/core/post/exposureMeter.ts (the meter), RENDER_API section 13
Blocking: no for my items; yes for review 1's finding 5's line

## Problem
Where Saturn's sunlit rings are the only lit thing in the frame - from inside the planet's shadow (Cassini's most
famous view of the planet, PIA08329), or 200 km over the A ring looking along it - the meter sees nothing lit (the rings
are the giants feature's transparent pass, drawn after the histogram, depth read-only) and falls to the dark floor: the
rings burn out to a featureless white with the stars out. RENDER_API offers a hint for EMITTERS
(`addEmissiveHint(luminance, coverage)`), not for a sunlit transparent surface; the rings owe the meter a hint and the
meter has to say what kind.

## Evidence
docs/qa/v2/planet-render.review-1.md finding 5: `montage/sbs-saturn-eclipse.png`, `montage/sbs-rings-along.png` under
out/scratch/planet-render-review-1/; EV -3.2 to -4.6 and falling to the -6 floor in the shadow at 37, 15 and 6 radii and
along the A ring from 2,000, 200 and 20 km (`litFraction` 0 in all); with a sliver of the lit globe in the frame the
same rings stand at EV 7.6 and 8.5 (sunny 16 there). Lab: `/labs/giants/?giant=saturn&paused=1` then
`__giants.view({ radii: 15, phaseDeg: 0, ring: { elevationDeg: 17.05, azimuthDeg: 180 }, fovDeg: 30 })` (the camera
on the far side of the planet from the Sun, the Sun's elevation mirrored).

## Requested change
A hint for a SUNLIT transparent that the meter counts as lit geometry (pixels of that luminance and coverage in the
histogram, under the same incident-light bound as a lit surface), not as an emitter that raises the prior over sunny
16. Either a new `addLitHint(luminance, coverage)` or a flag on `addEmissiveHint`: the meter's owner chooses. What the
giants feature would send, every frame the rings are drawn, from `prepare`: `luminance` = the mean luminance (cd/m^2,
before the exposure) of the rings' visible lit pixels, computed on the CPU from the strip and the same photometric law
the ring shader uses (src/render/giants/shaders.ts RING_WGSL; sun x I/F / pi at the ring's mean geometry, the planet's
shadow taken from the same disc fraction), and `coverage` = the share of the frame the annulus covers (its projected
area clipped to the frame, less the planet's disc in front of it). It must NOT change: frames without the hint, the
Earth's and the Moon's every view (the image gate), the giants' discs beside a hull (review 1: "the meter beside the
giants and beside a hull", sunny 16 + 0.1). Acceptance (review 1's line): in the six views above the settled EV
between 4 and 8.5, no ring pixel at 255 in all three channels, the B ring darker than the A ring in the picture.
