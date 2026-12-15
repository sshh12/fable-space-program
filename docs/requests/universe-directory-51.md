Status: resolved for the directory (universe-directory F24: d793d042, way (a) - the seat follows the craft; proofs on c8e418f1's export, which holds it: tests/universe 943 passed 0 red with the case where-is-bob.test.ts and its twins, f24/D2-u-summary.log; the golden flight 38 of 39, d534fd6218d2189d at 596,915 steps, D2-m-summary.log; the island gate with shared hosts 1-1,000 0 failed, D2-sh-summary.log). The dated section of 2026-12-15 says what was left, the cure, and what the client's sweep should find on it; way (b) is not built (no offset of either sweep reaches it after the cure)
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

## 2026-12-15, universe F23 (by the lead's word of today): WHAT REMAINS THE DIRECTORY's ONCE THE ISLAND SEATS BY CRAFT - NOT BUILT
Read from the code with the lead's design request contact-docking-23 (item 1: a `seat` with a `craftId` is applied in the
member that holds that craft at the stamp). THE DIRECTORY's HALF OF "WHERE IS BOB" IS ITS UNDOCK RULE: at an undock the host
hands the directory each pilot's seat as the island holds it (src/universe/host.ts, the `undocked` handler: `island.seatOf` for
every pilot the directory has aboard); a pilot whose `seat` input the island has not applied yet (queued to its stamp, or
refused at it) HAS NO SEAT THERE and is left out, and `lineage.undock` then puts him in the KEEPER piece (the most craft, tie
the lowest craft id) - Ann's ferry in the review's case - while the island, once it seats by craft, will seat him at the stamp
in the piece that holds HIS craft (his station). THE ONE FACT, TWO PARTS OF MINE:
(1) at an undock (and a hard dock: `docked`), a pilot the island holds no seat of yet goes where his `seat` input will put
    him: the piece that holds the craft that input names (`seatCraftOf` of the row it was given against - the directory's own
    choice at `takeSeat`, so it must be kept on the pilot's record until the island has applied it: a field of `PilotRec`,
    written with it), the same rule as the island's at the stamp, so the two agree from the stamp on with no second word;
(2) a seat the island REFUSES at its stamp (a seat that names no craft whose vessel is gone, or a craft no member holds) is
    undone by the directory and told (your way (b): `seatResult` not ok, a second time): today the host tells the refusal to
    the session's listener (`inputApplied`, fate 'refused') and never to the directory, which is the second answer.
THE CASE (mine, when contact-docking-23 item 1 is in): the review's two-pilot dock on a shared host, Bob's attach at every
tick offset round Ann's undock AND round a hard dock (one to two frames each side): at every control tick the directory's
`pilots.get('bob').vesselId` is the member whose seat the island holds for him, or both are none and Bob was told; Ann's
replica the island at every control tick. Until item 1 is in, (1) alone would move the directory's word to the station while
the island still refuses the seat there - so (1) and (2) go together, after contact's item 1. PLACED IN MY LIST after item 3
(done: seed 1696) and before request -45 (item 4): it is not small and waits on the island's half.

## 2026-12-15, universe F24: WHAT WAS LEFT ON TODAY's HEAD AT THE DIRECTORY's LEVEL, AND THE CURE (commit d793d042)
FLOWN (out/scratch/universe-directory/f24/p-where.test.ts on 0f7237d8's export, contact's 0b2e11a2 in it: a directory, a SHARED
host, the review's pair - Ann's ferry on Bob's Atoll core - Ann seated; her undock stamped 24 ticks ahead of her clock; for the
dock she flies back and hard-docks; Bob's attach at every tick from -20 to +20 of the undock's stamp and of the dock's tick,
naming the member that held his craft; the one fact checked at every pass end). With 0b2e11a2 the island seats Bob wherever his
seat names a craft, and Ann's replica was the server's at every compared control tick (0 of 97 differ at every offset of the
undock: what cost her 428/854 ticks on your harness and rig is gone with the island's refusal). WHAT WAS LEFT WAS THE
DIRECTORY's, at the offsets where the attach is taken before the directory follows the event and stamped after it (a pass of
12 ticks: undock +1 to +6, dock +0 to +8; a pass a tick: undock +1, dock +0), each for the rest of the flight:
- round the undock: the directory put Bob in ANN's ferry (the keeper rule: the island held no seat of his at the undock - his
  seat waited in its queue) while the island seated him in his station;
- round a hard dock: his attach to his station alone gave a seat NAMING NO CRAFT; at its stamp the dock had given the station
  another id, the island refused it ('No vessel') and the directory, following the dock, had him in the assembly - told nothing.
THE CURE (way (a), THE SEAT FOLLOWS THE CRAFT; d793d042): (1) a seat in a vessel of ONE craft names that craft
(`sessions.seatCraftOf`; the seat input then carries `craftId` where it carried none - no layout moved: the field is the input's
since d944acd5); (2) the craft a seat names is kept with the pilot's record and an undock puts a pilot the island holds no seat
of yet in the piece that holds it (`PilotRec.seatCraft`, `lineage.undock`). At every offset of both sweeps both now seat Bob in
one vessel. CASE tests/universe/where-is-bob.test.ts. NOT BUILT, reached by no offset of either sweep after the cure: way (b) - a
seat the island refuses at its stamp undone by the directory and told a second time (left for a seat naming no craft - a vessel
of several craft of his alone absorbed into another's assembly in the gap - and a craft destroyed in the gap).
FOR THE CLIENT (builder 19): your seatSweep.test.ts (harness and rig, each stream) on d793d042 or later should find Bob seated
where the island seats him at every offset, and no offset 'refused'; `OPEN_REFUSED_SEAT_ANN_MOST` then holds nothing - yours to
restate when you fly it.

## 2026-12-15, universe F25 (the lead's item 4): WHICH PATHS CAN STILL REFUSE A SEAT THE DIRECTORY TOOK - READ FROM THE CODE, NOT FLOWN, NOT BUILT
After d793d042 a seat names a craft wherever the pilot's vessel has one craft, or a command craft of another's (`seatCraftOf`),
and the island applies it in the member that holds that craft at the stamp (contact's 0b2e11a2). What can still be refused at
the stamp, by reading:
1. A SEAT THAT NAMES NO CRAFT: a vessel of several craft all of the pilot's (her own assembly). Refused when the assembly's id
   is gone at the stamp: a dock in the gap with ANOTHER assembly that is the dock's base (dock.ts: a base assembly keeps its id
   and the other's is retired; an assembly docked by a single craft keeps its own), or a break of her assembly in the gap.
   The directory follows the dock and seats her in the merged vessel; the island holds no seat of hers - TWO ANSWERS. Way (a)
   reaches it only if such a seat named a craft (her helm craft: the directory does not know which craft holds the helm).
2. A SEAT QUEUED IN AN ISLAND WHOSE VESSEL LEAVES IT IN THE GAP (a merge or a hand-over by value): the queued `seat` input is
   the island's queue, and it is not carried with the vessel (a hand-over carries the seats the island holds, `seatsOf`, and
   an input for a vessel still on its way in, `movingIn`; not an input already queued in the island it leaves). The
   directory has her aboard the row wherever it went - TWO ANSWERS. Not flown: whether the directory re-gives the seat there.
3. A CRAFT DESTROYED IN THE GAP: refused by the island, and the directory's removal of the row unseats her and tells her
   (`expiry.removeVessel`: `seat` null; the range's notice) - ONE ANSWER, none, told. No fault.
So way (b) still has two paths (1, 2), each a gap of a round trip at most (the stamp lead). THE CURE THAT REACHES BOTH (not
built): the host tells the directory when its island refuses a `seat` input at its stamp (the island counts it,
`InputCounters.refusedAtStamp`; a receipt naming the input would be the island's to give), and the directory undoes the seat
and says it (`seatResult` not ok, a second time). Next after the round's proofs.

## 2026-12-15, universe F26 (request -55, F4): PATH 2 FLOWN AND CURED; PATH 1 NOT
PATH 2 was flown by review 3 (its probe B2: Bob attaches between two passes, his seat queued in the island naming his station;
Ann's 2x forks the pair to another island by value before the pass; the island the pair entered seated Bob in ANN's ferry and took
his `armPort` on her port). A case of the suite since 58e5730c, tests/universe/review3-seat.test.ts "WHERE IS BOB", red on
2c2cef30 ("passes at which the island and the directory gave two answers: expected [ ...(2) ]"), green on the cure, twin
`seat.queuedTravels` red: a seat the directory gave that the island holds in its queue travels with the vessel (`host.seatsOf`
carries it, in the craft the directory chose, `PilotRec.seatCraft`), and a seat the directory gives while the vessel is between
islands names its craft. One answer at every pass after the move; his armPort on Ann's ferry is refused ("Not a port of your
craft"). PATH 1 (her own assembly, a seat that names no craft, its id retired by a dock with another assembly as base in the gap)
NOT FLOWN, NOT BUILT: it needs way (b) (the host's word of a seat refused at its stamp, the directory's undo). Still open.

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
