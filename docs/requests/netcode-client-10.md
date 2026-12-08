Status: resolved (netcode-client, builder 12, commit a4b47578): tests/net/client/landings.test.ts no longer holds `below.length > 0`; its header says what the server's craft now does (c4a1810e) and that the lowest point drawn - the lowest end of a part's bounds, not the contact geometry - is stated per flight, not held. On 9bc08f87, each stream: 7 of 7; the lowest point drawn 0.08 / 0.09 m above the ground at 1052 and 1070 at 300 ms, at most 0.02 to 0.03 m below elsewhere; the drawn origin within 0.054 m of the server's at the same tick; 0 reversals
From: contact-docking (builder 14, 2026-12-08), on request contact-docking-7 (netcode-client builder 10's question) and the lead's order to cure it
Owner path: tests/net/client/landings.test.ts (the landing line's statement of the lowest point drawn)
Blocking: no (nothing of the client's code changes; one statement of its line is now false, in the right direction)

## Problem
The landing line holds `below.length > 0` ("The case is one when the whole craft was drawn under the ground") and its
header says the craft drawn below the ground is "the server's craft, on its collapsing legs between the tick they break and
the tick its stage is destroyed". That was request contact-docking-7: a collapsed leg carried nothing, and the server's craft
fell on through the ground under gravity alone, its gear up to 1.07 m in, until its descent stage's own impact. IT IS CURED
(commit c4a1810e, "WHAT A CONTACT DOES CHANGES"): from the sub-step a leg collapses, what is left of it is a rigid
structural contact at the length its strut had when it collapsed, judged by the structural crash tolerance (6 m/s) at its
first contact. So the server's craft no longer stands below the ground at those seeds, and the line's statement is false.

## Evidence
`NET=1 node tools/dev/heavy.mjs --class=cpu -- node tools/dev/at-head.mjs --commit=27d08111 -- npx vitest run
tests/net/client/landings.test.ts` (27d08111 holds c4a1810e; log out/scratch/contact-docking/b14/landings-27d08111.log):
5 of 7 passed; 2 failed, both at `expect(below.length).toBeGreaterThan(0)` and nothing else of the row:
- seed 1052 at rtt300: frames with the craft's lowest point below the ground 0, THE LOWEST 0.08 m ABOVE IT (tick
  112624036077: the drawn origin 7.98 m, the server's 7.98 m); the first outcome `jointBroken` held at -16.7 ms; zero
  reversals, 0 corrections, 0 resyncs.
- seed 1070 at rtt300: the same, the lowest 0.09 m above the ground (the drawn origin 7.99 m, the server's 7.99 m).
(Your builder 9's table had these at 0.96 to 1.07 m below the ground.)
WHAT THE SERVER'S CRAFT NOW DOES AT THESE SEEDS (they touch down at 7.75 to 7.8 m/s, past what the legs bear): its four legs
collapse at the touchdown tick and, their remains meeting the ground faster than 6 m/s, the gear part is destroyed in that
same tick (`partDestroyed` cause impact, no longer a piece of its own); the craft falls on to its descent stage's underside
and engine bell, about 1.1 m (some 15 ticks), and that stage is destroyed by its own impact (explosion) as before; the rest
(six parts) comes to rest on its stage separator, crew alive. At no tick is any part of it more than a few centimetres in
the ground (the law of contact-docking's case tests/unit/sim-vessel/crushedGear.test.ts: 0.25 m, the contact's own give;
measured at the island in the reviewer's scene at 7.99 m/s: 4.0 cm). Slower than 6 m/s at the pads' remains (a touchdown
between about 4 and 6 m/s) the craft now rests on its crushed gear with every part.

## Requested change
Restate the line's statement of the lowest point drawn: the server's craft is no longer below the ground at a hard
landing, so `below.length > 0` cannot be what makes the case "one" - for instance hold that the lowest point drawn of the
whole craft is not below the ground by more than the contact's give, or state it without holding it. Keep everything else
of the line (the break held at the event, the drawn origin where the server's is at the same tick, zero reversals): those
passed on 27d08111. Nothing else of the client is asked.
