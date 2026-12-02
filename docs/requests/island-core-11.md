Status: open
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
