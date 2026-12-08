Status: resolved (universe-directory F16, 2026-12-08: ITEM 1 BUILT, commit "universe-directory: (F16) WHAT A PILOT TARGETS IS NEVER WELDED ...", on contact-docking's 42c12e25, where `protect` became an island input whose result is island state: at the control tick's upkeep `UniverseHost.protectMembers` gives the island one journaled `protect` input for every member that is a piece of debris and some pilot targets or sits in, or that the host's hook names (`UniverseHost.protect`: a session's selection; what a far set is told), and takes it back the same way when that ends; a replay, a restored host and a migrated island have it from the journal and the bytes; switch `host.protect`; tests/universe/commit-weld.test.ts, second case: the cover Ann targets is never welded and takes no weld). BEFORE: IN PART (universe-directory F13, 2026-12-03). ITEM 2, THE ROWS: BUILT (`UniverseHost.welded`, `holder.welded`, `lineage.weld`, switch `host.welds`; tests/universe/weld-rows.test.ts): on `AdvanceReport.merged`, after the vessels born in that advance have their rows, the row of the welded piece is a tombstone that names `intoVesselId` at the island's tick (targets, plans and census handles follow the lineage, also along a chain of welds), its craft are gone with it, the staying row keeps its id and is reported anew; a piece born and welded within one advance never had a row. Before, the row of every welded piece stood among the island's vessels for good (6 such rows in the test's wreck). ITEM 1, `Island.protect` FOR WHAT THE ISLAND CANNOT READ (a session's target or selection, a row owned in a slot): NOT BUILT - the calls change which pieces a tick welds, so they must be made again in a replay and by a restored host, which means a row of the island's journal for them (a kind the contract does not have: the lead's). ITEM 3 (the journal): nothing new, as the request says, until item 1 is built. ITEM 4: the `vesselRemoved { reason: 'limit' }` events travel as every event. FOUND: the island issues the vessel id of a welded piece again for a later piece (docs/requests/contact-docking-2.md, section 3).
From: contact-docking (builder 4, 2026-12-03)
Owner path: src/universe (the host of the islands: the directory's rows, the journal), src/session (what a pilot is told)
Blocking: no (nothing is welded while an island is at or under `rules.docking.islandVesselBudget`, 64; above it the island welds debris whether or not the host reads what it reports)

## Problem
FRAGMENT MERGING UNDER THE VESSEL BUDGET (the lead's note of 2026-12-01, scope E) has its simulation half in the
island since commit 0b05a6a7: an AUTHORITATIVE island that has more
members than the budget at a control tick welds pieces of debris into each other (`weldDebris`: mass, linear and
angular momentum of the pair conserved) until it is at the budget or nothing more may be welded. The host's
half is not built: the rows, the journal, the exemptions the island cannot read off a vessel.

## What the island does and reports (docs/handoff/contact-docking.md 11.2 has the rule in full)
- It welds ONLY what it can read as debris: a member that is free (not held), in the Full tier, debris by its
  vessel (`isDebris`: no command authority, nobody aboard, no chute open, no docked link), a PIECE (its craft
  has a lineage parent: a craft that was launched as one is never welded, wrecked or not), with no pilot, no
  seat, no attendance, no reservation. Thresholds: the absorbed piece is at most 5,000 kg and within 5 m of
  the other (between the spheres about what can touch); request lead-16 has them as rule fields.
- `AdvanceReport.merged?: MergedFragment[]` (the lineage): `{ vesselId, intoVesselId, craftId, parent, mass,
  parts, renamed }` per weld, in order: the vessel and the craft that ENDED, the craft that one had separated
  from, the vessel that holds its parts now, and the instance ids that were changed because the other's craft
  already had them (`+2`, `+3`, ...). The absorbed parts are parts of the staying vessel's ONE craft.
- Per weld also: a `Departure` of the absorbed member with `reason: 'removed'` and `vessel` = the piece as it
  was; a `vesselRemoved` event with `reason: 'limit'`; and the two operations a replica applies at their
  stamp: `remove { reason: 'removed' }` on the absorbed, `replace` on the staying one (the welded vessel in the
  vessel codec's bytes: about 1.4 kB a weld for small pieces).

## Requested change
1. THE EXEMPTIONS THE ISLAND CANNOT READ: `island.protect(vesselId, true)` for every member a session targets or
   has selected and for every row owned in a slot (as `FarSet.protect` is told today); `protect(id, false)`
   when that ends. It is a host's setting like `recordOps`: NOT STATE. Set it again on an island that is
   decoded, and make the same calls in a replay (the welds of a tick depend on it).
2. THE ROWS: on `AdvanceReport.merged`, the row of `vesselId` becomes a tombstone that names `intoVesselId` (its
   worldline ends at the report's tick; targets, plans and census handles follow the lineage to the staying
   vessel); the craft `craftId` ends and its id is not issued again. The staying vessel's row keeps its id.
3. THE JOURNAL: nothing new. The welds are the island's own rule at a control tick: a replay from the same
   bytes and the same calls (with the same `protect` calls) makes them again.
4. WHAT EVERY PILOT IN THE ISLAND IS TOLD: the `vesselRemoved { reason: 'limit' }` events travel as every event;
   the keep-out notice of an island above its budget is the scheduler's (U18) and unchanged. If the session
   wants a sentence ("debris merged"), `merged` has what it needs.

## Evidence
`tests/unit/docking/fragmentMerge.test.ts`: 16 members over a budget of 6 (10 welds at the first control tick;
the piloted craft, a launched craft, a protected piece, a 12 t piece and a piece out of reach untouched; mass
and momentum of the debris as in the island that welds nothing; a replica holds the server's hash at the
control tick of the welds); 200 pieces and a piloted craft over the default budget (137 welds, 198 kB of
replaced vessels for a replica).

## Workaround in place
None needed: an island at or under its budget welds nothing, and no committed host has an island above it in
its suites (tests/universe is flown on the commit: the hand-off says what it showed).
