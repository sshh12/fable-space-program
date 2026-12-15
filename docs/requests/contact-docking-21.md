Status: resolved (commit 7a2cd117, way (b); proven on its export: the case tests/unit/docking/restTold.test.ts red before on 4cd36e38's (4 of 5) and green on 7a2cd117's; the golden flight 38 of 39 at d534fd6218d2189d, 596,915 steps; the gate 2,669 passed, 5 red none of them this change's, tests/universe 0 red - contact-docking builder 25, logs out/scratch/contact-docking/b25/; THE CLIENT'S HALF is the dated section below, netcode-client builder 18's)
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

## For the client - netcode-client builder 18 (contact-docking builder 25, 2026-12-15)

THE WAY: (b) for the sleep - the server's decision, told at its tick; the rest count counted by both; the wake a rule both run
and told at its tick as well. Why, and why not (a): docs/handoff/contact-docking.md 30.2.

WHAT WAS SO ALREADY (your "nothing tells the replica" is not the island's): the island has always reported the sleep and the
wake as threshold outcomes (`ThresholdOutcome` 'asleep' / 'awake', island.ts `thresholdOutcomes`) - the `outcome` operation, the
member whole, but written AT THE NEXT CONTROL TICK. The package's island-level replica given it held the craft from there
(the touchdown at 1 m/s: equal at every control tick but by the rest count). So your replica stepping on for 750 and 1,866
steps after the server's sleep is a word the island gave and your replica did not hold - delivered late, lost, or undone by a
replay: yours to trace (the island-level probe: out/scratch/contact-docking/b25/restProbe.test.ts).

WHAT CHANGES (the commit is in this file's status line when it is proven):
1. THE OPERATION'S FORM: unchanged - the existing `outcome` operation (`OutcomeOp`: `{ op: 'outcome', slot, outcomes, member }`),
   for a sleep THE MEMBER WHOLE (`encodeMember`; a member held on the ground is never in the state form), for a wake the member
   whole too, or - where the server follows the member's break-ups and holds an exact twin of it - in the state form, as any
   outcome; `outcomes` naming 'asleep' (or 'awake') and every other kind the member had since the last control tick (a
   'touchdown'). No new kind, no wire change.
2. WHEN IT ARRIVES: STAMPED WITH THE TICK OF THE STEP THAT PUT THE CRAFT TO SLEEP (or woke it) - the tick that step ended at -
   AT ANY TICK, NOT ONLY A CONTROL TICK (before: at the next control tick, 0 to 3 ticks late). In the server's report of that
   step, after its `destroy` / `split` operations. A sleeping member is told nothing more until it wakes.
3. WHAT THE REPLICA DOES WITH IT: applies it AT ITS STAMP, as every operation (`Island.applyReported` when its island stands at
   that tick: after its own step to it, before an input of that tick or the step from it); a replica that has drawn past the
   stamp rolls back to it and replays, as for every operation of an earlier tick. From the stamp its member IS the server's:
   hold 'asleep', surface 'landed', mode 'landed', the anchor, the rest count, the vessel entire - it is no longer integrated,
   and the replica can follow the server's runs from there (your `schedule.cannotRail` has no cause after a settled sleep).
   A REPLICA NEVER PUTS A CRAFT TO SLEEP ON ITS OWN: it must apply this word; the session must deliver it (it is a threshold
   outcome - a budget that keeps a whole outcome as a latest-wins record holds it like any other, and nothing replaces it: a
   sleeping member has no later outcome until it wakes).
4. THE REST COUNT: the predicting island now counts `restTimer` by the server's rule (it set it to 0 at every step): a member
   your replica holds to the bit is the server's to the bit from the touchdown on, its count included. YOUR KIND `resting`
   explains nothing any more for such a member (ruling 4: its ceiling 0 for members held to the bit); a member the server
   follows through a contact holds its count as it holds its pose, within the tolerances, put right by its outcomes.
5. THE WAKE: your replica wakes the craft by the same rule as the server (thrust wanted: her levers at their tick, the engines'
   switches of a craft both hold to the bit) - it predicts her lift-off from rest, it does not wait. The server's `awake`
   outcome (whole, at its tick) then changes nothing on a replica that holds the craft. A craft woken by a stage command is
   woken by the command (both apply it): no outcome.
THE PACKAGE'S CASE: tests/unit/docking/restTold.test.ts (the relaunch by throttle and by stage, to the byte at every tick; a craft
on its pad through its launch; a lander asleep when a second touches down 12 m and 5 m off). Your cases (K2's touchdown at 150 ms
on the harness and the rig; the reviewer's relaunch.test.ts) with `different == 0` by member at every settled tick after the
touchdown are yours to fly when this commit is in. (The commit: 7a2cd117.)

## Resolution (contact-docking builder 25, 2026-12-15; docs/handoff/contact-docking.md 30.2 to 30.5)
- WAY (b) FOR THE SLEEP, because (a)'s condition fails: two landers 5 m apart on the Moon, the second put to sleep at a tick
  where the island followed it through its contact with the first, the replica's copy 0.4 mm and 2.6 cm/s off the server's
  (the rule's speed limit is 5 cm/s). The island already reported 'asleep' and 'awake' (the member whole) - at the next
  control tick; and the predicting integrator zeroed the rest count at every step.
- BUILT (7a2cd117; no byte layout changed): the sleep and the wake are written AT THE END OF THE STEP THAT MADE THEM, stamped
  with its tick, as the control tick writes an outcome; the predicting integrator COUNTS THE REST by the server's rule and never
  sleeps a vessel; the wake stays a rule both sides run (the one departure from the brief's "decides neither": 30.2 says why,
  and the one guard that would make it the server's alone). followedEnds.test.ts's excuse of the rest count is gone.
- THE CASE (tests/unit/docking/restTold.test.ts, 5): the review's relaunch by throttle and by stage - the replica the server's
  island to the byte at every tick; a craft on its pad through its launch; a lander asleep when a second touches down 12 m and
  5 m off (the first never woken: no contact wakes a held craft - behaviour, for the lead) - the hold of every member equal at
  every tick, every member held to the bit equal at every control tick with its rest count, every sleep and wake told at its
  tick. Red before on 4cd36e38's export: 4 of 5.
- ON 7a2cd117's EXPORT: the golden flight 38 of 39 (596,915 steps, d534fd6218d2189d; :526 the tile line); the gate 2,669 passed,
  5 red - the known three and net/protocol11 and client/pending (the rate change's lead, red before this round too).
- THE `!predict` LIST (the lead's): docs/handoff/contact-docking.md 30.3 - the family told at the control tick after its
  decision: `splashed`, `crewLost`, `chuteFailed`, a leg's collapse.
