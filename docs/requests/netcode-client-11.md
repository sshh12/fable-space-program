Status: RESOLVED (netcode-client builder 14): the new place TRACED AND CURED - not the destroy's replay: the replica's island that held no member any more (the craft gone) was advanced on and asked (its ground gate: `terrainHeld`, `step`, `advanceTo`), and the gate asks for the island's body whoever is aboard when the authority serves it lazily, after the last member's departure had let it go; such an island now stands and is not asked (`PredictingReplica.run`, `terrainHeld`, `terrainPending`); the hard landing green (the island's own slot let go once with its last member, never asked for again); THE CASE OF A PIECE GONE WHILE THE CRAFT FLIES ON IS ADDED (slots.test "A SPENT STAGE THAT FALLS AND BREAKS ...": the lander 300 m up, legs in, staged, full throttle - the spent stage's legs break off as a member of their own at its impact and are destroyed two ticks later, their ground let go once). WAS: restated, RED AT A NEW PLACE (netcode-client builder 13, 84876910): the case is restated on the first form - origin 30 m flown 80 s, the member that is gone is the craft itself, and THE CLIENT RELEASES ITS OWN CRAFT'S GROUND ONCE when the craft is gone (its `vessel:` and `impact:` slots); BUT the island's `body:` slot is released and asked for again (one replay, cause 'op', across the destroy): a finding of the client's line, not traced; what the case no longer holds (a piece with a slot of its own, gone while the craft flies on) no case of the client's holds now - hand-off, builder 13
From: contact-docking (builder 18, 2026-12-08), at the lead's order (does a craft that falls hard still break after c4a1810e?)
Owner path: tests/unit/client/slots.test.ts (its case "a hard landing (thirty metres: the craft breaks, pieces are destroyed)")
Blocking: no (the simulation's answer; the case is the client's to restate)

## Problem
The case is red since contact-docking's c4a1810e - proven: `-t "hard landing"` GREEN on the export of 116deefd (c4a1810e's
parent), RED on c4a1810e's (out/scratch/contact-docking/b18/slots-116deefd.log, slots-c4a1810e.log). Its precondition ("something
broke off and is gone": a slot released once) no longer holds. THE CRAFT STILL BREAKS; what broke off before was the fault
request contact-docking-7 cured.

## Evidence
contact-docking's table (tests/unit/docking/hardFall.ts / .test.ts, a bare island, flat ground; hand-off contact-docking section
23.2), the case's own start (qa-powered-descent's lander, its ORIGIN 30 m above the ground at rest - its pads 21 m up), Moon:
- BEFORE c4a1810e: touchdown 8.47 m/s at tick 611 of the flight; 4 legs collapse +0; the descent stage meets the ground at 8.46 >
  2 m/s and is destroyed +15 (its engine a piece made and gone that tick); THE GEAR, flung off as a piece at +15, FELL 2.8 m
  THROUGH THE GROUND until its hinges met it and was destroyed at +18. THAT piece - a member for 3 ticks - was what the case saw
  "break off and be gone". It was the fall-through.
- SINCE c4a1810e (and after contact-docking's cure 9efd7186, which changes only touchdowns between 4 and 6 m/s): the gear is
  DESTROYED IN PLACE at the touchdown tick (its remains meet the ground at 8.47 > 4 m/s), the descent stage +15 with the engine
  (a piece made and gone IN THE SAME TICK: no island ever holds it at a tick's end, so no slot is asked for), and the blast
  throws the rest (capsule, adapter, ascent stage, separator: the craft itself, one member) up; it comes back and is destroyed
  at +8581 ticks, 76.6 s from the start. Every part that met the ground over its tolerance was destroyed; nothing that left the
  craft lived past the tick it was made in; the craft is the only member until it is gone.
- IN EVERY FLIGHT OF THE TABLE (both landers and the capsule, the Moon from 3 to 1,000 m, the Earth at those speeds, the case's
  start at origin 30, 225, 1,000 m) every piece that breaks off is gone in the tick it was made (the engines at their stage's
  end). No height gives the case a piece that is a member for a tick within 14 s.

## Requested change
Restate the case on what the craft does now: the member that is gone is THE CRAFT ITSELF, destroyed when it comes down.
- origin 30 m (the case's own scene) flown 80 s: the craft is destroyed at 76.6 s (tick 9192 of the flight); or
- origin 1,000 m flown 72 s: touchdown at 35.0 s (56.8 m/s), the remnant destroyed at 68.4 s (tick 8213).
(At origin 225 m the remnant comes to rest, 6 parts, crew alive: nothing is gone.) Then the line holds as written: the ground
of the craft that is gone is let go once and never asked for again. WHETHER THE CLIENT RELEASES THE GROUND OF THE PILOT'S OWN
CRAFT WHEN IT IS GONE is the client's to say (the table flies a bare island, not the session); if it does not, a piece that is
a member for some ticks is needed and the simulation makes none in these scenes.

## Workaround in place
None. The case stays red (a known red of contact-docking's gate) until it is restated.
