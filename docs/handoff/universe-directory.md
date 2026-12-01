# universe-directory: hand-off (RUNNING STATE, kept current; a successor continues from section 1)

Package: the rules of the shared universe as pure, headless TypeScript (ARCHITECTURE 5, 6.1, 6.2, 9.3, 9.4,
15.5, 28.2). Brief: `docs/WORK_PACKAGES_V2.json`, id `universe-directory`, with its three LEAD NOTES and the
lead's facts of 2026-11-24 to 30 (the island's tiers, protocol 3, the launch queue and the seat, 25 pads,
the held ship, the lost distance, the top of the elevation range).

## 0. Where the work stands (first builder's stop)

| Scope item | State | Evidence |
|---|---|---|
| A. Directory: records, worldline rows, tombstones and lineage, holder and epoch, hand-over as an in-memory flip written ahead, per-body passive index | BUILT. Memory per passive vessel: 731 B measured against "about 0.5 kB", NOT MET | `src/universe/core.ts`, `records.ts`, `lineage.ts`, `islands.ts`; rule tests and the fuzzer |
| B. Clocks: closed form with `untilTick`, the four kinds, sticky membership, bound and guest, fork, follow, carry limit, live clock with the resume window | BUILT | `tests/universe/clocks.test.ts` 12 |
| C. Rules U1-U19, U8b | BUILT at the directory level; first-touch DETECTION is contact-docking's (the commit path exists) | `rules-u1-u5.test.ts` 20, `rules-u6-u11.test.ts` 25, `rules-u12-u19.test.ts` 15; the fuzzer |
| D. Forecast chains and screening | BUILT and measured (section 5) | `src/sim/orbit/conjunction/conjunction.test.ts` 11; re-screen in `rules-u6-u11` (U10) |
| E. Island lifecycle with the REAL island, the scheduler interface, lagCap / tau / acceptance window, InputAck | NOT BUILT. The directory side exists (island records, reports, merge tick, split, fence, `fallBehind`); the types of the scheduler are in `src/core/contracts/universe.ts` and nothing implements them | section 1 |
| F. Pads, the visible launch queue, expiry with the pressure rule | BUILT | `pads.test.ts` 18 (the launch-slot model run included), `expiry.test.ts` 10 (every row, the pressure rule, churn) |
| F. Objectives observer, admission hooks beyond the launch cap, UniverseHost (typed messages of net.ts) | NOT BUILT | section 1 |
| G. LocalSession beside World, `createLocalSession`, the mission on it | NOT BUILT | section 1 |
| The model-based fuzzer | BUILT and GREEN: 10,000 sequences of 120 operations (22 kinds), the invariants after every operation | `tests/universe/fuzz.test.ts`; see section 5 |
| Adversarial cases of 28.2 | PARTLY: those the rule tests cover are listed in section 6; the rest are not written | section 6 |

## 1. Exactly what is next (in this order)

1. The adversarial cases still open (section 6): each is a scenario over rules that exist.
2. Memory per passive row: 731 B against "about 0.5 kB". A row costs a `VesselRec` (33 fields), one craft
   (10 fields), two id strings, and an entry in each of `vessels`, `issuedIds`, a shell set and the owner
   index. Cuts that change no behaviour: `issuedIds` only for ids that are no longer rows; the craft of a
   one-craft debris row folded into the row; the flags packed into one number.
3. The limits of section 8.
4. E: `src/universe/scheduler.ts` (`IslandPlan` per island from `StepBudget`: lane, `targetTick`,
   `limitTick`, `dueTick`, L = min(lagCap, tau / 20), 0 at tau <= 4 s and under a threshold watch;
   `InputAcceptance`), then `src/universe/host.ts`: real islands of `src/sim/island` behind the effects
   (`islandOpen` -> `createIsland` / `add`; `islandInput` -> `applyInput`; `admit` -> `add` with
   `admittedFromHead`; `handover`; reports from `island.members` / `stateOf` / `reach`), the proximity pass
   over the passive index, the journal with the LANDING tick of every rails advance, a merge atomic to the
   journal (never `encode()` / `hash()` between two adds of a merge), every input held to "queued before its
   tick", the vessel budget as dilation through `fallBehind`.
5. F rest: the objectives observer (milestones.ts logic attached to ONE craft: another craft's loss does not
   fail it), UniverseHost's typed messages (keys exact: `clock`, `islandEnter`, `islandOp`, `islandKey`,
   `islandDelta`, `inputAck`, `relevantFull` / `relevantDelta`, the census documents, `conjunctions`,
   `event` with the provisional flag, `spawnQueued`, `seatResult`, `pads`, `ships`, `prompts`, `notice`).
6. G: `src/session` (`createLocalSession` beside `createSession`), rules/local.json, the stores (launchQueue
   always null, `cancelSpawn` reports that nothing waits), the in-process PlanningService, and the two
   HOST-LEVEL TESTS OF THE HELD SHIP the lead asked for (a pilot about the Moon with a second ship of theirs
   re-entering at the Earth: it runs in ITS OWN island at full fidelity, the pilot's rails warp is refused
   with a reason that NAMES THE CRAFT; the same about one body; the objectives of the pilot's craft are not
   failed by the other craft's loss). Then the mission on `createLocalSession` against the guard as it
   stands then (golden `d534fd6218d2189d` since island-core fcc609c; say the commit compared at; replay the
   SAME sequence of landing ticks: the session hash counts advances).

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
| D15 | 15.5 (fragments) | A fragment under `fragmentMassLimit` without a command part is never kept as a passive object: it is removed when it would go passive | "60 s of simulation": a passive object has no simulation time |
| D16 | 15.5 (pressure) | Under pressure an undocked craft of an account past its floor is removed in that sweep (reason `pressure`); a docked one becomes unowned-attached | "Until the count is back under the threshold" |
| D17 | 16 (take-over) | A second session of an account keeps the account's SEAT (one `PilotRec` per account) and drops the waiting launch request | "It is a new session and does not inherit the waiting request" |
| D18 | 15.5 / lead (lost) | `isLost` (the body system's `boundaryOf`) ends a flight: a passive vessel at the sweep, a flown one at its island's report, a cruising one when its clock is planned | Nothing else called `boundaryOf` |
| D19 | lead (ground) | Without a state-only surface from the host (`UniverseDeps.terrainHeight`, which must be the stable surface) every horizon uses the TOP of the body's declared elevation range | Conservative, and never a height query on a body that may not be loaded |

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
| The mission on `createLocalSession` | NOT BUILT |
| Screening one orbit change against 10,000 passive objects in one shell | `measure.test.ts`: 10,002 objects at 7,000 km +- 10 km on every plane, each a little eccentric: 127 ms for one day, 120 ms for 30 days, 119 ms for a year, every chain made in that time (108 to 115 ms with the chains resident); 4,721 past the shell filter, 41 past the path filter, 2 to 9 coincidences refined, 1 to 3 encounters |
| Chain extension cost | a closed orbit clear for ever 1.0 us (one patch, no search); a decaying ellipse to its horizon 6 us; an ellipse through the Moon's sphere 0.5 ms for its first hour and 0.6 ms more to +12 days (2 patches, 4 patch computations) |
| Directory memory per passive vessel | 731 bytes (50,000 rows of one craft, no chain resident) against "about 0.5 kB": NOT MET (section 1, item 2) |
| A reservation decision under 5 ms | mean 6 to 23 us and 99th percentile 32 to 70 us over 280 decisions (four runs), 10,300 passive objects in the directory and 300 copies in the island. The slowest single sample of a run was 34 us to 4.7 ms, a different decision each run; the test asserts the 99th percentile |
| Churn | 50,000 single-launch accounts on `rules/staging.json`, one launch per 6 s: 162 passive objects at the plateau from the first 5,000 launches on, a cap of 50,000, no launch refused |

## 6. The adversarial cases of 28.2 (those that need no contact)

| Case | State |
|---|---|
| Echo parking cleared or recovered | U5 tests (pair, separation acceleration, recovery at 30 s); the logout half is not written as one scenario |
| Repeated stranger claims do not move a ship beyond `liveTick + advanceLimit` | U2 "anchored to the live clock" + reserve refused outside the window; not as a repeated-claim scenario |
| Carry limit: vacant helm of a docked parked ship; an idle or disconnected pilot's island at 100,000x; advancing an idle group | `clocks.test.ts` (docked craft caps `untilTick`), `rules-u6-u11` (idle member: `acceptedBy` and `untilTick`); the advance of an idle group past its limit is NOT written |
| Merged assembly's limit is the minimum | U2 test |
| Two islands at different ticks, one passive station, the same wall millisecond | LOSING test (one grant, the loser's copy removed at its tick, offers by relation); NOT as the same-millisecond pair with a replay |
| Sweep, safing, fate and attach during a reservation | sweep and removal: U4 ORDER and expiry tests; attach: U8 hold test (seated on the holder's clock); fate and safing during a reservation: code paths exist (`deferred`), NOT tested |
| Fly-by releases with the head unchanged | U4 RELEASE test |
| The warp-pinning guest and the join cooldown | guest forks: `clocks.test.ts`; the cooldown refusal is NOT tested |
| An island split keeps one clock | `clocks.test.ts` |
| Jump refusal with its alternative; the chained in-phase jump through a crowded orbit | U8 tests (one crosser); not with several, not with `inPhaseTick` in the chain |
| Linked pilots on crossing orbits at 100,000x stopped by screening | NOT written (the screening of members of one clock is in `screenObjects`) |
| Clearance shortened by a later commit, never to a displayed tick | U10 test |
| Logout 130 s before a live-clock impact; explicit leave during a burn; socket loss at 10,000,000x | U16 tests (leave during a burn; 10,000,000x); the logout before an impact is covered by U13 (fate on the live clock) but not as one scenario |
| A stage dropped by one pad's rocket is solid to a rocket launched two minutes later | NOT written (U13 gives the stage its island on the live clock; admission into the second rocket's island needs the proximity pass of E) |
| Debris on a free-return orbit viewed and claimed at +10 days; a viewer past the chain end | chains across the Moon's sphere: conjunction suite; the claim at +10 days is NOT written |
| A 65th vessel is still admitted | NOT written (nothing refuses for the budget; `fallBehind` is the dilation) |
| Every expiry row; churn | `expiry.test.ts` 10 tests, green |

"Written failing-first" was not done as the brief words it: the tests were written with the rules, and the
fuzzer and the first runs are what failed first (the list in section 5).

## 8. Known limits at the first builder's stop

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

- session-switch: `Universe` is the in-process universe; LocalSession is not built. The stores of
  `ClientStores` can be filled from `drainEffects()` and the readers (`padStates`, `viewOf`, `expiryOf`,
  `clockState` of clock.ts).
- server-persistence: implement `UniverseStorage` (batches in order; `durableSeq` releases provisional
  events) and `UniverseTimeSource` (the persisted up-time counter). After a restart: `resume(liveTick,
  buildChanged)`, `noteOutage(from, to)`. Nothing in src/universe reads a clock or starts a timer:
  `nextDueUpMs()` says when to call `run()`; null is the idle state of 6.2.
- netcode-client: `clockTickAt` / `clockUpMsAt` of `src/core/contracts/universe.ts` are the closed form
  both sides evaluate. The live clock in its resume window travels as rate 0.
- contact-docking: first-touch detection calls `commit(islandId, epoch, vesselId)`; `dock` / `undock` keep
  the ids of ARCHITECTURE 3; U5's inhibits and push are request universe-directory-1.
