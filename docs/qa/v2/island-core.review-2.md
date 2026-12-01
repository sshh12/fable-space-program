# Second pass on island-core at 5794d0e

**Verdict:** every finding of the first review that I rebuilt a probe for is gone, and the fix round broke nothing I could find in the flight. Sign section 1 for universe-directory, server-persistence and contact-docking today, with three sentences corrected. Do not sign 1.4 and 1.8 (operations on a replica) for netcode-client yet: three new findings sit there.

## How this was checked

- **Tree:** a clean detached worktree of 5794d0e outside the repository, junctions as before. Junctions removed first, then the worktree, then the scratch directory; one leftover probe process of my own was killed before the delete went through. Main has since moved to 6a92d60; not reviewed.
- **Suites, through the gate:**
  - `npx vitest run src/sim src/pilot tests/unit/sim-island tests/unit/sim-world tests/unit/sim-vessel tools/dev/boundaries.test.ts`: 54 files, 521 tests, green.
  - `npm run test:mission`: 37 of 39 in 96 s at `eed7f024d2b5831e`. The two red tests are the pinned guard's unattended entries, exactly as hand-off section 6 lists them.

All paths are under `C:\dev\fable-space-game\`; line numbers are at 5794d0e.

## The first review's findings

| # | State | Evidence from the rebuilt probe |
|---|---|---|
| 1 | **Gone** in the view | 1 AU capsule: frame origin `orbit`, `vessel.r` 1.000000000 AU, 29,784.692 m/s, `rRoot` 1.742 m, period 365.26 d, warp max index 12. After `advance(0.0125)`: finite, consistent to 1.2 mm. Rendezvous and burn below. Residue: N6, N7 |
| 2 | **Gone** | Inputs at +50, +100, +200: advances land on +50, +100, +200; `nextEvent` kind `input`; against stepping 0 m, 0 m/s |
| 3 | **Gone**, one case left | Queued plus at-tick is canonical now. Two that both arrive at their tick still go by arrival (N4) |
| 4 | **Gone** | Re-joining piece is 618 m and 986 m ahead of its stale state, within 0.46 to 1.16 m of the state carried to the tick. Mission: no re-join from the Reduced tier at all |
| 5 | **Gone** | Two and three seats, helm change, a seat leaving, `graceEnd`: restore after every tick equal for 500 ticks; only the helm's commands are accepted |
| 6 | **Gone**, one case left | Three add orders at 1 AU and 30 AU hash equal at once and through 1,200 steps; a merge of two stepped islands in two orders hashes equal (N5) |
| 7 | **Partly** | `outcome` and `pose` exist and hold on capsules; N1, N2, N3 |
| 8 | **Gone** in `FarSet` | A commandable capsule in the air is refused by `receive`; with `unhosted` it waits. Mission: 0 commandable vessels in the far set, 0 waiting. The held ship: N8 |
| 9 | **Gone** | The discarded SOI event becomes a recheck 600 s later, then the normal one |
| 11 | **Gone** | Two arrival orders of the same queued inputs hash equal. The queue is still in the hash, as ARCHITECTURE 7.2 says |
| 13 | **Gone** | A destroy on an Armed member leaves it integrated, Full tier; origin moved 0.000 m |
| 14 | Superseded by N1 | |
| 15 | **Gone** | Cost and wake-ups below |
| 16 | **Gone** for the record | My flight's `LUNAR_ORBIT.data.radarAltitude` is 104688.15925073893; my record equals the pre-package one (`72c0893583aa427d`) in all 1,099 leaves |

Not rebuilt: 10, 12 and 17.

### Finding 1 in a rendezvous at 1 AU

Two capsules, the target placed through the island's and far set's own calls.

- **Read-outs:** range, range rate, relative speed and relative inclination (5.235988 and 0.174533 mrad) equal my own computation.
- **Markers:** target, relative prograde and prograde are right to 1e-16.
- **Camera inputs:** the presented snapshot is finite; target minus own in ROOT agrees with the states about the star to 3 mm.
- **Burn end:** one island rebase gives one new frame epoch with a rebase block.
  - Thrusters: offset 2.555 m, velocity 0.509 m/s.
  - Third stage: offset 364 m, velocity 62.05 m/s.
  - With the rebase applied the own ROOT position is continuous to 1.7 mm, the star's to 0.06 mm. No step without an epoch.

### Finding 4: why the Lyra-A engine piece no longer exists

- The Heron ascent stage stays 2,254 to 2,353 m from the capsule for all 1,410 formation passes it spends in the Reduced tier.
- The join distance is 1,000 m and the pair is opening at about 3 m/s. On the state of the tick it never comes within 1,254 m of joining.
- On its stale state it would have joined at 95 passes, the first at tick 112670430368: 939 m on a state 20 ticks old, 2,255 m on the true one. That is the tick of the old re-join.
- So the stage only entered the island through the bug. It broke up there, and the engine was a product of that break-up. Now it burns up whole in the Reduced tier at 938920299.900.

### Finding 15: the Armed tier

**Cost** (builder's tool, one other CPU job running):

| Members | us per step in all | us per member-second | Claimed | One conic change |
|---|---|---|---|---|
| 1,000 | 0.31 | 0.037 | 0.030 | 1.3 ms |
| 10,000 | 1.23 | 0.0147 | 0.011 | 23.8 ms |

My own island of 1,000: 0.385 us per step, 0.046 us per member-second, 2 sweeps, 0 tests. Under ARCHITECTURE's 0.1 us per second.

**Wake-ups: no miss found.** The oracle is the rule itself on every pair with an Armed member at every test tick.

- **By steps, random clusters** (64, seeded burns, seats and stagings): 153,600 test ticks, about 1.08 million Armed member-tests, 106 wake-ups, 0 test ticks with an Armed member inside a margin.
- **By steps, converging clusters** (30) with a thruster-burning craft: 120 wake-ups, 0 misses.
- **By rails advances:** 109 advances, each against a copy stepped over the same interval. Same members woken at the same tick in all 109 (88 with a wake-up); 0 skipped, 0 spurious.
- **A neighbour igniting** (main engine at 300 m and 1,500 m, thrusters at 215 m): woken at exactly the first test tick the rule holds.
- **An SOI edge while Armed**, four configurations: hand-over at the anchor's tick; advances land on it; positions against stepping 0 m.
- **A timer on the hand-over tick** (-1, 0, +1): stepping and advancing agree; restore after every tick equal for 1,500 ticks.
- **Re-entry under a one-day advance:** lands at +1894.8 s, integrated at 140.00 km.
- **Restore after every tick** with Armed members, queued inputs, helms, adds and removes: 5 seeds x 3,000 ticks, equal.

## New findings

### N1. MAJOR: in the star's sphere, a replica that follows the rule of 1.4 for `rebase` is displaced by one tick of orbital motion

**Where:** `C:\dev\fable-space-game\src\sim\island\island.ts:556-585, 617-624, 1041-1099`; hand-off 1.4.

**Problem:** 1.4 says operations "carry the tick the step began at" and are applied "after its own step of that tick".
- A burn-end rebase is made in the step's upkeep and is stamped with the tick after the step.
- The frame-up rebase is carried into the first step's report although the enter bytes already hold it.
- `rebaseTo` stamps the reference with the island's tick whatever the operation meant.

**Evidence:**
- Stamps seen: "step began +0: rebase stamped +0"; "step began +482: rebase stamped +483".
- By the rule: hashes differ at 250 of 250 control ticks, positions about the star by 248 m at 1 AU and 45.3 m at 30 AU.
- With the enter bytes taken after the first step: 129 of 250, from the burn end on.
- Applied when the replica stands at the tick the server executed it: 0 of 250, 0 m.
- The members' offsets stay equal, so every later `outcome` or `pose` keeps the replica 248 m off; a key compared about the body is then beyond the pose bound.
- `outcomes.test.ts` runs about the Earth only.

**Fix:** the `rebase` body carries its epoch tick and `rebaseTo` uses it; the frame-up is not reported as an operation; one stamp convention, stated.

### N2. MAJOR: the "skip what its own step reported" rule breaks when slots shift inside a step

**Where:** hand-off 1.4; `C:\dev\fable-space-game\src\sim\island\ops.ts:83-103`.

**Problem:** operations name members by slot. A threshold destroy that removes a whole member shifts the slots of the server's later operations in that step, while the replica's own timed split was reported at the old slot.

**Evidence:** 40 seeded entries, 20 capsules and 20 stacks of 42 parts, replica with `recordOps` on.
- 39 of 40 hold the server's hash at every control tick.
- Seed 16, a stack, step 195:
  - server: `destroy slot 2` (the capsule adapter, gone), then `split slot 2 cut [2]`;
  - replica's own step: `split slot 3 cut [2]`;
  - the bodies differ, so the split is applied twice: `IslandOpError: vessel "alpha~descent-stage" has no part 2`.
- The same with the builder's matcher. Their test flies capsules only.
- The rule also needs `recordOps` on the replica, which 1.4 does not say: without it, 17 of 40.

**Fix:** `AppliedOp` (and the wire operation) carries the vessel id; own operations are matched and applied by id and joints. State `recordOps` for replicas.

### N3. MAJOR for netcode-client: `applyOp(outcome)` cannot tell a late operation, and accepts it

**Where:** `C:\dev\fable-space-game\src\sim\island\codec.ts:408-424`.

**Evidence:** an outcome held back 365 ticks and applied after two splits of that vessel.
- Accepted: slot 0 has 10 parts again (it had 3, the server's has 3), and the split-off pieces exist as well.
- The returned checksum equals the operation's, so the check cannot see it.
- The member moved 15.6 km, back to the operation's tick.
- An outcome for a slot that now holds another vessel is refused by name, which is right.

**Why it matters:** a predicting client is always ahead of the server's tick, so every outcome arrives after the tick it belongs to. It must roll back, and nothing enforces that.

**Fix:** refuse a member blob whose tick is not the island's (the blob holds `age` and `bornTick`), and say so in 1.4.

### N4. MINOR: two inputs that both arrive at their tick are applied in arrival order

**Where:** `island.ts:1688-1697`.

**Evidence:** seat-leave (seq 4) and lights (seq 5) at one tick: lights false in four arrival patterns, true when both arrive at the tick with lights first (hash `6a45681b4f8049cf` vs `1f330d6f58387b82`). Sections 1.3 and 1.6 say arrival never decides.

**Fix:** correct the sentence (the journal records applied order).

### N5. MINOR: `encode()` or `hash()` between two adds changes the state in the star's sphere

**Where:** `island.ts:2067-2075`.

**Evidence:** the same three adds with a `hash()` after the first: `c39dd4a57c9092b7` against `302dcb61eb689922` at 1 AU, and likewise at 30 AU. Reads through `stateOf`, `reach` and `members` do not do this. A checkpoint taken in the middle of a merge is therefore an input the journal does not hold.

**Fix:** encode the frame without committing it, or list the call in 1.6.

### N6. MINOR: the debug mutator still reads members' offsets as Sun-centred state

**Where:** `C:\dev\fable-space-game\src\sim\world\commands.ts:166`.

**Evidence:** `debug.setVesselState` on the target at 1 AU: after one step the pilot's craft is at 5,188 AU and 9.3e16 m/s. The session then hung in the plan's closest-approach refresh until I killed it. Debug only. `setUt` was not checked.

**Fix:** take the others through `island.remove`, which hands out BCI.

### N7. MINOR: a duplicate closest approach

**Where:** `C:\dev\fable-space-game\src\sim\view\planning.ts:188-207`.

**Evidence:** 1 AU, 5 km ahead, 0.3 deg: the read-out lists +182.408 d (62,388,729 m) twice and misses +365.346 d. The second geometry matches my propagation in all three entries to 1 m.

### N8. MINOR: the held ship (decision 24)

**Where:** `C:\dev\fable-space-game\src\sim\island\far.ts:137-149, 329-345`.

**About another body** (pilot put about the Moon):
- At +1619 s the second ship waits at 140.00 km. Over 5 days it moved 0.000 m about the Earth.
- The snapshot shows it as `rails/integrated`, flying, at 7,848 m/s, with its age counting.
- A target on it reads a range rate of 6,558 m/s from that fictitious velocity.
- The cycling keys refuse it (they need the same body), which contradicts the hand-off's sentence.
- It resumes when the pilot's island is about that body again (after 5 days here) or the pilot's ship is lost.
- Once resumed, nobody commands it: parts burn off, the crew is lost and it hits the ground 983 s later.

**About the same body:**
- It enters the pilot's island 13,182 km away and flies at full fidelity.
- The pilot's rails warp is refused for about 16 minutes with a reason that does not name it.
- Its crew loss fails the pilot's mission.

**Fix:** correct the sentence, and decide the two consequences. There is no host-level test (hand-off 5.5).

### N9. MINOR: `linkedTo` is quadratic

**Where:** `island.ts:2045-2065`.

**Evidence:** on 1,000 chained members, World's formation reads cost 17.5 ms per control tick, against 0.4 us without. The hand-off states 0.25 us per member. Fine at the budget of 64.

### N10. NOTE: what "agree at control ticks" leaves in between

Over the 39 runs that agree, hashes differ at 411 of 26,325 in-between ticks. A piece born of a threshold split is up to 135 m off for at most three ticks. That is enough for a predicting client that rolls back and replays, given N1 to N3.

## What the fix round did not break

- **The pilot's flight:** equal to the pinned guard at 400 of 400 samples. Steps, rails advances, control ticks and end tick are equal.
- **Clamps:** differ at samples 7 to 11 only, as before.
- **Debris:** 9 fates, as the hand-off's table.
- **Cycling:** takes a ship 5 km and 26 km away (the island forms about it, the ship left moves 0.000 m) and refuses one at 30 km.
- **Debris under a rails advance:** state hashes equal to stepping after 60 s; the same impact instant (938241072.375) after 600 s.

## Can section 1 be signed?

**Sign now:** 1.1, 1.2, 1.3, 1.5, 1.6 and 1.7.
- universe-directory can build on it today.
- server-persistence and contact-docking likewise.

**Correct first, as sentences:**
- N4, in 1.3 and 1.6.
- N5, in 1.6.
- N8, in decision 24.
- N9, the cost stated in section 7.

**Do not sign 1.4 and 1.8 for netcode-client until:**
- N1: `rebase` ticks.
- N2: operations matched by vessel id; `recordOps` on replicas.
- N3: a late `outcome` refused.

All three are small and none touches the flight.

## Appendix: how to rebuild the probes for N1, N2, N3, N5 and N7

The probe scripts were deleted with the scratch directory. Each was a plain TypeScript file run with `npx tsx <file>` from inside a checkout of 5794d0e (so that the `@/` alias of `tsconfig.json` resolves), using only the test helpers already in the tree.

### Common pieces

- **Island-level helpers** (`tests/unit/sim-island/helpers.ts`): `loadLibrary()` (the shipped library), `loadLibraryOver()` (the staged, Sun-rooted one), `setup(defs)` (the dependencies: flat terrain, `DEFAULT_UNIVERSE_RULES`), `islandAt(setup, bodyId, mode?, id?)` (an empty island at `TICK0` = 112,588,900,005), `orbiter(defs, craftId, stagesFired, mu, radius, offset?, dv?)`.
- **`orbiter`** assembles `meridian-lunar` with that many stages fired and puts it at `(radius, 0, 0) + offset` with velocity `(0, sqrt(mu / radius), 0) + dv`, identity attitude, free. `stagesFired` 7 is the capsule (5 parts); 4 is the stack of 42 parts (third stage, lander, capsule).
- **Session-level helpers** (`tests/unit/sim-world/helpers.ts`): `makeSim(lib, scenario, terrain)`, `orbitScenario(base, id, bodyId, periapsisAltitude, apoapsisAltitude, stagesAlreadyFired, extra?)`, `flatTerrain(lib)`, `active(snapshot)`, `comState(vesselSnapshot)`.
- **An input** is `{ ...body, tick, accountId, seq }` given to `island.applyInput`; every input below is stamped with the island's tick at the moment it is given.
- **Constants:** Earth's mu 3.986004418e14; the Sun's mu from `system.body(starId).mu` (1.32712440018e20); AU = 149,597,870,700 m.
- **Seeded numbers:** `Prng` of `src/core/math/hash.ts`.

### N1: `rebase` on a replica in the star's sphere

**Scenario** (staged library, once at 1 AU and once at 30 AU):
- `islandAt(setup, starId)`, then three members, each `orbiter(defs, id, 7, muSun, dist * AU, offset)`:
  - `alpha`, no offset;
  - `bravo`, offset `(0, 150, 0)`, added with `{ pilot: 'pilot-a', attended: true }` (it is the anchor);
  - `charlie`, offset `(0, -400, 40)`.
- `refreshMargins()`.
- The server: `server.recordOps = true`.
- The replica: `decodeIsland(deps, server.encode(), { mode: 'predict' })`.

**The burn** (the same inputs to server and replica, from account `pilot-a`):
- Before step 0: `command { kind: 'rcs', on: true }` on `bravo`, then `controls` with `translate (0, 1, 0)`.
- Before step 480: neutral `controls`.
- 1,000 steps in all. The burn-end rebase came in the step that began at +482.

**The rule of 1.4 as I applied it:**
- After each server step, its `report.ops` are appended to a pending list.
- After the replica's own step that began at tick `t`, every pending operation stamped `t` is taken off the list, in order.
- One is skipped when the replica's own report of that step holds an operation of the same kind with the same tick.
- Otherwise a `rebase` is given to `replica.applyOp`.

**The variants:**
1. The rule, replica decoded right after the adds (before the first step). Result: 250 of 250 control ticks differ; 248 m at 1 AU, 45.3 m at 30 AU.
2. The rule, replica decoded from `server.encode()` taken after the server's first step (so the carried frame-up rebase is never seen). Result: 129 of 250, from the burn end on.
3. The rule, on a replica that does not rebase by itself (its private `checkReference` replaced by a no-op, to stand for a replica whose state is a hair off the settle limit). Result: 250 of 250.
4. The control: the same no-own-rebase replica, each `rebase` whose stamp is the server step's begin tick plus one applied right after the replica's own step of that begin tick (the island tick at which the server executed it). Result: 0 of 250, 0 m.

**What was compared**, at every tick where `replica.tick % 4 === 0`:
- `server.hash() === replica.hash()`;
- the largest `|server.stateOf(id).r - replica.stateOf(id).r|` over the three members;
- at the end, `|server.member('alpha').vessel.r - replica.member('alpha').vessel.r|` (the members' own offsets; they stayed equal to 1e-12 m, which is why a later `outcome` or `pose` keeps the displacement).

**The stamps** were printed from the server's reports: the step's begin tick, the `rebase` operation's `tick`, and `server.reference.tick` after the step.

### N2: the skip rule under a slot shift

**Scenario** (shipped library, about the Earth), for `stages` in {7, 4} and `seed` in 1 to 20:
- `rng = new Prng(seed)`; one member `alpha`:
  `orbiter(defs, 'alpha', stages, muEarth, 6_371_000 + 35_000 + 25_000 * rng.next(), zero, { x: -2500 - 3500 * rng.next(), y: -4000 * rng.next(), z: 0 })`, added with `{ pilot: 'pilot-a', attended: true }`.
  This is the scene of the builder's `outcomes.test.ts`; `stages` 4 makes it the stack of 42 parts.
- `server.recordOps = true`; replica `decodeIsland(deps, server.encode(), { mode: 'predict' })` with `replica.recordOps = true`.

**Inputs** (the same to both), from a second generator `new Prng(seed * 7919)`:
- `first = 5 + floor(60 * next())`, `second = first + 5 + floor(60 * next())`, `pitch = 2 * next() - 1`.
- Before step 0: `controls` with that pitch.
- Before steps `first` and `second`: `command { kind: 'stage' }`.
- Up to 900 steps, or until the server has no member left.

**Each step:** `rep = server.step()`, `own = replica.step()`, then for each operation of `rep.ops` in order: skip it when `own.ops` holds a matching one, else `replica.applyOp(op.body)` (caught, to report the first throw).

**The matchers** (both fail the same way):
- Mine: same `tick`, same kind, same `slot`, and the same JSON of `cutJoints` (or `parts`).
- The builder's (`outcomes.test.ts:24`): same kind, not an `outcome`, and `JSON.stringify(body)` equal.

**The check:** at every tick where `server.tick % 4 === 0`, `server.hash() === replica.hash()`.

**The failing run** is `seed` 16, `stages` 4 (stage commands at steps 18 and 81):
- Members before step 195: `alpha` (2 parts), `alpha~ascent-stage` (2), `alpha~capsule-adapter` (1), `alpha~descent-stage` (3), `alpha~m3` (4).
- Server operations of step 195: `destroy { slot: 2, parts: [0], cause: 'overheat' }`, then `split { slot: 2, cutJoints: [2], newVesselIds: ['alpha~payload-adapter'] }`.
- The replica's own report of that step: `split { slot: 3, cutJoints: [2], newVesselIds: ['alpha~payload-adapter'] }`.

**Without `replica.recordOps`** the replica's reports hold no operations, nothing is skipped, and 17 of the 40 runs agree.

### N3: a late `outcome`

**Scenario:** the N2 scene with `seed` 3 and `stages` 4 (the stack), server with `recordOps`, a predict replica with `recordOps`. No inputs at all: the stack simply falls into the air and breaks up.

**The hold-back**, applied to the server's operations of each step (after skipping those the replica's own step reported):
- The first `outcome` seen while `alpha` still exists is held back and not applied. It was that of the step that began at +26, for slot 0.
- Every later `outcome` for that same slot is dropped, as a sender short of budget may do.
- Every other operation is applied in order, and the `split` operations applied after the hold are counted.

**The late application:** at the first step at which a split had been applied after the hold (365 ticks after the held operation's tick, two splits by then), the held `outcome` is given to `replica.applyOp`.

**What was read:**
- whether it threw (it did not);
- the part count at that slot before and after (3, then 10), and the server's own (3);
- the number of members (still 4);
- the returned checksum against the operation's (`{ partCount: 10, craftHash: 615521337, massKg: 57300 }`, equal);
- how far `replica.stateOf('alpha').r` moved (15,643.6 m).

### N5: a `hash()` between two adds

**Scenario** (staged library, at `dist` = 1 AU and 30 AU), the three members of N1 with the same offsets, `bravo` attended:
- **Reference:** `islandAt(setup, starId)`; add `alpha`, `bravo`, `charlie` in any order (three orders were tried and are equal); `refreshMargins()`; `hash()`. Result: `302dcb61eb689922` at 1 AU, `3d9c1f7dc77c9f79` at 30 AU.
- **With a hash in between:** a new island; add `charlie`; call `island.hash()`; add `bravo` (attended); add `alpha`; `refreshMargins()`; `hash()`. Result: `c39dd4a57c9092b7` at 1 AU, `e35b1f5758537079` at 30 AU.
- **Control:** the same with `stateOf('charlie')`, `reach({ r: zero, v: zero, radius: 1 })` and `members` read after the first add in place of the `hash()`: equal to the reference.

### N7: the duplicate closest approach

**Scenario** (staged library, the real session):
- A vehicle `t-twin` made from the mission vehicle's definition with these parts: `capsule-a` (`kestrel-capsule`, the root), `joint` (`heron-capsule-adapter`, parent `capsule-a`, `parentNode: 'bottom'`, `node: 'top'`), `capsule-b` (`kestrel-capsule`, parent `joint`, `parentNode: 'bottom'`, `node: 'top'`); one stage that decouples `joint`; no abort list, no action groups, no cockpit. (It is the vehicle of `tests/unit/sim-world/vesselTarget.test.ts`.)
- `orbitScenario(lunarDirect, id, starId, AU - sunRadius, AU - sunRadius, 0, { inclinationDeg: 1 })` with that vehicle; `makeSim(lib, scenario, flatTerrain(lib))`.
- `commands.stage()`, 600 steps, a snapshot. `other` is the vessel that is not active; `own` is `comState(active(snapshot))`.

**The geometry** (the target 5 km ahead on the same orbit, its plane tilted by 0.3 degrees):
- `h = normalize(own.r x own.v)`.
- `r` = `own.r` turned about `h` by `5000 / |own.r|` radians, scaled to `|own.r|`.
- `v` = `normalize(h x r) * sqrt(muSun / |r|)`, then turned about `r` by 0.3 degrees.

**Placing it without the debug mutator** (see N6):
- `vessel = sim.island.remove(other)`; set `vessel.r` and `vessel.v`.
- `sim.far.add(vessel, starId, sim.tick, { bornTick, revision: revision + 1, orbit: null, railsEvent: null, order: sim.orderOf(vessel) })`, with `bornTick` and `revision` read from the member before it was removed.
- `sim.plan.patchesDirty = true`; `sim.touch()`.

**The read-out:** `commands.setTarget({ kind: 'vessel', id: other })`, 8 steps, `peek()`, then `readouts.target.closestApproaches`:
- +0.000 d, 4,997 m, 155.960 m/s;
- +182.408 d, 62,388,729 m, 156.402 m/s;
- +182.408 d, 62,388,729 m, 156.402 m/s (the same entry again).

**The independent propagation:** both centres of mass from the same snapshot, two-body RK4 about the Sun with a 120 s step over 3.05 years, each local minimum of the distance refined by a parabola through three samples:
- +182.408 d, 62,388,729 m, 156.402 m/s;
- +365.346 d, 115,006,906 m, 157.632 m/s;
- +547.223 d, 173,963,383 m, 159.694 m/s.

**The second geometry** (40 km ahead, 30 km further out on a circular orbit, tilt 0.01 degrees) gave three entries that match the propagation to 1 m: +0.019 d 47,259 m; +396.298 d 112,886,179 m; +767.037 d 227,140,319 m.

Note: the twin capsules carry no crew (the mission vehicle assigns its crew by part id), so they have no command authority and refuse control inputs. That does not matter for N7, but a burn at 1 AU needs the mission vehicle itself (`orbitScenario(..., 7)` for the capsule, `4` for the third stage).
