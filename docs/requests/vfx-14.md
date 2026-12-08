Status: open
From: second-site builder 3 (packages terrain-render and ocean), on the lead's finding of 2026-12-08 (the whole mission's
pictures, `out/screens/mission-menu/sheets/sheet-06.png` and `sheet-07.png`)
Owner path: src/render/vfx (splash.ts: the crown, its mist, the droplets of its rim)
Blocking: no for a flight; yes for "photorealistic" at the splashdown

## Problem

At the splashdown at sunset (the mission through the menu, `17-splashdown-*`) THE CROWN READS AS FLAME:
`out/screens/mission-menu/17-splashdown-splash-plus-0.2s-chase.png` - a star of OPAQUE WHITE-ORANGE TONGUES standing
round the capsule, flat bright fills with hard edges, brighter than anything else in the frame;
`17-splashdown-splash-plus-1s-chase.png` - the same tongues spread into a bright orange-white smear over the capsule and
tens of metres round it, with dark ragged holes. Spray is translucent water lit by the sky and the sun: thin sheets and
droplets, grey-blue where the sky lights them, a warm glow only where the low sun shines through them from behind,
never a solid fill, never brighter than a white card in that light.

## What is not the crown

The flat pink-white blotches on the water round the capsule at +3 s (`17-splashdown-splash-plus-3s-chase.png`) are the
OCEAN's impact foam (the effects' own foam decal is off, `data/defs/visuals/plumes.json` foamDecal 0): taken by the
ocean in the same round (second-site builder 3, request ocean-24; docs/handoff/second-site.md, Builder 3) - thick only
where the water was thrown, lace that keeps its holes and thins from the hull outwards, a film from its second second,
lit as a diffuse layer that takes no more light than falls on it.

## Requested change

Say what makes the crown's sheet and mist opaque and warm-white at a low sun (its opacity over a thickness of water, the
light it takes - the sun's beam without the sky's share, a forward-scattering term that does not fall off with the
angle to the sun, an emissive or exposure term?) and make it translucent water: lit like the water and foam round it
(the sky's irradiance and the sun's, never brighter than a white card square to the sun in that light), its edges as
soft as the sheet's thinning. Pictures before | after at the splashdown's moments (+0.2, +1, +3 s), and the image gate's
`splashdown` and `parachute-descent` checkpoints listed if they move.
