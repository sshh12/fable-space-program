# server-persistence: hand-off (RUNNING STATE; builder 2 of several; a successor continues from section 6)

MEASURED MISSES, FIRST (each is said again where it belongs):
1. **THE ACCEPTANCE OF THE BRIEF IS NOT MET**: of its 15 rows none is met whole. What exists is step (a) of the
   lead's first order, the vertical slice in the combined shape ON THE HOST STACK AND NOW ON THE DEFAULT RULES, and
   pieces of the rest (section 5). Nothing ran in the pinned image, in the split or launch shape, or under load.
2. **ONE ISOLATE HOLDS THE UNIVERSE AND ITS HOST** (3.1; the lead has not decided: F8 writes the inventory of the
   seam). Every row it limits says so: a dead isolate is the whole-universe crash, there is no second isolate
   and no split shape. Nothing of a remote `Universe` was designed.
3. **AFTER A RESTART NOTHING HOLDS A FLIGHT FOR ITS PILOT PAST THE RESUME WINDOW** (request
   `docs/requests/universe-directory-14.md`, with a failing case in this package's suite): `heldFor: 'pilots'` is
   never set in src/universe; a pilot who needs longer than 30 s to come back finds the craft flown on without
   him (destroyed 40 s after the restart in the case, 80 s inside the reconnect grace). "Held for its client"
   holds today only for a client that resumes inside the resume window, which is what the slice does.
4. **THE FLIGHT TO ORBIT IS NOT IN THE SLICE AND IS LEFT TO THE JOINT GATE** (the lead's order (ii)): netcode-client's
   `NetSession` flies the first half minute of an ascent against an in-process server today, not a whole flight
   (its hand-off: "the three whole flights are not flown"); an open-loop replay cannot correct (builder 1's
   `SLICE_ORBIT=1`, red) and is not offered as a flight.
5. **NOT REACHED BY BUILDER 2** (context spent on (i) and (ii)): protocol 7 (`resync`; no
   `docs/requests/server-persistence-2.md` existed at the stop), the account's downstream bucket across
   reconnects, island frames encoded once, the kill-point harness, the Postgres restart, the idle state, the
   trailing-lane executor, the decode sweep, the dump, the coast and the three-craft assembly as fixtures, and the
   FIVE-PILOT measurement of the main thread (one pilot only: 5.2).

## STATE: the newest line is the truth

- 2026-12-03 05:20Z, BUILDER 2 AT ITS STOP. On the last commit: `npm run typecheck:paths -- server deploy
  tests/net/server tests/unit/server src/net tests/unit/net` OK; `npx vitest run tools/dev/boundaries.test.ts
  tests/unit/net tests/unit/server` 17 files, 221 passed and 1 expected fail (the case of universe-directory-14);
  `check-stubs`, `check-secrets` OK; THE STACK SUITES GREEN IN ONE RUN (`--fresh --rules=default`, run of
  05:13Z: the store suite 13 of 13 and the slice, 2 files, 14 of 14). Nothing is running: no stack, no database,
  no container. CAUTION FOR EVERY STACK RUN: the server bundle is built from the WORKING TREE, so a run carries
  whatever another builder has uncommitted in src/universe at that minute (the run of 05:13Z carried F8's item 2
  before its commit c85ddf1d; the memory probe, minutes later, met `copyPose is not defined` in a half-edited
  src/universe/messages.ts and ran whole on its next start).
- 2026-12-03 05:15Z. THE SLICE ON THE DEFAULT RULES, GREEN (universe-directory-12 item 1 is in: ce8fdc17): the
  ascent to T+45 s, EVERY INPUT SAMPLE ACKNOWLEDGED (1,486 of 1,486 over the run), the drain (freeze 26.2 ms, last
  batch durable 4.1 ms later, stop to exit 103 ms), the restart (restore 313 ms, stop to active 2.32 s), the
  island at the drain's tick and hash, the resume 3.40 s after the client's network was back WITH
  `lastInputSeq` = the client's last sample before the drain, thirty more seconds of powered flight. Numbers: 5.2.
- 2026-12-03 05:00Z. THE ACKNOWLEDGEMENTS AFTER A RESTART, FOUND (builder 1's "682 of 1,488"): NOT the
  universe's. The client half of the session layer kept its time-sync samples across a welcome and the
  minimum-round-trip filter kept whichever had the smallest round trip; up-time does not run while the directory
  is down, so a resumed pilot stamped ahead by the length of the outage (187 ticks after an outage of 1.53 s) and
  the gateway dropped every input as beyond the allowance. Reproduced with the new counters (run of 04:56Z: of
  the samples after the restart the gateway accepted 17, dropped 855 as `future`; the shard applied and
  acknowledged the 17). Mended in src/net/session/client.ts (fab0927f) with `tests/unit/net/resumeSync.test.ts`
  (red without the mend); "one run of two" was which sample happened to have the smaller round trip.
- 2026-12-03 04:50Z, builder 1's stop (ad450a9c): the slice on a rehearsal rule set, the store suite 12 of 12.

## 0. For netcode-client (read this section; it changes when the wire does)

- **THE WIRE IS PROTOCOL 6, UNCHANGED.** No message, no field, no transcript was touched by builder 1 or 2.
  PROTOCOL 7 IS NOT ANNOUNCED YET: it will carry `resync` (request server-persistence-1, accepted as written)
  TOGETHER with what F8 asks of the wire for universe-directory-13 (a control frame told when the input is
  journaled), in ONE step; its exact shapes will stand HERE before the commit lands. Until then the work-round
  (close with 4001 and resume) is what the gateway serves: a resume makes the shard call `HostMessages.resync`.
- **CHANGED IN THE SESSION LAYER'S CLIENT HALF (fab0927f): THE TIME SYNC IS THE CONNECTION'S.** At every welcome
  (new session or resume) `ClientSession` drops its sync samples and `ClientSession.clock` IS NULL until the
  first probe of the new connection is answered (probes go at once: one round trip). `NetSession.upNow` already
  falls back to the welcome's `upMs` while it is null. Before this a client that resumed after an outage of the
  directory could stamp ahead by the outage's length and have every input dropped.
- **`ResumedSeat.lastInputSeq` NOW HOLDS ACROSS A RESTART OF THE PROCESS** (e38d6840): it is the client's own
  number of its last input whose journal row is durable, kept by the store with the session's token. Retire up
  to it and send the rest again, as across a lost socket. A resume of ANOTHER session of the account gets 0.
- **THE GATEWAY IS ON THE GAME PROCESS'S ONE PORT** (c8296a4e): the endpoint document's `gate` entry is
  `ws://127.0.0.1:47203` on the stack (the root path of the port that also serves the API); port 47211 is gone.
  Never configure it: read the endpoint document.
- **IDENTITY, AS THE GATEWAY CHECKS IT** (`server/gate/identity.ts`): the device key is ECDSA P-256; the public
  key travels as the 65 bytes of the uncompressed point (WebCrypto `exportKey('raw')`), base64 in
  `POST <api>/api/account { callsign, publicKey }` -> 201 `{ accountId, callsign }` (400 for a callsign that is
  not 3 to 14 of A-Z 0-9 '-' starting with a letter, 409 when it is taken, 429 past five accounts an hour from
  one address). `accountId` is a UUID. To connect, sign `nonce || utf8(serverId) || utf8(build)` with
  `{ name: 'ECDSA', hash: 'SHA-256' }`; the signature is WebCrypto's 64 bytes r || s. `serverId` is the lobby's
  schema name (`lobby` on the stack). `build` and `defsHash` of the Hello must be the server's (GET `<api>/healthz`
  states `buildId`; the hash is `hashLibrary` of the library both sides load).
- **THE SESSION TOKEN** of the welcome is the session's id in the universe: a resume with it works across a
  restart of the game process, inside the reconnect grace.
- **ACKNOWLEDGEMENTS** arrive when the batch that holds the input's journal row is durable (up to 250 ms after it
  was applied, 15.1), in the client's own sample numbers; an input stamped beyond clock(up) + the round-trip
  allowance is DROPPED WITHOUT A WORD (the gateway counts it: `/ops.json` `gateway.inputs.future`).
- **AFTER A RESTART THE LIVE CLOCK STANDS FOR THE RESUME WINDOW (30 s)** and a flight is NOT held for a pilot who
  comes back later than that (miss 3 above; request universe-directory-14): resume inside the window.
- **WHAT A SESSION IS SENT TODAY**: `rules` at the welcome; everything of `HostMessages.take` (island enter,
  operations, control frames, events, notices, the launch queue, seat results, the clocks); a key a second and a
  delta at every control tick of the pilot's island (the gateway's budget sheds); `islandSlow` at 2 Hz;
  `durable`, the relevant set (`Subscriptions.relevantDistance`, default 50 km) and the pads of
  `Subscriptions.padSites` at 1 Hz; `ships` after every seat change and every 10 s; `nameInfo` for `names`;
  both `clock` messages whenever a clock stands otherwise than last sent. NOT SENT YET: the near tier, the
  roster, the assembly, prompts, the feed, conjunctions, worldlines. NOT CARRIED YET: `plan`, `quick`; of
  `WireCommand` only the island's commands, `velocityReference` and `abandon` (the rest is answered "has no
  mechanics on this server yet").
- **A RESTING ISLAND AND STAMPS**: a craft on its pad rests (its island's tick stands); stamp by the pilot's
  CLOCK, never by the island's tick.

## 1. What is built (public API, exact)

`server/` imports src/core, src/net, src/sim, src/terrain, src/universe; nothing of deploy/. No game rule is in it.

| File | What | Exports |
|---|---|---|
| `server/doc.ts` | documents as text to the bit (-0 kept) | `docToText(value, where?): string`, `docFromText(text): StoredValue` |
| `server/pack.ts` | one container for values with bytes (the link's batches, a journal chunk) | `pack(value, where?): Uint8Array`, `unpack(bytes): unknown` |
| `server/config.ts` | every setting, from the environment | `settingsFromEnv(env): ServerSettings` |
| `server/meter.ts` | a thread's time by what it was spent on | `class Meter { add(name, ms); time(name, fn); totals(): MeterTotals; sample(keep?); rate(): MeterRate }`, `rateBetween(from, to): MeterRate` |
| `server/db/schema.ts` | the schema of 15.2 with migrations (version 2: `session_input`); the start check | `migrate(c, schema): Promise<SchemaState>`, `startCheck(c)`, `SCHEMA_VERSION`, `checkedIdent`, `VESSEL_STATE` |
| `server/db/pool.ts` | the four counted connections (lease, writer, reader, spare) | `class Db { use(purpose, fn); has; drop; close; open }` |
| `server/db/lease.ts` | the writer lease: advisory lock and fencing token | `class Lease { tryLock(); takeToken(expect?); renew(); sessionLost(); release(); token; held; stats }` |
| `server/db/store.ts` | `UniverseStorage` over Postgres: the single batch writer, the read side, partitions, retention | `class PgStore { open(); write(batch, inputs?: SessionInput[]); flushNow(); resume(); stop(); read(); readSessionInputs(); dropExpired(); durableSeq; stats }`, `SessionInput { accountId, session, seq }`, `StoreOptions.timed?(ms)`, `LeaseLost`, `periodOf`, `StoreBatch` |
| `server/link/messages.ts` | the one message schema between roles | `ToShard` (`start` carries `inputs?`), `FromShard` (`batch` carries `inputs?`), `IslandLine`, `ShardMetrics` (with `inputs`) |
| `server/link/port.ts` | a batch per send over a `MessagePort` | `portLink<In, Out>(port, timed?): LinkEnd` |
| `server/shard/core.ts` | the universe on real time, thread-free | `class ShardCore { receive(messages); pass(): Promise<number>; idle; onWake; time; storage }`, `ShardSettings`, `ShardDeps` |
| `server/shard/isolate.ts`, `entry.ts`, `host.ts` | the worker isolate, its way in from the one bundle, the process's side | `runIsolate()`, `ISOLATE_KIND`, `class ShardHost { start(); send(m, now?); flush(); terminate(); stats }` (`ShardHostOptions.timed?`) |
| `server/gate/identity.ts` | device-key identity and accounts | `verifyDeviceKey`, `proofBytes`, `class Accounts { verify(proof); create(callsign, publicKey, address, now, unlimited?) }` |
| `server/gate/gateway.ts` | sockets on the server half of the session layer | `class Gateway implements ServerHost { accept(ws, address); fromShard(m); flushForwarded(); endAll(); notice(); stats; inputs: GatewayInputs }` (`GatewayOptions.timed?`) |
| `server/roles/game.ts` | ROLES=game | default `RoleModule`-shaped `{ kind: 'service', start(ctx) }` |
| `deploy/roles/types.ts`, `deploy/main.ts` (the lead's word, platform-delivery-2) | the upgrade hook | `HttpRouter.upgrade?(path, handler)`, `UpgradeHandler`, `class UpgradeTable { add(path, handler); dispatch(req, socket, head): boolean }` |
| `src/net/session` (changed) | | `ServerSession.inputApplied(seq, tick): boolean`, `InputBuffer.applied(seq, tick): boolean`; `ClientSession.clock` null after every welcome until the first answered probe |

Settings (`server/config.ts`): `DATABASE_URL`, `LOBBY_EPOCH_TICK` (needed, no default: a role that would guess
refuses to start); `GATE_PORT` (ONLY AS AN EXPLICIT SETTING: a second listener for the gateway beside the
process's port; unset by default and on the stack), `LOBBY_SCHEMA` (lobby), `RULES` (default), `RULES_FILE` (a
rehearsal's rules document, completed against the defaults; no file of that kind is in the repository any more),
`DEFS_DIR`, `TILES_DIR`, `TILE_STORE_MB` (256), `BATCH_MS` (250), `LEASE_RENEW_MS` (5000), `STANDBY_POLL_MS`
(1000), `LINK_FLUSH_MS` (8), `IDLE_HEARTBEAT_S` (5), `ISOLATE_HEAP_MB` (1024), `OPS_TOKEN`, `OPERATOR_SWITCH`
(`on` on the stack only), `ACCOUNTS_PER_ADDRESS_HOUR` (5).

Routes of `game`: the gateway's sockets on the root path of `PORT` (upgrade); `POST /api/account`; `GET /ops.json`
(header `x-ops-token`; 404 without the token: the state, the lease, the connections, the restore and the last
drain with island hashes, the store's counters and commit latency, the gateway with `inputs` (accepted, dropped
by reason, acknowledgements), `mainThread` (`totals` since the start and `lastMinute`: utilisation by the event
loop's own account, ms per second in `writer`, `gate.up`, `gate.forward`, `gate.down.decode`, `gate.down.push`,
`link.pack`, `link.unpack`), the link, the shard's pass times and its `inputs`, memory, CPU, every island with
its tick, hash, hold and pilots); `POST /ops/fault/exit` (the operator's fault command: exit without draining;
403 with the switch off).

The local stack (deploy/local/launcher.ts, this package's this sub-wave): the game role's environment, the
gateway on the game process's port in the endpoint document, and THE CONTROL PORT 47212 (`state.control` in the
state file): `POST /stop?name=`, `/kill?name=`, `/start?name=`, `/status` with `x-stack-token`: the drain by
control message, the death without a word, the restart policy. `STACK_RULES_FILE` and `STACK_EPOCH_TICK` reach
the game role; `--rules=<name>` names the library's rule set (THE STACK'S DEFAULT IS `local`, NOT `default`).

## 2. How to run and verify

```
npm run typecheck:paths -- server deploy tests/net/server tests/unit/server src/net tests/unit/net
node tools/dev/heavy.mjs --class=cpu -- npx vitest run tools/dev/boundaries.test.ts tests/unit/net tests/unit/server   # 221 passed, 1 expected fail (universe-directory-14's case)
STACK_NAME=fsp-server-persistence NET=1 npm run stack -- --fresh --rules=default -- npx vitest run tests/net/server   # the store suite and the slice, about 4 minutes
node tools/dev/check-stubs.mjs; node tools/dev/check-secrets.mjs
```

The slice writes its numbers to `out/scratch/server-persistence/slice.json`. Logs:
`data/stack/fsp-server-persistence/logs/game.log`. The memory probe of 5.2 is a scratch file
(`out/scratch/server-persistence/mem-probe.ts`, not tracked): `node tools/dev/heavy.mjs --class=cpu -- node
--expose-gc --import tsx out/scratch/server-persistence/mem-probe.ts`.

## 3. Decisions, and where they depart from the architecture or the brief

1. **THE UNIVERSE AND ITS HOST ARE IN ONE ISOLATE** (NOT DECIDED BY THE LEAD: F8's inventory first). `UniverseHost`
   calls its `Universe` in process, so the directory's records and the islands are in the shard's worker isolate.
   The DIRECTORY ROLE on the main thread is the lease, the single writer and the read of a restart. Consequences:
   (a) a dead isolate takes the directory's records with it (the process exits and the next one recovers from the
   store: the whole-universe crash, not the single-shard case of 15.4); (b) a second isolate or a second shard
   cannot be started over the same universe; (c) the split shape needs either a `Universe` a host can hold
   remotely, or the decision that `sim-1` holds the universe. Step (c) of the order waits for it.
2. **The gateway is on the process's one port** (16.1; the lead's word on platform-delivery-2: commits 95e95b15
   and c8296a4e). `GATE_PORT` is an explicit setting only.
3. **The batch writer stays on the main thread UNTIL MEASURED WITH FIVE PILOTS.** Measured with ONE pilot under
   thrust (5.2): 3.1 ms of the main thread per second (0.3 % of a core) of 2.6 % utilisation in all; the gateway's
   two directions take 10.1 ms/s, the link's containers 2.4 ms/s. Nothing in that asks for a worker thread. The
   five-pilot measurement was NOT made; the meter is in place (`/ops.json` `mainThread`).
4. **The link is flushed every 8 ms while anything waits**, not once per control tick (16.1): an input that
   waited a whole control tick on the main thread would lose 33 ms of its lead. A shard still sends one batch
   per pass.
5. **Messages for a session cross the link decoded-encodable, not encoded once.** The shard encodes them against
   the link's handle table; the gateway decodes (1.0 ms/s per thrusting pilot) and pushes each through the
   session, which encodes it again for the client's table and budget (3.9 ms/s with the socket write).
   "Encoded once by the shard" needs an entry on `ServerSession` for a ready record with its class and key
   (src/net is ours): not built.
6. **Storage**: every document of the storage contract is TEXT (`directory_doc`, `vessel.doc`) because the
   contract wants numbers to the bit; `vessel.dyn` is a table of its own (`vessel_dyn`); `island_jrnl` holds one
   deflated chunk per island and transaction; the retention rule keeps every partition an open island still
   needs. The 15.2 columns of `vessel`, and `craft`, `clock`, `pad_slot`, are derived copies for SQL.
   `session_input` (schema version 2) is BESIDE the storage contract: one row per account, rewritten in place in
   the transaction of a batch that holds an input of that account (about four small updates a second per
   thrusting pilot: the second place, after the universe's `look` / `mirror` documents, where "nothing is
   rewritten in place" does not hold).
7. **A fault ends the process**: the isolate ending, the lease's token moving, the lease session lost, a writer
   fault. The Postgres-restart path of 15.4 has its parts (`Lease.takeToken(expect)`, `PgStore.resume`, the
   shard's `freeze: recovering` and `thaw`) and no wiring.
8. **The ground under every pad is held for the shard's life** (`ShardCore.holdPads`): 50 MB of tiles and a
   20.6 MB collision memo on the three-body library (5.2). The terrain authority is one per isolate over the
   plain-file tile tree; the shard-wide store in shared memory over packs (10.5) is not built.
9. **A rehearsal's rule set is a file** (`RULES_FILE`), kept outside the library so that its hash is the client's.
10. **THE FREEZE LEAVES EVERY ISLAND AT ITS CLOCK** (e38d6840): it is carried out at the END of the pass that
    brought the islands to its up-time, and up-time stands at that value. Before, an island frozen one pass
    behind its clock stepped one control tick at the restore, without its pilot (found by the unit rig).
11. **The acknowledgement of an input is this core's own** (`ToldGate`, in the client's numbers);
    `HostMessages`' `inputAck` is passed over. F8's c85ddf1d (universe-directory-12 item 2) mends the universe's
    own; nothing was switched over.

## 4. Findings in other packages (requests)

- `docs/requests/universe-directory-14.md` (FILED BY BUILDER 2, to the lead / F8): after a restart nothing holds a
  flight in progress for its pilot (miss 3). The case: `tests/unit/server/shardCore.test.ts`, `it.fails`.
- `docs/requests/universe-directory-12.md`: item 1 IN (ce8fdc17: the `it.fails` marker and the rehearsal rule set
  are gone, the slice flies on the default rules); item 2 IN (c85ddf1d; see 3.11); item 3 (the U16 timers after a
  restart) is F8's and presupposes universe-directory-14.
- `docs/requests/platform-delivery-2.md`: DONE by the lead's word (95e95b15; its status line is the lead's to set).
- `docs/requests/server-persistence-1.md` (`resync`): accepted, NOT BUILT (section 6, item 1).
- NOT FILED, an observation for the terrain's owner: the launch system's preload holds the Moon at the home level
  (65.4 MB) although no site is on it; at the away level it is 16.2 MB (5.2).
- Nothing here depends on which body library is live (no body by name, no count, no root).

## 5. The acceptance of the brief, row by row

| Row | State | What exists, where it ran |
|---|---|---|
| Idle, both levels, pinned image | NOT REACHED | The loop sleeps to the directory's earliest timer when nothing flies and nobody is connected, with a heartbeat batch every 5 s; no residency is released, there is no light level, nothing was measured |
| Cost projection | NOT REACHED | No `usage_hour` writer, no formula. Raw host numbers of one pilot: 5.2 |
| Rollout during an ascent, a coast, a parked assembly | PARTLY, HOST STACK ONLY, ONE ISOLATE | The slice ON THE DEFAULT RULES: a drain and a restart during an ascent, one craft: same island hash at the durable tick, the live clock where it stood, the island at its clock (3.10), held while the resume window lasts, the client resumed with its last durable input number and every input acknowledged before and after. Not the pinned image, no overlap of two processes (stop, then start), no coast, no assembly (no fixture was built), no connection peak asserted (4 seen), and NOT HELD past the resume window (universe-directory-14) |
| Two directory processes overlapping | PARTLY | `store.test.ts`: a second directory stays in standby while the first holds the lock; once the token moves the old writer writes nothing and keeps its batch; one hand-over, not 200 seeded |
| The stage move | NOT REACHED | No split shape (3.1) |
| Combined: an isolate killed; the process killed in 200 kill points | NOT REACHED | `POST /ops/fault/exit` and the launcher's `kill` exist; NO kill-point harness, no kill point was run; a dead isolate ends the process (one isolate) |
| Postgres restarted under a live directory | NOT REACHED | The process exits and recovers; parts only (3.7) |
| Split: shard and directory killed | NOT REACHED | |
| Lane equivalence and migration | NOT REACHED | The shard runs `host.runAwaited` at the real-time lane; no trailing-lane executor |
| Decode sweep; restore from the dump | NOT REACHED | The dump role still has no schema knowledge; `meta.change_seq` is kept (a heartbeat does not move it) |
| Expiry with an injected wall clock | NOT REACHED | The directory's own timers run in the shard's passes |
| Memory rows | NOT REACHED (host numbers and a breakdown: 5.2) | |
| Load, combined; 500 clients, split | NOT REACHED | The main thread's meter exists; one pilot measured |
| The operator switch; WIN1252; the name; callsigns | PARTLY | `store.test.ts`: the start check refuses a WIN1252 database; a name outside Windows-1252 and every float read back to the bit. The switch gates the fault command (403 when off; not tested). Callsign uniqueness is `citext` (not tested) |
| No secret; client bundle; server/ imports nothing of deploy/ | PARTLY | `check-secrets` OK; `tools/dev/boundaries.test.ts` green on HEAD; the bundle boundary not tested by this package |

### 5.1 Measured by builder 1 (host stack, the rehearsal rules; kept for comparison)

Drain 23.9 to 26.0 ms freeze, 3.6 to 4.2 ms to the last batch durable, 86 ms stop to exit; restore 308 to 450 ms;
stop to active 1.87 to 2.2 s; what a 644 s flight of one pilot left in the store: 17,357 batches in about 4
transactions a second, journal 755 chunks, 9,797 rows, 243 kB stored, 8 checkpoints of 11.4 kB.

### 5.2 Measured by builder 2 (HOST STACK: Windows host Node 24, embedded Postgres 18, combined shape, one isolate, the default rules; NEVER a pinned-image or deployed number)

| What | Value | Run |
|---|---|---|
| Drain: stop to every island frozen and checkpointed / last batch durable after it / stop to exit | 26.2 ms / 4.1 ms / 103 ms | slice, 05:13Z |
| Restart: the isolate's restore / stop to the new process active / the outage the universe noted | 313 ms / 2.32 s / 1.85 s | same |
| The client resumed after its network was back (the session layer's backoff) | 3.40 s | same |
| Input samples sent / acknowledged over the run; applied later than stamped | 1,486 / 1,486; 10 | same |
| The gateway after the restart: samples accepted / dropped `future` / repeats (the 250 ms repeat window) | 872 / 0 / 4,644 | same |
| Written in the 40 s after the restart (30 s of resume window, 30 s of powered flight at 15 inputs a second) | 143 transactions for 994 batches; 1,187 rows, 187 kB of values; journal 1,783 rows, 285 kB packed, 46.4 kB stored (1.5 kB/s of powered flight); 1 checkpoint 3.8 kB | same |
| Batch commit latency | median 4.1 ms, p99 7.8 ms | same |
| THE MAIN THREAD, ONE PILOT UNDER THRUST (29.7 s) | utilisation 2.6 % of a core (the suite's `/ops.json` polls included); per second: `writer` 3.1 ms, `gate.up` 4.1 ms, `gate.forward` 1.1 ms, `gate.down.decode` 1.0 ms, `gate.down.push` 3.9 ms, `link.unpack` 1.8 ms, `link.pack` 0.7 ms (15.7 ms/s in the sections) | same |
| The shard's pass, one pilot | median 0.66 ms, p99 3.1 ms; 2.4 % of one core | same |
| The game process, one pilot under thrust | 405 MB resident (WINDOWS WORKING SET, not a cgroup number); main heap 19.0 MB, isolate heap 30.1 MB; 4 connections to Postgres | same |
| Socket bytes to the one client | 187 kB in about 35 s online (5.3 kB/s; the budget is 6) | same |

**MEMORY, BROKEN DOWN** (the probe: ONE isolate's content in a process of its own under tsx, the three-body
library, `process.memoryUsage()` after a forced collection; resident = Windows working set):

| Step | Resident | Heap used (committed) | Array buffers |
|---|---|---|---|
| Node, tsx, the imports | 108 MB | 21 (54) MB | 2 MB |
| + the library (3 bodies, 8 vehicles) | 125 MB | 23 (56) MB | 2 MB |
| + the terrain authority, launch system preloaded: Earth 97.4 MB, Moon 65.4 MB of decoded tiles | 316 MB | 26 (93) MB | 174 MB |
| + the universe, its host, the ground under every pad (Earth to 147.4 MB; collision memo 20.6 MB) | 406 MB | 27 (158) MB | 245 MB |
| + one pilot under thrust, 8 s | 490 MB | 33 (166) MB | 246 MB |
| + four more (five under thrust, four pads of one site and one of another) | 513 MB | 36 (169) MB | 247 MB |
| the same 20 s later (stages dropped) | 526 MB | 37 (170) MB | 247 MB |

What it says. (1) THE TERRAIN AUTHORITY IS THE BULK: 245 MB of the about 400 MB, of which the two pyramids are
163 MB, the pads' ground 50 MB, the collision memo 21 MB. (2) The isolate's heap is small (27 to 37 MB used) but
V8 keeps 130 MB committed after the terrain load (committed 158 MB against 27 MB used): the garbage of decoding
tiles; whether Linux gets it back was not measured. (3) A pilot costs about 9 MB resident and 1 MB of heap
beside the first. (4) FIVE PILOTS ON TWO BODIES, DERIVED (not measured: both terrain bodies of the live library
are preloaded, so no away body could be loaded): the stack's 405 MB with one pilot + 4 x 9 MB + one away body
with a lander (26.7 to 29.2 MiB by island-core's measurement) = about 470 MB working set, against the 0.75 GB
row. (5) THE TILE STORE'S CAP BINDS BEFORE MEMORY DOES: 214.6 of the 256 MB are taken by the pyramids and the
pads' ground, so ONE away body with a lander fits and a second is a typed refusal that holds its island.
(6) What a smaller resident set would save, from these parts: the Moon at the away level 49 MB (65 MB while
nobody is there); the pads' ground on demand 50 MB and its memo 21 MB while nobody launches. THE SHARD-WIDE
STORE OF 10.5 SAVES NOTHING WITH ONE ISOLATE and is the condition of a second one: a second isolate with its own
authority is another 245 MB (about 650 MB before anybody flies). Nothing of it was built: measured first, as
ordered.

**What these say about the two cost floors (reasons to measure in the pinned image, not measurements of the
floors):** IDLE ($30; 0.7 GB, 0.02 vCPU): the process stands at about 400 MB with nothing flying because nothing
is released at idle; the heartbeat and the lease renewal are the only writes; CPU at idle was not measured.
FIVE PLAYERS ($50; 0.75 GB, 0.15 vCPU): memory has room on these numbers (about 470 MB derived) PROVIDED the
image reads tiles without a page cache (the plain-file tile source of today would be billed for its page cache:
the pack source of 10.5 is not built); CPU IS THE RISK: one thrusting pilot costs 2.4 % of a core in the shard
and about 1.6 % on the main thread in the timed sections, so five under thrust at once are about 0.2 vCPU if
both scale with the pilots (NOT MEASURED WITH FIVE), above 0.15; the "normal mix" coasts most of the time, which
is what the load profile must show. POSTGRES: unchanged from builder 1 (the universe's state documents are
rewritten in place about a dozen times a second per burning island; vacuum work on a 0.5 GB database).

## 6. WHAT IS LEFT, in the lead's order of 2026-12-03 (a successor starts at the top)

WHERE BUILDER 2 DEPARTED FROM THE ORDER: (i) whole; (ii) without the coast and the assembly fixtures and without
the flight to orbit (left to the joint gate, as ordered, because `NetSession` does not fly a whole flight yet);
the lead's decisions 3 (the upgrade hook) and 4 (the measurement, ONE pilot only) were taken in; (vi) was done
before (iii) to (v) because it needs no stack and decides the $50 floor; (iii), (iv), (v) were NOT REACHED.

0. Whatever of the newest STATE line is red. When universe-directory-14 is mended the `it.fails` case of
   `tests/unit/server/shardCore.test.ts` turns the suite red: remove the marker, and make the slice's client
   stay away past the resume window once (the island must stand until it resumes).
1. THE WIRE, PROTOCOL 7, ONE STEP: `resync` (request server-persistence-1: `{ type: 'resync', island, epoch, tick,
   reason }`, reliable, client code 19 is free, limited per account; the gateway forwards, the shard calls
   `HostMessages.resync`) TOGETHER with F8's ask for universe-directory-13 (it will file
   `docs/requests/server-persistence-2.md`; it did not exist at 05:20Z). Announce the shapes in section 0 BEFORE
   the commit; transcripts (`tests/unit/net/transcripts/record.ts`), tests/unit/net and the round-trip suite in
   the same commit. NOTE: every rate limit is a `UniverseRules.limits` field (PACKAGE_RULES 3); a new field needs
   its entry in `src/net/codec/common.ts` and in the rule tables of net.ts.
2. THE ACCOUNT'S DOWNSTREAM BUCKET across reconnects and take-overs for the burst's window (LEAD NOTE 2:
   `ServerConfig.budget` takes options, not state: the gateway keeps `Map<accountId, bucket state>` beside
   `AccountLimits`) with its reconnect-storm test; a ready-record entry on `ServerSession` so that island frames
   are encoded once (3.5: 4.9 ms/s per thrusting pilot is what it would spare at most).
3. THE FIVE-PILOT MEASUREMENT (the lead's decision 4): five `WireClient`s on five pads (the probe's list:
   `ka-lae/lc-1..lc-4`, `madrakah/lc-11`) replaying the first 45 s of the script; read `/ops.json` `mainThread`
   twice. Move the writer to a worker only if the numbers ask for it. The slice's script recorder and player
   want to move into a shared module of tests/net/server for it.
4. CRASH AND RECOVERY ON THE HOST STACK, one isolate: the kill-point harness over `/ops/fault/exit` and the
   launcher's `kill` (seeded points during an ascent, a reservation, a claim commit; resumable by seed range;
   each point costs about 40 s because the resume window holds the live clock for 30 s after every restart: 20
   points fit a 15-minute run); each island back at its durable tick with at most 250 ms re-run, two-owner
   transitions whole or absent, flights held (inside the resume window until universe-directory-14); the
   Postgres-restart wiring (3.7).
5. THE SLICE'S FIXTURES: a coast and a parked three-craft assembly (marked seeded). There is no way to make
   either over the wire today (no docking mechanics on the server); they need a seeding step behind the operator
   switch or a store written before the game process starts.
6. THE IDLE STATE at both levels with its assertions from the metrics (release the pads' ground and every
   residency but the launch bodies' pyramids: 5.2 says what each gives), the trailing-lane executor against
   `scheduler.ts` with lane equivalence, the decode sweep at start, the dump's content and its restore.
7. (c) THE SPLIT AND LAUNCH SHAPES, after the lead's decision on 3.1; (d) THE PINNED IMAGE and its rows; the load
   profile. No compose run was made and the Docker daemon was never started: the cap of the Docker VM (a file
   outside the repository) was neither needed nor touched and is the user's to decide before the first compose row.

## 7. Known limits (beyond what is left)

- One isolate; one terrain authority per isolate over plain files; the tile-store cap is the provider's cache size.
- The link's handle table is never renewed (4 million strings is its end; an isolate restart renews it).
- `AccountLimits` are per account across sockets; the downstream budget is per socket (item 2 above).
- The socket bytes are recorded on the egress meter's route `sockets` without a budget of their own.
- Account creation's per-address limit is in memory (a restart forgets it).
- A session whose input the directory refuses (`beyondClock`, `fenced`) or the gateway drops for its stamp is told
  nothing; both are counted (`/ops.json`), the shard's refusals logged at most once a second.
- `materialise` builds a craft only for a row the directory seated on a pad; a stored row no host holds is not
  loaded (the host holds every vessel it paces by value, and restores those itself).
- The batches a shard makes after the freeze of a drain are dropped by the process (what the closing sockets
  decide is said again by the restart); `session_input` rows of ended sessions stay until the account's next
  session overwrites them (a row of another session retires nothing).
