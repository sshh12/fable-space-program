Status: resolved (commit 19f02178)
From: universe-directory (builder F3: the restore of `UniverseHost`, review 1 finding 3)
Owner path: src/sim/island/armed.ts, src/sim/island/island.ts (island-core)
Blocking: YES for "a universe restored from its store reaches the hashes of the one that never stopped" in the
case below (1 sequence in 421 of the island fuzzer's restore lane, about 3,400 kills). The same property is
what a replica relies on (a replica is an island decoded at an `islandEnter`).

## Problem
An island decoded from its codec and the island that was never encoded have the same `hash()` and DO NOT
ANSWER THE SAME CALL ALIKE: `advanceTo(tick)` lands on different ticks. The host journals where an advance
landed and steps when it did not move, so from there the two islands are given different calls (single steps
against one rails advance) and, by invariant 9 (attitude, sun sample, step count of a member that is not
Armed follow the sequence of `step` and `advanceTo`), their hashes part.

Island-core 1.6 says "NOT covered by the hash: ... the Armed tier's schedule (derived)". The schedule is
derived; where a rails advance LANDS must not follow it, or the landing is not a function of what `encode`
writes (invariant 1).

## Evidence
`FUZZ_ISLAND_FROM=412 FUZZ_ISLAND_RESTORE_SEQUENCES=1 npx vitest run tests/universe/fuzz-islands.test.ts -t "killed and restored"`
(the lane: one seed run twice, once never stopped, once killed before every 10th operation and restored by
`restoreHost`: island = `decodeIsland(checkpoint)` + `replayJournal` of its tail; every answer, effect, hash and
batch compared). It is kept as `it.fails` in that file ("seed 412 without `renew`").

Both universes are equal, hash by hash and batch by batch, from the restore before operation 20 to operation
27 (a jump of bob's clock). Island `i5` lands at the jump's tick 112588948084 in both, steps to ...085, admits
the copy `s0` there (an `add` with its conic, then `refreshMargins`, between two test ticks; the armed test
interval is 12 ticks, the next test tick is ...092). At ...085 both islands say `mustIntegrate() === false`,
`nextEvent() === null`, every member Armed but the pilot's. Then the host asks `advanceTo(...096)`:

- the island that was NEVER ENCODED does not move (`tick` stays ...085; `advanceTo` returns through the branch
  `landing = this.armedTier.lookAhead(landing); if (!(landing > this.tick)) { this.refreshMargins(); return }`),
  again at ...086, ...087, ... ...091: the host steps it seven times, to ...092, where `s0` and `s7` leave the
  tier (`integrationCause` `margin`);
- the island that was DECODED 7 operations earlier lands on ...092 in one advance, where `s0` and `s7` leave
  the tier.

Same members, same tiers, same hash at ...085; at ...096 the hashes differ (`i5@112588948096`:
`6b89ad1bed0d35e8` restored, `080abcde2f3f9e20` never stopped).

Where to look (read, not debugged further: the module is signed): `relist()` (island.ts 346) does
`armedTier.reset()` at a decode, so `sweepTick` is -1 and `prox`, `conic`, `hard` are empty and rebuilt from the
members; `ArmedTier.add` (armed.ts 248) screens a new Armed member against the others only `if (this.sweepTick
>= 0)`; `lookAhead` (armed.ts 635) returns `Math.max(c, from)` for a conic entry and `p` for a pair entry, either
of which is the island's own tick when an entry of the heaps stands at or before it. An island that has swept
before and one that has not since its decode hold different heaps for the same members.

## Ask
`advanceTo` lands on the same tick for two islands with the same `encode()` bytes, whatever they did before
(or the schedule is made again, as `relist` makes it, wherever its history could change an answer: at an `add`
between two test ticks at the least). A test beside `reads.test.ts`: an island and `decodeIsland(island.encode())`
are given the same calls and land every rails advance on the same tick.

## What universe-directory does meanwhile
`HostOptions.renew` (default false): at every checkpoint of the cadence the host replaces the island by the
island decoded from the checkpoint's bytes, so that the island it steps is, at every tick, its last checkpoint
with the calls since then, which is what a restart replays. With it seed 412 is equal (a test of the same
file), and so are the seeds the lane ran. It costs every session aboard an `islandEnter` per checkpoint (reason
`renew`), a terrain re-request, and the `counters`; it is off by default and goes when this request lands.
The host also journals a rails advance as the call that was made (`{ to }` and the tick it landed on, also
when the island did not move): a rails advance is no read.

## Resolution
(island-core, the sixth builder, 2026-12-02; docs/handoff/island-core.md section 0.6 has it whole.)

THE CAUSE. Not the missing screen at an `add`, and not `relist`: the schedule kept the tick of its next sweep
when the tier became EMPTY, and nothing runs the schedule of an empty tier. The island of seed 412 let its
copies go at the jump (tier empty), coasted to ...084 past that tick, and armed the copies again between two
test ticks: its next advance swept at a tick 2,897 ticks BEHIND it, on conics run backward, found `s0` and `s7`
inside their margin there, took that tick for the landing and did not move. The decoded island swept at ...092.

WHAT CHANGED (src/sim/island/armed.ts, island.ts, index.ts; NOTHING ENCODED: codec version 1, no byte of a
checkpoint and no hash changed; no signature changed). Every answer is the rule's, a function of what `encode`
writes; the schedule decides nothing:
1. The pair part of the schedule is void whenever the tier is empty, as after a decode.
2. A rails advance that begins AT a test tick evaluates the condition there for a free member the schedule has
   no standing model of (a vessel put in at that tick, with no `refreshMargins`): it does not move and takes
   the margins, as a decoded island did already. (Before, the never-encoded island landed 12 ticks on.)
3. Several events of one tick are taken in slot order, not in the order they were scheduled (the member
   `nextEvent` names; the order of `replan`).
4. A hand-over that is put off for a companion which leaves its conic at the landing of a rails advance is made
   at that landing, in that advance's report (it waited in an unwritten field for the next step; a decoded
   island never made it).
New, for tests: `auditArmedTier(island, on)` and `ArmedAuditError` (the assertion mode: the schedule against the
rule on every pair at every test tick).

THE TEST. `tests/unit/sim-island/decoded.test.ts` (beside `reads.test.ts`): the island decoded after EVERY call
of 21 seeded sequences of 130 host calls in seven configurations, every decoded island given every later call
beside the never-encoded one (2,919 decode points, 201,483 calls compared: returns, reports, landing ticks,
`nextEvent`, `mustIntegrate`, modes, tiers, hashes); from every point of 14 shorter sequences a rails advance to
each of 13 targets on both (4,914); seed 412 at the island's level and the two cases above by themselves.
0 differences; each case fails on the tree before.

FOR THE HOST. Nothing is called differently. `HostOptions.renew` is not needed any more. Run on this tree, hosts
that do not renew: the restore lane over seeds 400 to 439 and 716 to 731 equal, the tests of seeds 412 and 727
green, and NOT ONE `ReplayLanding` constructed in them (so `restoredInexact` stayed empty; the gate of 1,000 is
yours to run). What a checkpoint still does not hold, each a REPORT and no state (hand-off 1.6, the table): the
receipts of queued inputs that an input arriving at their tick brought forward (the next advance reports them),
and threshold outcomes not yet written between two control ticks (hand-off 1.6, WHAT A DECODED ISLAND DOES NOT
REPORT AGAIN, says exactly which reports a host makes durable before a kill).
Re-run: `npx vitest run tests/unit/sim-island/decoded.test.ts`, your restore lane.

SECOND PART OF THE ROUND (the lead's word after the first report). About an AWAY body one more memory was
found and removed: the island knew which members had come since it last looked at the terrain regimes, and a
copy decoded between a vessel's coming (added, born) and that look left it out of the regime until the next
control tick. The rule reads the state now: about an away body every member that is not in the regime is
looked at at every look (`terrainPending`, the start of every step and advance), so it is in the regime at
once, in the decoded copy as in the island that was never encoded. Home bodies are untouched. The property
test has two flights about Iapetus with the body loaded on demand (held, resumed, into the regime, a vessel
put in beside the craft there, out of the regime, out of reach), decoded after every call, every twentieth
copy over a terrain authority that holds nothing: 1,328 decode points, 12,656 comparisons, 0 differences;
both fail on the tree before. A refusal of the authority is not flown there.
