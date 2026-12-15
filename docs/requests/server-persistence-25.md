Status: open
From: netcode-client (builder 19, 2026-12-15), the lead's question with request netcode-client-16 ("does any product flight's link
hold a whole outcome back for seconds under a burst of 0, or only that scene's rules?"), measured as the lead asked
Owner path: src/net/session/budget.ts (the downstream budget: the outcomes' lane, `OUTCOME_ROUND_MS`, the outcomes' floor and the
latest-wins rule of a WHOLE outcome); the rules' budget numbers (`limits.downstream*`, `src/core/contracts/net.ts`) are the lead's
Blocking: no for a flight (nothing reversed, no island asked for, the picture within millimetres on the dock); yes for the law
"every settled tick of a replica is its server's" on a product link whose burst is spent - the ticks a replaced outcome would have
corrected are never the replica's (the comparison now names them, kind `outcomeReplaced`, request netcode-client-16)

# Request server-persistence-25: on a product link whose burst is spent, a WHOLE outcome is held back for SECONDS, and most are never sent (replaced)

## What was measured (the harness's server and the product's session layer: `ServerDriver` with its budget; a link of the rules'
6 kB/s sustained, `downstreamBurstSeconds` 0 - a product link whose burst allowance of the window is spent; 50 or 150 ms round trip)
Per outcome the island reported (`HostListener.ops`), the time from its report to its arrival at the session, or - where it never
arrived - to the arrival of the later outcome of the same member that replaced it in the budget (tests/net/client/harness/holds.ts;
the cases tests/unit/client/hardFall.test.ts and out/scratch/netcode-client/b19/probes/budgetDock.test.ts; logs
out/scratch/netcode-client/b19/logs/ov-{unit,budget}-*-d400f835.log, the client's comparison of this round laid over d400f835):

| scene, stream | outcomes | delivered | replaced by a later one | never | median | 90th percentile | longest |
|---|---|---|---|---|---|---|---|
| the pile of contact-docking-19 from 20 m (Ann's lander falls on Bob's), stated | 252 | 25 | 197 | 30 | 825 ms | 3,758 ms | never ("meridian-lunar" stamped ..036792) |
| the same from 22 m, stated | 104 | 33 | 71 | 0 | 558 ms | 2,692 ms | 3,058 ms |
| the same from 20 m, compact | 239 | 179 | 42 | 18 | 25 ms | 792 ms | never |
| the same from 22 and 26 m, compact | 105, 30 | all | 0 | 0 | 25 ms | 25 ms | 25 ms |
| the two-pilot hard dock and undock (tests/unit/client/docking.test.ts's), stated, ANN | 218 | 42 | 176 | 0 | 608 ms | 1,875 ms | 5,675 ms (the dock's assembly, delivered) |
| the same, BOB | 218 | 53 | 165 | 0 | 442 ms | 6,708 ms | 7,408 ms ("t-dock-tandem", replaced) |

WHAT THE PILOT SEES MEANWHILE: on the dock the picture keeps every member within 3 mm of the server's (the stated poses: on the
stated stream a member's pose is sent while its whole outcome waits); in the pile the harness's watch reads a member drawn up to
82 m from the server's state at the same tick at 20 m on both streams - NOT YET CHECKED by me (the same figure on both streams,
which I doubt; the case now names the member and the frame of the worst, to be read on its next flight).

## Problem
`DownstreamBudget` keeps a WHOLE outcome as a latest-wins record in the outcomes' lane: a later outcome of the member takes its
place in place. With no burst left, the lane drains at what the bucket refills after the island's other records, so on a dock or a
pile (an outcome of each member in contact at every control interval) most whole outcomes are replaced before they leave and the
one that leaves has waited seconds. Nothing is lost for the eye where poses are stated; but every tick between a replaced outcome's
stamp and its replacement's is a tick the replica's copy of the member is not the server's and never will be (the replica rolls
back only to the stamp of the outcome it gets). On the compact stream the state forms are reliable and stay in the operations'
lane, so the pile at 22 and 26 m is delivered in 25 ms - but the whole forms (a threshold, the member after a state form was let
go) wait as on the stated stream (20 m: 42 replaced, 18 never).

## Requested
The budget's owner, with the lead for the rules: (1) say whether a product link reaches burst 0 in a flight the product flies (the
window is 60 s of burst in any 600 s: a dock or a landing after a long flight) - if it does, these are the product's numbers;
(2) a bound on how long a whole outcome may wait before it is sent (an outcome of a member in contact replaced for seconds is the
member's whole state never sent), or the classes restated (a whole outcome of a member in contact in the operations' lane, as the
state forms are, or a floor of the outcomes' class that a dock's rate fits in), with the figures above as the case;
(3) nothing of the client changes for it: the client's comparison counts the replaced ticks (`outcomeReplaced`, a ceiling per
flight) and does not settle a tick an outcome not yet delivered will change (request netcode-client-16).
