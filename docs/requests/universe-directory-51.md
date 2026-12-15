Status: open
From: netcode-client (builder 18, 2026-12-15), review 2 of netcode-client finding 1 (iii) ("one answer to where is Bob") and what
the client's sweep of it found on today's head
Owner path: src/universe (the directory's pilot record after a seat the island refused: sessions.ts `attach`, lineage.ts's seat
effects); the island's side of a seat (src/sim/island, `seat` input) is contact-docking's - copied there in request contact-docking-22
Blocking: no for the client (its session now states a refused seat: `NetSession.seatState` 'refused', commit of this round); yes for
two pilots at a dock (the second pilot is "aboard" by the directory and in no island; the first pilot's replica is not her server's)

## Problem
An attach answered OK whose `seat` input the island REFUSES at its stamp ('No vessel': another pilot's undock gave the craft another
vessel id between the take and the stamp) leaves TWO ANSWERS TO "WHERE IS BOB": the directory's pilot record follows the vessel's
lineage and seats him in ANN'S FERRY (`u.pilots.get('bob').vesselId` = "t-dock-tandem", the vessel that kept the pair's helm craft
- not even his own station), while NO ISLAND HOLDS A SEAT OF HIS for the rest of the flight. AND SINCE e8d0ce16 SOMETHING OF THE
SERVER'S SIDE ACTS ON THAT RECORD: Ann's replica, which applies every carried input as the server's island did (Bob's refused seat
included), is NOT HER SERVER'S ISLAND from a few ticks after the stamp to the flight's end, in Bob's station as a MEMBER (its member
record: a seat, the helm, `attended`) and in no path of the vessel. The reviewer read 0 there on e8d0ce16.

## Evidence
The reviewer's probe unchanged (out/scratch/netcode-client-review-2/probes/dockAwk.test.ts case `enter`), flown by netcode-client
builder 18 on the export of 87f85248 (the client BEFORE this round's cure; `out/scratch/netcode-client/b18/logs/H1-87f85248.log`,
summary `H1-sum.txt`): Bob's attach +66.7 ms after Ann's five commands (her undock among them), the harness, each stream: `the
seats on the server: ann t-dock-tandem, bob t-dock-tandem` (the directory), no island seats Bob; ANN: `UNEXPLAINED 428
["i2@112588898568", ...]`, the strict layer `THE FIRST FREE MEMBER THAT DIFFERS: i2@112588898568 "t-dock-tandem-2" ... differs in 0
path(s)`; on the product's shard rig (+100 ms, Bob behind 50 ms) ANN 854. With the client's cure (Bob's session no longer throws; it
states 'refused') the same: the client's case tests/unit/client/seatSweep.test.ts holds Ann's count there at the most measured
before the cure (`OPEN_REFUSED_SEAT_ANN_MOST`), named as this request's.

## Requested change
ONE ANSWER: when the island refuses a `seat` input (it has a receipt: `accepted: false`, 'No vessel'), the directory does not keep
the pilot seated - either (a) THE SEAT FOLLOWS THE CRAFT: the island (contact-docking-22) seats the account in the member that holds
the craft the input names (`craftId`, which the universe gives since d944acd5) and the directory's record is that member; or (b) THE
SEAT IS UNDONE: the directory's record goes to null and the session is told (a second `seatResult` for the request, not ok, as a
dropped command is told twice) - the client's session reads either. And what makes Ann's island the server's at Bob's station once
more: traced on your side (what the server's island holds of Bob's station that a replica given every carried input does not).
WHAT MUST NOT CHANGE: an attach whose seat the island applies (every other offset of the sweep); the wire.

## Expected
The reviewer's `enter` sweep and the client's seatSweep.test.ts (harness and rig, each stream): at every offset either Bob seated in
one place by the directory and the island, or in none by both and told; Ann's replica the server's (`different == 0`).
