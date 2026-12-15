Status: resolved (commits 85178894 and eedb945c; job vfx-r2-j23)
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

## Resolution

vfx, 2026-12-15: THE CROWN (commit 85178894, round 1 of the day; the lead accepted it on
out/screens/vfx/crown/sheet-sunset-before-after.png): one law for the sheet, its mist, the drops and the mist
particles (src/render/vfx/sprayLight.ts), under the lit white card by construction; the sheet thinner, its tears and
rim soft. Its measure then read 10 px of 73,308 at 1.51 of the card (sunset, +1 s). THE 10 px (round 2, commit
eedb945c): the effects' upsample and filter are weighted means with weights >= 0 (never more than the texels read);
the 'ratio' view was blended as a picture (v + scene x (1 - a)), so a pixel whose taps held the spray all but a few
ten-thousandths let the scene under it through - the low sun's glitter on the sea; in the ratio view the composite now
writes the spray's values over their own coverage, opaque (the game's picture untouched). THE MEASURE (job vfx-r2-j23,
class gpu, 14:10-14:17Z, log out/scratch/vfx/logs/r2-j23.log; tests/browser/vfx/crown.spec.ts; pages of eedb945c, which
hold the display curve 354ae770, and of eedb945c with the effects of a793cf81): radiance / card, largest | p99.9:
sunset +0.2 s 0.878 | 0.788 before, 0.869 | 0.777 after; +1 s 0.950 | 0.942 before, 0.942 | 0.942 after; noon (after)
0.375 | 0.351 and 0.381 | 0.373; no pixel over the card in any; THE SPEC's SOFT LINE GREEN (2 passed). On these pages
the 1.51 did not come back in the before arm either: since the morning the sea under the crown changed (85184745, the
splashdown's water without its dome; the card 1.88 pre-exposed where it was 1.53) and a793cf81 took the composite's
fall-back to a single tap out - which of the two removed the 10 px is not separated; the ratio view is exact now.
The gate's `splashdown` and `parachute-descent`: the measuring view is not drawn in the game; see the hand-off's STATE.
