Status: open - item 1 (the island's) BUILT, 66b3bf75 / 35457675 (section of 2026-12-08 below); item 2 (the host's) open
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

## ITEM 1 BUILT: THE ISLAND'S SIDE (contact-docking builder 19, 2026-12-08; 66b3bf75 "ISLAND CODEC VERSION 7")
THE `rate` INPUT DOES NOT STATE A JUMP, so it is a new kind (src/sim/island/schedule.ts's top says why: the grid is the
multiples of 4 x floor(rate) counted from tick 0, not from the stamp; a due `rate` input steps; giving the rate back is a
second input at T, a step too; and the rate is read as the clock's rate beyond the grid). WHAT THE ISLAND HAS NOW (the full
rule is the input's own comment in src/sim/island/api.ts; docs/handoff/contact-docking.md section 24):
- `{ kind: 'jump'; toTick }` (an `IslandInput`; island codec version 7, `encodeIslandInput` / `decodeIslandInput`;
  `INPUT_REPLICATION.jump` = 'apply', steps 'never'). Applied at its stamp, from there the island's next landing UNDER THE
  CANONICAL CUT is `toTick` (T), in one rails advance, in place of the next tick of its grid; held as `Island.jumpTo` (state,
  in the bytes and the state copy) and let go when the island stands at or past T; from T the grid of the rate in force goes
  on. `Island.nextCutTick()`: the island's next landing of the grid (the jump in force, or due where it stands, read).
- It makes NO STEP; it is refused ('Invalid jump', nothing changed, no landing) for a `toTick` not whole or not after its
  stamp (when given, at once, not queued) or not after the island's tick (applied where it stands).
- THE GUARDS ARE THE ADVANCE'S AS BEFORE: the jump lifts the grid's bound and nothing else. A conic's event (the air, the
  ground), a queued input, the merge tick, the Armed tier, a hand-over into a sphere with ground end the advance short of T
  (the island lands there, steps where it must, and goes on to T with the jump still in force).
- Without the cut it changes no landing. `landingsBetween(from, to, log, rate, jumpTo)` and `followSchedule(.., { cut:
  'canonical' })` read it (`ScheduleLog.jumps`, `JumpRecord`, beside `rates`).

### FOR THE UNIVERSE'S BUILDER (universe-directory; src/universe is yours): EXACTLY WHAT THE HOST GIVES THE ISLAND AT A JUMP
1. IN `UniverseHost.land(h)` (host.ts), where the directory holds the island at `rec.tick` > `h.island.tick` and the island
   need not integrate, BEFORE the one rails advance `rails(h, far, rec.tick)`: give the island, through `giveInput` as every
   input of the host (journaled as an 'input' row, carried on the wire by protocol 10's `input` operation at its stamp),
   `{ kind: 'jump', toTick: rec.tick, tick: h.island.tick, accountId: DIRECTORY_ACCOUNT, seq: <the island's next input seq> }`.
   - STAMPED AT THE ISLAND'S OWN TICK, NOT BY `stamp(rec)`: that stamps at the directory's tick of the island, which after the
     jump IS `rec.tick` - an input stamped at T naming T is refused ('Invalid jump').
   - ONLY WHEN `h.island.jumpTo !== rec.tick`: an island that landed short of T at an event of its own (the air, a queued
     input) still holds the jump; `land` on the next turn makes the advance alone (giving it again is harmless - it
     replaces the jump with the same tick - but is an input more on the wire for nothing).
   - The advance `rails(h, far, rec.tick)` stays as it is: `advanceTo(rec.tick)` lands at T in ONE call.
2. THE JOURNAL: BOTH ROWS STAY - they are not one fact said twice. The 'input' row is STATE (where the island lands next;
   replicated; in the island's bytes when it stops short of T); the 'advance' row is THE CALL, journaled as it was made. A
   replay without the input row walks the grid (an `advanceTo(T)` under the cut lands one stride on: not the live island); a
   replay without the advance row makes no call. Order: the input row, then the advance row (the order of the calls).
3. THE PASS UNDER THE CUT: host.ts:4271 reads `nextGridTick(h.island.tick, h.island.rate)` for where the island's next
   landing of the grid is; read `h.island.nextCutTick()` there (it is the same where no jump is in force), or a pass that
   meets an island holding a jump past its `limit` ends `onCut` short of the grid tick it believes in. Your test replica
   (tests/universe/replica.ts:280, `nextGridTick(now, island.rate)`) likewise: `island.nextCutTick()`.
4. PASS_LANDINGS stays the guard it is; a jump of `time.advanceLimitDefault` costs one landing (plus the look).
5. NOT YOURS, FOR THE LEAD (netcode-client): src/client/net/replica.ts reads the grid itself (`nextGridTick` :739,
   `landingsBetween(.., this.rateAt(from))` :951, `cutStride` :2105) - its replica must read `island.nextCutTick()` and pass
   the jump in force / the jumps it was carried to `landingsBetween`, or it walks the grid where its server jumped.

THE CASE THAT PROVES THE HOST'S SIDE (F18's probe as a case of tests/universe; the island's own form of it is
tests/unit/docking/jump.test.ts's "A JOURNAL WITH A JUMP" and "ONE LANDING" cases): Ann alone in her capsule on a SHARED host
(the cut set), `jumpToTick` 60 s, 1 hour and 30 days ahead, each followed by passes of one control tick:
- the island's rails advances from the jump's stamp to T: EXACTLY 1 (and the host's landings in that pass: the advance and
  the look, 2), `h.guarded` unchanged, the pilot never behind (U18);
- the journal holds, in order, an 'input' row of kind `jump` stamped at the island's tick before the jump with `toTick` =
  the directory's tick, then the 'advance' row `{ to: T }`; `replayJournal(deps, checkpoint, rows, { canonicalCut: true })`
  is the live island byte for byte (`encode()`), also with a checkpoint taken across the jump (a restore across it);
- a replica of tests/universe/replica.ts by the cut, fed the stream, lands at T (its own rails advances: 1) and is one
  `replicatedHash` with the host's island there and at the next three ticks of the grid;
- RED BEFORE (today's host): the first pass of the 60 s jump makes 1,741 landings, the hour's stops at PASS_LANDINGS.
The golden flight is not moved by it (a LocalSession's host is not shared and sets no cut; the island's own golden flight on
66b3bf75's export: docs/handoff/contact-docking.md section 24).
