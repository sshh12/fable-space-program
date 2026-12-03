Status: BUILT (contact-docking builder 4, 2026-12-03, commit 241731b6; docs/handoff/contact-docking.md 11.1 has the API, the rule for structural operations, the proof and the cost): `Island.saveState(into?)` / `Island.restoreState(state)`; a nine-part vessel 1.44 us to save and 2.10 us to restore in place (the codec 61.8 and 58.7), ten 13.1 and 11.6 (492.6 and 321.2), a 38-part vessel 3.92 and 3.40. A state is of one SHAPE of the island and is refused on another (`IslandStateError` 'structure', nothing changed): the ring keeps the island's bytes of each shape a state names and restores onto a decode of them (tests/unit/sim-island/stateRing.ts is the ring as code). A state has no bytes: `IslandCopier.bytes` is an `encode` taken when asked for. NOT YET MOVED: the client's ring (src/client). WAS: DECIDED BY THE LEAD (2026-12-03): ROAD 2, with road 1's cheap half. `Island.saveState()` / `Island.restoreState()` - a copy of the island's DYNAMIC state for a replica's ring, without ids, definitions or structure - is built by the contact-docking package (it owns src/sim and is adding the pair pass, whose carried state must be in that copy); its proof is the codec's: a restore of a saved state, stepped, is bit-identical to a decode of an encode, stepped, over the island's fuzz lanes. The vessel codec also writes a string's UTF-8 once (the gateway encodes frames with the same codec). The client moves its ring to saveState when it lands and measures the two rows again
From: netcode-client (builder 5, 2026-12-03; found by measuring the session's cost on the app's thread)
Owner path: src/sim/vessel/codec.ts (the vessel codec), src/sim/island (`Island.encode`, `decodeIsland`: SIGNED)
Blocking: YES for two rows of netcode-client's acceptance ("session cost on the main thread: p99 at most 1.5 ms per frame with two vessels; a 150 ms replay of ten vessels at most 2 ms"): both are measured and missed, and what is left of the miss is the codec's.

## Problem

ARCHITECTURE 13.5 derives the replica's cost from "codec copies; 8-9 us per 38-part vessel, measured" and
arrives at "0.4 ms for two vessels and 2 ms for ten" for a replay of 150 ms. A codec copy of an island
(`Island.encode()`, which is what a predicting replica keeps in its ring and restores from) costs TEN TIMES
that per vessel today, on craft of NINE parts: 0.080 ms for one vessel (3,066 bytes), 0.155 ms for two, 0.73 ms
for ten (30,095 bytes); `decodeIsland` of the same 0.084, 0.12 and 0.47 ms. The island's own step is what the
architecture expects (0.005 ms a vessel in predict mode: 0.040 ms for ten).

## Evidence

`npx tsx out/scratch/netcode-client/b5-step-cost.ts` with `N=1`, `N=2`, `N=10` (git-ignored; 25 lines: an
island of N `orbiter` craft of tests/unit/sim-island/helpers.ts, thrusters on, 3,000 steps), medians, one core,
other builders' jobs beside it:

| vessels (parts) | authoritative step | predict step | `encode()` | `decodeIsland` |
|---|---|---|---|---|
| 1 (9) | 0.0064 ms | 0.0052 ms | 0.080 ms | 0.084 ms |
| 2 (18) | 0.0106 ms | 0.0087 ms | 0.155 ms | 0.12 ms |
| 10 (90) | 0.047 ms | 0.040 ms | 0.73 ms | 0.47 ms |

A CPU profile of a replica that restores and replays 18 ticks of ten vessels twelve times a second
(`out/scratch/netcode-client/b5-replay-prof.ts`, `node --cpu-prof --import tsx`), self time: `TextEncoder.encode`
21.9 %, the codec's `Writer` 15.9 %, `done` 7.3 %, `writePlain` 6.8 %, `encodeUtf8String` 5.1 %, `room` 3.9 %,
`ref` 3.7 %, `writeParts` 2.9 %, `writeBody` 2.5 %: 70 % of the replica's time was the vessel codec writing,
a quarter of it the UTF-8 of strings (ids and definition names, written again at every copy).

What the client tried inside its own paths: a ring that keeps ONE state in four ticks (the grid of the
server's frames) instead of every tick (`ReplicaOptions.ringStride`). IT IS AN OPTION AND NOT THE DEFAULT: one
flight of 18 (the powered descent at 150 ms with stalls, after the resync it asks for) differed from the
server at 4,061 of 4,088 compared states on it, where it differs at 48 on the dense ring; the session runs on
the dense ring and pays the left column. Measured on both
(`NET=1 npx vitest run tests/net/client/cost.test.ts`, through the CPU gate):

| | a state every tick | one in four |
|---|---|---|
| frame of a session with two integrated craft, corrected twice a second: median / p99 | 0.71 / 8.3 ms | 0.36 / 2.2 ms |
| restore and replay of 18 ticks, ten craft: median / p99 | 25.3 / 30.2 ms | 7.1 / 10.4 ms |
| an `advance` of one tick, ten craft, no restore: median | 1.21 ms | 0.074 ms |

The bounds are 1.5 ms (p99) and 2 ms. Even on the sparse ring what remains is four or five `encode()` of the
island inside a replay (3.3 ms of the 7.1 for ten craft) and one `decodeIsland` (0.47 ms, a third of it
`computeMassProps` and `rebuildStructure`): the bounds are not reachable from the client's side.

## Requested change

Either of these, yours to choose; nothing of the codec's bytes need change:

1. The vessel codec writes a string's UTF-8 once (a cache of the encoded bytes by string, or by definition id)
   and reuses its `Writer`'s buffer between calls; `decodeIsland` in predict mode takes the mass properties
   and the structure from the vessel it replaces when the parts did not change. Target: the 8-9 us a vessel
   the architecture states, or a measured number in its place.
2. A copy of the island's DYNAMIC state for a replica's ring: `Island.saveState(): IslandState` and
   `Island.restoreState(s: IslandState): void` (the per-tick numbers of every member, its queues, timers and
   the step's carried state: everything `encode` holds that a step changes, without ids, definitions or
   structure), valid while no structural operation lies between the two; the replica would keep full codec
   copies only at structural operations. `islandHash` and `encode` stay as they are.

What must NOT change: `decodeIsland(encode(x))` followed by steps is the island `x` stepped (the replica and
every restore rest on it).
