# contact-docking: hand-off

Work package `contact-docking` (wave 5.1): vessel-to-vessel contact made real. Several builders in sequence;
this file is the running state. **Builder 1's share is the simulation's side, in `src/sim` only**: the collider
library, the island's pair pass with its integrator rule, the damage regimes. Docking inside one island (the
port state machine, soft capture, hard dock, undock as operations) is NOT built; the universe's, the
session's, the wire's and the pilots' shares are the successors' (section 6). Section 7 is what is not met.

## STATE: the newest line is the truth

- 2026-12-03, builder 2, IN PROGRESS (section 9 is builder 2's; where it differs from 1 to 8, 9 is right).
  **`Island.outcomePending` means what it says since commit 40bc1d25** (the universe's F11 lands its host patch
  on it): an outcome is due and not yet reported; false for a member held on the body, asleep and told, or at
  rest against another within the tolerances. Committed before it: 2047563f (`clearance.ts` IS the collider
  library; the geometry lives in `src/sim/vessel/collide`), 67d751c7 (the law of a contact's outcomes: a pair
  at rest in free fall 165 kB/s -> 276 B/s; a pair's sub-step is second order; a pair in contact 174 -> 64 us
  a step). Docking inside one island: being built (`src/sim/contact/capture.ts`, `src/sim/island/docking.ts`).
- 2026-12-03, builder 1, AT THE STOP: (a) the collider library, (b) the pair pass and (c) the damage regimes
  are in every island and committed; (d) docking is not started. The golden flight did not move (section 2).
  Two of the lead's conditions of this morning are met for a wreck on the ground and NOT for a pair that rests
  in free fall (section 5). Requests: lead-16, server-persistence-6, netcode-client-2.

## 1. What exists (all under `src/sim`; nothing in `src/universe`, `src/session`, the contracts or the wire)

| Path | What |
|---|---|
| `src/sim/contact/convex.ts` | `Piece` (a convex core inflated by a margin) and `pieceDistance(A, B, out)`: GJK on the cores, the overlap measure for cores inside each other |
| `src/sim/contact/shapes.ts` | `partPieces(part, index, out)`: the pieces of a part in VES (bounds cylinder; legs at their deployment; panel wedges; authored `CollisionShapeDef`: cylinder, frustum, capsule, box, hull, shell) |
| `src/sim/contact/colliders.ts` | `collidersOf(vessel)`: the pieces under a bounding-sphere tree, kept with the structure cache; `walkPairs`, `closestPair`, `relPoseOf` |
| `src/sim/contact/vessels.ts` | `vesselDistance(a, b, limit?)`: the closest pair of parts of two vessels, the points, the normal |
| `src/sim/contact/advance.ts` | `advance(A, B, motionA, motionB, T, tol, out)`: conservative advancement to the time of impact of two rigid motions |
| `src/sim/contact/pass.ts` | `makePairPass(rules)`: `regime` (the integrator rule), `solve` (the contacts of a sub-step), `take` (the tick's impacts of a pair) |
| `src/sim/contact/damage.ts` | `planCollision(rules, a, b, impacts)`: the three regimes as a pure function; `crashToleranceOf(part, rules)` |
| `src/sim/contact/tuning.ts` | The eleven numbers that are not rule fields yet (request lead-16) |
| `src/sim/island/island.ts` | The pass as every authoritative island's hook; `collide`, `applyPlan`, `destroyMember`, `breakJoints`, `blast`, `settleNascent`, the collision watch in `watchThresholds` |
| `src/sim/island/api.ts`, `ops.ts` | `AdvanceReport.flushNow`; `destroy` with the cause 'collision' is executed; a destroy's explosions reach the other members |
| `tests/unit/docking/` | `colliders.test.ts` (12), `damage.test.ts` (7), `pairPass.test.ts` (14), `sweep.test.ts` (5: 5,120 flights), `scenes.ts` |
| `tools/sim/contactCost.ts` | The cost measurements of section 3 |

### 1.1 The collider library

- **A piece** is a convex core (a cylinder or cone frustum, a segment, a box, the hull of points) inflated by a
  ball of radius `margin` (1 cm, never more than a quarter of the piece's thinnest dimension). The core of a
  cylinder, a frustum, a box and a wedge is moved INWARD by the margin: faces and walls are where the part
  data puts them, edges are rounded by the margin. A capsule is exact. An authored `hull` is its points
  inflated by the margin (1 cm fatter than authored; no part has one today). A `shell` is its `segments`
  wedges, each between the chord of the inner arc and the tangent of the outer arc: (1 / cos(half step) - 1) of
  the outer radius beyond the ring and (1 - cos(half step)) of the inner radius into the hollow (the 16 wedges
  of `adapter-9m`: 8.8 cm out, 8.4 cm in).
- **What a part is** (the first that applies): a jettisoned fairing panel is its sector in 6 wedges; authored
  `PartDef.collision` shapes; a part with a `legs` module is the cylinder around hinges and feet at the current
  deployment; else the `bounds` cylinder.
- **The distance is GJK** on the cores, ended when the support plane proves the point closest to 1e-10 of the
  squared distance. EXACT for two parallel faces (the gap to 1e-12 m, in one or two iterations) and for nearly
  parallel ones (the closed form of the rounded rim to 1e-9 m at tilts from 1e-6 to 0.1 rad): what the
  alternating projections of `clearance.ts` crept toward. The pieces' distance is the cores' less the two
  margins, so a contact, and an overlap shallower than 2 cm, never leaves GJK; deeper, the smallest overlap
  over the separating-axis candidates (exact for boxes and wedges, an upper bound for round cores).
- **Two faults the tests found, each kept as a test**: a search direction ALONG a round core's axis has no
  lateral part, and what the subtraction left of it (rounding) was normalised into a "lateral" direction: a
  support point half a metre outside the piece, FALSE OVERLAPS (a port's face 5 cm from a hull wall read
  0.166 m inside in one order of the pair). And four coplanar support points span no volume: the
  tetrahedron's inside test was rounding. (Between 11:04Z and 12:10Z of 2026-12-03 the shared working tree
  had the first fault: the resyncs other builders saw then were contact where there was none.)
- **The tree**: bounding spheres, median split along the widest axis of the piece centres, ties by piece index;
  derived, made with the structure cache (and again when a leg has moved), never state. Queries answer in the
  first vessel's VES: metres from that vessel's own origin, at 30 AU as in low orbit.

### 1.2 The pair pass (`makePairPass`; the hook of every AUTHORITATIVE island)

- **`regime(a, b, tick)`: THE INTEGRATOR RULE.** 'contact' exactly when the colliders of the two vessels, moved
  rigidly over the tick with the velocities and rates of its start, come within the speculative-contact margin
  (1 cm): first the sweep of the two bounding spheres over the tick, then conservative advancement over the
  trees. It reads and changes nothing: a pair it answers 'free' for is stepped exactly as before this package.
- **`solve` per sub-step**: a SLOW pair (travel per tick below `speculativeTravelFraction` of its thinnest
  collider: 7.5 m/s for craft with 25 cm thruster quads) gets a contact for every pair of pieces that can close
  within the sub-step; a FAST pair is advanced to its time of impact inside the sub-step and has the one
  contact there. A contact that does not touch within the sub-step limits the approach to the speed that
  closes its gap; one that touches faster than `restitutionMinSpeed` is an IMPACT (it leaves with
  `restitution` times its closing speed) and is recorded; slower, it rests. Sequential impulses on the
  velocities the sub-step's forces would give, `solverIterations` rounds, contacts by (part of the first
  vessel, part of the second, piece, piece), normal then two tangents with `friction`; handed to the two runs
  as equal and opposite forces and torques of the sub-step. Penetration beyond the slop (5 mm) is taken out by
  20 % per sub-step, at most 0.5 m/s, by MOVING the two centres of mass apart (positions only: a correction
  through the velocities threw a resting pair apart with 500 J).
- **Above `hypervelocitySpeed` (normal closing speed) an impact is not solved**: recorded, and the pair is left
  alone for the rest of the tick.
- **A vessel held on the body is immovable** to the pass. **A vessel that rests on one** (the contact carries
  load, no impact) is in contact with the ground through it: a rolling resistance (I w over 0.25 s) takes its
  rocking, and the step's own rule of rest puts it to sleep where it lies (`hold: 'asleep'`), told once as the
  `asleep` outcome. Two held vessels are no pair of the pass.
- **The pass keeps NOTHING between ticks** (no warm start across ticks, no manifold, no phase): every contact
  is made again from the state of the sub-step. An island restored from its codec in the middle of a contact
  goes on bit for bit (tested at 13 points around a touch), the codec carries nothing new, and a
  `saveState` (request island-core-12) needs nothing from the pass.

### 1.3 Collisions as operations; what a replica does

- **CONTACT IS THE AUTHORITATIVE ISLAND'S ALONE** (accepted by the lead, 2026-12-03): a predicting island does
  not ask the pass; it steps every member as if no other were there. (A replica that solved contact solved it
  between states the server was still to correct: a piece of a threshold break-up is a step late on a replica,
  tens of metres at orbital speed; what such a contact pushed, a member the server never saw touched, stayed
  wrong. `tests/unit/net/replica.test.ts` was red by it at the stack, seed 9.) With `recordOps` the server
  writes, at each control tick, ONE `outcome` for every member that took the sub-stepped path with another
  since the last control tick and is not held, and for every vessel that left such a member since.
- **The damage** is decided by `planCollision` when the vessels of a group have finished their steps and made
  on the vessels through their own steps' collectors: `jointBroken` and one `split`; `partDestroyed` (cause
  'collision'), `explosion`, `crewLost` (cause 'Collision') and one `destroy` with `cause: 'collision'`; all
  stamped with the tick the step ends at. Both parties get ONE `collision` event each with the same `relSpeed`
  (of the two centres of mass at the first impact) and the same `partsDestroyed` (part keys of both sides); a
  bump above the restitution speed that destroys nothing has the event with an empty list.
- **The pieces of a collision come into being when the step is over**: they are at the new tick, born at it,
  and not stepped in the tick (the pieces of a staging or a ground impact leave inside their parent's step).
- At most `maxFragmentsPerCollision` new vessels per collision: the heaviest stay (ties by id), every part of
  the others is destroyed in the same tick, as `destroy` operations on those pieces.
- `AdvanceReport.flushNow = true` when a collision destroyed a part or broke a joint between vessels whose
  craft have different owners.
- **Explosions reach other vessels**: every `explosion` event (a collision, a ground impact, an overheated
  tank, a destruct) gives every other free member the share of its impulse (`explosionImpulsePerKg`) that the
  member's presented area cuts out of the sphere at its distance, capped at 60 m/s, when that is at least
  1 mm/s; over the nominal 0.05 s that is an acceleration, and every joint weaker than it breaks (a `split`
  after the `destroy`). The server makes a step's blasts when every member has been stepped; a replica makes
  the blast when it applies the `destroy` it was sent (the same push from the same state; where it is not the
  same, the members a step's blast moved have an `outcome` at the control tick). Joints are the server's.
- **The threshold watch arms for a collision ahead**: both members of a pair whose bounding spheres meet within
  `time.watchGroundTime` while they close faster than `contact.restitutionMinSpeed` along their line of
  centres (a docking approach is slower). In the island's bytes; made by server and replica alike.
- **A replica's nascent pairs** (`settleNascent`): a predicting island keeps the list it had before its own
  upkeep of a control tick and judges it again on the states the server's operations of that tick leave. NOT
  covered: a client that rolls back to bytes taken AFTER its own upkeep of that tick.
- **A decoded island** (island-core 1.6, item 3, wider now): outcomes not yet written are not in a checkpoint,
  and neither is which members were in contact since the last control tick.

## 2. Acceptance (the brief's lines that are the simulation's; each with its command)

All on the tree of the last commit. `node tools/dev/heavy.mjs --class=cpu --` before every command.

| Line | Command | Result |
|---|---|---|
| A flight without contact is the same flight to the bit with the pass on: the mission | `npm run test:mission` | 38 of 39; **`d534fd6218d2189d`, 596,915 steps, 65,670 rails advances** (the golden's three); the one red is line 526, the two tile-identity lines, after 524 and 525. The trajectory guard is in it: green. No stage separation of meridian-lunar enters the contact regime: nothing to bring to the lead |
| The island's suites | `npx vitest run tests/unit/docking tests/unit/sim-island src/sim tests/unit/sim-vessel tools/dev/boundaries.test.ts` | green (48 files then; 518 tests with the last additions). ONE scene changed: `reference.test.ts`, the long burn at 30 AU: bravo stood 100 m ahead of alpha on its thrust line and was flown through; it stands 100 m beside |
| The server's replica, the wire, the client | `npx vitest run tests/unit/server tests/unit/net tests/unit/client` | green but `tests/unit/client/observed.test.ts` "after the engine is off the craft coasts on" (two islands 5 km apart; `src/client/net/replica.ts` stood uncommitted under it: not flown on a clean tree by me) |
| The fleet's ten flights (`tests/unit/session/fleetFlights.test.ts`), tests/universe (the fuzzers, 3,000 sequences) | - | **NOT FLOWN by me** (section 7) |
| Never pass through: 0.1, 10, 300, 7,800, 15,600 m/s x 64 phases x 16 offsets | `npx vitest run tests/unit/docking/sweep.test.ts` (100 s) | **5,120 of 5,120**: the sub-stepped path or the collision no later than the tick in which the nose reaches the other craft; 0.1 m/s: 1,024 rest, deepest overlap 0.03 mm; 10 m/s: 1,024 crashes, no overlap; 300 m/s: 710 hypervelocity (the ferry gone, the station short of its mass x 0.09), 314 crashes (first touch on the aft port at 45 degrees: 212 m/s along the normal), deepest overlap 0.48 m (one sub-step's travel); 7,800 and 15,600 m/s: 2,048 with both destroyed whole in the tick they meet. (Counts flown before the last two changes of the island, which do not touch the pass's contacts; fly it again.) |
| The regime and the destroyed parts match the rule tables | `npx vitest run tests/unit/docking/damage.test.ts` | every threshold 1 % inside and outside: part energy against 1/2 m tol^2, joints by g, 40 kJ/kg, mass x (v / 1 km/s)^2 nearest the impact |
| The integrator boundary, two craft 20 m apart, ten crossings in 5 s | `pairPass.test.ts` | low orbit: relative velocity changed by **1.3e-10 m/s**, separation by 7e-8 m; 30 AU: **4e-30 m/s**, 0 m (limit 1e-4 m/s) |
| Checkpoint and continue in the middle of a contact | `pairPass.test.ts` | bit-identical from 13 restore points around a touch (a nascent pair mid-separation is island-core's own test; mid-capture: no capture exists) |
| Collision events with identical numbers; flush-now; operations a replica applies | `pairPass.test.ts` | a crash at 10 m/s: `split` and `destroy` (cause 'collision') stamped with the step's end, both events equal, `flushNow`; the replica has the server's hash at every control tick through it, and through a rest and a 300 m/s impact |
| Explosions reach other vessels | `pairPass.test.ts` | a tank destroyed 12 m from a ferry pushes it away along the line |
| The zero-reversal line, first 100 seeds | `NET=1 REVERSAL_FROM=0 REVERSAL_COUNT=100 npx vitest run tests/net/client/reversals.test.ts` | 0 reversals on both. Staging runs (34): HEAD 9958b158 0 resyncs, 85 corrections, largest 13 m; this package before the rest rule and the replica's blast 40 resyncs in 21 runs, 807 corrections, largest 178 m (a `pose` out of the correction bounds for a piece a blast or an impact had just moved); AT THE STOP **33 resyncs in 20 of the 34 runs, 705 corrections, largest 207 m: NOT "no more than on HEAD"** (5.4). Overheat and landing runs: 0 resyncs and HEAD's numbers on both |

## 3. Cost (`npx tsx tools/sim/contactCost.ts`; a shared machine, other jobs running)

| | |
|---|---|
| Closest pair of two craft (13 and 10 parts) 0.8 m apart | 14.1 us (93 node pairs, 17 piece pairs, 121 GJK iterations: curved pieces side by side take tens each) |
| `regime` of that pair, at rest and closing at 0.1 m/s (the pass for two craft at arm's length) | **1.4 us per step** (the line asks for at most 100) |
| `regime` of a pair 200 m apart (the sphere sweep) | 0.07 us |
| An island of 2 / 8 / 64 craft 60 m apart, every one integrated: without the pass | 11.0 / 37.9 / 347.5 us per step |
| The same with the pass, no pair near | 12.2 / 32.1 / 454.2 us per step (64: +107 us, the 2,016 sphere sweeps) |
| The same with ONE pair resting in contact | 194 / 210 / 750 us per step: **about 0.18 ms per tick for the pair in contact** (four sub-steps, each a tree query and a solve) |
| A parked station armed beside an approaching ferry until 200 m | not measured: the pass sees only Full-tier members, an Armed one costs what it cost |

## 4. Where I departed from the order, and why

- (a) to (c) in order; (d) not started (context). `clearance.ts` is NOT replaced: `vesselClearance` is what it
  was and still releases the island's nascent pairs (the new colliders are hollow where a shell is authored: a
  pair would be released earlier, which moves when `regime` first looks at it; it needs the mission and the
  fleet flown again, and it is one line: `vesselClearance = (a, b) => vesselDistance(a, b)?.distance`).
- The pass is NOT asked by a predicting island (the brief: "a replica must be able to apply": it applies the
  operations and the outcomes; it solves nothing).
- The island's signed semantics changed in four places, each stated in 1.3: the outcomes of contact members,
  the collision watch, a replica's blast, `afterStructureChange` builds the structure (so that `Vessel.carried`
  starts alike on every holder).

## 5. The lead's conditions of 2026-12-03, and request island-core-12

1. **"A pair at rest costs nothing on the wire."** MET FOR A WRECK ON THE GROUND, NOT MET IN FREE FALL. The rule
   built: a vessel that rests on a held vessel is put to sleep by the step's rule of rest and told once
   (`asleep`); a held member is never sent for contact. Measured (a capsule let go 20 cm above a station body
   held on the ground, 60 s; `pairPass.test.ts` has it): BEFORE 60 outcomes a second for the whole minute,
   7.45 MB, 124 kB/s (both members, 2 kB each); AFTER it lies still in 2.4 s, sleeps at 4.4 s, and the minute
   costs 557 kB with both members sent, half of that with the held one left out (as it is now), ALL of it in
   the first 4.4 s; from then on 0 outcomes, 0 B. NOT MET: two vessels resting against each other in free
   fall (a ferry against a station in orbit) never sleep: one outcome per member per control tick for as long
   as it lasts. The rule for it (not built): no outcome while a replica stepping the member alone from its last
   outcome would hold it within the reconciliation tolerances; it needs the replica's extrapolation on the
   server (one free step per member per control tick) and gives up bit-equality at control ticks for members
   in contact, which is the client's and the lead's to accept.
2. **"What a watcher draws of a pair in contact under gravity."** Measured in the same scene: a replica that
   runs ahead of the last tick it was told about, against the server's state at that tick: BEFORE (and while
   the piece settles) 0.5 mm at a lead of 0 (between two control ticks), **12.6 cm at 150 ms, 47 cm at
   300 ms**; AFTER it sleeps **0 at 0, 150 and 300 ms**. `tests/unit/client/crash.test.ts` seed 6 (the stack
   that falls back on its pad's pieces): held -16.7 ms, jump 0, 0 RESYNCED, and with the rest rule its `later`
   is 0: green on this tree.
3. **island-core-12 (`saveState` / `restoreState`)**: not built. For it: the pass carries nothing between steps;
   what a save must hold beyond the members is the island's own lists (nascent, clearing, capture slots, the
   queue, seats). Not state and not to be saved: `contactGroups`, `bornSince`, `blasts`, `late`,
   `nascentBefore` (all empty between steps or re-derived).
4. **THE REVERSAL LINE'S STAGING RUNS RESYNC, AND WHY** (first 100 seeds at the stop,
   `out/scratch/contact-docking/reversals-tree2.jsonl`; HEAD 9958b158 beside it in
   `out/scratch/at-head/9958b15840b8/tree/out/scratch/contact-docking/reversals-head.jsonl`): 0 reversals; 33
   resyncs in 20 of 34 staging runs where HEAD has none. EVERY ONE begins with the same refusal: "a pose out of
   the correction bounds: the pose of <a piece of the wreck> is 1 m, 52 m/s ... from the member's" (the 88
   "older than the replica's ring" lines follow from those). The stack of those runs comes down on the pieces
   it left on its pad: the server's pass and its blasts move a piece by tens of metres per second in a tick,
   the replica has not solved the contact (1.3), and the HOST'S POSE CORRECTION for that piece, sent before the
   piece's `outcome` at the control tick, is beyond the island's 10 m/s bound and refused, which the client
   answers with a resync. THE MEND IS THE HOST'S, AND THE ISLAND OFFERS THE READ FOR IT:
   `Island.outcomePending(vesselId)` (true while a member is due an `outcome` at the next control tick): a
   host leaves such a member out of its pose corrections until the outcome is out. Not wired by me (the pose
   stream is src/universe's and server/'s); not measured with it.

## 6. For the successors

| Need | Entry point |
|---|---|
| Is anything of vessel b within d of vessel a, which parts, where | `vesselDistance(a, b, limit)`; `collidersOf(v).radius` is the radius about the VES origin of what can touch (the U5 clearance with real radii, the docking instrument) |
| The capture envelope between two port frames | NOT built. `dockFace(part)` (`src/sim/vessel/dock.ts`) gives a face's point and direction in VES, `linkRoll` (`assemble.ts`) the roll, the six limits are `DockingPortModuleDef.capture`; the port states are data already (`modules/dockingPortState.ts`) |
| A pair that must take the sub-stepped path whatever the colliders say (a soft capture) | `regime`: a pair with a slot in `Island.captures` answers 'contact' (NOT built; the island has the slots, the codec carries them) |
| The constraint of a soft capture | `solve`: the two bodies with their predicted velocities and `push` / `hand` are there; a compliant six-axis constraint is a force and a torque on the two runs. The two port parts must be skipped by the contacts |
| Hard dock, undock | `dockMerge`, `snapPose`, `undock`, `applyImpulseAt` exist and conserve momentum (sim-core-v2); what is missing is the island operation around them (`merge`, `release` are still null in `opOfWire`) and the tick timers |
| What a collision did | the `collision` events; `partDestroyed` with `cause: 'collision'`; the operations; `AdvanceReport.flushNow` |

- **The universe**: first touch shows in the report as a `collision` event or as `counters.pairSubsteps` rising;
  `flushNow` is on the report of the step that made a destructive collision between two owners. THE CLEARING
  INPUT OF U5: not built; `Island.setClearing` is still the bare method and the pass skips a clearing pair as
  it skips a nascent one (`IslandImpl.exempt`). FRAGMENT MERGING UNDER THE VESSEL BUDGET: not built (what
  exists is the per-collision count); the weld of free debris must sum momentum as `dockMerge` does
  (`mergeVessels` of `split.ts` carries none). A vessel materialised inside another with no clearing pair is in
  contact from its first tick: moved apart at up to 0.5 m/s, no velocity given, no damage.
- **The session**: nothing of the pass needs it. `collision` events arrive like every other.
- **The wire**: `destroy` with `cause: 'collision'` and `split` travel as they are (protocol 8). The outcomes of
  members in contact are the standing cost of section 5.1: a compact operation for "the pose and rates of a
  member in contact" would replace a 2 kB member, if bit-equality of such a member's other fields is given up.
- **The pilots**: nothing yet (they need the capture).
- **Hosts**: the pass is on in every authoritative island; nothing is to be set. `setPairHook` REPLACES it
  (tests): no collision damage then. `recordOps` must be on for a replica to follow a contact.

## 7. What is not met, plainly

- **Docking inside one island: nothing** (the port state machine's transitions, the capture envelope, soft
  capture, hard dock, undock, the codec's capture slots, `captureLost`, the helm): every acceptance line of the
  brief about capture, dock, undock, helm, the refuelled profile, the pilots, the docked start.
- **The fleet's ten flights and tests/universe were not flown by me** (the session's and the universe's builders
  were in those paths; three CPU slots, long queues). The mission's hash stands; the fleet's flights are
  flights without contact by construction but for what falls back on a pad: fly `tests/unit/session/
  fleetFlights.test.ts` and `tests/universe` (the fuzz lanes at the gate's count) before anything is built on
  this, and read a difference as a finding about a pair that touches.
- **Resting contact in free fall costs an outcome per member per control tick** (5.1).
- **One contact point per pair of pieces** (no manifold): two flat faces rock on it by milliradians per second
  unless the support is held (the rolling resistance). A soft capture will want better.
- **A fast pair has one impact per sub-step**: a second pair of pieces that meets in the sub-step of the first
  is met at the next; in a crash at 212 m/s along the normal the overlap reached 0.48 m for one sub-step.
- **The pairs of a group are solved one after another, once per sub-step** (no outer iteration over a chain).
- **A held vessel is immovable** until something breaks on it; a vessel asleep on another stays asleep when
  its support is taken away without a structural change of its own.
- **THE ENERGY RULE AS SPECIFIED BREAKS A DOCKING PORT WELL BELOW ITS 2.5 m/s**: a part is destroyed when its
  half of 1/2 mu vn^2 (1 - e^2) exceeds 1/2 m tol^2, with mu the effective mass at the contact. A C port
  (350 kg) between two 11 t ferries fails at 0.89 m/s; against a heavy station at 0.63 m/s. The research
  document's "outside the envelope but slower than the crash tolerance: the craft bounce" holds only below
  that. A finding for the lead, built as written.
- **`clearance.ts` is not the collider library** (section 4).
- **Rule fields**: eleven numbers are constants of `src/sim/contact/tuning.ts` (request lead-16; the eleventh,
  `REST_ROLLING_TIME` 0.25 s, came after the request was written: add it).
- **The at-most-twelve rule turns the lightest fragments into effects**; merging them is not built. Not tested
  beyond the code path (no collision of the tests makes thirteen).
- **`Readouts.docking`, the SAS modes target / antiTarget / portAlign**: `src/sim/view` was not mine today.
- **The cost of a pair in contact is 0.18 ms per tick**, above the 0.1 ms the line states for a pair at arm's
  length (which costs 1.4 us).

## 8. Requests

- `docs/requests/lead-16.md`: ten (now eleven) rule fields of `UniverseRules.contact`.
- `docs/requests/server-persistence-6.md`: the fate case of `shardCore.test.ts` (its stack came down on the
  launch clamps it left). With the rest rule the case is green on this tree (the wreck's pieces come to rest
  and something is left): the request stands as a note about the scene, no longer as a red test.
- `docs/requests/netcode-client-2.md`: what a predicting client must know (contact is the server's alone; the
  collision watch; `destroy` with the cause 'collision'). `crash.test.ts` seed 6 is green on this tree.
