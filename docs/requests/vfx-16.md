Status: resolved (commit 0421518e; the game's c4-entry cameras not flown - for the lead's look)
From: the lead (2026-12-15), on looking at the night entry under the display curve with a shoulder and the meter's aim
by night (picture-stability round 4, commits e19f04d5 and 14c7a5c6)
Owner path: src/render/vfx (the reentry shock layer: its sheath, its rim)
Blocking: no (the entry flies; at night its picture is a hot disc with a rim that reads as smoke)

# Request vfx-16: an emitter has no dark parts - the entry sheath's rim reads as smoke

## What is seen

`out/screens/picture-stability-4/j5-entry/c4-entry-night-16m-look4-aim.png` (the capsule at peak heating by night, the
camera 16 m ahead and aside, the exposure as the meter's aim by night now sets it): the sheath's centre is a warm white
disc, which is right for the hottest gas in a dark frame - and ROUND ITS RIM STAND GREY-BROWN MOTTLED PATCHES, darker
than the gas behind them, with soft dark edges: they read as dirty smoke lit from behind. Under the old exposure the whole
disc was that grey mottle (`c4-entry-night-16m-look3.png`): the exposure was hiding nothing, the mottle is drawn.

By day the same view (`out/screens/picture-stability-4/scene-pairs/c4-entry-day-16m.png`, right half) shows the disc with
its shield's rim and an inner ring and no mottle to speak of: the fault is plainest where nothing else lights the frame.

## The law

A SHOCK LAYER IS GAS THAT EMITS. It adds light and takes none away: where it is thin it is dim and transparent, where it
is thick it is bright; its structure is brighter streaks in a dimmer glow, never darker patches on a brighter ground.
Its colour follows its heat - the hottest white with a warm cast, cooling outward through orange to a dim red at the
edge where it leaves the shoulder - and what is behind it (the stars, the capsule's own dark body) shows through where it
is thin. Nothing in it is grey.

## Asked

1. NAME what draws the dark mottle (a noise that multiplies below 1 an already composed colour; an alpha that covers
   instead of adding; a smoke or ablation layer drawn with the sheath) before changing anything.
2. The sheath by the law above, at night and by day, at 16 m, 60 m and 120 m: before | after sheets, the same cameras
   as picture-stability's pairs (its spec's cases `c4-entry-*`), and twelve frames across one second (it must flow, not
   boil).
3. The gate's own checkpoint `reentry-peak-heating` moves if the sheath changes: named with its diff box, the lead
   re-records after a look.
4. The cost: the effects' own budgets, a before | after pair in class gpu-quiet.

## Not asked

The exposure by night (the core's, settled: the emitter's hottest part at the shoulder's top). The capsule's own
glow (the vehicle package's wall heat).

## Resolution (vfx round 2, 2026-12-15; commit 0421518e)

1. WHAT DREW THE MOTTLE: not a cover - src/render/vfx/plasma.ts is purely additive (its march leaves the transmittance
   at 1). The dark patches were HOLES IN THE EMISSION: (a) the shock layer's noise multiplied its glow by
   max(0.15, 1 + swing) - down to 0.15 where the noise was low; (b) the sheath's and the wake's streamers were the
   product of three noise scales, whose least is a fiftieth of their mean. Cooled to orange and dim at the night
   exposure, those holes read as dark smoke on the rim.
2. THE LAW: the layer's swing below its mean is held to a quarter of its swing above (the glow under the streaks 0.8 of
   the layer, the mean about the old one); the streamers are 0.44 + 0.5 x the product (half the mean glows under them,
   the same mean). Colour, heat and the transparency of thin gas unchanged.
3. SHEETS (job vfx-r2-j23, pages of eedb945c which hold the curve 354ae770, before = the effects of a793cf81): the vfx
   lab's entry, tests/browser/vfx/b11look.spec.ts - out/screens/vfx/b11-look/sheet-night-entry-front-still-before-
   after.png (16 m ahead and aside, by night: before, dark grey-brown blotches between the bright streaks of the face;
   after, a smooth warm glow with fainter streaks), sheet-night-entry-still-before-after.png, sheet-day-entry-still-
   before-after.png; twelve consecutive frames <81264d44|eedb945c>/<view>-strip.png: they flow, no boil. NOT FLOWN: the
   core's c4-entry cameras in the game at 16, 60 and 120 m.
4. THE GATE's reentry-peak-heating: the hand-off's STATE (vfx round 2) names it with its box after the compare.
5. COST (job vfx-r2-cost3, class gpu-quiet, the perf spec's reentry): mean 0.397 / 0.398 ms before, 0.402 / 0.400
   after, budget 1.2 - nothing measurable.
