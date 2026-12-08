Status: open
From: the lead (2026-12-08, looking at the `fleet-pads` builder's pictures of the second launch site)
Owner path: src/render/terrain (the ground's materials and their choice by region), data/defs/regions/earth-madrakah.json, data/defs/render (the Earth's surface definition)
Blocking: no for a flight; yes for "photorealistic" at the second site: 16 of the 25 pads stand there

## Problem
MADRAKAH'S GROUND READS AS KA LAE'S LAVA FIELD WITH TAN BLOTCHES. From 2 km and a few hundred metres up, at noon
(docs/qa/v2/pictures/madrakah-row-2km-f60c17d6.png; the pages of f60c17d6, the vehicle lab's site view), the land is
a dark grey rock - the tone and texture of the basalt at Ka Lae - with large pale tan patches whose edges are hard
and ragged like a classification's cells. The coast of Al Wusta is pale desert: limestone and gravel plains, sand,
sabkha; nothing dark. Seen from the pads (out/screens/fleet-pads/light-madrakah-*, medium-* at Ka Lae for
comparison) the same dark ground stands under every Madrakah pad.

## Evidence
The picture above. The region's definition has an imagery source and notes of 2026-11-12 on seams and hillshade
(data/defs/regions/earth-madrakah.json): say what the near ground is drawn from at this site (the region's imagery,
the global albedo, the land cover's classes) and where the dark rock and the hard-edged patches come from.

## Requested change
The ground at Madrakah reads as its place from the pad, from 2 km and from the climb to 20 km: the right tone and
material for bare desert, no hard-edged patches at any distance, the escarpment and the shore as they are.
NO NEW DATASET IS FETCHED OR BAKED (the user's word: what more is needed is procedural; re-reading the sources that
are already baked is allowed). Pictures before and after from the three distances; the reference images (all at
Ka Lae or off the Earth) must not move.
