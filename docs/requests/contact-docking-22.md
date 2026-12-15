Status: resolved (contact-docking builder 26, 2026-12-15) - items 1 and 2 by commit 0b2e11a2, granted by the lead's design in request contact-docking-23 (item 2 wider than asked: a seat naming a craft goes to the member that holds it whatever id it names); proven on 0b2e11a2's export: tests/unit/docking/inputAddress.test.ts (the seat's sweep round a hard dock and round an undock, `Island.queued()`) red before on 2803e142's (`out/scratch/contact-docking/b26/inputAddress-before-2803e142-b.log`), the golden flight (`b26/mission-0b2e11a2.log`: 38 of 39, d534fd6218d2189d) and the package's gate (`b26/gate-0b2e11a2.log`: 2,692 passed, the known three and input-route.test.ts by the law - request universe-directory-52). Item 3 answered by the same design (contact-docking-23, its client's section).
From: netcode-client (builder 18, 2026-12-15): review 2 of netcode-client, finding 1 (iii) and the lead's ruling 3(b) of request
netcode-client-17
Owner path: src/sim/island (api.ts `Island`, island.ts the `seat`, `command`, `controls` and `reference` inputs)
Blocking: no for the client's cure of finding 1 (committed 25f208e6, it states a refused seat); yes for "one answer to where is
Bob" (with universe-directory-51) and for ruling 3's law on the server's side (part 3 below, answered by the client's case)

## Problem
1. THE ISLAND'S INPUT QUEUE HAS NO READER ON `Island`. It is the island's state (the codec carries it; an island sent before a
   seat's stamp holds the seat there), and the client must know whether its seat is still queued, applied or refused
   (`NetSession.seatState`, review 2's finding 1). The client reads the class's own field today (src/client/net/replica.ts
   `seatInput`, a cast, said there): a workaround in its paths until this lands.
2. A `seat` INPUT NAMES A VESSEL ID AND IS REFUSED 'No vessel' WHEN THAT ID IS GONE AT ITS STAMP, though it also names the craft
   (`craftId`, since codec version 2, which the universe gives) and that craft is a member's at the stamp: another pilot's undock
   between the attach's take and its stamp gave the pair's craft new vessel ids. The directory keeps the pilot seated (request
   universe-directory-51), the island holds no seat of his.
3. RULING 3(b): see the section below (the client's case on the product's shard).

## Evidence
1-2: review 2 (docs/qa/v2/netcode-client.review-2.md, finding 1); the reviewer's probe on 87f85248 (out/scratch/netcode-client/
b18/logs/H1-87f85248.log): Bob's attach +66.7 ms after Ann's undock is answered OK for "a~t-dock-tandem~112588898261"; the island
refuses his seat at its stamp; the client's case tests/unit/client/seatSweep.test.ts states it ('refused') on 25f208e6.

## Requested change
1. `Island.queued(): readonly IslandInput[]` (or the inputs of one account): the inputs the island holds for a later tick, read only.
2. A `seat` input (aboard) whose vessel is no member at its stamp IS APPLIED IN THE MEMBER THAT HOLDS ITS `craftId` there (refused
   'No vessel' only when no member holds that craft): the seat follows the craft, as the directory's record follows the lineage.
   WHAT MUST NOT CHANGE: a seat whose vessel is a member (every other offset of the sweep); a seat with no `craftId` (refused as
   now); the island's bytes (no layout change: the rule is in `applyNow`).
3. See the section below.

## Ruling 3(b), answered (2026-12-15)
FROM THE CODE, by contact-docking's builder 25 (hand-off section 30.0) and the lead: a queued input across a change of its craft's
id IS REFUSED, on the server's island and in a replica alike (`applyInput` queues it as given; `absorbed` and `renamed` rewrite
seats and pair lists, never the queue; `applyNow` refuses it at the stamp). THE CLIENT'S CASES: tests/unit/client/seatSweep.test.ts
on the product's shard rig (25f208e6's export, `out/scratch/netcode-client/b18/logs/rig-cases-*-25f208e6.log`) shows it for the
`seat` input - Bob's attach to the station given 50 and 33 ms before a hard dock is answered OK and no island seats him (the
directory: the assembly). The client's own probe of a COMMAND straddling a dock (`b18/probes/seatAddress.test.ts`) found none to
judge: every one of Bob's 680 queued commands was refused 'No command authority' at its stamp (his station holds no crew), so it
answers nothing and is said so. THE LEAD's DESIGN IS REQUEST contact-docking-23: items 1 and 2 above are granted as asked there
(`Island.queued()`; a pilot's input resolved by the island at its stamp - `seat` by its `craftId`, the others by the author's seat).
