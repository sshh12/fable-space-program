# netcode-client: hand-off (running state)

Package `netcode-client` (wave 5.1): `NetSession`, the client that makes a remote universe feel local.
Owned paths: `src/client/**`, `labs/net/**`, `tests/net/client/**`, `tests/unit/client/**`, this file.

## STATE: the newest line is the truth

- 2026-12-03, builder 2, RUNNING (this line is rewritten at its stop). Step (i) of the lead's order is in:
  `tests/unit/client/replica.test.ts` (`PredictingReplica` alone against a twin island, 10 tests) and
  `tests/unit/client/conformance.test.ts` (a `NetSession` against `createSession` in the same situation at
  the same tick, 9 tests). Found by them and mended: the checksum of an operation was never compared; a
  `NetSession` never predicted its patches again while its craft was integrated; `surfaceTargets` and the
  mission time were empty (`NetSession.setFlight`). `islandSlow` is taken as a CHECK of the replica (the
  dilation of an island is the pilot's CLOCK, not that message: see builder 2's notes below when written).
  The suite on HEAD: 8 files, 141 passed and 1 expected fail; IN THE WORKING TREE the expected fail (the
  two-pilot line) PASSES since F8's uncommitted change of src/universe/messages.ts (0.659 mm): its marker
  goes when F8's commit is in.

- 2026-12-02, builder 1, AT ITS STOP. Built and proven: (a) the harness, and of (b) the predicting replica
  (prediction ahead by the lead, the ring and its tail, the log, restore-and-replay, InputAck re-timing,
  IslandOp handling, pose samples, the presentation rule, the visual offsets) with THE ZERO-REVERSAL LINE:
  1,000 of 1,000 seeded runs clean on its second pass (commit 86518a94); ITS FIRST PASS HAD ONE FAULT IN
  1,000 (seed 714: point 10 below, mended and flown again from seed 0). MEASURED AND MISSED: the 1 mm line of
  two pilots in one island is 1.26 mm (request universe-directory-13). NOT BUILT: everything of (c), (d),
  (e), (f) and the rows of the table below marked "not
  reached"; nothing of them is thinned or stubbed, the code that is there is whole for what it does.
  `NetSession` has no `planning` member yet (the contract lets it be absent), draws nothing outside the pilot's
  island, and has no neutral snapshot before its first island (`snapshot()` throws before `ready`, as a
  `LocalSession`'s does).
- 2026-12-02, builder 1, step (b) first proof. A headless `NetSession` bot behind the injector flies the first
  half minute of an ascent against the in-process server at all six profiles: one `islandEnter`, no resync, the
  replica's island BIT-EQUAL to the server's at every settled control tick; with 5 % stalls of 200 ms every
  correction is a re-timed input and the hashes agree again after each.
- 2026-12-02, builder 1, step (a). The harness.

## Acceptance table (row, command, result per latency profile)

Profiles: `rtt0`, `rtt50`, `rtt150`, `rtt300` (round trips, ms), `rtt150-stalls`, `rtt300-stalls` (the same
with 5 % of the sends starting a stall of 200 ms; `roundTripProfile` of src/net). Every command goes through
`node tools/dev/heavy.mjs --class=cpu -- <command>`.

| Row of the brief | Command | Result |
|---|---|---|
| ZERO REVERSALS in 1,000 seeded runs of staging, overheating at the limit and a hard landing at crash tolerance, at every latency profile | `NET=1 REVERSAL_FROM=0 REVERSAL_COUNT=1000 REVERSAL_REPORT=out/scratch/netcode-client/reversals.jsonl npx vitest run tests/net/client/reversals.test.ts` (resumable: seeds in the report are not flown again); the slice of 18 in `npx vitest run tests/unit/client/reversals.test.ts` | MET on the second pass, with the reading stated here: 1,000 runs IN ALL (seed mod 3 is the kind, floor(seed / 3) mod 6 the profile: 55 or 56 runs of each of the 18 combinations), not 1,000 per profile. 0 reversals, 0 pieces rejoined, 0 vessels drawn again after vanishing, 0 staging events shown twice (1,764 shown, the server told of 1,764), 25,735 threshold outcomes shown and none before the server had made it, 0 predictions left open; 2,097 structural commands, 2,284 inputs re-timed; one `islandEnter` a run, no resync asked. 860 s of one core. THE FIRST PASS (commit d7f710b0) WAS 999 OF 1,000: seed 714 (staging, rtt150-stalls) showed a stage the server never fired, pieces that rejoined and a staging event twice; its cause and what was changed is point 10 below. CORRECTIONS IN THESE FLIGHTS ARE LARGE AND MANY, because every one of them ends in a threshold cascade (the stack falls back on its pad, the capsule burns, the lander breaks its legs) in which the replica holds parts at their limits until the server's outcome arrives: 5,394 corrections, 1,290 of them above 5 m ("RESYNCED"); largest per kind and profile, m: staging 6.5 / 9.6 / 14.8 / 22.3 / 32.4 / 54.2, overheat 0.008 / 0.07 / 0.86 / 7.1 / 7.2 / 16.9, landing 4.0 / 9.5 / 14.1 / 24.0 / 24.5 / 26.0 (rtt0, 50, 150, 300, 150-stalls, 300-stalls). The table of the report is printed by the test. |
| Solo ascent to orbit, entry and a lunar touchdown at 150 ms: no correction above tolerance outside the first second after a stall; count and size per latency; at 300 ms with stalls the flight completes | (the first 30 s of the ascent only) `npx vitest run tests/unit/client/solo.test.ts` | NOT MET AS WRITTEN: the three whole flights are not flown (they need rails, warp and the scripted mission pilot over the wire: step (c)). What is proven on 30 s of ascent with staging and pitch inputs eight times a second, 6 of 6 (on HEAD): corrections (count, largest) rtt0 0; rtt50 0 (1 input re-timed, below tolerance); rtt150 0; rtt300 0 (1 re-timed: the first lever, point 10); rtt150-stalls 10, 2.9 mm (13 re-timed); rtt300-stalls 20, 5.5 mm (15 re-timed). Replica bit-equal to the server at 741 / 631 / 656 / 695 / 532 / 557 settled control ticks, none different. Drawn against the server at the same tick: 0, 3e-9, 0, 7e-9 m without stalls; 3.3 mm and 5.5 mm with. |
| Two NetSessions in one island: both draw both vessels at the same predicted tick; a 0.04 m/s^2 RCS input by one mispredicted by the other by less than 1 mm at 150 ms | `npx vitest run tests/unit/client/twoPilots.test.ts` | NOT MET: 1.26 mm (0.881 mm measured at the 0.028 m/s^2 the thrusters gave). Both replicas are the server's island bit for bit (277 of 277 settled control ticks each), each pilot draws its own craft exactly (0 m), the watcher corrects twice (push on, push off). The whole error is the window in which the watcher has not heard of the input: its lead 142 ms + the pump after the input was applied + one way 75 ms = 250 ms; a control frame sent when the input is journaled would make it 0.94 mm (request universe-directory-13; the line is kept as `it.fails`). |
| Observed flight: B watches A's ascent from a neighbouring pad, burns at 500 m and 5 km | | not reached (the near tier is not built) |
| Planning (weak client, endpoint p95, cache hit rate, no main-thread task above 1 ms) | | not reached |
| Recovery code and identity | | not reached |
| Warp at 10,000,000x | | not reached (time requests are sent and the clock schedule is followed; no test) |
| Disconnect 5 s / 150 s, socket lost in warp, 200 ms stall, hidden tab, shard recovery | | not reached as tests. Built and used: the resume path (the session layer reconnects; the replica takes the `islandEnter` of a resume and keeps the tick it drew); a 200 ms stall changes nothing but the re-timed inputs above |
| Session cost on the main thread | | not measured |
| Endpoint document | | not reached |
| The same client bundle runs in Node and in Chrome | | Node only. No browser run was made; labs/net does not exist |
| (the lead's note of 2026-12-03) nothing depends on which definition library is live | `npx vitest run tests/unit/client/stagedLibrary.test.ts` | one flight of the first proof on data/staged over the live library (32 bodies, root `sun`), rtt150 with stalls: 7 corrections, largest 2.7 mm, hashes 490 of 490, no reversal. src/client names no body; the harness takes its bodies from the scenarios it is built on. Every number in this table was measured on HEAD after the activation was taken back (8cf3a12e) |
| Conformance of the fake session (tests/unit/fakes, 72 tests) on `NetSession` | | not run |

## What the client does that the documents did not say (each found by the harness)

1. **An own input takes the server's ROUTE, or the hashes part.** An input that reaches the server before its
   stamp is queued in the server's island and applied by the island when it comes to the stamp; a quiescent
   island (on the pad, coasting) makes ONE `step()` for it where it would otherwise have advanced on rails. A
   late input is applied at once at the island's tick. By island-core's invariant 9 the step count and the
   g-load filter of a member follow the sequence of `step` and `advanceTo`, so a replica that applies its own
   input at once at the tick it stands at is not the server's island from the first lever on the pad. THE
   REPLICA THEREFORE QUEUES: a lever sampled at control tick k is queued in the replica's island for k + 1,
   and k + 1 is the stamp the wire carries (8 ms of input latency, bought for a replica that is the server's
   to the bit). An input the server says was late is applied at once at the acknowledged tick. THIS IS A
   DEPARTURE from "input sampling on control ticks with stamped ticks" read as "stamped with the control tick":
   the sample is taken at the control tick, the stamp is the tick after it.
2. **Inputs that land on one tick are applied in the order they were given.** The island sorts a tick's queue
   by (account, sequence); an input applied at once while a queued one is due is sorted with it. A stamped
   input that follows a LATE one applied at its own stamp tick reached the server while its island stood there:
   the replica applies it at once too (`PredictingReplica.arrivedAtStamp`), or the levers end in the wrong state.
3. **A key's or a delta's slot is the server's.** It is compared only against a state of the replica in which
   every operation up to that tick is applied: the poses are KEPT as samples and compared again inside every
   replay (`fixPoses`); a pose is corrected only for what nothing else in the log explains, so a re-timed input
   leaves no float32 attitude behind and the hashes agree again.
4. **The server's hash at a control tick holds the inputs queued in its island.** Between the arrival of an
   input and its stamp the two hashes are not comparable (the harness skips those ticks:
   `InProcessServer.inputQueuedAt`).
5. **THE PRESENTATION RULE IS STRICTER THAN ARCHITECTURE 6.4 (a departure, decided by the reversal line).**
   Nothing is shown ahead of the server (neither the events of the replica's own steps nor the pilot's stage,
   abort or legs) while a member that is not held on the ground is under a threshold watch, or was within the
   span the client has predicted over and not yet heard of (lead + round trip + two control ticks). Without
   it the slice of 18 runs had two reversals: a retro motor's burn-out predicted for a stage the server had
   already crashed (seed 9), a main canopy predicted open that the server had failed (seed 16). With it the
   command is applied where the server's answer says, one round trip later; on the pad (held: no watch) and in
   free flight it is shown at once.
6. **One second of ring is not enough for a break-up.** An `outcome` waits its turn under the downstream
   budget (wire-protocol 0.8, point 6: 5.2 s old in the measured break-up); with a one-second ring a crash at
   300 ms asked for the island five times in twenty seconds. The ring keeps every tick for one second and one
   state in eight ticks for six (`tailSeconds`); older than that is a resync.
7. **`islandSlow` is not applied to the replica.** The replica's resource levels and temperatures are the
   server's by construction (same code, same inputs); the message's values are quantised and of an older
   tick, and writing them into a replica that is bit-equal would end that. (universe-directory's hand-off says
   "`islandSlow` values overwrite the replica's": for a client that does not predict.)
8. **A resync is a reconnect today** (request server-persistence-1): the wire has no client message for it.
9. **"RESYNCED" has no carrier in the session contract.** A correction above 5 m is counted
   (`NetStats.corrections.resynced`, `resyncedAtMs`) and nothing is blended; the HUD needs an event or a
   `LinkState` field for it (the lead's to decide; flight-hud-multiplayer reads it).
10. **A stamp beyond `clock(up) + roundTripAllowance` is DROPPED by the gateway session, silently, and the
    client then flies alone** (seed 714 of the reversal line, the one fault of its first pass). A time-sync
    burst whose probes all met a stall is off by up to half the stall; the first lever (throttle up) was
    stamped 266 ms ahead, dropped, never acknowledged, never sent again (the levers did not change); the
    client lifted off, the server's craft stood on its pad with its engines at zero, and A CRAFT THE SERVER
    HOLDS ON THE GROUND IS IN NO KEY: nothing corrected the client for five seconds, until its second stage
    command met another craft. What the client does now: (a) until the server has reported an input margin on
    the socket, the lead is held to `roundTripAllowance - rtt/2 - one tick` of the best sync sample (a first
    input can be late, never beyond the window; at 300 ms it is late once: 1 re-timed input in the solo
    flight); (b) a lever sample not acknowledged 2 s and a round trip after it was sent, with the link up, is
    taken out of the replica and the levers are stated again (`NetStats.inputsLost`). STILL OPEN, for the
    lead: a member the server holds landed or on rails while a replica integrates it is not seen by any key
    (keys list stepped members only); (b) covers the one way found into that state, not the state.
11. **A pose or an operation that an unanswered own input explains waits for the answer.** With a stage
    command held up by chained stalls the replica has shut its engines down and the server's still burn: the
    server's pose is 20 m/s off (beyond the island's correction bound of 10 m/s) and the server's `destroy`
    names a part the replica's craft no longer has. Neither is a reason for the island: the answer says where
    the command was applied and the replay from there mends both (`ReplicaStats.posesBeyondBounds`,
    `opsDeferred`). Without an unanswered input they are a resync, asked ONCE until the island has arrived.
12. **A craft entered into the universe with `seated: true` is admitted by no other island** (the harness:
    `InProcessServer.addScenarioCraft(..., { seated })`). Two craft 80 m apart entered that way stay two
    islands with a pilot in each, for ever; entered with `seated: false` the first seat's island admits the
    other. Stated for whoever spawns neighbours on a pad row (net-joint-gate): this client has only been
    flown in one island with a craft entered unseated.

## Files and public API

- `src/client/net/netSession.ts`: `class NetSession implements FlightSession` (also `PresentedHost` and
  `SeatHost` of src/sim/view: the snapshot is built by `Presenter` over the replica's island).
  `new NetSession(opts: NetSessionOptions)`; `start(): void`; `stop(): void`; `ready: Promise<void>`;
  `advance(realDt, onControlTick?)` (the replica is brought to the tick of the server's clock plus the lead at
  the scheduler's time, whatever `realDt` says); `snapshot()`, `peek()`, `setControls(inputs)`, `commands`,
  `universe`, `stores`; `held`, `terrainPending()`, `terrainRefusal()`; `netStats(): NetStats` (what
  `window.__test.net()` returns: `rttMs`, `inputMarginMs`, `leadMs`, `durableTick`, `corrections { count,
  maxSize, sizes, resynced, resyncedAtMs }`, `retimed`, `reversals`, `reversalKeys`, `rollbacks`, `replayTicks`,
  `deepestRollback`, `poseCorrections`, `enters`, `resyncsAsked`, `resyncReasons`, `bytes` per tier,
  `messages`, `predictedTick`, `serverTick`); `openPredictions`; `memberStates()`; `activeVesselId`.
  `NetSessionOptions { defs, terrain, scheduler, connect(attempt, nextCandidate): Transport, identity: {
  accountId, sign(nonce, serverId, build) }, build, defsHash, cpuScore?, rules?, random?, renderRoot?,
  ringSeconds?, tailSeconds?, countBytes? }`. `eventKey(e: SimEvent): string`.
- `src/client/net/replica.ts`: `class PredictingReplica(deps: IslandDeps, accountId, { ringTicks, tailTicks })`:
  `enter(message, bytes)`, `op(m)`, `key(m)`, `pose(tick, slot, pos, vel, att, rate)`, `controlState(tick,
  slot, controls)`, `commandEvent(tick, event)`, `ownInput(id, input): stamp`, `ownPending(id, input): stamp`,
  `confirm(id, appliedTick | null)`, `refuse(id): boolean`, `outcomeOf(id)`, `advance(target): Correction |
  null`, `stats: ReplicaStats`, `needsResync`, `floorTick`, `bytesAt(tick)`, `ringTicks()`. `TOLERANCE`
  (0.2 mm, 0.2 mm/s, 2e-5 rad), `TAIL_STRIDE`.
- `src/client/net/stores.ts`: `createNetStores(rules?)`, `MutableStore<T>`, `applyStoreMessage(stores, m)`
  (`pads`, `ships` with `removed` and `moved`, `assembly`, `roster`, `prompts`, `feed`, `rules`); `link` and
  `launchQueue` are set by the session.
- `src/client/net/wire.ts`: `wireOfControls`, `controlsOfWire`, `wireHold`, `sameWireControls`, `sameHold`,
  `inputsOfControlState`, `inputOfCommandEvent`.
- The harness: `tests/net/client/harness/server.ts` (`InProcessServer`: `addScenarioCraft(scenarioId, owner)`,
  `accept(transport)`, `pump()`, `hashes`, `poses`, `events`, `inputQueuedAt`), `world.ts` (`World.create({
  scenario, defs?, rules? })`, `addBot(accountId, profile)`, `seat(bot, vesselId)`, `run(seconds, until?)`,
  `finish()`; `Bot` with `pilot`, `drawn`, `hashes`, `events`, `reappeared`, `rejoined`, `stats`;
  `PROFILE_NAMES`, `profileOf(name, seed)`, `seeded(seed)`, `library()`), `reversalRuns.ts` (`reversalRun(defs,
  seed)`, `runOf(seed)`, `faultsOf(result)`).

## How to run and verify

```
npm run typecheck:paths -- src/client tests/net/client tests/unit/client
node tools/dev/heavy.mjs --class=cpu -- npx vitest run src/client tests/unit/client tools/dev/boundaries.test.ts
NET=1 REVERSAL_FROM=0 REVERSAL_COUNT=1000 REVERSAL_REPORT=out/scratch/netcode-client/reversals.jsonl node tools/dev/heavy.mjs --class=cpu -- npx vitest run tests/net/client/reversals.test.ts
node tools/dev/check-stubs.mjs
```
The brief's SELF-VERIFY line names `tests/net/client` beside the unit paths: vitest.config.ts includes
`tests/net/**` only under `NET=1` (and then nothing else), so it is two commands as above.

## Requests filed

- `docs/requests/server-persistence-1.md`: a client message `resync` (the client reconnects and resumes today).
- `docs/requests/universe-directory-12.md` (to the lead): one home for `controlsOfWire`,
  `inputsOfControlState`, `inputOfCommandEvent` that src/client may import. (First filed as -10 in commit
  133f278d; server-persistence then wrote a request of its own into that file under the same number: the
  working tree's `universe-directory-10.md` is theirs, and this package does not commit it.)
- `docs/requests/universe-directory-11.md` (to the lead): `vesselRemoved` of one vessel is sent twice to an
  owner aboard its island.
- `docs/requests/universe-directory-13.md` (to the lead): a control frame when another pilot's input is
  journaled, not when it has been applied (the 1 mm line).
- NOT FILED, for the lead and server-persistence to decide (point 10): the gateway session drops an input
  stamped beyond the allowance without a word; a `rateLimited`-like notice naming the dropped samples would
  let a client take them back at once instead of after two seconds.

## For the next packages

- **net-joint-gate**: the gateway glue of `tests/net/client/harness/server.ts` is what the client was proven
  against: `host.input(account, input, sample.applyTick)` per sample in order, the wire's sample number kept
  beside the host's input number and told to `ServerSession.inputApplied` when `take` hands out the
  acknowledgement, `commandResultOf` at once, a key a second and a delta at every control tick, `setOwnSlot`
  before every key, `setClock` at the welcome and at every own `clock`, `resync` on a resume. A client's stamp
  is the tick AFTER the control tick it sampled at. Contact (collisions, capture) was never in these flights.
- **flight-hud-multiplayer**: `SimSnapshot.time` comes from the server's `ClockState` (`limitedBy` of kind
  'held' while the replica waits for ground); predicted events carry `provisional: true`; `commandResult`
  events are emitted for every answered command; RESYNCED is `netStats().corrections.resynced` (point 9).
  `scenario` is null and `milestones` empty in a `NetSession`'s snapshot.
- **map-multiplayer**: `stores.census` is empty and `planning` is absent: nothing of step (c) or (e) exists.
- **app-integration-2**: `NetSession` needs a `Scheduler` (`RealScheduler` of src/net), a `connect` function
  (the endpoint reader, not built) and an identity (`sign`; not built). `snapshot()` throws before `ready`.

## What is left, in the lead's order

(b) the rest: the three long solo flights; observed flight inside the island with the 13.5 bounds asserted;
the fake session's conformance on `NetSession`; unit tests of `PredictingReplica` alone (it is covered only
through the bots). (c) whole: rails and warp tests (the schedule is followed, `untilTick` caps the goal; the
stop window of U7 stamps with the displayed tick), the near tier's conic blending, the relevant set and the
census store, the worldline fetch, `TimeView` offers and presence in snapshots of vessels outside the island,
the stores from live.json and the poller, weak-client mode. (d) whole: reconnect tests, resume without
RESYNCED, the endpoint document, identity (IndexedDB key, recovery code, duplicate tab), the keep-alive
worker. (e) whole: the planning providers and their chooser. (f) whole: the main-thread costs, the browser
run, labs/net, `window.__test.net()` wired to `netStats()`.

## The first three things a successor does

1. Run the suite and the line above, then write `tests/unit/client/replica.test.ts` on `PredictingReplica`
   alone (decoded frames of `tests/unit/net/fixtures`, `entry-breakup.fspw`): the bots prove it end to end,
   nothing proves its parts.
2. Observed flight inside the island: assert the 13.5 bounds in `twoPilots.test.ts` under main-engine thrust,
   and decide with the lead whether a control frame may travel when the input is JOURNALED (it travels when
   the input is applied: one pump and one way later than it could).
3. Step (c): the scripted mission pilot over the wire needs the snapshot's `scenario` and `milestones` (the
   server's objectives are not on the wire) and warp: start with `setRate` and the rails advance of the
   replica under a clock whose rate is not 1.
