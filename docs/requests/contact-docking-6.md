Status: open - DECIDED BY THE LEAD (docs/requests/contact-docking-6.decision.md, 00492b6f): where an authoritative island integrates is part of what its replicas are told; the first cause is TRACED (below, "The trace"). THE ISLAND'S SHARE IS BUILT: contact-docking 99ad1b1f ("THE STREAM CHANGES": a refused input forces no step; `AdvanceReport.stepped`; src/sim/island/schedule.ts `followSchedule`, the rule for both sides; the seat sends nothing it cannot change). THE STREAM'S SHARE: request universe-directory-38 (the wire's body is the lead's contract); then the client's replay
From: netcode-client (builder 9, 2026-12-07)
Owner path: src/sim/island (what a predicting island can hold to the bit of a member: the step-or-rails decision of an island and what its bytes carry of a member's thermal state)
Blocking: yes for "every settled control tick of a replica is the server's" in two of netcode-client's cases (below); no for the picture (nothing visible moves: corrections under 1.2 mm, no resync, no reversal)

## Problem
TWO REPLICAS OF netcode-client's CASES ARE NOT THE SERVER'S ISLAND TO THE BIT, AND THE DIFFERENCE IS IN MEMBERS NO CONTACT
FOLLOWS: their step counts and their parts' temperatures. A temperature is not something an outcome or a pose puts
right, so from the first such tick on the replica's hash is never the server's again.

(1) THE STEP OR THE RAILS. tests/unit/client/pile.test.ts, "A PILE THE WELD RULE TAKES (by construction)": the client's
`PredictingReplica` a lead (18 ticks) ahead of the island of tests/unit/docking/wreckScenes.ts' `pileTheWeldRuleTakes`,
flown as a host flies one (`mustIntegrate() ? step() : advanceTo(tick + 1)`, `recordOps`, `compactOutcomes`), every
operation delivered (a way late, the last ones at once), both at the same tick at the end: the members are the same, the
weld, the retired id and the re-broken piece are the server's, no checksum mismatch, nothing asked for - and the hashes
differ, the server following no member through a contact. Walked: `alpha` (the piloted capsule, 60 m off, in no contact)
`stepCount` 774 on the server, 770 in the replica; its parts' `temps` 289.99781462 / 289.99781261 K (and so on down the
craft); the striker the same (959 / 955). Our reading, not traced: while the pile is in a contact the server's island
must integrate and steps EVERY member; the predicting island solves no contact, may advance on rails at those ticks, and
a member on rails is not stepped (its thermal step and its count stand).

(2) AFTER AN ISLAND IS SENT IN FLIGHT. tests/unit/client/docking.test.ts, "two pilots through a hard dock and an undock":
Ann's session is sent the island again at ..898365 (Bob's attach: a call the wire cannot carry, request
universe-directory-6); from ..898401 on 2,355 of her 3,174 settled control ticks differ unexplained, first in the part
temperatures (the replica's stand, the server's fall); Bob the same from his own second island. A probe at the island's
level (out/scratch/netcode-client/b9/thermal-probe.docking.test.ts, run on an export of HEAD with the case laid over, log
out/scratch/netcode-client/b9/dock-2p-thermal-2.log): the host's island at ..898491 encoded and decoded (both modes), then
advanced tick by tick by the host's rule to ..898529 - `mustIntegrate()` false, 37 of the 38 ticks on rails - part 3's
`temps[0]` 289.997679261 K in both decoded copies, 289.997421413 K in the host's own island. THE PROBE DID NOT REPRODUCE
HOW THE HOST ADVANCES ITS ISLAND (in passes, not tick by tick), so it does not establish whether the bytes lack
something a railed member's thermal step reads or whether a rails advance depends on how it is cut. (A first form of
this probe used `advanceTo(t1)` on an island that had to integrate: nothing moved. That evidence was wrong and is not
used.)

## Requested change
Say which it is, and make one of these true, the island's owner's choice:
 - a predicting island holds every member the server's island is not following through a contact to the bit (the
   step-or-rails decision is one both sides can make alike, and `decodeIsland(encode(island))` advanced as the host
   advances it is `island` advanced, for an island in flight as for a fresh one); or
 - the island states what of a member a replica holds within a tolerance and not to the bit outside a contact (as
   `contactTolerance` does inside one), so that whoever compares a replica with its server compares by it.
WHAT MUST NOT CHANGE: the solo flights' 401,202 settled control ticks held to the bit (netcode-client's flights).

## Workaround in place
None that is honest. netcode-client's two cases hold everything else to the bit, and assert that the difference
EXISTS while this request is open, so that they turn red the day it is gone, to be restated: the pile's `agreesAtEnd`,
the two pilots' unexplained ticks after each session's first island in flight.

## The trace (builder 9, 2026-12-07; the lead asked for the first differing tick)
On the two pilots' case over an export of HEAD with the case laid over it (logs out/scratch/netcode-client/b9/
dock-2p-trace{,2,3,4}.log, dock-2p-diff{,2}.log):
- BEFORE THE CLIENT'S CURE, with the flight held back a second after Bob's seat so that nothing of Ann's is in flight:
  THE FIRST DIFFERING TICK IS ..898393. The pair (`a~t-dock-tandem~112588898261`, its only member) has `stepCount` 3 on
  the server and 2 in Ann's replica, part 3's `temps[0]` 289.999226400 / 289.999484265 K; nothing else of the vessels
  or the seats differs. ONE TICK BEFORE (..898392) the server's island took Bob's `reference` input, stamped ..898392
  and queued at ..898383: Bob sits aboard, not at the helm, the island refuses it 'Not at the helm' when it comes due -
  and its `mustIntegrate()` is true at that tick (the island log: 'rails' at every tick but those, 'INTEGRATE' at
  ..898411, ..898429, ..898447, ...: every 18 ticks, one for each of Bob's references). Bob's seat
  (`PilotSeat.sendReference`) gave the reference every 150 ms because his seat's reference never became the navball's.
  Ann's replica is told nothing of an input that changes nothing; it advanced on rails through each of those ticks,
  one step short each time.
- THE CLIENT'S CURE (netcode-client: `NetSession.seatInput` sends no `reference` for a vessel whose helm is not the
  pilot's): Bob's references are gone (none from him while aboard; one after the first undock, at his own helm). THE
  FIRST DIFFERING TICK IS THEN ..898401: Ann's ferry, which the replica has firing its RCS pulse (`levels` 0.085,
  `torque.x` -25.5, `pulseCooldown` 0.25, `firing` true) where the server's pulse had begun 4 ticks earlier
  (`pulseCooldown` 0.2167, `firing` false); by ..898413 the ferry's `stepCount` is 19 on the server and 15 in the
  replica (its SAS integral and g load follow). No input of either pilot is queued at those ticks on either side.
  So the server integrated 4 ticks that the replica advanced on rails, for a reason not on the stream: the
  decision's "anything else `mustIntegrate()` reads". NOT TRACED FURTHER by builder 9.
