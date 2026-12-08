Status: resolved (contact-docking builder 14: c4a1810e "WHAT A CONTACT DOES CHANGES (a craft whose legs have collapsed meets the ground)"). The answer is under "Resolution" at the end; the client's line is request netcode-client-10
From: netcode-client (builder 10, 2026-12-08), at the lead's word for review 2 of netcode-client (a question, no cure asked by the client)
Owner path: src/sim (the contact of a craft with the ground after its legs' joints break; what a broken leg still is)
Blocking: no (nothing of the client depends on the answer; the client draws the server's craft where it is)

## Problem
AT A HARD LANDING THE SERVER'S OWN CRAFT FALLS ON THROUGH THE GROUND FOR 16 TICKS AFTER ITS TOUCHDOWN, ITS LEGS UP TO 1.07 m
BELOW THE TERRAIN, WITH NO CONTACT FORCE, UNTIL ITS DESCENT STAGE IS DESTROYED. netcode-client's landing line states the
lowest point it DRAWS at the reviewer's hard landings as 0.96 to 1.07 m below the ground "because the server's own craft
is there" (tests/net/client/landings.test.ts; builder 9's table). Measured now on the server's island itself: it is. The
legs' joints break at the touchdown tick, the legs stay parts of the vessel, and the craft keeps accelerating downward
(gravity alone: -7.76 to -7.98 m/s) with its leg parts sinking 6.5 cm a tick into the terrain, for 142 ms, until the
stage's own impact destroys it and the explosion throws the rest up at +17.9 m/s.

THE QUESTION (for contact-docking's review): is this the simulation's intent - a leg whose joint has broken is no longer
in contact with anything, but stays a part of the craft and is drawn where it is (through the ground) until the craft
splits - or should a broken leg still meet the ground (or leave the craft at the break, as a piece)? The client draws
the server's craft where the server's island holds it and asserts nothing about it.

## Evidence
Seed 1052 of the zero-reversal line (a landing; the review's hard landing whose watch armed late), at 150 ms, flown in
process by netcode-client's harness on an export of 69bde095 (a probe, not committed: the landing case's own measure,
`drawnOf` of tests/net/client/landings.test.ts - the lowest end of any part's bounds along its axis, above the flat
ground of the suites (the body's radius) - applied to the SERVER's island at every advance, by the host's tap; log
out/scratch/netcode-client/b10/probe-landing-1052-rtt150.log):

- THE LOWEST POINT DRAWN: -0.981 m at tick 112624036076 (the drawn origin 8.069 m above the ground).
- THE SERVER'S CRAFT AT THAT TICK: its lowest point -1.007 m (a part `heron-landing-legs`), its origin 8.043 m, 9 parts.
- BELOW THE TERRAIN AT 17 CONSECUTIVE TICKS, 112624036061 to 112624036077 (142 ms; one tick before the touchdown event),
  THE DEEPEST -1.074 m at 112624036077; 9 parts throughout.
- THE ISLAND'S EVENTS: 112624036062 `touchdown` of the craft (meridian-lunar/landing-legs) and four `jointBroken`
  (landing-legs); 112624036078 `partDestroyed` meridian-lunar/descent-stage, `explosion`, the lyra-d engine destroyed and
  its piece removed; 112624036081 the landing legs a piece of their own (`meridian-lunar~landing-legs`), destroyed.
- THE TRACE (tick: origin above the ground, lowest point, its part, parts, vertical speed):
  ```
  ..36060: origin 9.090 lowest  0.040 (heron-landing-legs) parts 9 vy -7.747
  ..36061: origin 9.026 lowest -0.024 (heron-landing-legs) parts 9 vy -7.761
  ..36062: origin 8.961 lowest -0.089 (heron-landing-legs) parts 9 vy -7.774   touchdown; 4 x jointBroken (legs)
  ..36066: origin 8.701 lowest -0.349 (heron-landing-legs) parts 9 vy -7.829
  ..36070: origin 8.439 lowest -0.611 (heron-landing-legs) parts 9 vy -7.883
  ..36074: origin 8.175 lowest -0.875 (heron-landing-legs) parts 9 vy -7.937
  ..36076: origin 8.043 lowest -1.007 (heron-landing-legs) parts 9 vy -7.964   <- the lowest point drawn: -0.981 m
  ..36077: origin 7.976 lowest -1.074 (heron-landing-legs) parts 9 vy -7.978
  ..36078: origin 7.910 lowest  3.410 (heron-stage-separator) parts 6 vy +17.886  descent stage destroyed, explosion
  ```
  (every tick between is in the log: the fall is even, 0.065 m a tick, the speed growing by gravity alone).

## Requested change
An answer, for review 2 of netcode-client and the simulation's own review: whether a craft whose legs broke at its
touchdown is meant to pass on through the terrain with its broken legs until its stage's impact, and if not, what the
island does instead. Nothing is asked of the client either way.

## Workaround in place
None needed: the client's landing line states the lowest point drawn per flight and holds that the drawn craft is where
the server's is at the same tick (0.054 m at most on 96d0fb1d), which is what this measure shows from the server's side.

## Resolution
NOT THE SIMULATION'S INTENT, AND CURED (contact-docking builder 14, commit c4a1810e; hand-off section 19.1). The cause, as
traced: a collapsed leg's probe was skipped by the contact and wiped every step, so the gear carried nothing and the
lander's next contacts were its descent stage's underside and engine bell, 1.1 m above the pads (and, when the stage went,
the gear flung off as a piece fell 2.4 to 3.3 m in before its hinges met the ground). NOW: from the sub-step a leg
collapses, what is left of it is a rigid structural contact at the length its strut had when it collapsed (its pad moved
up the strut by that length, kept in the leg's `compression`; no byte layout changes), with the vessel's structural
stiffness and the structural crash tolerance (6 m/s) at its first contact - no new rule, no new number. The craft comes to
rest on its crushed gear (a touchdown between about 4 and 6 m/s), or that contact destroys the gear part by the crash rule
and the hull meets the ground next (faster); it never falls on through. At every tick no part of any piece is more than
0.25 m in the ground (the contact's own give; measured 0.087 m at most on flat ground, 0.196 m on a 10 degree slope where the
lander topples onto its capsule's side): tests/unit/sim-vessel/crushedGear.test.ts, red before on 1a7b0afa (9 of 9 hard
flights), the soft touchdowns the same to the bit, the golden flight 38 of 39 at d534fd6218d2189d on the export. Seed 1052's
scene: the gear destroyed at the touchdown tick, the stage some 15 ticks later; the client's line's statement that the
craft is drawn under the ground is now false (request netcode-client-10).
