Status: open (a question with its evidence: THE CAUSE IS NOT TRACED)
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
