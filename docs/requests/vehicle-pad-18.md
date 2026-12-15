Status: open
From: core (round picture-stability 9, item 4; the lead's list after the mission critic's item 15: docs/qa/v2/mission-pictures.review-1.md "In deep space the vehicle is lit three different wrong ways")
Owner path: src/render/vehicle/materials.ts (the hull materials `mli-gold`, `mli-silver`, `blanket-silver`, `blanket` and their textures), the capsule's and service module's detail (docking probe, radiator) where the vehicle draws them
Blocking: no for a flight; yes for the three deep-space pictures of the mission

# Request vehicle-pad-18: the craft's materials in hard sunlight - one broad clipped glint on the foil, a flat capsule, blotchy blanket squares

## What the meter did (the core's side, read on the mission's own record: out/mission/browser-mission-menu.json, pages of 32e4dea3)

The three pictures are exposed as a camera exposes a sunlit craft, and the meter is not what the critic saw:
- `08-moon-soi-enter-chase` EV100 15.15 = sunny 16 of the sun at the Earth's distance + 0.1: the incident-light bound
  (RENDER_API 13.1), held by the sunlit hull in the frame. A white card in that sun at 0.93 pre-exposed: the lit hull
  where it should be.
- `12-moon-soi-exit-chase` EV100 14.98: the rules under the sun (between sunny 16 - 0.5 and + 0.5). The full Moon in the same
  frame says the sun stands behind the camera: the capsule is FRONT-LIT.
- `13-earth-perigee-targeted-chase` EV100 15.15: the incident bound again, held by what of the stack is in the sun (its lit
  edges); the crescent Earth in the frame says the sun stands behind the craft: the faces the camera sees are in the
  craft's own shadow, lit only by the crescent's shine, and a camera exposed for the sunlit parts shows them near black
  (Apollo's photographs of the CSM in that light: the shadow side black, the lit rim bright).

## What is the craft's (the pictures, at the mission's own exposure)

1. `08`: a ROUND CLIPPED GLINT about 90 px across (x 1170-1260, y 555-640 of 2560 x 1440; 1,939 pixels at 250+ in all three
   channels; crop out/scratch/picture-stability-9/crop-08-ball.png) on the descent stage's gold foil, with its bloom over the
   structure. It is the sun's reflection in `mli-gold` (metallic 0.88, ROUGHNESS 0.5, anisotropy -0.4): a lobe that broad
   puts the sun's image, millions of times a white card, over a disc of foil, clipped, and the bloom spreads its energy.
   Real multi-layer foil is crinkled: many small sharp glints, each a few pixels, between darker facets - the critic's own
   reference ("sunlit faces bright, with small sharp glints"). Asked: the foil's normal detail at the scale of the crinkle
   (several glints per panel) and a narrower lobe per facet, so that the sun's reflection breaks into many small glints
   that clip in a few pixels each; no exposure holds one broad mirror-sun.
2. `12`: the capsule EVENLY MID-GREY "like a clay model" (x 980-1590, y 510-980), the docking probe a plain cylinder
   (x 1430-1585, y 680-820), the radiator a plain plank (x 1120-1225, y 870-980). Front light takes every shadow away (the
   light's geometry, not a fault); what front light leaves is the surface itself, and here it has none to show: no panel
   variation, no specular break-up, no edge wear catching the light. Asked: the capsule's skin and the probe and radiator
   with the detail that reads under front light (panel tone variation, fastener and seam relief, a specular that varies
   over the surface).
3. `13`: the service module's blanket as LARGE BLOTCHY SQUARES (x 900-1400, y 480-800): `blanket-silver` / `blanket` on
   `quilt_n` tiled at 0.8 m read at the chase distance as a checker of dark and pale squares in the dim light. Asked: the
   quilt's tile and its normal's contrast so that it reads as fine crinkle (the critic: "blankets show fine sharp crinkle
   with mirror glints"), not as squares.

## What the core does meanwhile

Nothing of these is the meter's: the exposures are those of a sunlit craft (round picture-stability 9's hand-off, item 4,
has the table). The meter's own rule for a hull in its own shadow with nothing in the sun's beam (rule 12, round 9) is the
core's; it does not apply to 13, whose lit edges hold the daylight exposure as they would hold a camera's.
