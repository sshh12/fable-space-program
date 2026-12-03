# netcode-client: hand-off (running state)

Package `netcode-client` (wave 5.1): `NetSession`, the client that makes a remote universe feel local.
Owned paths: `src/client/**`, `labs/net/**`, `tests/net/client/**`, `tests/unit/client/**`, this file.

## STATE: the newest line is the truth

- 2026-12-02, builder 1, step (b) first proof. THE HARNESS FLIES AND THE REPLICA HOLDS THE SERVER'S HASH. A
  headless `NetSession` bot behind the injector flies the first half minute of an ascent (throttle, lift-off by
  staging, pitch inputs eight times a second) against the in-process server at all six profiles: one
  `islandEnter`, no resync, the replica's island BIT-EQUAL to the server's at every settled control tick, what
  was drawn at a tick equal to the server's state at that tick to 3e-9 m without stalls; with 5 % stalls of
  200 ms every correction is a re-timed input (13 and 17 of them, largest 2.9 mm and 5.3 mm) and the hashes
  agree again after each. `tests/unit/client/solo.test.ts`, 6 of 6. Numbers in the table below.
- 2026-12-02, builder 1, step (a). The harness: `tests/net/client/harness/server.ts` (a `Universe`, its
  `UniverseHost`, `HostMessages`, and per socket the real `ServerDriver` + `ServerSession`),
  `tests/net/client/harness/world.ts` (bots behind `injectTransport` on loopback sockets, one virtual clock,
  the comparison of what a bot drew against the server's state at the same tick).

## Acceptance table (row, command, result per latency profile)

Profiles: `rtt0`, `rtt50`, `rtt150`, `rtt300` (round trips, ms), `rtt150-stalls`, `rtt300-stalls` (the same
with 5 % of the sends starting a stall of 200 ms; `roundTripProfile` of src/net).

| Row of the brief | Command | Result |
|---|---|---|
| Harness and replica, first proof (not a row of the brief): 30 s of ascent, staging, pitch inputs | `node tools/dev/heavy.mjs --class=cpu -- npx vitest run tests/unit/client/solo.test.ts` | 6 of 6. Corrections (count, largest): rtt0 0; rtt50 0 (1 input re-timed, below tolerance); rtt150 0; rtt300 0; rtt150-stalls 10, 2.9 mm (13 re-timed); rtt300-stalls 14, 5.3 mm (17 re-timed). Hashes equal at 741 / 631 / 656 / 734 / 532 / 577 settled control ticks, none different. Drawn against the server at the same tick: 0 m, 3e-9 m, 0 m, 0 m, 3.3 mm, 5.4 mm (own craft under thrust; the bound of 13.5 is 0.5 m for ANOTHER pilot's craft). Reversals 0. |
| Solo ascent to orbit, entry, lunar touchdown at 150 ms | | not reached |
| ZERO REVERSALS in 1,000 seeded runs | | not reached |
| Observed flight, client B watches A | | not reached |
| Planning | | not reached |
| Recovery code and identity | | not reached |
| Two NetSessions in one island | | not reached |
| Warp at 10,000,000x | | not reached |
| Disconnect, hidden tab, shard recovery | | not reached |
| Session cost on the main thread | | not reached |
| Endpoint document | | not reached |
| The same bundle in Node and in Chrome | | not reached |

## What the client must do that the documents did not say (found by the harness)

1. **An own input takes the server's ROUTE, or the hashes part.** An input that reaches the server before its
   stamp is queued in the server's island and applied by the island when it comes to the stamp; a quiescent
   island (on the pad, coasting) makes ONE `step()` for it where it would otherwise have advanced on rails. A
   late input is applied at once at the island's tick. By island-core's invariant 9 the step count and the
   g-load filter of a member follow the sequence of `step` and `advanceTo`, so a replica that applies its own
   input at once at the tick it stands at is not the server's island from the first lever on the pad. THE
   REPLICA THEREFORE QUEUES: a lever sampled at control tick k is queued in the replica's island for k + 1,
   and k + 1 is the stamp the wire carries (8 ms of input latency, bought for a replica that is the server's
   to the bit). An input the server says was late is applied at once at the acknowledged tick.
2. **Inputs that land on one tick are applied in the order they were given.** The island sorts a tick's queue
   by (account, sequence); an input applied at once while a queued one is due is sorted with it. A stamped
   input that follows a LATE one applied at its own stamp tick reached the server while its island stood there:
   the replica applies it at once too (`PredictingReplica.arrivedAtStamp`), or the island puts it before the
   late one and the levers end in the wrong state.
3. **A key's or a delta's slot is the server's.** It is compared only against a state of the replica in which
   every operation up to that tick is applied: the poses are KEPT as samples and compared again inside every
   replay (`fixPoses`); a pose correction is made only for what nothing else in the log explains, so a re-timed
   input leaves no float32 attitude behind and the hashes agree again.
4. **The server's hash at a control tick holds the inputs queued in its island.** Between the arrival of an
   input and its stamp the two hashes are not comparable (the harness skips those ticks:
   `InProcessServer.inputQueuedAt`; 294 to 500 of about 1,030 control ticks in the flights above).

## Files and public API (so far)

- `src/client/net/netSession.ts`: `class NetSession implements FlightSession` (`start()`, `stop()`, `ready`,
  `held`, `terrainPending()`, `terrainRefusal()`, `netStats(): NetStats`, `openPredictions`, `memberStates()`,
  `activeVesselId`), `NetSessionOptions` (`defs`, `terrain`, `scheduler`, `connect(attempt, nextCandidate)`,
  `identity: { accountId, sign }`, `build`, `defsHash`, `cpuScore?`, `rules?`, `random?`, `renderRoot?`,
  `ringSeconds?`, `countBytes?`), `eventKey(e)`.
- `src/client/net/replica.ts`: `class PredictingReplica` (`enter`, `op`, `key`, `pose`, `controlState`,
  `commandEvent`, `ownInput`, `ownPending`, `confirm`, `refuse`, `advance(target)`, `stats`), `TOLERANCE`.
- `src/client/net/stores.ts`: `createNetStores`, `MutableStore`, `applyStoreMessage`.
- `src/client/net/wire.ts`: `wireOfControls`, `controlsOfWire`, `wireHold`, `inputsOfControlState`,
  `inputOfCommandEvent`.

## Requests filed

- `docs/requests/server-persistence-1.md`: a client message `resync` (the wire has none; the client reconnects
  and resumes to be sent its island again).
- `docs/requests/universe-directory-10.md` (to the lead): one home for `controlsOfWire`,
  `inputsOfControlState`, `inputOfCommandEvent` that src/client may import.

## What is left, in the lead's order

(a) done. (b) the presentation rule under a threshold watch, the zero-reversal line (1,000 seeded runs), the
long solo flights; then (c), (d), (e), (f) whole.
