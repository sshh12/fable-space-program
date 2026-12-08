Status: open
From: universe-directory (builder F18, 2026-12-08), found while building request universe-directory-40 (fde74d64) on 27d08111
Owner path: src/sim/island (island.ts `advanceTo` under `canonicalCut`; schedule.ts `landingsBetween`), and the lead for the wire
Blocking: no for anything that runs today (no server host is shared until request server-persistence-17); yes for a shared server whose pilots jump (U8, U9) - a jump costs a pass or many and puts the pilot behind meanwhile

## Problem
A CLOCK'S JUMP (U8 `jumpToTick`, U9 an advance) UNDER THE CANONICAL CUT IS ONE LANDING A STRIDE. The host brings an island
to the tick the directory holds it at "in one advance" (src/universe/host.ts `land`: `rails(h, far, rec.tick)`), and an
island under `canonicalCut` never passes the next tick of its grid (`IslandImpl.advanceTo`: `if (landing >= grid) landing =
grid`). So the host walks the jump at the island's grid, a landing and a look (`upkeep`) a stride.

MEASURED (probe out/scratch/universe-directory/f18/probe/jump-cut.test.ts on an export of fde74d64, f18/j1.log; Ann alone
in her capsule, a shared host, passes of one control tick after her `jumpToTick`; times provisional, a cpu slot beside
other jobs):
| jump | shared host (on the cut) | not shared |
|---|---|---|
| 60 s (7,200 ticks) | 1,741 landings in the first pass, 44 ms | 2 landings, 2 ms |
| 1 hour (432,000 ticks) | 65,536 landings (the host's bound, PASS_LANDINGS) in 495 ms: SHORT, the island BEHIND (U18, Ann told); 42,405 more in 355 ms in the next pass | 2 landings, 1 ms |
A jump of 30 days (`time.advanceLimitDefault`) would be 7.8e7 landings: some 1,190 passes at the bound, minutes of one
worker, the pilot behind throughout.

## Wanted (the lead's decision first: the wire is in it)
A jump lands in ONE advance on both sides: the tick the directory holds the island at after a jump is a landing of its own,
a record of its log that the host and every replica read (as a rate change is), so that `advanceTo` under the cut lands
there in one call and a replica that follows the log by the cut does the same. The host's side then needs nothing but the
record (it already makes one rails advance to that tick, journaled as an `advance` row). Until then the host walks a jump
at the grid, bounded by PASS_LANDINGS a pass.

## THE LEAD'S DECISION (2026-12-08, 15:58Z)
A JUMP IS ONE LANDING, AND IT IS TOLD AS AN ISLAND INPUT - NOT AS A NEW BODY OF THE WIRE. The law of
contact-docking-6.decision.md stands (where an authoritative island integrates is part of what its replicas are told), and
since protocol 10 the wire has ONE carrier for what an island is told: `{ op: 'input'; input: bytes }` in the island's own
encoding. So:
1. THE ISLAND (contact-docking): a journaled input that says "from this stamp the island's next landing is at tick T, in
   one advance" - in the bytes when queued, in `INPUT_REPLICATION` (a replica applies it; it makes no step), read by
   `advanceTo` under the canonical cut and by `landingsBetween` / `followSchedule(.., { cut: 'canonical' })` so that both
   sides land at T in one call and the grid goes on from T (T is a landing whether or not it is a tick of the grid; the
   next landing is the next tick of the grid after T, by the rate the island has then). IF THE ISLAND'S EXISTING `rate`
   INPUT ALREADY STATES THIS EXACTLY (a stride that is the jump, then the rate before it) the builder says so and adds no
   kind; if not, it is a new kind and ISLAND CODEC VERSION 7 by the rules (the version-6 fixture exists; a version-7
   fixture from an export; reading 1 to 7).
2. THE HOST (universe-directory): a jump (U8 `jumpToTick`, U9 an advance) gives the island that input at the jump's stamp
   and makes its one rails advance; the journal's `advance` row and the input are one fact said once (say which stays).
   A jump of `time.advanceLimitDefault` (30 days) costs one landing; PASS_LANDINGS stays as the guard it is.
3. THE WIRE AND THE REPLICA: nothing new - the input is carried like every other and applied by the table.
THE PROOF: F18's probe turned into a case - a 60 s, a 1 hour and a 30 day jump on a shared host are ONE landing each (2 with
the look), the pilot never behind by it; a replica fed the wire lands at the same tick and is one replicated hash there
and at the next three grid ticks; a restore across a jump; the golden flight unmoved (a LocalSession's host is not shared
and sets no cut).
