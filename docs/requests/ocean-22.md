Status: open
From: terrain-render (second round, 2026-12-04; by the lead's word after the pads' wires - docs/handoff/terrain-render.md section 16.6)
Owner path: src/render/ocean/** (the near field's hand-over: what the opaque buffer holds where the ocean will draw the near sea). The terrain's side is one line: src/render/terrain/shaders/surface.ts:1367, the far sea sheet discarded inside the near field
Blocking: no for any picture today (the lead re-records `pad-noon` and `pad-sunset` with the note); yes for "a picture is a function of the scene" wherever a thin object stands over near water. For the ocean's next round

## Problem

UNDER THE OCEAN'S NEAR FIELD THE OPAQUE BUFFER HOLDS WHATEVER THE TERRAIN'S HORIZON CULL LEAVES. Inside
`nearFieldFadeStartM` (15 km, data/defs/render/earth.ocean.json) the terrain does not draw its sea sheet - the
fragment is discarded - and the ocean draws that water later, in its forward pass. Through that hole a line of
sight from a camera near the shore dips some hundreds of metres under the sea level and comes up again on the
far side of the horizon: what the G-buffer holds in such a pixel is the UNDERSIDE OF THE FAR SEA SHEETS AND
THEIR SEABED, 140 TO 210 km AWAY, where a tile out there is selected and taken for in view, and NOTHING where
none is. Which of the two is decided by the horizon test of tiles nobody can see. An eye never sees it: the
ocean's water covers every one of those pixels, and deep water takes nothing from the fragment under it. But
whatever reads the depth and the motion of the opaque buffer there reads those of geometry on the far side of
the planet, or of nothing - and a thin object over the near sea (the pad's lightning masts' wires, a pixel
wide) is resolved against it.

It moved two reference images by itself: from 1d1906cc on (the terrain's selection made a function of the
view: request ocean-15) `pad-noon` differs in 200 pixels and `pad-sunset` in 127, on every load, all on the
wires, and nothing an eye can see in the ground or the sea behind them changed. Any later change of the
horizon cull, of a tile's bounds or of the far sheets moves such pixels again.

## Evidence

Headless, `tools/terrain/view-select.ts` (the view of `pad-noon` built as its page builds it, selected on the
real tiles with the quadtree as it is and with that of 1d1906cc's parent e69fca38; the current one gives the
browser's own counts of the page to the unit: 309 selected, 107 in view, 72 with a sea sheet, level 17). The
rectangle of the wires, x 389-523, y 195-266, 9,720 pixels:

- WHAT THE EYE SEES (every drawn tile rasterised with its sea sheet): the same tile, quadrant and layer at the
  same distance in every one of the 9,315 covered pixels, before and after. 0 differ.
- THE OPAQUE BUFFER (the sheet left out inside 15 km, as the shader leaves it out): 1,624 pixels differ, ALL
  IN ROWS 202 TO 225. Before, 2,716 of the 9,720 pixels held nothing and the others far-side geometry; now
  1,758 hold nothing. Of the 1,624: 286 that held quadrants 0 and 1 of the level-7 tile 1/7/92/86 (141 to
  169 km away) hold nothing now; 1,244 that held nothing hold quadrant 0 of the level-5 tile 1/5/23/21 (161
  to 210 km); 94 hold that quadrant where a level-7 quadrant stood. The horizon is 48 km away from the
  camera's 183 m.
- The commands: `npx tsx tools/terrain/view-select.ts select after.json`;
  `SELECT_QUADTREE=<a copy of e69fca38's quadtree.ts beside its lod.ts and tileMath.ts> npx tsx tools/terrain/view-select.ts select before.json`;
  `npx tsx tools/terrain/view-select.ts cover before.json after.json 389,195,523,266` (what the eye sees: 0
  differ) and `... cover before.json after.json 389,195,523,266 15000` (the opaque buffer: 1,624 differ).
- In a browser: the image gate, compare only, pages 2e215010 - `pad-noon` 200 pixels by up to 32 levels,
  `pad-sunset` 127 by up to 30, the same on each of three loads; the other 31 checkpoints the same.

NOT SHOWN: which pass makes the wires' pixels follow that buffer. The ocean's forward pass writes depth and
motion itself where it draws water (`ocean.surface`: `depthWriteEnabled`, its second target is the velocity),
so behind it the sea's pixels are defined; what reads the hole is in front of that pass or beside it (the
opaque passes over the G-buffer, the reactive mask drawn in preTransparent, the temporal resolve's
neighbourhood of a pixel the wire only partly covers). The reading "it is the temporal resolve" is by where
the pixels are - only on geometry a pixel wide - and by no run. Nor was a moving camera flown: that a thin
object over the near sea is then resolved against the wrong motion follows from what the buffer holds, and
was not looked at in a picture. `pad-sunset` was not built headless (the same rows, read as the same thing).

## Requested change

A DEFINED THING IN THE OPAQUE BUFFER WHERE THE NEAR SEA WILL BE DRAWN: a function of the view and the sea
alone. The lead's word for it: THE SEA LEVEL'S DEPTH AND MOTION WRITTEN WHERE THE TERRAIN LEAVES ITS SHEET
OUT, THE COLOUR UNTOUCHED. How is the owner's; two things the terrain's side knows about it:

1. The seabed under shallow near water is in the same buffer and is real: the ground of this side, a few
   metres under the surface, which the ocean's shading of the shore reads. Whatever is written must not stand
   in front of it for that read - the sea level's depth where NO ground of this side lies under the water (the
   line of sight leaves the near field under the sea level), or a write the ocean's own read looks past.
2. If the terrain's sheet is to do the writing (depth and velocity kept inside the near field, its colour and
   material targets masked), that is a pipeline of the terrain's and a request back to terrain-render: the
   sheet is drawn by `terrain.water`, and its fragment knows the near field already (`oceanNearField`).

What must not change: the sea's pixels (the hand-over's own acceptance, tests/browser/ocean/states.spec.ts),
and the shore under the near field.

Acceptance, as the terrain would test it: the two pads' pictures do not move when the horizon cull does (the
cull's sphere lowered or raised by a hundred metres: `view-select cover ... 15000` then differs in other
pixels of those rows, and the image gate's `pad-noon` and `pad-sunset` stay at 0).
