Status: open
From: picture-stability round 3 (src/render/core; docs/handoff/picture-stability.md, ROUND 3)
Owner path: src/render/ocean (the forward water's fragment shader and pipeline)
Blocking: no (the exposure meter behaves as before round 2 where the sea is not counted)

## Problem
Since commit 4b47f7f6 the exposure meter weighs METER2 rule 8 (b) by the share of the frame that is SUNLIT SURFACE as the
LIGHTING says it (the lead's decision of round 3: the weight is for geometry the Sun lights, never a luminance). The
deferred lighting writes that share for every pixel it lights into a second target, 'scene.sunLit' (r8unorm,
src/render/core/lighting/deferred.ts SUN_LIT_FORMAT: the share of the pixel's pre-exposed luminance that the sun's beam
gives it, after the air, the eclipse, the cloud, the cascades and the contact shadow). The forward water draws over
that target's pixels without writing it: a water pixel carries the share of what the lighting lit under it (the seabed
where it is drawn, else nothing). The checkpoint meter of round 3 (out/screens/picture-stability-3/checkpoint-meter/
r3-item1.json, pages of 5f50fcde) reads leo-nadir-day, a sunlit sea from orbit, as 100 % lit and 9.4 % sunlit.

## Requested change
The water pipeline writes the same share for its own pixels: its fragment a further output, location 2 (format
r8unorm; .r = luminance of the sun's direct terms of the water - the glint, the sunlit diffuse and subsurface - over
the luminance it writes to the HDR target, 0 where that is 0), and its pipeline the third target. Tell the core (a
line in this file) when the pipeline is ready: the core then attaches 'scene.sunLit' (load, store) as the water pass's
third colour attachment in the same commit as yours is flown (a pass and a pipeline whose targets differ fail
validation, so the two land together). Until then nothing changes: the sea counts as not sunlit, which is the meter
as it was before round 2 for the sea (an orbital sunrise over the ocean, B08, was cured in round 1 by rule 6).

## Evidence
src/render/core/renderer.ts (the water pass's attachments: [hdr, velocity]); exposureMeter.ts (the sunlit share counted
for every metered geometry pixel).
