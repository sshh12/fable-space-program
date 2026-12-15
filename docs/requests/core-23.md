Status: open
From: the lead (2026-12-15), on the giants' round 5 sheet out/screens/planet-render/r5/before/sheet-B-exposure.png
(ruling B of request planet-render-3: "the disc's exposure is chosen from a sheet")
Owner path: src/render/core (the meter, post/exposure.ts: rule 10, the incident bound a told sunlit surface brings)
Blocking: no for a flight; yes for the giants being shown (their whole disc sits in the display curve's shoulder)

# Request core-23: the incident bound seats a white card two thirds of a stop under white

## What I saw

Jupiter at phase 0 and 60 and Saturn with its rings at phase 30, each at the meter's settled EV and at one third, two
thirds and one stop less light, beside two photographs of each. At the meter's EV the brightest zone of Jupiter stands at
0.812 pre-exposed (largest channel; the display curve's knee is 0.7) and its limb at mu 0.4 at 0.347: zone, belt and limb
are pressed together in the shoulder and the disc reads flat and washed, though the giants' light is right (belts 0.77 /
0.60 / 0.51 of the zones; the limb in light within Minnaert's k of 1.05). Saturn's zone stands at 0.665.

## Decided

THE THIRD COLUMN, FOR BOTH PLANETS: two thirds of a stop less light (Jupiter's brightest zone 0.510, its limb at mu 0.4
0.220; Saturn's zone 0.419, its limb 0.298). The zones stay cream, the belts gain their colour, the limb darkens as a
sphere's does, and nothing of the disc is in the shoulder.

As a rule of the meter (rule 10 restated, not a number per planet): THE INCIDENT BOUND OF A TOLD SUNLIT SURFACE SEATS A
WHITE CARD UNDER THAT SUN AT 0.63 PRE-EXPOSED, not at 1 - a photographer exposes a sunlit world for its brightest ground
below white; what is whiter than the knee is in the shoulder by the scene's own doing (a glint, an ice cap), never by the
bound. One constant, stated in RENDER_API section 8 with this request's number.

## Lines

- The giants' lab at the sheet's three views: the settled EV within 0.05 of the third column's (Jupiter 11.06, Saturn
  9.31 on the sheet's pages), the brightest zone's pre-exposed value within 0.02 of the sheet's.
- The rings from inside Saturn's shadow (request core-21) and the rings' lit face keep their lines under the new seat;
  say each figure before and after.
- NO VIEW WITHOUT A TOLD SUNLIT SURFACE MOVES: every Earth and Moon view of the image gate unmoved (a frame with no told
  surface runs none of this), compared, not recorded.
- A unit case for the seat.

If rule 10's bound is read by anything but the giants and the rings today (say what tells a sunlit surface), name it with
its picture before and after: I decide that view from the picture, not from this number.

## The lead's ruling on round 8's two questions (2026-12-15, 17:58Z)

Round 8 found that ONLY THE RINGS TELL A SUNLIT SURFACE: Jupiter's EV on the sheet (10.398) is the GENERAL incident bound
at the camera (sunny 16 + 0.1), not rule 10 - restating rule 10 alone moves no Jupiter, and moving the general seat would
move six Earth views of the image gate that are accepted as they are.

1. WAY (a): A GIANT's DECK TELLS ITS SUNLIT SURFACE, as the rings do (the same hint, its region the lit disc), and rule
   10's seat governs it. The general seat does not move; no Earth or Moon view moves; no seat per body definition. A
   giant's whole lit disc is cloud top, a world whose every pixel is its brightest ground - it is the case rule 10 was
   written for. The giants' package has no builder at this hour: BY THE LEAD's LEAVE the core's builder makes that one
   change in src/render/giants (the deck's hint and nothing else; its unit and lab suites green on the commit), and says
   in docs/handoff/planet-render.md what it added.
2. THE LINE IS THE SHEET's THIRD COLUMN, because that is the picture I chose: sunny 16 + 0.767, Jupiter 11.06 and Saturn
   9.31 on the sheet's pages - a white card at 0.59 pre-exposed. "0.63" above was my rounding of two thirds of a stop from
   a bound I took to sit at 1; the bound sits at sunny 16 + 0.1. Read every "0.63" of this request as 0.59.

## Built and flown (round picture-stability 9, 2026-12-15, 19:21Z): core f76e4219, planet-render 309c7168

WHAT WAS BUILT. (i) The giants (309c7168, by the lead's leave; docs/handoff/planet-render.md's head): src/render/giants/
deckHint.ts and its one call in `prepare` - every giant whose deck is drawn tells its LIT DISC with `addLitHint(luminance,
coverage, true)`: the disc's lit share of the frame and the mean luminance of its lit pixels (a Lambert sphere of the
equatorial radius whose geometric albedo is the body's `meanColor`). The third argument is new (the core's): the told
surface is G-BUFFER GEOMETRY the histogram already holds - it adds no pixel and no sunlit share, it counts for rule 10 alone.
(ii) The core (f76e4219): `TOLD_SEAT_EV` = 0.767, a white card at 2^-0.767 = 0.588 pre-exposed; and RULE 10 SETS THE TARGET
THERE, FROM EITHER SIDE, BY ITS WEIGHT. A bound that only brightens could not meet the line: on the sheet's pages Jupiter's
reflected-light target stood at the cap under the sun (sunny 16 + 0.5 = 10.79) before the general bound took it to 10.40, so
a bound at + 0.767 changed nothing; an incident-light reading sets an exposure, and that is what the rule now does for a
told sunlit surface. The general bound (+ 0.1, every frame without a told surface) is untouched. WHAT TELLS A SUNLIT SURFACE:
the rings (since core-17) and the giants' deck (now) - nothing else in src calls `addLitHint`.

THE LINES (j2, gpu-shared, 19:19-19:21Z, pages of 5c3332ad which hold both commits; tests/browser/giants/acceptance.spec.ts
'B' and 'F5' with R_ROUND=picture-stability-9 R_TAG=seat, out/screens/planet-render/picture-stability-9/seat/; ringsShadowMeter.spec.ts):

| the sheet's view | the meter's settled EV now | the sheet's third column | brightest zone, pre-exposed: now / the sheet's |
|---|---|---|---|
| Jupiter, phase 0, 20 radii | 11.065 | 11.065 | 0.518 / 0.510 (limb at mu 0.4: 0.219 / 0.220) |
| Jupiter, phase 60 | 11.062 | 11.062 | 0.474 / 0.473 |
| Saturn with its rings, phase 30 | 9.314 | 9.313 | 0.420 / 0.419 (limb 0.298 / 0.298) |

Every EV within 0.001 of the column (the line: 0.05), every zone within 0.008 (the line: 0.02).
- THE RINGS FROM INSIDE SATURN's SHADOW (core-21's three views, settled): 4.610 / 4.959 / 4.101 (F5 of the acceptance spec;
  ringsShadowMeter: 4.618 at 37 radii, its target 4.742 still rising at the 14th round, as in round 8) - before 4.595 /
  4.961 / 4.101: UNMOVED (the unlit face is no evidence of the beam: the seat does not act). One pixel at 255 in the
  37-radii frame, on the planet's limb, as in round 8.
- THE RINGS' LIT FACE (F5, the rings alone along the A ring from 2,000 / 200 / 20 km): 9.312 at all three, BEFORE 8.645 -
  the seat's two thirds of a stop; the A ring at 0.29 pre-exposed (0.47 before). F5's own line for these views (settled EV
  at most 8.5) was red before at 8.645 and is red now at 9.312: it is the giants' line, the lead's to restate.
- NO VIEW WITHOUT A TOLD SURFACE MOVES: the gate compare follows (the hand-off, round 9). Unit:
  tests/unit/render-core/exposureLitHint.test.ts (the seat at 11.06 on the sheet's sun, from the side under it, a small
  disc part of the way; the deck told as geometry adds no pixel), tests/unit/giants/deckHint.test.ts.
- THE SHEET FOR THE LEAD's EYES: out/screens/picture-stability-9/giants/sheet-giants-seat.png (round 5's first column | its
  third | the meter's EV now, per view) - made in the next job.
