Status: open
From: netcode-client (builder 18, 2026-12-15), by the lead's ruling 5 of request netcode-client-17 on review 2's finding 5
Owner path: src/sim/dynamics/integrator.ts (the sleep rule: `restTimer`, `hold = 'asleep'`), src/sim/island (what a replica is told
of it); the island's owner in practice (contact-docking)
Blocking: no for a flight (2 mm, nothing seen); yes for the package's law "what the server decides for a craft at a tick, the
replica has at that tick" (the lead's ruling 5) on every landed craft

## Problem
A craft resting on the ground FALLS ASLEEP on the authoritative island and never on a predicting one: the sleep rule
(src/sim/dynamics/integrator.ts, "Sleep: resting on the ground ...") runs only `if (!predict && ...)`: the server counts
`restTimer` and at `SLEEP_TIME` sets `hold = 'asleep'`, `surface = 'landed'` and the anchor, and stops integrating the craft;
the replica's island counts nothing and steps the craft on for as long as it stands. NOTHING TELLS THE REPLICA: the sleep is no
operation of the stream (it is not a threshold outcome that the island reports, and no frame states a hold). The replica cannot
follow the server's schedule there either (`schedule.cannotRail`: its craft never fell asleep, so it must integrate where the
server's island advances on rails).

## Evidence
Review 2 of netcode-client (docs/qa/v2/netcode-client.review-2.md, finding 5), the package's touchdown at 150 ms on the rig and on
the harness (out/scratch/netcode-client-review-2/logs/K2.log, A1.log), the reviewer's strict layer: `RESTING WITH MORE THAN THE
TIMER: {"ticks":94, ..., "drMax":0.00206, "dvMax":0.00113, "stepsMost":-750, "firstSample": "... parts[].modules[].shutdownAge
1.9999999999999953 | 2.6166666666666600; parts[].modules[].compression[] 0.0997 | 0.0979; r.x -523458.2584 | -523458.2588 ..."}`
and `cannotRail 728`: for 1.5 s after touchdown the lander differs in its rest timer alone; from the server's sleep on, the
replica steps a craft the server has stopped integrating (750 steps more by the flight's end; 1,866 in the reviewer's
`relaunch.test.ts`, a stand of ten seconds), 2 mm and 1 mm/s off, until the lift-off wakes it (then every compared tick is equal).
The package's harness hides it under its kind `resting` (any member's `restTimer > 0` on the server).

## Requested change
One of the two the lead's ruling names, your choice with the reason:
(a) THE SLEEP IS A RULE A REPLICA RUNS: the predicting island counts `restTimer` and falls asleep by the same rule at the same
    tick (it holds the same state at a settled tick; say what "the touchdown is confirmed by the server's state" protected
    and whether the island's following of a contact makes it safe now); or
(b) THE SLEEP IS THE AUTHORITY'S AND IS TOLD AT ITS TICK: an operation of the island's stream (the member's hold and anchor, or
    the member whole) stamped at the tick the server's craft fell asleep, which a replica applies there as every operation.
WHAT MUST NOT CHANGE: a LocalSession's flight (authoritative: the rule as it is; the golden flight's hash moves only if (a) changes
an authoritative bit, which it must not); the waking (a lift-off, a contact) as it is.

## Expected
The touchdown at 150 ms on the harness and the rig, and the reviewer's relaunch (a touchdown, a stand of ten seconds, four of
full throttle, eight of coast), with the replica the server's by member at every settled tick after the touchdown: the client's
cases for it are the package's (ruling 5), flown when this lands.
