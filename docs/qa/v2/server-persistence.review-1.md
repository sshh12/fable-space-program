# server-persistence, review 1: the server after six builders (889e11e5)

**IS WHAT EXISTS SOUND TO BUILD THE REST ON: YES, WITH CONDITIONS.** The shape is right and thin: one writer
behind a lease whose token every write path checks, batches that are whole or absent, answers held until their
batch is durable, a restore that came back exact after each of the fifteen process deaths of my own cases
(during the restore itself, inside the resume window, during a drain, while recovering from a lost database,
with two sessions of one account, with every commit slowed). The conditions are three, and the first is a
blocker for any deployment:

1. **A writer that WAITS is invisible to the server, and then the 250 ms bound does not exist** (finding 1,
   BLOCKER). I held one row lock for 8.6 s: the process stayed `active` and healthy, the pilot was sent 8.7 s of
   flight, was told nothing, and a kill then rolled all 8,675 ms back. The retention rule's own `DROP` waits the
   same way behind any reader's lock (a dump), with every batch queued behind it (finding 2).
2. **The door has one replayable key, one unauthenticated header under every limit, and no limit at all for a
   logged-in client** (findings 3, 4 and 9, MAJOR): a `renew:` proof seen once binds a stranger's device to the
   account for good; every per-address limit is as good as `X-Real-IP`, which any client writes when the
   process is reached directly; a request with a live session's token is bounded by nothing (2,425 of 2,425
   served at 400 a second, none counted against a budget).
3. **The cost floors are host numbers on a path that will not be deployed** (findings 5 and 6, MAJOR): the image
   holds neither the definitions nor a terrain source, and the CPU line leaves out the architecture's own
   derating (about 3 times at one worker), with which the row's 0.15 vCPU is missed on the row's own mix.

Nothing I found doubles a ship or lets a stranger into another's seat without something of the owner's
(finding 3 needs one captured request). Where a flight can be lost beyond the row: findings 1 and 2 only.
Sixteen findings: 1 blocker, 8 major, 7 minor.

Reviewed: `server/**`, `deploy/main.ts`, `deploy/roles/{http,manifest,types,log}.ts`, `deploy/local/launcher.ts`,
`deploy/Dockerfile`, the server half of `src/net/session`, `tests/net/server/**`, `tests/unit/server/**`, as
committed at 889e11e5; every file and line named below is of that commit. Builder 7 committed twice while I
worked (974afb23, a seeding step behind the operator switch; 278a6f25, the trailing-lane executor): neither is
reviewed here, and neither touches the store, the lease, the gateway, the identity or the publisher. I built
none of it.

## How this was checked

- **Unit command on an export of HEAD** (`git archive c77f94c8` into `out/scratch/review-server/head`, a junction
  for `data/tiles`; `node tools/dev/heavy.mjs --class=cpu -- npx vitest run tools/dev/boundaries.test.ts
  tests/unit/net tests/unit/server server`): **25 files, 271 passed, 1 skipped, 2 red, both the export's own**:
  `headSnapshot.test.ts` needs the repository (`git ls-files` in a tree without `.git`), and
  `tests/unit/net/transport.test.ts` "the stand-alone proxy process" starts
  `<repo>/node_modules/tsx/dist/cli.mjs`, which an export does not have. The two reds builder 6 left on the
  working tree (`replica.test.ts`, the shard's fate case) are GREEN on committed code. The boundary test is green.
- **Three stack runs** of my own cases (scratch; kept in `out/scratch/review-server/cases/`, and run from the
  export as `tests/net/review/{lib,door.test,kills.test,token.test}.ts`; the export and the stack's state
  directory were removed afterwards), each `STACK_NAME=fsp-review-server NET=1 npm run stack -- --fresh --rules=default -- npx vitest run --root
  out/scratch/review-server/head tests/net/review/<file>`, host stack, combined shape, one isolate. Run 1
  (12:13Z to 12:15Z, 10 of 10, server processes of 79d43292: `server/` as at 889e11e5): the door, the
  publisher, raw sockets, the stalled writer. Run 2 (12:21Z to 12:29Z, 7 of 7, server processes of 9958b158:
  889e11e5's `server/` with builder 7's seeding step): the kills. Run 3 (12:34Z, 1 of 1, 7020a526: with both
  of builder 7's commits): the token of a live session. What each read is in
  `out/scratch/review-server/door.json`, `kills.json` and `token.json` (not tracked); the numbers below are
  copied from them. The stack slot was held for one run at a time and nothing is left running.
- **One micro-benchmark** on the export (`tests/universe/review-server-census-bench.test.ts`, the universe's own
  `CensusBook` on the suites' fixture): the cost of a census build by the rows of its sphere.
- `node tools/dev/check-secrets.mjs`: OK (5 secrets against 2,793 files).
- **Eleven unit runs with one fault each** in the export's copy of `server/` (`out/scratch/review-server/
  mutate.mjs`; "The tests themselves", below).
- Two slips of mine: a scratch edit was made with a `node -e` whose text held a template literal, and the shell
  ran the words `lock table ... in access share mode` as a command (`lock: command not found`), nothing else;
  the line was then written with the editor. And the fault runs were started detached with `&` instead of as
  a tracked background command; they went through the gate, one at a time, like the others.

## Findings

### 1. BLOCKER. A stalled writer is not noticed: the clocks run, frames flow, nothing is durable, and a crash rolls back as long as the stall lasted

**What.** The batch writer has a path for a transaction that FAILS (`PgStore.commit`'s catch, `onFault`,
`recover` in `server/roles/game.ts:180`) and none for one that does not come back. Nothing bounds how long a
batch may wait: `server/db/pool.ts:47` opens every connection with a connect timeout only (no `statement_timeout`,
no `lock_timeout`, no `query_timeout`, no TCP keep-alive), `PgStore.commit` (`server/db/store.ts:358`) awaits the
transaction for ever, the shard is told `durable` only by `onDurable` (`game.ts:240`) and steps on regardless of
how far `durableSeq` is behind `writeSeq`, and `health()` is `state !== 'stopped'` (`game.ts:698`).

**Evidence (run 1, case `stall`).** A pilot under thrust; from a connection of my own
`begin; select token from lobby.lease where name = 'directory' for update;` held for 8,583 ms (the writer's
`select ... for share` of `store.ts:421` waits for it, as it would on any connection that neither answers nor
ends), then the process killed, the lock let go, the process started:

| | 0.5 s into the stall | 8.6 s into the stall |
|---|---|---|
| `state` / `/healthz` | `active` / 200 | `active` / 200 (every sample of 16) |
| `store.durableSeq` | 1534 | **1534** |
| batches waiting / `paused` | 13 / false | **276** / false |
| the island's tick | ...907096 | ...908061 (965 ticks on) |
| last frame the client was sent | ...907096 | **...908061** |
| `durable` tick the client was told | ...906988 | ...907020 |
| notices told to the pilot | 0 | **0** |

After the kill: restored at tick ...907020, exact, the pilot resumed with its seat: **8,675 ms of flight the
client had been sent were rolled back** (the row: at most 250 ms). An account asked for during the stall hung
until the kill. The log holds nothing of the stall: its events from the stall on are the next process's start.

**What it costs a player.** Whatever every pilot did while the writer waited: seconds here, as long as the wait
lasts in general (a launch, an orbit reached, a landing), lost at the next crash, or at the next DEPLOY: the
drain's `flushNow` waits on the same transaction (`game.ts:722`), the platform kills the process at the end of
its drain window, and that is a crash. If the writer comes back, nothing is lost, which is why no suite sees it.

**What makes a writer wait in production.** (a) Finding 2: the retention rule against the hourly dump. (b) A
connection whose peer went without a FIN (a platform move of the database's container): with no keep-alive the
client waits about a quarter of an hour when its last statement was never acknowledged, and for ever when it
was. (c) A volume that stalls on I/O. (d) An operator's
session holding a lock. None is a failure the existing recovery path hears of.

**Smallest cure.** A deadline on durability, not on the statement: when the oldest batch handed to the store is
older than a bound (2 s: the Postgres-restart row's own), treat it as `onFault` does: `recover('the writer did
not answer')`, which freezes the clocks, tells `recovering` and keeps the batches; the connection is dropped and
asked again. With it: `keepAlive: true` and a `statement_timeout`/`lock_timeout` on the writer and lease
sessions, `/healthz` and a trigger on `/ops` from the age of the oldest unwritten batch, and one log line.
The machinery exists; the case does not. A stack case like mine belongs in `pgrestart.test.ts`.

### 2. MAJOR. The retention rule's `DROP TABLE` runs on the writer's connection and waits behind any reader's lock; every batch waits behind it

**What.** `PgStore.dropExpired` (`server/db/store.ts:738`) runs inside `db.use('writer', ...)`: the one writer
connection, whose users take turns (`pool.ts:89`). `DROP TABLE` of a partition needs ACCESS EXCLUSIVE on it and
on its parent. `pg_dump` holds ACCESS SHARE on every table it dumps until it ends, and on the tables whose DATA
it leaves out as well (the job's `--exclude-table-data`, `deploy/roles/dump.ts:162`, still dumps their
definitions): `island_ckpt`, whose five-minute partitions are dropped
every few minutes while anybody flies, `island_jrnl`, `event_log`. The sweep runs once a minute while anything
was written (`game.ts:474`).

**Evidence (run 2, case `G`, the package's own `PgStore` on a scratch lobby of the stack's database).** A day
of `event_log` forty days old; a second connection holds `lock table ... event_log_20310101 in access share
mode` for 4 s; `dropExpired()` is called, then a batch is handed over and `flushNow()` asked:

| | while the reader held its lock (4 s) | after it let go |
|---|---|---|
| `dropExpired()` returned | no | yes: `event_log_20310101` |
| `durableSeq` (batch 3 handed over) | **2**, `paused` false, no fault | 3, **4,009 ms after it was handed over**, 5 ms after the release |

**What it costs.** For as long as a dump runs past the minute's sweep, nothing is durable and finding 1
applies. The dump does not exist yet (the hand-off: not begun), so no player has met this; its builder will,
the first time a dump takes longer than the gap to the next sweep (15 to 30 MB at 5 players is seconds; the
architecture's 150 to 300 MB at 50 is not).

**Smallest cure.** `set local lock_timeout = '250ms'` in the drop's transaction and try again at the next
sweep; or drop on the spare connection (it is fenced by the token like any write). Finding 1's deadline then
covers what is left.

### 3. MAJOR. A proof of the API is a constant sentence: seen once, it works for ever, and `renew:` hands over the account

**What.** Outside a session an account is proved by its device key's signature over `renew:<accountId>`,
`rename:<accountId>:<CALLSIGN>` or `delete:<accountId>` (`server/gate/identity.ts:225`, `:241`, `:269`;
`signedBy`, `:146`). No nonce, no time, no server name is in the sentence. The gateway's handshake is not like
this: the server's own 16-byte nonce is signed (`src/net/session/server.ts:421`, `:448`), and a resume needs the
token AND a fresh signature: sound.

**Evidence (run 1, case `replay`).** One signature of `renew:<id>` posted twice, 1.5 s apart, from two
addresses: **200 and 200**, two different recovery codes. The second code and a key the account never saw,
posted to `/api/recover`: 200. A client with that stranger's key then opened a session of the account
(`welcome`). The owner is told nothing; no route lists or revokes an account's device keys
(`credential.revoked_at` is read at `identity.ts:129` and written nowhere).

**What it costs a player.** Whoever sees one renew request (a proxy that ends TLS, a HAR file attached to a bug
report, a browser extension) owns the account's ships for good: each replay also kills the owner's own recovery
code. A `delete:` proof seen once deletes the account whenever its holder likes.

**Smallest cure.** Sign a sentence that ends: `renew:<accountId>:<serverId>:<unix minute>` accepted for two
minutes, or a nonce the API hands out (`GET /api/challenge`), or the token of a live session beside the
signature. And a route that lists and revokes device keys, since recovery ADDS a key and never retires one.

The recovery CODE itself is sound: 100 random bits, scrypt N = 2^15 (`identity.ts:86`; 99 ms of CPU an
attempt, measured), found by its hash under a unique index, rotated when it is used (a used code: 401). The one
constant salt is what lets the hash be the lookup key; with 100 bits of entropy a table is not a threat. What
is: finding 4.

### 4. MAJOR. Every per-address limit rests on one header that a client writes when the process is reached directly; behind it are a slow hash, the account table and the simulation's thread

**What.** `addressOf` (`server/roles/game.ts:93`) is `X-Real-IP` when the header is there, else the socket's
address. Nothing says who may set it (no trusted-proxy setting, no check that the peer is the edge), an IPv6
client is counted by its whole address (a /64 is one subscriber), and the entry's own `public` budget reads
another header (`deploy/roles/http.ts:36`: the FIRST `X-Forwarded-For` entry, which is the client's own text
whenever a proxy appends). Builder 6 says the first half in its known limits; what stands behind the header is
not said.

**Evidence (run 1, case `perAddress`, the default limits).**

| Sent | Answered |
|---|---|
| 7 accounts from the socket's own address | 201 x 5, then **429, 429** (the limit of five an hour holds) |
| 12 accounts, each with an `X-Real-IP` of its own | **201 x 12** |
| 1 account with `X-Forwarded-For` only | 429 (the game role does not read it) |
| 12 recovery codes from one address | 401 x 10, then 429, 429 |
| 12 recovery codes, each with a header of its own, one after another | 401 x 12; 94 to 116 ms each; **99 ms of process CPU an attempt** |
| 48 recovery codes at once, each with a header of its own | 401 x 48 in 1.50 s; 5.86 CPU-seconds: **3.9 vCPU while it lasted** (the four threads of the pool) |

`Accounts.recover` hashes the NEW code before it knows the old one is known (`identity.ts:204` to `:206`): two
slow hashes for every wrong guess. No log line was written for any of it (finding 13).

**What it costs.** With the header in the sender's hand: (a) CPU: the thread pool pegged around the clock by 40
requests a second; the anonymous API's byte budget never closes it (a 401's body is 42 bytes: over 20 million a
day fit in 1 GB). On a replica limited to 2 vCPU that is the limit, about $40 a month, and the isolate that steps the
islands shares it. (b) Disk: account creation is bounded by the same budget only: about 3 million accounts a
day at the pool's rate, each three rows and three index entries, against a 5 GB volume; a full volume stops the
writer. (c) The simulation's thread: finding 7. (d) The callsign space.

**What I could not check.** Whether Railway's edge overwrites a client's `X-Real-IP` (ARCHITECTURE 26 says it
"comes from Railway's edge"; platform-delivery measured that the origin SEES the client's address in it, not
what happens to one the client sent). One request against the deployed stage 0 settles it: send
`X-Real-IP: 10.1.2.3` and read which address the limit counted. The private network (the `shell` service, any
other service of the project) reaches the port directly whatever the edge does.

**Smallest cure.** A setting that names the trusted hop (on Railway: take the header only when the peer is the
edge's range; else the socket), the IPv6 prefix as the key, one address function for the entry and the roles,
and a bound that does not depend on the address at all: a concurrency cap on slow hashes (two at once, the rest
429) and a daily cap on accounts created. Hash the new code after the old one is found.

### 5. MAJOR. The pinned image cannot run `game`: it holds no definitions and no terrain source, and the memory floor was measured on the path that will not be deployed

**What.** `deploy/Dockerfile` copies the server bundle, the client build and `deploy/*.json`. The game role
reads `DEFS_DIR ?? 'data/defs'` and `TILES_DIR ?? 'data/tiles'` (`server/config.ts:122`); the isolate loads the
library from the first (`server/shard/isolate.ts:45`) and makes its terrain authority over a PLAIN-FILE tile
tree (`:60`, `createFsTileSource`). Neither directory is in the image, and `deploy/local/compose.yml` mounts
neither. The brief's shard-wide decoded-tile store over the pack source ("NO on-disk cache by default: Railway
bills page cache as memory") is, in the file's own header, "not built yet". The hand-off lists "one terrain
authority per isolate over plain files" among its known limits and "then the pinned image" as the last item of
what is left; it does not say that the image cannot start the role, or that this stands before every row that
names the image.

**What it costs the user.** The idle floor's largest line (`game` memory: 0.43 GB at the start of a rest, 0.23 GB
ten minutes in, "a Windows trim") is a Windows working set of a process that reads tiles from files. Deployed,
the tiles come either from files in the image (then their page cache is billed, up to the replica limit: 2 GB
is $20 a month, and the idle floor of $30 is passed at about 1.7 GB) or from the bucket (then the first Deploy
after a rest waits on ranged reads, which no number here covers). Until one of the two exists, no line of
either floor is a measurement of the thing that will be billed.

**Smallest cure.** Decide which (the brief decided: the pack source), build it before any other pinned-image
row, put the definitions in the image, and state in the hand-off's first lines that the image does not start
`game` today.

### 6. MAJOR. The five-player floor: "0.081 vCPU on the architecture's mix" is a lower bound on the host, and the row is missed once the architecture's own derating is applied

Line by line (hand-off 5.5; list prices):

| Line | What was measured | On what, how long | What the pinned image changes |
|---|---|---|---|
| `game` memory, idle: 0.43 GB ($4.3) | Windows working set at the start of a rest | `idle.test.ts`, spells of 60 s and 600 s | cgroup `memory.current`: no trim, page cache of whatever was read (finding 5), V8 heaps of two threads. The architecture asks for readings at 12 and 72 hours |
| `game` CPU, idle: 0.0005 vCPU | process CPU over 60 s (0.00026 over 600 s) | at rest, one isolate | little: the lease's renewal and a sample |
| Postgres, idle: $5.0 | NOT MEASURED; taken at its 0.5 GB limit | | bounded by the limit only if the limit is set (deployment) |
| `game` memory, five: 0.62 GB mean, 0.67 max ($6.2) | Windows working set | `mix.test.ts`, 1,803 s, both sites' pads held | as above; the row is 0.75 GB |
| `game` CPU, five: **0.081 vCPU ($1.6)** | process CPU, every thread | the same run | Railway's vCPU: platform-delivery's D7 measured a derating of **about 3 at one worker** (1.6 at eight); ARCHITECTURE 30 uses 2.5. 0.081 becomes **0.20 to 0.24: the row's 0.15 is missed**, and the line is $4 to $5 |
| Socket egress: 8.5 kB/s for five ($1.1) | bytes handed to `ws.send` (`gateway.ts:176`) | the same run | the meter cannot see framing: at 29 frames a second of 58 bytes, the WebSocket and TCP/IP headers are 42 bytes a frame, +72 % if Railway counts packets |
| Postgres, five: 0.23 GB, 0.012 vCPU ($2.5) | working sets of 13 Windows processes summed | the same run | a container's `memory.current` with the page cache of a 5 GB volume: at its limit ($5.2, which the table also states) |
| shell, volume: $3.25 | not this package's | | |

**Is 0.081 a fair reading of the row?** The ratio is the architecture's (0.75 integrated objects a client); the
flights are not. ARCHITECTURE 28.7's mix is bots that fly a real ascent with staging, circularise, warp, a share
that docks and re-enters, through the latency injector. This mix is 56 s of an ascent's script, replayed on a
loopback link, with each pilot then AWAY WITHOUT A CRAFT for 90 to 138 s: by time 3.12 of the five clients hold
no vessel at all (hand-off 5.5), nobody is on rails, nothing is ever in orbit (the census and the relevant set
are empty), no stage is shed in flight. It is the cheapest way to reach the ratio, and the hand-off's own
five-under-thrust figure rose from 0.194 to 0.251 when the near tier was sent. Say "a lower bound, host, not
derated", not "inside".

**Nothing asserts either row.** `five.test.ts` and `mix.test.ts` assert seats and acknowledgements; vCPU and
memory are printed. A change that doubled the CPU would leave every suite green.

**The first line to break as players grow from 5 to 20** (the per-pilot fit of 5.5: 0.034 vCPU before anybody,
0.041 a pilot under thrust, 0.020 coasting; memory 0.43 GB and 0.038 GB a player; host): it is `game` CPU, once
derated by 2.5 to 3. Twenty on the architecture's mix: 0.22 host vCPU, 0.55 to 0.66 on Railway, $11 to $13, with
memory about $12, sockets $4.5 to $7.7, Postgres $5, shell and volume $3.25: U + $5 of about **$41 to $46**.
On builder 4's mix (2.0 objects a client; 0.026 host vCPU a player) U + $5 is about $19 + $2.2 to $2.8 a
player: **past $50 at about 11 to 14 players**, CPU more than half of it. And before dollars, the one isolate:
2.1 % of a host core per thrusting pilot (builder 3) is about 6 % derated, so the 50 % step budget is eight
simultaneous ascents, under the cap of 20. Idle, the first line to break $30 is `game` memory as billed
(finding 5). These are derivations from host fits, each as soft as its inputs.

### 7. MAJOR at the object cap, MINOR today. A census build is O(rows of its sphere), runs on the thread that steps the islands, and is made once per distinct base an anonymous reader names

**What.** `Publisher` caches per `(sphere, since)` (`server/pub/publisher.ts:327`), up to 256 keys a second, and
admits anonymous requests up to four times the request budget (200 a second, `:309`). Each key is one `ask` of
the isolate, which answers `book.delta(soi, since) ?? book.snapshot(soi)` (`server/shard/core.ts:722`): a
base the book does not keep walks and sorts the sphere's rows twice and builds every entry.

**Evidence.** On the stack (run 1, `publisher`; two vessels): 180 requests a second for six seconds, a new base
each: 891 served, **891 documents built** (6 for the same rate on one document), process CPU 0.067 to 0.116
vCPU, the pilot's frames 29.4 a second throughout: harmless at this size. By size (the universe's own
`CensusBook`, this host):

| Rows of the sphere | One request with an unknown base, in the universe's thread | its encoding (main thread) | bytes | an honest delta |
|---|---|---|---|---|
| 200 | 0.33 ms | 0.48 ms | 16.7 kB | 0.04 ms |
| 2,000 | 2.3 ms | 2.1 ms | 172 kB | 0.18 ms |
| 10,000 | 12.6 ms | 10.2 ms | 828 kB | 0.95 ms |
| 50,000 (the lobby's cap) | **75 ms** | 52 ms | 4.07 MB | 10 ms |

**What it costs.** At 2,000 rows, 200 such requests a second are 460 ms a second of the simulation's thread; at
10,000 it cannot keep up. One address is stopped by its byte window (20 MB in ten minutes: a few hundred such
requests at 2,000 rows), so this is finding 4 again. And without any abuse: at the cap ONE honest snapshot a
second is a 75 ms pause of the stepping thread each time it is built.

**Smallest cure.** Answer an unknown base from the cached snapshot of the second (one build a second whatever
is asked); keep the per-sphere rows sorted between builds. The seam moves the build to the main thread, which
then pays it.

### 8. MAJOR for the row. "Clean" in the kill harness is less than the row says

Read: `tests/net/server/kill.test.ts`.
- **The bound it asserts is 300 ms, not 250** (`BATCH_TICKS + SLACK_TICKS`, `:71`, `:292`): the run of 11:25Z with
  a loss of 300 ms is "18 of 18 clean". The hand-off says in words that the row holds in 58 of 60 points; the
  suite is green either way.
- **No island's state is compared with anything outside the process.** "Each at the tick and hash the restore
  states" compares the restored island's id with the store's open islands (`:280`); the hash is compared only
  with itself two seconds later (`stands`, `:331`). `restoredInexact` is the universe's own word. Only the
  drain's suite (`slice.test.ts:211`) compares a restored hash with one taken before the stop.
- **A doubled craft cannot be seen**: "the claimed craft is there N times" counts rows of `craft`, whose id is a
  primary key. A vessel by value in two islands' checkpoints, or in a checkpoint and in `vessel_dyn`, is not
  looked for.
- **States it never kills in**: during the restore; inside the resume window (every kill follows an island
  that steps again); during a drain; while `recovering`; with the writer stalled; with two sessions of an
  account; while the shard rests; with an island on rails, a passive vessel's `dyn`, a stage shed inside the
  lost batch, or two pilots' islands.

My cases at the first six of those: "What my own cases showed", below. They compare what the harness does
not: the hash an island STOOD with against the hash the next restore states (B, twice), the drain's frozen
hash against the restore (C), and after every restart whether a vessel is a member of two islands or has a row
that names another island (none in fourteen restarts). They add no failure of the restore. Not looked for by
me either: a craft inside a checkpoint's bytes and in `vessel_dyn` at once (it needs the island codec).

### 9. MAJOR. The token of one live session is bounded by nothing at the publisher and the API

**What.** A request that carries the token of a session whose socket stands is "not anonymous": it skips the
request cap, the day's byte budget and the address window (`server/pub/publisher.ts:308`: every check is inside
`if (!session)`; `server/api/api.ts:89` likewise), and its bytes go to a route without a budget
(`documents.session`). The file's own header says these bytes "are bounded by the admission cap". They are
not: the cap bounds how many tokens there are, not what one of them asks for. An account is free.

**Evidence (run 3, `token.json`; a client online, not even seated).** Six seconds of 400 requests a second:

| Sent | Answered | The day's budget | Documents built |
|---|---|---|---|
| `live.json` WITH the token, a new address every request | **200 x 2,425** | +0 bytes (1.17 MB under `documents.session`) | 6 |
| the census WITH the token, a new base every request | **200 x 2,425** | +0 | **869** |
| `live.json` without a token, one address | 200 x 1,225, **429 x 1,200** | +589 kB | 6 |
| the same token 4.5 s after its socket closed | 200 x 1,200, 429 x 1,225 | +577 kB | 6 |

(The last row is sound: the token stops counting when the socket goes.)

**What it costs the user.** Egress with no ceiling but the link: at this universe's size a document is 480
bytes; at 2,000 rows a census snapshot is 172 kB before gzip, and 400 a second of it is tens of megabytes a
second at $0.05 a GB, from one logged-in tab. And finding 7's builds, 145 a second, on the simulation's thread.
"A scraper ... cannot run up the bill" (ARCHITECTURE 26) holds for strangers and not for an account.

**Smallest cure.** A budget per token: the request rate a client that obeys `pollAfterS` needs (a few a
second) and a byte window, 429 beyond; and finding 7's cure for the census.

### 10. MINOR. Sockets before the welcome are not bounded

`Gateway.accept` (`server/gate/gateway.ts:142`) takes every socket; the admission cap counts sessions
(`:282`). Run 1, `sockets`: 2,000 idle sockets from one process were all accepted, the resident set went from
417 to 460 MB at 1.5 s and 484 MB after, and the server closed them at 3.0 to 3.4 s (the loss timeout: sound).
About 25 to 35 kB a socket for three seconds: a sender that opens them faster than they lapse reaches the
replica's memory limit, and the process's death is the whole universe's restart. Cure: a cap on sockets that
have no welcome yet, in all and per address.

### 11. MINOR. The operator's door: no trace of a wrong token, no limit, no floor on the token, nothing ties the switch to the environment

`/ops`, `/ops.json`, `/metrics` and every `POST /ops/*` answer 404 with no body without the token, with a wrong
one, with the token in the query or as a bearer (run 1, `opsToken`: 15 of 15; 200 with it), and the three fault routes are
403 with the switch off (the package's `switch.test.ts`): sound. But: the comparison is `!==`
(`game.ts:538`); a refused attempt writes no log line and counts nowhere (my 15 refused requests: 0 lines);
`OPS_TOKEN` of one character is accepted (`config.ts:136`); and `OPERATOR_SWITCH=on` is honoured wherever it is
set: "never on production" is a habit of whoever writes the variables, not a refusal of the process. Cure: a
constant-time compare, a counter and one line a minute, a minimum length, and a refusal to start with the
switch on where the environment names itself production.

### 12. MINOR. Nothing asks the writer to flush now

ARCHITECTURE 15.1 has a destructive outcome between two owners flushed "immediately ... in their own
transaction (typically under 50 ms)" and the brief names "flush-now for destructive outcomes between two
owners". `PgStore.flushNow` exists and is called by the drain and the recovery only (`game.ts:206`, `:723`); no
message of the link lets a shard ask for it. Every transition rides the 250 ms timer; its answer waits for it
(`ToldGate`), so nothing is told early: this is latency, and no two-owner mechanics exist over the wire yet.
Also: `flushNow()` RESOLVES when the store is paused or its transaction failed (`store.ts:305`, `:359`, `:376`);
both callers check `durableSeq` or `paused` afterwards, the next caller must know to.

### 13. MINOR. The log says nothing of abuse or of a writer that waits

Run 1's game log: 13 lines, six event names (`start`, `db-checked`, `game-standby`, `listening`, `lease-held`,
`active`), across 70 failed recoveries, 5 limited creations, 15 refused operator requests, 2,000 sockets, six
malformed ones and an 8.6 s stall. The counters are on `/ops.json` (`accounts.recoverFailed`, `limited`,
`gateway.authFailed`); nobody is told to look. With no alert routed by decision, a line a minute while a
counter moves is the least an operator needs.

### 14. MINOR. Liveness: `renewed_at` is read by nobody, a hung isolate is healthy, a drain has no deadline of its own

- The lease's row is renewed every 5 s (`lease.ts:87`) and no standby ever reads `renewed_at`: take-over needs
  the old session GONE in Postgres' eyes. A holder whose connection is half-open keeps the lobby until the
  kernel notices. Safe (nobody writes twice); slow.
- The isolate's passes are not watched: an isolate that spins leaves `state` `active` and `/healthz` 200; only
  the documents' 5 s `ask` fails. The metrics arrive every second: their absence for five is a fault.
- `drain` awaits `frozen` and the flush with no bound (`game.ts:715`, `:722`); `deadlineMs` is logged only
  (`deploy/main.ts:84`). The platform's kill ends it, which is the crash path: safe.
- The start check reads encoding and locale; it does not read `fsync` or `synchronous_commit`, on which
  "durable" rests.

### 15. MINOR. Game knowledge and numbers in `server/` (rule 3)

No rule of the time model, docking or expiry is decided in `server/`: the directory decides, read end to end.
What is there: the list of commands an island executes (`core.ts:178`), `command: true` and
`radius: max(height, diameter) / 2` for every spawned vehicle (`:506`), the pad disc `blendRadius + 600` m
(`:312`), the ships list every 10 s (`:871`), `retryAfterMs: 15_000` told to a refused pilot
(`gateway.ts:285`), the callsign's shape and sixteen reserved words (`identity.ts:24`, `:32`). The creation and
recovery limits and the publisher's budgets are deployment settings, as 16.2 has them.

### 16. MINOR. Smaller things

- The welcome is told before its batch is durable (`core.ts:473`: `opened` is said at once; seats, commands and
  acknowledgements are held). My case D met it: a session welcomed 120 ms before a kill was refused its resume
  after it and made a new session; the seat was the account's either way. Stated here so that nobody builds on
  "a welcomed session exists".
- The admission cap counts sockets, not held seats: a pilot in grace is not in `byAccount`, so cap + (pilots
  in grace) can be in.
- One address can hold the publisher's request budget: there is no per-address REQUEST limit, the byte window
  lets about 100,000 `status.json` through, and above 200 a second every anonymous reader is refused.
- A `HEAD` is counted with its body's bytes (`publisher.ts:354`); the day's budgets count bodies without
  headers.
- `PgStore.recover` (the commit that was carried out and whose answer was lost) has no test of its own; on the
  stack it is reached only if a restart cuts a commit's answer. Read: it is right, and it is the only thing
  between a kept batch and a second copy of its journal rows (`island_jrnl` has no unique key).

## What my own cases showed (run 2, with the stall of run 1: fifteen process deaths, no failure of a restore)

| Case | What was done | What came back |
|---|---|---|
| **G** retention against a reader's lock | finding 2 | the writer waited 4,009 ms |
| **D** two sessions of one account | a second device of the account took the flight over; the process exited 120 ms later | exact restore, 125 ms behind the second session's last frame; one pilot, one craft; the first session stays `takenOver`; the second's resume was refused (its welcome was not durable) and it came back as a new session, aboard; its first sample was answered (told dropped while the island was held) |
| **C** exit during a drain | the operator's exit 0, 12 and 25 ms after the stop message | at 0 and 12 ms: the process died in `drain-start`, the client had `draining` and no `bye`; restored 142 and 208 ms behind the last frame. At 25 ms: `drain-frozen` was logged, `bye` was told, and **the restore is the frozen state to the tick and hash**, 0 ms lost, `lastInputSeq` 9 of 9 sent (7 had been acknowledged) |
| **B** kills during the restore and inside the resume window | a kill; a start; 2.5 s later a second kill; the next start killed while its state was `starting` (its log ends at `lease-held`); a start; 1.5 s later the operator's exit; a start | after the first restore the island stood, held, at tick ...905198 with hash `2c939b8a0049702f`; **the restore after the kill during the restore states that tick and that hash, and so does the one after the kill inside the resume window**; the live tick is ...905198 after each of the three (the clock did not advance while down); the lease's token 6, 8, 9 (7 was the killed start's); the pilot resumed with its seat and `lastInputSeq` 10, the last it had seen acknowledged |
| **F** a kill while `recovering` | Postgres stopped (`immediate`) for 7 s under a pilot in thrust; the process was `recovering` 35 ms later, had told the pilot so, and after 1.5 s (five attempts, twelve batches kept) was killed; Postgres back; a start | exact restore 233 ms behind the last frame, never before the tick told durable; `lastInputSeq` 126 = the last acknowledged (150 sent) |
| **E** every commit slowed by 400 ms, then five kills | a trigger on `store_head` sleeps 400 ms in every writer transaction (commit median 405 ms), so what is decided runs up to 650 ms ahead of what is written and most kills fall inside a commit; two ascents, and three with another account's spawn sent 150, 450 and 600 ms before the kill | in all five the newest sample the client had seen acknowledged IS the store's number for its session (236, 386, 1193, 1, 291: equal each time), and the `durable` tick it was told is at or behind the restored tick. The spawns sent 150 and 450 ms before: not answered, absent, answered with a sentence after the restart. The one sent 600 ms before: **answered before the kill, and whole in the store after it**. Nothing was told ahead of its commit. (The loss, 492 to 667 ms, is the trigger's.) |
| **stall** (run 1) | finding 1 | 8,675 ms rolled back |

Not followed: the `outage` table held no row after B's four restarts.

## The tests themselves: which stay green when the thing is broken

One fault at a time in the export's copy of `server/`, then the package's unit command (`npx vitest run
tests/unit/server tests/unit/net server`; unchanged it is the two reds of the export and nothing else):

| Fault | The unit command | What else would see it |
|---|---|---|
| control: the publisher's day budget never closes | **red** (`publisher.test.ts`) | |
| an input is acknowledged before its batch is durable (`core.ts:588` says it at once) | **red** (`shardCore.test.ts`, "NO SAMPLE IS SILENT") | |
| a SEAT is answered before its batch is durable (`core.ts:493`) | green: the rig makes every batch durable at once (`shardCore.test.ts:95`) | a kill that lands between the answer and its commit (the harness sends a spawn 0 to 500 ms before a third of its kills) |
| the batch writer does not check the lease's token | green: nothing of `server/db` runs without Postgres | the stack's `store.test.ts` (not run faulted by me) |
| the admission cap refuses nobody | green: `Gateway` has no unit test | the stack's `switch.test.ts` |
| the operator's routes take any token | green | `pub.test.ts:161` (a MISSING token is 404; no suite sends a wrong one) |
| a proof of the API verifies whatever was signed | green: the unit case tests `verifySignature`, not its use | `pub.test.ts:125`, `:151` |
| a kept batch is not trimmed after a commit whose answer was lost (`PgStore.recover`) | green | only a Postgres restart that cuts a commit's answer: no run reports `batchesTheDatabaseAlreadyHeld` above 0 |
| account creation is never limited per address | green | **nothing**: every stack suite is started with `STACK_GAME_ACCOUNTS_PER_ADDRESS_HOUR=1000`, and none asks for a sixth account |
| recovery attempts are never limited per address | green | **nothing** |

And by reading: the kill harness is green at 300 ms and compares no state (finding 8); `five.test.ts` and
`mix.test.ts` assert no cost (finding 6); `usage.test.ts`'s "ONE FORMULA" case multiplies the hand-off's three
numbers by the list prices (arithmetic, not a measurement); nothing stalls the writer (finding 1). The suites
that DO bite: the store suite's token and failed-transaction cases, the Postgres-restart suite's search for
overlapping journal chunks, the slice's restored hash against the drain's, the publisher's unit suite.

## What I checked and found sound

- **The fencing token is checked by every write path**: the batch (`store.ts:421`), each partition drop
  (`:771`), every account write (`game.ts:264`), the renewal (conditional on the token, `lease.ts:91`); the
  migrations run under the advisory lock before the token is taken. `takeToken` locks the row `for update`, the
  writers `for share`: a batch is committed before the token moves or refused after. No write path without it.
- **A batch is whole or absent**: one transaction for everything merged (`store.ts:405`), the head moved in it;
  the merge keeps the order of documents, removals and worldlines (read case by case).
- **The kept batches after a lost database** are trimmed by the store's head before they are written again
  (`store.ts:329`, called before every `resume`: `game.ts:203`); the Postgres-restart suite looks for
  overlapping journal chunks and finds none.
- **The retention rule never drops what a restore needs**: every island has a checkpoint from its first tick
  (`src/universe/host.ts:1573`, the empty island), so the journal's bound is always at or before its newest
  checkpoint. I expected an island that only coasts to lose its first rows after two hours; it cannot.
- **Written, then told**, for seats, commands and acknowledgements (`ToldGate`, `core.ts:493`, `:588`, `:990`),
  and for a drain: `bye` only after the last batch is durable (case C).
- **Identity at the gateway**: the server's nonce, the server's id and the build are what is signed; one Auth a
  socket; a resume needs token and signature; a take-over needs the key.
- **Malformed and oversized frames**: text 1003, 2 MB 1009, noise and empty frames `refused: malformed` (4000),
  silence closed at 3.0 s; the process and the isolate stood through all of it. Seventeen odd but well-formed
  messages from a seated pilot (a seat in a vessel that is not there, a second craft, another's craft
  abandoned, a clock that is not there, a jump to tick 0, a resync of another island, `plan`, `quick`): each
  answered with a sentence or dropped, the socket stood, the island stepped on; the codec refuses a relevant
  distance of 1e15, a warp index of 99 and control characters in a name, so a NUL cannot reach a `text` column
  and poison a batch. I did not find the next socket-closing path.
- **Paths**: twelve climbing or doubled paths against `shell` and `game`, sent raw: 404 each.
- **Secrets**: none of the operator's token, the database URL or password, a session token or a recovery code
  is in the game log, `/ops`, `/ops.json` or `/metrics` (looked for by value); `check-secrets` OK; errors
  returned to clients are sentences of the server's own. No e-mail or name of a person is stored or asked for.
- **Imports**: the boundary test is green; `server/` imports `src/core`, `src/sim`, `src/terrain`,
  `src/universe`, `src/net`, `pg`, `ws` and Node; nothing of `deploy/`.

## The structure for what comes (one `Universe` on the main thread behind a `DirectoryPort`, a mirror in workers)

**"One message schema between roles over MessagePort and over a length-prefixed stream"** is half real. Real:
`server/link/messages.ts` is the one schema and every batch crosses as bytes (`server/pack.ts` through
`server/link/port.ts`), one batch a pass from the shard and one per 8 ms from the process. A claim: no stream
carries it (nothing in `server/` opens a TCP link), and `gate`, `dir`, `sim`, `api` and `pub` are the hello
stand-in in `deploy/roles/manifest.ts`: `--shape=split` and `--shape=launch` run none of this package.

**What assumes one isolate and will change:**
- `server/shard/core.ts`, most of it: it holds `Universe`, `UniverseHost`, `HostMessages`, `ToldGate` and the
  census book together and calls the directory in process on every path (`open`, `lost`, `spawn`, `attach`,
  `command`, `time`, `document`, `state`, `freeze`). `inputRows` ties a client's input number to the
  directory's batch number read in the same call (`:586`); the acknowledgements wait on the same isolate's
  `durableSeq`.
- `server/link/messages.ts`: one link carries the gateway's messages (`open`, `client`, `lost`, `server`,
  `ack`, `seat`) and the directory's (`start` with the whole store, `batch`, `durable`, `freeze`, `thaw`, `ask`
  for documents). With the seam the second group stays on the main thread and a control-tick exchange takes
  its place.
- `server/shard/host.ts`: one `Worker`, started once, no second, no restart; its end is the process's
  (`game.ts:282`). `Gateway.linkRenewed` (`gateway.ts:138`) is called by nothing.
- `server/gate/gateway.ts`: one `toShard` and one handle table for "the" link: nothing routes a session to the
  worker that holds its island.
- `server/roles/game.ts`: `fromShard`'s `batch` is the store's only source; documents are asked of the isolate.

**What will not:** `server/db/**` (the store, the lease, the pool: they take batches from whoever makes them),
`server/pub/**` and `server/api/**` (they take a `DocumentSource` and plain values), `server/gate/identity.ts`,
`server/usage.ts`, `server/ops.ts`, `server/meter.ts`, `server/doc.ts`, `server/pack.ts`,
`server/shard/ground.ts`.

## What I could not check, and what must be looked at when it exists

- **The pinned image**: finding 5 first. Then `memory.current` at rest after 12 and 72 hours with the page
  cache named; the first Deploy after a rest on the deployed terrain path; SIGKILL and SIGTERM as signals;
  `RAILWAY_DEPLOYMENT_DRAINING_SECONDS` set to the 45 s of 15.4 (unset, `deploy/main.ts:126` reads zero and the
  platform's default decides: a deploy that kills at once is a crash, safe and 250 ms dearer each time);
  Postgres' container at its limit through a dump.
- **Railway's edge**: finding 4's one request; whether its egress line counts framing (compare
  `fsp_egress_bytes_total` with the usage figure over a day).
- **The dump against the retention rule** with a real `pg_dump` (finding 2), and the dump's own connection in
  the count of 12.
- **The split shape**: the token under two processes that both believe they hold it (the store suite does it
  with two stores in one process); a gateway that outlives its shard; the stream.
- **The load profile**: the main thread with the writer on it (5.2 ms a second at five), the publisher with 500
  readers at a universe that has rows, 2,000 sockets as real clients.
- **The universe at size**: every stack number here is of two to ten rows. Builder 7's seeding step (974afb23)
  now makes more: the publisher's suite and a kill range should be flown again on a few thousand.

## For the lead

**Decide:**
1. Finding 1's bound (I propose 2 s) and that a writer that waits is a `recovering`; with it finding 2's
   `lock_timeout`, before the dump's content is built.
2. Finding 3's sentence (a time window or a challenge), before any client ships its identity panel: the wire
   of the API changes, and netcode-client builds against section 0 of the hand-off.
3. Who may name a client's address (finding 4), and a budget per session token (finding 9): both are settings
   of 16.2 that do not exist.
4. The terrain source of the image (finding 5) as the first item of what is left, before more kill points:
   every row that names the image waits on it.
5. Whether the kill row's 250 ms is asserted at 250 (finding 8): the suite says clean at 300.

**Take to the user:**
- The two cost rows are not met and cannot be read yet. What can be said today: about $20 to $25 a month at
  five players FROM HOST NUMBERS, with the CPU line 2.5 to 3 times too low by the architecture's own derating
  and the memory line not measured as it is billed. The ceilings hold on these numbers with room; no number
  here is Railway's.
- What bounds the worst month is not the floors but the replica limits and the day budgets (ARCHITECTURE 29.2:
  about $140 with everything pegged), and two of those bounds are not there yet: a logged-in client's requests
  (finding 9) and whatever the per-address limits were meant to stop when the address is the sender's own word
  (finding 4). Neither should be open on the day the address of the game is public.
- Recovery codes work as promised (no e-mail, 100 bits, shown once); the proof beside them needs the change of
  finding 3 before accounts hold anything a player would miss.
