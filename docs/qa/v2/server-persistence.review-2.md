# server-persistence, review 2: commit c5ea09fc - NOT READY for the five-player case

Independent review of `server/`, `src/net`, their tests, the stack scripts and the deploy descriptions, read at
the fixed commit **c5ea09fc** (an export of it; later commits were not read). The question: is this server
ready to be put on the internet, first for five players on a small hosted plan, later in front of a front-page
spike. Reviewer: one agent, no sub-agents, no anchor on the lead's or the builders' opinion (the hand-off was
used as a map only).

**The verdict rests on three things, each enough alone:**

1. **One message from any anonymous account ends the server process, as often as it is sent** (finding 1,
   CONFIRMED on the product's own isolate): a `spawn` whose site is named `constructor`.
2. **The server cannot be started on the hosting that is described** (finding 2): the image holds neither the
   definitions where the role reads them nor any terrain source, the runbook does not set the one setting the
   role refuses to start without, and `game` has never run in the image.
3. **Every per-address limit of the door counts the platform's edge, not the player** (finding 3, CONFIRMED):
   five accounts an hour for the whole deployment, sixteen sockets in a handshake for the whole deployment. Five
   friends fit only if nobody mistypes; one script shuts registration for everybody.

Findings 4 to 6 (a refused resume leaves a ship burning with nobody aboard, no operator's view in production,
a backup that follows no plan and was never restored) would each cost a player or the owner in the first week.

## How this was checked

Read first: the gateway, identity, admission, address, config, the session layer's server half, driver, sender,
inputs, limits, framing and the client codecs, the shard core's session and message paths, ground, isolate,
host, the directory's half, the store, lease, pool, schema, dump, the game role whole, the API, the planning
thread, the publisher and its budgets, the program entry, the HTTP helpers, the egress meter, the Dockerfile and
its ignore file, the Railway runbook, both capacity documents, ARCHITECTURE 13, 15, 25 to 30 as far as they state
intent, requests 23 to 26.

Then probes: test files of my own in an export of c5ea09fc under `out/scratch/server-persistence-review-2/`
(git-ignored; the files and their logs are in its `probes/`). Each case states what a server on the internet
must do; a case that fails is a finding. **Seven gated commands of the eight allowed** (`heavy.mjs --class=cpu`),
none looped, the longest 30 s of run time; no stack, no Docker, nothing deployed, nothing outside this machine
contacted, no secret read (`.env` was not opened).

| Probe file (gated command) | Cases | Result |
|---|---|---|
| probe1 `zzReview2.probe.test.ts` (1) | CONTROL, P1 x4, P1b, P2, P3, P4, P5 | 8 failed (findings 1, 2, 3, 9), 2 passed (the control; P3 ownership) |
| probe2 `zzReview2b.probe.test.ts` (2) | P6, P7, P8, P9, P10, P11 | P6 to P10 failed (findings 1, 3, 7, 8, 9); P11 timed out: MY PROBE'S FAULT, no finding (see "sound") |
| probe3 `zzReview2c.probe.test.ts` (3) | P12: `ShardHost` + the real isolate, real library, baked tiles | failed: the isolate said `fatal` (finding 1) |
| probe4 `zzReview2d.probe.test.ts` (4) | P13a, P13b | both failed (finding 4) |
| probe5 `zzReview2e.probe.test.ts` (5, 6, 7) | P14, P14b on a PostgreSQL 18.6 of the probe's own | failed (findings 6, 10). Commands 5 and 6 did not reach the product: the cluster would not start (first `postgres.exe` run directly, then a port inside a Windows exclusion range); the third ran |

Housekeeping, said because the machine is shared: I started one `du` over `data/tiles` by mistake and stopped it
(my own task) after two minutes; the probe's Postgres (port 47391, its directory under my scratch) was stopped
and removed by the probe. The permission system refused nothing.

## Findings, ranked by what they would cost a player or the owner

### 1. BLOCKER. One `spawn` request that names a key of `Object.prototype` throws inside the shard's pass; a pass that throws is the process's exit. CONFIRMED

**What is wrong.** The library's tables (`defs.sites`, `defs.vehicles`, `defs.bodies`) are plain objects
(`src/core/defs/loader.ts:151`), the shard indexes them with strings a client sent, and nothing between a
session's message and the simulation's thread contains a throw.

**Where.**
- `server/shard/core.ts:339-340` `padGround`: `const site = this.deps.defs.sites[siteId]; if (site && this.frames.base(site.bodyId).hasTerrain)`:
  for `siteId = "constructor"` the "site" is the function `Object`, its `bodyId` is undefined, `base(undefined)` is undefined.
  Reached from `:367` `awaitGround` <- `:792` (case `spawn`).
- `server/shard/core.ts:401-407` `padDisc`: `defs.vehicles["constructor"]` is truthy on a real site, and `placeStart` is called with it. Reached from `:421` <- `:793`.
- The same lookups, harmless today: `server/shard/core.ts:683-684` (`spawn`), `server/shard/directory.ts:831` (`padSites` of a `subscribe`), `server/shard/directory.ts:911` (`GET /census/constructor`, ANONYMOUS, is answered 200 with an empty snapshot of a sphere that does not exist instead of 404).
- No containment: `server/shard/core.ts:1210-1213` (the pass carries the inbox out with no `try`), `:868-877` (`carryOut` case `client`), `server/shard/isolate.ts:104-126` (the loop's one `catch` says `fatal` and the loop is over), `server/roles/game.ts:511-513` (`fatal` -> `die`), `:169-174` (`process.exit(1)` after 50 ms, no drain).
- Nothing upstream looks at the names: `src/net/session/server.ts:596-602` checks the seat rate and a repeated id, `server/gate/gateway.ts:409-415, 466-477` forward the message as it came.

**Evidence.**
- P1 (the shard's core on the unit rig): sites `constructor`, `__proto__`, `toString`, `hasOwnProperty`, each:
  `TypeError: Cannot read properties of undefined (reading 'hasTerrain') at ShardCore.padGround (server/shard/core.ts:340:46) at Object.pads (core.ts:499) at ShardGround.siteIn (ground.ts:144) at ShardCore.awaitGround (core.ts:367) at ShardCore.client (core.ts:792) at ShardCore.carryOut (core.ts:875)`.
  The control (`no-such-site`) is refused with `"No such site: no-such-site"` and the pass goes on.
- P1b: the real site `ka-lae` with the vehicle `constructor`: `TypeError: Cannot read properties of undefined (reading 'filter') at buildVehicle (src/sim/vessel/assemble.ts:305) ... at ShardCore.padDisc (core.ts:407) at ShardCore.awaitPadSurface (core.ts:421) at ShardCore.client (core.ts:793)`.
- P6 (the REAL `Gateway` and `ServerDriver`, a welcomed session): `forwarded to the shard: [{"type":"spawn","reqId":1,"request":{"vehicleId":"constructor","site":"__proto__","pad":"toString",...}}]; socket closed: null`.
- **P12 (the product's own isolate: `ShardHost` -> worker -> `entry.ts` -> `runIsolate`, the real library, the baked tiles of this machine):**
  `the isolate said ready after 2001 ms` / `before the spawn, a question is answered` / `after the spawn the isolate said fatal: Cannot read properties of undefined (reading 'hasTerrain') ... core.ts:340:45` / `after the spawn, a question is NOT ANSWERED in 5 s; the worker thread still stands (it passes no more: its loop ended)`; the isolate's own log line `"event":"isolate-fatal"`.
  What the game role does with `fatal` is the three lines named above and was read, not run.

**What it costs.** Any account (an account is free) ends the process with one 40-byte message: every pilot
loses the socket and up to a batch of flight, the platform restarts the process, the restore runs, and the same
account sends it again. One client in a loop is a server that is never up.

**Smallest fix.** (a) One helper for every lookup by a name that came over the wire (`Object.hasOwn(table, id) ? table[id] : undefined`),
or build the library's tables without a prototype in the loader; (b) in `ShardCore.carryOut` case `client`, carry each
client message out inside a `try` that answers that request refused (or closes that session) and logs once: a
session's message must never be the process's end, whatever the next such bug is; (c) a fuzz case over the
names of `spawn`, `attach`, `subscribe.padSites` and `/census/<soi>` with the keys of `Object.prototype`.

### 2. BLOCKER. The server cannot be started on the hosting described, and has never run in its image. READ (one part CONFIRMED)

**What is wrong.** The image, the runbook and the role's settings do not meet.

**Where and the exact reading.**
- `deploy/Dockerfile:45-49` copies `/out/server`, `/out/client` and `deploy/*.json` into the image and nothing else; its own comment (`:9`): "Baked data is NOT in the image". `WORKDIR /app`.
- `server/config.ts:223-224`: `DEFS_DIR` defaults to `data/defs`, `TILES_DIR` to `data/tiles` (relative: `/app/data/...`, which the image does not have). The isolate reads both as plain directories (`server/shard/isolate.ts:89-91`); `:6-7`: "the shard-wide store in shared memory over the pack source (10.5) is not built yet". The planning thread reads `DEFS_DIR` too (`server/roles/game.ts:581`).
- `deploy/railway/provision.mjs:154-164` sets on `game`: `ROLES`, `PORT`, `DATABASE_URL`, the drain seconds, `ADMISSION_CAP`, the mirror and the packs bucket. NOT `LOBBY_EPOCH_TICK` (`server/config.ts:215`: needed, no default), `DEFS_DIR`, `TILES_DIR`, `OPS_TOKEN`, `TRUSTED_PROXIES`.
- `deploy/README.md:17` and `deploy/roles/manifest.ts:5` still describe `game` as "the hello stand-in"; `gate`, `dir`, `sim`, `api`, `pub` ARE the hello stand-in (`manifest.ts:27-31`).
- The builders' own hand-off says the same of the image ("THE PINNED IMAGE CANNOT START `game` TODAY"), under a heading of builder 7; at c5ea09fc the Dockerfile and the runbook are still so.

**Evidence.** P4: `settingsFromEnv(<the variables provision.mjs sets>) -> "LOBBY_EPOCH_TICK is needed"`; with it added:
`{"defsDir":"data/defs","tilesDir":"data/tiles","opsToken":null,"trustedProxies":0,"accountsPerAddressHour":5,"socketsBeforeWelcomePerAddress":16,"apiPerAddressBytes":2000000}`.
The rest is the reading above; nothing of `game` was run in the image by me or, by the documents, by anybody.

**What it costs.** There is no five-player server until this is built: every number of the persistence and cost
promises is a number of a Windows development host with an embedded Postgres on a local disk.

**Smallest fix.** Copy `data/defs` into the image and point `DEFS_DIR` at it (the client build already carries a
copy at `/app/client/defs`); decide stage 0's terrain source (a volume holding the tile tree of the launch
bodies - 163 MB resident by the builders' `five.json` - or the pack source of 10.5) and say which; add the
missing variables to the runbook; then run the stack suites (`tests/net/server`: kill, pgrestart, stall, five)
ONCE against the image in the compose form before anything else is claimed of it.

### 3. BLOCKER for the spike, MAJOR for five. Every per-address limit is counted on the platform's edge. CONFIRMED

**What is wrong.** `TRUSTED_PROXIES` defaults to none and the runbook does not set it, so behind Railway's edge
every player has the edge's address: the limits meant for one abuser bind the whole world, and one abuser can
spend them for everybody.

**Where.** `server/address.ts:92-100` (`clientAddress`: the header is believed only from a configured proxy),
`server/config.ts:243-249` (the defaults: 16 sockets before a welcome per address, 5 accounts and 10 recovery
attempts an hour per address, none trusted), `server/roles/game.ts:105`, `server/gate/gateway.ts:177-189`,
`server/gate/identity.ts:259` (the count is taken before the insert: a callsign that is taken spends one of the
five), `server/config.ts:269-270, 276-277` (anonymous documents 20 MB and anonymous API 2 MB per address in ten
minutes).

**Evidence.** P5: six players at six addresses behind one edge address ->
`keys the limits are counted on: ["100.64.0.3" x6] -> create answers: [null,null,null,null,null,3595]` (the sixth
waits 3,595 s). P9: `16 silent sockets accepted from the edge's key; the next player's upgrade is REFUSED 503`
(a socket that says nothing stands 10 s: 1.6 sockets a second keep the door shut).

**What it costs.** Five players: five accounts in the first hour and not one more (a retry after "that callsign
is taken" is one more). Anybody: five account requests an hour close registration, sixteen silent sockets every
ten seconds close the door. The other way round is not safe either: the capacity document's line "the origin
sees the client's address ... the per-address limit works" was measured for the shell's meter, which believes
the first `X-Forwarded-For` entry from anyone (`deploy/roles/http.ts:36-43`); whether the edge REPLACES a
client-sent `X-Real-IP` is measured nowhere (`server/address.ts:9-11` says so itself).

**Smallest fix.** One request against the deployed stage that sends its own `X-Real-IP` and `X-Forwarded-For`
and records the peer address and what arrives; `TRUSTED_PROXIES` in the runbook from that; a role that refuses
to start where the environment names itself production and no proxy is trusted unless that is stated.

### 4. MAJOR. A resume that the shard refuses has already ended the account's standing session, and the shard is told that session is "over": the pilot's ship flies on, attended, with no socket. CONFIRMED

**What is wrong.** `Gateway.open` (`server/gate/gateway.ts:332-352`) takes the standing session over and tells the
shard `lost` with `over: true` BEFORE the shard has said whether the resume's token is the account's session
(`server/shard/core.ts:642-645` refuses it). `over: true` means "another session has the account"
(`server/shard/directory.ts:622`: `if (over) return;` - no `socketLost`), and there is none.

**Evidence.** P13a (the real gateway): tab A flies; tab B of the same account resumes with a token of a session
that ended (a second device or tab whose socket dropped before A logged in) ->
`told the shard: [{"t":"lost","session":1,"over":true},{"t":"open","session":2,...,"resume":true}]`;
`tab A: closed {"code":4002,"reason":"taken over"}; tab B: closed {"code":4000,"reason":"resume"}; sessions online at the gateway: 0`.
P13b (the shard, after exactly those words, Ann under full thrust): `the shard answered the resume {"ok":false,"text":"The session ended."}; sessions the shard holds: 0; the pilot 20 s later: {"accountId":"acc-1","connected":true,...}; her island: 20.4 s flown with no socket, held false, pilots [{"accountId":"acc-1","connected":true}]`.

**What it costs.** A player with two tabs loses both sockets and the ship burns on with nobody: no loss is
declared, no latch, no grace, no hold (U16), until that account connects again.

**Smallest fix.** The gateway asks the shard first (`open` with `resume: true` changes nothing at the gateway
until `opened` is ok; the take-over of the standing session happens on that answer), or the shard answers a
refused resume by declaring nothing and the gateway leaves the standing session alone.

### 5. MAJOR. In production the operator is blind, and "healthy" means only "not exited". READ

**What is wrong.** (a) The runbook sets no `OPS_TOKEN`, so `/ops`, `/ops.json` and `/metrics` answer 404
(`server/config.ts:193-200`, `server/roles/game.ts:756-760`); no alert is routed (a decision), so the thresholds
the architecture says a human reads on `/ops` are read by nobody. (b) `health` is `ok` in every state but
`stopped` (`server/roles/game.ts:1004`; `deploy/main.ts:99-104` shows the public nothing else): a lobby the decode
sweep keeps `closed`, or frozen `recovering` for an hour, is healthy to the platform. A new build that can never
become active passes its health check in standby and the old process is told to stop 1.4 s later (the capacity
document's own measurement): nothing gates a rollout on "can serve". (c) The entry has no
`uncaughtException` / `unhandledRejection` handler (`deploy/main.ts`): a throw on the main thread (for one,
`server/db/store.ts:335`, "batches are numbered without gaps", inside the link's message handler) ends the process
with a raw stack on stderr and no event in the structured log.

**What it costs.** The first incident is understood from seven days of log lines, if somebody looks.

**Smallest fix.** A sealed `OPS_TOKEN` in the runbook; the role's state and how long it has stood in it in
`/healthz`'s body (and unhealthy when `closed`, which no restart cures and no deploy should replace a serving
process with); two handlers in the entry that log one line and exit.

### 6. MAJOR. The backup that is deployed follows no plan of the schema, and no lobby's copy was ever restored and started. CONFIRMED in part, READ

**What is wrong.** `server/db/dump.ts` states what a dump of a lobby selects (the schema-qualified marker, the
exclusion of the journal and checkpoint PARTITIONS, the restore's order) and is imported by its own test alone;
the job that is deployed, `deploy/roles/dump.ts`, asks `to_regclass('meta')` and `from meta` on a connection with
the default search path (`:147-150`) and excludes `island_jrnl`, `island_ckpt`, `usage_hour` by unqualified
parent names (`:31, :162`), in a database whose tables are `lobby.*`.

**Evidence.** P14b, PostgreSQL 18.6, the product's `migrate`: `to_regclass('meta') on the job's connection: null
(null = "dump-no-marker": no skip rule); to_regclass('lobby.meta'): "lobby.meta"; the lobby's change marker stands at 3`.
So the job dumps at every due run whether or not anything changed; that its exclusions match nothing in `lobby`
is read from pg_dump's pattern rules, not run (this host has no `pg_dump`). The mechanics have a compose case of
platform-delivery's (`tests/unit/platform/compose.stack.test.ts:124-147`: the image's dump role, `pg_restore`, one
row of a table in `public` read back; not run by me); a LOBBY's copy restored into an empty database and `game`
started on it is in no run I could find, and the hand-off says the restore tool is not built.

**What it costs.** The row "loss of the database volume: at most about one hour" rests on a copy nobody has
read back. What is in it are the players' device keys and ships.

**Smallest fix.** `deploy/roles/dump.ts` calls `dumpPlan(schema)`; one restore in the compose form, then
`game` started on it, as a kept case.

### 7. MAJOR. A string the client chose counts as a live session's token. CONFIRMED

**What is wrong.** A resume sets `conn.token` to the client's `hello.resume.session` and `conn.open` to true at once
(`server/gate/gateway.ts:399-407` with `:343-348`); `liveToken` and `accountOfToken` (`:388-397`) then say yes until the
shard's refusal arrives a pass later. The publisher and the API put a bearer that is "live" outside the anonymous
day budget, the per-address window and the 429 at four times the request budget (`server/pub/publisher.ts:334-359`,
`server/api/api.ts:111-133`), with a rate per TOKEN.

**Evidence.** P7: `liveToken(chosen) after the resume's auth and before the shard's answer: true (account 0b1e...02); after the shard refused: false`.

**What it costs.** One free account mints a fresh token with every resume attempt (each with its own burst of
20 document requests and 10 API requests): the sentence "a scraper ... cannot run up the bill" (ARCHITECTURE 26)
does not hold against it, and the publisher's thread is the gateway's.

**Smallest fix.** Keep the claimed token apart until `opened` is ok (or `liveToken` requires `pending === null`);
count the token rate per ACCOUNT.

### 8. MAJOR for the bill. A `resync` is answered with the island whole, twice a second, outside the downstream budget. CONFIRMED (the shard's part), READ (the budget's)

**Where.** `src/net/session/server.ts:574-579` (a `resync` shares the seat window: 2 a second), `server/shard/core.ts:843-856`,
`src/net/session/budget.ts:563` (`cost: info.islandEnter ? Math.max(0, record.length - this.enterFree) : ...`), 256 kB free
(`src/core/contracts/net.ts:938`).

**Evidence.** P10: `10 resync requests in 5 s -> 10 islandEnter messages, 78080 bytes (15616 B/s for an island of ONE craft)`;
charged by the line above: 0 bytes. The budget's side was not driven by the probe.

**What it costs.** 15.6 kB/s uncharged for one craft, beside the session's own 6 kB/s; it scales with the island
(a station of ten such craft: 156 kB/s per client). ARCHITECTURE 29.2's "sockets bounded by the admission cap
times 6 kB/s. Worst month about $40 of egress" is not a bound.

**Smallest fix.** A window of its own for `resync` (one in five seconds, a burst of two), and an enter that
answers a resync charged in full.

### 9. MAJOR over weeks, MINOR today. State that grows without bound. CONFIRMED (two), READ (the rest)

- `padDiscs` (`server/shard/core.ts:397-410`) keeps an entry for every `(vehicle, site, pad)` triple a spawn named, valid or not.
  P2: `200 spawn requests with made-up names -> padDiscs grew by 200 entries (72400 bytes of keys); refusals said 200`.
  At the seat rate one session adds 172,800 entries a day in the isolate, whose heap limit (1,024 MB) is the process's exit.
- Per account, never released: the gateway's rate windows (`server/gate/gateway.ts:257-261`; P8: `60 accounts connected and left; sockets now 0 ...; rate-window sets kept: 60`), the shard's `hostSeqs` and `hostCmds` (`server/shard/core.ts:277-279`, up to 300 entries each; `lost` at `:663-674` deletes neither).
- In the store: `vessel_removed` (every id ever removed, debris included; read whole at every start, `server/db/store.ts:929`), `session_input` (a row per account for ever, read whole at every start, `:908`), `account` / `credential` / `recovery` (the universe's 90-day account expiry deletes nothing here: a callsign is never free again), `outage`.
- The journal's partitions are kept back to the newest checkpoint of the OLDEST open island (`server/db/store.ts:860-866`): one island that stays open without stepping pins every island's journal, on a 5 GB volume, and the trigger that watches the database's size is on `/ops` (finding 5).

**Smallest fix.** Do not cache a `null` disc; drop an account's maps with its last socket; a tombstone horizon
(the ids' counter already guarantees an id is never issued twice); delete `session_input` and the identity rows
with the account's expiry; journal retention per island.

### 10. MEDIUM. The writer's first batch into a new period waits behind any reader's lock on the parent table; past 500 ms every clock freezes until the reader ends. CONFIRMED

**Where.** `server/db/store.ts:501-507`: the partition is made inside the batch's transaction with
`create table ... partition of`, which takes ACCESS EXCLUSIVE on the parent; a dump holds ACCESS SHARE on every
table for as long as it runs (so does the role's own `read` on the reader connection, `:913-978`, in the worker shape).
Review 1's finding 2 moved the retention's `DROP` off the writer; the `CREATE` stayed.

**Evidence.** P14, the product's `PgStore` and `Lease` on PostgreSQL 18.6, a second connection holding
`lock table lobby.island_jrnl in access share mode`: `batch 2 (the SAME period) durable after 58 ms`;
`batch 3 (A NEW PERIOD) NOT in 4 s (the oldest batch has been unwritten for 4001 ms; the game role freezes every clock at 500 ms; faults [])`;
`the writer's session meanwhile: [{"query":"create table if not exists island_jrnl_2031010111 partition of island_jrnl ...","wait_event_type":"Lock","mode":"AccessExclusiveLock","granted":false}]`;
`after the reader let go, batch 3 durable after 21 ms`.

**What it costs.** Nothing while a dump takes seconds. The dump starts at minute 7 (`provision.mjs:147`), the
checkpoints' period is five minutes: from the day a dump runs past minute 10, every pilot is frozen and told
"the server is waiting for its database" once an hour for the rest of the dump; with finding 6 the dump carries
the journal and grows with play.

**Smallest fix.** Make the next period's partitions ahead of time on the spare connection (as the drops are
made, with a lock timeout), or create the table apart and `ATTACH PARTITION` (SHARE UPDATE EXCLUSIVE).

### 11. MEDIUM. The handshake is an unmetered way to Postgres, on the one connection every account write also uses, with no timeout. READ

`server/gate/identity.ts:216-228`: every `auth` of any socket is one query on `spare`; `server/db/pool.ts:92-100` queues
users of a connection without bound and no statement has a timeout; account creation, recovery, rename, delete
(`server/roles/game.ts:367-383`) and the retention's drops (`server/db/store.ts:854`) run there too. Nothing counts
connection attempts or failed proofs per address (only the sockets that stand before a welcome, finding 3; the
log's one line a minute). One statement that waits on `spare` (a lock on the lease's row is review 1's own case)
stops every login until the handshake timeout, and the durability watch does not see it. Fix: a
`statement_timeout` on `spare` and `reader`, an attempts-per-address window at the upgrade, and the account's
keys cached for the life of a queue place (a waiting client proves itself every 5 s).

### 12. MEDIUM. A journal written by another build is replayed by this one, and nothing compares versions at a restore. READ

`island_ckpt.codec_version`, `.defs_hash` and `vessel_dyn`'s are written (`server/db/store.ts:696-699, 742-748`) and
never read back (`:938, :941-942` select neither); `island_jrnl` carries no build or codec at all. The decode sweep
refuses bytes that do not decode; a tail that decodes and replays to another state is accepted and named
`restoredInexact`. A rollout is safe only through a clean drain (no tail); a drain that passes its deadline exits
"as after a crash" (`server/roles/game.ts:1029-1033`) and the NEW build then replays the old build's tail. Request
server-persistence-23 asks for the refusal and is open. Fix: the build id in the journal chunk; a tail of another
build is not replayed (restore at the checkpoint, say what was lost).

### 13. MINOR, each. Smaller things

- **Two answers to "whose address is this"** with opposite trust: `deploy/roles/http.ts:36-43` (first `X-Forwarded-For`
  entry, from anyone) for the shell's and the entry's budgets, `server/address.ts` (the proxy's `X-Real-IP`, from a
  named proxy) for the game's. If the edge appends to a client's `X-Forwarded-For`, the mirror's 300 MB per
  address is the sender's to reset. READ.
- **Names**: ARCHITECTURE 25 promises "reserved words and a word list on the server"; there is a reserved list
  only (`server/gate/identity.ts:32, 249`), and a craft's name is any 64 bytes without control characters. Both are
  in the public feed. READ.
- **The census of `constructor`** and its eleven siblings is a 200 (finding 1's class). READ.
- **WebSocket control frames are outside the upstream bucket** (it counts data messages): a peer that READS its
  pongs can make the main thread answer pings at the speed of its uplink. Not measured. READ.
- **A wall clock that steps forward while the process runs** is not an outage (only the gap across a restart
  is, `src/universe/universe.ts:189-199`): the expiry sweep would take what the step passed. Retention is days;
  the platform's clock is not mine to doubt. READ.
- **The planning thread** has no time limit on one computation (`server/api/planThread.ts`): one request that does
  not end stops planning for everybody (the game goes on; clients plan locally). READ.
- **The session's token is stored in the clear** in `session_input.session` and so in every dump; alone it resumes
  nothing (the device key signs a fresh nonce), but it is the API's bearer while its socket stands. READ.

## What breaks first under the spike, and at about how many players

In the order it would happen, with what each number rests on:

1. **As provisioned: nothing starts** (finding 2). Zero players.
2. **With the image mended and nothing else: the door, at the sixth player.** Five accounts an hour per edge
   address (P5, measured on the code; how many addresses the edge presents is not measured). The seventeenth
   socket in a handshake at one moment is refused (P9). The anonymous API's 2 MB per address in ten minutes is
   about fifty pack lists (my estimate of 40 kB each from 216 presigned URLs; not measured): the fifty-first
   page load in ten minutes gets no terrain.
3. **With the addresses right: player 21 queues, by design** (`ADMISSION_CAP` 20). The queue remembers 500
   accounts and each waiting client proves itself again every 5 s through a full handshake and a query
   (`server/gate/admission.ts`, finding 11). 256 sockets may stand before a welcome; at two round trips a handshake
   that is roughly 1,000 handshakes a second, so on the order of 5,000 waiting clients before upgrades are
   refused at random and a place lapses after three missed turns (15 s): from there the visible queue is a
   lottery. Derived from the settings; nothing of it is measured.
4. **Inside the cap, the one isolate.** By the builders' host figure (2.4 % of a core per thrusting pilot,
   hand-off) and the architecture's own derating of a Railway vCPU (2.5 to 3 times), about 14 to 16 pilots
   under thrust fill the thread; a front-page crowd launches at once. An estimate of estimates: no run in the
   image, no load programme flown.
5. **The anonymous documents' 2 GB a day** is spent in about an hour of a full menu at the publisher's own
   request budget if `live.json` is 10 kB packed (its size was not measured); from then every reader without a
   session is refused until 00:00 UTC.
6. **"One very large lobby" is not built.** One shard, one isolate ("more than one worker is not built",
   `server/config.ts:55-61`); the split roles are stand-ins (`manifest.ts:27-31`); the cap is 20.

Before any of these, finding 1 ends it for everybody at the first curious visitor.

## Claims of the capacity and cost documents with no measurement behind them

Measured and in the repository: the hello skeleton's idle cost on Railway, the Postgres template's facts (18.6,
the initdb flags, `ALTER SYSTEM`), the deploy overlap's timing, a Postgres restart under the hello role, the
bucket and CDN facts (`docs/capacity/2026-11-12-platform.md`, which says of itself that its server roles are the
stand-in and every figure "a floor for the real `game`, not its measurement").

Not measured, or measured as something other than the sentence says:

| Claim | Where | What is behind it |
|---|---|---|
| About $30 idle and $50 at five players (`U + $5`) | ARCHITECTURE 29.2, 30 | the hello skeleton only; the real `game` never ran on the platform or in the image |
| `game` 0.4-0.75 GB and at most 0.15 vCPU at five players; idle at most 0.7 GB and 0.02 vCPU | 29.2 | host runs (`five`, `mix`, `idle` suites; their records are git-ignored under `out/scratch`); a Windows working set, not a cgroup's `memory.current`; the hand-off itself calls the row missed once derated |
| "At a kill a player loses at most a quarter of a second of flight in 99 of 100 batches; the largest seen 263 ms" | `docs/capacity/2026-12-08-persistence.md` | true of the development host with an embedded Postgres on a local disk (the records exist on this machine: 60 kill points, 0 failures, re-run at most 200 ms; I read three of the summaries). Nothing of a volume's commit times; 60 of the row's 200 points; 263 is over the row's 250; the sources are not in the repository |
| "Crash: at most 250 ms of flight lost per island at every stage" | 29.2 | as above; and finding 10 is a wait the 250 ms does not cover |
| Islands back within 60 s at 5,000 integrated vessels | 29.2 | nothing found |
| Rollout: frozen under 40 s plus the resume window; nothing lost | 29.2 | the overlap was timed with the stand-in; the drain itself on the host only |
| Loss of the volume: at most about an hour | 29.2 | no lobby's copy was ever restored and started (finding 6) |
| "The origin sees the client's address ...: the per-address limit works" | platform document, section 5 | true of the shell's meter; false of the game role as configured (finding 3) |
| Sockets bounded by the cap times 6 kB/s; worst month about $40 of egress | 29.2 | not a bound (findings 7, 8) |
| A scraper "cannot run up the bill" | 26 | not against finding 7 |
| One gateway vCPU 250-500 connections; main thread's limit 150-300 players; 0.0055 vCPU a player; cap 20 is about $53 | 29.2 | marked assumed or derived there; no programme of 28.7 was flown |
| Public documents: 50 requests a second, 429 beyond 200 | 29.2 | marked assumed |
| ARCHITECTURE 27's `deploy/stage.mjs status --push` | 27 | the file does not exist at c5ea09fc |

## The code as a thing to keep

- **`server/roles/game.ts` is one 1,080-line closure**: the role's state machine, the lost-database recovery, the
  durability watch, the isolate watch, the takeover, every operator route and the Prometheus text live in
  `start(ctx)` and share a dozen `let`s (`state`, `frozen`, `recovery`, `takeover`, `onFrozen`). `frozen` is the
  drain's and the recovery's; `recovery.stall` switches the meaning of `recover`. This is where a new engineer
  breaks the persistence promise. It was grown by bolting on (each block's comment names the review finding it
  answers), not adjusted in place.
- **Built and off, or read and not built**: `ISLAND_WORKERS=1` with `server/shard/split.ts`, `seam.ts`,
  `link/exchange.ts` (about 60 kB, off by default, the whole "worker dies, directory lives" path);
  `IDLE_LEVEL=light` (read, not built); the trailing lane (no rule set states a `lagCap`); `GATE_PORT`;
  `WITHHOLD_POSES` and `COMPACT_OUTCOMES` off in `config.ts` against the lead's stated word (its own comment);
  five roles of the manifest that are stand-ins; schema tables nothing writes (`plan`, `rules`, `report`,
  `craft.design`, `clock.members`, `island_ckpt.terrain_levels`).
- **Said twice, differently**: the client's address (finding 13); the dump (finding 6); the byte budgets
  (`deploy/roles/egress.ts` and `server/pub/budget.ts`, which explains why); the cluster's start check
  (`server/db/schema.ts:158`, `deploy/roles/hello.ts:42-48`, `deploy/roles/pgsettings.ts:49`); the definitions' directory
  (the image's `/app/client/defs`, the role's `data/defs`).
- **What a new engineer would get wrong**: that a throw in a pass is fatal by design (finding 1 is that, met by a
  stranger); that `over: true` is a promise that another session stands (finding 4); that `health.ok` says
  nothing; that the proofs of persistence are opt-in or stack suites run by hand whose records are git-ignored;
  that comments are a history ("until builder 8 ...") and the present rule must be dug out of them.

## Looked at and found sound

- **Decoding**: `ws` refuses a frame over 64 kB before buffering and has no compression; the upstream bucket
  (16 kB/s, 60 frames a second) is taken before a byte is decoded; at most 256 messages a frame and 128 input
  samples; strict UTF-8; ids are printable ASCII of at most 128 bytes, names 64 bytes without control
  characters; floats finite and ranged; a decode never throws and a refused frame closes that socket only
  (`src/net/session/driver.ts:309-337` contains every entry). READ; the builders' fuzz suite was not run by me.
- **The session layer's bounds**: a window per kind of message per account (handed on across reconnects), eight
  messages and ten seconds before a welcome, stamps bounded on the server's clock, a slow reader closed at
  1 MB or 10 s (`terminate`, no close handshake). A ping flood from a peer that does not read is ended by `ws`
  8.23's own bound (`maxPendingAutoPongs` 60): my probe P11 expected a buffer to grow, the server had ended the
  socket, and the probe hung waiting for a drain. No finding; not run again.
- **Identity**: ECDSA P-256 over a fresh 16-byte nonce with the server id and the build; the token is 144 random
  bits and says nothing; a resume needs the token AND the signature; the API's proofs end with a server nonce
  that is spent once and lapses in two minutes (bounded at 20,000); the recovery code is 100 bits behind scrypt
  with a bounded queue; every statement is parameterised and the schema's name is held to an identifier.
- **Ownership**: P3 passed. A second account's `attach` to the first's craft: `{"ok":false,"reason":"Not a craft of this account with a command part"}`; its `abandon` of that craft: refused, the owner unchanged. Inputs and commands address the pilot's own seat by construction (`server/shard/core.ts:720-726, 762-770`).
- **The single writer**: an advisory lock held by the lease session keeps a second process in standby; every
  write transaction (batches, account writes, drops) reads the lease's token under a share lock and stops when
  it moved; batches are numbered without gaps, a transaction is whole, the head is checked under `for update`,
  a commit whose answer was lost is passed over by `recover()` before anything is written again; `fsync` or
  `synchronous_commit` off is refused at the start; a writer that waits freezes the clocks at 500 ms (seen in
  P14). READ, with P14's control lines.
- **What the kill suites assert**: `tests/net/server/kill.test.ts` (the process killed at a seeded instant on the
  host stack) holds the restore to a replay of the store made outside the process, by tick and hash, the loss
  to 250 ms, acknowledged inputs kept, a transition whole or absent; `killAnyBatch.test.ts` (opt-in, the
  reference store, one scene of three stagings) asserts no throw, no refused birth, nothing inexact, no orphan,
  and NOT that the state equals the one that was killed. Neither kills Postgres, kills inside a drain, a sweep
  or a migration, runs in the image, or has a second isolate; a dock and a claim between two islands are named
  as absent by the suite itself.
- **The drain's order** (freeze, the last batch durable, the sessions told, the lease released) with a deadline
  of its own.
- **Secrets**: `.env` is untracked, ignored and in no commit; the client build reads no environment; the
  operator's token is compared in constant time, has a floor of 16 characters, and the switch is refused in an
  environment named production; no log line or client-facing error I read carries a credential (the database
  URL is an argument of `pg_dump`, visible inside its own container only).
- **Expiry a player can see**: every ship record carries its date, rule and reason, the rules travel in the
  `rules` message, removed ships are listed with why. READ at the contract; the rules themselves are the
  universe's and were not reviewed.
- **The publisher**: one build a second, the stretch of `pollAfterS`, the census at one build a pass.

## Not looked at

`src/universe` and `src/sim` beyond the entry points a client's message reaches (so: whether an island's input
paths can throw on values the codec admits - with finding 1's missing containment that is the next place to
look); the downstream budget's internals; the client half of the session layer; the island and census
encoders in detail; the worker shape (`ISLAND_WORKERS=1`) beyond its entry points; the shell, the packs mirror
and the bucket's delivery; the Modal jobs; the launcher beyond how it starts Postgres; the seeding and migrate
commands of the operator's switch; whether a hostile plan request ends. NOT RUN: the builders' unit and stack
suites (their state at c5ea09fc is unverified by me), anything in the image or in Docker, any load.
