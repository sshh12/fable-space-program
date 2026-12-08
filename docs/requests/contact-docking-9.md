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
