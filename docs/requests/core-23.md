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
