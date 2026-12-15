Status: open
From: universe-directory (builder F25, 2026-12-15), on the lead's first answer in request lead-26, 5(c) ("the case `THE NUMBER` is restated to it and the capacity document's sentence with it - as a figure of the development core AND of the reference class, said which") and his answer in request lead-22 ("WHAT THE RULES THEN PROMISE is written where a player and an operator can read it (the capacity document)")
Owner path: docs/capacity/2026-12-08-persistence.md (the capacity document the server's builders keep; server-persistence's)
Blocking: no (the figures are held by the universe's cases; this is where a player and an operator read them)

# Request server-persistence-26: the island work bound's sentence in the capacity document

## Why here
No capacity document states what the rules' bound of an island's work promises (request lead-22 asked for it; it was never
written). The one capacity document of the server is yours; the sentence below is the universe's figures, in the lead's words of
lead-22 restated to the weights of 2026-12-15 and the flights of lead-26 5(a)-(c). Its proofs are the universe's cases on commit
b3f3032c (tests/universe/step-cost.test.ts `THE NUMBER`, tests/universe/ordinary-contact.test.ts); the hand-off
docs/handoff/universe-directory.md, section F25, names the jobs that flew them on its export.

## Requested change: a section at the end of docs/capacity/2026-12-08-persistence.md, in these words

    ## What an island of craft in contact may take, and where it falls behind (universe-directory, 2026-12-15)

    THE RULES' BOUND OF AN ISLAND'S WORK (`contact.islandWorkPerTick`, 833 units a tick of real time; a unit is a microsecond
    of a step on the development core; the weights of 2026-12-15, request lead-26). HOST NUMBERS BY COUNTS: the bound counts
    what an island does and reads no clock, so its number is the same on every machine; what that costs is the machine's.

    **ORDINARY CONTACT NEVER FALLS BEHIND: one collision of two ferries and its wreck, one to four ferries docking at one
    station, a bump of two ferries, a lander coming to rest on its legs, a craft in its clamps on its pad, seven collisions in
    one island; and a wreck of tens of pieces coming to rest is never behind and its pilots are never told. AN ISLAND OF 9
    CRAFT PACKED IN MUTUAL CONTACT HOLDS REAL TIME; ONE OF 10 FALLS BEHIND, AND ITS PILOTS ARE TOLD.**

    - What that costs: 9 craft 344 us a step on the development core (4.1 % of a 120 Hz tick), about 860 us on the reference
      class (10 %); 10 craft 1.09 ms (13 %) and 2.73 ms (33 %: over the quarter of a tick, 2,083 us, that one island may take
      there - four such islands to a core at real time).
    - FIFTEEN collisions in one island (135 pieces) fall behind for moments while they cost more than that quarter: in 12 s,
      behind in 7 of 360 passes of a control tick, each 2 ticks short; its pilot is told once.
    - WHEN A PILOT IS TOLD: an island its work leaves short of its clock at the end of ONE pass (a control tick on the
      server) is late, not behind - nobody is told, and the next pass brings it to its clock; short at the end of two passes
      in a row, it is behind (a clock of its own), and its pilots are told "Behind: this island cannot hold real time".
    - At a quarter of the allowance (208, the room of four islands to a core by flight) the dockings, the lander and the pad
      still never fall behind; a collision of two ferries does, for 17 passes of 900 in 30 s (2 ticks each), and a bump for
      52 of 360 - the lead's decision (request lead-26).

    Sources: tests/universe/step-cost.test.ts (`THE NUMBER`) and tests/universe/ordinary-contact.test.ts on b3f3032c, flown
    on its export; docs/handoff/universe-directory.md, section F25.
