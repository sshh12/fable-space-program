# universe-directory: hand-off (RUNNING STATE, kept current; a successor continues from section 1)

Package: the rules of the shared universe as pure, headless TypeScript (ARCHITECTURE 5, 6.1, 6.2, 9.3, 9.4,
15.5, 28.2). Brief: `docs/WORK_PACKAGES_V2.json`, id `universe-directory`, with its three LEAD NOTES and the
lead's facts of 2026-11-24 to 12-01. Four builders: the first (directory, rules, pads, expiry, fuzzer), the
second (the host on real islands, LocalSession's first half), 3A (LocalSession: section 1.G is its own) and
3B (this text but 1.G: the mutation check, the typed messages, merging by predicted approach, migration, the
ground of an away body under the host, the faults 3A's gate found).

## 0. Where the work stands (builder 3B; last commit of `git log --oneline -- src/universe tests/universe`)

| Scope item | State | Evidence |
|---|---|---|
| A. Directory: records, worldline rows, tombstones and lineage, holder and epoch, hand-over as an in-memory flip written ahead, per-body passive index | BUILT. Memory per passive vessel 706 B, NOT "about 0.5 kB": restated with its breakdown (section 5) | `src/universe/core.ts`, `records.ts`, `lineage.ts`, `islands.ts` |
| B. Clocks | BUILT | `tests/universe/clocks.test.ts` |
| C. Rules U1-U19, U8b | BUILT at the directory level; first-touch DETECTION is contact-docking's (the commit path exists). THE MUTATION CHECK IS BUILT: every rule has a switch at its decisive line and a test that goes red with it off (section 9) | `rules-u1-u5`, `rules-u6-u11`, `rules-u12-u19`, `mutation.test.ts` |
| D. Forecast chains and screening | BUILT and measured; an open patch about the root runs to the rules' lost distance | `src/sim/orbit/conjunction` |
| E. Island lifecycle on REAL islands, the scheduler interface, lagCap / tau / the acceptance window, every input acknowledged | BUILT: merge by PREDICTED APPROACH with a pending merge tick, split, to rails, MIGRATION BY VALUE (`emigrate` / `immigrate`), the ground of an away body (held advances, U18 for a wait and a refusal, `dispose`), seats that travel with a vessel. NOT built of E: deterministic fragment merging above the vessel budget (contact-docking makes the fragments; the host never refuses a vessel: the 65th is admitted, the island dilates, the keep-out notice is told) | `host.test.ts`, `adversarial-islands`, `merge-approach`, `migration`, `fork`, `lazy-terrain`, `lifetimes` |
| F. Pads, the visible launch queue, expiry with the pressure rule | BUILT (first builder); each rule and each expiry row has its mutation twin | `pads.test.ts`, `expiry.test.ts` |
| F. Objectives observer | BUILT by 3A (`src/universe/objectives.ts`, 1.G item 8) | `tests/unit/session` |
| F. UniverseHost's typed MESSAGES of net.ts | BUILT: `src/universe/messages.ts` (section 1.F). NOT assembled here: `islandSlow`, the near tier (`nearOrigin`, `near`), `worldline`, `assembly`, `feed`, `commandResult` (section 1.F says who has the facts) | `tests/universe/messages.test.ts` 5 |
| G. LocalSession | 3A: section 1.G | `tests/unit/session` |
| The model-based fuzzer | GREEN on directory records (10,000 sequences). The lane on real islands (remark (d)) is NOT built; the overlap invariant is NOT added | `tests/universe/fuzz.test.ts` |
| Adversarial cases of 28.2 | 17 rows: 11 written as worded, 5 in part, 1 not (section 6) | |
| Lead remarks (a)-(f) | (a) DONE; (b) section 6; (c) NOT done; (d) NOT done; (e) restated with a breakdown (not brought down to 0.5 kB); (f) the list of literals is in section 8, the rules fields are NOT added (request universe-directory-4: the wire's rules codec enumerates the fields) | section 1.R |

**Suites at the last commit.** `npx vitest run tests/universe src/sim/orbit/conjunction tools/dev/boundaries.test.ts tests/unit/session`: 462 of 462 in 27 files (about 150 s with the fuzzer, the measurements and the mission on LocalSession; golden `d534fd6218d2189d`). `npm run typecheck:paths -- src/universe src/session src/sim/orbit/conjunction tests/universe tests/unit/session`: OK. NOT RUN by this builder: `npm run test:mission` (World's own flight; other builders ran it on these commits' parents).

**The acceptance line "the lunar-direct mission flown on createLocalSession equals the mission on World"**: `tests/unit/session/mission.test.ts`, one flight of 67 s on the real tiles: `done`, every milestone, 0 incomplete terrain queries, 214,903 control ticks, 596,915 steps, 65,670 rails advances and the end tick of the guard (recorded at 7790f70), the attended craft bit-identical at all 400 samples, the launch clamps bit-identical, 9 fates and 3 survivors as recorded, and THE SESSION HASH IS THE GOLDEN ONE, `d534fd6218d2189d`. The gates of 31.1 themselves (max-q, touchdown speeds, the recovery zone, ...) are asserted by `tests/mission` on the session of `createSession`; here they follow from the flight being the same flight to the bit and are not asserted again. **Journal replay from a checkpoint**: `local.test.ts` (the pilot's island from 100 s into the ascent to the parking orbit: 40,000+ ticks, stage separations, the pilot's controls and commands, rails landings: the same hash), `host.test.ts` (timer-derived inputs of U16), `adversarial-islands.test.ts` (reservation results).

## 1. Exactly what is next (in this order)

3B stopped with these open, in the order a successor should take them: the fuzzer's lane on real islands with the overlap invariant (1.R (d)); the churn where the pressure rule engages (1.R (c)); the adversarial cases still in part (section 6); fragment merging under the vessel budget with contact-docking (1.L); the five scheduler numbers once the wire's codec has the fields (request universe-directory-4); the quadratic merge pass (1.L). 3A's list for LocalSession is the end of 1.G.

### 1.G LocalSession (`src/session`): what builder 3A built, and what is left

**State (builder 3A, 2026-12-01).** Items 1 to 8 of the list the second builder left are BUILT and tested; the first pass over session-switch's gate is flown (table below). `createSession` still returns World: the gate's switch (`sessionsOverTheUniverse`, `tests/unit/session/onLocalSession.config.ts`) is test-only.

| # | What | State | Where, and the test |
|---|---|---|---|
| 1 | `debug.setVesselState`, `debug.setUt` | BUILT | `src/universe/sessionSupport.ts` (`debugSetVesselState`, `debugSetTick`, `debugRefusal`), `LocalUniverseSession.makeDebug`. A vessel a pilot is seated in stays in its island, which is MADE ANEW IN PLACE (the same island of the directory, a new epoch by `fence`, a new `Island` under the same id at the tick about the body, members put back by value, the seat with its controls, hold direction and reference); anything else is put down as a passive row held by value in the far set (`UniverseHost.hold`, the one member 3A added to host.ts), where the rules find it (formation admits it, a ship in the air gets its own island, debris in the air is Reduced). `setUt` moves UP-TIME to where the live clock reads the new tick (every timer of the directory sees the time pass), re-makes every island and conic at the new instant, shifts birthdays (`joinedTick` of the rows, `bornTick` of members and far objects), states every row at the new tick. FORWARD ONLY (U1: a head never decreases; World allowed backward, no test uses it). IMPOSSIBLE ON A SHARED UNIVERSE, three ways: the contract (`SessionDebug` is `LocalSession`'s; the wire has no message), the caller must present the `ManualTime` the universe runs on, and the universe must have one account, pilots on the live clock only and every clock at 1x (`debugRefusal`). COST: the journal of a re-made island starts again with its adds under the new epoch (no replay across a debug mutator). `tests/unit/session/debug.test.ts` 7, each with the directory's structural invariants afterwards (`inconsistencies` of helpers.ts: one holder, status against holder, passive count and index, clocks, island records against islands, far sets, the pilot, the live tick) |
| 2 | `FlightSession.universe` | BUILT | `LocalUniverseSession.makeUniverse`, `.spawn`. PRACTICE HAS ITS OWN PADS: the directory's pad timetable, hold, stay cap and queue are NOT used (with them a craft that sits on its pad is rolled back after `pads.maxStay`, and with the range duties the mission's launch clamps would be recovered from the keep-out); a pad is taken only while one of the session's craft stands on it. `spawn` answers at once: refused with the reason for an unknown site, pad or vehicle, a slot that is not `live`, a vehicle too large for the pad (the rules' class limits or the pad's own, `usablePads`; the alternative is a pad that takes it), every fitting pad of the site occupied (the alternative is the other site), the ground under the pad refused by the terrain authority. The requested pad first, else the next free pad of the site that takes the vehicle. A craft spawned and never flown to (no live input, no stage) is rolled back by the next launch (`vesselRemoved` and `padReleased` 'rolledBack'); the seat the pilot has is left (U16) and its craft stays the account's. NOT built: the roll-back of an unflown seat after `pads.reservationHold` (the shell counts the hold itself; a practice craft left unflown stays until the next launch). `cancelSpawn`: `{ ok: false }`, nothing waits. `attach` (any craft of the account in view, U8b; another clock than `live` refused), `detach` (U16), `subscribe` (`censusBodies`, `padSites`; the other keys are kept and filter nothing), `rename`, `abandon`. `tests/unit/session/universe.test.ts`: all 8 vehicles of the library at both sites (16 launches), the class refusal, occupied pads |
| 2 | Time requests, cycling | BUILT | `warpTo` (the ladder's highest level, stops on the tick), `jump` (a quiescent craft, on rails in one call; refused past an event with the latest clean tick in `TimeView.offers`; `{ clockId }`: only `live`), `hold` (rate 0: `advance` passes no time; `step` and `advanceRails` of the harness still move), `link` / `unlink` / `follow` / `meet` / `replyProposal` / `askAdvance` refused (nobody else). They are carried out on the session's own clock (D27), not by `Universe.timeRequest`. `cycleActiveVessel` is the session's (seat reach across every island). NOT built (contact-docking's): `armPort`, `undock`, `setControlPoint`, the helm, `setLendPolicy`, `setAdvanceLimit`, `transfer`, `setCrossfeed` (absent) |
| 3 | `FlightSession.stores` | BUILT | `src/session/stores.ts` (lazy `SessionStore`; listeners told after a step at control ticks, an advance or a command). `census` (an entry per live row: `censusEntryOf`; patches of the chain from the head, `horizonTick` null or a tick, `chainEndTick` and a patch's `toTick` the largest safe integer for "for ever", `limitTick` null for the account's own craft; no Infinity or NaN in the test scenes, asserted; a parabola's `ConicElements.a` is Infinity by ITS contract), `pads` (`Universe.padStates` with the practice occupancy: 'reserved' unflown, 'occupied' flown, `freeAtTick` null: no timetable), `ships`, `rules`, `link` local, `presence`, `feed` (launches), `launchQueue` null, `assembly` null and `roster` / `prompts` empty. The attended craft's entry is stated again once a second of the clock and after a rails advance |
| 4 | `FlightSession.planning` | BUILT | `src/session/planning.ts`: `predictPatches` (as `SimSnapshot.patches`, render root), `closestApproaches` (vessel and port targets, `chainClosestApproaches`; a body target is refused with a sentence: its approach markers are on the patches), `proximityPlot`, `launchWindows` (a body: `launchWindowsForPad`; a vessel about the pad's body: the pad's crossings of its orbit plane), `describeConic`. Keys checked against the vessel's and the target's (`VesselRec.revision`) revisions: `PlanningSuperseded` |
| 5 | The modules that took a `World` | BUILT, no cast | TYPE-LEVEL narrowing in src/sim/world (no statement changed): `MissionHost`, `DebrisHost`, `LadderHost` / `LadderClock`, `CommandHost`, `HashedSession`. `asWorld` is gone. session-switch MOVES, when it deletes World: `warpLadder.ts`, `pacing.ts`, `stateHash.ts`, `commands.ts` (`makeCommands` only; `makeDebug` dies with World), `start.ts` and `scenarioStart.ts` (the scenario start and `spawn` use `placeStart`, `awaitStartTerrain`, `settleLanded`, `settleRequests`, `warmStartSurface`, `scenarioOf`), `milestones.ts` and `record.ts` (to src/universe beside objectives.ts), of `debris.ts` only `Debris.fate` and `DebrisFate` (`sweep`, `expire`, `gone`, `MAX_DEBRIS` die), `api.ts` (`PILOT_ACCOUNT`, `WorldStats`); `mission.ts` (`MissionWatch`) dies |
| 6 | Every vessel of every island in the snapshot | BUILT | `PresentedHost.islands`, island-core hand-off 0.5; `tests/unit/session/islands.test.ts` 3 |
| 7 | A vessel nobody can be seated in | BUILT | `universe.attach` refuses it (U8b) and NOTHING changes (the pilot keeps its seat); `cycleActiveVessel` never offers it; when the pilot's craft is gone the session follows the piece that is left without a seat (`noSeat`: nothing steers, commands are refused, the objectives fail "Every command part was lost"). universe.test.ts |
| 8 | The objectives observer | BUILT | `src/universe/objectives.ts`: `ObjectivesObserver(defs, scenario, craftId, source)`, `attach(craftId)`, `heard(events)`, `observe(dt, full)`, `noteSeparation`, `noteSoiChange`, `altitudeAlarms`, `fail`; `vesselOfCraft(rows, craftId, hint)`. LocalSession uses it (the objectives go with the pilot's seat, as on World). The mission: golden hash and the 17 milestones equal to World's `MissionWatch` IN EVERY FIELD, to the bit (`tests/unit/session/mission-milestones.json`, recorded on `createSession` by `recordMilestones.ts`) |

**Terrain that is not in (island-core 0.4).** `LocalUniverseSession.held` (every island of the session and the far set), `terrainRefusal()`, `terrainPending()` asks first; `step`, `advanceRails`, `advance` and `jump` do nothing while held; the refusal is told in `time.limitedBy` (kind 'held', the authority's sentence) and by `terrainRefusal()`; `ready` and `spawn` ask for a refusal before they wait (`settleRequests`). `tests/unit/session/lazyBody.test.ts` 2 (a budget that takes one away body: the second is refused, the clock holds, room made, it runs); it needs the far set on the host's policy (3B's change in host.ts). NOT the session's: `src/pilot/runner.ts:235` and `tools/sim/flyFrames.ts:77` await `terrainPending()` without asking `terrainRefusal()` (a refused load hangs them), and `terrainRefusal` is not a member of the `LocalSession` contract (it is `SimWorld`'s and `LocalUniverseSession`'s).

**THE GATE OF session-switch, FIRST PASS ON LocalSession** (the switch off by default; each line run with `--config tests/unit/session/onLocalSession.config.ts`, or in `tests/unit/session/gate.test.ts`):

| Gate line | Result on LocalSession |
|---|---|
| `tests/mission` (`MISSION=1 npx vitest run --config ...`): the guard, the gates of 31.1, the perturbed starts, the golden | 39 of 39 (as on World) |
| The mission flown by tests/unit/session (guard, golden `d534fd6218d2189d`, 17 milestones to the bit) | green |
| solar-system-sim's transfer flights (`SOLAR_SYSTEM_FLIGHTS=1 ... tests/unit/solar-system/transferFlight.test.ts`) | 15 of 15 (Mercury x2, Dione x2, Mars x4, Venus x2, Callisto x3, Phobos x2), FLY EQUAL: the 1,640 lines of the pilots' narratives (every burn, capture and orbit with its numbers) and all 15 end lines are identical to the flights on World, the count of terrain holds too; 545 s against 515 s of wall time |
| fleet-data's flights (`tests/unit/session/gate.test.ts`: each flown on World and on LocalSession) | 10 of 10 FLY EQUAL (the seven ascents, the Kestrel entry and splashdown, the Egret landing and return, the Albatross departure at 4x): the same control ticks, steps, rails advances and end tick, the same vessels in view, the attended craft to the bit, the same milestones at the same instants |
| The fake session's conformance (`tests/unit/fakes/fakeSession.test.ts`) | 72 of 72, as on World (at 66cf789 both had the same 11 red, for read-outs the fake did not state yet: its owner has stated them since) |
| `tests/unit/sim-world` (27 files) | 4 red of its tests. `debris.test.ts` "keeps at most 24 uncontrollable vessels" (World's `MAX_DEBRIS`, which session-switch deletes: by design), `heldShip.test.ts` 2 (World's held ship; the universe's is `tests/unit/session/heldShip.test.ts`: by design, D29), and `debris.test.ts` "a piece under 50 kg is removed 60 s after it came off": A FAULT, below |
| capability-settings' bench shots, labs/integration, tests/browser/integration, step cost per regime | NOT RUN (session-switch's; GPU) |

**Faults the first pass found that are not fixed (each in a file of the host's, in motion under 3B when found):**

- A FRAGMENT IS REMOVED 5 s AFTER IT COMES OFF when its craft was launched more than `contact.fragmentLifetime` before: `fragmentExpired` (islands.ts) counts from `Craft.joinedTick`, which a piece a split makes inherits from the craft it came off (`UniverseHost.craftsOf` copies the vessel craft's), so the piece is "older than its lifetime" the moment it parts and goes passive. World (and the vessel's own `age`) count from the separation. Fix: in `UniverseHost.bornOf`, `joinedTick: island.tick` for the crafts of a vessel born in the island. (`tests/unit/sim-world/debris.test.ts` on LocalSession; the mission is not touched: its small pieces stay in the island for their 60 s.)
- A MEMBER THE DIRECTORY REMOVES BY ITS OWN RULE (an expired fragment still in an island, `lost`, a roll-back) leaves its island through the `remove` input BEFORE the `removed` effect reads it, so `HostFate.vessel` is null and `bodyId` the root body. Fix: in `UniverseHost.exec`, case `islandInput` / `remove`, keep what left when the row is gone and hand it to the `removed` case. Until then `LocalUniverseSession.lost` finds the vessel in its own roster by id (the fate is recorded, the vessel leaves the roster and the snapshot; its sub-point is computed about `fate.bodyId`, which is wrong for a vessel that was not about the root body).
- LC-1 of Ka Lae states `maxDiameter` 9.5 m (provisional, the site file says so) and `analyzeVehicle` measures the lunar stack a hair wider: `universe.spawn` of `meridian-lunar` on LC-1 is refused as too large and offers LC-2, while the scenario `lunar-direct` stands the same vehicle on LC-1. Data (the lead's, with the pad limits).

**What session-switch still has to do before it deletes World** (beyond running the GPU lines of its gate): make `createSession` return `createLocalSession` and remove `sessionsOverTheUniverse`; move the modules of item 5; the two host fixes above (or take them from 3B); decide the three by-design reds of tests/unit/sim-world (delete with `MAX_DEBRIS`; replace the two held-ship tests by tests/unit/session/heldShip.test.ts); `SimWorld` (src/sim/world/api.ts: `held`, `terrainRefusal`, the diagnostics) becomes the diagnostics type of src/session (`tools/sim/realWorld.ts` `DiagnosedSession`); backward `debug.setUt` if any capture tool needs it (none found).

### 1.F The observer and the messages (`src/universe/messages.ts`)

- `src/universe/objectives.ts`: BUILT by builder 3A (1.G item 8).
- **The messages are built**: one function per message over the host's state, in the types of net.ts, and `HostMessages`, which listens to a host (`host.taps`) and hands each session its messages in order (`take(accountId)`). The gateway decides WHEN (rates, the budget); it asks.

| Message | Function | From |
|---|---|---|
| `islandEnter` | `islandEnterOf(host, islandId)`; in `take` | `island.encode()` (raw; a gateway may deflate), members in slot order |
| `islandOp` | `islandOpOf(host, islandId, op, seq)`; in `take` | every `AppliedOp` of the island's reports (`HostListener.ops`; needs `HostOptions.recordOps`), `seq` = `HostedIsland.opSeq` |
| `islandKey` | `islandKeyOf`, `HostMessages.key(accountId)` -> `SessionKey` | every STEPPED member (mode integrated): exact pose in the island's frame, `acc` when it thrusts, `controls`; `slot` = the vessel's index in the island's member order |
| `islandDelta` | `islandDeltaOf(host, islandId, key, quantise)`, `HostMessages.delta` | against a key, with THE WIRE'S quantiser handed in (`quantizePose` of src/net: src/universe may not import it); null when a key must be sent |
| `inputAck` | `inputAckOf(inputs, marginMs)`; in `take` | `HostListener.inputApplied`: stamped ranges and late entries |
| `clock` | `clockMessageOf(u, accountId, 'own' or 'live')`; in `take` when it changed | `clockState`, `maxRateOf` (clockPlan.ts), `offersOf` (rejoin, the target's relation, a fixed meeting) |
| `relevantFull` / `relevantDelta` | `HostMessages.relevant(accountId, distance, full?)` | `relevantIdsOf` (own ships, target, party, stations, everything about the pilot's body within `distance`: the session's subscription, no default here), `censusEntryOf`, `elementsOf` |
| census documents | `CensusBook(u, pollAfterS, keep).snapshot(soi)` / `.delta(soi, baseSeq)` | every row of the sphere, without names (`documentEntryOf`); deltas from the changes kept; `nameInfoOf` answers `names` |
| `conjunctions` | `conjunctionsOf(u, accountId)` | the screening over the window a warp is screened with: `encounter` at `encounterMargin`, `warning` at `jumpArrivalClearance` |
| `event` | `eventMessageOf`; in `take` | island events to the pilots aboard, with `provisional: true` until the island is durable up to the event's tick; `padReleased` (the roll-back of an unflown seat: reason 'rolledBack'), `claimLost` (the loser's offer), `rangeClearing` (U5), `vesselRemoved` |
| `durable` | `HostMessages.durable(accountId)` | the last tick whose write-ahead batch the store has made durable (`UniverseCore.writeSeq` against `storage.durableSeq`) |
| `spawnQueued`, `seatResult`, `notice`, `prompts` | `spawnQueuedOf`, `seatResultOf`, `noticeOf`, `promptsOf`; in `take` | the effects of the same names |
| `pads`, `ships`, `roster`, `rules`, presence | `padsMessageOf`, `shipsOf`, `rosterOf`, `rulesOf`, `presenceOf` | `u.padStates`, the rows and the host's vessels (`shipRecordOf`) |

- **THE RULE OF A REPLICA** (the test that decides, `tests/universe/messages.test.ts`): `islandEnter` when the pilot enters an island AND WHENEVER IT RE-FORMED: a call on the island that no operation carries (a member added or taken by formation, a merge, a split, a directory input: reservation, seat, timer, rate, merge tick, destruct, a clearing pair; ANOTHER PILOT'S control input). The journal says which calls those are (`HostListener.journal`). Otherwise the island's operations. `inputAck` comes BEFORE an `islandEnter` of the same batch: the island of an `islandEnter` holds every input acknowledged before it (applied, or queued for its tick), so the client retires them all. A replica fed only these messages through the wire's codec (encodeFrame, decodeFrame, `handles` first) and its own inputs has the host's island hash at every control tick: a launch from the pad to 182 km with the staging and the spent stage leaving (2,100 control ticks, 3 `islandEnter`), a break-up of the 42-part stack (400; 9 splits, 9 destroys, 21 outcomes), a rendezvous of two piloted craft whose islands merge, with a burn by the other pilot (5,200 over two replicas; the other pilot's inputs cost one `islandEnter` each: 27 for ann).
- **For netcode-client, plainly.** (1) With two or more pilots in one island every control input of another pilot is an `islandEnter` of the whole island (several kB): exact, and expensive; the wire has no message for another pilot's input. A client that predicts others from keys and deltas instead needs `pose` / `replace` corrections, which this host does not issue. (2) The test replica is in step with the host (no latency): the rollback of a late operation is netcode-client's (wire-protocol 0.8, island-core 1.4). (3) A pilot's input applied at tick T and an operation stamped T that the host reports AFTER it are applied by the replica in the other order (operations first): no case was found where it matters (a stage command reports no operation), none is excluded by construction.
- **THE SESSION'S OWN VESSEL** (wire-protocol 0.9): `HostMessages.key(accountId)` returns the key with `ownVesselId` and `ownSlot` (its slot in THAT key; null when the pilot's vessel is not stepped). WHOEVER PUSHES THE KEY into a wire session (server-persistence's gateway) calls `session.setOwnSlot(key.ownSlot)` first, at every key. Test: six piloted craft under thrust in one island through the REAL `ServerSession` at 1,500 B/s: told, the own vessel's poses arrive at 10.6 Hz (far part 0.8 Hz); untold, at 6.0 Hz.
- **ONE SOURCE OF TRUTH**: `censusEntryOf(u, rec, viewer?, name?)`, `expiryViewOf`, `expiryWallMs`, `shipRecordOf` live in messages.ts; `src/session/stores.ts` re-exports them (3A's copies are gone). A census tick that is "for ever" (a clear orbit, a vessel at rest) is `head + CENSUS_FOR_EVER_TICKS` (2^52 - 1: the wire's largest offset; `TICK_FOR_EVER` is not encodable: request universe-directory-4).
- **NOT assembled here**, with who has the facts: `islandSlow` (resources and temperatures: read the member vessels of `host.islands`), the near tier `nearOrigin` / `near` (the other islands of a pilot's clock: `host.islands`, `islandKeyOf` gives their poses), `worldline` (the store's worldline rows), `assembly` (contact-docking), `feed` (a `FeedEvent` per event with the same provisional flag), `commandResult` (`host.input` answers with the receipt: the gateway holds the cmdId), `rateLimited` (the gateway's).

### 1.R The lead's remarks, as they stand

- (a) **THE MUTATION CHECK: BUILT.** `src/universe/ruleSwitch.ts`: 151 switches, each read at ONE decisive line (`ruleOff('<id>')`); the set is private to the module and its one writer is `switchRulesOff`. HOW IT CANNOT BE SET THROUGH A HOST OR A SESSION: no file under src/ names the writer, the module or its table except by the import of the reader (`mutation.test.ts` reads every source line that mentions them), the reader is called in src/universe alone, and the module exports nothing that holds the set. `tests/universe/mutation.ts`: `rule(ids, title, fn)` registers the test and, per switch, a TWIN that runs the same body with that one rule off and must fail. The first run: 153 twins, **20 stayed GREEN with their rule off** (the tests did not test their rule): U2.chainEnd, U4.admit.window, U5.approach, U6.horizonStop, U8.coasting, U8b.clean, U9.carry, U12, U14.cap, U14.earliest, U16.oneX, U18.quiescent, U19.wall, pad.stayCap, expiry.docked, pressure.floor, pressure.capOnlyFloors, and the private clock's own rate, the jump itself and the join cooldown had no test of their own. Each was rewritten until it fails; two switches were dead lines and have none (the carry line and the busy line of `requestReservation`: the first repeats the window's limit, the second cannot be reached in a directory of one thread). **Now 159 twins, 159 red** (section 9 has the table). The runner is part of the self-verify (the twins run with their tests; `MUTATION_TRACE=1` names a twin before it runs: a rule off can make a loop that never ends, as U13.due did).
- (b) section 6.
- (c) a churn at the staging rules' scale with the cap where the PRESSURE RULE engages: NOT written. The pressure rule's order and floors have their twins at a cap of 20 (`pressure.engage`, `.order`, `.floor`, `.capRefusal`, `.capOnlyFloors`); what a player sees (the shortened date in My Ships: `expiryOf` rule 'pressureFloor'; removal reason `pressure`) is asserted there, not under load.
- (d) the fuzzer's lane on real islands: NOT written (`tests/universe/hostRig.ts` is the rig). The invariant "no vessel solid for a clock while overlapping one that was there first" is NOT added. Denials are still rare in the directory-level fuzzer.
- (e) memory per passive row: **706 B in memory, 681 B stored as JSON** (`measure.test.ts`, 50,000 rows of one craft): the record 424 B (30 fields; every number that is no small integer is a heap number of its own: the six state components, the head, the mass, two wall times), its craft list 224 B (the array, the craft's ten fields, its id string), the rows' map entry about 40 B and the index set entry about 30 B (their key string is the record's). 731 before: the set of issued ids held a second entry per live row. "About 0.5 kB" is NOT met: it would need the state in a pooled typed array and the craft packed, which was not done. Server-persistence should size with 0.7 kB a row in memory (+ about 1.2 kB while a forecast chain of one patch is resident) and 0.7 kB a row stored.
- (f) the audit of the numbers: section 8, "Numbers that are no rules field". None was moved into `UniverseRules`: see request universe-directory-4.

### 1.L Known gaps of the host (what is still open; what this builder closed is in section 0)

- CLOSED: merging by predicted approach (D26 as changed, D31); the neighbour list's cost (D32); a fork during a burn (D33); migration by value (D34); the ground of an away body (D30); the fragment's lifetime and the fate's vessel (3A's two faults).
- **Deterministic fragment merging under the vessel budget is NOT built** (brief, scope E). What is there: no merge and no admission is refused at 64 (`adversarial-islands`: the 65th is admitted), an island that cannot hold its clock dilates (U18) and its pilots are told KEEP OUT. What is not: folding the fragments of a break-up beyond the budget into fewer bodies. It needs contact (the fragments' mutual resolution) and a rule that says which fragments merge: contact-docking.
- `mergePass` and `approachHorizon` look at every pair of islands (same clock, same body) at every control tick of every island: quadratic in the islands of one clock about one body. Not measured beyond the tests' six islands; the neighbour list's grid (`shellGrid`) shows the remedy (a grid of the attended vessels per clock: ARCHITECTURE 7.3 "a coarse spatial hash of attended vessels per clock, 1 Hz").
- Two islands of one clock about DIFFERENT bodies (one each side of a sphere of influence) are not merged until both are about one body.
- A row that becomes passive inside the reach of an island between two refreshes of its neighbour list (a hold, a logout, a release within 10 s of clock) is admitted at the next refresh, not at once (the objects of the island's OWN clock are judged every control tick).
- `waitsForTerrain` judges an island's own wait by the names of its slots (`body:<island>`, `vessel:<member>`) in the host's one policy. If island-core gives the policy's slots a prefix of its own (the lead's note of 2026-12-01, builder "sim-minors"), `TerrainPolicy.stateOf` must go on answering for these names, or the host needs the island to say "one of my requests is in flight" (docs/requests/island-core-9.md, if it is filed).
- `JournalRow` of kind `add` holds the vessel BY VALUE as an in-memory clone: server-persistence encodes it with the vessel codec when it stores the row. The seats a vessel brings into an island are rows of kind `input` (`seat`, `reference`, `controls`) right after its `add`.
- A passive piece of the pilot's own that comes back inside the join distance re-enters the island as an ADMITTED COPY (U4), where World took it back as a member: with no first-touch detection (contact-docking) it stays a copy.
- A Reduced piece is absorbed, and a passive vessel admitted, only while the directory's row agrees with the far set: for the tick or two between a debris piece's entry into the air and the directory's fate timer for the same horizon an island that reached it would be refused (`Fate pending`).
- The U16 latch of a pilot whose socket is lost (`latchOpenTick` of its seat) does not travel with a vessel that changes islands in that state: the seat is taken again with its controls; the latch's end still comes as the directory's timer input.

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
| `src/universe/messages.ts` | The typed messages of net.ts over a host (section 1.F): one function per message, `CensusBook`, `HostMessages` (a `HostListener` in `host.taps`), `SessionKey`, `censusEntryOf` / `expiryViewOf` / `shipRecordOf` (the one place; src/session/stores.ts re-exports them) |
| `src/universe/ruleSwitch.ts` | THE MUTATION SEAM: `RULE_SWITCHES` (151 ids: rule and what is off), `ruleOff(id)` read at each rule's decisive line, `switchRulesOff(ids) -> restore` (tests only: section 1.R (a)) |
| `tests/universe/mutation.ts`, `mutation.test.ts` | `rule(ids, title, fn)`: a test and, per switch, its twin that must fail with the rule off; the guard of the seam |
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

Added by builder 3B on `UniverseHost`: `runAwaited(budget, options) -> Promise<IslandPlan[]>` (`run`, awaiting between passes the terrain that is on its way; never a refusal), `terrainRefusals() -> { islandId, clockId, bodyId, text }[]`, `dispose()` (every island and far set gives its terrain slots back), `emigrate(islandId) -> MigratingIsland | null` and `immigrate(m) -> HostedIsland` (migration by value), `neighboursOf(islandId)` (the neighbour list as a scan makes it now), `taps: HostListener[]` (further listeners beside `listener`), `HostListener.ops(islandId, ops)` and `.journal(islandId, row)`, `HostFate.vessel` / `.bodyId` filled for EVERY removal (the vessel's last state about its body, by value), `step` / `advanceTo` answering a HELD report (island-core 5.6: no step counted, no journal row). `hold(vessel, bodyId, tick, clockId, from)` is 3A's. `UniverseCore` gained `upNow()`, `writeSeq`, `goneIds`; `clockPlan.ts` exports `maxRateOf` and `screenWindowTicks`; `ChainOptions.lostDistance` (conjunction) ends an open patch about the root at the rules' lost distance.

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
| D20 | 6.2 / lead 2026-11-24 (the fate of debris) | The fate of DEBRIS is flown in the Reduced tier of its pacing clock (status `reduced`, held by the directory, stepped by the host's far set, solid to the islands of that clock: `absorb`); the fate of a SHIP is an unattended run in an island of its own. Debris for the directory (`isDebrisRow`): no craft with command aboard and no pilot seated in it or targeting it. OWNERSHIP IS NOT CONSIDERED, as in island-core's `isDebris`. LEAD DECISION of 2026-12-01, recorded: "owned" in the lead's sentence meant a craft holding one of its owner's ship slots, which is commandable or crewed by definition; debris attributed to an account is debris, and the Reduced tier follows `isDebris` | U13 says "an unattended run"; 6.2's table and the lead's decision say which tier |
| D21 | 7.2, 15.3 (the journal) | The journal of an island is the sequence of calls its HOST makes on it, written by the host alone in that order (`UniverseCore.hostJournals`); a directory without a host (a model run) writes its own decisions | The directory decides before the host's pending run of steps is written: two writers put the rows out of order |
| D22 | U4 (the copy) | An Armed copy is the vessel BY VALUE: the vessel itself for an island of the clock that paces it, a clone at the island's tick on the committed coast for an island of another clock. A denied or released copy goes back as it came (the vessel to the far set of its pacing clock; a clone is dropped) | "Islands on other clocks may hold copies of the same vessel at the same wall time" |
| D23 | 7.3 (formation) | Parting: a member that no longer hangs together with an attended member and has nothing pending or burning leaves (passive; Reduced when debris in the air; a ship in the air stays). Joining: objects of the island's clock by the island's own reach at every control tick; passive vessels of other clocks through a neighbour list made again every `SchedulerRules.neighbourRefresh`. A rails advance goes no further than the smallest reach time of what is not in the island | World's rule about its one pilot, for every island |
| D24 | 6.2, 7.3 (numbers without a rules field) | `SchedulerRules` of src/core/contracts/universe.ts: `lagTauDivisor` 20, `lagZeroTau` 4 s, `jitterControlTicks` 2, `neighbourRefresh` 10 s, `deferredSlice` 60 s. Request universe-directory-2 (GRANTED by the lead) is NOT APPLIED: `UniverseRules.time` and `.claim` are enumerated field by field by the wire's rules codec (`src/net/codec/common.ts`, `struct<R['time']>`), so a field added in net.ts alone breaks src/net's typecheck and changes the layout of the `rules` message that its transcripts fix; it needs the wire's builder (request universe-directory-4) | The architecture states them; the rules document does not hold them; no literal of them is in src/universe |
| D25 | U2, U4 (reserved before admission) | A vessel that is reserved by another clock when an island reaches the join distance is not admitted at all: no copy, no request, no denial. The pilot's offer by relation is then `viewOf`'s (label `inUse`) | U2: "passive, not reserved by another clock" |
| D26 | 6.1 (the merge tick) | SUPERSEDED by D31. (Was: two islands of one clock about one body merge at the later of their two ticks, decided when a member of one is inside the join distance of the other) | Islands of one clock stand within a control tick of each other under the executor; a predicted merge tick is section 1.L |
| D27 | 17.1 (LocalSession and time) | A `LocalSession` has ONE pilot ON THE LIVE CLOCK and owns up-time: whenever an island of the live clock has reached a tick, the session moves its `ManualTime` to where the live clock reads that tick (`UniverseHost.clockDriver`). The pilot is `relation: 'live'` at any warp, the directory's own rate rules (the launch range, cruising above the physics warp) never engage, and warp is bounded by v1's ladder (`WarpLadder`) | "The local rules make a solo flight behave as v1 did"; the guard's rails advances are the ladder's landings; `TimeView` of a solo session is trivial by the contract |
| D28 | 6.2 (who is a ship) | `Craft.command` in a row the host enters is command AUTHORITY (`isControllable`: living crew in a command part or remote avionics), refreshed when the vessel leaves its island; the Reduced tier may fly what `isDebris` of island-core says and no pilot targets or sits in | The mission's ascent stage with an empty cockpit is debris for World (a Reduced-tier fate in the guard) |
| D29 | lead 2026-11-30 (the held ship) | A commandable ship outside every island whose conic meets the air gets an island OF ITS OWN at that tick (`fateBegan` from the far set's `needsRun`), about its own body, on the clock that paced it; a session steps every island of its clock with the pilot's. World took it into the pilot's island (same body) or held it (another body) | Lead decision; `tests/unit/session/heldShip.test.ts` |
| D30 | island-core 5.6 (the ground of an away body) | `step` and `advanceTo` answer a HELD report while the island's body, or an object of its clock outside it, waits for its ground: no step counted, no journal row. `run` leaves such an island where it is; `runAwaited` awaits the loader between passes and never awaits a refusal. A wait that outlasts a pass, or a refusal for the byte budget, puts THAT island behind (U18, held for terrain: `limitedBy` and a notice with the provider's sentence, `terrainRefusals()`); every other island runs on (an island's wait is judged by its own slots). Every island and far set the host lets go of is disposed | The lead's instruction of 2026-12-01; `lazy-terrain.test.ts` |
| D31 | 6.1, 7.3 (merge) | Two islands of one clock about one body are told a merge tick as soon as a member of one WILL be inside the join distance of a member of the other within `claim.joinClosingTime` (the pair's relative motion on straight lines from where the two stand; the lagging island brought to the other's tick). Neither steps past it; an island waiting there is not overloaded; no rails advance passes the moment another island's member could be inside the join distance (the island's reach time with the worst-case acceleration) | Before: decided when already inside, at the later tick; an island on rails, or one that ran its slice first, stepped through a fast encounter. `merge-approach.test.ts` |
| D32 | 7.3 (neighbour list) | The clear orbits about a body are in a grid of cubic cells at a tick of the refresh grid, one propagation per row per interval whatever the number of islands; an island looks at the cells within its reach and skips a row whose radial band lies outside it | 103 % of a core with 1,000 islands in a shell of 10,000 rows before, 1.7 % after, the same rows listed |
| D33 | 6.1 (a hand-over is by value) | The seats of the pilots aboard a vessel move with it between islands (journaled `seat`, `reference`, `controls` inputs of the island it enters); a vessel on its way to another island at the SAME tick does not pass through a far set | A merge, a split or a fork left the pilot without a seat and stopped a burn; `fork.test.ts`, the rendezvous of `messages.test.ts` |
| D34 | 7.3 (migration) | `emigrate` hands out the island's bytes with what the host kept beside it; `immigrate` restores it in another host over the same directory. Refused during contact or soft capture. No epoch change (a move between workers of one build); whoever moves it to another SHARD fences | `migration.test.ts` |
| D35 | 15.5 (which tick a lifetime counts from) | The crafts of a vessel born in an island join it at that tick (a fragment's 60 s count from its separation); debris and a wreck are kept from the moment the row LEFT every island (the wall time of going passive); a row with a command part counts from its owner's session or lapse | 3A's fault 1; `lifetimes.test.ts`, `expiry.leftIsland` |
| D36 | 13.3 (the replica) | `islandEnter` is sent again whenever the island re-formed (a call no operation carries); another pilot's control input is such a call | The wire has no message for it; exact, and several kB (1.F) |

## 4. Open requests

- `docs/requests/universe-directory-1.md`: U5's inhibits and separation acceleration have no island input. THE HAND-OVER, exactly: the directory's effect is `{ kind: 'clearing', islandId, a, b, later, on, accel, tick }` (`a < b` by id; `later`: the one of the two that became solid for the island's clock later in up-time, which is the one that is pushed and inhibited; `accel`: m/s^2 along the line of centres away from the other, `min(claim.clearingAccelMax, 2 x (Ra + Rb + claim.materialiseClearance - distance) / claim.clearingTime^2)`; `tick`: the island's tick the pair began or ended at; `on` false: clear again, or the later arrival was recovered after `claim.clearingTimeout`). Its producer is `claims.beginClearing` / `tickClearing` (tests: rules-u1-u5 "U5: materialise", twins U5.pair, U5.recover, U5.clear, U5.approach: pair, later arrival, acceleration 0.107 m/s^2 for 12 m in 15 s, the cap, the end at clearance, the recovery at 30 s). The host carries it out today as `island.setClearing({ a, b, sinceTick }, on)` in `UniverseHost.exec`, case `clearing` (a journal row of kind `clearing`), and tells the listener (the wire's `rangeClearing` event to both pilots). contact-docking replaces the `setClearing` call by ONE stamped island input that also carries `later` and `accel` (`stamp(island)` of islands.ts gives the directory's stamp).
- `docs/requests/universe-directory-2.md`: GRANTED by the lead, NOT APPLIED (decision D24): it needs the wire's builder.
- `docs/requests/universe-directory-3.md` (3A): items 1 and 2 are open (the lead's, session-switch's); item 3 (the two host faults) is FIXED (2cf5e38).
- `docs/requests/universe-directory-4.md` (3B): the rules fields and the wire's "for ever" tick.

## 5. Measured numbers against the acceptance

| Acceptance line | State |
|---|---|
| One test per rule U1-U19, U8b, per pad rule that fails when the rule is removed | MET: 159 twins, each red with its rule off (section 9); the guard `mutation.test.ts` asserts that every switch is read in src/universe, has a twin, and cannot be set from src/ |
| Fuzzer, 10,000 sequences with the invariants of 28.2 | GREEN on directory records (first builder: 583,053 operations on 91,371 vessels; 11 denials). NOT MET in two points: the invariant "no vessel solid for a clock while overlapping one that was there first" is not checked, and there is no lane on real islands |
| Every adversarial case of 28.2 that needs no contact, written failing-first | 11 of 17 written as worded, 5 in part, 1 not (section 6). "Failing-first" was not done as worded by any builder; the twins show that the rule tests fail without their rules |
| Launch slots | MET (first builder): through the real spawn path a saturated complex seats `pads x 3600 / cycle` per wall hour (600 today), the reservoir is `pads x cohortHorizon / cycle` (201,600); pad dwell and the disconnect grace do not move across a 40 s outage (`U19.upTime` twin) |
| The mission on `createLocalSession` | MET (second builder, 3A): the guard's flight to the bit, golden `d534fd6218d2189d`; journal replay from a checkpoint with reservation and timer-derived inputs (`host.test.ts`, `adversarial-islands`, `merge-approach`) |
| Screening one orbit change against 10,000 passive objects in one shell | 127 ms for one day, 119 ms for a year, every chain made in that time (first builder; green across the chain search's fixes) |
| Chain extension cost | a clear orbit 1.0 us; a decaying ellipse 6 us; an ellipse through the Moon's sphere 0.5 ms for its first hour, 0.6 ms more to +12 days |
| Directory memory per passive vessel | 706 B in memory, 681 B stored as JSON; NOT "about 0.5 kB" (1.R (e) has the breakdown) |
| A reservation decision under 5 ms | mean 21 us, 99th percentile 40 us over 280 decisions with 10,300 passive rows and 300 copies |
| Churn (50,000 single-launch accounts on staging rules) | MET (first builder): a plateau of 162 passive objects, cap 50,000, no launch refused. The pressure rule never engages there (remark (c): not written) |
| The neighbour list (hand-off 1.L) | 10,000 passive rows in one shell: 0.14 to 0.36 ms a scan; 0.1 % of one core with 100 islands in that shell, 1.7 % with 1,000 (16 % and 103 % before the grid); 0.2 % with 1,000 islands 400 km below it |
| Merging by predicted approach | head-on and crossing at 0.1, 1, 7 and 14 km/s closing speed x in step, one island lagging 2 s, rails in jumps of 10 s, one island under thrust: at the tick from which the two are one island the gap is above the armed margin in all 32 passes; both orders, a second run and a journal replay agree |
| The replica | section 1.F |

THE ACCEPTANCE TABLE OF THE BRIEF, in short: rule tests with removal MET; fuzzer MET but for the overlap invariant and the real-island lane; adversarial cases 11 of 17; launch slots MET; the mission on LocalSession MET; the four measured lines MET but memory (0.7 kB, not 0.5).

## 6. The adversarial cases of 28.2 (those that need no contact)

"Rule test": asserted on directory records, with its mutation twin. "Real islands": through `UniverseHost` on islands of src/sim/island. 17 rows: 11 written as the case words them, 5 in part, 1 not.

| Case | State |
|---|---|
| Echo parking cleared or recovered | PART. Rule tests of U5 with twins (pair, separation acceleration, clearance, recovery at 30 s); the logout half is not one scenario; on real islands the pair is switched off and nothing pushes (contact-docking: request universe-directory-1) |
| Repeated stranger claims do not move a ship beyond `liveTick + advanceLimit` | PART. Rule tests (U2.liveAnchor, U4.reserve.window); not as a repeated-claim scenario |
| Carry limit: vacant helm of a docked parked ship; an idle or disconnected pilot's island at 100,000x; advancing an idle group | PART. The idle group is WRITTEN (`U9.carry`: refused with the tick the limit allows; the owner at the keys may accept); the carry limit stops a clock (`carry.limit`, `carry.accepted`); the vacant helm of a docked ship is not one scenario |
| Merged assembly's limit is the minimum | WRITTEN, rule test (`U2.minimum`) |
| Two islands at different ticks, one passive station, the same wall millisecond: docking speed and 1 km/s; identical in a replay | WRITTEN on real islands (second builder) |
| Sweep, safing, fate and attach during a reservation | WRITTEN, rule tests with twins: the sweep (`expiry.passiveOnly`, `U4.order`), pad safing (`U4.order.safing`), a fate (`U4.order.fate`), the owner's attach seated in the holder's island (`U4.order.attach`) |
| Fly-by releases with the head unchanged | WRITTEN on real islands |
| The warp-pinning guest and the join cooldown | WRITTEN, rule test (`clock.cooldown`, `clock.guestForks`): the host is not slowed; 60 s, and 30 minutes after the host forked away |
| An island split keeps one clock | WRITTEN, rule test (`clock.sticky`); on real islands the pair of the rendezvous parts again on one clock |
| Jump refusal with its alternative; the chained in-phase jump through a crowded orbit | PART. U8 tests with one crosser (`U8.encounter`, `U8.arrival`); not with several, not with `inPhaseTick` in the chain |
| Linked pilots on crossing orbits at 100,000x stopped by screening | NOT WRITTEN (the screening of a clock's members against each other is in `screenObjects`; `U10.screen` is tested with a passive crosser) |
| Clearance shortened by a later commit, never to a displayed tick | WRITTEN, rule test (`U10.rescreen`, `U10.displayed`) |
| Logout 130 s before a live-clock impact; explicit leave during a burn; socket loss at 10,000,000x | PART. U16 rule tests with twins (`U16.throttle`, `U16.hold`, `U16.grace`); the logout before an impact is not one scenario |
| A stage dropped by one pad's rocket is solid to a rocket launched two minutes later | WRITTEN on real islands (second builder) |
| Debris on a free-return orbit viewed and claimed at +10 days; a viewer past the chain end | PART. The viewer past the chain's end is WRITTEN on a coast into the Moon's sphere (`U2.chainEnd`: "not computed this far ahead"; `U14.cap`); the claim at +10 days is not |
| A 65th vessel is still admitted | WRITTEN on real islands (second builder). Fragment merging beyond the budget: not built (1.L) |
| Every expiry row; churn | WRITTEN, rule tests with a twin per row (`expiry.*`, `pressure.*`) and the churn |

Found on real islands by this builder, each a fault of the code: a pilot lost the helm when the vessel changed islands (a merge, a split, a fork); an island waiting at its merge tick was put behind onto a clock of its own and never merged; an island on rails stepped through a fast encounter; a fragment shed late was removed when it parted; debris kept beside a ship for hours was swept when it left; the fate of a directory removal had no vessel; a census entry of a clear orbit could not be encoded.

## 7. For the next packages

- **session-switch**: `createLocalSession` is the session to switch to; the mission on it is the guard's flight and the golden hash (no re-baseline is needed for the switch as it stands). Builder 3A built what stood between it and the switch (section 1.G: the debug mutators, `universe` / `stores` / `planning`, the interfaces in place of the cast, every island in the snapshot, the objectives observer) and flew the first pass of the gate on it with the test-only switch (the table of 1.G: tests/mission 39 of 39, the transfer and fleet flights equal, the conformance 72 of 72); what is left before World can be deleted is the last paragraph of 1.G. THE HELD SHIP for the note to players: a second ship left on a conic that meets the air flies its entry by itself, at full fidelity, about any body, from the moment it reaches the air; while it does, rails warp is refused by name ("Cannot warp on rails: <name> is in an atmosphere (about <body>)") and physics warp works; its loss does not fail the objectives of the craft the pilot flies.
- **server-persistence**: implement `UniverseStorage` (batches in order; `durableSeq` releases provisional events) and `UniverseTimeSource`. The executors: `Universe.plan(budget, factsOf)` gives every island's lane, target, limit, due tick and acceptance window; `UniverseHost.run` is the in-process executor to model the real-time and trailing lanes on (it steps while something must be integrated and coasts otherwise, never past `limitTick`, and reports an island short of its due tick as behind). THE JOURNAL is the host's rows (`DirectoryWrite` kind `journal`): replay them in order with `replayJournal` on the island of a checkpoint (`host.checkpoint`); a row of kind `add` carries the vessel by value (encode it with the vessel codec). After a restart: `resume(liveTick, buildChanged)`, `noteOutage(from, to)`, and `HostOptions.materialise` hands the host the stored vessel of a row. Nothing in src/universe reads a clock or starts a timer: `nextDueUpMs()` says when to call `run()` (the host's `settle()` does).
- **netcode-client**: `clockTickAt` / `clockUpMsAt` are the closed form both sides evaluate. `InputAcceptance` (`Universe.acceptInput`) is where a stamped input is applied: at its stamp when the island has not stepped it, at the island's tick when late (`retimed`), dropped beyond `clock(up) + time.roundTripAllowance`; `IslandPlan.acceptanceTicks` is the window (the jitter buffer in the real-time lane, L in the trailing lane); the acknowledgement is `HostListener.inputApplied(accountId, islandId, seq, stampTick, appliedTick)`. Operations for replicas: `AdvanceReport.ops` of `HostListener.advanced` with `HostOptions.recordOps` (each an `AppliedOp` with its stamp and vessel id).
- **contact-docking**: first-touch detection calls `Universe.commit(islandId, epoch, vesselId)`: the host then treats the island's copy as the vessel itself (`handover` to the island). The U5 clearing effect `{ kind: 'clearing', islandId, a, b, later, on, accel, tick }` reaches the island today only as `setClearing({ a, b, sinceTick }, on)` (journaled as a row of kind `clearing`); the producer of the clearing INPUT you build is `UniverseHost.exec`'s `clearing` case: it has the island, the pair, WHICH OF THE TWO ARRIVED LATER (`later`), the acceleration (m/s^2 along the line of centres, sized for `claim.clearingTime`, capped at `claim.clearingAccelMax`) and the tick, and it must hand them over as ONE stamped island input (`stamp(island)` of islands.ts gives the directory's stamp) in place of the `setClearing` call. `dock` / `undock` keep the ids of ARCHITECTURE 3. Fragments beyond the vessel budget: the host never refuses a vessel born in an island (`Universe.born`).

**Added by builder 3B:**

- **server-persistence**: `UniverseStorage` and `UniverseTimeSource` as before. THE EXECUTOR: model it on `UniverseHost.runAwaited` (it awaits the terrain that is on its way and never a refusal; `terrainRefusals()` says what holds). MIGRATION: `host.emigrate(islandId)` -> `MigratingIsland` (bytes and what the host kept beside them) -> `otherHost.immigrate(m)`; refused during contact; no epoch change (fence when the receiver is another shard: the copies of the island are released by a fence, U4). `HostOptions.materialise` hands a host the stored vessel of a row. MESSAGES: one `HostMessages` per host; per session `take(accountId)` every control tick, `key` / `delta` / `durable` / `relevant` at their rates; CALL `session.setOwnSlot(key.ownSlot)` BEFORE EVERY KEY; send `handles` before a frame that names strings. SIZES: 0.7 kB a passive row in memory and stored; an `islandEnter` is the island (2 to 8 kB a vessel), sent again when the island re-forms. The neighbour list costs 1.7 % of a core with 1,000 islands; `mergePass` is quadratic in the islands of one clock about one body (not measured at 1,000: 1.L). The journal: rows of kind `add` hold a vessel by value; the seats it brings are `input` rows after it. A held advance writes no row.
- **netcode-client**: section 1.F is yours: the rule of `islandEnter`, `inputAck` before it, slots, the provisional flag and `durable`, the cost of another pilot's input. `clockTickAt` / `clockUpMsAt` are the closed form; `InputAcceptance` is where a stamped input is applied. A pilot keeps the helm through a merge, a split and a fork (the island it is in changes: an `islandEnter`).
- **contact-docking**: first-touch detection calls `Universe.commit(islandId, epoch, vesselId)`. The clearing effect and its hand-over: section 4. Islands merge BEFORE the armed margin at any closing speed (D31): both craft are members of one island when your contact evaluation begins; the merge tick is in the journal (`mergeAt`). Fragments beyond the vessel budget: nothing merges them (1.L). `dock` / `undock` keep the ids of ARCHITECTURE 3; a vessel born in an island gets `joinedTick` = that tick in its row (seniority counts from there).
- **session-switch**: 1.G (3A). The two host faults it lists are fixed (2cf5e38); `LocalUniverseSession.lost` may read `fate.vessel` and `fate.bodyId` for every removal now.

## 8. Known limits

**Numbers that are no rules field (lead remark (f)).** Each is derived from a rules field, a protocol constant, or listed here as a literal that a player can meet:

| Number | Where | What it is | A player sees |
|---|---|---|---|
| 60 s | `clockPlan.planClock` (`ticksOf(60)`) | a clock at 1x within a minute of its lead cap or carry limit says so in `limitedBy` (D5) | the sentence in the time strip a minute early |
| 1 day | `clockPlan.screenWindowTicks` (also `conjunctionsOf`), `fates.ts` (three places) | the shortest window a warp is screened over; how far a fate's chain is computed when its pacing clock ended or its horizon search needs more | how far ahead an encounter is announced at low warp |
| 20 s x rate | `screenWindowTicks` | the screening window grows with the rate | the same |
| 5 numbers of `SchedulerRules` | contracts/universe.ts (D24) | 6.2, 7.3: `lagTauDivisor` 20, `lagZeroTau` 4 s, `jitterControlTicks` 2, `neighbourRefresh` 10 s, `deferredSlice` 60 s | nothing directly (the neighbour refresh bounds how late a parked ship that just appeared is admitted) |
| 2048 | conjunction `MAX_REVOLUTIONS` | most revolutions of a closed patch one chain searches; past it "not computed this far ahead" | an echo label after decades of one orbit |
| 16,000 m/s | `clockPlan.targetApproach` | the widest closing speed the target's approach search allows for | none (a bound of a search) |
| 1 s, 20 x 6 ticks | `clockPlan.mayLeave`, `claims.reachesBallistically` | sampling steps of the 30 s ballistic looks (the 30 s are rules fields) | none |
| 2^52 - 1 ticks | `messages.CENSUS_FOR_EVER_TICKS` | "for ever" in a census entry (the wire's largest offset) | none |
| 16 | `host.SHELL_GRIDS_KEPT` | grids of the neighbour scan kept at once (a cache) | none |
| 64, 1024 | `host.farSaid`, `host.settle` | guards against effects that do not settle (a throw, never a silent stop) | none |
| 45 s | `fuzz.test.ts` | slack of the fuzzer's U5 bound for the report interval | none (a test) |

Nothing a player can see was removed by this builder; D15's lifetime and D35's bases are rules fields counted from the right tick.

**Limits stated by the first and second builders, still true:**

(Second builder: `UniverseHost` now calls `sweepIfDue` and `recoverResting` at its control-tick cadence and proposes admissions (formation, the neighbour list); the pressure rule under load, the sweep at 50,000 rows and every other line below stand as written.)

- THE PRESSURE RULE WAS NOT SEEN UNDER LOAD: the churn on staging rules plateaus at 162 objects, far under
  the threshold, so the pressure rule never engages there (it is tested with a cap of 20 and of 6 in
  `expiry.test.ts`). A churn at the default retention against a small cap is not written.
- `sweep` visits every row and, under pressure, sorts every owner: not measured at 50,000 rows.
- `screenObjects` looks at every wanderer for every mover (no index over them); two patches about different
  bodies are sampled at a uniform step (decision D3).
- A cohort clock is made on first use and never dropped.
- `claim.reservationReleaseDelay` and `claim.clearingTimeout` are counted in the ISLAND's ticks at its
  reports: their resolution is the report interval of the host.
- `timeRules.ts` tells two refusals apart by their text (`/carry limit/`, `/encounter|closely/`): a reason
  code on `TimeAnswer` is the clean form.
- A proposal on a shared clock that a present member does not answer LAPSES at the end of the ready-check
  (it is not accepted by silence); U6 says only that an idle or disconnected member does not block.
- The launch-slot model run counts light vehicles; the per-class figures (a heavy vehicle has the heavy
  pads only) are asserted on `usablePads`, not by a run per class.

## 9. The mutation table (lead remark (a); 1.R)

Rule (its switch in `src/universe/ruleSwitch.ts`, whose table says what is off) / the test in `tests/universe` that carries the twin / the twin's result with that one rule off. 151 switches, 159 twins (a switch may be tagged in two tests), every one RED; the 279 tests of the six rule files and merge-approach pass with nothing off. Made again with `npx vitest run tests/universe --reporter=json --outputFile=<file>` and `node out/scratch/.../mutsum.mjs <file> --table`, or read off the names `MUTATION <id> off: RED <- <title>` of any run.

| Switch | File | Test | Rule off |
|---|---|---|---|
| `U1.head` | rules-u1-u5 | a head never decreases: an island cannot report an earlier tick and a state cannot be set in the past | red |
| `U1.jumpBack` | rules-u1-u5 | nobody can jump back | red |
| `U1.report` | rules-u1-u5 | a head never decreases: an island cannot report an earlier tick and a state cannot be set in the past | red |
| `U10.displayed` | rules-u6-u11 | a later commit is re-screened against a clearance already granted: untilTick is shortened, but never to a tick the client has displayed | red |
| `U10.rescreen` | rules-u6-u11 | a later commit is re-screened against a clearance already granted: untilTick is shortened, but never to a tick the client has displayed | red |
| `U10.screen` | rules-u6-u11 | before a rate above 4x the whole interval is screened: the clock is at 1x from 10 s before an encounter | red |
| `U11.contact` | rules-u6-u11 | a ram inside 30 s does block it, and so does contact | red |
| `U11.notice` | rules-u6-u11 | a station-keeping neighbour at 100 m does not block a departure; the others see a notice for 10 s; it takes effect at the stamped tick | red |
| `U11.proximity` | rules-u6-u11 | a station-keeping neighbour at 100 m does not block a departure; the others see a notice for 10 s; it takes effect at the stamped tick | red |
| `U12` | rules-u12-u19 | two passive vessels inside each other have no "when" in which to collide: no island, no timer, nothing moves | red |
| `U13.due` | rules-u12-u19 | up to its horizon a passive vessel is passive and solid; its fate is an unattended run started when its pacing clock reaches the horizon | red |
| `U13.owner` | rules-u12-u19 | a ship and a piece of debris alike; unless its owner flies it first | red |
| `U13.reach` | rules-u12-u19 | when a private pacing clock ends, the object is resolved un-paced at once if nothing of another owner is within reach of its arc; otherwise the live clock paces it | red |
| `U13.ship` | rules-u12-u19 | the fate of a SHIP is an unattended run at full fidelity: an island of its own on its pacing clock, opened at the horizon | red |
| `U13.unpaced` | rules-u12-u19 | when a private pacing clock ends, the object is resolved un-paced at once if nothing of another owner is within reach of its arc; otherwise the live clock paces it | red |
| `U14.cap` | rules-u12-u19 | the directory alone extends a chain, lazily, at most forecastMaxPatches, as forecast worldline segments; a commit discards it | red |
| `U14.discard` | rules-u12-u19 | the directory alone extends a chain, lazily, at most forecastMaxPatches, as forecast worldline segments; a commit discards it | red |
| `U14.earliest` | rules-u12-u19 | a clock clamps to the earliest event of any member | red |
| `U14.segments` | rules-u12-u19 | the directory alone extends a chain, lazily, at most forecastMaxPatches, as forecast worldline segments; a commit discards it | red |
| `U16.contact` | rules-u12-u19 | a vessel is never taken from an island during contact | red |
| `U16.deadMan` | rules-u12-u19 | island with another owner's vessel: rotation zero after 250 ms, throttle closed after 2 s; the member counts as asking 1x and is forked when the others run on | red |
| `U16.grace` | rules-u12-u19 | after the reconnect grace a coasting vessel becomes passive at its head; an explicit leave during a burn closes the throttle at the leave tick and the vessel flies on unattended | red |
| `U16.hold` | rules-u12-u19 | a socket lost at 10,000,000x holds the private clock at max(last stamped tick, committed head): nothing runs on for years | red |
| `U16.latch` | rules-u12-u19 | solo island: latched 10 s, then the latch ends as a stamped input; the timers run on up-time and do not run while the universe is down | red |
| `U16.oneX` | rules-u12-u19 | island with another owner's vessel: rotation zero after 250 ms, throttle closed after 2 s; the member counts as asking 1x and is forked when the others run on | red |
| `U16.throttle` | rules-u12-u19 | after the reconnect grace a coasting vessel becomes passive at its head; an explicit leave during a burn closes the throttle at the leave tick and the vessel flies on unattended | red |
| `U17` | rules-u12-u19 | no clock runs further ahead of the live clock than the cap; hold is always available | red |
| `U17` | rules-u6-u11 | is refused when the interval contains its horizon, or passes the lead cap, each with the tick that is allowed | red |
| `U18.behind` | rules-u12-u19 | an island that cannot hold real time leaves onto its own clock below 1x and is shown as behind; nobody else is affected; it rejoins by a jump when quiescent | red |
| `U18.quiescent` | rules-u12-u19 | an island that cannot hold real time leaves onto its own clock below 1x and is shown as behind; nobody else is affected; it rejoins by a jump when quiescent | red |
| `U18.rejoin` | rules-u12-u19 | an island that cannot hold real time leaves onto its own clock below 1x and is shown as behind; nobody else is affected; it rejoins by a jump when quiescent | red |
| `U19.hour` | rules-u12-u19 | an outage longer than one hour extends every expiry deadline by its length; a shorter one extends nothing | red |
| `U19.outage` | rules-u12-u19 | an outage longer than one hour extends every expiry deadline by its length; a shorter one extends nothing | red |
| `U19.upTime` | clocks | does not advance while the universe is down: up-time is frozen | red |
| `U19.upTime` | pads | after a disconnect on the pad the vehicle is rolled back after 60 s of up-time; pad dwell does not expire across a 40 s outage | red |
| `U19.upTime` | rules-u12-u19 | solo island: latched 10 s, then the latch ends as a stamped input; the timers run on up-time and do not run while the universe is down | red |
| `U19.upTime` | rules-u12-u19 | every duration of the rules names one base; up-time timers do not expire while the universe is down; expiry runs on the wall clock | red |
| `U19.wall` | rules-u12-u19 | every duration of the rules names one base; up-time timers do not expire while the universe is down; expiry runs on the wall clock | red |
| `U2.chainEnd` | rules-u1-u5 | the window ends at the horizon (fate pending) and at the end of the computed chain (not computed this far ahead) | red |
| `U2.exempt` | rules-u1-u5 | the limit is infinite for the owner, for a linked pilot and for a vessel with no owned craft | red |
| `U2.guard` | rules-u1-u5 | the limit is anchored to the live clock, never to the head, and the guard band is a hard bound | red |
| `U2.horizon` | rules-u1-u5 | the window ends at the horizon (fate pending) and at the end of the computed chain (not computed this far ahead) | red |
| `U2.limit` | rules-u1-u5 | a passive vessel is solid from its head to min(horizon, limit, chainEnd), and an echo outside | red |
| `U2.liveAnchor` | rules-u1-u5 | the limit is anchored to the live clock, never to the head, and the guard band is a hard bound | red |
| `U2.minimum` | rules-u1-u5 | the limit is the minimum over the owned craft: a 30-day ferry docked to a 6-year station makes a 30-day assembly | red |
| `U2.reserved` | rules-u1-u5 | a vessel reserved by another clock is an echo, with the offer that depends on who is ahead | red |
| `U3` | rules-u1-u5 | exists only on one clock, or between a vessel on a clock and a passive vessel its island has reserved inside its window | red |
| `U4.admit.distance` | rules-u1-u5 | ADMIT loads a copy inside the join distance and writes nothing: the head does not move, and other clocks may hold copies too | red |
| `U4.admit.window` | rules-u1-u5 | ADMIT loads a copy inside the join distance and writes nothing: the head does not move, and other clocks may hold copies too | red |
| `U4.commit.head` | rules-u1-u5 | COMMIT sets the head to the island tick and hands the vessel to the island; it is unconditional for the holder | red |
| `U4.commit.reservation` | rules-u1-u5 | COMMIT sets the head to the island tick and hands the vessel to the island; it is unconditional for the holder | red |
| `U4.journal` | rules-u1-u5 | grant, denial and release are journaled inputs of the island | red |
| `U4.losing.offer` | rules-u1-u5 | LOSING: the denied island loses its copy at the stamped tick and its pilot is offered a jump (behind) or hold and ask-to-advance (ahead) | red |
| `U4.losing.remove` | rules-u1-u5 | LOSING: the denied island loses its copy at the stamped tick and its pilot is offered a jump (behind) or hold and ask-to-advance (ahead) | red |
| `U4.order` | expiry | only passive, unreserved vessels expire: never one that is attended, in an island or reserved | red |
| `U4.order` | rules-u1-u5 | ORDER: a removal waits for the release of a reserved vessel, or enters the holding island as a remove input when it must act now | red |
| `U4.order.attach` | rules-u1-u5 | ORDER: an owner who attaches to a reserved vessel is seated on the holder's clock, in the holder's island (28.2: the owner's attach arriving during a reservation) | red |
| `U4.order.fate` | rules-u1-u5 | ORDER: the fate of a reserved vessel waits for the release (28.2: a fate arriving during a reservation) | red |
| `U4.order.safing` | pads | pad safing does not act on a reserved wreck: its removal waits for the release (28.2: pad safing arriving during a reservation) | red |
| `U4.release.delay` | rules-u1-u5 | RELEASE: a fly-by within 1 km without contact leaves the head unchanged and releases the reservation after 10 s outside the armed margin | red |
| `U4.release.dissolve` | rules-u1-u5 | RELEASE when the island dissolves and when its epoch is fenced | red |
| `U4.release.fence` | rules-u1-u5 | RELEASE when the island dissolves and when its epoch is fenced | red |
| `U4.reserve.exclusive` | rules-u1-u5 | LOSING: the denied island loses its copy at the stamped tick and its pilot is offered a jump (behind) or hold and ask-to-advance (ahead) | red |
| `U4.reserve.fence` | rules-u1-u5 | RESERVE: an island never steps a tick with an unreserved copy inside the armed margin; the grant is in memory, epoch-fenced, and does not move the head | red |
| `U4.reserve.headStays` | rules-u1-u5 | RESERVE: an island never steps a tick with an unreserved copy inside the armed margin; the grant is in memory, epoch-fenced, and does not move the head | red |
| `U4.reserve.hold` | rules-u1-u5 | RESERVE: an island never steps a tick with an unreserved copy inside the armed margin; the grant is in memory, epoch-fenced, and does not move the head | red |
| `U4.reserve.window` | rules-u1-u5 | RESERVE is refused outside the solid window (the limit of the craft's owner, anchored to the live clock: no claim past a carry limit) | red |
| `U5.approach` | rules-u1-u5 | ends when the two have first been Ra + Rb + 5 m apart, and a vessel approached from afar is not a U5 pair | red |
| `U5.clear` | rules-u1-u5 | ends when the two have first been Ra + Rb + 5 m apart, and a vessel approached from afar is not a U5 pair | red |
| `U5.pair` | rules-u1-u5 | a vessel that becomes solid inside another: contact off for the pair, the later arrival pushed clear, and recovered when 30 s do not clear it | red |
| `U5.recover` | rules-u1-u5 | a vessel that becomes solid inside another: contact off for the pair, the later arrival pushed clear, and recovered when 30 s do not clear it | red |
| `U6.approach` | rules-u6-u11 | steps down before the selected target's closest approach: 50x from 60 s, 1x from 10 s before it | red |
| `U6.atOnce` | rules-u6-u11 | a private clock runs at what its host asks, at once, up to what the situation allows | red |
| `U6.follow` | rules-u6-u11 | follow accepts automatically; an idle or disconnected bound member does not block; a ready-check that nobody answers lapses | red |
| `U6.horizonStop` | rules-u6-u11 | stops at the horizon of a member and drops to the physics warp there | red |
| `U6.idle` | rules-u6-u11 | follow accepts automatically; an idle or disconnected bound member does not block; a ready-check that nobody answers lapses | red |
| `U6.interval` | rules-u6-u11 | a shared clock changes above 1x by a proposal with a ready-check; one open per clock; one new per account per 30 s | red |
| `U6.ladder` | rules-u6-u11 | follows the altitude ladder on rails and is 1x inside a launch range | red |
| `U6.lapse` | rules-u6-u11 | follow accepts automatically; an idle or disconnected bound member does not block; a ready-check that nobody answers lapses | red |
| `U6.launchRange` | rules-u6-u11 | follows the altitude ladder on rails and is 1x inside a launch range | red |
| `U6.oneOpen` | rules-u6-u11 | a shared clock changes above 1x by a proposal with a ready-check; one open per clock; one new per account per 30 s | red |
| `U6.physics` | rules-u6-u11 | is 1-4x while anything on the clock is integrated (U15: burns run on the vessel's own clock at 1-4x) | red |
| `U6.proposal` | rules-u6-u11 | a shared clock changes above 1x by a proposal with a ready-check; one open per clock; one new per account per 30 s | red |
| `U7.island` | rules-u6-u11 | when the rate comes to 4x or below the vessel is handed to an island before any control input is accepted | red |
| `U7.stamp` | rules-u6-u11 | above the physics warp the committed head trails the schedule by the stop window, and a stop lands at max(stamp, head) | red |
| `U7.stopWindow` | rules-u6-u11 | above the physics warp the committed head trails the schedule by the stop window, and a stop lands at max(stamp, head) | red |
| `U8.arrival` | rules-u6-u11 | is refused when the arrival would pass something inside Ra + Rb + 50 m within 30 s | red |
| `U8.coasting` | rules-u6-u11 | a coasting vessel jumps to any later tick: its head is there, on its coast; a vessel that is not coasting does not jump | red |
| `U8.encounter` | rules-u6-u11 | is refused for a screened encounter on the way, with the latest clean tick 10 s before it; the chained jump passes it at 1x | red |
| `U8.hold` | rules-u6-u11 | HOLD is rate 0: the pilot stays seated while the vessel is, for every purpose, passive | red |
| `U8.horizon` | rules-u6-u11 | is refused when the interval contains its horizon, or passes the lead cap, each with the tick that is allowed | red |
| `U8.joinDistance` | rules-u6-u11 | a jump onto another pilot's clock is refused inside the join distance of an attended vessel whose pilot is not linked | red |
| `U8.jump` | rules-u6-u11 | a coasting vessel jumps to any later tick: its head is there, on its coast; a vessel that is not coasting does not jump | red |
| `U8.meet` | rules-u6-u11 | MEET fixes a tick not earlier than either pilot; each warps there privately and they link on arrival | red |
| `U8b.asked` | rules-u6-u11 | (ii) on the clock asked for when the vessel is already solid to it; (iii) else on the live clock when the way is clean; (iv) else at the head on a private clock | red |
| `U8b.clean` | rules-u6-u11 | (iii) is not taken when the interval to the live clock contains a horizon: the pilot resumes at the head | red |
| `U8b.live` | rules-u6-u11 | (ii) on the clock asked for when the vessel is already solid to it; (iii) else on the live clock when the way is clean; (iv) else at the head on a private clock | red |
| `U9.accept` | rules-u6-u11 | is granted when the group is coasting, the way is clean, the target is inside its carry limit and its pilot accepts; the visitor joins as a guest | red |
| `U9.carry` | rules-u6-u11 | an idle occupied group is not advanced past its carry limit: refused with the tick the limit allows; its owner at the keys may accept it | red |
| `U9.coasting` | rules-u6-u11 | is refused when a vessel of the group is not coasting | red |
| `U9.cooldown` | rules-u6-u11 | while a request is open the group accepts no further visitors; after a refusal the same account waits 5 minutes | red |
| `U9.oneVisitor` | rules-u6-u11 | while a request is open the group accepts no further visitors; after a refusal the same account waits 5 minutes | red |
| `carry.accepted` | clocks | is the minimum over craft whose owner has not accepted, anchored to the live clock; an owner who makes the request imposes none | red |
| `carry.limit` | clocks | caps untilTick: a clock that carries a craft whose owner has not agreed stops at that craft's limit | red |
| `clock.cohortLead` | clocks | cohort clocks keep a fixed lead of k buckets over it, through a resume window too | red |
| `clock.cooldown` | clocks | the warp-pinning guest (28.2): it does not slow the host, and cannot join again inside the cooldown: 60 s, and 30 minutes for a clock whose host forked away from it | red |
| `clock.guestForks` | clocks | a guest never binds anyone: a guest who asks for another rate forks, and the host keeps its rate | red |
| `clock.liveFork` | clocks | everybody on the live clock is bound and the rate is fixed: asking for another rate forks a private clock at the same tick | red |
| `clock.lowest` | clocks | linked pilots on one clock are bound: the clock is shared and runs at the lowest request | red |
| `clock.resume` | clocks | runs at 1x from the lobby epoch and is a persisted mapping: held for the resume window after a restart | red |
| `clock.shedGuests` | clocks | when the host changes its rate, a guest who follows comes along and one who does not forks at the old rate | red |
| `clock.sticky` | clocks | is sticky: an island that splits keeps one clock and its members stay solid to each other | red |
| `expiry.account` | expiry | sampled arcs are kept 24 h; an account with no ships is deleted after 90 days without a session | red |
| `expiry.anchor` | expiry | a craft docked in an assembly is kept while any craft of it has an unexpired owner; a lapsed craft becomes unowned-attached and is never removed alone; the anchor role passes | red |
| `expiry.arcs` | expiry | sampled arcs are kept 24 h; an account with no ships is deleted after 90 days without a session | red |
| `expiry.debris` | expiry | debris goes 2 h after it left every island; the budgets are 24 pieces per account and a cap of unowned objects per sphere, oldest first | red |
| `expiry.debrisBudget` | expiry | debris goes 2 h after it left every island; the budgets are 24 pieces per account and a cap of unowned objects per sphere, oldest first | red |
| `expiry.docked` | expiry | a craft docked in an assembly is kept while any craft of it has an unexpired owner; a lapsed craft becomes unowned-attached and is never removed alone; the anchor role passes | red |
| `expiry.fragment` | expiry | a landed wreck goes after 2 h; a fragment under 50 kg is not kept as a passive object at all; a vessel beyond the lost distance is removed as lost | red |
| `expiry.leftIsland` | expiry | debris is kept two hours after it LEFT every island: a piece that stayed beside its ship for three hours is not removed by the first sweep after it parts | red |
| `expiry.lost` | expiry | a landed wreck goes after 2 h; a fragment under 50 kg is not kept as a passive object at all; a vessel beyond the lost distance is removed as lost | red |
| `expiry.owned` | expiry | a craft with a command part and an owner is kept 14 days after the owner's last session, then becomes unowned, then goes after 48 h; any session renews it | red |
| `expiry.passiveOnly` | expiry | only passive, unreserved vessels expire: never one that is attended, in an island or reserved | red |
| `expiry.renew` | expiry | a craft with a command part and an owner is kept 14 days after the owner's last session, then becomes unowned, then goes after 48 h; any session renews it | red |
| `expiry.slotCap` | expiry | ship slots: 10 craft per account, counting craft abandoned while docked for as long as their assembly exists | red |
| `expiry.slots` | expiry | ship slots: 10 craft per account, counting craft abandoned while docked for as long as their assembly exists | red |
| `expiry.soiCap` | expiry | debris goes 2 h after it left every island; the budgets are 24 pieces per account and a cap of unowned objects per sphere, oldest first | red |
| `expiry.unowned` | expiry | a craft with a command part and an owner is kept 14 days after the owner's last session, then becomes unowned, then goes after 48 h; any session renews it | red |
| `expiry.wreck` | expiry | a landed wreck goes after 2 h; a fragment under 50 kg is not kept as a passive object at all; a vessel beyond the lost distance is removed as lost | red |
| `merge.predicted` | merge-approach | headOn at 7 km/s: in step, with one island lagging two seconds, on rails in jumps of ten seconds, and with one island under thrust | red |
| `merge.predicted` | merge-approach | headOn at 14 km/s: in step, with one island lagging two seconds, on rails in jumps of ten seconds, and with one island under thrust | red |
| `merge.predicted` | merge-approach | crossing at 7 km/s: in step, with one island lagging two seconds, on rails in jumps of ten seconds, and with one island under thrust | red |
| `merge.predicted` | merge-approach | crossing at 14 km/s: in step, with one island lagging two seconds, on rails in jumps of ten seconds, and with one island under thrust | red |
| `pad.booking` | pads | seats the pilot on the live clock at the live tick, on the pad asked for, and books one planning cycle | red |
| `pad.class` | pads | a pad hosts its class and anything smaller; a vehicle no class takes is refused; mass and diameter limits are rules data | red |
| `pad.cohortClock` | pads | a cohort slot seats the pilot on the cohort clock of its bucket; everyone in a bucket shares one clock | red |
| `pad.cohortHorizon` | pads | the earliest cohort slot is the first bucket in which a usable pad is free; none inside the horizon is said so | red |
| `pad.disconnect` | pads | after a disconnect on the pad the vehicle is rolled back after 60 s of up-time; pad dwell does not expire across a 40 s outage | red |
| `pad.extension` | pads | maxStay starts when the session flies to the craft: 300 s of the pad's clock, one extension while engines run, an up-time cap that only rolls back | red |
| `pad.maxStay` | pads | maxStay starts when the session flies to the craft: 300 s of the pad's clock, one extension while engines run, an up-time cap that only rolls back | red |
| `pad.overlap` | pads | holds non-overlapping tick intervals; an interval grows only into free ticks | red |
| `pad.rangeSafety` | pads | range safety: below 5 km an impact point inside another pad's keep-out radius destroys the vehicle, as a journaled input | red |
| `pad.reservationHold` | pads | a seat the session has not flown to is held for reservationHold of up-time, then rolled back, the pad freed and the session told | red |
| `pad.rest` | pads | anything at rest inside a keep-out radius is recovered after 60 s of ticks | red |
| `pad.safing` | pads | the pad is free again after clearance and 20 s of safing, and wreckage inside the keep-out radius is removed then | red |
| `pad.stayCap` | pads | maxStay starts when the session flies to the craft: 300 s of the pad's clock, one extension while engines run, an up-time cap that only rolls back | red |
| `pressure.capOnlyFloors` | expiry | a launch is refused for the cap only when every remaining object belongs to an account seen inside its floor | red |
| `pressure.capRefusal` | expiry | a launch is refused for the cap only when every remaining object belongs to an account seen inside its floor | red |
| `pressure.engage` | expiry | above 70 % of the cap, abandoned ships go before any launch is refused: single-session accounts first, then by oldest last session, down to the floors | red |
| `pressure.floor` | expiry | above 70 % of the cap, abandoned ships go before any launch is refused: single-session accounts first, then by oldest last session, down to the floors | red |
| `pressure.order` | expiry | above 70 % of the cap, abandoned ships go before any launch is refused: single-session accounts first, then by oldest last session, down to the floors | red |
| `queue.classFirst` | pads | a freed heavy pad goes to the heavy queue first, as the requests came; a withdrawn pad refuses what no other pad takes | red |
| `queue.estimate` | pads | the estimate is honest: never less than the timetable allows, and later for a later place | red |
| `queue.oneSpawn` | pads | a request whose class has no free pad WAITS: it is neither refused nor moved to another clock; the session is told its place and an estimate | red |
| `queue.order` | pads | a pad that frees seats the first in the queue; the others are told their new place; a cancel ends a request | red |
| `queue.place` | pads | the place belongs to the session: a resume inside the grace keeps it and is told again; lost past the grace, or taken over, it is dropped | red |
| `queue.resume` | pads | the place belongs to the session: a resume inside the grace keeps it and is told again; lost past the grace, or taken over, it is dropped | red |
| `queue.waits` | pads | a request whose class has no free pad WAITS: it is neither refused nor moved to another clock; the session is told its place and an estimate | red |
| `queue.withdrawn` | pads | a freed heavy pad goes to the heavy queue first, as the requests came; a withdrawn pad refuses what no other pad takes | red |
