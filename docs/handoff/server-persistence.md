# server-persistence: hand-off (RUNNING STATE; builder 1 of several; a successor continues from section 6)

MEASURED MISSES, FIRST (each is said again where it belongs):
1. **ON THE DEFAULT RULES NO LAUNCH FROM A PAD SURVIVES ON A SERVER** (20 s after its first input the range destroys
   it). The cause is in src/universe (`UniverseHost.range` says `padCleared` without the rule's altitude and
   distance; request `docs/requests/universe-directory-12.md`, item 1, BLOCKING, with a failing case in this
   package's suite). The slice's flight is therefore flown on a REHEARSAL RULE SET
   (`tests/net/server/fixtures/rules-slice.json`: the defaults with range safety off) and is not a flight on the
   default rules.
2. **THE ACCEPTANCE OF THE BRIEF IS NOT MET**: of its 15 rows, none is met whole. What exists is step (a) of the
   lead's order, the vertical slice in the combined shape on the host stack, and the pieces of (b) named in
   section 4. Nothing ran in the pinned image, in the split or launch shape, or under load. Section 5 is the table.
3. **THE DIRECTORY'S RECORDS LIVE IN THE SHARD'S ISOLATE, NOT ON THE MAIN THREAD** (section 3.1): `UniverseHost`
   calls its `Universe` in process. One isolate holds both; a second isolate, a second shard and "a worker dies,
   the directory survives" need a step in src/universe that does not exist. This is the finding the split shape
   hangs on, and it is the lead's to schedule.

4. **THE FLIGHT TO ORBIT IS NOT PART OF THE SLICE'S GREEN LINE.** The wire-level client has no replica, so it
   replays the island inputs of a reference flight (the generic ascent pilot on an in-process session of the same
   vehicle, pad and tick); run of 04:12Z with `SLICE_ORBIT=1`: the replay was played to its end (8,818 inputs),
   the first 75 s and the restart in them were clean, and THE CRAFT WAS DESTROYED BEFORE THE SCRIPT'S ORBIT TICK
   (the store afterwards: six vessels `destroyed`). A replay cannot correct, and the server's flight is not the
   reference's to the bit (why, to the tick, was not found). What is green is the ascent to T+45 s, the drain and
   the restart, the resume, and thirty more seconds of powered flight. A flight to orbit over the wire needs a
   pilot that steers on the server's state: netcode-client's `NetSession`.
5. **`npm run typecheck:paths`, the unit suite, the store suite (12 of 12) and the slice are green on the last
   commit; nothing else of the brief's SELF-VERIFY was run** (no split, no launch, no load, no compose).

## STATE: the newest line is the truth

- 2026-12-03 04:50Z, THE LAST COMMIT OF BUILDER 1 (b71d78d2 and this hand-off): typecheck OK; `tests/unit/server` 1
  passed and 1 expected fail (the request's case); the store suite 12 of 12; THE SLICE GREEN on it (run of
  04:40Z: the drain exits 0; freeze 25.1 ms, last batch durable 3.1 ms later, stop to exit 105 ms; restore
  298 ms; stop to active 2.10 s; the client resumed 3.6 s after its network was back; the process 401 MB
  resident; the shard's pass 0.72 ms median, 1.14 ms p99, 2.3 % of a core). The first mend of the drain (9cd21a87)
  was WRONG and hung it (the freeze's own last batch follows its `frozen` in the same link batch and was
  dropped: the run on it timed out at the stop); b71d78d2 is the mend. ONE THING IN THAT LAST RUN IS NOT
  UNDERSTOOD: the client counted 682 acknowledged inputs of 1,488 sent, which is the number sent before the
  restart; in the run of 04:31Z it counted 1,486 of 1,488. Either the acknowledgements after a restart do not
  always reach the client, or the suite's count is wrong; the flight itself went on (no part destroyed, the
  island stepping). It is the successor's first look (section 6, item 1). Nothing is running; no stack, no
  database, no container.
- 2026-12-03 04:40Z. THE STORE SUITE 12 OF 12 (`tests/net/server/store.test.ts`, 4.4 s on the stack). THE SLICE AS IT
  STANDS, GREEN (run of 04:31Z, on the rule set `slice-no-range-safety`): numbers in 5.1. That run found a fault
  of the drain (a batch of the closing sockets met the stopped store and the process exited with 1 after its
  freeze and flush were done; the new process took the lease all the same): mended in 9cd21a87 (after the freeze
  of a drain nothing more is written), and the slice run again on that commit: the line below when it is there.
- 2026-12-03 04:25Z. `SLICE_ORBIT=1` (run of 04:12Z): RED at "a ships message after the orbit tick": miss 4 above.
  What that flight left in the store (644 s of up-time, one pilot, 8,818 inputs): 17,357 batches of the directory
  (27 a second: `HostMessages.take` makes one at every call) written in about 4 transactions a second; the
  journal 755 chunks, 9,797 rows, 243 kB stored; 8 checkpoints, 11.4 kB; the hour's `island_jrnl` partition
  393 kB on disk, `directory_doc` 90 kB.
- 2026-12-03 04:15Z. THE SLICE RUNS END TO END on the host stack, combined shape (`tests/net/server/slice.test.ts`,
  short form, run of 04:05Z): a wire-level client makes an account with a device key, connects through the
  endpoint document, spawns `azimuth-pathfinder` on `ka-lae/lc-4`, plays 45 s of a recorded ascent over the
  socket; the game process is stopped by the drain (freeze 23.9 ms, last batch durable 4.2 ms later, exit 86 ms
  after the stop message) and started again (lease token 1 -> 2, store read 66 ms, isolate restore 450 ms,
  active 1.92 s after the process started; 2.2 s from the stop to active); the island is back at tick
  112588914549 with hash `7888f26d469856bc`, the same as the drain froze; `restoredInexact` empty; the live
  clock did not advance; the island stands, its pilot's socket gone, until the client finds the gateway again
  through the endpoint document and resumes with its token. (The form to orbit: the line of 04:25Z.)
- 2026-12-03 03:36Z. The store over Postgres passes the universe's storage contract on the embedded Postgres 18
  (`tests/net/server/store.test.ts`: 10 of 12 on its first run; the two red ones were faults of the test, mended;
  the rerun is the line above when it has run).

## 0. For netcode-client (read this section; it changes when the wire does)

- **THE WIRE IS PROTOCOL 6, UNCHANGED BY THIS BUILDER.** No message, no field, no transcript was touched.
- **IDENTITY, AS THE GATEWAY CHECKS IT** (`server/gate/identity.ts`): the device key is ECDSA P-256; the public
  key travels as the 65 bytes of the uncompressed point (WebCrypto `exportKey('raw')`), base64 in
  `POST <api>/api/account { callsign, publicKey }` -> 201 `{ accountId, callsign }` (400 for a callsign that is
  not 3 to 14 of A-Z 0-9 '-' starting with a letter, 409 when it is taken, 429 past five accounts an hour from
  one address). `accountId` is a UUID. To connect, sign `nonce || utf8(serverId) || utf8(build)` with
  `{ name: 'ECDSA', hash: 'SHA-256' }`; the signature is WebCrypto's 64 bytes r || s. `serverId` is the lobby's
  schema name (`lobby` on the stack). `build` and `defsHash` of the Hello must be the server's (GET `<api>/healthz`
  states `buildId`; the hash is `hashLibrary` of the library both sides load).
- **THE SESSION TOKEN** of the welcome is the session's id in the universe: a resume with it works across a
  restart of the game process (the universe stores its sessions), inside the reconnect grace.
- **AFTER A RESTART OF THE PROCESS `ResumedSeat.lastInputSeq` IS 0** (the number of the client's last durable
  sample is kept in memory only): send again whatever was not acknowledged. Across a lost socket of a live
  process it is the last acknowledged sample.
- **ACKNOWLEDGEMENTS** arrive when the batch that holds the input's journal row is durable (up to 250 ms after it
  was applied, 15.1), in the client's own sample numbers.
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
- **REQUEST server-persistence-1 (`resync`)**: ACCEPTED AS WRITTEN, NOT BUILT by this builder (it is a protocol
  step: protocol 7, the transcripts and tests/unit/net in one commit). It is the successor's first wire item
  (section 6, item 2). Until then the client's work-round (close and resume) is what the gateway serves: a
  resume makes the shard call `HostMessages.resync`.
- The gateway's address is the endpoint document's `gate` entry (`ws://127.0.0.1:47211` on the stack today, a
  port of its own: request platform-delivery-2); never configure it.

## 1. What is built (public API, exact)

`server/` imports src/core, src/net, src/sim, src/terrain, src/universe; nothing of deploy/. No game rule is in it.

| File | What | Exports |
|---|---|---|
| `server/doc.ts` | documents as text to the bit (-0 kept) | `docToText(value, where?): string`, `docFromText(text): StoredValue` |
| `server/pack.ts` | one container for values with bytes (the link's batches, a journal chunk) | `pack(value, where?): Uint8Array`, `unpack(bytes): unknown` |
| `server/config.ts` | every setting, from the environment | `settingsFromEnv(env): ServerSettings` |
| `server/db/schema.ts` | the schema of 15.2 with migrations; the start check | `migrate(c, schema): Promise<SchemaState>`, `startCheck(c)`, `SCHEMA_VERSION`, `checkedIdent`, `VESSEL_STATE` |
| `server/db/pool.ts` | the four counted connections (lease, writer, reader, spare) | `class Db { use(purpose, fn); has; drop; close; open }` |
| `server/db/lease.ts` | the writer lease: advisory lock and fencing token | `class Lease { tryLock(); takeToken(expect?); renew(); sessionLost(); release(); token; held; stats }` |
| `server/db/store.ts` | `UniverseStorage` over Postgres: the single batch writer, the read side, partitions, retention | `class PgStore { open(); write(batch); flushNow(); resume(); stop(); read(); dropExpired(); durableSeq; stats }`, `LeaseLost`, `periodOf`, `StoreBatch` |
| `server/link/messages.ts` | the one message schema between roles | `ToShard`, `FromShard`, `IslandLine`, `ShardMetrics` |
| `server/link/port.ts` | a batch per send over a `MessagePort` | `portLink<In, Out>(port): LinkEnd` |
| `server/shard/core.ts` | the universe on real time, thread-free | `class ShardCore { receive(messages); pass(): Promise<number>; idle; onWake; time; storage }`, `ShardSettings`, `ShardDeps` |
| `server/shard/isolate.ts`, `entry.ts`, `host.ts` | the worker isolate, its way in from the one bundle, the process's side | `runIsolate()`, `ISOLATE_KIND`, `class ShardHost { start(); send(m, now?); flush(); terminate(); stats }` |
| `server/gate/identity.ts` | device-key identity and accounts | `verifyDeviceKey`, `proofBytes`, `class Accounts { verify(proof); create(callsign, publicKey, address, now, unlimited?) }` |
| `server/gate/gateway.ts` | sockets on the server half of the session layer | `class Gateway implements ServerHost { accept(ws, address); fromShard(m); flushForwarded(); endAll(); notice(); stats }` |
| `server/roles/game.ts` | ROLES=game | default `RoleModule`-shaped `{ kind: 'service', start(ctx) }` |

Settings (`server/config.ts`): `DATABASE_URL`, `GATE_PORT`, `LOBBY_EPOCH_TICK` (needed, no default: a role that
would guess refuses to start); `LOBBY_SCHEMA` (lobby), `RULES` (default), `RULES_FILE` (a rehearsal's rules
document, completed against the defaults; the library and its hash stay as they are), `DEFS_DIR`, `TILES_DIR`,
`TILE_STORE_MB` (256), `BATCH_MS` (250), `LEASE_RENEW_MS` (5000), `STANDBY_POLL_MS` (1000), `LINK_FLUSH_MS` (8),
`IDLE_HEARTBEAT_S` (5), `ISOLATE_HEAP_MB` (1024), `OPS_TOKEN`, `OPERATOR_SWITCH` (`on` on the stack only),
`ACCOUNTS_PER_ADDRESS_HOUR` (5).

Routes of `game`: `POST /api/account`; `GET /ops.json` (header `x-ops-token`; 404 without the token: the state,
the lease, the connections, the restore and the last drain with island hashes, the store's counters and commit
latency, the gateway, the link, the shard's pass times, memory, CPU, every island with its tick, hash, hold and
pilots); `POST /ops/fault/exit` (the operator's fault command: exit without draining; 403 with the switch off).

The local stack (deploy/local/launcher.ts, mine this sub-wave): the game role's environment, the gateway's port
47211 in the endpoint document, and THE CONTROL PORT 47212 (`state.control` in the state file): `POST /stop?name=`,
`/kill?name=`, `/start?name=`, `/status` with `x-stack-token`: the drain by control message, the death without
a word, the restart policy. `STACK_RULES_FILE` and `STACK_EPOCH_TICK` reach the game role. The role manifest
(deploy/roles/manifest.ts): `game` is `server/roles/game`; `gate`, `dir`, `sim`, `api`, `pub` are still the hello
stand-in; one import of `server/shard/entry` lets a worker thread of the bundle be a shard's isolate.

## 2. How to run and verify

```
npm run typecheck:paths -- server deploy tests/net/server tests/unit/server
node tools/dev/heavy.mjs --class=cpu -- npx vitest run tests/unit/server           # 1 passed, 1 expected fail (the request's case)
STACK_NAME=fsp-server-persistence NET=1 npm run stack -- -- npx vitest run tests/net/server/store.test.ts
STACK_RULES_FILE=tests/net/server/fixtures/rules-slice.json STACK_NAME=fsp-server-persistence NET=1 \
  npm run stack -- --fresh -- npx vitest run tests/net/server/slice.test.ts       # about 6 minutes; SLICE_ORBIT=1 adds the replay to orbit (RED, 12 minutes)
node tools/dev/check-stubs.mjs; node tools/dev/check-secrets.mjs
```

`npx vitest run tests/net/server` as a whole is NOT a valid run today: the slice needs `--fresh` and the rules
file, the store suite neither; run the two files as above. The slice writes its numbers to
`out/scratch/server-persistence/slice.json`. Logs: `data/stack/fsp-server-persistence/logs/game.log`.

## 3. Decisions, and where they depart from the architecture or the brief

1. **THE UNIVERSE AND ITS HOST ARE IN ONE ISOLATE.** `UniverseHost` takes a `Universe` object and calls it in
   process (claims, acceptances, fences, reports, at every control tick), so the directory's records and the
   islands are in the shard's worker isolate. The DIRECTORY ROLE on the main thread is what must be one per lobby
   and outlive nothing: the lease, the single writer, the read of a restart. Consequences, stated plainly: (a) a
   dead isolate takes the directory's records with it (today the process exits and the next one recovers from the
   store: the whole-universe crash, not the single-shard case of 15.4); (b) a second isolate or a second shard
   cannot be started over the same universe: `emigrate` / `immigrate` move an island between two hosts OVER ONE
   `Universe` object; (c) the split shape of 16.1 (`dir` and `sim-k` as processes) needs either a `Universe` a
   host can hold remotely, or the decision that `sim-1` holds the universe and `dir` is lease, writer and
   documents. Neither is this package's to decide.
2. **The gateway listens on a port of its own** (`GATE_PORT`): the entry's router has no upgrade hook (request
   platform-delivery-2).
3. **The batch writer runs on the main thread**, not in a database worker thread (15.3). Its work per
   transaction is building the statements and deflating the journal chunks; it is one class with one input
   (`write`) and one output (`onDurable`), so moving it behind a port is a small step, and the load rows decide
   whether it is needed.
4. **The link is flushed every 8 ms while anything waits**, not once per control tick (16.1): an input that
   waited a whole control tick on the main thread would lose 33 ms of its lead. A shard still sends one batch
   per pass.
5. **Messages for a session cross the link decoded-encodable, not encoded once.** The shard encodes them with the
   wire codec against the link's handle table; the gateway decodes and pushes each through the session
   (`ServerSession.push`), which encodes it again for the client's own table and budget. "Encoded once by the
   shard" needs an entry on `ServerSession` for a ready record with its class and key (src/net is ours): not built;
   the main thread's cost of it is not measured.
6. **Storage**: every document of the storage contract is TEXT (`directory_doc`, `vessel.doc`), because the
   contract wants numbers to the bit and `jsonb` keeps neither -0 nor a number's text; `vessel.dyn` is a table of
   its own (`vessel_dyn`) because the contract keeps a vessel's bytes whether or not its row stands; `island_jrnl`
   holds one deflated chunk per island and transaction; the retention rule keeps every partition an open island
   still needs (an island that coasts for hours has an old checkpoint: a flat two hours would drop its journal).
   The 15.2 columns of `vessel`, and `craft`, `clock`, `pad_slot`, are derived copies for SQL.
7. **A fault ends the process**: the isolate ending, the lease's token moving, the lease session lost, a writer
   fault. The platform's restart policy and the store do the rest. The Postgres-restart path of 15.4 (freeze,
   keep the batch, reconnect, take the lease with `expect`) has its parts (`Lease.takeToken(expect)`,
   `PgStore.resume`, the shard's `freeze: recovering` and `thaw`) and no wiring.
8. **The ground under every pad is held for the shard's life** (`ShardCore.holdPads`): the directory seats a
   waiting request when its turn comes, and a seat cannot wait for a tile. The terrain authority is one per
   isolate over the plain-file tile tree; the shard-wide store in shared memory over packs (10.5) is not built.
9. **A rehearsal's rule set is a file** (`RULES_FILE`), kept outside the library so that the library's hash is
   the client's.

## 4. Findings in other packages (requests filed)

- `docs/requests/universe-directory-12.md` (to the lead): (1) BLOCKING, the pad duties; (2) `HostMessages.take`
  never releases an `inputAck` while a store lags by a batch (the shard core tells its own, in the client's
  numbers, behind a `ToldGate`); (3) the latch of U16 runs during the hold after a restart, against 15.4's table.
- `docs/requests/platform-delivery-2.md` (to the lead): an upgrade hook on the entry's router.
- Not filed, seen once and not pinned down: when the resume window ends the session's `take` held no `clock`
  message (the first slice run stalled there: the client's clock stood at rate 0). The shard core now sends both
  clocks whenever they stand otherwise than last sent, which is right in any case.
- Nothing here depends on which body library is live (no body by name, no count, no root): a shard's isolate
  loads whatever `DEFS_DIR` holds; the slice names a fleet scenario's vehicle, site and pad.

## 5. The acceptance of the brief, row by row

| Row | State | What exists, where it ran |
|---|---|---|
| Idle, both levels, pinned image | NOT REACHED | The loop sleeps to the directory's earliest timer when nothing flies and nobody is connected, with a heartbeat batch every 5 s; no residency is released, there is no light level, nothing was measured |
| Cost projection | NOT REACHED | No `usage_hour` writer, no formula. Raw numbers of one flight: section 5.1 |
| Rollout during an ascent, a coast, a parked assembly | PARTLY, HOST STACK ONLY, NOT ON THE DEFAULT RULES | The slice: a drain and a restart during an ascent, one craft, combined shape: same island hash at the durable tick, the live clock where it stood, the island held until its client resumed, freeze 24 to 26 ms. Not the pinned image, no overlap of two processes (stop, then start), no coast, no assembly, no connection peak asserted (4 seen), and the throttle "where the client left it" holds only because the client resumed inside the latch and stated its levers again (universe-directory-12, item 3) |
| Two directory processes overlapping | PARTLY | `store.test.ts`: a second directory stays in standby while the first holds the lock; once the token moves the old writer writes nothing and keeps its batch; one hand-over, not 200 seeded |
| The stage move | NOT REACHED | No split shape |
| Combined: an isolate killed; the process killed in 200 kill points | NOT REACHED | `POST /ops/fault/exit` and the launcher's `kill` exist; no kill-point suite; a dead isolate ends the process |
| Postgres restarted under a live directory | NOT REACHED | The process exits and recovers; parts only (3.7) |
| Split: shard and directory killed | NOT REACHED | |
| Lane equivalence and migration | NOT REACHED | The shard runs `host.runAwaited` at the real-time lane; no trailing-lane executor |
| Decode sweep; restore from the dump | NOT REACHED | The dump role still has no schema knowledge; `meta.change_seq` is kept (a heartbeat does not move it) |
| Expiry with an injected wall clock | NOT REACHED | The directory's own timers run in the shard's passes |
| Memory rows | NOT REACHED | Host numbers only (5.1) |
| Load, combined; 500 clients, split | NOT REACHED | |
| The operator switch; WIN1252; the name; callsigns | PARTLY | `store.test.ts`: the start check refuses a WIN1252 database; a name outside Windows-1252 and every float read back to the bit. The switch gates the fault command (403 when off; not tested). Callsign uniqueness is `citext` (not tested) |
| No secret; client bundle; server/ imports nothing of deploy/ | PARTLY | `check-secrets` OK; server/ imports nothing of deploy/ (by reading; no test); the bundle boundary not tested |

### 5.1 Measured (host stack: Windows host Node 24, embedded Postgres 18, combined shape; never a pinned-image or deployed number)

| What | Value | Run |
|---|---|---|
| Drain: stop message to every island frozen and checkpointed | 23.9 ms | slice, short form, 04:05Z |
| Drain: the last batch durable after the freeze | 4.2 ms | same |
| Drain: stop message to process exit | 86 ms | same |
| Restart: process start to lease held and store read | 0.13 s (read 66 ms: 2 vessels, 1 island) | same |
| Restart: the isolate's restore (library, terrain, universe, host, the island's checkpoint) | 450 ms | same |
| Restart: process start to active | 1.92 s | same |
| Stop message to the new process active | 2.2 s (then the resume window of the rules, 30 s, holds the live clock) | same |
| Isolate start in process (library 0.07 s, terrain of the launch system 0.7 s, universe and pads 0.2 s) | 1.0 s; heap 50 MB, process 400 to 450 MB resident | probe, 04:04Z |
| Storage contract on Postgres | 12 of 12: the seeded hour's batches compared after every third, the directory restored from the store equal member by member; the fence, the kept batch, the partitions, the dump marker, the encoding | store.test.ts, 04:38Z |
| The same drain and restart, second run: freeze / flush / stop to exit | 26.0 ms / 3.6 ms / 87 ms | slice, 04:31Z |
| Restore / store read / stop message to active | 308 ms / 57 ms / 1.87 s | same |
| The client: first connection to online; resume after its network was back (the session layer's backoff) | 52 ms; 3.98 s | same |
| Inputs by T+75 s: sent / acknowledged / applied later than stamped | 1,488 / 1,486 / 8 | same |
| The reference flight (the script): inputs, orbit, CPU to compute | 8,990 inputs, 188 x 206 km at T+492 s, 5.4 s | same |
| Written by the process in the 40 s after its restart (30 s of resume window, then 30 s of powered flight with 15 inputs a second) | 142 transactions for 990 batches; 1,068 rows, 184 kB of values; journal 1,780 rows, 285 kB packed, 46.6 kB stored (deflate 6.1x: about 1.6 kB/s of powered flight); 1 checkpoint 3.8 kB | same |
| Batch commit latency | median 3.6 ms, p99 8.3 ms | same |
| The game process, one pilot under thrust | 408 MB resident (Windows working set, NOT a cgroup number); main heap 19.7 MB, isolate heap 28.3 MB; connections to Postgres 4 | same |
| The shard's pass | median 0.78 ms, p99 1.47 ms; 2.6 % of one core | same |
| Socket bytes to the one client | 185 kB in about 35 s online: 5.3 kB/s (the budget is 6) | same |
| Process CPU over its 45 s of life | 5.7 s user + 1.3 s system. NOT A PER-PLAYER NUMBER: it holds the start, the restore and the suite's own /ops.json polls (each asks the shard); the main thread's utilisation is not yet a metric | same |

**What these say about the two cost floors (nothing here is the pinned image or Railway; they are the reasons to
measure, not measurements of the floors):** (1) MEMORY: 0.4 GB resident with one island and the launch system's
pyramids is inside the 0.7 GB of the warm idle row and the 0.75 GB of the 5-player row, with little room: the
isolate's terrain authority is the bulk, and five players on three bodies were not tried. (2) CPU: the shard's
2.6 % of a core per thrusting island is fine for five; the MAIN THREAD is the unknown: every message for a session
is decoded and encoded again there (3.5), a batch is packed by the shard and unpacked there 27 times a second,
and the writer deflates there. The 0.15 vCPU of the 5-player row is at risk until that is measured and, if
needed, the frames are encoded once and the writer moved to its thread. (3) POSTGRES: the universe's state
documents (`look`, `mirror`, `hosted`) are UPDATEs at the transaction rate, about a dozen row versions a second
per burning island, in a table that is not partitioned: vacuum work on a 0.5 GB, 1 vCPU database, and the one
place where "nothing is rewritten in place" does not hold. Its cure is the universe's (review 2's leftover: the
derived mirror); the store can only keep the newest per transaction, which it does. (4) IDLE: an idle universe
writes one head row every 5 s and renews its lease every 5 s; nothing else was looked at.

## 6. WHAT IS LEFT, in the lead's order (a successor starts at the top)

WHERE THIS BUILDER DEPARTED FROM THE ORDER: nowhere in sequence; it did not get past (a), and (a) itself is short
of the lead's sentence in two points (the flight ends at T+75 s, not in orbit; the rules are not the default
ones). Of (b) only the tools exist (the operator's exit command, the launcher's `kill` and `start`).

0. Whatever of the newest STATE line is red.
1. (a) THE SLICE'S REST: FIRST the acknowledgements after a restart (the newest STATE line: 682 of 1,488 counted
   in one run of two; assert `client.ackedInputs` against `sent` in `slice.test.ts` once it is understood); the flight on the DEFAULT rules once universe-directory-12 item 1 is mended (remove the
   `it.fails` marker and the rules file); THE FLIGHT TO ORBIT, flown by a client that steers (netcode-client's
   `NetSession` with the generic ascent pilot), then the restart in orbit that `SLICE_ORBIT=1` already holds;
   a coast and a parked three-craft assembly as fixtures; `ResumedSeat.
   lastInputSeq` across a process restart (the client's sample number beside the batch: an extra of the store's
   transaction); the store suite and the slice in one `vitest run tests/net/server`.
2. THE WIRE: request server-persistence-1 (`resync`, protocol 7); the account's downstream bucket kept across
   reconnects (LEAD NOTE 2: `ServerConfig.budget` takes options, not state); a ready-record entry on
   `ServerSession` so that island frames are encoded once.
3. (b) CRASH AND RECOVERY ON THE HOST STACK: the kill-point harness over `/ops/fault/exit` and the launcher's
   `kill` (200 seeded points: during an ascent, a reservation, a claim commit, a dock); recovery of a dead
   isolate inside the process; the Postgres-restart wiring (3.7); the idle state with its two levels and its
   assertions; the trailing-lane executor against `scheduler.ts` with lane equivalence; the decode sweep at
   start; the dump's content and its restore.
4. (c) THE SPLIT AND LAUNCH SHAPES (after the lead's decision on 3.1): the stream link (the same batches behind a
   length prefix: `streamTransport`), `gate`, `dir`, `sim`, `api`, `pub` as roles; the API (recovery codes, rename,
   delete, bulk provisioning, the lobby list, `/packs.json`, the planning endpoint, the metrics text, the /ops
   page); the publisher with its budgets; `usage_hour` and the cost numbers; the admission cap.
5. (d) THE PINNED IMAGE (deploy/Dockerfile: the image has neither the library nor tiles today; the shard needs
   the pack source and the shared tile store of 10.5) and its rows; the load profile. No compose run was made by
   this builder and the Docker daemon was never started: the cap of the Docker VM (`.wslconfig`, a file outside
   the repository that an earlier session was refused) was neither needed nor touched, and is the user's to
   decide before the first compose row.

## 7. Known limits (beyond what is left)

- One isolate; one terrain authority per isolate over plain files; the tile-store cap is the provider's cache size.
- The link's handle table is never renewed (4 million strings is its end; an isolate restart renews it).
- `AccountLimits` are per account across sockets; the downstream budget is per socket (item 2 above).
- The socket bytes are recorded on the egress meter's route `sockets` without a budget of their own.
- Account creation's per-address limit is in memory (a restart forgets it).
- A session whose input the directory refuses (`beyondClock`, `fenced`) is told nothing; the refusal is counted
  and logged at most once a second.
- `materialise` builds a craft only for a row the directory seated on a pad; a stored row no host holds is not
  loaded (the host holds every vessel it paces by value, and restores those itself).
