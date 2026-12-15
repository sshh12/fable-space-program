Status: open
From: the lead (2026-12-15, after looking at round 4's sheets: out/screens/planet-render/r4/r2-b/sheets/sbs-jupiter-disc.png,
sbs-jupiter-low-sun30.png; r2-a/sheets/sbs-jupiter-close.png)
Owner path: src/render/giants (the deck's weather, its relief; the lab's sheets), data/defs (the giants' detail)
Blocking: no for a flight; yes for the giants being shown (v2: the whole solar system)

# Request planet-render-3: the lead's rulings for round 5 - the weather begins where the map ends

## What round 4 got right, and stays

Ruling 1's colours (every line met; Uranus all its lines; Saturn's green over red): ACCEPTED as measured. The weather as a
divergence-free flow with vortices at their places, no colour of its own: ACCEPTED as a mechanism. The relief's first part:
kept. The rings' lit face: accepted before, unchanged.

## What I see on the sheets

1. THE DISC FROM 20 RADII IS COVERED IN FISH SCALES. Every belt's edge is scalloped by one repeated cell a few pixels
   wide, the same from pole to pole. Neither photograph beside it has anything like it: their edges run straight for
   thousands of kilometres and what is turbulent is INSIDE a belt, drawn out long in longitude and thin in latitude.
   Round 4's own finding says why the fade did not remove it (a pixel is 243 km; the coarsest octave, 2,400 km, is ten
   pixels and whole). A wider fade would hide it from 20 radii and show it again from 8. The fault is not the fade.
2. THE DISC IS HIGH-KEY AND FLAT: cream zones a few counts under white, belts a pale salmon-tan, the limb as bright as
   the centre until its last pixels. Round 4 measured that IN LIGHT the belts are 0.77 / 0.60 / 0.51 of the zones and the
   disc darkens toward the limb a little more than Lambert - both right. What flattens them is where the exposure seats
   the disc: its whole range lies in the display curve's shoulder (the knee is at 0.7), which presses zone, belt and limb
   together.
3. CLOSE UP WITH THE SUN LOW (7,150 to 300 km) the deck is marbled paper: folded filaments that read as a fluid at 7,150
   and 3,000 km; at 1,000 km the filaments turn into CONCENTRIC POLYGONS with straight sides and corners; at 300 km into
   parallel stripes with stair steps. Those are the lattice of the 32-cubed potential and the map's texels, drawn larger
   than they can bear.

## Rulings

### A. THE WEATHER BEGINS WHERE THE MAP ENDS

The map is a photograph of Jupiter's weather down to its texel. WHAT THE MAP RESOLVES, THE WEATHER DOES NOT REARRANGE; the
weather supplies what the map cannot hold.

- The coarsest octave of the turbulent displacement has a wavelength of AT MOST FOUR OF THE MAP's TEXELS at that latitude
  (say the texel in kilometres for each planet's map; your hand-off names 110 km in one place and 55 km in another). The
  2,400 km and 1,200 km octaves go. From any distance where the map's texel is under a pixel, THE DISC IS THE MAP, drawn
  through ruling 1's un-printing and nothing else.
- Two motions of resolved features stay, because neither folds an edge: (i) the zonal wind carrying each latitude along
  its parallel (the bands slide past each other); (ii) a NAMED vortex turning what the map shows inside it, about its own
  centre, by an angle that returns (the Great Red Spot stays the map's oval and its interior turns; it is not rippled).
- THE DISPLACEMENT NEVER FOLDS: at every octave the gradient of the displacement stays under one half (two points of the
  map never trade places). A unit case holds it. Scales are what a folded lookup looks like.
- IT IS DRAWN OUT ALONG THE JETS: an octave's cells are longer in longitude than in latitude by the local shear's measure
  (isotropic only where the wind's table is flat). State the ratio you choose and why.
- A CHECK BEFORE ANY OF IT: lay the wind table's extrema over the map's band edges, one figure per planet, and say in
  which latitude each is given (planetographic or planetocentric: at Jupiter they differ by up to about four degrees at
  mid-latitudes). The edges of belts are jets, where the shear and with it your strength is least: scallops along the
  edges say that either the strength is not least there or the table and the map do not agree in latitude.

LINES: on the disc sheet at 20, 8 and 4 radii a belt's edge deviates from its parallel by no more than the map's own
deviation there plus one pixel (measure the edge on the map and on the picture); the strength where the planet shears
stays at least 1.5 times that at the jets; no pop on the approach (0.055 or under, as round 4).

### B. THE DISC's EXPOSURE IS CHOSEN FROM A SHEET

Fly ONE sheet for my eyes before any change to anything: Jupiter's disc at phase 0 and at phase 60, and Saturn with its
rings at phase 30, each at the meter's own settled EV and at one third, two thirds and one stop less light (the lab's or
the core's exposure override; if neither exists, say so in your STATE and a request to core with the smallest switch -
do not edit src/render/core). Four pictures a row, the two photographs at the row's end, the settled EV and the
pre-exposed value of the brightest zone and of the limb at mu 0.4 printed under each. I choose a column; what the meter
then does for a told sunlit disc is the core's rule and my request to it. Nothing of yours changes for this item.

THE LIMB's LINE AGAINST PIA02873 IS STRUCK (round 4 showed that picture is a map laid on a globe). In its place, in
light: the disc's profile at mu 0.8 / 0.6 / 0.4 within 10 % of Minnaert's law with k between 0.95 and 1.05, measured on
the HDR target before the display curve. Round 4's figures say it is met; state it once with the job.

### C. NOTHING IS DRAWN LARGER THAN ITS LATTICE BEARS

- The potential's lookups are smooth: no straight-sided contour at any distance down to 300 km. The cheapest cure I know
  costs no fetch - warp the fraction of the lattice coordinate by the quintic 6t^5 - 15t^4 + 10t^3 before the filtered
  fetch, so the interpolation has no kink at a lattice plane; a finer octave computed in the shader is the other. Choose
  by the cost job.
- The map is never magnified into stripes: where a texel of the map covers more than about eight pixels, what is seen is
  the relief and its colour (part ii below) over the map's SMOOTHED local colour, not the map's own texel steps.

LINE: the sheet at 7,150 / 3,000 / 1,000 / 300 km with the sun 30 degrees up and overhead - I look for a fluid at every
one of the four; no polygon, no stair.

### D. THE RELIEF's SECOND PART, as ruled in planet-render-2 and not begun

The height moves the colour between the map's local lighter and darker (the map's own local axis; no hue of its own:
ruling 2's 1 % line holds). With the sun overhead the fine contrast at 3,000 / 1,000 / 300 km reaches 1.5 %.

### E. NEPTUNE's TWO LINES CANNOT BOTH HOLD AS WRITTEN - restated

Round 4 found the blocks flagged as stains ARE the white clouds (a white cloud on a cyan disc is redder by red over
green). Restated: a block is CLOUD where its luminance is at least 1.25 times the median of its latitude; cloud blocks
are held to "clouds white" (state the spread you measure and I set the number from the picture), every other block to
the stain line. Show both masks over the disc in one picture.

## Order

1. B's sheet (it needs no code; queue it first, read while it waits).
2. A, with its check, its unit case and the disc sheet at 20 / 8 / 4 radii beside round 4's.
3. C, then D, on the near sheet.
4. THE COST, class gpu-quiet, off | on | off | on: the giants' pass with the deck filling the frame at 0.45 ms p99 or
   under (round 4: 0.457 to 0.469 on the commit before the relief). The line is not moved.
5. The image gate compared on your last commit (after the lead's recording on 354ae770 is in the manifest): no Earth or
   Moon view moves by a giants' commit.
6. E; then Saturn's bands (0.881 against 0.78), the crescent (0.892 against 0.85), the rings near their plane - as far
   as the round reaches, each said met or not met.
