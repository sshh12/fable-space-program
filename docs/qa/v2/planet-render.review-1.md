# planet-render: review 1 (Fable)

Reviewer: independent (built none of it; changes no code). 2026-12-15, 06:38Z to 08:23Z (`date -u`).

WHAT WAS REVIEWED. How the game draws Jupiter, Saturn with its rings, Uranus and Neptune, as committed at `8c90a06c`
(planet-render, the end of round 2): the builder's pictures `out/screens/planet-render/r2/`, its account
`docs/handoff/planet-render.md`, `src/render/giants`, `data/defs/render/{jupiter,saturn,uranus,neptune}.*`, the body
generator's colour (`tools/bodies/lib/colour.mjs`), and what of the core, the atmosphere and the sky a giant's picture
passes through. THE QUESTION: does what the game draws pass for a photograph at a glance, and where it does not, what
exactly is wrong.

HOW.
1. The pictures first, the account after. My first impression, written before I opened the hand-off:
   `out/scratch/planet-render-review-1/first-impression.md`.
2. 57 public photographs and 3 papers fetched (NASA's image library, Wikimedia Commons, the RAS, arXiv; plain fetches
   of public addresses): `out/scratch/planet-render-review-1/refs/`, every file with its address in `refs/SOURCES.txt`,
   NASA's captions in `refs/api/`. Nothing of it is committed.
3. Game and photograph side by side at one framing: `out/scratch/planet-render-review-1/montage/sbs-*.png` (below,
   `montage/` and `shots/` are that directory's).
4. Measures on pictures by the scripts in `out/scratch/planet-render-review-1/tools/` (each defined where it is used).
5. The game's own pictures of what the sheets do not show: a scratch spec, `out/scratch/planet-render-review-1/spec/
   review.spec.ts`, flown through the gate (`node tools/dev/heavy.mjs --class=gpu-shared -- npx playwright test -c
   out/scratch/planet-render-review-1/spec/playwright.config.ts -g <tests>`; `gpu-shared`, the class heavy.mjs names
   for runs that assert no time and write only into their own directory), one job in the line at a time: the approach
   (4 tests, 2.3 min, pages of `dbcb1b06`), then the rings, the night sides, the flow, a moon's shadow, a hull and the
   key (14 tests, 6.0 min, pages of `73b13ee4`); 18 of 18 passed. THE PAGES are the harness's snapshot of the latest
   commit, never the working tree: `git diff 8c90a06c <that commit>` is EMPTY for both over src/render/giants,
   src/render/atmosphere, src/render/sky, data/defs/render, data/defs/bodies and labs/giants; the core differs by ten
   lines of post/exposure.ts and renderer.ts (picture-stability 5, the meter's aim by night). 340 pictures in `shots/`,
   measures `shots/measures.json`, logs `logs/`.

A WORD ON "PHOTOGRAPH", WHICH GOVERNS HALF OF WHAT FOLLOWS. The pictures everyone knows are prints, and a print is
steeper than the light. One place where I could put a number on it: Hubble's Saturn of October 2000 (PIA03162) prints
the A ring at about 0.4 of the B ring (sRGB decoded), and the same telescope's photometry of those years gives 0.67
(Salo & French 2010, table 5). So: WHERE A PUBLISHED NUMBER EXISTS I HOLD THE GAME TO THE NUMBER; where there are only
photographs I give the ratio in the print and in the game's picture, both sRGB-decoded, and call it "display". The
lead's question is the glance, and the glance knows the prints; but two differences below (Jupiter's contrast,
Saturn's bands) are in part the difference between light and print, and each says so.

THE BUILDER'S PICTURES ARE NOT QUITE WHAT THE GAME DRAWS NOW. They were taken on the pages of 58d72315, where the meter
stood at EV 6.09 beside Uranus and 4.90 beside Neptune; on today's pages it stands at 6.63 and 5.33 (request core-16's
resolution), Jupiter 10.39, Saturn 8.64. Uranus' white centre of the sheets (232, 245, 242 of 255) is a grey one
today (181, 199, 195). Where a finding rests on a sheet I say "r2 sheet"; where on my captures, "HEAD".

## VERDICTS

| | | |
|---|---|---|
| JUPITER | RECOGNISABLE, NOT RIGHT | From afar a high-key pastel Jupiter - salmon belts at two thirds of the zones' brightness where every print has them at four tenths, cream and pale-cyan zones; from closer than about 20,000 km an empty cream frame. |
| SATURN, the globe | RECOGNISABLE, NOT RIGHT | A smooth peach ball: the shape, the shadows and the limb are right, the bands are fainter than in any print and the colour pinker than seven of eight natural-colour photographs; its night side is black where Cassini's is lit by the rings; close to, an empty frame. |
| SATURN'S RINGS | RECOGNISABLE, NOT RIGHT | Geometry, both shadows, the translucent C ring and the unlit face are right in kind and several views of them pass at a glance; the sunlit face, the one every player sees first, is a flat beige card with the A ring as bright as the B, and where the rings are alone in the frame they burn out to white. |
| URANUS | RECOGNISABLE, NOT RIGHT; at full phase on today's pages WRONG | The pale colour family is right; but the disc is a grey core in a saturated teal rim, a change of hue across the disc that no photograph has, and from close it is a grey planet with streaks. |
| NEPTUNE | RECOGNISABLE, NOT RIGHT | The best of the four at half phase - a pale blue-cyan ball, rightly not the stretched azure; at full phase two pink stains and a ruled line across the north give the map away. |

NOTHING PASSES AT A GLANCE AS A WHOLE BODY THROUGH A WHOLE FLIGHT. Single views do, and they are listed under "what is
good": the rings from the unlit side, the planet's shadow across the rings, the rings' and a moon's shadow on the
globe, the thin crescents of Saturn and the ice giants, Neptune at half phase.

## FINDINGS, RANKED BY HOW MUCH A VIEWER NOTICES

Each: what is seen, the measure, where it comes from (TRACED = I followed it to the line or the datum; SUSPECTED = not),
whose it is, and a line the next builder can be held to. "The giants' package" = src/render/giants and its data.

### 1. CLOSE TO A GIANT THE FRAME IS EMPTY (all four; Jupiter is the gross case)

SEEN. A player who fills the frame with Jupiter sees soft pastel blotches from 18,000 km, and from 7,000 km down to
100 km a flat cream rectangle; the limb from 1,000, 300 and 100 km is a blank khaki field under a soft dark band; the
terminator from 3,000 km is a smooth ramp with no relief. Saturn: a flat peach rectangle. Uranus: a grey rectangle
with faint vertical streaks. Neptune: a flat blue-green one. `montage/approach-<giant>.png` (the whole way in, 100
radii to 100 km); `montage/sbs-jupiter-close.png`: the game at 17,900 and 7,150 km beside Juno's PIA21973 from
13,345 km. This is where a player looks longest and where the real pictures are richest.

MEASURE. Fine contrast (tools/detail.py: sRGB-decoded luminance of the 1280-px picture, minus its 13-px box blur taken
twice, RMS over the lit deck 12 px inside its edge, over the mean, per cent). Photographs: Cassini true colour PIA04866
4.9, PIA02856 12.9; Juno PIA21389 10.0, PIA21973 31.7 (colour-enhanced); the game's own stored map shown at 3 px a
texel 13.7. The game (HEAD, phase 30, fov 50): Jupiter at 20 radii 4.3, 4 radii 2.4, 2 radii 1.4, 1.5 radii 1.1,
17,900 km 0.60, 7,150 km 0.51, and 0.50 at 3,000, 1,000, 300 and 100 km - the tone curve's dither and nothing else.
Saturn, Uranus, Neptune from 1.25 radii down: 0.59 to 0.68.

SOURCE, TRACED. The deck's albedo is one bilinear sample of one equirectangular map (src/render/giants/shaders.ts:144-151)
and its normal is the ellipsoid's (131): nothing exists below the map's texel, and nothing gives the deck relief. The
texel is 110 km on Jupiter and Saturn (4096 across 2 pi x 71,492 km; the hand-off's "55 km" is half of it), 157 km on
Uranus, 152 km on Neptune: at fov 50 and 720 lines a Jupiter texel is one pixel from 85,000 km over the deck; closer,
the picture is the map magnified. (Uranus' streaks, SUSPECTED: its 1024-wide map's noise near the pole, the lit centre
of the disc at this epoch, stretched along the meridians.) The giants' package.

ACCEPTANCE. Jupiter at 17,900 / 7,150 / 3,000 / 1,000 / 300 km over the deck (labs/giants radii 1.25, 1.1; alt 3e6, 1e6,
3e5; phase 30, fov 50): fine contrast at least 3 % in each of the five (0.50 to 0.60 today), AND
`sbs-jupiter-close.png` remade with the new frames: beside PIA21973 they must read as the same kind of place - eddies
and filaments at more than one scale, belts that stay belts. Saturn: at least 1.2 % at the same altitudes (its
full-disc photographs measure 1.2 to 3.4; 0.60 today). Uranus, Neptune: no streak and no texel visible at any of them;
no texture is asked (Voyager found almost none). By the owner's constraint this is PROCEDURAL, steered by what the
repository holds: the map's local colour, and the zonal wind table the flow already reads.

### 2. THE RINGS' SUNLIT FACE IS A FLAT CARD, AND THE A RING IS AS BRIGHT AS THE B

SEEN. From the lit side the B ring and the A ring are one beige slab of one brightness, split by two grey lines; no
band, no gradient across 25,000 km of B ring; the C ring's fine lines are the only texture
(`montage/sbs-rings-lit.png`: the game's ansa beside Cassini's PIA06175 and PIA11657). On a close pass 2,000, 200 and
20 km over the B ring and the A ring the lit face is a perfectly smooth sheet with a ruled edge (`montage/close-b.png`,
`close-a.png`, `sbs-rings-along.png`) - while 200 km UNDER the B ring the unlit face is a fan of ringlets that looks
right: the structure is in the data and the lit face does not show it.

MEASURE, AGAINST PUBLISHED PHOTOMETRY. Salo & French 2010 (Icarus 210, 785; arXiv 1007.0349), table 5: I/F at phase
6 degrees from HST, at the ring opening B_eff, in F675W / F555W / F439W - beside the game's I/F read from the HDR
target at the same geometry (`B-rings photometry`: the ansa with the camera at the Sun's own elevation, 17.05 degrees,
phase 5.7 degrees, at 650 / 550 / 444 nm):

| | published, B_eff 15.4 | published, B_eff 20.1 | the game | game / published |
|---|---|---|---|---|
| B ring, 100,000-107,000 km | 0.515 / 0.448 / 0.343 | 0.526 / 0.458 / 0.349 | 0.559 / 0.492 / 0.413 | 1.06-1.09 / 1.07-1.10 / 1.18-1.20 |
| A ring, 127,000-129,000 km | 0.359 / 0.318 / 0.254 | 0.344 / 0.307 / 0.245 | 0.533 / 0.491 / 0.436 | 1.49-1.55 / 1.54-1.60 / 1.72-1.78 |
| C ring, 78,000-83,000 km | 0.064 / 0.058 / 0.053 | 0.053 / 0.048 / 0.045 | 0.092 / 0.092 / 0.092 | 1.44-1.74 / 1.59-1.92 / 1.74-2.04 |
| A / B at 550 nm | 0.71 | 0.67 | 1.00 | |
| the B ring's I/F at 550 nm, std / mean over 92,000-117,500 km | the print PIA06175: 0.35 (0.30 smoothed to 500 km) | | 0.019 | |

The B ring's level is right and its colour near (the blue a fifth high: the ring is less red than the real one). THE A
RING IS HALF AGAIN TOO BRIGHT, THE C RING 1.6 TO 1.9 TIMES TOO BRIGHT AND GREY, AND THE B RING HAS NO STRUCTURE.

SOURCE, TRACED. The strip `data/defs/render/saturn/saturn-rings.png` holds a real optical depth (alpha, from the
UVIS occultation), but its colour is four flat region tints with ten-texel ramps between - 33 distinct colours in 2,048
texels: C (0.205, 0.198, 0.198), B (0.558, 0.491, 0.413), Cassini division (0.309, 0.301, 0.292), A (0.539, 0.497,
0.440) linear (the descriptor says so: saturn.maps.json:44, "colour = NSSDC ring-region albedo with an approximate
tint"). The shader reads that colour as the opaque ring's I/F (shaders.ts:265-267) and multiplies it by
1 - exp(-tau (1/mu + 1/mu0)) (271), which is 1.00 wherever tau is over about 0.5 at these elevations: so every opaque
texel of a region has one brightness, the A ring gets the B ring's because its tint is the B ring's, and the optical
depth's structure shows only where the ring is thin (the C ring, the division) or from below. The strip's texel is
30 km: a pass at 20 km has nothing under it either way. The builder says the same of the colour ("NOT DONE") - right,
and the table is what "done" is. The giants' package (the bake's tint with it).

ACCEPTANCE. `B-rings photometry` of my spec (or its like in tests/): B ring 100,000-107,000 km 0.52 / 0.45 / 0.35, A ring
127,000-129,000 km 0.35 / 0.31 / 0.25, C ring 78,000-83,000 km 0.060 / 0.055 / 0.050 (the table at 17 degrees), each
within 12 %; A / B at 550 nm 0.65 to 0.75; std / mean of the B ring's 550-nm I/F over 92,000-117,500 km at least 0.12
(the structure has to come from somewhere other than the saturated law: the strip's own optical depth is in the
repository and the real ring's brightness varies with it; the region levels are the constants above). `sbs-rings-lit.png`
remade; and from 200 km over the B ring looking along it, ringlets converging to the horizon as they do from under it.

### 3. JUPITER'S DISC IS A HIGH-KEY PASTEL: SALMON BELTS, CREAM AND PALE-CYAN ZONES

SEEN. `montage/sbs-jupiter-disc.png` (the r2 sheet's disc beside Cassini's PIA02873 and PIA04866) and
`montage/sbs-jupiter-key.png` (HEAD). The game's belts are salmon and hardly darker than the zones; the zones are cream
with stripes of pale cyan; the whole disc sits near white. The prints: belts dark red-brown, zones grey-white, a disc
in the middle of the range. It reads as a watercolour of Jupiter. (Round 1's disc, the upper row of sheet-jupiter.png,
had the prints' contrast and a cold cast.)

MEASURE. Along the central meridian, the darkest row over the brightest within 0.6 of the radius, mean over the middle
quarter of the width (tools/meridian.py; sRGB-decoded, and for the HDR row the I/F itself):

| | R | G | B | luminance |
|---|---|---|---|---|
| the game, r2 sheet | 0.92 | 0.62 | 0.51 | 0.68 |
| the game, HEAD, as the meter exposes it | 0.95 | 0.64 | 0.52 | 0.70 |
| the game, HEAD, exposed 0.8 and 1.2 EV darker | 0.92 | 0.62 | 0.51 | 0.68 |
| the game, HEAD, the HDR target (I/F: brightest row 0.81 / 0.84 / 0.68, darkest 0.72 / 0.52 / 0.36) | 0.88 | 0.62 | 0.52 | 0.67 |
| the game, round 1 | 0.54 | 0.34 | 0.31 | 0.38 |
| Cassini PIA04866 (print) | 0.49 | 0.41 | 0.25 | 0.42 |
| Cassini PIA02873 (print) | 0.43 | 0.35 | 0.28 | 0.36 |

The brightest row stands at 226, 225, 199 of 255 in the game and at 179, 173, 188 in PIA04866.

SOURCE.
(a) TRACED, the giants' package: decision D1 as built. The picture has the HDR target's ratios to the hundredth: the
tone curve adds and takes nothing, and neither does the key (the frames 0.8 and 1.2 EV darker are the same pastel,
only darker). The contrast is the deck's. The map times k = 2.63 lies above the albedo knee of 0.7 over 77 % of its
area (`compressedShare` 0.768) and is squeezed into 0.7 to 0.9 there (photometry.ts:140, 202; shaders.ts:103-109): the
dark fifth of the map is 0.42 / 0.31 / 0.23 of its bright fifth (R / G / B, |lat| < 60) and the dark fifth of the deck
0.75 / 0.57 / 0.42 of the bright one. The squeeze goes by a texel's BRIGHTEST channel: the equatorial zone is scaled by
0.54 (1.55, 1.69, 1.49 becomes 0.82, 0.90, 0.80) and the belts, whose brightest channel is red and lies under the knee,
not at all - so in red the belts nearly catch the zones.
(b) THE ZONES' HUE, TRACED to two data and SUSPECTED in their shares. The brightest row's I/F is 0.81 / 0.84 / 0.68:
green over red, a cyan white. The map is a two-filter composite (750 and 451 nm; its brightest texels are bluish:
99th percentiles 0.68 / 0.73 / 0.81), and the load balances it to `render.meanColor`, whose red is the Cousins R band
(tools/bodies/lib/colour.mjs:1-8): for Jupiter R = V (0.526, 0.527), where the planet is brighter in the eye's red
than in green (from memory: Karkoschka 1998's albedo, about 0.52 at 550 nm and 0.55 to 0.58 at 600-650 nm between the
methane bands; the R band reaches into the bands). With the belts red, a disc whose mean is neutral must have cyan
zones.
(c) THE KEY, the core's meter, and NOT the cause: the incident-light bound (src/render/core/post/exposure.ts:805, 1207)
holds the exposure at sunny 16 + 0.1; the meter's own histogram asks 0.40 EV darker at every giant (`incident -0.4` in
my measures). The game prints the zones 0.8 EV lighter than PIA04866 does. Said for the record, not ranked.
(d) THE PRINT. Photographs of Jupiter are printed steeper than the light. I could not open the one table that would
say what the light itself is (Mendikoa et al. 2017, A&A 607, A72, tables A1-A2: I/F by latitude and filter; the
journal refused the fetch and the arXiv copy lacks the appendix). FROM MEMORY, and marked as such: zones about 0.8 and
belts 0.5 to 0.55 in V, 0.65 against 0.3 to 0.35 in B, 0.85 against 0.7 in R - belt over zone near 0.8 / 0.65 / 0.5 in
R / G / B. If that is right, round 2's green and blue ratios are the LIGHT's, its red is not, and the rest of the distance to the prints
is the print.

WHOSE. (a), (b) the giants' package, under the lead's D1, with the body generator's colour. (d) the lead's: whether a
giant is to look like the light or like the print is a decision; rounds 1 and 2 answered it differently without its
being put.

ACCEPTANCE. Three lines, the first unconditional.
- THE HUE: in the HDR scan the brightest row's I/F has red not under green (0.81 against 0.84 today); red of the
  darkest row over red of the brightest at most 0.80 (0.88); no row of the disc whose blue exceeds its red by more
  than 5 % in the picture (the pale-cyan stripes are 190, 225, 230 of 255 today). A belt is brown - darker in every
  channel - not salmon; a zone is cream, not cyan.
- THE GLANCE: `sbs-jupiter-disc.png` remade at the game's own exposure and shrunk to a 128-px disc: the belts read as
  dark bands. As a number: luminance of the darkest row over the brightest at most 0.50 in the picture (0.68 today;
  prints 0.36 to 0.42; round 1 0.38). If the lead holds D1's physical albedo against this number, strike the line and
  say so: it cannot then be met in the deck.
- THE LIGHT, unchanged from D1 and met today: geometric albedo at 550 nm within 10 % of 0.538 (0.495).

### 4. URANUS IS A GREY CORE IN A SATURATED TEAL RIM

SEEN. `montage/sbs-uranus-disc.png` (the r2 sheet) and `montage/sbs-uranus-head.png` (today's pages) beside Voyager
2's PIA18182 and Irwin et al.'s reprocessed disc. The photographs are one hue from centre to limb, darkening smoothly.
The game is white (r2) or grey (HEAD) in the middle and saturated teal in a ring around it - a fried egg. From 1,000 km
over the deck the planet underfoot is grey (174, 184, 180) and its horizon teal (127, 164, 169): it changes colour with
the angle one looks at it. A viewer shown today's full-phase disc without a caption would not say "Uranus".

MEASURE. Red over green, sRGB-decoded, at the disc's centre and in the ring mu 0.3 to 0.4 (tools/discprofile.py):

| | centre | mu 0.3-0.4 | rim / centre |
|---|---|---|---|
| the game, r2 sheet, phase 0 | 0.88 | 0.44 | 0.50 |
| the game, HEAD, phase 0 | 0.81 | 0.44 | 0.54 |
| the game, HEAD, phase 30, 4 radii | 0.88 | 0.55 | 0.63 |
| Irwin et al. 2024's reprocessed Voyager disc (the RAS's figure) | 0.72 | 0.73 | 1.02 |
| Voyager 2 PIA18182 | 0.67 | 0.63 | 0.94 |

The green channel's darkening to the limb is right (0.47 to 0.51 of the centre at mu 0.3-0.4 against 0.56 and 0.58 in
the two photographs): it is the red alone that collapses.

SOURCE, TRACED (a), SUSPECTED in its share (b).
(a) The methane is an ABSORBING LAYER OVER A LAMBERT DECK: data/defs/render/uranus.atmosphere.json:24,
`absorberAbsorption` 5.7e-6 per metre in red in a tent of half-width 63.8 km on the deck - a vertical optical depth of
0.18 in red (0.03 green, 0.003 blue). Down and up at the centre it passes 0.69 of the red, at mu = mu0 = 0.35 it passes
0.35: a rim / centre of 0.51 in red from this alone, which is what is measured. In the real atmosphere the methane is
mixed with what scatters: a slant path is turned back higher up, and the disc keeps its hue.
(b) The map's north polar region is the OPAL composite's "cream" (its red channel is F658N; the deck's albedo there is
0.78, 0.68, 0.73, red-brightest), and at this epoch the pole is the middle of the lit disc. Irwin et al. do find the
poles more reflective in green and red, but in true colour that is a nuance (their disc is 0.72 throughout), not grey.
The giants' package (its data). Not the meter: at HEAD the exposure is at the bound and the ring remains.

ACCEPTANCE. At phase 0 and at phase 30 from 20 radii: R/G in the ring mu 0.3-0.4 within 15 % of R/G at the centre
(0.54 and 0.63 of it today), the centre's R/G between 0.65 and 0.80 (0.81 to 0.88), `sbs-uranus-head.png` remade.
From 1,000 km over the deck, the deck at nadir and the deck toward the horizon within 15 % of each other in R/G (0.88
against 0.57 today).

### 5. WHERE THE RINGS ARE THE ONLY SUNLIT THING IN THE FRAME THEY BURN OUT TO WHITE (the meter's, with the rings')

SEEN. `montage/sbs-saturn-eclipse.png`: from inside Saturn's shadow - Cassini's most famous view of the planet
(PIA08329, PIA17172) - the game's rings are a featureless white glare with the stars out, where the photographs show
every band, the B ring dark, the A and C rings glowing. `montage/sbs-rings-along.png`: 200 km over the A ring looking
along it, the same white-out with bloom spilling into the sky. Two degrees off the shadow's axis, with the Sun out, the
same rings are exposed rightly and are a fair match to the photographs' pattern.

MEASURE. EV -3.2 to -4.6 and still falling to a target of -6 in six frames (in the shadow at 37, 15 and 6 radii; along
the A ring from 2,000, 200 and 20 km), `litFraction` 0 in all; with a sliver of the lit globe in the frame the same
rings stand at EV 7.6 (along the B ring) and 8.5 (two degrees off the axis; sunny 16 there).

SOURCE, TRACED. The meter meters lit GEOMETRY (RENDER_API: "auto-exposure meters lit geometry only (depth != 0 ...)";
"the exposure histogram is taken before the transparent pass"); the rings are the giants' transparent pass with the
depth read-only (shaders.ts, RING_WGSL) and tell the meter nothing; with no lit geometry and no lit body in view the
prior is the dark-adapted floor (exposure.ts:39). RENDER_API names the remedy for a transparent the camera should
react to (a hint). The giants' package owes the hint, or a request to the meter's owner that sunlit rings count.

ACCEPTANCE. In those six views the settled EV between 4 and 8.5; no ring pixel at 255 in all three channels; the B
ring darker than the A ring in the picture; `sbs-saturn-eclipse.png` remade beside PIA08329.

### 6. ON THE WAY IN, THE PICTURE FLIPS WHEN THE DECK TAKES OVER FROM THE FAR IMAGE (not the giants' package's)

SEEN. `montage/handover-<giant>.png`: 200-px crops as the disc grows from 1 to 160 px (phase 30, fov 50, nothing else
in the frame). Up to 7 px the planet is a glare ball 40 to 60 px across with its moons as stars - a night exposure. At
8 px it is a small crisp disc in daylight exposure with the stars gone. In flight the meter's rate turns the step into
a collapse of the glare over a second or two. Either picture alone is a fair photograph; the flip between them at one
particular size is not. WITH A SUNLIT HULL IN THE FRAME IT DOES NOT HAPPEN: `montage/craft.png`, the meter at
10.27-10.29 / 8.1-8.4 / 6.5 / 5.2 beside the four giants, hull and planet in a believable relation.

MEASURE. (a) The meter: EV -4.1 to -4.7 while the far image alone is drawn (weight 1 to 0.1, 1 to 7 px), a target of
10.3 from the first frame the deck is drawn: 14.6 EV at the change of representation. (b) The light the body sends,
flux x distance^2 at one phase (it must not change with distance): JUPITER's far image carries 0.46 to 0.49 of the
deck's light at 2 to 4 px and the light rises by 2.2 over 4 to 7 px; URANUS' far image carries 1.20 to 1.36 of the
deck's at 1 to 3 px and is more saturated (R/Y 0.64 against 0.76); SATURN within 0.92 to 1.10 and NEPTUNE within 3 %
(good), Neptune's far image bluer (B/Y 1.32 against 1.16). Round 1 measured Jupiter's at "a third to a half"; round 2
did not measure again; it is unchanged.

SOURCE, TRACED. (a) RENDER_API's meter: "below 0.5 % lit coverage the photometric prior is used alone (sunny 16 ... when
a lit body, a lit vessel, any lit geometry or the unoccluded solar disc itself is in view; EV -6 ... otherwise)". A far
image is not lit geometry; the deck is (src/render/sky/photometry.ts:136, `impostorWeight`, decides which is drawn).
The core's meter with the sky's far image. (b) The far image's law is p x Lambert's phase function
(sky/photometry.ts:124): for Jupiter that is 0.44 in my measure and the image delivers 0.19 - the sky's (request
sky-lighting-15, open). Uranus' and Neptune's far images deliver their law (0.44, 0.35); there it is the DECK and the
mean colour that differ, by findings 4 and 7.

ACCEPTANCE. The target EV at 6 px and at 9 px of the same approach within 1 EV of each other, without a hull in the
frame (14.6 today). Flux x distance^2 from 2 px to 160 px within 15 % of its value at 40 px for all four (Jupiter 0.46,
Uranus 1.36 today), R/Y and B/Y within 8 %.

### 7. NEPTUNE CARRIES TWO PINK STAINS AND A RULED LINE

SEEN. `montage/sbs-neptune-disc.png` and `montage/zoom-r2-details.png`: at full phase a pink-grey blotch low on the
left and a second at the bottom; across the north a straight edge along a latitude, with a dark-blue smear at its end.
No white cirrus, which every picture of Neptune has. (Uranus has a fainter pink smudge left of centre and a vertical
seam in its polar region.)

MEASURE. The blotch: R/G 1.10 against 0.62 beside it (green down 38 %). The line: 8 levels of 255 in red from one row
to the next along the whole chord at y = 131 of the r2 sheet. The disc's own colour is near: R/G 0.46 to 0.48, B/G 1.07
to 1.12 against 0.59 and 1.20 in Irwin et al.'s reprocessed disc - a little more saturated than true, in the right
family.

SOURCE, TRACED. `data/defs/render/neptune/cloudTop.png` is the OPAL 2015 composite, 1024 x 512, whose red channel is
F657N: its bright clouds are peach in the composite and the load's colour balance multiplies red by 2.09 against
green's 1.45 (`rgbFactor` in the r2 measures). North of +32 degrees the map is a flat zonal fill (32.6 % of it is fill:
neptune.maps.json), and the boundary is a row of the texture with coloured specks on it. Uranus' map the same (36.5 %
fill, south of -25). The giants' package (the bake's maps).

ACCEPTANCE. On the disc at phase 0 and 30: no 16 x 16 px block whose R/G is over 1.25 times the disc's mean R/G (1.8
today); no row-to-row step over 2 levels of 255 sustained along more than 50 px of a latitude (8 today); clouds, where
there are any, are white (R, G, B within 10 % of each other and brighter than their surroundings).

### 8. SATURN'S NIGHT SIDE IS BLACK: THE RINGS DO NOT LIGHT IT (the core's lighting)

SEEN. `montage/sbs-saturn-eclipse.png`, `montage/saturn-backlit.png`: in every backlit view the night side is a black
silhouette. In Cassini's backlit pictures (PIA08329, PIA17172; PIA10476 "Saturn by Ringshine"; PIA11616, "the night
side of Saturn, dimly lit ... by ringshine") the night hemisphere that faces the rings' lit face glows, with the rings'
own shadow as a dark band across it; it is what makes those pictures read as a globe.

MEASURE. The I/F at the centre of the night side: 5e-7 from inside the shadow, 1e-4 at phase 165 (the flare's veil).
NOT A PUBLISHED NUMBER, MY ESTIMATE: away from the midnight meridian (where the rings overhead stand in the planet's
shadow) the lit rings fill a few tenths of a steradian of the night hemisphere's sky at an I/F of 0.3 to 0.5, which
gives the deck an I/F of the order of 0.01 - a fiftieth of the day side: about 25 of 255 at the day side's exposure,
dim but there, and plain in any frame exposed for the unlit rings.

SOURCE, TRACED. The frame's planetshine is from bodies (src/render/core/frame/math.ts:391, `planetshineAt`: "every
non-star body of the focus system"); the rings are no body and no source. (The reverse, the planet's light on the
rings, is absent too - shaders.ts:281, the Sun times the planet's shadow and nothing else - and I do not ask for it.)
The core's lighting, with the giants' ring data.

ACCEPTANCE. From inside the shadow at 15 radii: on the night hemisphere that faces the rings' lit face the I/F reaches
between 0.003 and 0.03 somewhere 20 degrees of latitude from the equator (5e-7 everywhere today), with less than a
third of that inside the rings' shadow band; `sbs-saturn-eclipse.png` remade.

### 9. SATURN'S GLOBE IS A SMOOTH PEACH BALL

SEEN. `montage/sbs-saturn-disc.png`: the game beside Cassini's PIA21047 (2016) and PIA06193 (2004). The game's globe
is one peach gradient with two faint bands; the photographs are yellow-gold or pale beige with a dozen bands, a
darker pole, and (2004) a blue winter hemisphere.

MEASURE. Bands, darkest row over brightest on the central meridian, display: 0.82 in the game's 2017 view, 0.73 in
PIA21047 - and that print is steeper than the light, so in light the game may be near. Colour, sRGB-decoded, globe
centre: green over red 0.68, blue over red 0.47; eight natural-colour photographs of 2004 to 2016: G/R 0.66 to 0.99,
median 0.77, six of the eight between 0.73 and 0.80; B/R 0.24 to 0.55, median 0.47. The game is at the red edge in
green - peach where the photographs are butterscotch - and at the median in blue.

SOURCE. TRACED: the colour is `render.meanColor`, made from the planet's B-V and V-R (tools/bodies/lib/colour.mjs:1-8):
G/R 0.74 in the data, 0.75 at the disc's centre in the HDR target, 0.68 after the look - the last step is the core's.
The bands: the map's own contrast is small (0.62 between its darkest and brightest latitude) and 95 % of it lies above
the knee (`compressedShare` 0.949): 0.69 in the deck. SUSPECTED: that the rest of the difference to the prints is the
print.

ACCEPTANCE (the lightest of the list). Globe centre at phase 0, sRGB-decoded: G/R between 0.72 and 0.82. The band scan:
at most 0.78. `sbs-saturn-disc.png` remade.

### 10. THE RINGS BEHIND THE LIMB ARE DRAWN OVER THE LIMB'S HAZE

SEEN. Wherever the rings pass behind the planet near the limb and the haze is more than a pixel thick - the builder's
own saturn-limb.png (`montage/zoom-r2-saturn-limb.png`), my limb views from 10,000, 1,000, 300 and 100 km
(`montage/approach-saturn.png`) and the "needle" of `night-saturn.png` - the B and A rings keep their full colour
through the whole haze band and end on a ruled line at the deck. Cassini's picture of the rings past the limb
(PIA11616, "Atmospheric Distortion"; NASA's caption: "a subtly distorted view of the planet's rings") shows what the
air does to them. A close-pass matter: from 20 radii the haze is a pixel.

SOURCE, TRACED. The rings take the air between eye and ring from `applyAtmosphere` (shaders.ts:283), which reads the
aerial-perspective volume: 32 slices to 3,277 km from the eye (src/render/core/shaders/chunksLighting.ts:460, 749). The
limb's air is tens of thousands of km away: no extinction and no in-scatter reaches a ring behind it, and the opaque
ring then covers the shell's own glow, which was drawn first. Between the giants' transparent pass and the
atmosphere's shell: the ring needs the shell's transmittance and in-scatter along its own ray, which nothing offers
past the volume.

ACCEPTANCE. From 1,000 km over the deck, the ring's radiance falls smoothly to under a tenth of its free value across
the haze band before the deck's limb (it steps from full to nothing at the deck today), and the haze's glow is not
darker where a ring stands behind it.

### 11. WITHIN A FIFTH OF A DEGREE OF THE RING PLANE THE RINGS BREAK UP AND VANISH

SEEN. `montage/sweep-saturn.png`, `sweep-saturn-zoom.png`: from 20 radii (fov 18) the lit rings are a clean line at
0.2 degrees of elevation, a broken one at 0.1 (half of the columns of one ansa hold a ring pixel, 15 % of the other),
and nothing at 0.05 and below; the unlit face the same. Photographs of the rings nearly edge-on (PIA18323, PIA12654,
Hubble's PIA01272) show a continuous thin line. The window is where the whole system is under about two pixels
across its narrow way: wider from farther off and at a wider field.

SOURCE, SUSPECTED. The annulus is filtered along the radius (shaders.ts:231-247) but rasterised as a quad with no
coverage across its thin projected width: under a pixel, fragments drop. (The crossing itself, flown 1,000 km to 1 km
from the plane just outside the A ring, is as it should be: a line that thins to nothing within a kilometre -
`montage/crossing.png`.) The giants' package.

ACCEPTANCE. From 20 radii at elevations 0.2, 0.1 and 0.05 degrees on both faces: the line unbroken on both ansae (a
ring pixel in at least 60 % of the columns of each, as at 0.5 degrees today), its brightness falling in proportion to
its projected width.

### 12. JUPITER'S CRESCENT HAS LOST ITS BELTS

SEEN. `montage/sbs-jupiter-crescent.png`: at phase 130 and 150 the game's crescent is one cream arc; Cassini's
(PIA03451) and Juno's (PIA21376) show the belts to the limb.

MEASURE. Along the crescent's ridge, the luminance against its smooth trend: min / max 0.92 at phase 130 and 0.97 at
150 in the game (0.72 at phase 90); 0.69 in PIA03451, 0.83 in PIA21376.

SOURCE, SUSPECTED. Round 2's haze (jupiter.atmosphere.json: Mie optical depth 0.1 with g 0.65, over a Rayleigh column
of 0.05 to 0.26) on slant paths of five to ten air masses. Not followed further. The giants' package's data.

ACCEPTANCE. The same measure at phase 130: at most 0.85.

### WHOSE, IN ONE LIST

- THE GIANTS' PACKAGE (src/render/giants, data/defs/render, the bake's maps and strip): 1, 2, 3 (a) and (b), 4, 7,
  9 (the bands), 11, 12; its half of 5 (the hint) and of 10 (what it asks of the shell).
- THE BODY GENERATOR'S COLOUR (tools/bodies/lib/colour.mjs, `render.meanColor`: the Cousins R band taken for the red
  primary): the zones' hue in 3 (b), the far images' colour in 6 (b), the builder's tables.
- THE CORE'S METER (src/render/core/post/exposure.ts): 5, 6 (a); the key of 3 (c), not ranked.
- THE CORE'S LOOK: Saturn's globe goes from G/R 0.75 in the HDR target to 0.68 on the screen (9).
- THE SKY'S FAR IMAGE (src/render/sky): 6 (b), Jupiter's light (request sky-lighting-15).
- THE CORE'S LIGHTING (planetshine's sources): 8.
- THE ATMOSPHERE'S SHELL WITH THE CORE'S TRANSPARENCY CHUNK: 10.
- THE LEAD: 3 (d), light or print.

## WHAT IS GOOD AND MUST NOT BE LOST

- THE COLOUR FAMILY OF THE ICE GIANTS. Both are pale and Neptune is only a little bluer than Uranus, which is what
  Irwin et al. 2024 established (the deep-blue Neptune is a stretched print). A next round must not "correct" Neptune
  toward azure.
- THE LIMB'S LAW ON JUPITER. The rendered profile is Lambert's with the three bands together and no blue rim (the r2
  profile sheet), and that IS the published law: Hubble's OPAL maps are flattened with Minnaert k = 0.95 at 467 and
  502 nm, 0.97 at 547, 0.999 at 631 and 658 (Ge et al. 2019, table 1). Round 1's blue rim is gone and must stay gone.
- THE LIGHT OF THE DISCS. Geometric albedo at 550 nm from the picture (the builder's measure, which I read and did not
  repeat): Jupiter 0.495 (published 0.538), Neptune 0.47 (0.44), Uranus 0.43 (0.49).
- BOTH SHADOWS, AND A MOON'S. The planet's shadow across the rings, with its penumbra, at every geometry I flew; the
  rings' shadow on the globe at three seasons with the C ring's and the division's light let through (the builder's
  hull through the shadow: 0.000 / 0.868 / 0.112 of the open sun under the B ring, the division and the A ring - the
  optical depths' own numbers); Io's and Ganymede's shadows on Jupiter's deck, sharp and in the right place
  (`shots/jupiter-moonshadow-wide.png`, `-tele.png`). `saturn-ring-shadow-globe-2017.png` beside PIA21047 is the right
  kind of picture.
- THE RINGS' OPTICAL DEPTH. It is a real profile (the UVIS occultation): C ring 0.105 in the mean, A ring 0.70, B ring
  3.3 - the published ranges (C 0.05 to 0.10, A 0.4 to 1.0). Hence the globe seen through the C ring, the division
  that lets light through, the B ring black from below. Everything finding 2 asks for is in the COLOUR, not here.
- THE UNLIT FACE. B ring dark, C ring and A ring glowing: `montage/sbs-rings-unlit.png` beside Cassini's PIA08388 and
  PIA08389 passes at a glance, and so does the fan of ringlets from 200 km under the B ring. (HDR, at the Sun's
  elevation mirrored: A ring 0.17, division 0.10, C ring 0.06, B ring 0.001 at 550 nm. I found no published number to
  hold these to.)
- THE RING FILTER. No dotted gaps and no stair-steps at any elevation from 30 degrees down to 0.2.
- THE GEOMETRY AND THE SEASON. Oblate limbs; the Sun 17 degrees south of Saturn's ring plane at the fake's date (2028:
  right); Uranus' pole towards the Sun (right for 2028); the thin bright ring of air around the eclipsing planet.
- THE METER BESIDE THE GIANTS AND BESIDE A HULL. Sunny 16 + 0.1 at all four on today's pages; with a sunlit hull in
  the frame it stays there and hull and planet stand in a believable relation (`montage/craft.png`).
- THE FAR IMAGE AGAINST THE DECK for Saturn and Neptune: the light within 10 % and 3 % across the hand-over.
- THE THIN CRESCENTS of Saturn, Uranus and Neptune (`montage/sbs-crescents.png`) and the terminators as seen from
  afar.
- THE FLOW'S CROSS-FADE DOES NOT SHOW IN STILLS: Jupiter from 2.2 radii at the moment one phase is drawn alone and at
  the moment two are blended half and half look alike (`montage/flow.png`; fine contrast 0.82 against 0.76).

## THE BUILDER'S ACCOUNT OF ITS OWN MISSES

WHERE IT IS RIGHT.
- The rings' colour ("the strip's colour is still the bake's piecewise-constant region tint ... not cured"). Right,
  and under-told: it names the A ring's level and misses that the C ring is 1.6 to 1.9 times too bright; and it
  cites a review chapter for "the B ring brighter than the A ring" where a table of numbers exists (finding 2).
- Uranus is not "a smooth pale cyan disc". Right; the cause it gives (the polar hood and 0.4 EV of the meter) is the
  smaller half: the 0.4 EV is gone on today's pages and the teal rim is not (finding 4 (a)).
- The Lambert deck "cannot follow k = 0.8". Right as arithmetic; see below for why it need not.
- The hand-over "was not measured again". It is as round 1 left it for Jupiter (finding 6).

WHERE IT IS TOO HARD ON ITSELF.
- JUPITER'S LIMB. It reports a largest deviation of 0.20 from "the Minnaert curve k = 0.8 of the deck data". The
  0.8 is, by the deck file's own note, "taken from memory, not re-read in this round". The published k for Jupiter in
  green and red is 0.95 to 0.999 (Ge et al. 2019, table 1, the OPAL maps' own correction): the rendered Lambert
  profile is the planet's. The deviation is the reference's.
- JUPITER'S DISC-CENTRE I/F. Rendered 0.784 / 0.780 / 0.631 against a table of 0.698 / 0.699 / 0.578: "12 % over".
  The table is p (2k + 1) / 2 with k = 0.8; with the published k (0.999, 0.97, about 0.92) and the same p it is
  0.80 / 0.79 / 0.63. The render is on the published value.
- URANUS' CENTRE. "The centre's measured R/G is 0.81 against the table's 0.56". The table's red is the Cousins R band's
  albedo, which reaches into methane bands the eye does not see; Irwin et al.'s true-colour disc has 0.72. The centre is
  a tenth too white, not a third. (The same holds for `render.meanColor` of both ice giants, the body generator's:
  Uranus' far image is R/Y 0.64 where its true colour would be nearer the deck's 0.76.)

WHAT IT DID NOT SEE.
- THE EMPTY FRAME CLOSE TO (finding 1). Round 1's "next round" list had "the deck's detail below its map's texel";
  round 2's state does not mention it, and no round-2 picture is closer than 3,000 km. The brief for round 3 should
  not assume it is known.
- JUPITER, "cream zones, tan-brown belts ... right". Its own two rows of sheet-jupiter.png show the contrast nearly
  halved between the rounds (0.38 to 0.68) and the belts gone from brown to salmon (finding 3).
- THE RINGS ALONE IN THE FRAME (finding 5) and THE NIGHT SIDE (finding 8): no round-2 picture looks from the shadow or
  along the rings.
- NEPTUNE, "no white in it" and, in round 1, "its dark spot region and bright companion clouds": those clouds are the
  pink stains, and the ruled line at +32 degrees is in every full-phase picture (finding 7).
- SATURN, "butterscotch globe": peach (finding 9). And the table's "short" for Saturn (rendered centre I/F 0.49 against
  its target 0.65, geometric albedo 0.37 against 0.50) is printed and not counted among the misses; I could not find a
  published disc-centre I/F to say whether the target or the render is nearer the planet.
- THE RINGS ACROSS THE LIMB'S HAZE (finding 10), in its own saturn-limb.png; the broken line near the plane
  (finding 11: its "edge" view is at exactly 0 degrees, where nothing is expected).
- THE EXPOSURE'S FLIP AT THE HAND-OVER (finding 6 (a)): its approach was flown from 99 radii, where the deck already
  draws.
- The map's texel is 110 km, not "55 km".

## WHAT I DID NOT CHECK

- THE GAME ITSELF. Everything is the giants lab (the same renderer, the same features, the real meter); not the
  flight app: which body is a frame body when, the picture while a 34-MB map uploads (the deck shows its mean colour
  until then: a pop, if a flight begins beside a giant), the narrow-field view from outside the sphere of influence
  that the hand-off says nothing draws above 32 px, the hand-over with a hull in the frame at far range (the lab's
  hull could only be placed near).
- MOTION. No sequence under time warp or a moving camera: the rings' shimmer (the builder measured it), TAA on the
  limb, the flow's cross-fade at warp (its period is 4 h of universe time at Jupiter and 18 min at Neptune: at a
  thousandfold warp the deck re-blends every few seconds; stills cannot say whether that shows).
- The frame's cost; the builder's limb-outline measure (0.70 px); the image gate. Not repeated.
- A PUBLISHED NUMBER FOR: Jupiter's belts against its zones (Mendikoa et al. 2017's tables, not obtained - finding 3
  rests on prints and on memory, and says so); Saturn's and the ice giants' Minnaert exponents; Saturn's disc-centre
  I/F; the unlit face's I/F; the night side under ring-shine (finding 8 rests on photographs and my estimate).
- Uranus' rings, Jupiter's ring and Saturn's dusty rings (D, F, G, E: the game draws none; they matter to a glance
  only from inside Saturn's shadow); the moons' own pictures; aurorae, lightning.
- JWST's and Hubble's near-infrared pictures: not what an eye sees, not used. Hubble's OPAL colour composites: used
  only as what the ice giants' maps are made from.
- The display: judged as sRGB PNGs on the files; no HDR output, no second GPU or browser.

## APPENDIX A. PUBLISHED NUMBERS USED, AND WHERE I READ THEM

- SATURN'S RINGS, I/F at phase 6 degrees by ring opening, five HST filters: Salo & French 2010, "The opposition and
  tilt effects of Saturn's rings from HST observations", Icarus 210, 785, table 5, read in the arXiv copy (1007.0349,
  `refs/papers/`). Regions: C 78,000-83,000 km, B 100,000-107,000, A 127,000-129,000. F675W / F555W / F439W at B_eff
  26.1 | 23.6 | 20.1 | 15.4 | 10.2 | 4.5: C 0.045/0.041/0.038 | 0.049/0.044/0.041 | 0.053/0.048/0.045 |
  0.064/0.058/0.053 | 0.084/0.077/0.071 | 0.121/0.109/0.096; B 0.537/0.470/0.353 | 0.535/0.465/0.353 |
  0.526/0.458/0.349 | 0.515/0.448/0.343 | 0.495/0.429/0.326 | 0.411/0.367/0.280; A 0.327/0.292/0.230 |
  0.333/0.297/0.236 | 0.344/0.307/0.245 | 0.359/0.318/0.254 | 0.376/0.334/0.263 | 0.379/0.339/0.274. Their
  "geometrically corrected" I/F is the I/F at equal elevations of Sun and eye. The brightening from 6 to 0.5 degrees
  of phase (their OE) is 1.27 to 1.50 for the B ring in F555W: the game has no opposition surge, and none is asked.
  The filters stand 25 nm red of the game's red band and within 5 nm of its green and blue.
- JUPITER'S LIMB, Minnaert k by filter (Hubble OPAL): Ge et al. 2019, AJ 157, 89, table 1 (arXiv 1901.01323):
  0.275 um 0.52; 0.343 and 0.395 um 0.85; 0.467 and 0.502 um 0.95; 0.547 um 0.97; 0.631 and 0.658 um 0.999.
- THE ICE GIANTS' TRUE COLOUR: Irwin et al. 2024, MNRAS 527, 11521 (doi 10.1093/mnras/stad3761). I read the RAS's
  release and a search's summary of the abstract, not the paper's text: "both ... a similar shade of greenish blue";
  Voyager's Neptune was "stretched and enhanced, and therefore made artificially too blue"; Neptune has "a slight hint
  of additional blue"; Uranus is greener at the solstices, its "polar regions more reflective at green and red
  wavelengths". The colour ratios are measured by me on the release's figure (`refs/ras-irwin2024-combined.jpg`): a
  JPEG, not a table.
- GEOMETRIC ALBEDOS at V: 0.538, 0.499, 0.488, 0.442 (Mallama, Krobusek & Pavlov 2017, Icarus 282, 19) - FROM MEMORY
  for the last three; Jupiter's is quoted in the deck file. The colour indices are the repository's own
  (tools/bodies/sources/colours.json).
- RING OPTICAL DEPTHS, C 0.05 to 0.10 and A 0.4 to 1.0: as quoted by a search result from a 2023 review of the
  rings' composition (arXiv 2311.17344); not read in the paper.
- FROM MEMORY ALTOGETHER, and used only as said in finding 3: Jupiter's belt and zone I/F, and its albedo at 600-650 nm
  against 550 nm.

## APPENDIX B. WHERE THINGS ARE (all git-ignored)

`out/scratch/planet-render-review-1/`: `first-impression.md`; `refs/` (photographs, `SOURCES.txt`, `api/` captions,
`papers/`); `montage/` (`sbs-*.png` the side-by-sides, `approach-*.png`, `handover-*.png`, `sweep-*.png`,
`close-*.png`, `crossing.png`, `night-*.png`, `saturn-backlit.png`, `craft.png`, `flow.png`, `zoom-*.png`,
`map-*.png` the stored maps); `shots/` (my captures and `measures.json`); `spec/` (the spec and its config); `tools/`
(detail.py, meridian.py, discprofile.py, boxcolour.py, ringstrip.py, deckcontrast.py, analyse.py, sbs.py, strip.py,
zoom.py); `logs/` (the two jobs).
