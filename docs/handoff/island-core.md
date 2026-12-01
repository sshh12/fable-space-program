# island-core: hand-off

Work package `island-core` (wave 4.1a, MIGRATION_V2): the island and the view builders; `World` shrinks in
place to a thin single-clock host. State after the THIRD builder closed the short list that the fix round
left (commits 5c9b853 ... the last of `git log --oneline -- src/sim tests/mission tests/unit/sim-island
tests/unit/sim-world tools/sim`). Section 1 is the API to be signed; section 6 is the table for the lead's
records agent; section 5 says what is not done.

## 0. Where the work stands

| Step | State | Commit |
|---|---|---|
| The island, the far set, the codec; `stepVessel` options; the view | done | 8edcf83 ... 91119ab |
| Formation by the join distance; `World` under 500 lines (497); SOI of an island of two; snapshot of 64 | done | 2e23f69, 3976a55, 4c9a569 |
| Reference rebase; vessel and port targets; requests solar-system-sim-1, fleet-data-5, fleet-data-7 | done | 8e029b8, a7d53a5, 4c9a569 |
| Fix round: findings 1-9, 11, 13, 14 | done | 26d272a ... 0fd47bf |
| **Finding 15: the Armed tier costs nothing per tick**, with its exact proof and measurements | done | 5c9b853, 40eab22 |
| Findings 10, 12, 17; cycling at 27 km; no ship is ever reduced; the outcome bound | done | 770a9cb, ecfff72 |
| **The altitude read-out is a function of state** (the lead's decision on island-core-5); the seat reach from the rules | done; the attended flight moved as decided | 96f5a9d |
| **No query of a step or of a read-out depends on the terrain cache** (the lead's second decision): the step's queries too, the conic events, the far set | done; the flight moved once more | the commit of this file |
| The Albatross's lost departure burns: cause found (the air), request island-core-4 | not this package's fix | d904064 |

Golden: **`d534fd6218d2189d`** (section 9), 596,915 steps. `npm run test:mission`: 35 of 39 in 92 s: every
gate of the flight passes; red are the four comparisons with RECORDINGS of the flight before the lead's two
decisions (the trajectory guard: attended samples, clamps, debris; the four QA scenarios after the lunar
descent), which the records agent makes again once from this tree (request island-core-6, section 6).
Suites: 444 of 444 (everything under src/sim and the package's test directories).

### 0.1 The review's findings

| # | Finding | State | Evidence |
|---|---|---|---|
| 1 | The view read a reference-orbit member's offsets as the Sun-centred state | fixed (26d272a) | `tests/unit/sim-world/heliocentric.test.ts` |
| 2, 3, 11 | A rails advance jumped over queued inputs; inputs of one tick in arrival order | fixed (6d74667) | `inputs.test.ts` |
| 4, 8 | A Reduced piece re-joined 0.49 s old; nothing distinguished debris from a ship | fixed (b9f1e8d) | `far.test.ts`; and now NO ship is reduced at all (decision 24) |
| 5, 6, 9, 13, 14 | Seats; order of adds in the star's sphere; a member's own SOI event; a structural op on an Armed member; `applyOp(rebase)` | fixed (6d74667, ce8ca73) | `inputs.test.ts`, `reference.test.ts`, `soi.test.ts` |
| 7 | No way to reconcile a replica after a threshold outcome | fixed (682195a); **bounded** (770a9cb) | `outcome` and `pose`; at most one `outcome` per member per control tick (1.4). `outcomes.test.ts`: 40 seeded entries, the replica has the server's hash at every control tick |
| 10 | The hash depends on how a tick was reached | **stated and tested; removed for Armed members** | invariant 9 (1.5); `sequence.test.ts` names every field that differs and asserts that nothing else does |
| 12 | `closestApproaches` stale on a coast, one period only | **fixed** (0fd47bf, ecfff72) | three revolutions; `vesselTarget.test.ts`: times within 0.05 s and distances within 1 cm of the minima of an independent propagation, the last one beyond the first period |
| 15 | The Armed tier costs per tick | **fixed** (5c9b853) | section 4.1 |
| 16 | `data.radarAltitude` differs between records with identical state | **fixed** (invariant 12: the read-out and the terrain regime are functions of state) | 574 data fields of the 17 milestones bit-equal in two differently instrumented flights, `LUNAR_ORBIT.data.radarAltitude` 104688.15925073893 m and every touchdown read-out among them; `readout.test.ts` |
| 17 | Behaviour changed without being stated | **fixed** (770a9cb) | an event is tagged with the body it happened about (`eventBodies.test.ts`); cycling reaches 27 km again (`vesselTarget.test.ts`); rails warp near debris in the air: `far.test.ts` shows the Reduced tier carries it to the state (to the bit) and the fate of stepping, so the refusal is not restored |
| - | `hash()` time | measured | 2 vessels 4.4 kB, hash 0.25 ms; 64 capsules 139 kB, 4.2 ms; 64 stacks of 42 parts 490 kB, 24 ms: off the step path |

## 1. The island API, exactly (`src/sim/island/index.ts`; types and doc comments in `api.ts`)

For `universe-directory`, `netcode-client`, `server-persistence`, `contact-docking` and the wire package.

### 1.1 Functions

```ts
createIsland(deps: IslandDeps, init: IslandInit): Island
decodeIsland(deps: IslandDeps, bytes: Uint8Array, options?: { mode?: StepMode }): Island
islandHash(bytes: Uint8Array): string                    // 16 hex digits; every byte but the header and the names

interface IslandDeps { defs: DefLibrary; system: BodySystem; terrain: TerrainProvider; rules: UniverseRules;
                       resolver?: DefResolver; policy?: TerrainPolicy }      // not state
interface IslandInit { id: string; tick: number; bodyId: string; mode?: StepMode; rate?: number }
type StepMode = 'authoritative' | 'predict'
```

`createIsland` throws when `rules.claim.armedTestInterval` is not a whole number of control ticks.

### 1.2 `Island`

```ts
readonly id: string
readonly tick: number                       // every member's state is the state at this tick
readonly ut: number                         // tick / 120
readonly bodyId: string                     // SOI body of the island's frame
readonly reference: ReferenceOrbit | null   // { r0, v0, tick }: set = members' own r, v are OFFSETS from it
readonly mode: StepMode
readonly members: readonly IslandMember[]   // slot order = vessel id order; reading it brings every Armed member to the tick (O(Armed))
readonly anchorId: string | null            // lowest attended id, else lowest id
readonly rate: number
readonly mergeTick: number | null
readonly counters: Readonly<IslandCounters> // steps, railsAdvances, freeSteps, probeSubsteps, pairSubsteps, armedTests, armedSweeps
recordOps: boolean                          // journal split, destroy and outcome operations of the steps (not state)

member(vesselId: string): IslandMember | null               // an Armed member's vessel is brought to the tick first
add(vessel: Vessel, options?: AddOptions): IslandMember     // vessel given in BCI of bodyId at the tick
remove(vesselId: string, reason?: 'left' | 'removed'): Vessel | null   // returned in BCI
settle(vesselId: string): void
refreshMargins(): void

step(): AdvanceReport                       // one tick; throws at a pending merge tick
advanceTo(tick: number): AdvanceReport      // rails advance; lands on the earliest of: tick, an island event, a queued input, the merge
                                            // tick, and with Armed members: the first test tick a member is inside a margin, the island's hand-over
mustIntegrate(): boolean                    // also true while a queued input is due
nextEvent(): IslandEvent | null             // 'atmosphere' | 'impact' of a member on a conic, 'wake' (an Armed member at the terrain gate), 'input'

applyInput(input: IslandInput): InputReceipt
applyOp(op: IslandOp): IslandOpChecksum | null              // throws IslandOpError
checksumOf(vesselId: string): IslandOpChecksum | null

encode(options?: { names?: boolean }): Uint8Array
hash(): string

tierOf(vesselId: string): MemberTier | null
stateOf(vesselId: string): { r: Vec3; v: Vec3 } | null      // VES origin in BCI, whatever the frame
seatOf(accountId: string): { vesselId; controls; sasHold: Vec3 | null; reference: 'surface' | 'orbit'; latchOpenTick: number | null } | null
environmentOf(vesselId: string): VesselEnvironment | null   // the environment of the member's READ-OUTS (1.5, invariant 12)
reach(point: { r: Vec3; v: Vec3; radius: number }, exceptId?: string): Reach
linkedTo(vesselId: string): ReadonlySet<string>
thresholdWatch(): boolean
terrainPending(): Promise<void> | null
terrainFinalUnder(vesselId: string): boolean
hintImpact(vesselId: string, point: { bodyId: string; latitude: number; longitude: number } | null): void

setPairHook(hook: PairHook): void
readonly nascentPairs: readonly PairRef[]; readonly clearingPairs: readonly ClearingPair[]; readonly captures: readonly CaptureConstraint[]
setNascent(pair: PairRef, on: boolean): void
setClearing(pair: ClearingPair | PairRef, on: boolean): void
setCapture(constraint: CaptureConstraint | PairRef, on: boolean): void
```

`IslandMember`: `vessel`, `slot`, `mode` ('landed' | 'rails' | 'armed' | 'integrated'), `tier`, `orbit`,
`railsEvent`, `pilot` (the HELM), `attended`, `bornTick`, `revision`, `controllable`, `thresholdWatch`,
`terrainRegime`, `previous`, `trackHold`, `admittedFromHead`, `reservation`. `Reach { distance,
closingSpeed, joinDistance, joins, parted, tau, vesselId }`. `AdvanceReport { events, ops: AppliedOp[],
commands, departures, arrivals, replan, incompleteTerrain, frameChange }`. `PairHook { regime; solve }`.

**An Armed member's vessel is read through the island.** Its own `r`, `v`, `age` and `sun` are evaluated
when asked for (`member`, `members`, `stateOf`, `reach`, `linkedTo`, `encode`, `hash`, an operation on
it); a `Vessel` reference kept from an earlier tick is stale. Reading changes nothing (tested).

### 1.3 Inputs (`IslandInput`, each stamped `{ tick, accountId, seq }`)

`controls`, `reference`, `command` (stage, abort, sas, sasMode, rcs, legs, lights, fineControl), `seat`,
`helm`, `add`, `remove`, `reservation`, `destruct`, `timer` (socketLost, socketBack, latchEnd,
deadManRotation, deadManThrottle, graceEnd), `rate`, `mergeAt`.

- **When.** An input stamped for a later tick is queued and applied AT that tick; a rails advance lands
  there. One stamped for the island's tick or earlier is applied at once, together with whatever is queued
  for that tick, in the canonical order (tick, account id, sequence).
- **Seats and the helm.** Several accounts may hold a seat in one vessel; only the helm's seat steers.
  `controls`, `reference` and `command` of any other account are refused ('Not at the helm'), and of
  anybody on a vessel without command authority ('No command authority'). A seat or a helm taken on an
  Armed member takes it out of the tier at once.

### 1.4 Operations (`IslandOp`; the wire carries all eight since protocol 3)

Vessels by SLOT at the operation's tick, parts by index in `Vessel.parts`.

```ts
{ op: 'split';   slot: number; cutJoints: number[]; newVesselIds: string[] }
{ op: 'destroy'; slot: number; parts: number[]; cause: 'impact' | 'overheat' | 'overstress' | 'explosion' | 'collision' }
{ op: 'add';     vesselId: string; vessel: WireBlob }
{ op: 'remove';  slot: number; reason: 'left' | 'destroyed' | 'removed' }
{ op: 'rebase';  anchor: number; bodyId: string; r: Vec3; v: Vec3 }
{ op: 'replace'; slot: number; vessel: WireBlob }
{ op: 'outcome'; slot: number; outcomes: ThresholdOutcome[]; member: Uint8Array }
{ op: 'pose';    slot: number; r: Vec3; v: Vec3; q: Quat; w: Vec3 }
type ThresholdOutcome = 'partDestroyed' | 'jointBroken' | 'crewLost' | 'chuteFailed' | 'touchdown' | 'splash' | 'splashed' | 'asleep' | 'awake'
```

- **`outcome`: at most ONE per member per control tick** (invariant 11). With `recordOps` the
  authoritative island journals `destroy` and `split` in the step they happen, and with the step that ENDS
  a control tick (`tick % 4 = 0`) one `outcome` for every member that had a threshold outcome since the
  last control tick and still exists, and one (with `outcomes: []`) for every vessel such a step brought
  into being, in slot order. `outcomes` lists each kind once, in the order of `ThresholdOutcome`: the
  outcomes of up to four steps are folded into it. `member` is the member in the island codec's own form
  as it is AFTER that step. None is written for a member that was destroyed or removed, nor for one a
  `replace` was applied to in that control tick. The operations carry the tick the step began at. A replica
  in predict mode holds at its limits between and applies the operations of a step after its own step of
  that tick, in order (skipping one its own step also reported): it has the server's `hash()` at every
  control tick (tested).
- **What a server should send of a long break-up.** `split` and `destroy` are small and must all go, in
  order (they change slots and ids). An `outcome` is the whole member (2,233 B for a capsule, 7,733 B for a
  42-part stack on the wire) and replaces the state: only the LATEST of a member matters. A sender that
  is short of budget drops the older ones of that member (or all of them while the member keeps breaking,
  30 a second at most) and sends one `replace`, or the last `outcome`, when it has come to rest; a replica
  that got the structural operations holds the pieces at their limits meanwhile.
- **`pose`**: position and velocity of the member's VES origin in the island's frame, attitude and body
  rates, float64; refused beyond 100 m, 10 m/s, 0.2 rad, 1 rad/s of the member's state (`IslandOpError`
  'bound': send the vessel). **The wire quantises attitude and rates on the delta's grids (position and
  velocity exact): the SENDER applies `canonicalPoseOp(op)` (the wire package's) to its own island, never
  the unquantised pose, so both sides match to the bit.** A pose on an Armed member takes it out of the tier.
- An operation applied on a control tick has the island derive its margins, pairs and watch flags again.
  `rebase` on a replica that rebased by the same rule at that tick moves nothing.

### 1.5 Invariants

1. **State at a tick is a function of the tick, the vessels and the island's own items** (what `encode`
   writes): no clock base, no phase of the control tick, of the sun sample or of the armed test.
2. **Order**: members by vessel id; inputs by (tick, account id, sequence); operations in the order given;
   vessels a step brings into being are stepped once in that tick, after the members.
3. **One frame**: BCI of `bodyId`, or offsets from `reference`. The island changes frame as a unit. A member
   that is not the anchor never crosses a sphere of influence by itself (its conic is examined again 600 s later).
4. **An island of one with no reference orbit is v1's `stepVessel` on the tick grid, bit for bit.**
5. **A pair in the contact regime sub-steps together**, through an SOI hand-over too.
6. **`Vessel.age` = (tick - bornTick) / 120**; `controllable` is command authority: it changes only with
   the parts or the crew (never with a burn, a SAS mode, a seat or a tier).
7. **Never past a pending merge tick, never past a queued input.**
8. **The reference orbit** is made for the member set and replaced as a `rebase` operation (anchor change,
   hand-over into the star's sphere, `claim.referenceOffsetMax`, the anchor's burn end).
9. **What depends on the SEQUENCE of `step` and `advanceTo` calls, and nothing else does** (so a journal
   records the landing tick of every rails advance; `sequence.test.ts`): the `railsWarp` flag (true from a
   rails advance until the next step); and of a member that is NOT Armed its sun sample (taken at a
   landing, else at `tick % 12 = 0`), `trackHold`, its step count, and what only the vessel's own step
   integrates or derives: attitude and rates (a rails advance freezes them, stops rates under 0.5 deg/s,
   or tracks the SAS hold), temperatures, the air sample, a canopy's envelope, the control authority. The
   centres of mass agree (1e-6 m). **An Armed member has none of it**: stepped or advanced to a tick, it is
   in the same state to the bit.
10. **The Armed tier** (ARCHITECTURE 6.2; `src/sim/island/armed.ts`). A member on rails that nobody attends,
    outside every armed margin and above the terrain gate, is Armed at the next control tick. It is not in
    the step loop: position and velocity are those of its conic at the tick; attitude, rates, temperatures
    and resources stand; its sun sample is that of the last tick before this one that is a multiple of
    120. It leaves the tier (a) in the step in which its conic meets the air, the ground or the terrain
    gate (the highest ground + `terrain.requestRadarAltitude` + 100 m, and `terrain.requestAltitude` too
    unless the conic is faster than `terrain.requestSpeed` over the ground everywhere below it), or in
    which the island hands over and it is the anchor; (b) at the first TEST tick
    (`tick % (claim.armedTestInterval x 120) = 0`) at which the armed-margin condition holds between it
    and another free member on the states of that tick: the rule of 6.2 unchanged, with both members of
    the pair flagged; (c) when it is seated, given a helm, or an operation is applied to it. NO WAKE-UP IS
    MISSED: the schedule only decides which test ticks need the evaluation, by a bound that is proven in
    the header of `armed.ts`, and the tests compare with the rule evaluated on every pair at every test
    tick. A rails advance runs the schedule ahead on the conics and LANDS on the tick of (a) and (b).
11. **At most one `outcome` operation per member per control tick** (1.4).
12. **NO QUERY OF A STEP OR OF A READ-OUT DEPENDS ON WHAT THE TERRAIN CACHE HOLDS** (the lead's decisions on
    island-core-5; `IslandEnv.handOver` in `src/sim/island/environment.ts`, the one module of `src/sim` that
    asks the terrain authority for a height: a test greps for it). THE RULE, for a member of an island: with
    h its radar altitude above the STABLE surface (the authority's `stableHeightAt`: the body, the direction
    and the band alone) and H = `rules.terrain.requestRadarAltitude` (2 km), a band-limited query (the
    step's ground clearance in `contactBroadphase`, the terrain proximity of `needsIntegration`, a radar
    altitude, the land or water under a vessel) is answered from the stable surface at h >= 0.9 H, from the
    surface of the terrain regime at h <= 0.65 H (the band asked for, 0.3 m at the ground: every crater the
    lander is about to meet), and between linearly in h from the one to the other. The island puts a member
    in the terrain regime at h < H, decided on the same stable surface, and requests the disc under it
    there, for EVERY member, commanded or not: by 0.9 H the host has awaited it (a step without it has
    `incompleteTerrain` in its report), so what a query takes of the regime's surface is complete data, the
    same whatever else is resident. Full-detail queries (contact, within metres of the ground) are inside
    the regime. The events of a conic (the ground ahead, the impact marker) are found on the stable surface.
    Outside an island (the far set: the Reduced tier, a vessel on rails) nothing guarantees a finer surface:
    every query is answered from the stable one, normals are radial, the sea is where the stable surface is
    under sea level. `environmentOf(id)` is the environment of a member's read-outs, under the same rule.
    Tests: `residency.test.ts` (real lunar terrain: a descent from 3 km to the ground, 9,000 steps with
    touchdown, and a pass at orbital speed 2.3 km up: the same `hash()` at every control tick with every
    tile about the track resident and with the pinned pyramid alone), `readout.test.ts`. Section 4.2.

### 1.6 What is deterministic, and under which inputs

Given the same `IslandDeps` content (definitions by `defsHash`, the rules, the body library, the same
terrain data level under every contact step), the same starting bytes and THE SAME SEQUENCE OF CALLS
(`applyInput`, `applyOp`, `add`, `remove`, `settle`, each `step` and each `advanceTo` with the tick it
landed on: journal content, invariant 9), two islands have the same `hash()` at every tick. Within that:
the order in which inputs of one tick arrive does not matter, nor the order of adds before the first
advance, nor whether the island was restored from its codec at any tick, nor who read which member when.
NOT covered by the hash: names, `counters`, `recordOps`, `IslandMember.previous`, terrain requests and
hints, the Armed tier's schedule (derived), outcomes not yet written (a restored island's replicas are
sent the island). The same flight on other terrain data levels is another flight.

### 1.7 `mode: 'predict'` may and may not

May: everything a command or a control input causes, the SOI hand-over, the rebase, rails and Armed
transitions, `applyOp` of the server's operations. May not, and does not: destroy a part, collapse a leg,
break a joint, lose the crew, fail a chute, emit `touchdown` or `splash`, confirm a splashdown, put a
vessel to sleep. It receives each as an operation. 1,000 seeded runs: no threshold event in predict.

### 1.8 What the wire layer carries of it (docs/handoff/wire-protocol.md)

| Wire | Island |
|---|---|
| `IslandEnterMessage.state`, `.members`, `.tick` | `island.encode()` (inflate before `decodeIsland`), member ids in slot order, `island.tick` |
| `IslandOpMessage.body`, `.checksum`, `.tick` | `AppliedOp` of `AdvanceReport.ops` / `InputReceipt.report.ops` with `recordOps` set; `outcome` at most once per member per control tick; `pose` in its canonical form |
| `IslandKeyMessage` / `IslandDeltaMessage` (pose by slot) | `stateOf(id)` and the member vessel's `q`, `w` (through `member(id)`: an Armed member is evaluated) |
| `InputSample` | `applyInput({ kind: 'controls', tick: applyTick, ... })`; `InputReceipt.appliedTick` is `InputAck` |
| `WireCommand` of the seat | `applyInput({ kind: 'command', ... })`; `CommandOutcome` |
| the SAS velocity reference | `applyInput({ kind: 'reference', ... })` |

**Open for netcode-client, plainly.** (1) A replica's and the server's `hash()` agree at CONTROL ticks
(`tick % 4 = 0`), not at every tick: a member has one `outcome` per control tick and the replica holds at
its limits for up to three steps before it. (2) `canonicalPoseOp` is a STATED duty of the sender with no
enforcement in code: it lives in `src/net/codec/messages.ts`, which `src/sim` may not import, so the island
applies the pose it is given; a sender that hands its own island the unquantised pose is not caught here.
Its test belongs with the sender.

Island codec: `FSPI`, u16 version (1, unchanged by this round), defsHash, island id, the body as one block
(tick, body, rate, merge tick, rails-warp flag, reference orbit, members with their mode, anchor, nascent
pairs, U5 pairs, capture slots, seats sorted by account, queued inputs in the canonical order), the names.

## 2. Decisions (each with its reason)

1-21 stand as in the history of this file. Since the fix round:

22. **The cycling keys reach a commanded vessel within `rules.claim.seatReach` (27 km) of the pilot's own**
    (the lead did not accept island members only), about the same body, in the island or outside it: the
    island forms about the one taken.
23. **Rails warp is not refused for debris in the air nearby**: shown by `far.test.ts` (a stage falling
    from 90 km: after a 60 s advance it is where 7,200 steps put it, to the bit, and has the same fate).
24. **The Reduced tier flies no ship.** `FarOptions.reduceUnhosted` is gone. A commandable vessel on rails
    is exact in vacuum; where its conic meets the air it WAITS at its entry state. About the body of its
    host's island it enters the island at that tick and flies on at full fidelity, unattended. About
    ANOTHER body (`World` has one island) it is HELD: it stands at the top of the air, at the state of its
    entry tick, shown there (`viewOfFar` mode 'integrated'), and flies on from that state when an island
    about that body takes it. **What a Practice player sees until session-switch**: a second ship left on
    a conic that enters an atmosphere about another body than the one they are flying about stops at
    140 km (the body's `simTop`), does not move, burn or land, and resumes its entry from there, at the
    time of the switch, when they take it with the cycling keys or lose their own. A ship on a surface
    rides its body; a ship in vacuum coasts exactly. session-switch's note must name the held ship.
25. A threshold outcome's operation carries the member, not a field per outcome (unchanged).
26, 27. The view's vessel state is the state about the body; a reference orbit is made lazily (unchanged).
28. **The armed margin is still judged at test ticks** (the swept test of 6.2), not at the instant of
    crossing: so the attended craft's flight is exactly the one it was. The schedule finds the ticks.
29. **A rails advance with Armed members ends at the tick of the island's hand-over** (their bounds are of
    one body) and the host asks again: `island.tick` says where it landed, as for every event.
30. **Inside the terrain gate a member is not Armed** (on rails, Full tier): the terrain work of the control
    tick is its, exactly as before; the gate is low (12.9 km on the Moon) for anything in orbit.
31. **A query goes over to the regime's surface linearly, not at an instant** (the pilot's descent sees no
    step), between 0.9 and 0.65 of the regime's altitude (`HAND_OVER_FROM`, `HAND_OVER_TO`: the two numbers
    of it that are not rules): the tenth above is the time the disc is requested and awaited in.
32. **Every member in the terrain regime has its disc**, debris too: its step meets the real ground beside
    a player's craft, on complete data. Outside an island debris meets the stable surface (the Reduced
    tier removes a piece at the ground whatever it does there).

## 3. How to run and verify

- `node tools/dev/heavy.mjs --class=cpu -- npm run test:mission`: 35 of 39 at `d534fd6218d2189d`, 596,915
  steps, 92 s (red: the four comparisons with recordings, request island-core-6).
- `node tools/dev/heavy.mjs --class=cpu -- npx vitest run src/sim src/pilot tests/unit/sim-island
  tests/unit/sim-world tests/unit/sim-vessel`: 444 of 444, 50 s.
- The proofs of the golden: `npx tsx tools/sim/vesselRecord.ts --compare <before> <after>` (every vessel at
  the guard's 400 control ticks), `npx tsx tools/dev/record-mission-baseline.ts --exact
  tests/mission/rebaseline/2026-11-30-final.json --reference tests/mission/rebaseline/2026-11-25-reduced-after.json`,
  and `npx tsx tools/sim/hashParts.ts` (what the golden is made of, part by part).
- The Armed tier's cost: `node tools/dev/heavy.mjs --class=cpu -- npx tsx tools/sim/armedCost.ts 100 1000 10000`.
- The read-out at its hand-over: `node tools/dev/heavy.mjs --class=cpu -- npx tsx tools/sim/readoutHandOver.ts`;
  the envelope: `npx tsx tools/dev/record-mission-baseline.ts --envelope tests/mission/rebaseline/2026-11-30-stable-after.json
  --controls tests/mission/controls-v1.json [--reference tests/mission/rebaseline/2026-11-30-readout-after.json]`.
- `npx vitest run tools/dev/boundaries.test.ts`; `node tools/dev/check-stubs.mjs`.

## 4. The brief's acceptance lines

| Line | Result |
|---|---|
| An island of one equals `stepVessel` on the tick-grid World bit for bit; debris by fate | **Met for the six fixtures, and for the attended craft up to eed7f024d2b5831e** (400 of 400 guard samples); the read-out rule then moved the flight as decided: the whole guard is re-recorded (section 6) |
| A counter proves it never takes the sub-stepped path where v1 would not | **Met** on the mission (0) |
| Two craft 20 m apart, low orbit and 30 AU, across the pair-regime boundary: under 0.1 mm/s, same tick | **Met**: 3.5e-10 m/s, 4.3e-28 m/s |
| Island codec: checkpoint at a staging tick, a U5 pair, an occupied slot: 6,000 steps; replay of an input list | **Met**; restored at every tick with several seats; with Armed members (`armed.test.ts`) |
| SimSnapshot from the view equals the wave-3 World's on 200 recorded states | **Met** but for the `patches` block of 12 states of `qa-translunar` (the three-period encounter search, stated in the test) |
| `npm run test:mission` on the shrunk World under 5 minutes, zero incomplete terrain queries | **35 of 39**, 92 s, every gate of the flight met, 0 incomplete queries; red: the four comparisons with recordings of the flight before the read-out rule (request island-core-6) |
| World is under 500 lines and contains no physics | **Met**: 497 lines |
| An island crossing an SOI boundary keeps relative positions to 1 um, an Armed member included | **Met**: 1.5e-11 m; a pair in the contact regime 3e-12 m |
| Two vessels 100 m apart at 30 AU: under 1 mm/s over 10 minutes | **Met**: 8.8e-14 m/s |
| A two-island merge is independent of arrival order | **Met**, at 1 AU and 30 AU too |
| Predict mode: 1,000 seeded runs | **Met**; with the operations a replica is the server at every control tick |
| Measured: step cost per regime; armed-tier cost | 2.5-3.5 us per vessel step; **Armed: 4.1** |
| Measured: snapshot of 64 vessels, cut 10 (1.0 ms) | 0.45 ms (5-part vessels), 0.62 ms (42-part) |
| Measured: island codec | section 0.1, last row |

### 4.1 The Armed tier (ARCHITECTURE 6.2: under 0.1 us per second)

`tools/sim/armedCost.ts`: capsules on one 400 km orbit in a train 400 m apart, nobody aboard; 600 s of
island time; taken with other agents' jobs running (PACKAGE_RULES 16): provisional.

| Coasting members | One island, stepped every tick: us per STEP, in all | us per member-second | The same members as islands of 64 (the vessel budget), by rails advances: us per member-second | One member's conic change | A craft burning 20 s beside them |
|---|---|---|---|---|---|
| 100 | 0.23 | 0.278 (the island's own step: 28 us a second whatever it holds) | 0.015 | 0.19 ms | 0.09 ms per second |
| 1,000 | 0.25 | **0.030** | **0.009** | 1.1 ms | under 0.1 ms per second |
| 10,000 | 0.90 | **0.011** | **0.006** | 19.7 ms | 1.6 ms per second |

It was 0.19-0.20 us per member per TICK (24 us per member-second) with a quadratic pair test. A step of an
island of one attended craft on rails costs 3.6 us (430 us a second); an Armed member 0.03 us a second at
1,000. What is left per member is the sweep (2 in 600 s: every free member evaluated once and hashed into
a grid, about 3 us per member per sweep) and nothing per tick. One conic change is one screen against the
others (2 us per member: 20 ms at 10,000, the size ARCHITECTURE 6.3 gives conjunction screening). The
wake-ups (`armed.test.ts`, each against the rule evaluated on every pair at every test tick): a converging
cluster of sixteen over ten minutes (no miss, none without a reason, under 40,000 evaluations where every
pair at every test tick is 720,000); atmosphere entry at 140 km by steps and by a rails advance (the same
tick, the same state to 1e-6 m); a 300 m/s closer woken at the first test tick inside 800 m, 2.6 s before
the meeting, by steps and by an advance that was asked to pass it (it lands on that tick; before, a rails
advance carried Armed members through margins unseen); a neighbour that ignites and two that end their
burns in one tick; a periapsis under the Moon's ground (the advance lands at the gate, then at the ground);
reads change nothing; restore at a tick; 300 in a train: 1,200 steps, 2 sweeps, no member placed.
Limits: section 7.

### 4.2 The hand-over to the regime's surface (`tools/sim/readoutHandOver.ts`, the lunar descent of the mission)

The craft comes through 0.9 H = 1,800 m of radar altitude at -37.9 m/s. The read-out at the two pilot ticks
about it: 1,800.87 m then 1,799.55 m, 0.0333 s apart: 1.32 m, of which the craft's own descent is 1.26 m.
What the read-out changes by per pilot tick BEYOND the craft's vertical motion (the ground passing under it):

| Radar altitude | Pilot ticks | Largest, m per tick | Mean, m per tick |
|---|---|---|---|
| 1,800-7,200 m: the stable surface | 3,138 | 0.42 | 0.10 |
| **1,300-1,800 m: the hand-over** | 394 | **0.90** | 0.18 |
| 450-1,300 m: the regime's surface | 951 | 3.36 (crater rims) | 0.33 |

No step: the hand-over is quieter than the ground the pilot flies over below it.

## 5. What is left

1. **The recordings of the flight** are the lead's to make again (request island-core-6): the whole
   trajectory guard and the four QA scenarios after the lunar descent.
2. **The Albatross's departure**: solar-system-sim's pilot (request island-core-4). Under the manoeuvre hold
   a 35-minute burn centred on its node ignites 70 degrees of arc before it: the held direction points far
   below the horizon, the ship comes down from 200 km under the top of the air (140 km) and its quads and
   its habitat, the command part, burn off (`partDestroyed` overheat at T+348 s; then "Every command part
   was lost"). The helm's authority is not involved. `tests/unit/sim-world/longBurn.test.ts` has both
   flights: the same burn with the node at ignition is whole, commanded and at 750 kN after 35 minutes.
3. **The docking instrument, `Readouts.docking`**: with contact-docking (null for every target).
4. **Rule fields**: the pose bounds, `SOI_RECHECK_TIME`, the reference
   settle limits, the watch fractions and `REDUCED_DT` are still named constants (island-core-2 lists
   them; the test interval, the coast time, the reach acceleration and the reference offset are read from
   the rules now).
5. A `World`-level test of the held ship (decision 24) does not exist: the far set's and the view's are
   in `far.test.ts`.

## 6. The trajectory guard: the FINAL table for the records agent

Re-record the WHOLE guard ONCE from this tree (`d534fd6218d2189d`; request island-core-6), and capture the
four QA scenarios after the lunar descent again (`tools/sim/captureScenarios.ts`: qa-lunar-surface,
qa-trans-earth, qa-entry, qa-drogues).

**The attended craft.** Equal to the pinned guard at every sample up to the lunar descent (control tick
108,856, where the read-out rule first shows); from there on it is another flight (section 9: the touchdown
0.04 m and 0.008 s from the pinned flight's, the splashdown 2.98 km and 0.000 s). The flight has 214,903
control ticks (the pinned one 214,908), so the guard's last sample tick is no longer reached: the sample
ticks are chosen again. Against the pinned guard (2 s, 500 m) the unattended entries:

| Entry | Pinned | This tree | Difference | |
|---|---|---|---|---|
| Launch clamps (`samples[].firstShed`) | samples 7 to 11 (control ticks 2806, 3367, 3928, 4183, 4489) | differ by up to 8 / 5 / 17 ulp in r / v / q; and, with the sample ticks of the moved flight, the samples after control tick 155,990 | | **re-record**: it leaves the island 33 s after lift-off and rides its body by the orientation at the tick from there |
| Meridian M-1 | impact 938241980.933 (18.0380, -150.3334) | impact 938241981.033 (18.0378, -150.3340) | +0.100 s, 62.0 m | inside |
| Launch escape system with boost cover | impact 938242084.492 (17.7583, -149.3979) | impact 938242084.483 (17.7584, -149.3981) | -0.008 s, 18.2 m | inside |
| Lander adapter fairing panel 1 | impact 938242345.600 (17.8842, -149.8879) | impact 938242345.725 (17.8859, -149.8866) | +0.125 s, 240.3 m | inside |
| Lander adapter fairing panel 2 | impact 938242344.400 (17.8900, -149.9103) | impact 938242344.500 (17.8886, -149.9059) | +0.100 s, 493.8 m | inside |
| Lander adapter fairing panel 3 | impact 938242344.400 (17.9073, -149.9025) | impact 938242344.500 (17.9059, -149.8979) | +0.100 s, **511.9 m** | **outside: re-record** |
| Lander adapter fairing panel 4 | impact 938242345.692 (17.9046, -149.8783) | impact 938242345.867 (17.9025, -149.8785) | +0.175 s, 242.7 m | inside |
| Meridian M-3 | impact 938524721.107 (1.9787, -162.8733) on the Moon | impact 938524721.174 (1.9791, -162.8788) | +0.067 s, 167.5 m | inside (the ground ahead of its conic is found on the stable surface) |
| Heron ascent stage | burnedUp 938920328.533 (32.8545, -149.4602) | burnedUp 938920300.042 (34.9509, -150.7746) | **-28.492 s, 262,756 m** | **outside: re-record**. It stays in the Reduced tier from the top of the air on (b9f1e8d: it re-joined the island 20 ticks old before, and broke up there) |
| Lyra-A methalox ascent engine | burnedUp 938920333.183 (32.0770, -149.0889) | **no such fate** | | **remove the row**: it came into being only because the ascent stage broke up in the Full tier. 9 fates now, the guard has 10 |
| Kestrel apex cover | impact 938921043.833 (15.0383, -140.7675) | impact 938921042.067 (15.0554, -140.7959) | -1.767 s, **3,597.9 m** | **outside: re-record** (it comes off the capsule 3.5 km from where it did: the entry moved with the flight) |
| Survivors | Launch clamps (landed, Earth), Meridian M-2 (orbiting, Earth), Heron descent stage (landed, Moon) | the same three | | the test of the survivors is green |

(Times are universe seconds; latitude and longitude in degrees. The pieces shed before the lunar descent
are exactly where the flight before had them. `out/island-core/stable-vessels.json` holds every vessel at
the sample ticks; `tests/mission/rebaseline/2026-11-30-stable-after.json` the mission record.)

## 7. Known limits and notes

- An island has ONE body. `World` has ONE island (decision 24: the held ship).
- **The Armed tier's cost is per sweep, not nil**: every free member is evaluated once per sweep (half a
  radian of the tidal frequency at the lowest member: 280 s in low Earth orbit, hours on a translunar
  coast). A dense cluster in which every pair is near its margin examines its pairs between sweeps (a pair
  at rest just outside its margin: every few minutes); a member that crosses the population at kilometres a
  second is paired with everybody at each sweep. One conic change is O(members).
- **`World`'s own formation still reads every member at every control tick** (`linkedTo`, `reach`: one
  Kepler evaluation per Armed member, 0.25 us): the host's rule about its one pilot, which the directory's
  neighbour lists replace (7.3). A host that does not enumerate pays nothing.
- A rails advance looks ahead with the attitudes of its start: where an attended member turns or tracks
  during the advance, the tick of a wake-up may differ from stepping by the origin's offset from the centre
  of mass (metres on a margin of 200 m), never by a pass through a margin.
- The rule of invariant 12 holds where the regime's surface is within the hand-over of the stable one: ground
  that stands more than 0.9 x 2 km above the surface the pinned pyramid resolves would be met before the
  regime (the Moon's pinned band is 2,665 m; no such ground on the bodies shipped).
- A host that steps a member through the hand-over without awaiting `terrainPending` takes whatever is
  resident: its report says `incompleteTerrain` (the mission: 0).
- Outside an island debris meets the stable surface, not the real ground: the Reduced tier and the ground
  ahead of a conic (the M-3 hits the Moon 167 m and 0.07 s from where the fine surface put it).
- An explosion in the tick of a hand-over OUT of the star's sphere is tagged with the star but its position
  was an offset from a reference orbit that is gone: it is shown about the star's centre.
- A waiting vessel stands at its entry state until its host takes it; `FarSet.nextRunTick` lets a rails
  advance land there. The floor of a body without a surface, the rebase triggers and formation are looked
  at every 4 ticks. `hash()` is not for the step path.

## 8. Requests

- `island-core-1`, `lead-12`, `solar-system-sim-1`, `solar-system-sim-4`, `fleet-data-5`, `fleet-data-7`: resolved.
- `island-core-2`: the lead's files resolved; the wire carries `outcome`, `pose` and the velocity reference (protocol 3).
- `island-core-3` (terrain): resolved by solar-system-sim (`stableHeightAt`); taken for recorded read-outs.
- **`island-core-4`** (open, solar-system-sim's transfer pilot): the Albatross's departure burn (5.2).
- `island-core-5`: decided by the lead and built (invariant 12; `rules.claim.seatReach`).
- **`island-core-6`** (open, the lead's records agent): the whole trajectory guard and four QA scenarios, once, from this tree.

## 9. The golden's history through this package

| Golden | Since | Why | Proof |
|---|---|---|---|
| `72c0893583aa427d` | the tighten step | | |
| `f6efbe54f52a40de` | 91119ab | the Armed tier: coasting debris is not stepped | 400 of 400 attended samples; 17 of 17 milestones EXACT |
| `f0c0855ea40d8c59` | 2e23f69 | formation by the join distance | 400 of 400; 17 of 17 EXACT; the table of every unattended piece |
| `27dd19a26303c181` | b9f1e8d | a Reduced piece at the tick; debris only | 400 of 400; 17 of 17 but `LUNAR_ORBIT.data.radarAltitude` (finding 16) |
| `eed7f024d2b5831e` | 5c9b853 | the Armed tier as events | below |
| `dc750893aa3070a2` | 96f5a9d | the altitude read-out is a function of state (the lead's decision) | the ENVELOPE, below |
| **`d534fd6218d2189d`** | the commit of this file | no query of a step depends on the terrain cache (the lead's second decision) | the ENVELOPE, below |

**`eed7f024d2b5831e`**, the fourth re-baseline of this package (MIGRATION_V2 principle 5). Proof, flight against flight
(`out/island-core/reduced-vessels-after.json` against `events-vessels-after.json` and `final-vessels.json`):
**EVERY vessel, attended and unattended, is exactly equal at all 400 guard samples** (body, r, v, q, mass:
0 samples differ for each of the 13 vessels), **all 9 fates are equal to 0.000 s and 0.000 m**, the
mission record is EXACT in 17 of 17 milestones, steps (596,933), rails advances (65,670) and the end tick
are equal. Of the parts the hash is made of (`tools/sim/hashParts.ts`, run on 306d32f and on this tree:
the clock, every vessel's whole state, the plan, the milestones, the fates) ONE differs: the sun sample of
the Meridian M-2, the stage that reaches the parking orbit with the craft and is an Armed member of the
island through the rails warp there. A rails advance no longer samples an Armed member at its landing
tick: its sample is that of the last whole second, a function of the tick (invariant 9). The M-2 leaves
the island with it and keeps it for the rest of the flight. Unchanged through 770a9cb and ecfff72 (400 of
400 for the attended craft, hash and steps equal).

## 10. For the next packages

- **universe-directory**. An Armed member costs nothing per tick but is read through the island (1.2). A
  rails advance may land before the tick asked for (a wake-up, the hand-over): ask again. `nextEvent` has
  the kind 'wake'. Formation is yours: do not call `linkedTo` / `members` at every control tick on a large
  island (7). `FarSet.receive` takes a member held on its body, any member in vacuum, and DEBRIS in the
  air; it refuses a free ship in the air. A ship whose conic meets the air waits (`FarSink.needsRun`,
  `nextRunTick`): give it an island about its body at that tick; set `protect` for every vessel a session
  targets, has selected, is docked to or owns a seat or session on. Above `rules.docking.islandVesselBudget`
  an island dilates; the Armed tier is measured to 10,000 in one.
- **netcode-client**. 1.4, 1.7, 1.8: apply the operations of a step after the replica's own step of that
  tick; the hashes agree at CONTROL ticks; `outcome` at most once per member per control tick, the latest
  replaces the earlier; `pose` in its canonical form on both sides; skip an operation the replica's own
  step reported. An Armed member needs no pose stream: its conic is its state.
- **server-persistence**. `island.encode()` is `island_ckpt.state` (version 1, unchanged; it brings the
  Armed members to the tick). The journal is the sequence of calls of 1.6 with the LANDING tick of every
  rails advance (invariant 9). Outcomes not yet written at a checkpoint between two control ticks are not
  state: after a recovery the replicas are sent the island. `hash()` off the step path.
- **contact-docking**. `PairHook` and `SubstepRun` see only members that are not Armed (a pair inside a
  margin is in the Full tier by then); `IslandOp` gains `merge`, `capture`, `release`; a collision's
  outcomes are `outcome` operations under the same bound; the docking instrument (5.3) shares one envelope
  measurement with the capture test (`targetGeometry` of `src/sim/view/target.ts`, `linkRoll`).
- **session-switch**. `World` is the model of a host; `Presenter` takes a `PresentedHost`, `PilotSeat` a
  `SeatHost`, `FramePacer` a `PacedClock`. Name the held ship of decision 24 in the note; the seat reach
  (decision 22) becomes the universe's rule.

**`dc750893aa3070a2`**, the fifth: a change of the FLIGHT, decided by the lead (island-core-5). The scripted
pilot flies its lunar descent on the radar altitude, and above 2 km that is now measured to the stable
surface. Everything up to and including `LUNAR_ORBIT` is exactly the flight before (9 of 17 milestones equal
in every field; every vessel equal at every sample before control tick 108,856). What moved, against the
flight before:

| Milestone | Time | Place | |
|---|---|---|---|
| LUNAR_TOUCHDOWN | +0.008 s | 0.05 m | 0.023 kg less on board |
| LUNAR_LIFTOFF | 0.000 s | 0.07 m | |
| MOON_SOI_EXIT | +0.24 s | 22 m | |
| EARTH_PERIGEE_TARGETED | +0.23 s | 77 m | |
| ENTRY_INTERFACE | +0.20 s | 450 m | |
| DROGUE_DEPLOY, MAIN_DEPLOY | -0.03 s, -0.07 s | 1,407 m | |
| SPLASHDOWN | +0.21 s | 1,407 m | |

The ENVELOPE comparison of `tools/dev/mission-baseline.ts` (same body and situation; event time, da/a, e
and i inside twice the spread of the four control flights of `tests/mission/controls-v1.json`): against
the flight before as the reference, **17 of 17 inside** (the largest: 0.24 s where 343 s are allowed). Against
the v1 baseline, **16 of 17 inside; STAGE_SEP_1 is outside by 0.042 s where 0.033 s is allowed**: that is
not of this change (nothing before the lunar orbit moved) and is in every record of this package since
before its first re-baseline (`tests/mission/rebaseline/2026-11-24-armed-before.json`, golden
72c0893583aa427d: the same 0.042 s): a finding for the lead about the baseline, not about this flight.
Every gate of `npm run test:mission` passes (the touchdown and the splashdown within theirs, 0 incomplete
terrain queries). The read-outs reproduce: three flights instrumented differently (`readoutHandOver.ts`,
`vesselRecord.ts`, `record-mission-baseline.ts`) have this hash, and two records of them are bit-equal in
all 574 data fields of the 17 milestones (`LUNAR_ORBIT.data.radarAltitude` 104688.15925073893 m; the
touchdown at 938534854.625, altitude -1902.3888862414751 m, latitude 0.6614882018027463).

**`d534fd6218d2189d`**, the sixth: the STEP's own queries follow the rule too (`contactBroadphase`,
`needsIntegration`), the hand-over is at 0.9 to 0.65 of the regime's altitude, every member in the regime
has its disc, the events of a conic and the far set take the stable surface. A change of the flight, decided
by the lead. Everything up to and including `LUNAR_ORBIT` is again exactly the flight before (9 of 17
milestones equal in every field); the attended craft differs from control tick 123,445 on (170 of 399
samples). What moved, against `dc750893aa3070a2`:

| Milestone | Time | Place | |
|---|---|---|---|
| LUNAR_TOUCHDOWN | 0.000 s | 0.02 m | 0.026 kg less on board |
| LUNAR_LIFTOFF | 0.000 s | 0.02 m | |
| MOON_SOI_EXIT | -0.025 s | 0.95 m | |
| EARTH_PERIGEE_TARGETED | -0.033 s | 3.7 m | |
| ENTRY_INTERFACE | -0.058 s | 193 m | |
| DROGUE_DEPLOY, MAIN_DEPLOY | -0.20 s, -0.17 s | 2,087 m, 2,091 m | |
| SPLASHDOWN | -0.21 s | 2,091 m | |

ENVELOPE against the flight before as the reference: **17 of 17 inside**. Against the v1 baseline: 16 of 17,
STAGE_SEP_1 as before (0.042 s where 0.033 s is allowed, in every record since before this package: the
lead's records agent audits it). Every gate of `npm run test:mission` passes, 0 incomplete terrain
queries. Three differently instrumented flights (`readoutHandOver.ts`, `vesselRecord.ts`,
`record-mission-baseline.ts`) have this hash; two records of them are bit-equal in all 574 data fields of
the 17 milestones (`LUNAR_ORBIT.data.radarAltitude` 104688.15925073893 m; the touchdown at 938534854.625,
altitude -1902.3891967297532 m). And the hash does not depend on the cache: `residency.test.ts`.
