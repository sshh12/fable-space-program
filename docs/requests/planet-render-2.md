Status: open
From: the lead (2026-12-15), on round 3's report (docs/handoff/planet-render.md, ROUND 3 STATE; its sheets under
out/screens/planet-render/r3/final/sheets/) and on what the lead saw in them
Owner path: src/render/giants/**, data/defs/render/{jupiter,saturn,uranus,neptune}.*, tools/bodies, tests/browser/giants/**
Blocking: yes for "photorealistic" at Jupiter (the review's findings 1, 3 and 12 are not cured), at Uranus and Neptune
(4 and 7), at Saturn's globe (9)

# Request planet-render-2: the lead's rulings for round 4 - the ceiling, Jupiter's colours, and a deck that is weather

## What the lead saw

- THE RINGS (sbs-rings-lit-ansa.png): the B ring banded, the A ring darker than the B, the C ring dark - a ring system
  now. ACCEPTED as the lit face; every line of the review's finding 2 is met.
- JUPITER CLOSE (sbs-jupiter-close.png beside Juno's PIA21973): the fine contrast's NUMBER is met (3.6 to 4.9 % where
  0.5) and THE PICTURE IS NOT: a pale cream and cyan wash with faint east-west streaks, where the photograph is a field
  of eddies, festoons and filaments. Round 3 says so itself ("not yet the same kind of place"). A number that a faint
  mottle can meet was the wrong line alone; the side-by-side for the KIND of structure was the line beside it, and it
  stands unmet.
- JUPITER's DISC: unchanged - salmon belts, cyan in the zones (round 3 did not build item 2 and said why).

## Ruling 1 - item 2 "cannot be met as ruled": the ceiling moves, the light stays (round 3's option (a), amended)

Round 3 showed it with numbers: the published disc-centre reflectance (about 0.80 / 0.78 / 0.64) needs, through
Jupiter's shell, a MEAN deck albedo of 0.84 / 0.87 / 0.80 - within a tenth of the ceiling of 0.9 that I set when I took
decision P3 back - so nothing is left for the zones to be brighter than the belts by.
- THE CEILING IS 0.97, NOT 0.9. A giant's zones are deep cloud of nearly conservative scattering - among the most
  reflective things the Sun lights; 0.9 was my caution, not a measurement. Under 1 always (the deck returns no more
  light than falls on it).
- THE LIGHT IS KEPT: the disc-centre reflectance of the table within 10 %, as now.
- WITHIN THAT, THE CONTRAST THE CEILING ALLOWS, ORDERED AS THE PLANET's IS: flattest in red, steeper in green, steepest
  in blue - belt to zone at most 0.85 / 0.75 / 0.60 (red / green / blue), and as near PIA04866's own ratios as the
  ceiling lets the fit come (say how near, per channel, in the data file's comment).
- THE HUES, WHICH NEED NO CEILING: a zone is cream-white - its red not under its green, its green not under 0.93 of
  its red, its blue under both: NO CYAN ANYWHERE ON THE DISC (the review's block line stays: no 16-px block with blue 5 %
  over red); a belt is TAN TO BROWN, not salmon - its OKLab hue within 8 degrees of the belt's hue measured on PIA04866
  (measure it with the review's script; commit the number with the picture's id).
- The crescent keeps its belts (finding 12: at most 0.85 at phase 130).
- `photometry.albedoKnee` goes from the contract and the loader with this (your leave of lead-27 holds for the fields of
  the transform that replaces it).
- THE SAME UN-PRINTING FOR THE OTHERS, from the true-colour numbers round 3 has ready (`tools/bodies/giant-colours.mjs`):
  Saturn's globe (finding 9's lines), Uranus (finding 4's lines: the rim's red to green within 15 % of the centre's),
  Neptune's stains (finding 7's: nothing on an ice giant redder than its surroundings; its clouds white).
What I do NOT take: option (c), a law of the core's lighting that is brighter at the disc's centre - not until (a) has
been looked at under the core's new display curve.

## Ruling 2 - the deck close up is WEATHER, not grain: the design of the detail's second form

Round 3's detail adds a fine pattern to the map. A giant's cloud tops are the planet's own colours STIRRED: what one
sees close to is belt stuff drawn into zones and zone stuff into belts.
1. THE DETAIL MOVES THE LOOKUP, IT ADDS NO COLOUR OF ITS OWN: a pixel shows the colour the map holds at a DISPLACED
   latitude and longitude. No grey, no tint that the map does not have near that latitude.
2. THE DISPLACEMENT IS A FLOW: divergence-free (the curl of a noise potential: it swirls, it does not pile up),
   several octaves, each octave's displacement a share of its own scale so that the far view is the near view's mean
   and nothing appears at a distance threshold.
3. IT IS STRONGEST WHERE THE PLANET SHEARS: at the edges of belts and zones (from the zonal wind's profile by latitude -
   published numbers for each giant, constants with their citation, fetched with a checksum as tools/bodies/sources
   does; or, where no profile is fetched, from the gradient of the map's own zonal mean, said so). In a zone's middle it
   is weak. That is what makes festoons and filaments at the edges and leaves the zones' middles calm.
4. VORTICES ARE THINGS, NOT NOISE: a sparse seeded set of ovals per band (their count, sizes and latitudes per planet
   in the deck's data: the Great Red Spot and the white ovals for Jupiter by their published places; procedural for the
   rest), each a rotation of the lookup about its centre that winds the surrounding colours into a spiral, its core
   the palette's lightest or its reddest. They drift with the zonal flow.
5. IT MOVES AS WEATHER: the flow's phase advances slowly (round 3's two phases blended are the means); nothing boils.
6. THE COST IS DESIGNED IN: the flow's potential from ONE small tiling noise volume (32 cubed; its curl by finite
   differences shared between octaves, or stored), the coarse octaves shared by the two phases, the map read ONCE per
   phase at the displaced place - a dozen texture reads a pixel where round 3 has thirty-two. THE LINE: the giants' pass
   with Jupiter's deck filling a 1440p frame at most 0.45 ms p99 (round 2: 0.086; round 3: 0.83 to 0.89), as a
   before | after | before | after job of class gpu-quiet, the gate's line quoted.
THE LINES OF THE REVIEW's FINDING 1 STAY (the fine contrast by distance; the ice giants without streaks - Uranus's
anisotropy at 1,000 and 300 km and its texel edges are round 3's misses), AND BESIDE THEM, FOR MY EYES: the review's
side-by-side with PIA21973 at 17,900 and 7,150 km, 3,000, 1,000 and 300 km - I judge the KIND of structure by looking;
the approach of 60 frames and the ten-second pass as strips (no pop, no boil).

## Order for round 4

1. Ruling 1 for Jupiter (the transform, the hues, the crescent), then the same for Saturn's globe, Uranus and Neptune.
2. Ruling 2 (the flow, the vortices, the cost).
3. The review's finding 5 inside the planet's shadow (round 3's suspicion: its hint carries the sun's light at the
   CAMERA, which is eclipsed there): the core's builder is building today the rule that a told sunlit surface brings
   the incident bound of the sun that lights IT - read its dated section in request core-17 and send what it asks.
4. Finding 11 (the ring's coverage across its thin projection near its plane: your own shader).
5. Findings 8 and 10 when the core's sections for core-18 and core-19 say they are built.
