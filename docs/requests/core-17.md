Status: resolved (commits 52debe0a and daee2b6c) on the core's side; the giants feature's call is yours (below). The camera inside the shadow: the meter's rule 10, approved by the lead and built (daee2b6c; section of 2026-12-15, second part).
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

## Resolution (2026-12-15, core, round picture-stability 6; commit 52debe0a)

WHAT THE CORE OFFERS: `coreOf(ctx).addLitHint(luminance: number, coverage: number): void` (src/render/core/coreApi.ts;
RENDER_API section 13, "Sunlit transparents"). The meter's owner chose a new call, not a flag on `addEmissiveHint`: the
two are read by different rules, and a flag would have let an emitter's prior and rules 3, 4 and 7 see the rings.
What the meter does with it (post/exposure.ts `LitHint`, `withLitHints`, `MeterInput.lit`): the hint's pixels go into
the histogram of lit geometry at its luminance (`coverage x samples` at the luminance's bin) and its coverage into the
sunlit share of the frame (`sunLitFraction`, rule 8 (b)). Every rule then reads the rings as a sunlit surface: the lit
share and "something lit is in view" for the prior, the rules under the sun (the cap half a stop over sunny 16, the
quarter stop), the evidence of surfaces in the beam (bound from below, incident-light bound). No emitter's prior, no
rule 3, 4 or 7. In an interior view the rings are part of what is seen beyond the cabin. A frame without the hint is
metered to the bit as before (every recorded input of tests/unit/render-core/fixtures/meterRecords.json; unit test
tests/unit/render-core/exposureLitHint.test.ts), so the Earth's and the Moon's views and the giants' discs beside a
hull cannot move by it.

WHAT TO SEND, from `prepare`, every frame the rings are drawn and in view (as you proposed): `luminance` = the mean
luminance in cd/m^2, before the exposure, of the rings' VISIBLE pixels (lit face or unlit face as the eye sees it, the
planet's shadow on the ring at what it is: shadowed parts count at their luminance - the meter wants the mean of what is
drawn); `coverage` = the share of the frame the annulus covers, clipped to the frame, less the planet's disc where it is
in front. Where the rings are drawn over the lit globe, both count (the globe's pixels are already in the histogram):
do not subtract the globe behind the rings. One call per ring system (or one per ring region if you prefer a better mean:
the calls add up). Values that are not finite, or not over 0, are dropped.

WHAT IT GIVES, on the meter's own arithmetic (the unit test; Saturn's sun 1,395 lux, the A ring at I/F 0.5 = 222 cd/m^2
on 30 % of the frame):
- ALONG THE A RING, the camera in the sun, the rings the only lit thing: EV -6 (the floor) -> 8.6, sunny 16 of Saturn's
  light + 0.1 (EV 8.63; the incident-light bound, as for a sunlit hull); the A ring at 0.47 pre-exposed (look 4: 181
  of 255), a B ring at I/F 0.6 at 0.56 (196). Inside the request's EV 4 to 8.5 within 0.13.
  (out/scratch/picture-stability-6/ringsMeter.ts prints these.)
- FROM INSIDE THE PLANET'S SHADOW (no sun at the camera: sunVisibility 0): EV -6 -> 9.54. The rules under the sun hold
  by the light AT THE CAMERA, which is none there, so the rings are metered as lit ground is in a dark frame - their
  mean to mid-grey with the compensation curve: the A ring alone at 0.25 pre-exposed (look 4: 136 of 255), not white;
  in a frame of several rings the mean sits among them, and which ring is darker in the picture is the rings' own
  photometry (lit or unlit face, as your shader draws it): one exposure for the frame cannot reorder them. That is
  1.0 EV over your line's 8.5 (the rings a stop darker than beside a
  sliver of the lit globe). To hold them at sunny 16 of the unoccluded sun from inside the shadow is a NEW RULE OF THE
  METER (a told sunlit surface brings the incident-light bound of the sun it is lit by, whatever the camera's own
  light): proposed to the lead (docs/handoff/picture-stability.md, ROUND 6 STATE), not built.
TO RE-FLY: your six views of review 1's finding 5 with the call in, on a commit of yours that has it.

## 2026-12-15, second part (core, round picture-stability 6; commit daee2b6c): THE METER'S RULE 10, by the lead's decision

The lead approved the proposal above. RULE 10 (post/exposure.ts METER2 text; RENDER_API 13.1): a told sunlit surface
brings the incident-light bound of the sun that lights it - the unoccluded sun (`sunIlluminance`: after the air, not the
occluder) - whatever light stands at the camera: the told surfaces whose luminance is at a quarter of a white card in
that sun and more, over 0.02 to 0.2 % of the frame, hold the exterior target no darker than its sunny 16 + 0.1. Not at
twilight where the sky counts, not where one emitter fills the frame, never in a cabin; without a told surface nothing
changes. ON THE METER: the rings alone from inside Saturn's shadow now EV 8.63, as with the camera in the sun (it was
9.54 by their mean) - inside your EV 4 to 8.5 within 0.13, the A ring at 0.47 pre-exposed (look 4: 181 of 255). Nothing
more for you to send: the same `addLitHint` call.
