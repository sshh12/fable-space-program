Status: IN PART (universe-directory F14, 2026-12-03). SECTION 2 IS BUILT, commit 95a4279f: the host states the island's id for every piece of an undock (`Piece.vesselId`) and `lineage.undock` takes it; a born vessel's id was the island's already (`UniverseHost.bornOf`: the member's own id), and a birth under a TOMBSTONE is now passed on to the directory (it was passed over); `tests/universe/weld-rows.test.ts` holds the second piece's row to its generation (`alpha~vela-2v~2`) and the first's tombstone to its lineage (its red line on HEAD was the case's own sentence: the second piece was welded into a stage that was destroyed a second later, so its lineage ends at a vessel that is gone). AND THE DIRECTORY'S OWN LINE: the row of a welded piece says so (`lineage.isRetired`: `mergedInto` and an empty `splitInto`) and `bornInIsland` refuses a birth under it, whoever says the id (a `log` effect `born`). SECTION 3, THE HOST'S HALF, IS BUILT, commit 8f5849aa: `UniverseHost.add` takes the ids that were retired where the vessel comes from (island to island the source island's `retiredIds()`; across a stay outside every island they are kept beside the vessel, the host's document `host|retired/<vessel>`), writes those the island has not retired yet in the `add` row's input and retires them after the call (`Island.retire`): a replay, a restored host and a migrated island repeat it; no journal row kind is added, and a replica needs nothing new (an `add` costs every session aboard the island anew, whose bytes hold them); `tests/universe/weld-rows.test.ts`, third case. SECTION 1 (`craftId` in the `seat` input of a session attached to a craft that is not the helm's) IS NOT BUILT.
From: contact-docking (builder 7, 2026-12-03)
Owner path: src/universe (host.ts: where a session's `seat` input is given to an island, `undocked`, `welded`; lineage.ts: the ids of the pieces of an undock; wherever members move from one island to another)
Blocking: no for the rows (the directory follows what the island says); yes for a pilot who is attached to the SECOND craft of an assembly: she leaves an undock in the helm's craft, not in hers

## Problem
The island's bytes are version 2 since contact-docking's commit 3a66d9f1 (request contact-docking-2, sections 1 and 3):
every seat states the craft she sits in, and the island retires the vessel id of a piece a weld ended. Three
things of it are the host's, and the island cannot do them:

1. **THE CRAFT OF A SEAT.** `Island.seatOf(accountId).craftId` is the craft of the vessel's helm at the moment she
   was seated, unless the `seat` input names another (`IslandInput` 'seat': `craftId?: string | null`, a craft of
   that vessel; any other is refused 'No such craft'). A pilot whose vessel is absorbed by a dock keeps her craft
   (the island does that). A session that ATTACHES to an assembly that already exists, in a craft that is not
   the helm's, is seated in the helm's craft unless the host says which: at the undock she then leaves with the
   helm's pilot's craft, aboard, not in hers.
2. **A PIECE'S VESSEL ID IS THE ISLAND'S TO SAY.** Until 3a66d9f1 the id of a one-craft piece was a pure function
   of its craft (`singleCraftVesselId`). It still is, UNLESS that id is retired (a weld ended the vessel that bore
   it) or is another member's: then the island issues `<that id>~<n>` (`alpha~vela-2v~2`). The `undocked`,
   `decoupled` and `fairingJettisoned` events' `newVesselIds`, the arrivals, `AdvanceReport.merged` and the members
   state the issued ids. A host that DERIVES the id of a piece beside the island (lineage.ts, `singleVesselId`;
   host.ts, "each with the id the rule of ids gives it") is right as long as nothing was welded, and names a
   vessel that does not exist after that.
3. **THE RETIRED IDS ARE THE ISLAND'S, NOT THE UNIVERSE'S.** `Island.retiredIds()` is in the island's bytes (a
   checkpoint and a migration carry it). A welded piece that leaves for ANOTHER island (`remove` 'left' there,
   `add` here; a merge of two islands) takes none with it: a part of it that roots a piece here is issued the
   id the weld ended there. The directory's tombstone of that id is then reopened, as in section 3 of
   contact-docking-2.

## Evidence
`npx vitest run tests/unit/docking/islandBytes.test.ts --reporter=verbose` (10): "a pilot who boards the base's
craft by a seat input that names it" (the input with `craftId`); "the universe's flight of request
contact-docking-2, section 3, at the island's level" prints the welds of the two spacecraft at 150 m/s under a
vessel budget of six: `alpha~vela-2v -> alpha~m3`, then `alpha~vela-2v~2 -> beta~ascent-stage`.
`tests/universe/weld-rows.test.ts` flies the same meeting through the host.

## Requested change
1. Where the host gives an island the `seat` input of a session that is attached to a craft of an assembly
   (`attach(accountId, vesselId)` of a craft's row whose vessel is an assembly; the wire's `seat` state names the
   craft), the input states `craftId`. Nothing else changes: with no `craftId` the seat is in the helm's craft,
   as every seat is today.
2. The host takes the id of every piece from the island's report (the events' `newVesselIds`, the arrivals, the
   members) and never derives it; a case of weld-rows that holds the second piece's row to `alpha~vela-2v~2` and
   the first's tombstone to its lineage.
3. THE CARRIER FOR A MEMBER THAT CHANGES ISLANDS. The island's half is built (contact-docking's commit 34b19d7b):
   `Island.retire(vesselIds: readonly string[]): void` - the ids join `retiredIds()`; one retired already
   changes nothing; it is STATE (the bytes, the hash, the shape). The host's half: where it puts a member into an
   island that it took out of another (`remove` 'left' there, `add` here; an island merged member by member; a
   piece admitted from the far set), it calls `to.retire(from.retiredIds())` at the `add` and journals the call
   as it journals the `add` (a restore from a checkpoint and the journal makes the same island). For a piece
   that waits in NO island between the two, the directory has the ids already: every vessel a weld ended is a
   tombstone row with `mergedInto`; the ids to hand over are the tombstoned ids of the arriving vessel's launched
   craft (its id before the first '~'). `MigratingIsland` NEEDS NO FIELD: its `bytes` are the island's and hold
   the retired ids. THE OPEN HALF, the lead's to decide: the replicas of the receiving island - no operation
   carries retired ids, so a replica is given the island anew (its bytes hold them) or the wire gets a body for
   it. Until the host calls it, the limit stands as stated (`tests/unit/docking/islandBytes.test.ts`, "THE
   RETIRED IDS ARE THE ISLAND'S", flies both sides).

What must NOT change: a craft that a dock absorbed and that undocks alone bears its own id again (request
universe-directory-28, `tests/universe/docking-rows.test.ts`): a dock retires nothing.
