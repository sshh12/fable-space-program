# wire-protocol: hand-off (protocol 5, 2026-12-01)

**State: protocol version 5 (section 0.10: seven rule fields, the reason of a launch-queue estimate, the craft
removed while their owner was away; request universe-directory-7). Protocol 4's decisions stand (0.9).
netcode-client reads 0.8, point 6, first; the cost table, the capacity limit and the structure reserve in
force are 0.9, points 3 to 5 and 9; server-persistence and deploy-loadtest read section 9; universe-directory
reads 0.10 and section 9 for the names it must now read.**
Last verification (2026-12-01, tree at 8cfc33db and after): the package's paths typecheck (scoped); 15 test
files, 222 tests pass (the 7 contract tests of `src/core/contracts/net.test.ts` among them; the injector's
real-timer line failed once in the full run under load and passed alone: section 5); Chrome 33 of 33 on
this state (section 7); the WHOLE tree's typecheck is green (both projects through the gate, 0 errors, the other packages'
uncommitted work in the tree).

The wire layer of the v2 multiplayer universe (ARCHITECTURE 13, 14, 16.1; brief `wire-protocol` in
`docs/WORK_PACKAGES_V2.json`, wave 4.1): the message schema (the wire-message section of
`src/core/contracts/net.ts`) and its codec, framing, transports, the session layer for both ends, time sync and
the input-margin loop, the per-client downstream budget, the latency injector (wrapper and stand-alone proxy)
and a recorder/replayer of message streams. `src/net` imports `src/core` only and runs unchanged in Chrome, in
Node and in a worker (no Node module, no package; timers and I/O are injected).

Ran beside `presentation-sweep`: no presentation code is imported or run. Every verification was scoped
(`npm run typecheck:paths -- src/net src/core/contracts tests/unit/net tests/browser/net`; `node
tools/dev/heavy.mjs --class=cpu -- npx vitest run src/net tests/unit/net tools/dev/boundaries.test.ts`: 12 files,
180 tests pass; `node tools/dev/check-stubs.mjs` OK). Commits of the fix round: c6b1c9e, db4bdf6, 5ab57a5; of the last items: 98f10e3, 748e316; of the lead's two decisions (0.6): the commit of this note. Last suite: 13 files, 187
tests (with the real `ws` tests).

## 0. The review's findings: fixed / partly / not, with the evidence

| # | Finding | Status | Evidence (tests are under `tests/unit/net/`) |
|---|---|---|---|
| 1 | One 21-byte frame throws out of the gateway | FIXED | Reproduced first (the frame is an input stamped at -(2^53-1); the margin it produced made the `inputAck` encoder throw inside `ServerDriver.enter`). Causes fixed: stamps outside [clock(up) - inputBufferMs, clock(up) + roundTripAllowance] are dropped on BOTH sides (`InputBuffer.accept` 'past' / 'future'); without a pilot clock every stamped message is refused (`noClock`, fail closed); the margin is clamped to +-60 s where it is measured AND in the encoder; any error inside `ServerDriver.enter` (machine or host callback) closes THAT socket with 1011 and calls `host.error` (`ClientDriver` likewise, `onError`). `drivers.test.ts`: the exact frame without and with a clock, a throwing host closes one socket of two; the fuzz below |
| 2 | Ping and timeSync floods | FIXED | Per-socket UPSTREAM token bucket in bytes (16 kB/s, burst 80 kB) and frames (60/s, burst 120), checked in `ServerDriver` BEFORE decoding; over it the socket is closed (`refused`). Pings 2/s and time-sync probes 2/s (account windows); before the welcome a ping costs no answer and at most `handshakeMessages` (8) other messages are taken. Control class 0 of the budget goes at most one bucket into debt, then waits; what waits for a socket (budget + sender) is capped at 1 MiB and 10 s, over a cap the socket closes (4003 `slowConsumer`). `drivers.test.ts` 'blocker 2' (bucket, ping/timeSync rates, handshake cap, byte cap, age cap) |
| 3 | A limit for every client message type | FIXED | `wireLimits(rules)`: inputs, commands, time, seat requests (spawn/attach/detach/cancel), subscriptions, plans, quick, targets, pings, time-sync, samples per frame. ONE `rateLimited { what, dropped, ids, retryAfterMs }` per kind per window (new message, code 64; the client answers the dropped request ids as refused). The rate is checked BEFORE `repeat()`. `AccountLimits` is the account's windows, given by the host with the auth or resume answer (so a reconnect does not reset them); the resume catch-up burst is granted once per input-buffer span per account. The client paces its own requests at the same limits. `session.test.ts`, `drivers.test.ts` |
| 4 | Time sync | FIXED | The welcome is no longer a sample; probes run on their own timer (a burst of 4, 250 ms apart, then one every 10 ping intervals) whatever else is sent; `ServerDriverOptions.wallMs()` beside `upMs()`. `timing.test.ts`: over the injector with 150 ms up and 30 ms down: round trip 176.5 ms, wall and up-time offsets off by 58.1 ms, i.e. the inherent half-asymmetry (60 ms) of any two-way sync, 9 probes in 60 s while inputs flowed at 60 Hz |
| 5 | Input-margin loop | FIXED | The gateway reports the margin at most once per second (the earliest input of the window); `nextLead` shrinks the lead by at most half an input interval per report (grows at once); `InputWindow.add` never lets a stamp go back. `timing.test.ts` closed loop over the injector (80/40 ms, 15 ms jitter, 120 s): 116 reports, settled lead 114.1-114.8 ms, 0.00 % of 6,881 inputs late, 0 stamps back, 0 dropped as future |
| 6 | Downstream budget to the lead's decisions | FIXED | `DownstreamBudget` rewritten: (a) 6 kB/s sustained, refilled at 24 kB/s while island or near records wait, at most 60 s in any 600 s; (b) island deltas at an adaptive rate between 30 Hz and 10 Hz from the delta sizes produced, contact deltas at 60 Hz from the burst allowance; (c) pads, ships, roster, prompts, conjunctions, assembly latest-wins per type; (d) `islandEnter` free up to 256 kB, the excess charged; (e) class 3 keeps a floor of 10 % of the sustained rate (taken from the same bucket, never extra bytes). Rule fields: section 0.1. Table per scenario: section 0.2. `session.test.ts` (a)-(e), `bandwidth.test.ts` (ten-vessel island with near tier, relevant set and pads, ten minutes) |
| 7 | Drop-superseded unsafe | FIXED | `near` carries `band: 'near' | 'far'` and supersedes per band; `islandSlow` is reliable; a superseding record replaces the waiting one IN PLACE (budget and sender); an `islandKey` removes the waiting deltas of its island (`obsoletedKeys`); `deltaMatchesKey(delta, heldIsland, heldKeyTick)` refuses a delta whose keyTick is not the held key's. `review.test.ts`, `session.test.ts` (c) |
| 8 | Numbers reach the host unvalidated | FIXED (codec + machine); the universe's part listed in 0.3 | Stamp window of ARCHITECTURE 26 on commands and time requests in the machine (beyond clock(up) + 0.25 s refused; a late one is forwarded, the universe re-times it: 6.2); -0 canonicalised (`tick()`, `ranged`); ids printable ASCII <= 128 B, names <= 64 B without control characters, `relevantDistance` 0..1e9 m, `transfer.rate` 0..1e5, `advanceLimit.seconds` 0..250 years, `setRate` level within `WARP_LEVELS`, `sasHold` a unit vector (1e-3), every tick a safe integer, every float finite. `review.test.ts` |
| 9 | Identity | FIXED | A resume is challenged like a new session (the host's `resume` gets the token AND the signature over the fresh nonce); the host is given the CLIENT's build (the one it signed) and `cpuScore` (`IdentityProof`); the transcript host checks a real keyed signature (wrong nonce, server, build or account fails). All transcripts re-recorded |
| 10 | Visible queue across a reconnect | FIXED (one `LinkState` member requested) | `ResumedSeat` has a without-seat form (`vesselId: null`, `queued`); the contract says the universe re-sends `spawnQueued` after a resume and drops the entry of a session lost past the grace; a cancel made while reconnecting is remembered and sent on resume; `SpawnQueuedMessage.serverMs` (ETA in wall seconds from it). Reconciled with the session contract the records agent added (`LaunchQueueEntry`, `ClientStores.launchQueue`, `UniverseCommands.cancelSpawn`): `ClientSession.launchQueue` is a `LaunchQueueState` = `LaunchQueueEntry` (with the request as `spawn` was given it) plus the wire's `reqId` and `serverMs`; it belongs to the session (kept while reconnecting, kept by a resume, null after a take-over by message or by close code 4002, null in a new session). The pad queue lives in that store, not in `LinkState`; request wire-protocol-3 is restated as the one missing member for the ADMISSION queue: `LinkState.queueEtaSeconds` (the position already has `queuePosition`) |
| 11 | Fuzz | PARTLY | Structure-aware fuzzer of both drivers (valid messages of every type, extreme field values, bit flips, advancing time): server 20,000 frames, 1,167 sockets closed by the gateway, 0 internal errors; client 13,181 frames over 12 sessions, 0 internal errors. Byte fuzz 1,000,000 inputs, 0 throws. Samples per frame capped (128) inside the decoder; the largest client frame at the cap allocates 7.3 kB per decode, a frame over it 11.3 kB before it stops. NOT done, and why: `FrameReader` in the server driver is not a contained change. `decodeFrame` is all-or-nothing (the gateway acts on no message of a malformed frame); a `FrameReader` visits messages up to the failure, so the gateway would act on half frames unless it decodes twice (validate, then visit). And the only hot client type is `input`, whose samples the gateway must keep for 5 s (`InputBuffer`) and hand to the host, so they would be copied out of the pooled frame anyway. What it would take: a validating pass over the frame without building objects (a `FrameReader` with a no-op visit), then a visiting pass that copies the accepted samples into a pool of `InputSample`s owned by the `InputBuffer` and recycled when it prunes; the saving is about 32 B per sample, at most 60 samples a second per pilot (~2 kB/s) |
| 12 | Closing records and close codes | FIXED | `refused`, `takenOver`, `bye` are force-flushed (budget `takeAll`, sender `flush(true)`) before the close; the client maps 4002 without its message to taken over and 4000 to a loss with backoff. `review.test.ts` |
| 13 | Ten-vessel delta with all steering; census entry on first sight | FIXED for the brief's lines; stated beyond | Nothing had grown: the same scenes encode to identical bytes on 9b5ee22 and on the fix round (`scratchpad` comparison); the 458 B was a different scenario (3 g, not docking). Then reduced: the control state is packed (axis mask, only non-zero axes, flags and SAS mode in one byte: 9 B to 4 B for a pilot on two axes), the delta's tick is a signed varint instead of float64 (5 B saved at today's ticks), and p, e, inc, lan, argPe travel as 48-bit floats (10 B per conic). Ten DOCKING vessels with ALL ten steering: worst 296 B, mean 262.6 B (line 300: MET; was 351 B). At 3 g all steering: 403 B mean (floor without an acceleration term in the predictor, see 0.5). Census entry: 81 B steady (line 90: MET; was 91 B), 123-146 B on first sight with its new strings. 10,000 objects in one census document: 975 kB (was 1,075 kB; ARCHITECTURE 14 plans 840 kB): see 0.5 |
| 14 | `ws` adapter | FIXED | Against a REAL `ws` 8.23 server (`ws.test.ts`, 6 tests): `WS_SERVER_OPTIONS` in force (no extension negotiated; a 64 KiB + 1 message closed with 1009 before the gateway saw a byte of it), a message sent in two fragments arrives as one frame, close codes and reasons both ways (4000 'build' after the `refused` message; 4100 and its reason from the client), a socket declared lost is terminated (the client sees 1006, 0.35-2 s after the last frame with a 0.4 s loss timeout), a pre-auth flood of 400 pings is closed on the upstream bucket with 0 pongs answered, and under a peer that stopped reading `bufferedAmount` grew to 265 kB, the sender held 523 flushes back and its 2 MB cap tripped. `fflate` is not used anywhere in `src/net` |
| 15 | Version skew | FIXED | Hello (code 1) and `refused` (code 34) layouts frozen and their bytes held in `review.test.ts`; a client skips a record of an unknown type by its length, a server refuses one; transcript `version-mismatch` gained a client of protocol 2 refused 'protocol' |
| 16 | The client against a bad server frame | FIXED | `acknowledge()` tests ranges instead of materialising them (a range of 6,000,000: < 20 ms, < 1 MB); `lateApplied` keeps the last 256; `retryAfterMs` clamped to 10 min. `review.test.ts` |
| 17 | Varints and coarse bounds | FIXED | Non-canonical varints refused (`badVarint`). Stated: the coarse path of island frames is good to 8 um/s and 0.5 mm, and float64 positions lose sub-mm precision beyond 5e10 m from the body centre |
| 18 | Limits as contract constants, units | FIXED | 22 optional fields added to `UniverseRules.limits` with units and `WIRE_LIMIT_DEFAULTS` (section 0.1); `WIRE_RANGES`. Units: `transfer.rate` kg/s of the resource, `advanceLimit.seconds` seconds of the craft's own clock, `merge.rollStep` index of the port's roll steps (integer), `nearOrigin.r` / `v` m and m/s in the body-centred inertial frame of `bodyId` at the message's tick. Additions beyond ARCHITECTURE 13.2 / 13.3, flagged: `rateLimited`, `near.band`, `SpawnQueuedMessage.serverMs`, `ResumedSeat.queued` and nullable `vesselId`, close codes 4003 and 1011, and the protocol constants in section 0.4 |
| 19 | Fixtures | FIXED (stated) | Section 6 says what the fixtures are (recorded from the REAL session, not FakeSession) and lists the re-record set, extended |

### 0.1 Rule fields the default rules document must receive at the tighten step

Added (optional, documented with units) to `UniverseRules.limits` in the lead's section of `net.ts` under the fix
round's authorisation; `wireLimits(rules)` merges `WIRE_LIMIT_DEFAULTS` for any field the document in force does
not carry. Nothing under `data/defs/rules` was edited (PACKAGE_RULES 7a). Defaults:

| Field | Default | Unit |
|---|---|---|
| `upstreamBytesPerSecond` / `upstreamBurstBytes` | 16,000 / 81,920 | bytes per second / bytes |
| `upstreamFramesPerSecond` / `upstreamBurstFrames` | 60 / 120 | frames per second / frames |
| `pingsPerSecond` / `timeSyncsPerSecond` | 2 / 2 | messages per second |
| `handshakeMessages` | 8 | messages before the welcome (pings excluded) |
| `plansPerSecond` / `quicksPerSecond` / `targetsPerSecond` / `seatRequestsPerSecond` | 1 / 1 / 5 / 2 | messages per second |
| `nameRequestsPerSecond` / `namesPerRequest` | 2 / 64 | requests per second / ids per request (0.6) |
| `inputSamplesPerFrame` | 128 | samples |
| `sendQueueBytes` / `sendQueueAge` | 1,048,576 / 10 | bytes / seconds |
| `downstreamBytesPerSecond` | 6,000 | bytes per second, sustained |
| `downstreamBurstBytesPerSecond` / `downstreamBurstSeconds` / `downstreamBurstWindow` | 24,000 / 60 / 600 | bytes per second / seconds / seconds |
| `deltaRateTarget` / `deltaRateFloor` | 30 / 10 | Hz |
| `islandEnterFreeBytes` | 262,144 | bytes |
| `relevantFloorShare` | 0.1 | share of the sustained rate |
| `deltaNearDistance` / `deltaFarRateFloor` (since 2026-12-01: 0.9) | 1,000 / 2 | m / Hz |
| `outcomeFloorShare` / `downstreamBurstStructureShare` (since 2026-12-01: 0.9) | 0.25 / 0.05 | share of the sustained rate / share of the burst allowance |

### 0.2 Bytes per second per scenario (`bandwidth.test.ts`, real encoded frames, ten minutes each)

(Measured in the fix round, before the size changes of 0.5 and 0.6. THE TABLE IN FORCE IS IN 0.8, point 4: it
separates what is delivered while the burst allowance lasts from the sustained rate. The "delivered, 600 s
average" column below is the mean of a window that holds its one burst allowance, not a sustained rate.)

Each scenario runs the island at 60 Hz offered, keys every second, plus an 8-vessel near tier at 10 Hz, two
census entries a second in the relevant set, the pads and an `inputAck` each second. "Island alone" is what the
island costs at a fixed rate (the reviewer's table); "delivered" is what the budget let through.

| Scenario | Delta (avg) | Island alone at 30 Hz | at 60 Hz | Reviewer's figure | Delivered, 600 s average | First minute (burst) | Delta rate settled |
|---|---|---|---|---|---|---|---|
| Ten vessels docking, two steering | 279 B | 9.2 kB/s | 17.6 kB/s | 8.5-10.6 at 30 Hz | 6.79 kB/s | 11.4 kB/s | 14.7 Hz |
| Ten vessels at 3 g, all steering | 455 B | 14.5 kB/s | 28.2 kB/s | 13.9-16.0 at 30 Hz | 7.08 kB/s | 16.7 kB/s | 10.0 Hz (floor) |
| A pair in contact, exact form | 264 B | 8.1 kB/s | 16.0 kB/s | 16.1 at 60 Hz | 7.23 kB/s | 18.2 kB/s | 16.4 Hz |
| A landed pair, four probes each | 452 B | 13.7 kB/s | 27.3 kB/s | 28.6 at 60 Hz | 7.81 kB/s | 24.1 kB/s | 10.0 Hz (floor) |

Read plainly: 6 kB/s sustained cannot carry any of these at 30 Hz; the budget holds the average at 6 kB/s
plus the one burst minute (at most 7.8 kB/s over any 600 s), gives 30 Hz (60 Hz in contact) for the burst
minute, and then the delta rate falls to what fits, down to the 10 Hz floor. Two scenarios sit at the floor,
where the island alone (4.6 kB/s) still fits beside the near tier and the relevant set's 10 % floor; a bigger
island than these would wait (the floor is a rate of release, not a promise of bytes). If 30 Hz must hold for
docking and contact, the sustained rate or the burst minute is the number to change (rule values above).

### 0.3 What remains for the universe to validate (the codec and the gateway cannot)

Authority and ownership (`craft.owner`, the helm on the island: ARCHITECTURE 26); that every id names an
existing, visible object of the right kind (craft, vessel, port, part, site, pad, vehicle, body, clock, account,
phrase); `transfer` resource valid for both craft and the rate within their plumbing; `advanceLimit` within the
group's rules; `setRate` / warp / jump / follow / link / proposals within the time rules of section 26 (the
gateway counts `time` messages, it does not judge them); a command's validity at its stamped tick (6.4); a spawn's
vehicle, site, pad, slot and the name policy; a plan's opaque bytes; subscription contents beyond the distance
range; lend-policy semantics; `cpuScore` is self-reported (a hint, never trusted); the rate of anything per
account across gateways (the gateway's windows are per account only within one gateway process).

### 0.4 Protocol constants (not rule values; flagged per finding 18)

`MARGIN_REPORT_MS` 1000 (margin reports), the contact delta rate 60 Hz, the client's `MAX_RETRY_AFTER_MS` 10 min,
time-sync burst 4 probes 250 ms apart then every 10 ping intervals, `lateApplied` memory 256, at most 64 ids per
`rateLimited`, `MAX_CLIENT_FRAME_MESSAGES` 256, the lead's half-input-interval step (derived from
`inputsPerSecond`). Since 2026-12-01: how deep the budget's levels may borrow (levels 0 to 3 one second of
budget, the floors of levels 4 to 6 half a second: 0.9).

### 0.5 The size lines after the review of 2026-11-17

What grew: nothing. Encoding the same scenes on the tree of 9b5ee22 (before the fix round) and on the fix
round gives identical bytes. The fix round's validation adds none, and its only new fields (`near.band`, 1 B;
`spawnQueued.serverMs`; `rateLimited`) are in neither deltas nor census entries. The 458 B was another scenario
(ten vessels at 3 g); the reviewer's 354 B is ten DOCKING vessels all steering (351 B worst here); the census
entry's 91 B against the first delivery's 84 B is another test entry.

What changed (every guarantee of the fix round kept; the decoders refuse non-canonical forms):
- the control state is packed: an axis mask, only the non-zero axes, then flags and SAS mode in one byte (9 B
  to 4 B for a pilot on two axes, 2 B for neutral controls); keys, deltas and the near tier carry it;
- the island delta's tick is a signed varint (3-6 B for the ticks of a universe's life), float64 beyond 2^52;
- p, e, inc, lan and argPe of every conic travel as 48-bit floats (relative 7.3e-12: 0.05 mm on a low orbit,
  9 mm at the Moon, 3.4 m at 1 AU); tPeriapsis and a sent `a` stay float64; `canonicalConic` gives a sender
  the conic its receivers hold.
Fixtures shrank by 7-11 % (leo-coast 17,683 to 15,782 B); transcripts and fixtures were re-recorded.

| Line | Before | Now | Brief |
|---|---|---|---|
| Ten docking vessels, ALL steering, worst of a key interval (20 seeds) | 351 B | 296 B (mean 262.6) | 300: MET |
| Ten docking vessels, two steering, worst | 279 B | 264 B | 300: MET |
| Ten vessels at 3 g, all steering, mean | 432.9 B | 377.9-403 B | (no line) |
| Census entry, steady (relevant set) | 91 B | 81 B | 90: MET |
| Census entry, first sight with its strings | 133-156 B | 123-146 B | (no line) |
| Census document, 10,000 objects | 1,075 kB | 975 kB (74.6 B entry + 23.0 B strings per object) | ARCHITECTURE 14: 840 kB |

Bytes per second per scenario after the changes (`bandwidth.test.ts`): ten docking (two steering) 264 B per
delta, 8.7 kB/s at 30 Hz; ten at 3 g all steering 401 B, 12.8 kB/s; contact pair 259 B, 15.7 kB/s at 60 Hz;
landed pair with four probes 447 B, 27.0 kB/s at 60 Hz. Delivered by the budget over 600 s: 6.72, 7.00, 7.19,
7.81 kB/s; delta rate settled at 15.4, 10.1, 16.6, 10.0 Hz.

What cannot be met in this format, for the lead to decide:
- **3 g deltas** (DONE since, by the lead's decision: 0.6): the residuals were against key position + velocity x dt, so under 3 g they grow as a dt^2 / 2
  (14.7 m: 21 bits of 1/64 mm after one second) and a dt (29 m/s: 25 bits of um/s), about 21 B of position and
  velocity per vessel late in a key interval. The floor is ~380 B for ten. An acceleration term in the key (3
  float32 per vessel, +12 B per vessel per key) would take ~10 B per vessel off every delta (~280 B for ten); at
  30 Hz with a key a second, about 2.9 kB/s less per client, for a change of the IEEE-exact predictor of
  `quant.ts`. Not done.
- **Census at 840 kB** (DONE since, names out of the documents: 0.6): the entries alone are 746 kB; the unique strings (a 12-character vessel id and a name,
  23 B per object) are the rest. 840 kB needs the names out of the snapshot (a names document fetched once and
  cached: ~790 kB), or the angles as 40-bit fixed point (5.7e-12 rad, 3 B less per object: ~945 kB), and both
  together give ~760 kB. At the design load the difference is the first fetch of a sphere (975 against 840 kB per
  client); the deltas that follow carry only what changed.
- **First sight**: an object's strings travel once per session (handles), 42-65 B of them with its first entry.
  That is the floor without shorter ids.

### 0.6 The lead's two decisions of 2026-11-17 (protocol version 2)

`WIRE_PROTOCOL_VERSION` became 2 here (3 since 0.7). The control state, the delta's tick, the conic elements, the key and the census
documents changed layout. The Hello and `refused` layouts did not change (their frozen bytes still pass). The
transcripts and fixtures were re-recorded, and `version-mismatch`'s skew client now speaks version 1.

**Names leave the census documents.** A census document carries what moves: ids as handles of its own table,
orbits, sizes, owners as ids. It never carries a craft's `name` or an owner's callsign: a decoded document
entry has `name: ''` and `ownerCallsigns` all null (`documentEntry(e)` is what a receiver holds). The contract,
in the wire section above `NamesMessage`, states that a census entry never needs its strings to be drawn on the
map. It also says who sends the strings and when:
- over the socket, the relevant set and the near tier keep their strings as session handles, sent once before
  first use: the name arrives with the first sight;
- for objects seen only in a census document, the client asks with `names { vessels, accounts }` (code 18) on
  demand. The gateway takes at most `limits.namesPerRequest` (default 64) ids per request and
  `limits.nameRequestsPerSecond` (default 2) requests per second; over either, the request is dropped and
  answered once as `rateLimited { what: 'names' }`. The universe answers with `nameInfo` (code 65), and the
  client caches it for the session. `ClientSession.lookupNames(vessels, accounts)` splits a request to the
  limit.

The two fields join section 0.1's list for the tighten step. In `drivers.test.ts` a request is forwarded,
an oversize one and a flood are each answered by one `rateLimited`, and `nameInfo` arrives intact.

| Census | Before the size work | After 0.5 | Now | ARCHITECTURE 14 |
|---|---|---|---|---|
| Document of 10,000 objects | 1,075 kB | 975 kB | **809 kB (80.9 B per object)** | 840 kB: MET |
| Relevant-set entry, steady | 91 B | 81 B | 81 B (it keeps its name, as a handle) | 90 B: MET |

The 48-bit floats stay. There are no 40-bit angles.

**The key's acceleration term.** `KeyVessel.acc: Vec3 | null` is the non-gravitational acceleration (thrust
over mass, island axes, m/s², float32). The slot's low bit says it is there, so a coasting vessel's key costs 0
bytes more and a thrusting one 12 B. Deltas of a thrusting vessel predict:
- position from key + v·dt + a·dt²/2;
- velocity from key + a·dt.

Both are computed operation for operation alike in `quantizePose` and `dequantizePose` (IEEE-exact, no fused
operations). Error bounds:
- the term itself travels as float32 bits, and the predictor uses exactly those bits on both sides, so it
  adds no error;
- the residuals keep their quantisation (position 1/64 mm, velocity 1 µm/s) and their tested bounds
  (16 µm, 1 µm/s, 5e-10 rad), now also over keys with the term (`codecCases`: half the random keys carry it;
  keys stay bit-exact, `acc` included).

The ascent scene now thrusts at 3 g along each vessel's axis, which turns at up to 3 °/s, with ±0.5 m/s² of
unpredicted throttle and steering noise.

| Ten vessels at 3 g, all steering (20 seeds, every 30 Hz send tick of a key interval) | Mean | Worst | Key of ten |
|---|---|---|---|
| Without the term | 383.0 B | 408 B | 813 B |
| **With the term** | **329.6 B** | **366 B** | 933 B (+12 B per vessel) |

The lead's estimate was about 280 B. The rest is the unpredicted part of the acceleration: velocity residuals
of 0.25 m/s after a second are 3 B per axis. With 0.1 m/s² of noise, the mean would be close to the estimate.

In the streamed scenario (a key every second, fresh noise every step), the delta goes from 401 B to 372 B. The
island alone costs 12.1 kB/s at 30 Hz (was 12.8). The budget delivers 7.18 kB/s over 600 s and settles at
10.7 Hz (was 10.1). Saving per client at 30 Hz with a key a second: (383 - 330) x 30 - 120 ≈ 1.5 kB/s, against
the estimated 2.9.

Per scenario at protocol 2 (`bandwidth.test.ts`, island alone at its rate, then the mean of 600 s that hold
one burst allowance; the sizes stand at protocol 4, the table in force is in 0.8, point 4):

| Scenario | Delta | Island alone | Delivered (600 s) | Delta rate settled |
|---|---|---|---|---|
| Ten docking (two steering) | 264 B | 8.7 kB/s at 30 Hz | 6.72 kB/s | 15.4 Hz |
| Ten at 3 g, all steering | 372 B | 12.1 kB/s at 30 Hz | 7.18 kB/s | 10.7 Hz |
| A pair in contact, exact form | 259 B | 15.7 kB/s at 60 Hz | 7.19 kB/s | 16.6 Hz |
| A landed pair, four probes each | 447 B | 27.0 kB/s at 60 Hz | 7.81 kB/s | 10.0 Hz |

### 0.7 The island's operations and the velocity reference (protocol version 3, 2026-11-24)

`WIRE_PROTOCOL_VERSION` became 3 here (4 since 0.8, which changes three things said below: an operation's
sizes, the pose rule, and what happens to a stream of outcomes). `islandOp` gained two kinds, the control
state gained a bit, and `WireCommand` gained a kind. The Hello and `refused` layouts are unchanged. The
transcripts were re-recorded.
The fixtures were re-recorded too; their bytes changed because the real simulation they come from changed
(island-core), not because of this codec.

- **`outcome`** `{ op, slot, outcomes, member }`: island-core's `OutcomeOp` exactly. The kinds are
  `WireThresholdOutcome`; a type test in `review.test.ts` keeps it equal to the island's `ThresholdOutcome`,
  and both op types assignable to `IslandOpBody`.
  - `member` is carried opaquely (the island codec's `encodeMember`), at most `MAX_OUTCOME_MEMBER_BYTES` (64 KiB).
  - It is reliable, in class 1 of the budget, and charged in full (unlike an `islandEnter`'s free 256 kB).
  - On the wire, with framing: 2,233 B for a capsule (about 0.37 s of the 6 kB/s budget) and 7,733 B for a
    42-part stack (about 1.3 s). The member sizes are island-core's measurement: 139 kB / 64 capsules,
    490 kB / 64 stacks.
  - Frequency at the design load: a few per flight per vessel (touchdown or splash, sleep and wake, a chute or
    crew event), about one every few minutes per pilot.
  - Limit for the lead: a crash that destroys parts on several consecutive steps journals one outcome per
    member per step. At 7.7 kB each, a second of that is 0.9 MB of reliable records. That is over the socket's
    1 MiB / 10 s send cap, so the gateway would close the pilot as a slow consumer. The universe should send at
    most one outcome per member per control tick and fold the steps in between (the last member blob holds
    them). That is the universe's to decide; the wire carries what it is given. (SINCE: the island journals at
    most one outcome per member per control tick, its invariant 11; and since 0.8 the gateway replaces a
    waiting outcome by a later one of the same member, so that stream no longer closes the socket.)
- **`pose`** `{ op, slot, r, v, q, w }`: island-core's `PoseOp`, in the island's frame (BCI of its body, or
  the offset from the reference point).
  - `r` and `v` are float64, exact.
  - `q` is on the delta's smallest-three grid (2^-34: 5.8e-11 rad) and `w` on the delta's 1 µrad/s, so both are
    within the delta's bounds.
  - The receiver holds `canonicalPoseOp(op)`; the sender's island must apply that same canonical op so the two
    sides agree to the bit. (Since 0.8 the encoder takes nothing else: a pose that is not canonical throws.)
  - 88 B in a frame of its own (94 to 108 B since 0.8, with the vessel id). Beyond the island's correction
    bounds the server sends `replace`.
- **Velocity reference** (request lead-10):
  - `WireCommand { kind: 'velocityReference'; reference: 'surface' | 'orbit' }` is a command: reliable, stamped,
    counted under `commandsPerSecond`, and handed to the universe like every command as the island's
    `reference` input.
  - The applied state travels in `WireControlState.velocityReference`, one bit (the top bit of the packed
    flags byte, beside the SAS mode, which needs at most 4 bits; a guard fails at load if the modes outgrow it).
  - "target" is not a velocity reference of the island: the target holds are SAS modes.
  - On lead-10's question 2: the rules document carries optional fields, so a longer document is an addition,
    not a layout change. The version step to 3 comes from the layouts above.

**What the key and the delta carry of a member, and in which frame.**
- `KeyVessel.pos` / `vel` (and the delta's residuals against them) are the member vessel's own `r`, `v` as
  the island holds them. That is BCI of the island's body when the island has no reference orbit, and since
  island-core's 26d272a, in the star's sphere and wherever it keeps one, the offset from the reference point.
  The reference itself arrives with `islandEnter` / `rebase` (BCI, float64).
- The wire carries the island's state, not the view's body-centred state (`stateOf`). A client rebuilds the
  body-centred position as reference(t) + offset, exactly as the island's view does.
- Precision: the offsets are at most `claim.referenceOffsetMax` (30 km), where float64 resolves 3.6e-12 m.
  The delta bounds (16 µm, 1 µm/s, 5e-10 rad) hold on the offset.
- The final sum at 1 AU (1.5e11 m) rounds to the float64 grid there: 30.5 µm per unit in the last place, so
  at most 15.3 µm off, which is within the 16 µm bound. The view does the same addition, so client and server
  agree on the sum given the same inputs.
- The "float64 limit beyond 5e10 m" of section 0 concerns an island WITHOUT a reference orbit there, whose
  absolute BCI coordinates sit on a 7.6 µm grid at 5e10 m and a 30.5 µm grid at 1 AU. A delta's residuals are
  then still exact against the key, but the absolute pose is only as fine as that grid. With the reference
  orbit, which island-core now keeps in the star's sphere, this no longer applies to the offsets.

### 0.8 Protocol version 4 (2026-12-01): operations name their vessel, the pose has one form, the cost tables at the budget as decided

`WIRE_PROTOCOL_VERSION` is now 4. Two layouts changed: `islandOp` carries `vesselId` after `seq`, and the
`rebase` body ends with its `tick`. The Hello and `refused` layouts are unchanged (their frozen bytes pass).
The transcripts and the fixtures were re-recorded by the package's two tools (section 3); both tools were run
twice and wrote the same bytes.

**What an old client is told.** A client that says protocol 3 in its Hello gets one message before any
challenge, `refused { reason: 'protocol', text: 'A new version is ready.' }` in the layout that never changes,
and the socket closes (4000). Its session ends `refused`, for good: no reconnect, the app shows the text
(`session.test.ts`; the transcript `version-mismatch` holds the same for a client of protocol 1). A client of
protocol 4 at a gateway of protocol 3 is told the same.

**1. Operations by vessel id, a `rebase` with its epoch (request island-core-7, granted as written).**

| Member | On the wire | Meaning |
|---|---|---|
| `IslandOpMessage.vesselId: string` (required) | the `id` codec: a length byte and the ASCII bytes | the vessel the operation names, by the id it had BEFORE the operation (the member at the body's slot; the anchor of a rebase; the vessel added): the island's `AppliedOp.vesselId`. The receiver finds its member by this, never by a slot of the body |
| `rebase.tick: number` | the `tick` codec, 8 B, last in the body | the tick the orbit's `r`, `v` is of. It always equals the message's `tick` |
| `IslandOpMessage.tick` | unchanged | THE STAMP: the tick the server's island stood at when the operation was complete. A client applies it when its own island stands at this tick: after its own step from tick - 1, before the inputs and the step of this tick |

(The contract has no `VesselId` type; vessel ids are `string` there, as in `add.vesselId`.) A slot of a body
is the SENDER's at the moment it executed the operation and is informational (the contract's comment on
`IslandOpBody` says so).

An encoder throws (`WireEncodeError`) and a decoder refuses (`badValue`) an operation that contradicts itself:

| Refused | Why |
|---|---|
| `vesselId` empty (or missing, in the encoder) | no vessel has an empty id |
| an `add` whose body names another vessel than `vesselId` | the vessel added is the vessel the operation names |
| a `rebase` whose `tick` is not the message's `tick` | the stamp rule; the island refuses such an orbit at every tick |

NOT refused, on purpose: a `split` whose `newVesselIds` contain its own `vesselId`. The piece of an assembly
that keeps the assembly's id is a new vessel when the root's piece is a single craft
(`src/sim/vessel/split.ts`), so the id before the operation can be among the ids it makes. Blobs (`add`,
`replace`, `outcome`) are opaque to the wire: the island checks the id inside one.

What an operation costs now (frames of their own, `review.test.ts`, `sizes.test.ts`):

| | Protocol 3 | Protocol 4 |
|---|---|---|
| The vessel id, with its length byte | - | 6 B for 5 characters, 13 B for a craft id of 12, 20 B for `alpha~descent-stage`, 40 B for 39 characters |
| Staging split (the brief's line: under 100 B) | 61 B | 74 B: MET |
| Pose correction | 88 B | 94 / 101 / 108 B (ids of 5 / 12 / 19 characters) |
| Rebase about a body with an id of 3 characters, anchor `alpha` | 69 B (by the layout: not measured again) | 83 B (the id 6 B, the epoch 8 B) |
| Outcome, member blob of 2,200 B / 7,700 B | 2,233 / 7,733 B | 2,246 / 7,746 B |
| Mean per operation over a real break-up (below) | - | 21.8 B of id in the stack's 45 operations (2.9 % of their bytes), 19.2 B in the capsule's 15 (2.3 %) |

**End to end** (`tests/unit/net/replica.test.ts`): a predicting replica that is given nothing but what the
wire carries (the `islandEnter` and every `islandOp`, encoded to frames and decoded again) holds the server's
hash at every control tick of six piloted break-ups: the stack of 42 parts with seeds 16, 3, 5 and 9 (38, 31,
42 and 41 operations) and the capsule with seeds 3 and 9 (11 and 13), 240 control ticks each. Seed 16 is the
case of the island's review (N2): the replica's own step made a separation that the server's body states at
another slot; by the id of the message it is known for one operation. An operation given to the island at
another tick than its stamp is refused with that tick, and nothing changes.

**The island's two adapters are island-core's** (`src/sim/island/ops.ts`; not edited here). DONE SINCE by
island-core, in its commit efd300b: `wireBodyOf` returns the body, and `opOfWire(body, stamp)` refuses a rebase
whose epoch is not the stamp. What was asked, after the contract change:
- `wireBodyOf` (`ops.ts:95-98`): line 97 no longer compiles (`TS2322`: the rebase it builds has no `tick`), and
  at run time the body it gives for a rebase is refused by the encoder. It becomes `return op.body;`: the
  island's body IS the wire's body now.
- `opOfWire(body, stamp)` (`ops.ts:105-116`): compiles and is right (line 112 takes the epoch from the stamp,
  which the decoder has checked against `body.tick`). It can return a rebase as it is; `stamp` can go.
- The message is `{ type: 'islandOp', island, epoch, tick: op.tick, seq, vesselId: op.vesselId, body: op.body,
  checksum: op.checksum }`, and back `{ tick, vesselId, body, checksum }` to `applyReported`.
- To follow there (docs/requests/island-core-7.md, Resolution, has the list): the sentence of `src/sim/island/api.ts:244-245`, `tests/unit/sim-island/replica.test.ts:155-158`
  (it asserts that the wire body has no `tick`), and 1.4 / 1.8 of the island's hand-off.

**2. The pose has ONE form, and the encoder REFUSES every other.**

A pose correction is applied by the sender's own island as an object and by every receiver from the bytes,
perhaps through a relay that decoded and encoded it again. All must hold the same bits.
- The canonical form: attitude as the index L of the largest component (the first among equals), the other
  three as whole steps of 2^-34 with the sign that makes the largest positive, the largest itself derived as
  sqrt(1 - the squares of the three), which must again be the largest (the first among equals); rates as whole
  steps k of 1 µrad/s with |k| <= 2^40 (1.1e6 rad/s), held as k / 1e6; `r` and `v` exact.
- `canonicalPoseOp(op)` gives the canonical form of any pose (it normalises an attitude within 1e-6 of unit
  length; within a step of a tie of components it moves the rounded neighbours a step toward zero so the
  derived one stays the largest). It is idempotent. `isCanonicalPoseOp(op)` tells.
- **The encoder throws on a pose that is not bit for bit its canonical form; the decoder refuses bytes that
  are not the canonical encoding** (another component named the largest, a tie named late, three components
  longer than a unit quaternion, a rate out of range).
- Why refuse and not canonicalise: a canonicalising encoder puts on the wire another pose than the object the
  sender's island was given, and nothing notices; the two sides then differ by a fraction of a grid step (half
  a step of 2^-34 as a rule, up to 2.4 near a tie; 0.5 µrad/s) until a hash comparison finds it. That is the failure island-core's hand-off names (1.8, point 3). Refusing makes the
  stated duty a checked one at the one place every pose passes: a sender that hands its island the unquantised
  pose throws on its first pose. A simulation's pose is never canonical by chance.
- **For the sender (the universe):** `const c = canonicalPoseOp(p); island.applyOp(c);` and send the island's
  report of it. Never `applyOp(p)`.
- Before this round the form was not a fixed point: within a step of a tie, or for an attitude off unit length,
  a pose decoded and encoded again named another largest component and gave other bytes.
- Test (`codecCases.ts`, so in Node and in Chrome): 20,000 poses (anywhere on the sphere, off unit length by up
  to 1e-6, within a few steps of a tie of two, three or four components, on an axis, with both zeros, rates up
  to a million rad/s). The canonical form of each, encoded, decoded and encoded again, is the same bytes, and
  the decoded pose is the canonical form to the bit; 16,268 were refused as given and 3,732 (canonical
  already) taken. The canonical form is within 2.38 steps of 2^-34 per component, 3.2e-10 rad and 0.5 µrad/s
  of the pose given (the delta's attitude bound is 5e-10 rad).

**3. The latest `outcome` of a member replaces the waiting one.** As first built here (the newer one queued
at the END, under a supersede key the sender queue used too) this is REPLACED by 0.9, point 1: in place, never
across an operation that names the member, with a bound after the event. What stands of it:
- An outcome is the whole member, and the island bears the loss of every outcome that a later one of its
  member replaced (`replica.test.ts`, the extreme: of every member ONLY its last outcome arrives, on three
  piloted flights of the stack and one of the capsule): 9 of 17, 10 of 22, 10 of 20 and 2 of 7 outcomes
  dropped; every other operation applies without a refusal; the replica's hash differs from the server's at
  most control ticks while outcomes are outstanding (109 of 115, 246 of 252, 116 of 122, 35 of 199) and at
  NONE from the last outcome on (365, 228, 358 and 281 control ticks).
- The age cap of a socket (`sendQueueAge`, 10 s) is held against the records that nothing replaces
  (`DownstreamBudget.oldestWaitMs`): confirmed by the lead (0.9, point 1, says how a client that does not read
  is still caught).

**4. The cost tables at the budget as decided** (`bandwidth.test.ts`; every figure from encoded frames).

(MEASURED BEFORE THE FLOORS WERE HELD BY PRIORITY: what an island ASKS, the sizes and the real break-up's
operations stand; what is DELIVERED to each stream, the near members' rates and the break-up rows IN FORCE are
0.9, points 3 to 5. The two rows at 8.6 and 8.7 Hz below are the finding the lead's decision 2 answers; the
"what is paid" of the long break-up, the near tier not sent for its whole length, no longer happens.)

The budget: 6 kB/s sustained per client; while island or near records wait the bucket refills at 24 kB/s, for
at most 60 s of such refill in any 600 s. The 60 s are spent only while records wait, so the allowance lasts
60 to 88 s of wall time below. "Sustained" is everything after it, and it is the figure the 6 kB/s is about.
The earlier tables' "delivered over 600 s" (6.72 to 7.81 kB/s) is the mean of a window that holds its one
burst allowance: at most (540 x 6 + 60 x 24) / 600 = 7.8 kB/s by the rule itself. It is repeated in the last
column and is no sustained rate.

| Scenario | ASKED: island alone at 30 Hz / 60 Hz | Over 6 kB/s sustained? | DELIVERED while the allowance lasts | DELIVERED sustained (worst 10 s) | Deltas delivered, sustained | Mean of the 600 s |
|---|---|---|---|---|---|---|
| Ten docking (two steering), delta 264 B | 8.7 / 16.7 kB/s | yes | 10.8 kB/s at 30.0 Hz for 88 s | 6.01 kB/s (6.45) | 12.7 Hz | 6.72 kB/s |
| Ten at 3 g, all steering, delta 372 B | 12.1 / 23.3 kB/s | yes | 14.2 kB/s at 29.9 Hz for 86 s | 6.01 kB/s (6.40) | **8.6 Hz** | 7.18 kB/s |
| A pair in contact, exact form, delta 259 B | 8.0 / 15.7 kB/s | yes | 17.8 kB/s at 60.0 Hz for 60 s | 6.01 kB/s (6.50) | 15.0 Hz | 7.19 kB/s |
| A landed pair, four probes each, delta 447 B | 13.6 / 27.0 kB/s | yes | 24.1 kB/s at 48.8 Hz for 60 s | 6.00 kB/s (6.04) | **8.7 Hz** | 7.81 kB/s |

Each row also carries an 8-vessel near tier at 10 Hz, two relevant-set entries a second, the pads and an
`inputAck` each second. No reliable record waited longer than 0.25 s, at most 1.6 kB waited, no socket closed.

Read plainly:
- **Every documented scenario asks for more than 6 kB/s sustained at its target rate** (8.0 to 13.6 kB/s at
  30 Hz for the island alone).
- **What the protocol does then:** it never sends more. While the burst allowance lasts the island goes at its
  target rate (30 Hz, 60 Hz in contact; the landed pair reaches 48.8 Hz, capped by the 24 kB/s). After it the
  delta rate adapts and what is delivered is 6.00 to 6.01 kB/s (a 10 s window can hold 6.5 kB/s: a full bucket
  carried over).
- **The 10 Hz floor is not held in the two heaviest rows**: the rate the budget computes settles at 10.7 and
  10.0 Hz, but 8.6 and 8.7 deltas a second are DELIVERED, because the keys, the near tier and the relevant
  set's floor take their bytes from the same 6 kB/s. The floor is a rate of release, not bytes. The budget
  holds; the floor gives. If 10 Hz must hold there, the sustained rate is the number to change.

**A real break-up** (`flyBreakup` of `tests/unit/net/helpers/breakup.ts`: the stack of 42 parts and the capsule
of the island's replica tests, thrown at the air on an authoritative island that journals its operations; every
operation, key and delta encoded from that island; a key every second and after every step that changed the
member set):

| | The 42-part stack | The capsule |
|---|---|---|
| Operations | 45 in 13.5 s, 33.6 kB: 12 splits (77 B), 10 destroys (46 B), 23 outcomes (949 to 3,017 B, mean 1,401) | 15 in 10.9 s, 12.4 kB: 4 splits, 2 destroys, 9 outcomes (960 to 1,694 B, mean 1,341) |
| Worst second | 13.0 kB of operations, 10 outcomes | 4.0 kB, 3 outcomes |
| Members, keys, deltas | up to 12; a key 452 B (59 in 40 s), a delta 203 B | up to 5; a key 253 B, a delta 146 B |
| With the burst allowance | all 45 delivered at once (12.6 kB/s over the break-up, worst second 27.4 kB), deltas 29.2 Hz | all 15 at once (8.1 kB/s), deltas 29.7 Hz |
| After the allowance (6 kB/s) | 21 of 23 outcomes (2 replaced by later ones) and all 22 others; 6.4 kB/s; deltas 13.1 Hz; at most 8.7 kB waiting, a reliable record at most 1.1 s, a 'latest' stream 3.5 s | all 15; 6.0 kB/s; deltas 21.3 Hz; 3.2 kB, 0.2 s, 1.0 s |
| Socket closed | never (under protocol 3 neither: 4.0 s was the longest wait) | never |

A real break-up of one vessel is carried, with or without the allowance: it is tens of kB in all.

**The most the island may journal: one `outcome` per member per control tick, for a minute** (the largest
outcome each flight journaled, sent 30 times a second beside the docking scene's ten vessels; the last row is
the worst documented case of 0.7, the stack whole, with a member blob of island-core's measured 7,656 B):

| One outcome | Offered | With the burst allowance | After it (6 kB/s) | Every outcome reliable, as protocol 3 queued them (with / after the allowance; today's age rule) |
|---|---|---|---|---|
| A piece of the capsule, 1,694 B | 50.8 kB/s (8 times the budget) | 8.4 outcomes a second delivered, deltas 29.9 Hz, near tier at most 0.6 s late | 0.60 a second, deltas 15.1 Hz, near tier kept waiting the whole minute | closed at +18.8 s / +11.3 s |
| A piece of the stack, 3,017 B | 90.5 kB/s (15 times) | 4.8 a second, deltas 29.9 Hz, near tier 0.8 s | 0.28 a second, deltas 15.8 Hz, near tier the whole minute | closed at +13.6 s / +10.7 s |
| Eight such pieces at once | 724 kB/s (121 times) | 0.64 a second per member, deltas 29.8 Hz, near tier the whole minute | 0.05 a second per member, deltas 15.8 Hz | closed at +1.5 s / +1.4 s (1 MiB waiting) |
| The stack whole, 7,704 B | 231 kB/s (39 times) | 2.1 a second, deltas 25.0 Hz, near tier the whole minute | 0.13 a second (one in 7.5 s), deltas 15.4 Hz | closed at +5.0 s / +4.6 s (1 MiB waiting) |

With the rules of this round, in every row: the socket stays open, what is delivered holds 6.0 to 6.1 kB/s
sustained (24 kB/s in the allowance), at most one outcome per member waits (9.2 kB for the stack, 25 kB for
eight pieces), no reliable record waits longer than 3.8 s, and each member's LAST outcome arrives.

Read plainly:
- **A long break-up at the island's cap is 8 to 39 times the sustained budget per breaking member.** The
  adaptive delta rate does NOT bring that under the budget: it only moves deltas (they stay at 15 Hz or more
  here), and operations are not rate-adapted.
- **What holds the budget is the rule of point 3.** The gateway sends the outcomes that fit and always the
  last one. A client sees ONE breaking member's state 0.13 to 0.6 times a second sustained and 2 to 8 times a
  second in the allowance (of eight at once: each 0.05 and 0.64 times a second), and holds its pieces at their
  limits in between. An outcome larger than one second of budget (the stack whole, 7.7 kB) goes only when the
  bucket is full, which the deltas ahead of it delay: one in 7.5 s sustained.
- **What is paid:** while an outcome waits for its bytes, the classes below the island get nothing but the
  relevant set's 10 % floor. Under a continuous break-up after the allowance, and for an outcome larger than
  one second of budget (the stack whole) at any time, the NEAR TIER is not sent for as long as the break-up
  lasts. That no longer closes the socket (point 3), but the near tier is stale meanwhile. No real vessel
  breaks for a minute on end: the stack above journals 23 outcomes in 13.5 s.
- **With every outcome reliable the same stream closes the pilot's socket**: within 1.4 to 19 s in the last
  column (the age of a reliable record, or 1 MiB waiting). Under protocol 3's own age rule, which counted the
  starved near tier too, the two single-piece rows closed at +10.1 s (measured before the rule changed).
- Still the universe's to hold down: N members that each have an outcome at once are N reliable-until-replaced
  records of up to 7.7 kB (64 stacks: 490 kB, 82 s at 6 kB/s). They arrive, late, in order; the 1 MiB byte cap
  is the bound.

**5. Fixtures.** `entry-breakup.fspw` is new (92 kB, 188 frames): the `islandEnter` of the stack's island,
its 45 operations by vessel id at their stamps (12 splits, 10 destroys, 23 outcomes), 35 keys and 141 deltas
(10 Hz), recorded from an authoritative island by `fixtures/record.ts`. It is the first recorded `islandOp`
stream. The three session fixtures were re-recorded with it: `leo-coast-rcs` and `ascent-staging` to the same
bytes, `entry-chutes` 3 B longer (the simulation it comes from moved; the codec did not).

**6. For netcode-client, plainly** (rewritten to the state of 0.9; the island's rule is
docs/handoff/island-core.md 1.4; `RollbackReplica` in `tests/unit/net/replica.test.ts` is the whole of it in
sixty lines, fed by the real gateway session):
- **Every operation reaches a predicting client LATE.** The client predicts ahead of the server, so its island
  stands past the stamp when the operation arrives. `Island.applyReported` refuses an operation at any other
  tick than its stamp (`IslandOpError`, `info.problem` 'tick', `info.tick` the operation's tick) and changes
  nothing. That is the island telling the client where to go: ROLL BACK to the stamp (the bytes of the island
  kept for every tick the server has not confirmed), APPLY the operations of that stamp, REPLAY to the present.
  There is no way round the refusal.
- Give the island `{ tick: m.tick, vesselId: m.vesselId, body: m.body, checksum: m.checksum }`. The member is
  found by `vesselId`. Never read a slot of the body against your own member list.
- **Apply by stamp and `seq`, never by arrival.** Keep every operation you received in a log ordered by
  (`tick`, `seq`): after a rollback apply the operations of a stamp in `seq` order, and while replaying apply
  again, at their stamps, the ones you already had. On ARRIVAL only the operations that are no outcome are in
  `seq` order. An `outcome` waits its member's turn at the gateway, so it can arrive after operations of
  OTHER vessels with a higher `seq` and a later stamp: roll back to its stamp all the same. It never arrives
  after an operation that names its own vessel.
- **A gap in `seq` is no fault.** It means outcomes were superseded: a later outcome of the same member took
  the place of one that still waited. No split, destroy, add, remove, rebase, replace or pose is ever dropped.
- **What you see of a long break-up.** The structural operations arrive at once (within 0.25 s of being
  journaled in the worst measured break-up): the pieces exist. The STATE of a member that breaks is your local
  prediction, held at its limits, until that member's turn comes; then its NEWEST outcome arrives (the whole
  member at that stamp: roll back, apply, replay), not the ones in between. Under the sustained budget one
  breaking member has a turn about every two seconds (3 kB outcomes), each of eight every twelve; with burst
  allowance left, four times a second. When it has stopped breaking its final outcome follows within the
  stated time (0.9, point 1 (c): 0.1 to 1.5 s measured for one member, 15.6 s for the last of eight).
- **How far back you must be able to roll.** As far as an operation can be late: the delays above, plus the
  network, plus your lead. An outcome delivered under the sustained budget was at most 5.2 s old in the real
  break-up and 15.6 s in the eight-member case. An operation stamped before the oldest state you kept cannot be
  applied by rollback.
- **Hashes are comparable at CONTROL ticks only** (`tick % 4 = 0`): between them a piece born of a threshold
  split may differ for up to three ticks. And from a threshold event of a member until that member's outcome
  has arrived, its state is not the server's and the island's hash differs at control ticks (measured: at
  nearly every one): that is no desync. From the last outcome on the hashes agree again.
- **What the gateway sheds when the budget binds, in this order,** and so what you get less of: (1) outcome
  blobs (as above); (2) the deltas of the FAR members of your island, down to 2 Hz, and the near-tier message,
  down to 2 Hz; (3) the refresh of the relevant set and the view models, down to a tenth of the budget; (4)
  last, the deltas of the NEAR members (your own vessel and the members within a kilometre of it at the last
  key), down to 10 Hz and no further. Operations that are no outcome are never held back.
- **A delta carries a PART of the island's members**: the near part or the far part, each a delta against the
  same key (`deltaMatchesKey` as before). A member a delta does not list keeps its last pose: extrapolate it.
  Which members are near is the gateway's choice for your client and is not signalled; a key lists every member.
- **The frame-up is never an operation.** The first reference orbit of a member set about the star is made by
  every holder of the island's bytes at its first step or rails advance. Only later rebases travel, each with
  its epoch in `body.tick` (equal to the message's `tick`).
- A `pose` arrives in its canonical form and is applied as it is.
- `entry-breakup.fspw` is a real stream to build against (enter, operations, keys, deltas).

### 0.9 The lead's decisions of 2026-12-01 on protocol 4: the outcome rule, the floors held by priority, the capacity limit

Still protocol version 4: one version per delivered round, as in every round before (the fix round changed
layouts several times within version 1). What changed on the wire after 0.8: the `rules` message carries two
more limits and, with the second set of decisions (point 9), two more again (four presence bits appended to the
limits block: 28), and the scheduler's five numbers at the end of its `time` and `claim` blocks (point 10), so
a build before 3b30c55a does not read that one message of a later build; no other layout moved. No transcript
and no fixture holds a `rules` message: the transcripts re-recorded to the same bytes each time.
The fixture `entry-breakup` re-recorded with 375 of its 91,996 bytes changed, all inside island-core's blobs
(its commit 7b55c78), none in a layout.

**1. An outcome: the latest of a member wins, under three conditions** (`DownstreamBudget`, `operationRole`;
this replaces 0.8, point 3).

- **(a) Order against structure.** An operation that names a member applies to the state that member's waiting
  outcome establishes. So when an operation that is no outcome is offered, the waiting outcome of every member
  it names (its vessel, and the vessels a split makes) is PINNED: it goes right before the operation, in the
  operations' own order, and nothing replaces it any more. A later outcome of that member starts a new turn.
  (Dropping the earlier one instead is wrong in general: a separation on a timer journals no later outcome.)
  - Test at the budget (`review.test.ts`): outcome, destroy, outcome of one member leave in that order.
  - Test end to end (`replica.test.ts`): the 42-part stack through the REAL gateway session at 1.5 kB/s. 44 of
    45 operations arrive (22 outcomes, 14 of them pinned, 1 replaced); 6 cases of outcome, operation, outcome
    of one member (the first: outcome #6, split #9, outcome #23 of the craft). `RollbackReplica`, fed what the
    session released in the order and at the times it released it, holds the server's hash at all 228 control
    ticks from the last outcome on. It rolled back 44 times, at most 1,477 ticks (12.3 s at that quarter of the
    budget).
- **(b) In place.** A later outcome takes the waiting one's queue position and its age: a member that keeps
  breaking keeps its turn. Test: of eight members that each journal an outcome at every control tick for a
  minute, every one has 4 or 5 turns after the burst (31 with it); none is sent to the back.
- **(c) A bound after the event.** The outcomes have a floor share of the sustained rate
  (`limits.outcomeFloorShare`, a quarter: 1,500 B/s) whenever one waits, and the bytes of the outcome whose turn it
  is are kept in the bucket while its share adds up. STATED TIME for the final outcome of a member after its
  break-up has ended: the bytes of the final outcomes waiting before it and its own, over 1,500 B/s, and half a
  second. Asserted in the long break-up (ten docking vessels around it, the burst spent):

  | Breaking | Final outcome after the break-up ended | Stated |
  |---|---|---|
  | One piece of the capsule, 1,694 B | 0.1 s | 1.6 s |
  | One piece of the stack, 3,017 B | 1.4 s | 2.5 s |
  | The stack whole, 7,704 B | 1.5 s | 5.6 s |
  | Eight pieces of the stack at once, 24 kB | 15.6 s for the last of the eight | 16.6 s |

  Longer than 5 s, and why: eight members that stop breaking at once leave 24 kB of final outcomes, which is
  16 s of the outcomes' share; they arrive one member after another, the first after 2 s. And beside ten
  vessels at 3 g the island leaves the outcomes 0.7 kB/s, not their 1.5 (outcomes are what is shed first):
  the same rule then gives 4.8 s for a piece of 3 kB (measured: 1.9 s) and 11.6 s for the stack whole (not
  measured).
- **The age cap** (`sendQueueAge`) does not count a record that a later one replaces, as confirmed. HOW A CLIENT
  THAT DOES NOT READ IS STILL CAUGHT when only outcomes are waiting: an outcome the budget releases is a
  reliable record from there on (it leaves the budget without a key; the sender queue never replaces or drops an
  operation). What the client does not take fills its socket's buffer to the sender's high-water mark (64 KiB),
  then the sender's own queue, whose age and byte caps count every record. Measured (`drivers.test.ts`, a client
  that goes on sending but stops reading, only outcomes of one member offered): closed 4003 after 12.8 s, with at
  most one outcome (3 kB) waiting in the budget throughout. A client that sends nothing either is declared lost
  after `lossTimeout` (3 s).
- **NOT HELD AS FIRST WRITTEN, AND ACCEPTED BY THE LEAD AS THE CONTRACT NOW SAYS IT: `seq` strictly increasing
  on arrival.** (b) itself rules it out: of two members whose
  outcomes wait, the first keeps its place and leaves with its NEWEST outcome, before the second member's
  older one. And an operation that is no outcome goes ahead of the outcomes of other members that wait. What
  holds, and is the contract's sentence on `IslandOpMessage.seq` now:
  - every operation that is not an outcome arrives in strictly increasing `seq`;
  - an outcome arrives after every operation of a lower `seq` that is not an outcome, and before every
    operation of a higher `seq` that names its member;
  - a gap means outcomes were superseded, and is no fault;
  - a receiver applies by stamp and `seq`, never by arrival (in the test above 18 outcomes arrived behind
    operations of other vessels with a higher `seq`).
  No receiver in `src/net` checks `seq` (the client session hands operations on untouched). If arrival in `seq`
  order is wanted instead, every operation has to wait behind the outcome blobs journaled before it: then
  either the small operations are seconds late or the blobs are sent ahead of the near members' deltas.

**2. The floors are held by priority** (`src/net/session/budget.ts`, its header is the rule).

What existed: one adaptive rate for the whole island delta of a client (30 Hz down to 10 Hz, computed from the
delta sizes, with nothing to enforce it: 8.6 Hz was delivered in two rows of 0.8); the near-tier message
(`near`, vessels outside the island, its two bands); the relevant set and the view models with a floor share;
the census documents, which never ride the socket. No near / far distinction inside the island.

What is built, the smallest form:
- **A rate class per island member, per client.** NEAR: the pilot's own vessel and the members within
  `limits.deltaNearDistance` of it, between the positions of the last key. FAR: the others. The gateway session
  cuts every `islandDelta` into its near part and its far part: two delta messages against the same key, each
  with its members only, under the keys `islandDelta:<island>` and `islandDeltaFar:<island>`. No layout
  changed: a delta has always listed the vessels it carries. A member a delta leaves out keeps its last pose.
- **`ServerSession.setOwnSlot(slot: number | null)`**: the host tells the session the slot of the pilot's own
  vessel in the island's keys, when it seats the pilot and whenever the member order changes; it takes effect
  with the next key. While it is null (and until the universe calls it) every member is NEAR: no delta is cut,
  which is the behaviour of 0.8.
- **The levels of `take`**, first to last: (0) control; (1) every operation that is no outcome, in order, with
  the pinned outcomes; (2) the island's own records (enter, keys, input acks, `durable`, `islandSlow`); (3) the
  NEAR deltas at `deltaRateFloor`; (4) class 3 up to its floor share; (5) the FAR deltas and the near-tier
  message at `deltaFarRateFloor`; (6) outcomes up to their floor share; (7) what is left, in this order: NEAR
  deltas up to the target, class 3, FAR deltas up to the target, the near-tier message, outcomes. A level waits
  when a level above it has a record that is due and cannot be paid. Levels 0 to 3 may take the bucket one
  second of budget into debt, the floors of 4 to 6 half a second, level 7 never: so a floor is paid when it is
  due, and the sustained rate holds (the debt is bounded and repaid before level 7 gets a byte). While a near
  delta has had to wait for its bytes within the last second, nothing under the near deltas gets more than
  its floor.
- **So the sender sheds, in this order:** outcome blobs (to their share, latest-wins), the far members' delta
  rate and the near-tier message (to 2 Hz), the refresh of class 3 (to its share), and last the near members'
  delta rate, down to 10 Hz and no further. Operations that are no outcome are always sent at once.

Rule fields added to `UniverseRules.limits` (the default document states them through
`DEFAULT_UNIVERSE_RULES`; `data/defs/rules/default.json` states nothing and stays equal), proposed values:

| Field | Value | Why, with the measured cost |
|---|---|---|
| `deltaNearDistance` | 1,000 m | the base of the island's join distance (`claim.joinDistanceBase`) |
| `deltaFarRateFloor` | 2 Hz | the rate of the near-tier message's far band. A far member costs 133 B/s docking and 167 B/s at 3 g (its 80 / 93 B/s share of the key and two deltas of 26.5 / 37 B); at 1 Hz 107 / 130 B/s, at 5 Hz 213 / 278 B/s. A near member at 10 Hz costs 345 / 463 B/s |
| `outcomeFloorShare` | 0.25 | 1,500 B/s: a piece of 3 kB every 2 s, the stack whole (7.7 kB) every 5.1 s, and ten docking vessels keep 11.6 Hz beside it (point 1 (c), point 5) |
| `downstreamBurstStructureShare` | 0.05 | 54 kB in any 600 s for operations and pinned outcomes, 3 s less of ordinary burst: point 9 |

**3. The four scenarios and two with far members, at 6 kB/s** (`bandwidth.test.ts`, through the real gateway
session, 600 s each; beside the island an 8-vessel near-tier message offered at 10 Hz, 227 B/s of class 3 and
an `inputAck` a second). Sustained = after the ordinary burst allowance is spent (57 s of refill at the burst
rate since the structure reserve, point 9: it lasts 58 to 83 s of wall time here).

| Scenario (near, far) | Asked at 30 Hz | While the allowance lasts | Sustained | NEAR, sustained (worst second) | FAR | Near-tier message | Class 3 |
|---|---|---|---|---|---|---|---|
| Ten docking, two steering (10, 0) | 8.7 kB/s | 83 s: 10.9 kB/s, near 30 Hz | 6.00 kB/s | **17.1 Hz** (16) | - | 2.0 of 10 Hz | whole |
| Ten at 3 g, all steering (10, 0) | 12.1 kB/s | 82 s: 14.2 kB/s, near 30 Hz | 6.00 kB/s | **11.8 Hz** (11) | - | 2.0 of 10 Hz | whole |
| A pair in contact, exact form (2, 0) | 8.0 kB/s (15.7 at 60 Hz) | 60 s: 17.7 kB/s, near 59.5 Hz | 6.00 kB/s | **20.1 Hz** (20) | - | 2.0 of 10 Hz | whole |
| A landed pair, four probes each (2, 0) | 13.6 kB/s (27.0 at 60 Hz) | 58 s: 23.8 kB/s, near 49.9 Hz | 6.00 kB/s | **11.6 Hz** (11) | - | 2.0 of 10 Hz | whole |
| Ten docking, four of them far (6, 4) | 8.7 kB/s | 82 s: 11.1 kB/s, near and far 30 Hz | 6.00 kB/s | **26.1 Hz** (24) | 2.4 Hz | 2.0 of 10 Hz | whole |
| Ten at 3 g, four of them far (6, 4) | 12.1 kB/s | 73 s: 14.4 kB/s, near and far 30 Hz | 6.00 kB/s | **17.7 Hz** (17) | 2.0 Hz | 2.0 of 10 Hz | whole |

Read plainly:
- Every row asks for more than 6 kB/s and gets 6.00 kB/s sustained (a 10 s window at most 6.06).
- **The near members hold 10 Hz or more in every row, in the mean and in every single second.** The two rows
  that delivered 8.6 and 8.7 Hz in 0.8 deliver 11.8 and 11.6 Hz.
- What was shed in every row: the near-tier message from 10 Hz to its floor of 2 Hz, and where there are far
  members their deltas to 2.0 to 2.4 Hz. Class 3 offered less than its floor share and was whole. The near rate
  is what the rest leaves: under its 30 Hz target in every row.
- No reliable record waited (0.00 s), at most 0.6 kB waited, no socket closed.

**4. THE CAPACITY LIMIT: the largest island the budget carries with the near members at 10 Hz** (the same
test, the burst spent, a key a second; "every floor held" = near 10 Hz, far and near-tier message 2 Hz, class 3
whole):

| | Docking, two steering | At 3 g, all steering |
|---|---|---|
| NEAR members, every floor held | **16** | **11** |
| ... or 10 near and this many far | 14 | 4 |
| ... or 6 near and this many far | 25 | 15 |
| NEAR members at 10 Hz with every other floor shed (one more: under 10 Hz) | 17 | 12 |
| NEAR members while one member breaks, the outcomes at their 1.5 kB/s as well | 11 | 8 |
| What ten near members leave the outcomes of a breaking member | 1,474 B/s | 694 B/s |

Stated plainly: **at 6 kB/s a client is carried an island of 16 docking vessels within a kilometre of its own,
or 11 thrusting at 3 g and all steering.** Beyond that the near-tier message falls under its floor first
(to 0 at 17 docking), then the near members under 10 Hz (at 18 docking, 13 at 3 g). `docking.islandVesselBudget`
allows 64 vessels in an island: their keys alone are 5.1 to 6.0 kB/s. An island past the limit is carried for
as long as the burst allowance lasts; after it only a larger sustained budget, a longer key interval for far
members (a format change) or fewer near members carries it.

**5. A break-up at 6 kB/s** (the flights of 0.8; the pilot's own vessel is the craft that breaks).

The island's cap, one outcome per member per control tick for a minute, the burst spent (with it in brackets):

| Breaking, beside ten docking vessels | Outcomes delivered per member | NEAR (worst second) | Near-tier message | Oldest outcome delivered |
|---|---|---|---|---|
| One piece of the capsule, 1,694 B (51 kB/s offered) | 0.93 a second (6.3) | 11.6 Hz (10) | 2.0 Hz | 0.1 s |
| One piece of the stack, 3,017 B (91 kB/s) | 0.53 a second (4.0) | 11.6 Hz (10) | 2.0 Hz | 1.4 s |
| Eight pieces of the stack (724 kB/s) | 0.08 a second each (0.52) | 11.6 Hz (10) | 2.0 Hz | 15.6 s |
| The stack whole, 7,704 B (231 kB/s) | 0.20 a second (0.63) | 11.9 Hz (9) | 2.1 Hz | 1.5 s |
| One piece of the stack, beside ten vessels at 3 g | 0.27 a second (3.1) | 10.2 Hz (10) | 2.0 Hz | 1.9 s |

The near members keep 10 Hz through it, class 3 is whole, no reliable record waits longer than 0.4 s, at most
one outcome per member waits (25 kB for eight), the socket stays open, every member's last outcome arrives.

The real break-up, every operation of the flight through the gateway (the ordinary burst spent = ten docking
vessels have used it up before the craft breaks; the structure reserve of point 9 is there):

| | The 42-part stack | The capsule |
|---|---|---|
| With the burst allowance | 23 of 23 outcomes and all 22 others; none waited more than 0.20 s; NEAR 29.7 Hz (worst second 28) | 9 of 9 and all 6; NEAR 29.9 Hz (29) |
| The ordinary burst spent | 23 of 23 outcomes (7 pinned, none replaced) and all 22 others; an operation that is no outcome waited 0.00 s, an outcome at most 4.0 s; NEAR 15.7 Hz in the mean, **worst second 10**; 9.5 kB drawn of the reserve's 54 | 9 of 9 and all 6 (none pinned, nothing drawn); an outcome at most 0.5 s; NEAR 25.3 Hz (11) |
| The ordinary burst spent and NO reserve (before point 9) | the same operations; an operation that is no outcome waited up to 0.22 s; NEAR worst second **6** (beside 2 keys) | NEAR 25.6 Hz (13) |

**No measured row is under the floor any more.** The stack's break-up was the one (6 near deltas in its worst
second, because rule (a) makes the pinned outcomes records that must go before the operations, the keys and so
the deltas that follow them): point 9 says what carries it.

**6. For netcode-client: 0.8, point 6, is rewritten to this state.** In short: apply by stamp and `seq`, never
by arrival; a gap in `seq` is no fault; of a member that breaks you get its newest outcome when its turn comes
and predict it until then; far members of your island arrive at 2 Hz when the budget binds, near ones at 10 Hz
or more.

**7. For universe-directory (the host of the gateway sessions).**
- Call `session.setOwnSlot(slot)` before the key of every change of the pilot's seat or of the island's member
  order. Without it nothing is shed from the far members and the capacity limit is that of near members alone.
- Operations: hand the session every operation the island reports, outcomes included, in the island's order.
  Do not fold, drop or reorder them: the budget does (a), (b) and (c), and it needs the structural operations in
  their order to know what an outcome must go before.
- A key after every step that changes the member set is what the measured break-up assumes (59 keys in 40 s for
  the stack). Each is a mandatory record of 80 to 93 B per member.

**8. Open for the lead.**
- `IslandDeltaMessage`'s comment does not say that a delta may carry a part of the members (the near part, the
  far part). It was not among the lines this round could edit: one sentence.
- The limits block of the rules document has 28 optional members on the wire; the schema's struct holds 30
  (`src/net/codec/schema.ts`). Three more limits need a wider presence mask there, which is a layout change.
- Decided since and built: the sentence on `seq` (accepted as the contract says it); the outcome share as a
  rules field; the stack's break-up past the burst (the reserve of point 9, the sustained budget not raised).

**9. A share of the burst allowance is reserved for structure** (the lead's second set of decisions of
2026-12-01; `limits.downstreamBurstStructureShare`, 0.05).

- **The rule.** Of the burst allowance (`downstreamBurstSeconds` at `downstreamBurstBytesPerSecond` in any
  `downstreamBurstWindow`) a share can be drawn only by the records of the budget's level 1: the island
  operations that are no outcome (split, merge, destroy, capture, release, add, remove, rebase, replace, pose)
  and the outcomes pinned before them (an `add` or a `replace` carries a whole vessel and draws its size).
  Never by a delta, by class 3 or by an outcome that waits its turn. The ORDINARY burst is that
  much shorter (57 s of the 60), so the allowance of a window, and with it the long-run average, is what it
  was. In bytes the share is 0.05 x 60 s x (24 - 6) kB/s = **54 kB in any 600 s**.
- **When it is drawn.** A record of level 1 is paid from the bucket while the bucket holds its bytes, or on
  credit while the ordinary burst is there to repay it; else from the reserve; and only when the reserve of
  the window is used up, on credit as before. So a break-up within the ordinary burst leaves the reserve whole.
- **How it was sized** (`bandwidth.test.ts`, the real break-up of the 42-part stack after ten docking vessels
  have spent the ordinary burst): the pinned outcomes are 8.4 kB, all of them within its worst five seconds
  (2.7 kB in the worst second); with the operations around them 9.5 kB is drawn. The reserve is 5.7 times
  that: five such break-ups in ten minutes, in an island where others break too. Shares of 1 %, 2 % and 3 %
  (10.8, 21.6, 32.4 kB) carried the one break-up as well; 5 % costs 3 s of the ordinary burst minute.
- **What it gives** (the same test; the table of point 5): with the ordinary burst spent the near members get
  10 near deltas or more in EVERY second of the stack's break-up (15.7 Hz in the mean), where they got 6 in the
  worst second without the reserve; every operation that is no outcome leaves at once (0.00 s, was up to
  0.22 s); the capsule pins nothing and draws nothing. Past the burst the socket carries the sustained rate
  and what was drawn of the reserve, no more (asserted).
- **Where it stops.** The reserve pays structure, not the near deltas: a client whose reserve is used up in a
  window (more than 54 kB of operations and pinned outcomes beyond what the bucket held) is back to the state
  before it for the rest of that window, with level 1 paid on credit ahead of the keys and the near deltas.
- Unit test of the mechanism: `session.test.ts` (who draws it and when; never overdrawn; whole again after
  the window). `DownstreamBudget.structureLeft(nowMs)`, `stats.structureReserveBytes`, `stats.pinnedBytes`.

**10. The scheduler's five numbers as rules fields, and the census entry's "for ever" tick** (request
universe-directory-4, sections 1 and 3; granted by the lead; commit 3b30c55a; the request file states the
resolution).

- **The fields** (the lead's section of `net.ts`, by grant): `time.lagTauDivisor` 20, `time.lagZeroTau` 4 s,
  `time.jitterControlTicks` 2, `time.deferredSlice` 60 s, `claim.neighbourRefresh` 10 s; the same values in
  `DEFAULT_UNIVERSE_RULES`; the three durations in `UNIVERSE_RULE_TIMERS` on the base `'ticks'` (the contract
  has three bases; the island's own ticks and the ticks of its clock are both `'ticks'`, and each field says
  which). The rules codec names every field of the document, so a field added to `UniverseRules` does not
  compile until `src/net/codec/common.ts` carries it: such a field is a request against this package.
- **On the wire:** five more float64 in the `rules` message, at the end of its `time` and `claim` blocks.
  INSIDE PROTOCOL 4, with the two limits of point 9 as ONE step of that message's layout: a version is one
  delivered round, and the round of 2026-12-01 is delivered as one. Nothing recorded holds a `rules` message;
  its layout is held by the round trip of 1,000 random documents (Node and Chrome).
- **The rules files** need nothing: they are overrides of the default document (`default.json` states
  nothing; staging shortens the wall-clock timers only). `npx tsx tools/sim/writeRules.ts --check`: "as
  derived" for all three.
- **Not done here, and whose it is:** `SchedulerRules` / `DEFAULT_SCHEDULER_RULES` of
  `src/core/contracts/universe.ts` and their readers in `src/universe` (universe-directory's next builder).
  Until then the five numbers are stated twice, equal.
- **`CENSUS_FOR_EVER_TICKS`** (2^52 - 1, exported from the wire-message section of `net.ts`): the largest
  distance from its `headTick` a tick of a census entry travels (`chainEndTick`, `horizonTick`, `limitTick` go
  as their distance from the head in the signed varint; a patch that ends at `chainEndTick` says so with a
  flag). A sender whose "for ever" is later states `headTick + CENSUS_FOR_EVER_TICKS`; a receiver shows a
  `chainEndTick` at exactly that distance as "for ever". It equals the codec's `MAX_VARINT_SIGNED` (asserted).
  Shared case (Node and Chrome): 200 entries whose chain and last patch end there come back to the same
  values in `relevantFull` and `relevantDelta`; one tick further the encoder refuses.

### 0.10 Protocol version 5 (2026-12-01, late): request universe-directory-7 in ONE layout change

Granted by the lead "as written, with these words"; the request file states the resolution. Commit 8cfc33db.

**Why 5 and not a step inside 4.** A version is one delivered round. The round of protocol 4 was delivered
(703f509c) before this request came, and four messages change their layout: `rules` (seven more float64),
`spawnQueued` and `welcome` (through `ResumedSeat.queued`: one optional member), `ships` (one optional
list). WHAT A CLIENT OF PROTOCOL 4 IS TOLD: `refused { reason: 'protocol', text: 'A new version is ready.' }`,
before any challenge, in the layout that never changes; the socket closes and the client does not reconnect
(`session.test.ts`). No file outside this package states the protocol number.

**1. Seven rule fields** (the lead's section of `net.ts`, by grant; name, unit, default and clock as the
request states them):

| Field | Default | `UNIVERSE_RULE_TIMERS` | On the wire |
|---|---|---|---|
| `expiry.pressureNotice` | 3,600 s | 'wall' | float64 at the end of `expiry` |
| `time.limitNoticeLead` | 60 s | 'ticks' (the clock's) | float64, the end of `time`, in this order |
| `time.screenWindowMin` | 86,400 s | 'ticks' (the clock's) | |
| `time.screenWindowPerRate` | 20 s of clock per unit of rate | none (a factor) | |
| `time.linkRetryInterval` | 300 s | 'upTime' | |
| `time.censusRefreshInterval` | 1 s | 'upTime' | |
| `limits.replanCpuBudget` | 100 ms of CPU in every `limits.timeMessageWindow` | none (CPU time) | float64 after `accountsPerAddressPerHour`, before the wire limits |

The rules files, through `tools/sim/writeRules.ts`: `staging.json` gains `expiry.pressureNotice: 2.5` (the
tool scales every wall-clock timer: a day in a minute, as it scales the pressure floors to 60 s and 180 s);
`default.json` states nothing and `local.json` is unchanged (`time.linkRetryInterval` is up-time and, like
`advanceRetryInterval`, is not scaled). `--check`: "as derived" for the three. The default document equals
`DEFAULT_UNIVERSE_RULES` (the contract test).

**2. `SpawnQueuedMessage.reason?: LaunchDelay | null`: a kind and the seconds it adds, never a sentence.**
The request asked for a text; the lead's words are "a short machine-readable kind plus the seconds it adds
... the menu words it; no free text from the server".
- `LaunchDelay = { kind: 'padOccupied' | 'stayExtended' | 'padWithdrawn'; seconds: number }` (net.ts, with
  what each kind means; `seconds` finite and not negative, refused otherwise by the encoder and the decoder).
  'padOccupied' is finding 12's case (the craft on the pad is past its planned cycle: the estimate runs to
  the end of its booked stay). The two others are this package's reading of what else makes a pad late under
  the pad rules (`pads.stayExtension`; a pad withdrawn): nothing in `src/universe` produces a reason yet. A
  further kind is a layout change (a request against the wire).
- On the wire: one presence byte leads the record (the member is optional), then a null marker or one byte of
  kind and a float64: 1 byte without, 2 with a stated null, 11 with a reason.
- `ResumedSeat.queued` has the member with the message. `LaunchQueueEntry.reason?: LaunchDelay | null` is in
  the session contract (`src/core/contracts/session.ts`: it was not there; added on the lead's grant of that
  one member, with its comment). `ClientSession` copies the reason into its launch-queue entry, and there it
  is always stated: null while the estimate is the planned one.
- Test (`session.test.ts`): absent, a reason and a stated null arrive as stated through the real gateway
  session; a negative `seconds` and an unknown kind are refused; the client's entry goes null, reason, null.

**3. `ShipsMessage.removed?: RemovedShip[]`: what was removed while the owner was away.**
- `RemovedShip = { craftId, vesselId, name, vehicleId, reason, removedWallMs }`: as the request shapes it
  WITHOUT its `text` (the same words of the lead: the menu words the line from the reason and the date). The
  reason is one of 'expired', 'limit', 'pressure', 'rolledBack', 'recovered', 'lost' and, as the request asks,
  'destroyed' (a craft that flew its fate unattended; it is `RemovalReason` of the universe's contract. The
  lead's words name the first six: if 'destroyed' is not wanted, it is one entry of an enum). `name` is the
  owner's name of the craft: at most `WIRE_RANGES.maxNameBytes` (64), no control characters.
- **BOUNDED, and by what.** The COUNT cap is a constant of the wire: `WIRE_CONSTANTS.removedShipsMax` = 64, the
  codec's bound of the list (the encoder and the decoder refuse a longer one), as the 1,024 of `ships` is. The
  AGE cap is a RULE that exists: `expiry.accountRetention` (90 days): an account away longer is itself
  removed, so nothing a returning owner is owed is older. No new number. BOTH ARE ENFORCED BY THE GATEWAY
  SESSION, whatever the universe hands it (`ServerSession`, before the encoder): entries older than the
  retention on the wall clock its welcome stated are left out, and of the rest the newest 64 travel, oldest
  first. The largest list there can be (ids and names at their caps) is under 30 kB; measured, an entry is 37
  bytes with short ids and 105 with ids of 36 characters (64 of those: 6.8 kB); no list is 1 byte more than
  protocol 4's `ships`, an empty one 2.
- Test (`session.test.ts`): 70 young and 5 old entries handed: the 64 newest of the young arrive, oldest
  first; a list within both bounds, an empty one and none arrive as stated; 65 entries and a name of 65 bytes
  are refused by the encoder; the largest list is under 30,000 bytes.

**4. Both members are OPTIONAL in the types** (`reason?`, `removed?`: absent means null / empty; a decoded
message states what its sender stated). A required member would have stopped `src/universe/messages.ts` (690,
862), the fake session and the menu's tests from compiling until each owner had stated it; the whole tree
stays green this way, as with the wire limits before the tighten step. Once every producer states them the
lead may make them required (a type change, no layout change).

**5. Not built here, and whose it is.** `HostMessages` stating `reason` and `removed`, and the removal of
`PendingRules` (universe-directory); the words of a reason and of a removed craft, and where My Ships shows
them (shell-menu; a store member such as `ClientStores.removedShips` is the lead's to add: the session
contract was changed by the one granted member only); `NetSession` copying `ships.removed` to that store
(netcode-client).

**6. Recorded.** The nine transcripts were recorded again (they carry the protocol number). No fixture holds
one of the four messages: the four `.fspw` files are unchanged.

## 1. Acceptance, as the reviewer laid it out: proven / claimed / not done

Proven = a test or a measurement in this repository shows it now; claimed = measured once (machine-dependent or
run by hand), not a standing test; not done = stated.

| Brief line | Status | Evidence |
|---|---|---|
| Round trip of every message type on 1,000 seeded random instances | PROVEN | all message types incl. `rateLimited`, equal values and bytes (`shared.test.ts` via `cases/codecCases.ts`) |
| ... and on fixtures from FakeSession scenes | NOT DONE (substituted) | fixtures recorded from the real session (3 scenes, 917 frames) and, since 0.8, from an authoritative island (`entry-breakup`, 188 frames: the first recorded `islandOp` stream); re-recorded at protocol 4; FakeSession scenes listed in section 6 |
| Keys bit-exact; delta quantisation within 16 um, 1 um/s, 5e-10 rad | PROVEN | `shared.test.ts` cases (7.81 um, 0.500 um/s, 1.60e-10 rad worst) |
| Key at most 110 B per vessel; delta at most 130 B for two, 300 B for ten | PROVEN | key 80-91 B per vessel coasting, +12 B under thrust (the acceleration term); two docking vessels 55-62 B; ten docking vessels with two steering 230.6 B mean, 264 B worst, with ALL ten steering 262.6 B mean, 296 B worst; ten at 3 g all steering 329.6 B mean with the term (383.0 without), not a line of the brief (0.6) |
| Staging op under 100 B; census entry at most 90 B | PROVEN | 74 B with the vessel id of protocol 4 (61 B before); census entry 81 B in steady state (the relevant set, strings as handles), 123-146 B on first sight with its new strings; the 10,000-object census document 809 kB, within the 840 kB of ARCHITECTURE 14 since names left the documents (0.6) |
| Encode and decode at most 5 us per vessel | CLAIMED | `bench.ts` through the gate, 0.11-0.20 us per vessel, first delivery; not re-run since (the hot paths gained range checks and the packed control state: a few branches per vessel) |
| Zero allocation per message in steady state | PROVEN | `alloc.test.ts` (warm-up raised to 100,000 so the optimising compiler's own allocations finish first; growth now 5.7-19.5 kB over 100,000 messages, below one object per 5 messages, for delta, contact delta, key, inputAck, input, near) |
| Fuzz: 1,000,000 inputs never throw / out of bounds / above 1 MB | PROVEN | `fuzz.test.ts`: 0 throws, largest sampled allocation 27.8 kB; plus the driver fuzz (finding 11) |
| Same test file in Node and Chrome | PROVEN | section 7 |
| Transcripts over loopback and injector to the same final states | PROVEN | 9 transcripts re-recorded at protocol 4 (resume now challenged, real signatures, 3 clients in `version-mismatch`), loopback byte for byte, injector at 300 ms with stalls, 3 seeds |
| Resume mid-handshake, mid-subscription, inputs in flight; takenOver stops sending; malformed / out of order refused | PROVEN | transcripts |
| Injector within 5 ms of a scripted profile | CLAIMED | real timers, precise scheduler: 0.2 ms, first delivery (`transport.test.ts` runs it each time, but the numbers depend on the machine) |
| Real `ws` server tests | PROVEN | `ws.test.ts` against `ws` 8.23 (finding 14). `fflate` is not used by `src/net` and was dropped |

## 2. Public API (exact signatures; all exported from `src/net/index.ts`)

### Contract: the wire-message section of `src/core/contracts/net.ts` (owned by this package from now on)
`WIRE_PROTOCOL_VERSION = 5`; `CENSUS_FOR_EVER_TICKS = 2^52 - 1` ("for ever" in a census entry: 0.9, point 10);
`LaunchDelay` (the `reason` of `spawnQueued`), `RemovedShip` (`ships.removed`), `WIRE_CONSTANTS.removedShipsMax` 64 (0.10);
`WIRE_CONSTANTS` (protocol constants that are not universe rules: `inputRepeatMs`
250, `inputBufferMs` 5000, `reconnectBackoffMs` [500, 1000, 2000, 4000, 8000], `reconnectSteadyMs` 15000,
`reconnectJitter` 0.25, `downstreamBytesPerSecond` 6000, `maxPredictionMs` 500, `handshakeTimeoutMs` 10000,
`requestMemory` 256, `maxClientFrameBytes` 64 KiB, `maxFrameBytes` 8 MiB). Every universe timer and limit is
read from `UniverseRules` (ping interval, loss timeout, reconnect grace, round-trip allowance, inputs /
commands / time messages / subscriptions per second).
Messages (the `type` tag is the name): client to server `hello`, `auth`, `spawn`, `attach`, `detach`,
`spawnCancel`, `input`, `command` (`WireCommand`), `time` (`TimeRequest`), `target`, `subscribe`, `plan`,
`quick`, `timeSync`; either side `ping`, `pong`, `bye`; server to client `challenge`, `welcome` (with
`ResumedSeat`), `refused` (`SessionRefusal`), `takenOver`, `seatResult`, `spawnQueued` (THE VISIBLE LAUNCH
QUEUE: `reqId`, `position`, `etaSeconds`, `padClass`; user decision of 2026-11-13), `handles`, `clock`,
`islandEnter`, `islandOp` (`IslandOpBody`, `IslandOpChecksum`), `islandKey` (`KeyVessel`), `islandDelta`
(`DeltaVessel`: `DeltaPose`, `WireControlState`, `PartFastEntry[]`, `ContactState`), `inputAck`, `islandSlow`,
`event`, `commandResult`, `nearOrigin`, `near` (`NearVessel`), `relevantFull`, `relevantDelta`
(`OsculatingElements`), `worldline` (`WorldlineSegment`), `conjunctions`, `durable`, `pads`, `ships`,
`assembly`, `roster`, `prompts`, `feed`, `rules`, `notice`, `timeSyncReply`; role to role `route`; HTTP
documents `censusSnapshot`, `censusDelta`. Unions `ClientMessage`, `ServerMessage`, `WireMessage`,
`CensusDocument`. Grids, units and frames are documented on each field.

### Codec and framing
- `encodeMessage(m: WireMessage, table?: StringTableOut | null): Uint8Array` (one record: code, length, payload)
- `encodeFrame(messages: readonly WireMessage[], table?): Uint8Array`; `assembleFrame(records: readonly Uint8Array[]): Uint8Array`
- `decodeFrame(bytes: Uint8Array, opts: { source: 'client' | 'server' | 'role' | 'document'; handles?: HandleTableIn | null; maxBytes?: number }): { ok: true; messages } | { ok: false; error: DecodeError & { index }; messages }` (never throws; checks direction, size, at most 256 messages in a client frame)
- `class FrameWriter { w; begin(); add(m); addEncoded(record); finish(): Uint8Array; size; bytesSoFar }`
- `class FrameReader { constructor(source, handles?, maxBytes?); read(bytes, visit: (m) => void): DecodeError | null }` (high-rate types into reused frames: valid only inside `visit`)
- `encodeDocument(doc)`, `decodeDocument(bytes)` (census documents as HTTP bodies, own string table)
- `HandleTableOut { handleOf(s); takePending(): HandlesMessage | null }`, `HandleTableIn { lookup(h); apply(msg) }`, `DocumentStrings`
- `MESSAGE_SPECS`, `specOf(type)`, `specByCode(code)`, `randomMessage(type, gen)`, `class Gen(seed)`
- `supersedeKey(m: WireMessage): string | null` (the key of a 'latest' message; null for everything else, every island operation included), `farDeltaKey(island: number): string` (the key of the far part of an island's deltas), `operationRole(m: WireMessage): OperationRole | null` (`{ outcomeOf: string | null; names: string[] }`: what a queue must know of an island operation, 0.9), `obsoletedKeys(m: WireMessage): string[]` (the near and the far delta key of a key's island), `deltaMatchesKey(delta, heldIsland, heldKeyTick)`
- `canonicalPoseOp(op: Extract<IslandOpBody, { op: 'pose' }>): Extract<IslandOpBody, { op: 'pose' }>` (THE form of a pose correction: the only one the encoder takes; throws `WireEncodeError` for an attitude that is not unit within 1e-6, a rate beyond 2^40 urad/s or a value that is not finite), `isCanonicalPoseOp(op): boolean` (0.8, point 2)
- `quantizePose(key: KeyVessel | IslandPose, dtTicks, cur: IslandPose, out: DeltaPose)`, `dequantizePose(key, dtTicks, d, out): boolean`, `nearAttitude(q)`, `nearQuat(L, a, b, c, out)`, `quatAngle(p, q)`, scales `POS_FINE` .. `NEAR_ATT_SCALE`
- `canonicalConic(c)`, `expandConic(...)`, `canonicalRadius(r)`
- `DecodeErrorCode`: 'truncated' | 'badVarint' | 'badLength' | 'badCount' | 'badUtf8' | 'badEnum' | 'nonFinite' | 'badTick' | 'badValue' | 'badType' | 'wrongDirection' | 'trailing' | 'tooLarge' | 'unknownHandle'; encoders throw `WireEncodeError` on invalid input (a producer bug)

### Transports
- `interface Transport { kind; state; bufferedAmount; setHandler({ open?, frame, close }); send(frame); close(code?, reason?) }`, `CLOSE` codes (4000 refused, 4001 lost, 4002 takenOver)
- `createLoopbackPair(scheduler): [LoopbackTransport, LoopbackTransport]` (`.fail()` drops like a network)
- `webSocketTransport(ws: WebSocketLike)`, `connectWebSocket(url)` (browser, worker, Node 22+ global WebSocket)
- `nodeWsTransport(ws: WsSocketLike)` (a `ws` package socket, structurally typed)
- `streamTransport(stream: ByteStreamLike, maxFrameBytes?)` (u32 LE length prefix; a Node `net.Socket` fits), `FrameAssembler`, `lengthPrefixed`
- `class Sender { constructor(transport, { highWaterBytes?, maxFrameBytes?, maxQueuedBytes?, maxQueueAgeMs? }); push(m, table?, nowMs?); pushRecord(record, key, nowMs?); flush(force?): number; overflowed(nowMs): boolean; clear(); stats }` (holds back above the high-water mark, supersedes 'latest' records in place, never drops reliable ones; `WS_SERVER_OPTIONS` for a `ws` server)

### Time
- `interface Scheduler { now(); setTimer(ms, fn); clearTimer(h) }`, `ManualScheduler` (virtual time, livelock guard), `RealScheduler({ precise? })`
- `rttOf`, `offsetOf`, `estimateClock(samples)` (minimum-round-trip filter), `addSample`; `leadParams(rules)` (with `maxDecreaseMs`), `initialLead(rtt, p)`, `nextLead(lead, marginMs, p)` (once per report), `stampTick`, `clockTickAt(clock, upMs)`

### Session layer (pure machines + drivers)
- `class ClientSession(cfg: { build; defsHash; cpuScore; accountId; rules?; random; protocol? })`: `connect()`, `leave()`, `spawn(req): reqId`, `attach(vesselId, clockId?)`, `detach()`, `cancelSpawn(reqId)`, `command(tick, cmd)`, `time(tick, req)`, `target(ref)`, `plan(craftId, data)`, `quick(phrase, to)`, `subscribe(change)`, `input(controls, applyTick, sasHold?)`; events `tick(now)`, `transportOpen()`, `transportClosed(info)`, `messages(list)`, `malformed(error)`, `signed(signature)`; `drain(): ClientAction[]`, `nextDeadline()`, `linkState(): LinkState`; state `phase`, `session`, `vesselId`, `clock` (sync estimate), `inputMarginMs`, `inputs`, `pendingRequests`, `currentSubscriptions`
- `class ServerSession(cfg: ServerConfig, nowMs, upMs)`: client events `messages`, `malformed`, `transportClosed`; host `authResult(AuthResult)`, `resumeResult(ResumeResult)`, `seatResult`, `spawnQueued`, `commandResult`, `setClock`, `setOwnSlot(slot: number | null)` (the slot of the pilot's own vessel in its island's keys: 0.9, point 2), `inputApplied(seq, tick)`, `push(m)`, `takeOver()`, `end(reason, text)`, `abort(code, reason)`, `retainedInputs()`; `AuthResult` / `ResumeResult` carry an optional `limits: AccountLimits`; `tick(now, up)`, `drain(): ServerAction[]`, `nextDeadline()`
- `class ClientDriver({ session, scheduler, connect(attempt, nextCandidate), sign(nonce, serverId, build), onMessage?, onLink?, onFrameOut?, sender? })`: `start()`, `enter(fn)`, `stop()`
- `class ServerDriver({ transport, scheduler, config, upMs(), wallMs?(), host: ServerHost, onFrameIn?, sender? })`: `enter(fn)`, `push(m)`, `authResult(r)`, `resumeResult(r)`; `interface ServerHost { verifyAuth(req: IdentityProof, driver); resume(req: IdentityProof & { session, relevantSeq }, driver); forward(message, driver); lost?(info, driver); phase?(phase, driver); error?(e, driver) }`; `IdentityProof { accountId, signature, nonce, serverId, build (the client's), cpuScore }` (the host answers the two checks by calling the driver)
- `DownstreamBudget` methods a driver uses: `offer(record, cls, key, nowMs, info?: OfferInfo)` (`OfferInfo { obsoletes?: readonly string[] | null; islandEnter?: boolean; contact?: boolean; op?: OperationRole | null }`), `take(nowMs): Released[]` and `takeAll(): Released[]` (`Released { record; key }`: an outcome leaves without a key), `waitingBytes(cls?)`, `waitingCount`, `oldestWaitMs(nowMs)` (the oldest record that nothing replaces: what the age cap is held against), `oldestLatestWaitMs(nowMs)` (how stale the latest-wins streams are), `burstLeft(nowMs)`, `deltaRate(nowMs)` (near deltas released in the last second), `structureLeft(nowMs)` (bytes of the structure reserve left in the window), `stats` (`sentBytes`, `superseded`, `maxReliableWaitMs`, `deltas`, `deltaRateHz`, `farDeltas`, `outcomes`, `pinned`, `pinnedBytes`, `structureReserveBytes`, `burstSeconds`)
- `InputWindow`, `InputBuffer`, `DownstreamBudget({ bytesPerSecond?, burstBytesPerSecond?, burstSeconds?, burstWindowSeconds?, islandEnterFreeBytes?, relevantFloorShare?, deltaRateTarget?, deltaRateFloor?, deltaFarRateFloor?, outcomeFloorShare?, burstStructureShare? })` (`budgetOptionsOf(wireLimits(rules))`) with `budgetClassOf(m)`, `AccountLimits`, `RateWindow`, `backoffMs(attempt, random)`
- Transcripts (`src/net/testing/transcripts.ts`, a testing module): `runTranscript(t, { link, rules?, client?, server? }): { outcome, recorded }`, `parseTranscript(json)`, `recordedFrames(entries)`; the pluggable halves `TranscriptClientHalf`, `TranscriptServerSide`

### Injector and recorder
- `DelayLine`, `roundTripProfile(rtt, opts)`, `InjectorProfile`, `DirectionProfile` (delay, jitter, stall chance and length, bandwidth cap)
- `injectTransport(inner, profile, scheduler, script?: InjectorStep[], { logUnits? }): InjectedTransport` (`setProfile`, `stall`, `disconnect`, `log`)
- `pipeWithInjection(client: ByteStreamLike, upstream: ByteStreamLike, profile, scheduler): InjectedPipe`, `parseProfile(spec)`; the process: `npx tsx tests/unit/net/proxy/latencyProxy.ts --listen 0 --target host:port --profile "rtt=150,jitter=20,stall=0.05,stallMs=200,seed=1" [--precise]` (prints `listening <port>`)
- `recordingTransport(inner, log)`, `StreamRecorder(scheduler, side).wrap(t)`, `encodeRecording`, `decodeRecording`, `replayFrames(frames, scheduler, deliver, speed?)`, `toHex`, `fromHex` (`.fspw` files)

## 3. How to run and verify

```
npm run typecheck:paths -- src/net src/core/contracts tests/unit/net tests/browser/net
node tools/dev/heavy.mjs --class=cpu -- npx vitest run src/net tests/unit/net tools/dev/boundaries.test.ts src/core/contracts/net.test.ts   # 222 tests, 15 files
node tools/dev/heavy.mjs --class=cpu -- npx tsx src/net/bench.ts
node tools/dev/heavy.mjs --class=gpu -- npx playwright test tests/browser/net --project=functional
node tools/dev/check-stubs.mjs
```
Tools: `npx tsx tests/unit/net/transcripts/record.ts` (re-records the transcripts' frames after a deliberate
protocol change; never writes the expected outcomes, which are written by hand), `npx tsx
tests/unit/net/fixtures/record.ts` (re-records the fixtures: three scenes from the real session, `entry-breakup`
from an authoritative island). After a protocol change: both tools, then the suite, then the Chrome run from a
committed state. Both tools are deterministic: run again on the same tree they write the same bytes.

## 4. Design notes the next packages build on

- **Island frames (keys, deltas) name vessels by slot** (index in `islandEnter.members`, changed by `islandOp`);
  **an OPERATION names its vessel by id** (`IslandOpMessage.vesselId`: the slots of its body are the sender's
  and informational, 0.8). A shard's key, delta and operation bytes are the same for every subscriber; the gateway sends the per-client `inputAck` before them
  (ARCHITECTURE 13.4). Strings of the relevant set and the near tier are session-local handles (`handles`
  message, reliable, before first use); census documents carry their own table.
- **Deltas are against the last key, in residual units** (`DeltaPose`): the decoded message holds integers;
  `dequantizePose(key, dt, pose, out)` rebuilds float64 poses bit-identically in every runtime (only IEEE-exact
  operations). The key's attitude and rate are float32 as the brief says.
- **Conics travel in a canonical form** (p, e, inc, lan, argPe as 48-bit floats, tPeriapsis float64, `a` when not
  derivable, a closed flag; P, Q, W and the period recomputed): the receiver holds exactly `canonicalConic(sent)`,
  within 2^-37 of the sender's elements (0.5); a decoded conic re-encodes to the same bytes. Node and Chrome may differ by an ulp in sin/cos, so a census decoded in the two may differ
  in the last bit of P, Q, W (ARCHITECTURE 3: clients compare with tolerance).
- **Delivery**: 'latest' = `islandKey`, `islandDelta` (per island), `near` (per band), `durable`, and the
  list-like view models `pads`, `ships`, `assembly`, `roster`, `prompts`, `conjunctions` (per type); a newer one
  replaces the waiting one in place, and a key removes the waiting deltas of its island. In the downstream budget an
  `outcome` operation takes the place of a waiting `outcome` of the same member, unless an operation that names
  the member was offered since (0.9, point 1). A delta of an island with far members travels as its near part
  and its far part (0.9, point 2). Everything else,
  `islandSlow` and every other operation included, is reliable. Inputs are reliable messages (a resume sends its catch-up in several).
- **Session rules a gateway and a client get for free**: version/build/defsHash refusal before the challenge;
  resume by token AND a signature over a fresh nonce, with `ResumedSeat.lastInputSeq` so the client retires
  applied inputs (and `ResumedSeat.queued` for a player still in the launch queue); a resumed gateway admits the
  catch-up once per input-buffer span per account beyond the input rate; requests sent again after a resume are
  answered once (per socket by the gateway, and by the universe across sockets: the transcripts' host does it,
  server-persistence's must too); a request made while connecting waits for the welcome; after the grace a
  refused resume starts a new session and the requests of the old one are answered as refused ("the session
  ended; what it was waiting for is not known"); acknowledgements ride with keys and deltas or go alone after
  one control tick; declared loss after `lossTimeout` without a frame, pings every `pingInterval` when idle;
  standby: the next candidate at once, then the backoff.

## 5. Known limits (stated, not hidden)

- **`ws`** is tested for real (`ws.test.ts`); `src/net` itself still imports no package (the gateway hands its
  `ws` sockets to `nodeWsTransport`). The brief's "PROVIDED BY THE LEAD: ... fflate" is the lead's line to edit:
  nothing here needs it (the island blob is carried opaque).
- **Rate windows are per account within one gateway process** (`AccountLimits`, handed out by the host); an
  account spread over gateways would need the windows in the universe.
- **The server driver decodes with `decodeFrame`** (allocating, bounded by the frame and sample caps as
  measured), not a `FrameReader` (finding 11 says what it would take); the margin loop's functions (`nextLead`, `stampTick`) are the app's to call
  (netcode-client), the session does not run the lead itself.
- **Timer precision on Windows**: plain `setTimeout` lands on a 15.6 ms grid here; `RealScheduler({ precise:
  true })` reaches 0.2 ms by busy-waiting the last 17 ms before each deadline, so it is for measurements (tests,
  the proxy process), not for games, bots or gateways.
- **Island operations and the island blob** are carried as data whose meaning is island-core's: `split.cutJoints`
  are the child part indices of the cut joints, `capture.state` is opaque bytes, `rebase` carries the anchor slot,
  the new reference state and its epoch tick; the member of an `outcome` and the vessel of an `add` or a
  `replace` are opaque (the wire cannot check the id inside a blob against `vesselId`: the island does).
  `merge`, `capture` and `release` name TWO vessels by slot and one by `vesselId`: contact-docking decides
  which one that is (the base, or `a`) and whether the other needs an id of its own, by request.
- **The admission queue's estimated wait** has no `LinkState` field yet (request wire-protocol-3); the launch queue
  reaches the app as `ClientSession.launchQueue` (`LaunchQueueEntry` plus `reqId` and `serverMs`) for netcode-client
  to put in `ClientStores.launchQueue`.
- **The stand-alone proxy's entry lives in `tests/unit/net/proxy/`** (src/net may not import Node networking;
  `tools/net` belongs to net-joint-gate and acceptance-multiclient). It is a copy away from `tools/net`.
- **Fixtures**: the ascent scene's 40 s reach lift-off and ignitions but no decoupling, and the entry scene no
  chute event, so no `islandOp` and no chute PART-FAST from the real SESSION (the random-instance cases cover
  both). The recorded operations are those of `entry-breakup` (splits, destroys, outcomes); no `add`, `remove`,
  `rebase`, `replace` or `pose` is recorded: the random instances and `review.test.ts` exercise those.
- **The whole tree's typecheck** is green in the last run (2026-12-01, HEAD 3b30c55a, both projects through the
  gate, the other packages' uncommitted work in the tree: 0 errors; the five new rules fields and the two
  limits broke no file outside this package's paths). Earlier runs of the day had errors
  outside this package's paths only: `src/sim/island/ops.ts(97,30)` from this round's contract change until
  island-core's commit efd300b (0.8, point 1), and three of other packages' work in progress.
- **The slow-consumer age cap** counts only records that nothing replaces (confirmed by the lead: 0.9, point 1).
- **THE CAPACITY LIMIT at 6 kB/s** (0.9, point 4): an island of 16 docking vessels within a kilometre of the
  pilot's own, or 11 thrusting at 3 g and all steering, with every floor held. `docking.islandVesselBudget` (64)
  is far beyond it.
- **No measured row is under the near floor** since the structure reserve (0.9, point 9). A client that has
  used up the reserve of a window (54 kB of operations and pinned outcomes) is where the stack's break-up was
  before it: 6 near deltas and 2 keys in its worst second.
- **`reason` and `removed` are optional members** (0.10, point 4): a consumer reads an absent one as null or
  empty. Nothing in the tree produces either yet.
- **The injector's real-timer line** (`transport.test.ts`, 5 ms) failed once more in the full run of protocol 5
  (17 ms) and passed alone; before that it failed twice in this round while other packages'
  suites loaded the machine (15 to 23 ms) and passed in the runs between; nothing of it was touched.
- **Who is near** is decided from the positions of the last key, once a second: a member that crosses the
  kilometre changes class at the next key.
- **`IslandOpMessage.seq`** increases by one per operation at the SENDER. On arrival it is not contiguous and,
  for outcomes, not in order: the contract's comment says what holds (0.9, point 1; accepted by the lead).

## 6. Fixtures to re-record from FakeSession scenes (once presentation-sweep has built it)

What the fixtures ARE: three `.fspw` recordings (`leo-coast-rcs`, `ascent-staging`, `entry-chutes`) of the
real session's server messages (clock, keys, deltas, relevant deltas, durable, events) for one pilot alone, 917
frames, and since protocol 4 `entry-breakup` (188 frames, 92 kB): an authoritative island's `islandEnter`, its
45 operations by vessel id at their stamps, 35 keys and 141 deltas while the stack of 42 parts breaks into up
to 12 members. They test that recorded bytes still decode and re-encode identically. They contain no near
tier, no launch queue and no contact. Re-recorded at protocol 4 (`npx tsx tests/unit/net/fixtures/record.ts`):
`leo-coast-rcs` and `ascent-staging` to the same bytes as at protocol 3 (they hold no operation),
`entry-chutes` 3 B longer (the simulation it comes from moved).

With `tests/unit/net/fixtures/record.ts` extended by a FakeSession source: rendezvous (two vessels closing from
2 km: near tier, then an island with both, shared deltas at 30 Hz), docking approach (soft capture and hard dock:
the contact form, `islandOp capture` and `merge`, `docked` events), an assembly (two craft, helm hand-over,
`assembly` view, lend policies), echoes (recorded and projected echoes in the relevant set: `relevantFull` /
`relevantDelta` with forecast chains, reservations, `limitTick`), the time strip (`clock` with members,
proposals and offers; `prompts`; `conjunctions`; refused time requests with alternatives), and from the fix
round: the near tier in both bands, a landed pair with probes (contact form at 60 Hz), the launch queue
(`spawnQueued` with `serverMs`, a resume with `ResumedSeat.queued`, a cancel made while reconnecting), and
`rateLimited`. Each becomes a `.fspw` file in `FIXTURE_FILES` (`tests/unit/net/cases/fixtureCases.ts`).

## 7. Chrome run

**Last run, PROTOCOL 5 (0.10), this package's paths as committed at 8cfc33db (HEAD 818fb9c at the start of the
run): HeadlessChrome 157, 33 cases, 0 failed, 1,334 ms (1 Playwright test passed in 1.5 s; the harness reports
that the working tree did not change during the run, and that the pages were served with 5 uncommitted files
of other packages, `src/session/local.ts` and four of `src/universe`, none of this package).** The 33 as
before: the 28 shared Node cases (the random round trip of every message type among them: `rules`,
`spawnQueued`, `welcome` and `ships` in their new layouts), the four fixtures and the WebSocket transport. The
run waited 35 minutes in the GPU gate's queue, behind the lead's reference-image record. The command:
`node tools/dev/heavy.mjs --class=gpu -- npx playwright test tests/browser/net --project=functional`.

Before it, protocol 4 at its end:

**Protocol 4 as of 0.9, points 9 and 10 (the `rules` message with two more limits and the
scheduler's five numbers; the new shared case of the "for ever" tick), this package's paths as committed at
3b30c55a (HEAD e76b37a at the start of the run): HeadlessChrome 157, 33 cases, 0 failed, 1,388 ms (1 Playwright
test passed in 1.6 s; the harness reports that the working tree did not change during the run, and that the
pages were served with 11 uncommitted files of other packages, `src/universe` and `src/core/contracts/universe.ts`,
none of this package).** The 33: the 28 shared Node cases, the four fixtures and the WebSocket transport. The
run waited 36 minutes for the one GPU slot.

Before it, protocol 4 with the lead's first decisions of 2026-12-01 (0.9, points 1 to 8), this package's paths as committed at
328b07b (HEAD ed8a0f0 at the start of the run): HeadlessChrome 157, 32 cases, 0 failed, 1,447 ms (1 Playwright
test passed in 1.7 s; the harness reports that the working tree did not change during the run). The same 32
cases as before it: the session cases run the real gateway session with the budget of 0.9 to the recorded frames, byte for
byte; the fixtures include the re-recorded `entry-breakup`. The run waited 52 minutes for the one GPU slot.

Before it, protocol 4 as of 0.8, 2026-12-01, tree at 2ddec8d: **HeadlessChrome 157, 32 cases, 0 failed, 1,240 ms (1
Playwright test passed in 1.4 s; the harness reports that the working tree did not change during the run).**
The 32: the 27 shared Node cases (the new pose case among them: 20,000 poses in 488 ms, to the same bytes and
bits as in Node), the four fixtures (`entry-breakup` among them) and the WebSocket transport. One GPU-class run
through the gate: `node tools/dev/heavy.mjs --class=gpu -- npx playwright test tests/browser/net --project=functional`.

Before it, protocol 3 (0.7), 2026-11-24: HeadlessChrome 157, 30 cases, 0 failed, 723 ms (1 Playwright test passed in 3.0 s). Before it, protocol 2 (0.6): `node tools/dev/heavy.mjs --class=gpu -- npx playwright test tests/browser/net
--project=functional`, 2026-11-17: HeadlessChrome 157, 30 cases, 0 failed, 706 ms (1 Playwright test passed in
2.1 s), with the re-recorded transcripts and fixtures. After the size changes of 0.5: 30 of 30, 694 ms. After the fix round: 30 of 30, 687 ms. First delivery: 30 cases, 0 failed, 803 ms. Every Node case (26), the three fixtures fetched from the
dev server, and the WHATWG WebSocket transport against the RFC 6455 test server the spec starts. The page uses no
WebGPU, so no adapter is asserted. No resource failed to load, no console error or warning. Two earlier runs
failed for reasons now fixed: Node's loader in the spec needs the JSON import attribute (`with { type: 'json' }`),
and the page's favicon request returned 404 (the page now has an icon of its own).

## 8. Requests

- `docs/requests/wire-protocol-1.md` (lead, root configuration): `ws`, `@types/ws`. CLOSED (installed; `fflate` dropped).
- `docs/requests/wire-protocol-2.md` (lead, `session.ts`): answered by the records agent (`LaunchQueueEntry`, `ClientStores.launchQueue`, `UniverseCommands.cancelSpawn`); the client follows it.
- `docs/requests/wire-protocol-3.md` (lead, `LinkState`): restated as ONE member, `queueEtaSeconds`, for the admission queue (the launch queue lives in `ClientStores.launchQueue`). Open.
- `docs/requests/island-core-7.md` (island-core, against the contract and this package's `islandOp` encoder):
  RESOLVED in the round of 2026-12-01 as written (0.8, point 1); its resolution names the lines of island-core's
  adapters that follow.
- `docs/requests/lead-10.md` (the lead, the velocity reference): made at protocol 3 (0.7) and left with an open
  status line then; marked resolved on 2026-12-01 with what was done.
- `docs/requests/universe-directory-7.md` (universe-directory; it replaces its request -5): RESOLVED on
  2026-12-01 as protocol 5 on the lead's grant (0.10; the file states the resolution, and where two members
  differ from the shapes asked for).
- `docs/requests/universe-directory-4.md` (universe-directory, against `net.ts`, the rules codec and the rules
  files): sections 1 (items 1 to 3) and 3 RESOLVED on 2026-12-01 on the lead's grant (0.9, point 10; the file
  states the resolution). Its item 4 of section 1 is universe-directory's own; its section 2 is the lead's.
- No other request against this package's paths was open when this note was written (2026-12-01):
  `capability-settings-3` names `net.ts` for the lead's part of it.
- Contract changes: the wire-message section of `net.ts` (this package's own), and, under the fix round's
  authorisation, the optional limits fields of `UniverseRules.limits` with `WIRE_LIMIT_DEFAULTS`, `wireLimits()`
  and `WIRE_RANGES` (section 0.1). Nothing else of the lead's section was changed. In the round of 2026-12-01,
  by the lead's grant: `IslandOpMessage.vesselId`, `rebase.tick`, the doc comments of `IslandOpMessage.tick` and
  `IslandOpBody`, and `WIRE_PROTOCOL_VERSION` 4; with the lead's decisions of that day the comment of
  `IslandOpMessage.seq` and four limits (`deltaNearDistance`, `deltaFarRateFloor`, `outcomeFloorShare`,
  `downstreamBurstStructureShare`, each in the default document and `WIRE_LIMIT_DEFAULTS`); on request
  universe-directory-4 the five scheduler fields of `time` and `claim` with their defaults and timers, and
  `CENSUS_FOR_EVER_TICKS` in the wire section; on request universe-directory-7 the seven rule fields of 0.10
  with their defaults and timers, `WIRE_PROTOCOL_VERSION` 5, and ONE member of the session contract
  (`LaunchQueueEntry.reason` in `src/core/contracts/session.ts`, with the import of `LaunchDelay`); the rules
  file `data/defs/rules/staging.json` written by `tools/sim/writeRules.ts` (the tool itself unchanged).
  Nothing else.

## 9. For the next packages

- **universe-directory, operations (protocol 4)**: one `islandOp` per `AppliedOp` of the island's reports, in
  their order: `{ type: 'islandOp', island, epoch, tick: op.tick, seq, vesselId: op.vesselId, body: op.body,
  checksum: op.checksum }` (`seq` counts every operation of the island, as now; the body is the island's own, a
  rebase with its `tick`). The encoder THROWS on an empty `vesselId`, an `add` of another vessel, a rebase whose
  epoch is not the stamp, and on a `pose` that is not canonical: for a pose correction
  `const c = canonicalPoseOp(p); island.applyOp(c)` and send the island's report of it, never `applyOp(p)`.
  Send every outcome the island journals, in the island's order with the other operations: the gateway's budget
  keeps the latest per member when it is short, and never across an operation that names the member (do not
  fold, drop or reorder them: 0.9, point 7). Many members with an outcome at once are that many records of up to 7.7 kB:
  the 1 MiB send cap is the bound (0.8, point 4).
- **THE UNIVERSE HOST'S DUTY: `session.setOwnSlot(slot)`** (`ServerSession`; universe-directory's host builder).
  `slot` is the index of the pilot's OWN vessel in the island's member order, the number the keys and deltas
  name it by; `null` when the pilot has no vessel in that island. Call it when the pilot is seated in an island
  and BEFORE the key of every change of the seat or of the member order (a split, a merge, an add, a remove);
  it takes effect with the next key. The session cannot know it otherwise: a key names slots, not seats.
  Untold, every member is NEAR: no delta is cut, nothing of the island's deltas is shed before the near
  members' rate, and the capacity limit below is that of near members alone (16 or 11, in place of 10 near
  and 14 far). A wrong slot makes the wrong members far: their poses at 2 Hz when the budget binds.
- **universe-directory, after commit 8cfc33db (protocol 5; request universe-directory-7): THE NAMES TO READ.**
  `u.rules.expiry.pressureNotice`, `u.rules.time.limitNoticeLead`, `u.rules.time.screenWindowMin`,
  `u.rules.time.screenWindowPerRate`, `u.rules.time.censusRefreshInterval` (the five `PendingRules` holds
  today), `u.rules.time.linkRetryInterval` and `u.rules.limits.replanCpuBudget` (findings 14 and 11);
  `PendingRules` / `DEFAULT_PENDING_RULES` can go. `spawnQueued.reason` and `ResumedSeat.queued.reason`:
  `{ kind: 'padOccupied' | 'stayExtended' | 'padWithdrawn', seconds }` whenever an estimate grew, null or
  absent otherwise; NO sentence. `ships.removed`: `RemovedShip[]` (`craftId`, `vesselId`, `name`, `vehicleId`,
  `reason`, `removedWallMs`; no `text`), oldest first, in the first `ships` of a session and until it ends;
  hand over what the store has: the gateway session cuts it to the account retention and the newest 64.
- **netcode-client, shell-menu (protocol 5)**: `LaunchQueueEntry.reason` (`LaunchDelay`, null or absent while
  the estimate is the planned one): the menu words it from the kind and the seconds. `ships.removed` has no
  store member yet (the lead's to add): the menu words a line from `reason` and `removedWallMs`.
- **universe-directory, after commit 3b30c55a** (request universe-directory-4): the five scheduler numbers
  are `u.rules.time.lagTauDivisor`, `.lagZeroTau`, `.jitterControlTicks`, `.deferredSlice` and
  `u.rules.claim.neighbourRefresh`; `SchedulerRules` and `DEFAULT_SCHEDULER_RULES` can go.
  `src/universe/messages.ts` imports `CENSUS_FOR_EVER_TICKS` from `@/core/contracts/net` in place of its own
  constant of the same name and value. A further field of `UniverseRules` needs its entry in
  `src/net/codec/common.ts` (it does not compile without): a request against this package.
- **netcode-client, the census store**: a `chainEndTick` at `headTick + CENSUS_FOR_EVER_TICKS` is "for ever"
  (a clear orbit, a vessel at rest): show no date for it.
- **universe-directory**: emit the server messages of net.ts as typed objects; answer `names` with `nameInfo` (census documents carry no names: 0.6); fill `KeyVessel.acc` with the thrust acceleration of a thrusting vessel at the key; `spawnQueued` carries the launch
  queue (place and an honest wait from the pad timetable) and ends with `seatResult` or `spawnCancel`; census
  entries must have parallel `craftIds` / `ownerIds` / `ownerCallsigns`, whole-ms `expiresWallMs`, and a radius
  that travels on a 1 cm grid (rounded up); a forecast chain's first patch starting at the head and the last
  ending at `chainEndTick` is the cheap case.
- **netcode-client, operations: 0.8, point 6, is the list** (every operation is late and is refused at the
  wrong tick: roll back to the stamp, apply by stamp and `seq` and never by arrival, replay; hashes at control
  ticks only; the frame-up is never an operation; the latest outcome of a member replaces earlier ones, so
  `seq` has gaps; the member by `vesselId`; a delta carries a part of the members; what is shed in which order). `tests/unit/net/replica.test.ts` is that rule on decoded messages, `entry-breakup.fspw` a real
  stream.
- **netcode-client**: label census objects through `ClientSession.lookupNames` and cache the `nameInfo` answers; build `NetSession` on `ClientSession` + `ClientDriver` (or a driver of your own on the
  same machine); decode island frames with `FrameReader` (no allocation) and rebuild poses with
  `dequantizePose` against the last key; feed `inputAck.marginMs` to `nextLead`; stamp inputs with `stampTick`;
  apply `handles` before relevant-set and near messages (the decoder does when given the table). Replay the
  transcripts with your client half: `runTranscript(t, { link, client: yourHalf })` must reach `t.expect`.
- **server-persistence**: the gateway is `ServerSession` + `ServerDriver` per socket (the `ws` socket through
  `nodeWsTransport`, the server built with `WS_SERVER_OPTIONS`); implement `ServerHost` (signature check over
  `IdentityProof` for auth AND resume, resume check with `lastInputSeq` and the launch-queue entry, forwarding,
  U16 on `lost`, `error` for a socket closed by an internal error); keep one `AccountLimits` per account and hand
  it out with every auth and resume answer; give the driver `wallMs()`; set the pilot's clock (`setClock`) or
  every stamped message is refused; validate what section 0.3 lists; dedupe requests across a resume in the universe; role links are `streamTransport` over TCP
  with `route` envelopes. Replay the transcripts with your server side: `runTranscript(t, { link, server:
  yourSide })` must reach `t.expect`.

### The capacity limit of one client's downstream, for server-persistence and deploy-loadtest

One `DownstreamBudget` per `ServerSession`, so per socket, at the rules in force: 6 kB/s sustained; 24 kB/s for
57 s of ordinary burst in any 600 s; a structure reserve of 54 kB in the same window. Measured through the real
gateway session (`tests/unit/net/bandwidth.test.ts`; 0.9, points 3 to 5 and 9). A scene inside the limit is
carried with every floor held for as long as it lasts; a scene past it is carried while the burst lasts and is
under the near floor after it. That is the limit, not a fault: a load test asserts the floors inside it only.

**The largest near set the budget carries at the floor, per scene kind** (the burst spent, a key a second;
NEAR = the pilot's own vessel and the island's members within `limits.deltaNearDistance`, 1 km, of it; "every
floor held" = near deltas 10 Hz in every second, far deltas and the near-tier message 2 Hz, class 3 whole):

| Scene kind | NEAR members, every floor held | The same with far members | NEAR members when everything else is shed | NEAR members while one member breaks | A member costs, near at 10 Hz / far at 2 Hz |
|---|---|---|---|---|---|
| Docking: coasting vessels, two steering | **16** | 10 near and 14 far, or 6 near and 25 far | 17 | 11 | 345 / 133 B/s |
| Powered flight: 3 g, all steering | **11** | 10 near and 4 far, or 6 near and 15 far | 12 | 8 | 463 / 167 B/s |
| Contact, a pair in the exact form (asked at 60 Hz) | the pair at 20.1 Hz (worst second 20) | not searched | not searched | not searched | not searched |
| Landed, a pair with four probes each (asked at 60 Hz) | the pair at 11.6 Hz (worst second 11) | not searched | not searched | not searched | not searched |

One near member more than "every floor held": the near-tier message goes under its 2 Hz (to 0 at 17 docking).
One more than "everything else is shed": the near members go under 10 Hz (at 18 docking, 13 at 3 g).
`docking.islandVesselBudget` (64) is far past either: the keys of 64 vessels alone are 5.1 to 6.0 kB/s. The
landed pair has 1.6 Hz of room: a third landed vessel with probes was not measured.

**What is shed, first to last** (`src/net/session/budget.ts`, its header; 0.9, point 2):
1. outcome blobs: to `limits.outcomeFloorShare` of the sustained rate (0.25: 1,500 B/s), the latest of a member
   in the waiting one's place;
2. the far members' deltas (asked at 30 Hz) and the near-tier message (asked at 10 Hz): to
   `limits.deltaFarRateFloor` (2 Hz);
3. the refresh of class 3 (the relevant set, the view models): to `limits.relevantFloorShare` (0.1: 600 B/s);
4. last, the near members' deltas: from `deltaRateTarget` (30 Hz) to `deltaRateFloor` (10 Hz) and no further.

Never shed, and sent ahead of all of it: control; every island operation that is no outcome, in order, with
the outcomes pinned before one that names their member; then the island's own records (enter, keys, input
acks, `durable`, `islandSlow`). These may take the bucket one second of budget into debt.

**The structure reserve** (`limits.downstreamBurstStructureShare`, 0.05; 0.9, point 9): 5 % of the burst
allowance, 54 kB in any 600 s, can be drawn only by operations that are no outcome and by pinned outcomes,
when the bucket and the ordinary burst cannot pay them. The break-up of a 42-part stack draws 9.5 kB of it and
the near members keep 10 Hz in every second of it, the ordinary burst spent. A client that has used the 54 kB
up within a window gets 6 near deltas in the worst second of such a break-up (the state without a reserve).

**For the sizing of a gateway's egress** (arithmetic on the rules, not a measurement): per client at most
6 kB/s + 60 s x 18 kB/s in 600 s = 7.8 kB/s in the mean of any window, and 24 kB/s at the peak; an
`islandEnter` is outside the bucket up to `islandEnterFreeBytes` (256 kB). Measured past the burst: 6.00 kB/s,
at most 6.06 in a 10 s window, and what was drawn of the reserve on top.

**What a load test can read** per session: `session.budget.stats` (`sentBytes`, `deltaRateHz`, `deltas`,
`farDeltas`, `outcomes`, `pinned`, `pinnedBytes`, `structureReserveBytes`, `burstSeconds`, `superseded`,
`maxReliableWaitMs`), `session.budget.burstLeft(nowMs)`, `structureLeft(nowMs)` and `waitingBytes()`. Inside the
limit no reliable record waited (0.00 s; at most 0.4 s in the long break-up) and no socket closed.

**Not carried across a reconnect:** the budget is built with the session, so a socket that resumes starts with
the burst allowance and the reserve whole. Nothing in `src/net` hands the used part to the next session
(`ServerConfig.budget` takes options, not state): a client that reconnects after every burst minute is carried
at the burst rate again, as far as the wire layer goes. If that is to be closed, it is a field for the resume
answer and a request against this package.
