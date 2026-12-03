# netcode-client: hand-off (running state)

Package `netcode-client` (wave 5.1): `NetSession`, the client that makes a remote universe feel local.
Owned paths: `src/client/**`, `labs/net/**`, `tests/net/client/**`, `tests/unit/client/**`, this file.

MEASURED MISSES, FIRST (each is said again where it belongs):

1. **THE FIRST ACCEPTANCE ROW IS NOT MET AT 150 ms FOR THE ENTRY**: with no stall on the link the entry has 20
   corrections beyond tolerance, the largest 8.8 mm, and a lever sample taken for lost (the ascent and the
   powered descent have none: 0 corrections). With stalls the descent at 150 ms has 4 corrections of 0.23 mm
   more than a second after a stall. All 18 flights (three flights, six profiles) COMPLETE.
2. **IN THE POWERED DESCENT THE REPLICA IS NOT THE SERVER'S ISLAND TO THE BIT at 300 ms and at both stall
   profiles**: 14 settled control ticks agree, then none (of 4,049 to 8,202), though the craft is drawn within
   5 mm of the server's all the way down (97 mm at 300 ms with stalls). Not found why. At 0, 50 and 150 ms
   45 of about 6,000 differ. In the entry 3 to 12 of 30,700 differ.
3. **A LEVER SAMPLE IS TAKEN FOR LOST in flights with no stall** (entry at 0 and 150 ms, descent at 50 and
   150 ms: one each; 19 and 30 in the descent with stalls). Every one costs two seconds on levers the server
   does not hold. Believed, not shown: the clock changes its rate under the client at a warp's end (request
   server-persistence-3).
4. **NOT REACHED**: steps (iii) but for the two-pilot line, (iv), (v), (vi) of the lead's order: the near
   tier and the observed flight's bounds, the census and its poller, reconnect and resume as tests, the
   endpoint document, identity, the planning providers, the main-thread costs, the browser line, labs/net.

## STATE: the newest line is the truth

- 2026-12-03, builder 2, AT ITS STOP (commit 19d13acc and this hand-off). The suite: `npx vitest run src/client
  tests/unit/client tools/dev/boundaries.test.ts` 10 files, 149 passed and 2 expected fails (the failing
  cases of requests universe-directory-15 and server-persistence-3: each turns the suite red the day its
  request is built, and its marker goes). Typecheck of src/client, tests/net/client, tests/unit/client OK.
  Nothing is running. What is in, by the lead's order:
  (i) `PredictingReplica` alone (11 tests) and the conformance of `NetSession` against `createSession` in the
  same situation at the same tick (9 tests, a table of 13 rows);
  (ii) the three solo flights with the scripted mission pilot over the wire, 18 of 18 completed (the table);
  rails and warp (a stop at 10,000,000x lands ONE TICK from the tick displayed at the key press); a dilated
  island (U18) through a slow-down and back;
  (iii) THE TWO-PILOT LINE IS GREEN: 0.659 mm at 0.04 m/s^2 (universe-directory's a765a60b; the marker is gone);
  the observed flight with the near tier is not built;
  the lead's words on builder 1's departures: section "The lead's words" below.
  Seven faults of the client were found by these and mended (points 13 to 19 below).
- 2026-12-02, builder 1, AT ITS STOP. Built and proven: (a) the harness, and of (b) the predicting replica
  (prediction ahead by the lead, the ring and its tail, the log, restore-and-replay, InputAck re-timing,
  IslandOp handling, pose samples, the presentation rule, the visual offsets) with THE ZERO-REVERSAL LINE:
  1,000 of 1,000 seeded runs clean on its second pass (commit 86518a94); ITS FIRST PASS HAD ONE FAULT IN
  1,000 (seed 714: point 10 below, mended and flown again from seed 0).

## Acceptance table (row, command, result per latency profile)

Profiles: `rtt0`, `rtt50`, `rtt150`, `rtt300` (round trips, ms), `rtt150-stalls`, `rtt300-stalls` (the same
with 5 % of the sends starting a stall of 200 ms; `roundTripProfile` of src/net). Every command goes through
`node tools/dev/heavy.mjs --class=cpu -- <command>`.

| Row of the brief | Command | Result |
|---|---|---|
| Solo ascent to orbit, entry and a lunar touchdown at 150 ms: no correction above tolerance outside the first second after a stall; count and size per latency; at 300 ms with stalls the flight completes | `NET=1 FLIGHT_REPORT=out/scratch/netcode-client/flights.jsonl npx vitest run tests/net/client/flights.test.ts` (resumable by flight and profile; `FLIGHTS=`, `FLIGHT_PROFILES=`); 450 s of one core for all 18 | COMPLETES 18 OF 18; NOT MET AT 150 ms FOR THE ENTRY (miss 1). The table below. The test is RED on these flights (it holds the row as written) and stays red until the entry's corrections are understood. |
| ZERO REVERSALS in 1,000 seeded runs of staging, overheating at the limit and a hard landing at crash tolerance, at every latency profile | `NET=1 REVERSAL_FROM=0 REVERSAL_COUNT=1000 REVERSAL_REPORT=out/scratch/netcode-client/reversals.jsonl npx vitest run tests/net/client/reversals.test.ts` (resumable); the slice of 18 in `npx vitest run tests/unit/client/reversals.test.ts` | MET by builder 1 on 86518a94 (1,000 of 1,000, its second pass; the reading: 1,000 runs IN ALL, 55 or 56 of each of the 18 combinations). FLOWN AGAIN by builder 2 as the tree changed: the line under the table says how far. THE ONE WAY KNOWN TO MAKE A REVERSAL is outside these runs: a lever sample the gateway drops without a word (`tests/unit/client/lostLever.test.ts`: nine ignitions shown that the server never made; request server-persistence-3). |
| Two NetSessions in one island: both draw both vessels at the same predicted tick; a 0.04 m/s^2 RCS input by one mispredicted by the other by less than 1 mm at 150 ms | `npx vitest run tests/unit/client/twoPilots.test.ts` | MET since a765a60b: 0.659 mm (0.462 mm measured at the 0.028 m/s^2 the thrusters gave). Both replicas the server's island at 277 of 277 settled control ticks, each pilot draws its own craft exactly. |
| Warp at 10,000,000x: a stop lands within one presentation frame of the tick displayed when the key was pressed | `npx vitest run tests/unit/client/warp.test.ts` | MET: the server's clock runs at 1x from ONE TICK before the tick displayed at the press (a presentation frame at that rate is 20,000,000 ticks); nothing is drawn past it (365 ticks in the three seconds after: 1x and the lead). At 10,000,000x the craft is drawn within 0.025 mm of the directory's own conic at the same tick; at 50x in a low orbit within 0.43 mm, never past `untilTick`, at most one tick ahead of the schedule; one key press is one time request. |
| Observed flight: B watches A's ascent from a neighbouring pad, the bounds of 13.5 per tier | | NOT REACHED: the near tier is not built (no `near` message is sent by any server yet either: server-persistence's hand-off, section 0). Inside one island the two-pilot line above is all that is measured; main-engine thrust and staging watched by a second session are not flown. |
| Planning (weak client, endpoint p95, cache hit rate, no main-thread task above 1 ms) | | not reached |
| Recovery code and identity | | not reached |
| Disconnect 5 s / 150 s, socket lost in warp, 200 ms stall, hidden tab, shard recovery | | not reached as tests. What exists: the session layer reconnects and resumes; the replica takes the `islandEnter` of a resume, applies its unanswered inputs on top and stands where it stood (`tests/unit/client/replica.test.ts`, "THE ISLAND SENT AGAIN"); a 200 ms stall is replayed in one restore and leaves the server's island to the bit (the same file, "A STALL"). In the flights the time sync of a connection starts empty at its welcome (server-persistence's fab0927f): not flown through a reconnect by this package. |
| Session cost on the main thread | | not measured |
| Endpoint document | | not reached |
| The same client bundle runs in Node and in Chrome | | Node only. No browser run was made; labs/net does not exist |
| (the lead's note) nothing depends on which definition library is live | `npx vitest run tests/unit/client/stagedLibrary.test.ts` | green on HEAD: one flight on data/staged over the live library (32 bodies). src/client names no body; the new tests take their bodies from the scenarios (the warp test: the root of the body tree, whichever it is) |
| Conformance of the fake session's line on `NetSession` | `npx vitest run tests/unit/client/conformance.test.ts` | section "Conformance" below: seven situations equal to the bit but for 13 stated rows; the ascent by shape |

THE SOLO FLIGHTS (the scripted mission pilot of src/pilot at the levers, `physicsWarp: false`; entry and
descent on 19d13acc, the ascent on e34da415: it makes no time request, and nothing it uses changed after).
"beyond" = corrections beyond the comparison tolerance in position (0.2 mm); "outside" = those more than a
second after a unit of the link that a stall held arrived. READ THE STALL COLUMNS WITH THIS: at 5 % of 60
sends a second about 17 units a second are held by a stall, so almost no second of a stall profile is
"outside", and the criterion excludes next to nothing there.

| Flight (s of flight) | Profile | Corrections: all / beyond / largest | Outside a stall's second | Re-timed / levers lost | Settled control ticks equal to the server's | Own craft drawn within |
|---|---|---|---|---|---|---|
| ascent to the parking orbit (593; periapsis 181 km; 1 islandEnter) | rtt0 | 0 | 0 | 0 / 0 | 3,361 of 3,361 | 0 |
| | rtt50 | 0 | 0 | 2 / 0 | 1,726 of 1,726 | 0 |
| | rtt150 | 0 | 0 | 0 / 0 | 1,782 of 1,782 | 0 |
| | rtt300 | 0 | 0 | 3 / 0 | 3,324 of 3,324 | 0 |
| | rtt150-stalls | 78 / 61 / 13.4 mm | 0 | 73 / 0 | 1,848 of 1,848 | 13.4 mm |
| | rtt300-stalls | 1,551 / 433 / 1.197 m | 0 | 1,715 / 0 | 3,904 of 3,905 | 1.197 m |
| entry to the ground of the flat sea (1,342; 2 or 3 islandEnter; 2 to 4 time requests) | rtt0 | 24 / 2 / 0.30 mm | 2 | 0 / 1 | 30,699 of 30,702 | 1.3 mm |
| | rtt50 | 1 / 0 / 0.06 mm | 0 | 3 / 0 | 30,699 of 30,704 | 0 |
| | rtt150 | 49 / 20 / 8.82 mm | 20 (8.82 mm) | 2 / 1 | 30,695 of 30,707 | 33 mm |
| | rtt300 | 2 / 0 / 0.10 mm | 0 | 7 / 0 | 30,756 of 30,762 | 0.02 mm |
| | rtt150-stalls | 27 / 2 / 85.9 mm | 0 | 44 / 0 | 30,546 of 30,550 | 85.9 mm |
| | rtt300-stalls | 47 / 1 / 0.27 mm | 0 | 120 / 0 | 30,831 of 30,834 | 0.9 mm |
| powered descent to the lunar ground (1,227; 2 islandEnter; 3 time requests) | rtt0 | 0 | 0 | 1 / 0 | 6,008 of 6,053 | 4.8 mm |
| | rtt50 | 0 | 0 | 2 / 1 | 5,928 of 5,973 | 4.9 mm |
| | rtt150 | 0 | 0 | 0 / 1 | 5,903 of 5,948 | 4.7 mm |
| | rtt300 | 57 / 46 / 0.26 mm | 46 (0.26 mm) | 3 / 0 | 14 of 8,202 | 4.9 mm |
| | rtt150-stalls | 112 / 59 / 0.54 mm | 4 (0.23 mm) | 366 / 30 | 14 of 4,049 | 4.8 mm |
| | rtt300-stalls | 372 / 119 / 96.7 mm | 4 (0.26 mm) | 649 / 19 | 14 of 6,916 | 96.7 mm |

In all 18: no reversal, no piece that rejoined, no vessel drawn again, no resync asked, nothing above 5 m.

THE ZERO-REVERSAL LINE FLOWN AGAIN, 1,000 OF 1,000 CLEAN (report `out/scratch/netcode-client/reversals2.jsonl`):
seeds 0 to 414 on 8fd9f41b, seeds 415 to 999 on 19d13acc (the tree changed under the line between the two:
the frame order of point 15, the ring of point 16, the -0 of point 17; it was NOT flown from seed 0 on the
last tree). 0 reversals, 0 pieces rejoined, 0 vessels drawn again, 0 staging events shown twice (1,764
shown, the server told of 1,764), 25,739 threshold outcomes shown and none before the server had made it, 0
predictions left open, 0 resyncs asked (so no checksum and no `islandSlow` check fired falsely in a thousand
break-ups), one `islandEnter` a run; 2,097 structural commands, 2,281 inputs re-timed, 5,355 corrections of
which 1,291 above 5 m (builder 1: 5,394 and 1,290).

## What the client does that the documents did not say (each found by the harness)

Points 1 to 12 are builder 1's, as it wrote them.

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
   leaves no float32 attitude behind and the hashes agree again. (Point 15 says which operations of the SAME
   tick a frame is read before.)
4. **The server's hash at a control tick holds the inputs queued in its island.** Between the arrival of an
   input and its stamp the two hashes are not comparable (the harness skips those ticks:
   `InProcessServer.inputQueuedAt`). With a pilot that moves a lever at every control tick that is most of
   them (10,631 of 11,967 in the ascent).
5. **THE PRESENTATION RULE IS STRICTER THAN ARCHITECTURE 6.4 (a departure, decided by the reversal line).**
   Nothing is shown ahead of the server (neither the events of the replica's own steps nor the pilot's stage,
   abort or legs) while a member that is not held on the ground is under a threshold watch, or was within the
   span the client has predicted over and not yet heard of (lead + round trip + two control ticks). Without
   it the slice of 18 runs had two reversals. With it the command is applied where the server's answer says,
   one round trip later; on the pad (held: no watch) and in free flight it is shown at once.
6. **One second of ring is not enough for a break-up.** An `outcome` waits its turn under the downstream
   budget (5.2 s old in the measured break-up). The ring keeps every tick for one second and one state in
   eight ticks for six (`tailSeconds`); older than that is a resync. (Point 16: the span is a span of TIME.)
7. **`islandSlow` is not written into the replica**: it is compared with it (point 13).
8. **A resync is a reconnect today** (request server-persistence-1: accepted, protocol 7, NOT BUILT yet by the
   server's builders 1 and 2; nothing is announced in its section 0).
9. **"RESYNCED" has no carrier in the session contract** (request lead-14, item 1).
10. **A stamp beyond `clock(up) + roundTripAllowance` is DROPPED by the gateway session, silently, and the
    client then flies alone.** What the client does: (a) until the server has reported an input margin on
    the socket, the lead is held to `roundTripAllowance - rtt/2 - one tick` of the best sync sample; (b) a
    lever sample not acknowledged 2 s and a round trip after it was sent, with the link up, is taken out of
    the replica and the levers are stated again (`NetStats.inputsLost`). MEASURED BY BUILDER 2
    (`tests/unit/client/lostLever.test.ts`): 2.17 s on levers the server does not hold, the client's nine
    engines drawn lit at 26.4 MN while the server's stand at zero, NINE IGNITIONS SHOWN THAT THE SERVER NEVER
    MADE (nine reversals), no key of the server stating the craft it holds at rest. Requests
    server-persistence-3 (the gateway says what it dropped) and universe-directory-15 (a key states a craft
    held at rest under its pilot), each with its failing case in that file.
11. **A pose or an operation that an unanswered own input explains waits for the answer**
    (`ReplicaStats.posesBeyondBounds`, `opsDeferred`). Without an unanswered input they are a resync, asked
    ONCE until the island has arrived.
12. **A craft entered into the universe with `seated: true` is admitted by no other island** (the harness:
    `InProcessServer.addScenarioCraft(..., { seated })`). AND (builder 2, found by the conformance): entered
    `seated: true` and seated later, it stands in its island at the tick of the seat WITH ITS STATE OF THE
    ENTRY TICK (a craft in a low orbit entered at tick T and seated 45 ticks later, the handshake, is 2.9 km
    behind where its orbit has it). The suites enter a craft in flight unseated; a pad craft does not move.
    For net-joint-gate and whoever spawns for a seat: enter at the tick of the seat, or unseated.

Builder 2's, each found by a test of this round:

13. **`islandSlow` IS A CHECK, NEVER A WRITE** (`PredictingReplica.slow`). The message (2 Hz) is resource
    levels and part temperatures of the server's island at a tick, on the wire's grids. Written into a
    replica that is the server's to the bit it would end that; compared with the replica's own state at that
    tick it is the only check of what no pose shows. Within one grid step nothing happens; a difference in
    TWO messages in a row asks for the island (one message is explained by a control frame still on its
    way). 65 to 69 messages compared per 35 s of ascent at every profile, 0 values differed; 0 resyncs asked
    for it in the 18 flights and in the seeded runs. Not compared: a member under a threshold watch, a tick
    the ring does not hold densely, a tick an operation is stamped with, while an own input is unanswered.
14. **THE CHECKSUM OF AN OPERATION WAS NEVER COMPARED** (the brief: "replace on checksum mismatch"). Now, after
    the last operation of a stamp on a vessel: the parts and the craft list at every stamp; the mass (1e-9
    relative) at a control tick on a vessel no other pilot steers (between control ticks a piece of a
    break-up is a step younger than the server's until its outcome; a lever of another helm that this
    replica has not heard of burns propellant here that it does not burn there). A mismatch asks for the
    island (`NetStats.checksumMismatches`: 0 in every flight and run).
15. **A FRAME DOES NOT SAY WHICH MEMBER LIST ITS SLOTS ARE OF.** A frame of tick T is made after the operations
    of the step that ended at T and BEFORE what the host does to the island at T afterwards (in the ascent:
    it took the four fairing panels out of the island, `remove`, at the tick the last delta was made at; the
    replica read a panel's pose as the escape tower's, 2 km off, and asked for the island in the middle of
    the second stage's burn). THE STREAM'S ORDER DECIDES: every pose and control state remembers how many
    operations had been heard when it arrived, and its slot is read in the member list as it stands before
    the operations of a higher count (`PredictingReplica.opsHeard`, `applyAt`). It rests on a frame never
    overtaking an operation of its own tick on the way: request server-persistence-3, item 2 (frames carry
    the island's operation count).
16. **THE RING'S SPAN IS A SPAN OF TIME.** On a clock that runs fast the answer to a lever given before the
    warp is stamped hundreds of ticks back (899 in the descent's coast: one way of the wire) and was "older
    than the ring". A state made within the span of real time stays whatever its tick
    (`PredictingReplica.advance(target, nowMs)`).
17. **A LEVER A HAIR BELOW ZERO WAS LATCHED AS -0** where the wire's byte decodes to +0 at the server: the same
    flight, another hash, from the mission pilot's first pitch lever on (`wireOfControls`). For whoever moves
    the three conversions to src/sim (request universe-directory-10, not done yet): the client's
    `wireOfControls` never yields -0, and `tests/unit/client/wire.test.ts` holds it.
18. **ABOVE THE PHYSICS WARP NOTHING IS PREDICTED AND THE STOP WINDOW IS HELD ON SCREEN.** The pilot's vessel
    is no island's there (it cruises on the directory's rails; the session is sent its clock and nothing
    else, and keeps the island it held, on rails). The session draws on its clock's schedule WITHOUT A LEAD
    (U10's promise about `untilTick` is about the schedule at the up-time). A request for a lower rate is
    stamped with the displayed tick and THE DISPLAY HOLDS THERE until the server has answered AND its clock
    stands planned from the tick the request took effect at (the answer travels ahead of the clock); the old
    schedule would carry the picture a round trip further, 1.8e8 ticks at 10,000,000x. A rate that is asked
    for and not answered is not asked for again (the mission pilot asked at every control tick of the round
    trip: time requests are rate-limited per account).
19. **A session predicts its patches again while its craft is integrated** (every 12 ticks, on the tick grid:
    a LocalSession counts its own steps; two clients that watch one craft draw one line), and an island that
    stands AFTER the tick drawn (a jump of the pilot's clock: the rejoin of U18) is no correction of what
    was drawn (it was counted as one of 22 km and would have read RESYNCED).
20. **A wasted restore that is known and left**: a control state reported for another helm that differs from
    the last REPORTED one but is what the replica already holds (the key after that helm's stage command)
    costs one restore that moves nothing (`tests/unit/client/replica.test.ts`, "ANOTHER HELM").

## The lead's words on builder 1's departures and holes

- **"`islandSlow` not applied: not acceptable ... a dilated island is a normal state of a busy lobby; apply it
  and test a replica through a slow-down and back."** Two different things carry those two names, and both are
  done. The wire's `islandSlow` is the 2 Hz message of resource levels and temperatures: point 13 (compared,
  never written, and why). A DILATED ISLAND (U18: above its vessel budget it "leaves onto its own clock running
  below 1x") reaches a client as its own `clock` message, a private clock at the rate the island holds, with
  the `held` sentence and the notice. `tests/unit/client/warp.test.ts`, "A DILATED ISLAND": the island runs at
  0.497 of real time for six seconds with the pilot at the thrusters and back. The replica is the server's
  island at 218 of 218 settled control ticks, 11 levers applied and none lost, no correction, no reversal.
  THE PLAYER IS SHOWN: `time.rate` 0.5, `relation` 'behind', `limitedBy` kind 'held' with "Behind: this island
  cannot hold real time", 357 ticks behind the live clock; back at 1x it stays behind (354 ticks) until the
  craft coasts, then `time.offers` holds `rejoin`, and the jump onto the live clock brings `relation` 'live'.
  (The offer does not name the clock to jump onto: request lead-14, item 3.)
- **The three accepted departures, one sentence each on what a player notices.** The stamp one tick after the
  control tick: a lever acts 8.3 ms later than it could, which nobody can feel, and in return what is drawn is
  the server's craft to the bit. The ring's six-second sparse tail: an outcome that reaches the client more
  than six seconds late (a long break-up on a throttled link) cannot be laid into the past, so the island is
  sent again, which today is a reconnect: the link panel says RECONNECTING for half a second and the wreck is
  where the server has it. Nothing shown ahead of the server near a threshold watch: close to the ground and
  in the heat the pilot's own stage, abort and legs appear one round trip after the key (150 ms at 150 ms)
  instead of at once; the levers are still immediate.
- **The crash runs: what a player sees.** Section "The picture of a crash" below.
- **"A craft the server holds landed while a replica integrates it appears in no key"**: request
  universe-directory-15 with its failing case (and server-persistence-3 for the drop that leads there); what
  the client does meanwhile is point 10.
- **"RESYNCED has no contract carrier", "snapshots have `scenario` null"**: request lead-14 with the exact
  members (an event `resynced`; the words on `scenario` and `milestones`; `toClockId` on the rejoin offer;
  `ShipRecord.liftoffTick`). Nothing of src/core/contracts was edited.

## The picture of a crash (the lead's question on the corrections above 5 m)

Recorded per seeded run since e34da415 (`CrashPicture` of tests/net/client/harness/reversalRuns.ts; the line
prints the table): the frame that first drew the tick at which the server broke something, the frame the
outcome was shown in, and `NetSession.correctionLog`. The numbers are of the 585 runs of seeds 415 to 999 (32
or 33 of each kind at each profile; every one of them ends in a destructive outcome).

WHAT A PLAYER SEES. The replica never decides a threshold outcome. From the tick at which the server broke
the craft, the client goes on drawing it WHOLE, its parts held at their limits, until the server's outcome
has reached it: that is the lead plus one way of the wire plus a pump. Then the parts break (the events,
their effects and sounds, in that frame) and every piece is where the server has it.

| | rtt0 | rtt50 | rtt150 | rtt300 | rtt150-stalls | rtt300-stalls |
|---|---|---|---|---|---|---|
| THE HELD PICTURE: the whole craft on screen after it has broken, ms (the medians of the three kinds; the largest) | 50 to 83 (100) | 117 to 150 (183) | 200 to 250 (250) | 350 to 417 (417) | 267 to 333 (550) | 350 to 417 (633) |
| the server's outcomes shown late by, ms (median of a run; the largest) | 5 (5) | 38 (38) | 88 (88) | 155 (155) | 88 to 122 (288) | 155 to 188 (355) |
| HARD LANDING, the frame the first outcome lands in: what is drawn as the pilot's craft moves, m (median; the largest) | 1.5; 2.4 | 3.5; 4.3 | 5.6; 6.3 | 0.0; 10.5 (the move comes a frame after the event) | 5.4; 13.6 | 0.0; 15.3 |
| ... the largest move of any piece in the break-up, m; runs with a move above 5 m | 4.0; 0 of 33 | 9.5; 1 of 33 | 14.1; 33 of 33 | 24.0; 32 of 32 | 20.5; 32 of 32 | 35.0; 31 of 32 |
| STACK FALLING BACK ON ITS PAD (a break-up of ten seconds, 4 to 6 moves above half a metre): the largest move of the pilot's craft, m; runs with a move above 5 m | 2.9; 25 of 32 | 6.3; 30 of 33 | 12.1; 33 of 33 | 20.4; 33 of 33 | 31.9; 32 of 32 | 35.8; 32 of 32 |
| CAPSULE OVERHEATING, canopies failing: the pilot's craft moves, m (median in the first outcome's frame; the largest of the break-up) | 0.00; 0.0 | 0.00; 0.0 | 0.04; 0.9 | 0.23; 7.1 | 0.04; 3.3 | 0.28; 16.6 |

IS IT A HIT OR A GLITCH. At 0 and 50 ms the whole craft stands for 3 to 9 frames and what moves is a metre or
two: it reads as the hit. From 150 ms on the craft visibly survives its own impact for a quarter of a second
and more (on its legs, intact, at the ground), and then what is drawn as "the craft" is 6 to 14 m away in one
frame, with pieces already spread: that reads as a glitch, and the count the HUD would show as RESYNCED goes
up with it. IT IS THE WRECK ARRIVING LATE AND NOT AN ERROR OF THE REPLICA: no outcome is ever shown before
the server made it and nothing shown is taken back (0 reversals); the outcomes are shown one way and a pump
after the server made them (5, 38, 88, 155 ms); and the moves grow in step with the held time (the stack's
break-up: 2.9, 6.3, 12.1, 20.4 m of the pilot's craft over 50, 117, 200, 350 ms held: the same 55 to 60 m/s
of pieces flying apart at every latency). ONE CAVEAT, NOT CHECKED: the size is the move of a vessel's
reference point, and a break that takes the part the vessel is rooted at gives the vessel another one; part
of a "jump" may be that (the hard landing shows 1.5 m at 0 ms, where 67 ms of an 11 m/s fall is 0.7 m). What
the eye follows in the chase view is that point.

PROPOSED TO THE LEAD, NOT BUILT (ARCHITECTURE 6.4 is the frame: "the predict step mode holds a part at its
limit; the outcome arrives with the server's event, at most one round trip later because a threshold watch
has already drained the lag"):

- **(A) THE WRECK IS NOT A CORRECTION.** A replay whose cause is a threshold operation of the server on a
  member (an `outcome`, a `destroy`, a threshold `split`) takes that member and its pieces as the server
  states them: no visual offset (today a move under 5 m is BLENDED over 150 ms, so the wreck slides out of
  the place the whole craft was drawn at) and no RESYNCED (today every move above 5 m counts as one). The
  event's own effect is the explanation of the picture. This is a rule of `NetSession.took` alone, one
  condition on `Correction.causes` and on the operations of the replay; it changes no physics and needs
  nobody else.
- **(B) THE HELD PICTURE, two ways, the lead's to choose.** (B1) What 6.4 says: under a threshold watch the
  session lets its lead run down to zero, so the outcome is one way and a pump late (88 ms at 150 ms instead
  of 200 to 250) and every move shrinks by the same factor; the price is that the pilot's levers act a lead
  later (100 to 250 ms) exactly in the last seconds of a landing. (B2) A hit-stop: the member whose part the
  replica is holding at its limit is frozen on screen from that tick until its outcome lands (bounded by two
  round trips): the craft stops dead at the impact for the held time and then breaks, which reads as a hit
  at 250 ms and costs no input lag. B2 needs to know that the replica IS holding a part at its limit, which
  the island does not say today (a read-only flag of the signed island: a request to island-core if the lead
  takes B2).
- My recommendation: A now; B2 over B1 (a landing is flown on the levers).

## Conformance: `NetSession` against `createSession` in the same situation at the same tick

`tests/unit/client/conformance.test.ts`. The fake's conformance (tests/unit/fakes/fakeSession.test.ts) holds
every scene of the fake to "the output of a real LocalSession in the same situation". Its checkers live in a
test file of another package and cannot be imported; the same line is drawn here for the session the lobby
flies on: a `NetSession` behind a 150 ms link over the in-process host, seated in the scenario's craft,
against `createSession` of the same scenario on the same ground, brought to the same tick, the two `peek()`
snapshots walked field by field. WHICH OF THE FAKE'S TESTS HOLD OF A NetSession, WHICH DO NOT APPLY:

| The fake's tests (tests/unit/fakes) | On `NetSession` |
|---|---|
| conformance of the eight flight scenes against a session (8) | HOLD for the seven start situations (pad, low orbit, translunar, lunar orbit, lunar surface, entry, canopies): every field equal TO THE BIT but for the 13 rows of `DIFFERENCES`, each with its reason and, where it is a number, its bound. The ascent is held to the SHAPE of the snapshot only: two sessions fly one ascent only with the same levers at the same ticks, which is the bit-equality of the replica (the flights' table). |
| "the table holds no tolerance that nothing needs" (1) | HOLDS (the same rule on the client's table) |
| "the comparison finds a wrong value" (10), `createFakeSim` against `createFakeSession` (2) | do not apply: they test the fake's comparison and the fake's v1 name |
| the contract invariants of every scene (ids, the whole and its craft, the stores, the target) (10) | not run as such: the invariants are implied for every field that is equal to a LocalSession's; the stores are step (iv) |
| frames: ROOT positions about the focus body or the home body, determinism, the render root replaced at a sphere-of-influence change (4) | the render root option exists (`renderRoot`), is the session's `Presenter`, and is not tested on a `NetSession`; a sphere-of-influence change was crossed only at 10,000,000x (2 m off the directory in the frames of the crossing: `warp.test.ts`, the comment of `deepSpace`) |
| scenes of the shared universe: rendezvous, assembly, echoes, the time strip per relation, the launch queue (7) | the time strip: 'live', 'ahead' (after a warp), 'behind' with the rejoin offer are flown (`warp.test.ts`); rendezvous within one island: the two-pilot test; assembly and docking: contact-docking's; echoes and the census: step (iv); the launch queue: built by builder 1 (`spawn`, `cancelSpawn`, `launchQueue`), no test |
| the docking approach, step by step (3) | does not apply (contact) |
| menuStores, menuStoresProtocol5 (stores of `ships` with removed and moved) | `applyStoreMessage` fills `ships`, `removedShips`, `movedShips`; no test (step (iv)) |
| presentable, frameAccess, homeByRole, identityFixture, recordedCalibration, deprecated | do not apply: they are about the fakes themselves |

The 13 rows: `revision`; `scenario` (null: the lobby flies none; `milestones` empty); the time strip (the
lobby's clock, members, offers); `warp.maxIndex` / `limitedBy` (the server's grant); `crafts[].ownerId` (a
craft of the lobby has an owner); `terrain.pending` on the pad; the stage figures (the last digits: worked
out at the tick of the seat); part temperatures within 1e-5 and the air flow about the craft in vacuum (ONE
INTEGRATED STEP: the island of a craft the directory held makes one step for the seat's input); the attitude
of the entry capsule to the last bit; the patches (a patch begins at the tick it was predicted at; the conic
of one orbit from the state at another tick; closest-approach markers to the search's resolution) and what
is read off them. What the conformance found and mended: point 19, `surfaceTargets` always empty and the
mission time always 0 (`NetSession.setFlight`), and point 12's finding about `seated`.

## Files and public API

- `src/client/net/netSession.ts`: `class NetSession implements FlightSession` (also `PresentedHost` and
  `SeatHost` of src/sim/view). `new NetSession(opts: NetSessionOptions)`; `start(): void`; `stop(): void`;
  `ready: Promise<void>`; `advance(realDt, onControlTick?)` (the replica is brought to the tick of the
  server's clock plus the lead at the scheduler's time, whatever `realDt` says; above the physics warp to the
  clock's tick without a lead); `snapshot()`, `peek()`, `setControls(inputs)`, `commands`, `universe`,
  `stores`; `held`, `terrainPending()`, `terrainRefusal()`;
  `setFlight(facts: { surfaceTargets?: readonly SurfaceTarget[]; liftoffUt?: number | null }): void` (what the
  app knows of the flight and the wire does not carry: the named places of the landing panel, where the
  mission time counts from; the session sets the latter itself at `clampsReleased` of the pilot's vessel);
  `netStats(): NetStats` (what `window.__test.net()` returns: `rttMs`, `inputMarginMs`, `leadMs`,
  `durableTick`, `corrections { count, maxSize, sizes, resynced, resyncedAtMs }`, `retimed`, `inputsLost`,
  `reversals`, `reversalKeys`, `rollbacks`, `replayTicks`, `deepestRollback`, `poseCorrections`,
  `checksumMismatches`, `slowChecked`, `slowDiffered`, `enters`, `resyncsAsked`, `resyncReasons`, `bytes` per
  tier, `messages`, `predictedTick`, `serverTick`);
  `correctionLog: { atMs, tick, size, own, causes }[]` (the last 512 corrections: the largest move of a
  member and the move of the pilot's own vessel, m); `openPredictions`; `memberStates()`; `activeVesselId`.
  `NetSessionOptions { defs, terrain, scheduler, connect(attempt, nextCandidate): Transport, identity: {
  accountId, sign(nonce, serverId, build) }, build, defsHash, cpuScore?, rules?, random?, renderRoot?,
  ringSeconds?, tailSeconds?, countBytes? }`. `eventKey(e: SimEvent): string`.
- `src/client/net/replica.ts`: `class PredictingReplica(deps: IslandDeps, accountId, { ringTicks, tailTicks })`:
  `enter(message, bytes)`, `op(m)`, `key(m)`, `pose(tick, slot, pos, vel, att, rate)`, `controlState(tick,
  slot, controls)`, `commandEvent(tick, event)`, `slow(m: IslandSlowMessage)`, `ownInput(id, input): stamp`,
  `ownPending(id, input): stamp`, `confirm(id, appliedTick | null)`, `refuse(id): boolean`, `outcomeOf(id)`,
  `advance(target, nowMs?): Correction | null`, `stats: ReplicaStats` (with `rollbackCauses`,
  `checksumMismatches`, `slowChecked`, `slowDiffered`, `slowResyncs`), `needsResync`, `floorTick`,
  `bytesAt(tick)`, `ringTicks()`, `unconfirmed`, `heldKey`. `TOLERANCE` (0.2 mm, 0.2 mm/s, 2e-5 rad),
  `TAIL_STRIDE`.
- `src/client/net/stores.ts`: `createNetStores(rules?)`, `MutableStore<T>`, `applyStoreMessage(stores, m)`.
- `src/client/net/wire.ts`: `wireOfControls` (never -0), `controlsOfWire`, `wireHold`, `sameWireControls`,
  `sameHold`, `inputsOfControlState`, `inputOfCommandEvent`.
- The harness (tests/net/client/harness): `server.ts` (`InProcessServer`: `addScenarioCraft(scenarioId, owner,
  { name?, seated? })`, `accept(transport)`, `pump()`, `hashes`, `poses`, `events`, `inputQueuedAt`; it sends
  `islandSlow` at 2 Hz as the shard does; `timeRequests`, `inputsApplied`, `dropLevers` / `leversDropped` (a
  sample dropped as the gateway drops one), `keysSent`), `world.ts` (`World.create({ scenario, defs?, rules?
  })`, `addBot(accountId, profile, phaseMs?, logUnits?)`, `seat(bot, vesselId)`, `run(seconds, until?)`,
  `finish()`; `Bot` with `pilot`, `onFrame`, `drawn`, `hashes`, `events`, `reappeared`, `rejoined`, `stats`,
  `link`), `reversalRuns.ts` (`reversalRun`, `runOf`, `faultsOf`, `crashTableOf`, `CrashPicture`), `flights.ts`
  (`fly(defs, flight, profile, seed?, options?)`, `lineOf`, `FLIGHTS`).

## How to run and verify

```
npm run typecheck:paths -- src/client tests/net/client tests/unit/client
node tools/dev/heavy.mjs --class=cpu -- npx vitest run src/client tests/unit/client tools/dev/boundaries.test.ts
NET=1 FLIGHT_REPORT=out/scratch/netcode-client/flights.jsonl node tools/dev/heavy.mjs --class=cpu -- npx vitest run tests/net/client/flights.test.ts
NET=1 REVERSAL_FROM=0 REVERSAL_COUNT=1000 REVERSAL_REPORT=out/scratch/netcode-client/reversals.jsonl node tools/dev/heavy.mjs --class=cpu -- npx vitest run tests/net/client/reversals.test.ts
node tools/dev/check-stubs.mjs
```
vitest.config.ts includes `tests/net/**` only under `NET=1` (and then nothing else). The flights' line is RED
by the row it holds (miss 1); `--reporter=verbose` prints every flight's line.

## Requests filed

- `server-persistence-1` (`resync`): accepted, protocol 7, NOT BUILT; a resync is a reconnect.
- `server-persistence-3` (builder 2): (1) the gateway says which lever samples it dropped; (2) keys and deltas
  carry the island's operation count. Failing case: `lostLever.test.ts`, third test (`it.fails`).
- `universe-directory-15` (builder 2): a key states a craft the server holds at rest under its pilot. Failing
  case: `lostLever.test.ts`, fourth test (`it.fails`).
- `lead-14` (builder 2): the `resynced` event; the words on `scenario` and `milestones` in a network session;
  `toClockId` on the rejoin offer; `ShipRecord.liftoffTick`.
- `universe-directory-10` (one home for the three conversions): NOT DONE by F8 yet; the client's copy and the
  test that holds the two sets equal stay. `universe-directory-11` (a removal told once): built (d72e4fd8);
  the client's own once-guard stays (it costs a set). `universe-directory-13`: built (a765a60b), the line is
  green. `universe-directory-12` in this package's numbering of 2026-12-02 was the same ask as -10.

## For the next packages

- **net-joint-gate**: the gateway glue of `tests/net/client/harness/server.ts` is what the client was proven
  against (builder 1's list stands: `host.input` per sample in order, the wire's sample number told to
  `ServerSession.inputApplied`, `commandResultOf` at once, a key a second and a delta at every control tick,
  `setOwnSlot` before every key, `setClock` at the welcome and at every own `clock`, `resync` on a resume),
  plus `islandSlow` at 2 Hz. NEW: enter a craft at the tick of its seat or unseated (point 12); a frame and an
  operation of one tick must reach the client in the order they were made (point 15); expect a lever taken
  for lost at a warp's end (miss 3) and count `NetStats.inputsLost` against the gateway's
  `inputs.future`; the server acknowledges up to 250 ms late (the durable batch), which the harness's memory
  store does not do. Contact was never in these flights.
- **flight-hud-multiplayer**: `SimSnapshot.time` is the server's `ClockState` (the rate shown changes only on
  the server's clock; `limitedBy` kind 'held' while the replica waits for ground and while an island is
  behind; `offers` holds `rejoin`, which needs the live clock's id: lead-14). `Readouts.met` counts from the
  clamps' release the session saw, 0 for a craft taken over in flight until the app says
  (`setFlight`). `readouts.landingTarget` needs `setFlight({ surfaceTargets })`. Predicted events carry
  `provisional: true`; `commandResult` events for every answered command and time request. RESYNCED:
  `netStats().corrections.resynced` until lead-14.
- **map-multiplayer**: `stores.census` is empty and `planning` is absent (steps (iv) and (vi)). The patches of
  the pilot's craft are the session's own `Planning`, refreshed every 12 ticks while the craft is integrated.
  Above the physics warp the craft is drawn from the island the session held, on rails: within 0.03 mm of the
  directory's conic, 2 m in the frames of a sphere-of-influence crossing at 10,000,000x.
- **app-integration-2**: `NetSession` needs a `Scheduler` (`RealScheduler` of src/net), a `connect` function
  (the endpoint reader: not built) and an identity (`sign`: not built). `snapshot()` throws before `ready`.
  Call `setFlight` after a spawn with the pad's named places (`buildSurfaceTargets` of src/sim/nav takes a
  scenario: a narrower argument is a request to its owner). A scripted pilot over the wire is made for a
  scenario WITHOUT milestones (tests/net/client/harness/flights.ts is the pattern).

## What is left, in the lead's order

(ii) the rest: why the entry at 150 ms corrects (miss 1), why the descent's replica leaves the server's bits
at 300 ms and with stalls (miss 2), the lost levers (miss 3); the flights with `physicsWarp` on (the island
at 2x to 4x under thrust was not flown); a unit slice of a whole flight (the unit suite has 30 s of ascent).
(iii) the observed flight: the near tier's conic blending with a 150 ms delay, B watching A's ascent with
staging (each staging event once, each spent stage continuous to impact or expiry), the 13.5 bounds per
tier asserted; main-engine thrust and staging watched inside one island. (iv) whole: the relevant set and
the census store, the poller (`pollAfterS`, Retry-After), the stores from live.json, tests of `launchQueue`,
`removedShips`, `movedShips`, the clock states as tests (held, the resume window, RANGE: CLEARING; behind
and rejoin are flown), weak-client mode, a neutral snapshot before the first island. (v) whole: reconnect
and resume as tests (5 s mid-burn, 150 s, a socket lost at 10,000,000x, a hidden tab), the endpoint
document, identity (a fake IndexedDB is a dependency request to the lead: package.json has none), the
keep-alive worker. (vi) whole: the planning providers and their chooser, the main-thread costs, the browser
line, labs/net, `window.__test.net()` wired to `netStats()`. And when they land: protocol 7 (`resync`, the
dropped samples, the operation count in frames), universe-directory-10's module (delete the client's copy
and `wire.test.ts`'s equality), universe-directory-15 (the client's side is `PredictingReplica.pose`, which
takes a key's pose of any member already).

## The first three things a successor does

1. Run the suite and `FLIGHTS=entry FLIGHT_PROFILES=rtt150` of the flights' line, and find the entry's 20
   corrections: `NetSession.correctionLog` says when and why (`causes`), `NetStats.inputsLost` and
   `rollbackCauses` what preceded them; the scratch pattern is a `Bot.onFrame` that prints when a counter
   moves. Start at the lever taken for lost and the third `islandEnter` (the other profiles have two).
2. The descent at 300 ms: `bot.hashes.first` names the first control tick that differs (the fifteenth
   compared); keep the server's island bytes of the last control ticks in a tap and decode both (the way the
   -0 of point 17 was found: one byte, the sign of a lever).
3. Then step (iii): the near tier needs a server that sends `near`; ask the lead whether net-joint-gate or a
   harness of `HostMessages`' near frames is the ground to build it on, and fly the in-island observed
   ascent meanwhile (two bots, the mission pilot in one, 80 m apart, entered unseated).
