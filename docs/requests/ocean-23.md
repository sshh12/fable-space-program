Status: open
From: the lead (2026-12-08, looking at the `fleet-pads` builder's pictures of the second launch site)
Owner path: src/render/ocean (the water's colour from depth and the bed; the far sheet's shading), the Earth's ocean definition
Blocking: no for a flight; yes for "photorealistic" at the second site

## Problem
THE SEA OFF MADRAKAH IS GREY-BROWN. From 2 km and a few hundred metres up, at noon under a clear blue sky
(docs/qa/v2/pictures/madrakah-row-2km-f60c17d6.png; the pages of f60c17d6), the water from the cliff's foot out to
several kilometres is a murky grey-brown with a fine regular ripple, turning blue only near the horizon; the surf's
white line at the shore shows that it is the sea. Off Ka Lae the same renderer gives a deep blue (the reference
pictures pad-noon, shoreline). The Arabian Sea over this shelf is blue-green from the air.

## Evidence
The picture above. A reading, not traced: where the bathymetry says shallow, the bed's colour shows through at a
depth and over a distance at which real shelf water (tens of metres) shows none of it; or the bed's albedo here is
the land's dark rock.

## Requested change
Say which it is (the depth the data gives off this coast, the attenuation the water's colour is computed with, the
bed's albedo) and make the shelf sea read as sea from the pad, from 2 km and from 20 km. NO NEW DATASET (the
user's word). The sea's reference pictures (all at Ka Lae) must not move: the exact spec and the image gate.
