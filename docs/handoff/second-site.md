# Hand-off: second-site (terrain-render and ocean at Madrakah)

Builder of the packages `terrain-render` (src/render/terrain) and `ocean` (src/render/ocean) for the round
`second-site` (2026-12-08). Requests: `terrain-render-14` (the ground at Madrakah), `ocean-23` (the shelf sea),
then `terrain-render-13` if context carries. The first lines (STATE) are always true.

## STATE (read first)

- STEP 1, THE TRACE: (a) the ground - DONE headless, paragraph 1.1 below. (b) the sea - the depths and the
  imagery are measured headless (1.2); WHICH TERM MAKES THE GREY-BROWN is being traced in pictures: GPU job 1
  (`tests/browser/terrain/second-site.spec.ts`, groups madrakah, kalae, diag) on pages of the commit that adds
  the spec. NOTHING IS CHANGED YET in src/render/terrain or src/render/ocean.
- Context left: about 60 %.

## 1. The trace (before any change)

### 1.1 The ground at Madrakah: what each pixel is drawn from (headless, on the baked level-12 texels)

Tools: `out/scratch/second-site/trace.py <site> <lat> <lon> <halfKm> <prefix>` (the shader's material rules of
`shaders/surface.ts` - class weights, the imagery's darkness / saturation / greenness, the anchored albedo, the
tone factor - on the baked albedo, land-cover and water-mask texels of a 12 x 12 km mosaic; pictures
`out/scratch/second-site/m8-sheet.png`: imagery | classes | the albedo the shader gives).

**The ground's colour inside the region is the anchor albedo of Ka Lae's materials.** The Earth has ONE
material set (`data/defs/render/earth.surface.json` `materialSet: earth-volcanic-coast`) and ONE set of colour
parameters; both regions (the level-8 rectangles of the imagery's coverage: face 1 = Ka Lae, face 2 =
Madrakah) are "calibrated": `regionShare` = 1, and the land takes `anchorAlbedo` of the winning material x
`(lumImagery / 0.035)^0.6` bounded to [0.55, toneMax] (+ 10 to 20 % of the imagery's hue: `anchorNear` 0.9,
`anchorFar` 0.8). The reference luminance 0.035 is the dark Ka Lae mosaic's (its land: p10/50/90 = 0.015 /
0.042 / 0.091). MADRAKAH'S LAND IMAGERY IS 0.29 / 0.48 / 0.64 (around LC-8, the row; 0.14 / 0.29 / 0.54 around
LC-1): 8 to 18 times the reference, so the tone factor sits at its bound (toneMax 1.1 for every material that
wins here) on EVERY texel and the imagery's light and dark are clamped away. The land-cover classes there:
`sand` 64 % (LC-8) / 77 % (LC-1) of the land, `bareRock` 35 % / 19 %, the rest under 5 %. The set maps
`sand` -> `black-sand` (anchor 0.036, 0.036, 0.037) and `bareRock` -> `pahoehoe` (0.036, 0.043, 0.055) on
100 % of their texels (the imagery's gains add nothing: it is neither dark nor green). THE RESULT: the ground's
albedo is 0.040 at p10, p50 AND p90 of the land where the imagery says 0.29 to 0.64 - twelve times darker, flat,
in two hues: black sand's neutral grey on `sand` and pahoehoe's cool blue-grey (with its gloss 0.65 and ropy
relief) on `bareRock`. From 20 km (a pixel over 16 m) the mixture of all materials under the pixel is taken:
the same anchors, the same 0.040. The escarpment is `aa` (slopeGain 2.0: black clinker on steep ground) and the
low ground at the water's edge `black-sand` (shoreGain 3.0).

**Where the hard-edged patches come from.** The land cover of this region is ESA WorldCover with its class 60
(bare / sparse vegetation) split into `bareRock` and `sand` by the Sentinel-2 colour (the tile manifest's
source line): a THRESHOLD ON COLOUR at 10 m cells (here `bareRock` is the paler ground: imagery luminance
median 0.58 against 0.41 for `sand`). Each class is one material, so the threshold's cells become material
boundaries; where a class texel spans more than 3 to 8 pixels (`classSharp`: from about 1 km at the filed
camera's long lens) the class weights are sharpened to the middle third of a texel, and the two materials are
height-blended into a hard ragged edge. The "pale tan patches" are `sand` (black sand's warm grey plus the
imagery's tan hue, flat), the "dark rock" `bareRock` (pahoehoe, darker in its relief and shading). The
boundary depends on the level of detail: the class raster of a coarser tile has larger cells, and the
sharpening follows the pixel's size.

### 1.2 The sea off Madrakah: depth, imagery, the water's optics

Tools: `out/scratch/second-site/sample.ts` (the height authority on the baked tiles, profiles every 25 m from
the pad out to 30 km) and `profile.py`. Depth below sea level by distance from the shoreline:

| Profile | +250 m | +500 m | +1 km | +1.5 km | +2 km | +3 km | +5 km | +7.5 km | +10 km | +20 km |
|---|---|---|---|---|---|---|---|---|---|---|
| Madrakah LC-1, az 60 | 2.9 | 7.3 | 17.1 | 27.4 | 30.5 | 57.9 | 76.1 | 37.4 | 4.1 | 69.7 |
| Madrakah LC-1, az 90 | 6.1 | 10.8 | 20.6 | 30.2 | 30.4 | 56.9 | 35.4 | 1.8 | -0.9 | 75.3 |
| Madrakah LC-1, az 120 | 2.9 | 5.8 | 9.2 | 6.9 | 3.7 | 19.7 | 20.0 | 2.1 | 1.3 | 90.6 |
| Ka Lae LC-1, az 90 | 33.9 | 98.1 | 436 | 730 | 897 | 1131 | 1600 | 1937 | 1917 | 2130 |
| Ka Lae LC-1, az 120 | 22.8 | 68.0 | 320 | 658 | 890 | 1260 | 1876 | 2416 | 2856 | 3798 |

So off Madrakah the bed lies 2 to 76 m down over the first 25 km (shoals of 1 to 4 m at 7.5 to 10 km in the
ETOPO data), where off Ka Lae it is past 60 m within 250 to 750 m of the shore. The imagery over this water is a
dark teal (linear 0.0003, 0.0086, 0.0137 at +500 m; 0.0009, 0.0024, 0.0065 at +2 km: blue over red 7 to 60).
The water's optics (`data/defs/render/earth.ocean.json`): absorption 0.45 / 0.06 / 0.028 per m, backscatter
0.0021 / 0.003 / 0.0045; the imagery's colour and the bed count fully over a shelf (`WATER_IMAGERY_DEPTH` 60 to
150 m: `shelf` = 1 on all of this sea out to 25 km and more) and the imagery's chroma tints the deep term by
`imageryTint` 0.5. In the near field the bed albedo (`s.albedo`) is the terrain G-buffer's albedo of the seabed,
which the terrain shades as LAND: class `water` -> `black-sand`, anchor 0.036 x the tone factor at its floor
0.55 (the sea's imagery luminance 0.002 to 0.01) -> a neutral grey of about 0.02. WHICH OF THESE MAKES THE
GREY-BROWN (the bed's grey through the tint, the bed through the column, or another term) is GPU job 1's.
