# universe-directory: hand-off (RUNNING STATE, kept current; a successor continues from section 1)

Package: the rules of the shared universe as pure, headless TypeScript (ARCHITECTURE 5, 6.1, 6.2, 9.3, 9.4,
15.5, 28.2). Brief: `docs/WORK_PACKAGES_V2.json`, id `universe-directory`, with its three LEAD NOTES and the
lead's facts of 2026-11-24 to 30 (the island's tiers, protocol 3, the launch queue and the seat, 25 pads,
the held ship, the lost distance, the top of the elevation range).

## 0. Where the work stands (second builder; last commit of `git log --oneline -- src/universe src/session`)

| Scope item | State | Evidence |
|---|---|---|
| A. Directory: records, worldline rows, tombstones and lineage, holder and epoch, hand-over as an in-memory flip written ahead, per-body passive index | BUILT. Memory per passive vessel: 731 B measured against "about 0.5 kB", NOT MET (remark (e) is open) | `src/universe/core.ts`, `records.ts`, `lineage.ts`, `islands.ts`; rule tests and the fuzzer |
| B. Clocks | BUILT | `tests/universe/clocks.test.ts` 12 |
| C. Rules U1-U19, U8b | BUILT at the directory level; first-touch DETECTION is contact-docking's (the commit path exists) | `rules-u1-u5` 20, `rules-u6-u11` 25, `rules-u12-u19` 16; the fuzzer |
| D. Forecast chains and screening | BUILT and measured (section 5) | `src/sim/orbit/conjunction/conjunction.test.ts` 11 |
| **E. Island lifecycle on REAL islands, the scheduler interface, lagCap / tau / the acceptance window, every input acknowledged** | **BUILT**: `src/universe/scheduler.ts`, `src/universe/host.ts` (`UniverseHost`, `replayJournal`). NOT built of E: migration by value between WORKERS (the host moves vessels by value between islands and far sets; the codec round trip of a whole island is island-core's), deterministic fragment merging above the budget (contact-docking makes the fragments) | `tests/universe/host.test.ts` 8, `adversarial-islands.test.ts` 6 |
| F. Pads, the visible launch queue, expiry with the pressure rule | BUILT (first builder) | `pads.test.ts` 18, `expiry.test.ts` 10 |
| F. Objectives observer | PARTLY: the objectives of a `LocalSession` are `MissionWatch` of src/sim/world attached to the pilot's craft, and the session keeps another craft's crew loss from failing them (`LocalUniverseSession.heard`; tested). A standalone observer in `src/universe` for a server (objectives attached to a craft id, fed by `HostListener.events`) is NOT built | `tests/unit/session/heldShip.test.ts` |
| F. UniverseHost's typed MESSAGES of net.ts | NOT BUILT. The host hands out the facts each is made of (`HostListener`); nothing assembles `clock`, `islandEnter`, `islandOp`, `islandKey`, `islandDelta`, `inputAck`, `relevantFull` / `relevantDelta`, the census documents, `conjunctions`, `event`, `spawnQueued`, `seatResult`, `pads`, `ships`, `prompts`, `notice` | section 1.F |
| **G. LocalSession beside World, `createLocalSession`, the mission on it** | **BUILT and the mission is the guard's flight to the bit.** NOT built of G: `FlightSession.universe` (`UniverseCommands`), `.stores` (`ClientStores`), `.planning` (`PlanningService`), and `debug.setVesselState` / `debug.setUt` (they throw with a sentence; `setResource` works) | `tests/unit/session/mission.test.ts` 7, `local.test.ts` 2, `heldShip.test.ts` 2 |
| The model-based fuzzer | GREEN on directory records (10,000 sequences); the lane on real islands (remark (d)) is NOT built | `tests/universe/fuzz.test.ts` |
| Adversarial cases of 28.2 | section 6 | |
| Lead remarks (a)-(f) | (a) NOT built; (b) partly (section 6); (c) NOT done; (d) NOT done; (e) NOT done; (f) D15 fixed (nothing is removed before its 60 s), the other decisions' numbers NOT audited | section 1.R |

**Suites at the last commit.** `npx vitest run tests/universe src/sim/orbit/conjunction`: 131 of 131 (11 files, 66 s with the fuzzer). `npx vitest run tests/unit/session`: 11 of 11 (the mission 67 s, the two comparisons 20 s, the held ship 1 s). `npm run typecheck:paths -- src/universe src/session src/core/contracts/universe.ts tests/universe tests/unit/session`: OK. `npx vitest run tools/dev/boundaries.test.ts`: 93 of 93. The whole set in one run at 73b33ce (with island-core's d54541a in the tree): 235 of 235 in 15 files, 70 s. NOT RUN by this builder: `npm run test:mission` (World's own flight; nothing of src/sim was touched by this package).

**The acceptance line "the lunar-direct mission flown on createLocalSession equals the mission on World"**: `tests/unit/session/mission.test.ts`, one flight of 67 s on the real tiles: `done`, every milestone, 0 incomplete terrain queries, 214,903 control ticks, 596,915 steps, 65,670 rails advances and the end tick of the guard (recorded at 7790f70), the attended craft bit-identical at all 400 samples, the launch clamps bit-identical, 9 fates and 3 survivors as recorded, and THE SESSION HASH IS THE GOLDEN ONE, `d534fd6218d2189d`. The gates of 31.1 themselves (max-q, touchdown speeds, the recovery zone, ...) are asserted by `tests/mission` on the session of `createSession`; here they follow from the flight being the same flight to the bit and are not asserted again. **Journal replay from a checkpoint**: `local.test.ts` (the pilot's island from 100 s into the ascent to the parking orbit: 40,000+ ticks, stage separations, the pilot's controls and commands, rails landings: the same hash), `host.test.ts` (timer-derived inputs of U16), `adversarial-islands.test.ts` (reservation results).

## 1. Exactly what is next (in this order)

### 1.G What is left of LocalSession (`src/session/local.ts`)

1. **`debug.setVesselState` and `debug.setUt`** throw. They are a teleport and a time jump of vessels the directory holds: the row, the island record's body and the live clock's mapping must move with the vessel. The path: for a vessel of the far set, take it (`FarSet.take`), set its state, `far.add`, `u.setState` on its row and `u.chains.delete`; for a member of an island about the same body, `remove` / set / `add` through the host (journal rows); for the pilot's own vessel to ANOTHER body the island must be made anew (`Universe.split` cannot move the last vessel: the directory needs "re-open the island of a seat about another body", which does not exist). `setUt`: `ManualTime` cannot go back; forward it is `FarSet.shiftClock`, a new island at the tick with the members re-made, and the live clock re-anchored (`reanchor`). Until then the sim-world suites that use the two mutators stay on `createSession`. **session-switch cannot delete World before this is built.**
2. **`FlightSession.universe`**: `spawn` (assemble the vehicle on the pad as `placeStart` does, `host.enter(..., { seated: true })`, `detach` the present seat, `attach`; it answers at once: Practice has its own pads and never queues), `cancelSpawn` (resolves `{ ok: false, reason }`: nothing waits), `attach` (`takeVessel` for a craft of the roster with command), `detach` (`u.leave`), `subscribe`, `rename`, `abandon` (`u.abandon`).
3. **`FlightSession.stores`**: `launchQueue` always null, `link` `{ state: 'local' }`, `rules`, `pads` (`u.padStates(site)`), `census` (a `CensusEntry` per row: `rowOf`, `chainOf` patches with their conics, `expiryOf`, `limitTickFor`, `chainHorizon`), `ships` (rows of the account with the vessel's own figures), and the stores that are empty in a universe of one (roster, feed, prompts, presence, assembly until contact-docking).
4. **`FlightSession.planning`**: the in-process `PlanningService` over `Planning` and `src/sim/orbit` / `src/sim/nav`.
5. **The modules of src/sim/world that take a `World`** (`MissionWatch`, `Debris`, `WarpLadder.refreshFor` / `dueReason`, `makeCommands`, `sessionStateHash`) are handed the session through ONE cast (`asWorld` in local.ts): they read public members only, and `LocalUniverseSession` has each of them. When World is deleted they must take an interface, or move into src/session (session-switch).
6. **The snapshot shows one island and the far set** (`Presenter` reads `PresentedHost.island` and `.far`): a ship of the pilot's that flies in ANOTHER island (the held ship of lead item 4) is stepped, bounds the warp by name and is in the directory, but it is NOT in `SimSnapshot.vessels` while it is there. `Presenter` is island-core's: it needs a host that can name several islands.
7. `takeVessel` onto a vessel nobody can be seated in (the directory seats an account only in a craft of its own with command, U8b): the session follows it without a seat. On the way there the seat ends by `Universe.leave` (U16: an explicit leave closes the throttle), where World moved the seat silently; no flight of the mission does this.

### 1.F The observer and the messages

- `src/universe/objectives.ts`: a milestone observer for a server: `MilestoneEvaluator` (src/sim/world/milestones.ts) attached to ONE craft id, fed by `HostListener.events` and by the island's member at control ticks; it follows the craft through docking lineage; another craft's `crewLost` never reaches it (the rule `LocalUniverseSession.heard` already has).
- `UniverseHost` messages: one function per message over the host's state, keys exact (net.ts): `islandEnter` from `host.checkpoint(id)` and `island.members`; `islandOp` from `AdvanceReport.ops` (`AppliedOp.tick`, `.vesselId`, `wireBodyOf(op)`, `.checksum`; set `HostOptions.recordOps`; `HostedIsland.opSeq` is the per-island sequence); `inputAck` from `HostListener.inputApplied` (stamped ranges and late entries); `clock` from `clockState` (clock.ts) with `rejoinOffer` / `viewOf` offers; `relevantFull` / `relevantDelta` and the census documents from the rows; `event` with `provisional` = the batch of its tick is not durable yet (`storage.durableSeq` against `u.flush()`'s sequence); `spawnQueued`, `seatResult`, `pads`, `prompts`, `notice` from the effects of the same names. The wire moved to protocol 4 under this builder (`IslandOpMessage.vesselId`, `rebase.tick`): nothing of src/universe names a wire type yet, so nothing had to follow.

### 1.R The lead's remarks, as they stand

- (a) **mutation check: NOT built.** The seam: a `disabled: Set<string>` on `UniverseCore` read at each rule's one decisive line (U1 `setState`'s throw; U2 `solidWindow`'s limit; U3 `mayInteract`; U4 the `reservation !== null` refusal of `requestReservation`; U5 `materialise`; U6 `situation`'s cap; U7 `committedTick`'s stop window; U8 `jumpRefusal`; U8b the order of `seatPilot`; U9 the carry-limit check of `askAdvance`; U10 `screenClock`; U11 `mayLeave`; U12 nothing steps a passive row; U13 `fateDue`; U14 `chainOf`'s cap; U16 `socketLost`'s timers; U17 the lead cap of `planClock`; U18 `fallBehind`; U19 `noteOutage`; pads: `PadTimetable` overlap, `reservationHold`, the class rule of `usablePads`; expiry: each row of `sweep`), and a vitest file that runs each rule's own test with the rule off and expects it red.
- (b) section 6.
- (c) a churn at the staging rules' scale with the cap at the plateau so that the pressure rule engages: NOT written.
- (d) the fuzzer's lane on real islands: `tests/universe/hostRig.ts` is the rig for it (real vessels, the executor); NOT written; the invariant "no vessel solid for a clock while overlapping one that was there first" NOT added; denials are still rare in the directory-level fuzzer.
- (e) memory, 731 B per passive row: NOT touched.
- (f) D15 is fixed (see the decision). NOT audited: whether every other number among D1-D19 is a `UniverseRules` field. Known literals: the 60 s "says so in `limitedBy`" window of D5 (`ticksOf(60)` in clockPlan.ts), the one-day windows of the fate and screening look-ahead (`ticksOf(86400)` in fates.ts, clockPlan.ts), `MAX_REVOLUTIONS` 2048 of the conjunction chain, the 45 s slack of the fuzzer's U5 check; and the five numbers of `SchedulerRules` (request universe-directory-2).

### 1.L Known gaps of the host (each small, none hidden)

- `mergePass` decides a merge when a member of one island is already inside the join distance of the other, at the later of the two ticks; it does not predict the approach (7.3 "driven by predicted approach").
- The neighbour list scans every passive row about the island's body every `neighbourRefresh` (10 s of the island's clock): no spatial hash; measured only at the tests' sizes.
- A vessel that leaves an island for another clock while it is being integrated (a fork during a burn) goes through the far set, which puts a free vessel on rails: it is integrated again in the new island only when the island's own rule says so.
- `JournalRow` of kind `add` holds the vessel BY VALUE as an in-memory clone: server-persistence encodes it with the vessel codec (`encodeVessel`) when it stores the row.
- `HostOptions.materialise` (the stored vessel of a row the host holds nothing of) is the seam for a universe restored from its store: nothing calls it in the tests but the admission path.
- A passive piece of the pilot's own that comes back inside the join distance re-enters the island as an ADMITTED COPY (U4), where World took it back as a member: with no first-touch detection (contact-docking) it stays a copy; it is stepped like any member, and it goes back to the far set with the state the island gave it.
- A Reduced piece is absorbed, and a passive vessel admitted, only while the directory's row agrees with the far set: for the tick or two between a debris piece's entry into the air (the far set's own event) and the directory's fate timer for the same horizon the row is still `passive` past its horizon, and an island that reached it then would be refused (`Fate pending`).

## 2. Files and public API

| Path | What |
|---|---|
| `src/core/contracts/universe.ts` | Injected time (`UniverseTimeSource`), the write-ahead store (`UniverseStorage`, `DirectoryWrite`, `VesselRow`, `WorldlineRow`, `JournalRow`), the closed form of a clock (`clockTickAt`, `clockUpMsAt`), the scheduler's types (`StepBudget`, `IslandPlan`, `InputAcceptance`, `Lane`) |
| `src/sim/orbit/conjunction/` | `createChain`, `extendChain` (lazy, capped), `chainStateAt`, `chainHorizon`, `orbitClearForEver`; `conicMinima`; `orbitApproaches`, `screenChain`, `chainDistanceAt`, `inPhaseTick` |
| `src/universe/universe.ts` | `class Universe extends UniverseCore`: the one object a host drives (below) |
| `src/universe/core.ts` | State and plumbing: rows, clocks, islands, accounts, pilots, chains, the passive index (`shells`, `wanderers`), timers on up-time (`arm`, `run`, `nextDueUpMs`), `effects` / `drainEffects`, `write` / `flush` |
| `src/universe/records.ts` | `VesselRec`, `ClockRec`, `IslandRec`, `AccountRec`, `PilotRec`, `PadRec`, `QueueEntry`, `Effect`, `TimeAnswer`, `VehicleFacts` |
| `src/universe/clock.ts`, `clockPlan.ts` | Schedule and committed tick (U7); `planClock`, `onClockStop`, `mayLeave` (U11), `forkVessel`, `moveVesselToClock`, `rebind`, `settle`, `cohortClock` |
| `src/universe/solid.ts` | `solidWindow`, `isSolidFor` (U2), `mayInteract` (U3), `carryLimit` (5.2), `viewOf` (5.4) |
| `src/universe/claims.ts` | `admit`, `beginReservation`, `requestReservation`, `commit`, `releaseCopy`, `tickClaims` (U4); `beginClearing`, `tickClearing` (U5) |
| `src/universe/islands.ts` | `openIsland`, `reportIsland`, `handOver`, `toPassive`, `decideMerge`, `completeMerge`, `splitIsland`, `fenceIsland` |
| `src/universe/timeRules.ts` | `timeRequest` (setRate, warpTo, jumpToTick, jumpToClock, hold, link, unlink, follow, meet, reply, askAdvance), `jumpRefusal`, `planChainedJump` |
| `src/universe/sessions.ts` | `connect`, `socketLost`, `socketBack`, `endSeat`, `seatPilot` (U8b), `takeSeat`, `leaveOutcome` |
| `src/universe/fates.ts` | `watchFate`, `fateDue`, `startFate`, `repaceFrom` (U13, the pacing clock) |
| `src/universe/screening.ts` | `screenVessel`, `screenClock`, `rescreenAgainst` (U10) |
| `src/universe/behind.ts` | `fallBehind`, `holdsAgain`, `rejoinOffer`, `rejoin` (U18) |
| `src/universe/pads.ts`, `timetable.ts` | `spawn`, `cancelSpawn`, `flownTo`, `padCleared`, `padStates`, `queuePlan`, `plannedFree`, `earliestCohortSlot`, `liveWait`, `rangeSafety`, `recoverResting`, `withdrawPad`, `admitLaunch`; `PadTimetable` |
| `src/universe/expiry.ts` | `sweep`, `sweepDue`, `expiryOf`, `removeVessel`, `abandon`, `renew`, `noteOutage`, `slotsUsed`, `anchorCraft`, `capAllowsLaunch`, `isLost` |
| `src/universe/lineage.ts` | `bornInIsland`, `dock`, `undock` (ids of ARCHITECTURE 3) |
| `src/universe/memory.ts` | `ManualTime`, `MemoryStorage` |
| `src/universe/scheduler.ts` | `planIsland`, `planIslands` (`IslandPlan` per island from `StepBudget` and the host's `IslandFacts`), `laneOf`, `commitLagTicks`, `acceptInput` (`InputAcceptance`), `dilationOf`, `ownersInIsland` |
| `src/universe/host.ts` | `class UniverseHost`: real islands behind the effects; `replayJournal(deps, checkpointBytes, rows)`; `HostListener`, `HostFate`, `HostedIsland`, `SeatInput` |
| `src/session/local.ts` | `class LocalUniverseSession implements LocalSession` (and `PresentedHost`, `PacedClock`, `SeatHost`): the session over the in-process universe |
| `src/session/index.ts` | `createLocalSession(defs, scenarioId, { terrain, ids?, renderRoot? }) -> LocalUniverseSession` beside `createSession` (unchanged: it returns World); `diagnosticsOf` reads both |

`Universe` (every method is a rule module's function; after any call `drainEffects()` is what was decided
for the outside, in order, and `flush()` hands the write-ahead batch to the store):

```ts
new Universe({ defs, system, rules, time, storage, epochTick, terrainHeight?, craftIds? })
resume(liveTick, buildChanged); cohortClock(k); run(); nextDueUpMs(); drainEffects(); flush()
connect(accountId, callsign?, sessionId?); socketLost(id); socketBack(id); leave(id)
attach(accountId, vesselId, clockId?) -> SeatAnswer            // U8b
timeRequest(accountId, stampTick, TimeRequest) -> TimeAnswer   // U6-U11, U9, U17
noteInput(accountId, stampTick); setTarget(accountId, vesselId | null); abandon(accountId, craftId)
spawn(accountId, reqId, SpawnRequest, VehicleFacts) -> SpawnAnswer   // seated | queued | refused
cancelSpawn(accountId) -> boolean; flownTo(accountId); padCleared(vesselId, tick); padStates(siteId, facts?)
rangeSafety(vesselId, altitude, impact)
report(islandId, epoch, tick, VesselReport[], thresholdWatch?) -> boolean
admit(islandId, vesselId); beginReservation(islandId, vesselId); reserve(islandId, epoch, vesselId)
commit(islandId, epoch, vesselId); toPassive(vesselId)
decideMerge(a, b, mergeTick); completeMerge(a, b); split(islandId, vesselIds); fence(islandId)
born(islandId, BornVessel); dock(baseId, otherId); undock(assemblyId, Piece[], seatCraft?)
fallBehind(islandId, rate, why?); holdsAgain(islandId); rejoinOffer(accountId); rejoin(accountId)
addPassive(NewVessel, pacingClockId?); remove(vesselId, reason, now?)
sweepIfDue(); sweep(); noteOutage(fromWallMs, toWallMs)
```

`UniverseHost` (src/universe/host.ts; the tests' rig is `tests/universe/hostRig.ts`):

```ts
new UniverseHost({ universe, terrain, policy?, scheduler?, recordOps?, padDuties?, materialise? })
enter(vessel, bodyId, tick, clockId = 'live') -> VesselRec    // a vessel by value: a passive row and the vessel in the far set of its pacing clock
settle()                                                      // tell the directory what islands and far sets said, run its timers, carry out its effects
step(islandId) -> AdvanceReport | null                        // one tick: the island, the far set of its clock, the directory, formation at control ticks
advanceTo(islandId, tick) -> AdvanceReport | null             // a rails advance; island.tick says where it landed; the journal holds that tick
run({ upMs }, { maxSteps?, deferredTicks? }) -> IslandPlan[]  // the in-process executor: every island toward its plan; an island short of its due tick is behind (U18)
input(accountId, SeatInput, stampTick?) -> { acceptance, receipt, seq }   // 6.2: applied at the stamp or re-timed; acknowledged through listener.inputApplied
checkpoint(islandId) -> { bytes, journalIndex, tick }; journalOf(islandId, fromIndex?) -> JournalRow[]
journaled(islandId) -> Island                                 // the island with applyInput / settle / refreshMargins journaled (a session's seat and view hold this)
islands: Map<string, HostedIsland>; far(clockId) -> FarSet; farObject(vesselId); vesselOf(vesselId); islandOfMember(vesselId); orderOf(vesselId)
factsOf(islandId) -> IslandFacts; terrainPending() -> Promise<void> | null; form(hosted); mergePass(); report(hosted)
listener: HostListener   // events(source, events), advanced(islandId, report, rails), born, gone(HostFate), islandOpened, islandClosed, inputApplied, effect
clockDriver: (clockId, tick) => void   // the in-process owner of up-time moves it when an island of the clock has reached the tick
protect: (vessel) => boolean           // the host's own reasons to keep a vessel out of the Reduced tier
```

`LocalUniverseSession` beside the `LocalSession` contract: `directory: Universe`, `universeHost: UniverseHost`, `time: ManualTime`, `storage: MemoryStorage`, `island` (the pilot's, journaled), `far` (the live clock's), `addVessel(vessel, bodyId)` (a further craft of the session by value), `takeVessel(vessel)`, `debrisLog()`, `stats()`, `clearance(a, b)`. Host options and members added for it: `enter(..., { seated })`, `took(islandId, report)`, `tickFar(clockId, tick, rails)`, `retainJournal`, `HostOptions.ownerOf`, `HostFate.from`.

New on `Universe`: `admit(islandId, vesselId, measured?)`, `release(islandId, vesselId)`, `toReduced(vesselId)`, `reportReduced(vesselId, tick, state, coasting)`, `absorb(islandId, vesselId)`, `fateBegan(vesselId, tick)`, `recoverResting()`, `plan(budget, factsOf, scheduler?)`, `acceptInput(islandId, epoch, stampTick, islandTick, budget?)`. New effects: `reduced`, `paced`, `absorbed`. `UniverseCore.hostJournals`: set by a host; the directory then leaves the islands' journal to it.

`src/core/contracts/universe.ts` gained: `JournalRow.kind` (`input`, `step`, `advance`, `add`, `remove`, `settle`, `margins`, `clearing`), `SchedulerRules` with `DEFAULT_SCHEDULER_RULES`, `IslandFacts`, and on `IslandPlan`: `epoch`, `acceptanceTicks`, `overBudget`, a nullable `targetTick` / `limitTick` (the deferred lane has no schedule).

`Effect` (records.ts) is everything the directory hands out: `islandInput` (an `IslandInput` of
src/sim/island, stamped and journaled: reservation, timer, remove, mergeAt, rate, destruct, seat),
`admit`, `handover`, `islandOpen`, `islandClosed`, `clearing`, `clock`, `offer`, `notice`, `removed`,
`census`, `seat`, `prompt`, `padReleased`, `spawnQueued`, `seatResult`, `log`.

## 3. Decisions on the architecture's ambiguities

| # | Section | Decision | Why |
|---|---|---|---|
| D1 | 5.2 (closed form) | `clockTickAt` reads `tick0` before the anchor; the live clock is HELD in its resume window as rate 0 and re-anchored at the window's end with rate 1; cohort clocks are re-anchored with it | The formula of net.ts has no clamp; holding with rate 0 needs no change to the contract |
| D2 | U14 (chain end) | A closed patch is valid for the revolutions that were searched; a closed orbit that cannot reach air, ground (top of the elevation range) or a child's sphere is `clear` for ever: one patch, no search, no forecast row, no fate timer | "Infinite when the computed chain is a closed orbit clear of every surface and atmosphere" |
| D3 | U10 | Two patches about different bodies are sampled in the root frame over their overlap; landed objects are not screened against rails trajectories (a mover meets the ground at its own horizon, which stops its clock first) | The path and time filters need one central body |
| D4 | U2 (`limit` for a mixed vessel) | The limit is the minimum over owned craft whose owner is NOT the viewer or linked with the viewer; for an island: not among the parties of the pilots aboard its vessels | "Infinite for the viewer's own vessels, for party members' vessels": the conservative reading for an assembly of several owners |
| D5 | 5.2 (carry limit, "accepted") | A member has accepted the request in force when it made it, answered its prompt with yes, follows its author, or joined the clock by its own jump or attach. Idle or disconnected members are NOT among those who accepted. At 1x or below neither the carry limit nor the lead cap stops a clock (the lead does not grow); a clock within a minute of one says so in `limitedBy` | "Idleness, absence and disconnection count as acceptance only up to the carry limit" |
| D6 | U8 (the alternative) | The latest clean tick of a refused jump is `jumpArrivalLookahead + jumpAlternativeLead` before the encounter (40 s by default), not 10 s | 10 s before an encounter is itself refused by the arrival rule of the same paragraph (an approach inside Ra + Rb + 50 m within 30 s), so the chained "jump, pass, jump" could never be made. The alternative given is always a jump the directory accepts |
| D7 | U8 (who jumps) | A jump by the host of a private clock moves the clock: every vessel a pilot stays aboard of (the host's, bound members', followers') must pass the checks; guests who do not follow fork first; what the clock merely paced is re-paced (5.1). Anybody else's jump is a fork onto a private clock that then jumps | "A quiescent vessel (or a clock whose vessels are all quiescent)" |
| D8 | U9 | When the advance is granted the group's clock jumps to the visitor's tick and the visitor joins it as a guest; the deciders are the bound members and the host of a private clock | The purpose of the request is to be solid to the group |
| D9 | U5 (which admissions) | The exemption applies to a copy that was inside the join distance at the island's PREVIOUS report without being admitted (it has only now become solid); the later arrival of a pair is the one that became solid for that clock later in up-time (a passive vessel whose head the clock has just reached arrives "now") | U5 lists appearances; an approach from afar is admitted at the join distance and is not one |
| D10 | 5.1 / lead 2026-11-30 (the held ship) | What a PRIVATE clock merely paces (debris, a run of somebody else's or of nobody's craft) never limits its host and is re-paced when the clock ends, jumps or exceeds the physics warp. The host's OWN commandable craft flying unattended DO cap the host's rate at the physics warp; `limitedBy` names the craft, the body and the reason. A coasting unattended member goes passive where it is when its clock goes above the physics warp | Lead decision: every unattended commandable ship runs in its own island at full fidelity and bounds its owner's warp |
| D11 | 5.9 (the slot and the stay) | A spawn books `meanCycle` ticks; when the session flies to the craft the interval grows to the longest stay plus safing where the ticks after it are free; where another interval follows, the stay ends there (roll-back, never an overlap) | The formula `pads x horizon / cycle` needs slots of one cycle; "one timetable of non-overlapping tick intervals" needs the stay to end at the next interval |
| D12 | 5.9 (queue order) | A pad that frees serves the queue of ITS OWN class first, as the requests came, and the next smaller class only when that queue is empty | A heavy vehicle has nothing but the heavy pads |
| D13 | 5.9 (the estimate) | Planned: every vehicle now on a pad takes one `meanCycle` from its seat and no pad is planned free sooner than a `safingTime` from now; every launch ahead takes one `meanCycle`; by the queue's own order (`plannedFree`, `queuePlan`). `spawnQueued` is sent when the place changes or the estimated ready time moves by more than a `safingTime` | `pads.meanCycle` is the planning number of the timetable's quotes |
| D14 | 9.4 ("flown to") | The session has flown to its craft at its first input (`noteInput`) or an explicit `flownTo` | The directory sees nothing else of the menu |
| D15 | 7.4, 15.5 (fragments) | A fragment under `contact.fragmentMassLimit` without command lives `contact.fragmentLifetime` of SIMULATION wherever it is: the directory removes one that is older at the hand-over to passive (`fragmentExpired`, age from the craft's `joinedTick`), a younger one is kept, and the host of its pacing clock removes what it holds, in an island or outside, when its age passes the lifetime (`UniverseHost.fragments`; reason `expired`, told like every removal). CHANGED by the second builder (lead remark (f)): before, a fragment was removed the moment it would go passive, seconds after a player saw it come off | Both numbers are rules fields; World's rule, which the mission's fates are recorded with |
| D16 | 15.5 (pressure) | Under pressure an undocked craft of an account past its floor is removed in that sweep (reason `pressure`); a docked one becomes unowned-attached | "Until the count is back under the threshold" |
| D17 | 16 (take-over) | A second session of an account keeps the account's SEAT (one `PilotRec` per account) and drops the waiting launch request | "It is a new session and does not inherit the waiting request" |
| D18 | 15.5 / lead (lost) | `isLost` (the body system's `boundaryOf`) ends a flight: a passive vessel at the sweep, a flown one at its island's report, a cruising one when its clock is planned | Nothing else called `boundaryOf` |
| D19 | lead (ground) | Without a state-only surface from the host (`UniverseDeps.terrainHeight`, which must be the stable surface) every horizon uses the TOP of the body's declared elevation range | Conservative, and never a height query on a body that may not be loaded |
| D20 | 6.2 / lead 2026-11-24 (the fate of debris) | The fate of DEBRIS is flown in the Reduced tier of its pacing clock (status `reduced`, held by the directory, stepped by the host's far set, solid to the islands of that clock: `absorb`); the fate of a SHIP is an unattended run in an island of its own. Debris for the directory (`isDebrisRow`): no craft with command aboard and no pilot seated in it or targeting it. OWNERSHIP IS NOT CONSIDERED, as in island-core's `isDebris`, although the lead's sentence lists "owned": the mission's fates are recorded with island-core's rule | U13 says "an unattended run"; 6.2's table and the lead's decision say which tier |
| D21 | 7.2, 15.3 (the journal) | The journal of an island is the sequence of calls its HOST makes on it, written by the host alone in that order (`UniverseCore.hostJournals`); a directory without a host (a model run) writes its own decisions | The directory decides before the host's pending run of steps is written: two writers put the rows out of order |
| D22 | U4 (the copy) | An Armed copy is the vessel BY VALUE: the vessel itself for an island of the clock that paces it, a clone at the island's tick on the committed coast for an island of another clock. A denied or released copy goes back as it came (the vessel to the far set of its pacing clock; a clone is dropped) | "Islands on other clocks may hold copies of the same vessel at the same wall time" |
| D23 | 7.3 (formation) | Parting: a member that no longer hangs together with an attended member and has nothing pending or burning leaves (passive; Reduced when debris in the air; a ship in the air stays). Joining: objects of the island's clock by the island's own reach at every control tick; passive vessels of other clocks through a neighbour list made again every `SchedulerRules.neighbourRefresh`. A rails advance goes no further than the smallest reach time of what is not in the island | World's rule about its one pilot, for every island |
| D24 | 6.2, 7.3 (numbers without a rules field) | `SchedulerRules` of src/core/contracts/universe.ts: `lagTauDivisor` 20, `lagZeroTau` 4 s, `jitterControlTicks` 2, `neighbourRefresh` 10 s, `deferredSlice` 60 s. Request universe-directory-2 asks for them in `UniverseRules` | The architecture states them; the rules document does not hold them; no literal of them is in src/universe |
| D25 | U2, U4 (reserved before admission) | A vessel that is reserved by another clock when an island reaches the join distance is not admitted at all: no copy, no request, no denial. The pilot's offer by relation is then `viewOf`'s (label `inUse`) | U2: "passive, not reserved by another clock" |
| D26 | 6.1 (the merge tick) | Two islands of one clock about one body merge at the later of their two ticks, decided when a member of one is inside the join distance of the other | Islands of one clock stand within a control tick of each other under the executor; a predicted merge tick is section 1.L |
| D27 | 17.1 (LocalSession and time) | A `LocalSession` has ONE pilot ON THE LIVE CLOCK and owns up-time: whenever an island of the live clock has reached a tick, the session moves its `ManualTime` to where the live clock reads that tick (`UniverseHost.clockDriver`). The pilot is `relation: 'live'` at any warp, the directory's own rate rules (the launch range, cruising above the physics warp) never engage, and warp is bounded by v1's ladder (`WarpLadder`) | "The local rules make a solo flight behave as v1 did"; the guard's rails advances are the ladder's landings; `TimeView` of a solo session is trivial by the contract |
| D28 | 6.2 (who is a ship) | `Craft.command` in a row the host enters is command AUTHORITY (`isControllable`: living crew in a command part or remote avionics), refreshed when the vessel leaves its island; the Reduced tier may fly what `isDebris` of island-core says and no pilot targets or sits in | The mission's ascent stage with an empty cockpit is debris for World (a Reduced-tier fate in the guard) |
| D29 | lead 2026-11-30 (the held ship) | A commandable ship outside every island whose conic meets the air gets an island OF ITS OWN at that tick (`fateBegan` from the far set's `needsRun`), about its own body, on the clock that paced it; a session steps every island of its clock with the pilot's. World took it into the pilot's island (same body) or held it (another body) | Lead decision; `tests/unit/session/heldShip.test.ts` |

## 4. Open requests

`docs/requests/universe-directory-1.md`: U5's inhibits and separation acceleration have no island input
(`setClearing` switches contact off for a pair; nothing applies the server's acceleration to the later
arrival or inhibits its capture, engines and RCS translation). The directory emits the decision as the
effect `clearing { a, b, later, on, accel, tick }`; who applies it is island-core's or contact-docking's.

## 5. Measured numbers against the acceptance

| Acceptance line | State |
|---|---|
| One test per rule U1-U19, U8b, per pad rule | 105 tests in eight files of `tests/universe` and 11 in `src/sim/orbit/conjunction`, all green at f168b3a; `tools/dev/boundaries.test.ts` 93 of 93. "Fails when the rule is removed" was NOT checked by removing each rule (no mutation run): each test asserts the rule's own effect |
| Fuzzer, 10,000 sequences | GREEN at f168b3a: 10,000 sequences of 120 operations in 3 s: 583,053 operations on 91,371 vessels; 5,617 admissions, 3,715 grants, 11 denials, 2,266 commits, 1,158 releases, 13,945 jumps, 1,786 jumps onto a clock, 248 advances, 505 docks, 176 undocks, 564 merges, 496 splits, 8,287 fences, 22,371 spawns, 46,716 removals; the slowest sequence 9 ms. A sequence over 5 s fails with its seed (`FUZZ_FROM`, `FUZZ_SEQUENCES`, `FUZZ_TRACE`). Bugs it found, all fixed: a committed reservation left on the row; a held pilot seated again while a member of its hold clock; an island's tick left behind a jump of its vessel; an assembly id issued twice within one tick; a re-paced vessel taking its island's clock with it; a reservation naming the clock an island had left; a tombstone deleted by a pad roll-back; a queue timer polled every tick; a chain asked for unbounded revolutions (now `MAX_REVOLUTIONS` 2048, then "not computed this far ahead"); a holding pilot moved with a vessel somebody else flew. WEAK SPOTS of the fuzzer: only 11 denials (two islands rarely compete for one vessel); the invariant "no vessel solid for a clock while overlapping one that was there first" is NOT checked; the U5 bound is checked with 45 s of slack for the report interval; the islands are the directory's records, not real islands |
| Launch slots | `pads.test.ts`: through the real spawn path a saturated complex seats `pads x 3600 / cycle` per wall hour within one cycle of every pad (600 with today's 25 pads and 150 s, asserted as the formula); the reservoir is exactly `pads x cohortHorizon / cycle` (201,600) and after it only the sustained rate; pad dwell and the pad's disconnect grace do not move across a 40 s outage |
| The mission on `createLocalSession` | MET: `tests/unit/session/mission.test.ts`, 67 s, the guard's flight to the bit and the golden hash `d534fd6218d2189d` (section 0). Journal replay from a checkpoint: the pilot's island over 40,000+ ticks of the ascent, the same hash |
| Screening one orbit change against 10,000 passive objects in one shell | `measure.test.ts`: 10,002 objects at 7,000 km +- 10 km on every plane, each a little eccentric: 127 ms for one day, 120 ms for 30 days, 119 ms for a year, every chain made in that time (108 to 115 ms with the chains resident); 4,721 past the shell filter, 41 past the path filter, 2 to 9 coincidences refined, 1 to 3 encounters |
| Chain extension cost | a closed orbit clear for ever 1.0 us (one patch, no search); a decaying ellipse to its horizon 6 us; an ellipse through the Moon's sphere 0.5 ms for its first hour and 0.6 ms more to +12 days (2 patches, 4 patch computations) |
| Directory memory per passive vessel | 731 bytes (50,000 rows of one craft, no chain resident) against "about 0.5 kB": NOT MET (section 1, item 2) |
| A reservation decision under 5 ms | mean 6 to 23 us and 99th percentile 32 to 70 us over 280 decisions (four runs), 10,300 passive objects in the directory and 300 copies in the island. The slowest single sample of a run was 34 us to 4.7 ms, a different decision each run; the test asserts the 99th percentile |
| Churn | 50,000 single-launch accounts on `rules/staging.json`, one launch per 6 s: 162 passive objects at the plateau from the first 5,000 launches on, a cap of 50,000, no launch refused |

## 6. The adversarial cases of 28.2 (those that need no contact)

"Rule test": asserted on directory records by the first builder. "Real islands": asserted through `UniverseHost` on islands of src/sim/island by the second. Count: 17 rows; 9 are written as the case words them and pass (4 of them on real islands), 6 are covered in part, 2 are not written.

| Case | State |
|---|---|
| Echo parking cleared or recovered | PART. Rule tests of U5 (pair, separation acceleration, recovery at 30 s); the logout half is not written as one scenario; on real islands the `clearing` effect switches the island's pair off (`setClearing`, journaled) and nothing pushes (contact-docking: request universe-directory-1) |
| Repeated stranger claims do not move a ship beyond `liveTick + advanceLimit` | PART. Rule tests (U2 anchored to the live clock; reserve refused outside the window); not as a repeated-claim scenario |
| Carry limit: vacant helm of a docked parked ship; an idle or disconnected pilot's island at 100,000x; advancing an idle group | PART. `clocks.test.ts`, `rules-u6-u11`; the advance of an idle group past its limit is NOT written |
| Merged assembly's limit is the minimum | WRITTEN, rule test (U2) |
| **Two islands at different ticks, one passive station, the same wall millisecond: at docking speed and as a 1 km/s impact; identical in a replay** | **WRITTEN on real islands** (`adversarial-islands.test.ts`, 3 tests, each in both orders of arrival): one grant; at docking speed both hold an Armed copy by value, the loser is denied and its copy leaves at the tick of the denial with no step between; at 1 km/s the winner holds the reservation before the loser reaches the join distance, so the loser never holds a copy (D25); the offer by relation; the head does not move; a second run decides the same and EACH island replayed from its checkpoint and journal has the live hash. The TOUCH itself (the first force that commits) is contact-docking's |
| Sweep, safing, fate and attach during a reservation | PART. Sweep and removal: U4 ORDER and expiry tests; attach: U8 hold test; fate and safing during a reservation: the code paths exist (`deferred`), NOT tested |
| **Fly-by releases with the head unchanged** | **WRITTEN on real islands**: inside the armed margin and out again; granted, then released; the vessel itself is back with the directory on its conic, within 20 m and 0.05 m/s of an independent propagation |
| The warp-pinning guest and the join cooldown | PART. Guest forks: `clocks.test.ts`; the cooldown refusal is NOT tested |
| An island split keeps one clock | WRITTEN, rule test (`clocks.test.ts`); on real islands the host splits attended groups that have parted on the same clock (`UniverseHost.form`), not asserted by a test of its own |
| Jump refusal with its alternative; the chained in-phase jump through a crowded orbit | PART. U8 tests with one crosser; not with several, not with `inPhaseTick` in the chain |
| Linked pilots on crossing orbits at 100,000x stopped by screening | NOT WRITTEN |
| Clearance shortened by a later commit, never to a displayed tick | WRITTEN, rule test (U10) |
| Logout 130 s before a live-clock impact; explicit leave during a burn; socket loss at 10,000,000x | PART. U16 rule tests (leave during a burn; 10,000,000x); the logout before an impact is covered by U13 but not as one scenario; on real islands the U16 timers enter as stamped inputs and replay (`host.test.ts`) |
| **A stage dropped by one pad's rocket is solid to a rocket launched two minutes later** | **WRITTEN on real islands**: the spent stage of a real rocket leaves its island for the Reduced tier of the live clock and is absorbed into the island of a second rocket that comes within the join distance, a Full-tier member there. The collision is contact-docking's |
| Debris on a free-return orbit viewed and claimed at +10 days; a viewer past the chain end | NOT WRITTEN (chains across the Moon's sphere: conjunction suite) |
| **A 65th vessel is still admitted** | **WRITTEN on real islands**: an island of 64 real vessels admits the 65th; the plan says `overBudget`. Deterministic fragment merging beyond the budget is contact-docking's |
| Every expiry row; churn | WRITTEN, rule tests (`expiry.test.ts` 10) |

"Written failing-first" was not done as the brief words it by either builder. What failed first on real islands and was a fault of the code, not of the test: a second island's copy of a station whose first copy had been taken out of the far set had no vessel to be made from; the home of a vessel was forgotten when a clone of it entered an island; a denied copy was destroyed with its island's `remove` input where it had to go back; the journal's rows came out of order with two writers; an island advanced on rails past the moment a stranger came inside its join distance (it now coasts no further than formation can vouch for).

## 8. Known limits at the first builder's stop

(Second builder: `UniverseHost` now calls `sweepIfDue` and `recoverResting` at its control-tick cadence and proposes admissions (formation, the neighbour list); the pressure rule under load, the sweep at 50,000 rows and every other line below stand as written.)

- THE PRESSURE RULE WAS NOT SEEN UNDER LOAD: the churn on staging rules plateaus at 162 objects, far under
  the threshold, so the pressure rule never engages there (it is tested with a cap of 20 and of 6 in
  `expiry.test.ts`). A churn at the default retention against a small cap is not written.
- `sweep` visits every row and, under pressure, sorts every owner: not measured at 50,000 rows.
- Nothing calls `recoverResting` (the 60 s rest rule) or `sweepIfDue` by itself: the host does (E).
- The proximity pass (which passive vessels an island should admit) is the host's: `admit` judges a
  candidate, nothing proposes one.
- `screenObjects` looks at every wanderer for every mover (no index over them); two patches about different
  bodies are sampled at a uniform step (decision D3).
- The census documents, `TimeView` and the offers of the time strip are not assembled anywhere: `viewOf`,
  `clockState` (clock.ts), `expiryOf`, `padStates` and `rejoinOffer` give the parts.
- A cohort clock is made on first use and never dropped.
- `claim.reservationReleaseDelay` and `claim.clearingTimeout` are counted in the ISLAND's ticks at its
  reports: their resolution is the report interval of the host.
- `timeRules.ts` tells two refusals apart by their text (`/carry limit/`, `/encounter|closely/`): a reason
  code on `TimeAnswer` is the clean form.
- A proposal on a shared clock that a present member does not answer LAPSES at the end of the ready-check
  (it is not accepted by silence); U6 says only that an idle or disconnected member does not block.
- The launch-slot model run counts light vehicles; the per-class figures (a heavy vehicle has the heavy
  pads only) are asserted on `usablePads`, not by a run per class.

## 7. For the next packages

- **session-switch**: `createLocalSession` is the session to switch to; the mission on it is the guard's flight and the golden hash (no re-baseline is needed for the switch as it stands). BEFORE World can be deleted: section 1.G items 1 (the two debug mutators), 5 (the modules of src/sim/world that take a `World`: they must take an interface or move) and 6 (a vessel in another island is not in the snapshot). `FlightSession.universe`, `.stores`, `.planning` are not on the session yet (1.G 2-4): the contract tighten after 4.3 needs them. THE HELD SHIP for the note to players: a second ship left on a conic that meets the air flies its entry by itself, at full fidelity, about any body, from the moment it reaches the air; while it does, rails warp is refused by name ("Cannot warp on rails: <name> is in an atmosphere (about <body>)") and physics warp works; its loss does not fail the objectives of the craft the pilot flies.
- **server-persistence**: implement `UniverseStorage` (batches in order; `durableSeq` releases provisional events) and `UniverseTimeSource`. The executors: `Universe.plan(budget, factsOf)` gives every island's lane, target, limit, due tick and acceptance window; `UniverseHost.run` is the in-process executor to model the real-time and trailing lanes on (it steps while something must be integrated and coasts otherwise, never past `limitTick`, and reports an island short of its due tick as behind). THE JOURNAL is the host's rows (`DirectoryWrite` kind `journal`): replay them in order with `replayJournal` on the island of a checkpoint (`host.checkpoint`); a row of kind `add` carries the vessel by value (encode it with the vessel codec). After a restart: `resume(liveTick, buildChanged)`, `noteOutage(from, to)`, and `HostOptions.materialise` hands the host the stored vessel of a row. Nothing in src/universe reads a clock or starts a timer: `nextDueUpMs()` says when to call `run()` (the host's `settle()` does).
- **netcode-client**: `clockTickAt` / `clockUpMsAt` are the closed form both sides evaluate. `InputAcceptance` (`Universe.acceptInput`) is where a stamped input is applied: at its stamp when the island has not stepped it, at the island's tick when late (`retimed`), dropped beyond `clock(up) + time.roundTripAllowance`; `IslandPlan.acceptanceTicks` is the window (the jitter buffer in the real-time lane, L in the trailing lane); the acknowledgement is `HostListener.inputApplied(accountId, islandId, seq, stampTick, appliedTick)`. Operations for replicas: `AdvanceReport.ops` of `HostListener.advanced` with `HostOptions.recordOps` (each an `AppliedOp` with its stamp and vessel id).
- **contact-docking**: first-touch detection calls `Universe.commit(islandId, epoch, vesselId)`: the host then treats the island's copy as the vessel itself (`handover` to the island). The U5 clearing effect `{ kind: 'clearing', islandId, a, b, later, on, accel, tick }` reaches the island today only as `setClearing({ a, b, sinceTick }, on)` (journaled as a row of kind `clearing`); the producer of the clearing INPUT you build is `UniverseHost.exec`'s `clearing` case: it has the island, the pair, WHICH OF THE TWO ARRIVED LATER (`later`), the acceleration (m/s^2 along the line of centres, sized for `claim.clearingTime`, capped at `claim.clearingAccelMax`) and the tick, and it must hand them over as ONE stamped island input (`stamp(island)` of islands.ts gives the directory's stamp) in place of the `setClearing` call. `dock` / `undock` keep the ids of ARCHITECTURE 3. Fragments beyond the vessel budget: the host never refuses a vessel born in an island (`Universe.born`).

