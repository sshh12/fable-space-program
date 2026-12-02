Status: open
From: core-support (shared-code maintainer; by the lead's decision of 2026-12-01 on the sheets of the sky rule: "under the overcast the scene itself is wrong, not the curve")
Owner path: src/render/ocean (which sky the water reflects under a cloud deck), src/render/atmosphere (the sky the deck shows from below, and what of it the ocean is handed)
Blocking: yes   (the ocean's and the atmosphere's first item of their round: the reference images `ocean-climb-2m` and `ocean-climb-200m` cannot be both exposed for the sea and keep their sky while the sea stands at a twentieth of it)

## Problem
Under an overcast the sea is far too dark against the sky above it, in scene-linear luminance, before any
curve or meter. The reference (out/qa/ref/INDEX.md, sea-surface-close/rough-sea-nato.jpg): "Sea Y 0.13
(85,95,104) is 0.2x the overcast sky (207,211,215)"; the section's words: "The sea mirrors the sky. Under
overcast it is ~0.2x the sky". Ours stands at 0.03 to 0.10 of its sky, and the far sea just under the
horizon, which looks at the low sky at grazing incidence and must come close to it (Fresnel goes to 1
there; a rough sea keeps half and more), stands at 0.10 to 0.17 of the sky's band just above the horizon.

So no exposure shows both: with the sea where a camera puts an overcast sea (display Y 0.124 and 0.125 in
the two ocean-climb views, the meter's sky rule as it is since ff09ca5) the sky's bulk stands at 2.5 to 3.3
pre-exposed and is white; held at the sky (as it was until 7a33550) the sea was near black. With the sea
at a fifth of its sky the rule would hold that sky at 0.7 with the sea at 0.14, and nothing would clip.

## Evidence
Scene-linear luminance, cd/m2, of three frames already taken (the look-1 pictures of the meter's A/B, in
which nothing is clipped: `out/screens/core-support/curve-ab/meter2/look1/`; each pixel's display luminance
taken back through look 1's grey curve and the frame's exposure; checked against the meter's own
histograms of the same frames, which are scene-linear by construction: sea 168 against 173, 228 against
225, 270 against 267; sky 3,599 against 3,597, 3,264 against 3,298, 2,507 against 2,543). Medians of bands
of rows; "just over / under the horizon" = 0.8 to 4.5 % of the frame's height from it. Script:
`out/core-support/core_support_overcast_ratios.ts`.

| frame | sky just over the horizon | sky, all | far sea just under the horizon | sea 10-25 % under it | near sea (lowest quarter) | sea, all |
|---|---|---|---|---|---|---|
| `ocean-climb-2m` (2 m, pitched 20 degrees down, the sun 40 degrees up behind the deck) | 6,369 | 3,599 | 638 | 536 | 68 | 168 |
| `ocean-climb-200m` | 6,449 | 3,264 | 1,066 | 588 | 102 | 228 |
| splashdown under overcast (the ocean's `overcast-sea-sun35`, the camera 26 m from the capsule, pitched 6 degrees down; the columns of the capsule left out) | 2,643 | 2,507 | 423 | 421 | 143 | 270 |

| ratio | `ocean-climb-2m` | `ocean-climb-200m` | splashdown under overcast | reference photograph |
|---|---|---|---|---|
| far sea / the sky's band just over the horizon | 0.100 | 0.165 | 0.160 | the horizon nearly closes under an overcast |
| the sea's median / that band | 0.026 | 0.035 | 0.102 | |
| the sea's median / the sky's median | 0.047 | 0.070 | 0.108 | about 0.2 (display values; a camera's shoulder makes the scene's ratio somewhat smaller) |
| near sea / that band | 0.011 | 0.016 | 0.054 | |

Two things in these numbers, which may or may not be one cause:
1. THE FAR SEA DOES NOT MIRROR THE LOW SKY. Just under the horizon the sea is seen at a degree or two of
   grazing; whatever the sky shows just above the horizon (6,400 cd/m2 in the two ocean-climb views: the
   bright band under the deck's edge) should come back at half of it and more. It comes back at a tenth
   to a sixth. Which sky does the water reflect under a cloud deck: the clear-sky tables (dark under an
   overcast sun), an environment probe taken at the vessel, the deck's own underside?
2. THE SEA LOOKED DOWN ON is at 1 to 5 % of the sky near the horizon and 2 to 6 % of the sky overhead
   (the top of the frame: 2,913, 2,702 and 2,586 cd/m2). A flat water surface seen 20 to 40 degrees down
   reflects 2 to 4 % of the sky it faces, a rough one more, and the light leaving the water adds its own
   share of the deck's illuminance: is the sea's diffuse (water-leaving) term lit by the sky's light under
   the deck, or only by the sun's beam, which the deck takes away?
And for the atmosphere: the band under the deck's edge is 1.8 to 2.0 times the sky's median in the two
ocean-climb views (6,400 against 3,300 to 3,600) and the sky's median stands at 0.11 to 0.14 of a white
card in that sun's beam: is that the overcast the ocean is handed for its reflection, or a different one?

## Requested change
Find which sky the sea reflects and is lit by under a cloud deck, and make it the sky that is drawn above
it; then the three frames above measured again in scene-linear luminance (the script takes any look-1
frame with its `meterInput()`; `CoreRenderer.meterInput()` gives the two histograms directly), with the
far sea at half and more of the sky's band above the horizon and the sea's median near a fifth of the
sky's, or the reason it should not be. The meter and the curve are not to be changed for this: the sky
rule (RENDER_API 13.1, rule 1) already lets an overcast sky stand at 0.95 before it acts, and it will
not act at all once the sea is where the reference has it.

## Resolution
(open)
