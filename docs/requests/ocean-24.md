Status: open
From: the lead (2026-12-08, looking at the second-site round's pictures)
Owner path: src/render/ocean (the near field's foam: its patches near a shore)
Blocking: no for a flight; yes for "photorealistic" at both launch sites' shores

## Problem
ON THE NEAR-SHORE WATER LIE BRIGHT WHITE FLAT SHAPES. In docs/qa/v2/pictures/madrakah-noon-before-after-9793f9d9.png
(the right column: the row from 2 km and the shore from the cliff's edge) the sea off the cliff carries scattered
white blotches with hard outlines, a few metres to tens of metres across, flat and uniformly white: they read as
paper on the water, not as foam (broken, streaked along the wind, thinning into lace, darker where it is thin).
The second-site round's builder saw the same at Ka Lae's 600 m camera and says it stood there before its round.

## Evidence
The picture above; out/screens/second-site/after-9fddc0b6/ (the same cameras on the round's last commit);
out/screens/second-site/afterKalaeAlone-9fddc0b6/ for Ka Lae.

## Requested change
Say what they are (the foam map's patches where waves break on a shoal? the whitecaps' mask at a coarse level
without its lace? ring waves or a wake of something?) and make the near-shore foam read as foam from 100 m, 600 m
and 2 km. The sea's reference pictures at Ka Lae will move by it if the fault is in them: the list and the crops
to the lead, who looks and re-records. The exact spec's asserted pairs stay at 0 px; the perf ceilings hold.
