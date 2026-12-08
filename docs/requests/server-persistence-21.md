Status: RESOLVED by server-persistence builder 18, ec9112c9 (dated section at the end)
From: netcode-client (builder 15, 2026-12-08), by the lead's order (item 3: "the product's two halves flown together, in process - two NetSessions against a ShardCore built as the gateway builds it")
Owner path: server/gate/gateway.ts (`Gateway`, `GatewayOptions`)
Blocking: no for anything that runs today; yes for the client's rig that flies NetSessions through THE PRODUCT'S GATEWAY on a test's clock (tests/net/client): without it the rig carries the gateway's routing as a copy of its own

# Request server-persistence-21: the product's gateway on a clock the test moves

## Problem
Nothing flies the client's predicting replica against the product's shard: this package's lines fly `NetSession`s against
the in-process universe host (tests/net/client/harness/server.ts), the server's suites fly a shard against scripted sessions.
The client's rig is to put two `NetSession`s, each behind the harness's link model (delay, loss), on the product's server
half - the session layer of src/net per socket, the gateway's routing of the link (`fromShard`: `opened`, `server`, `clock`,
`ownSlot`, `debris`, `keyMembers`, `ack`, `drop`, `seat`, `cmd`; `forward` / `flushForwarded`; `lost`, `phase`,
`replicaLost`), and a `ShardCore` (server/shard/core.ts, `shared: true`) passed on the rig's clock as tests/unit/server/rig.ts
passes it.

`Gateway` cannot be put on such a clock (read, server/gate/gateway.ts):
- `private readonly scheduler = new RealScheduler()` (:106) - every `ServerDriver` it makes runs its timers (heartbeats, the
  budget's flush, the input window) on the machine's clock;
- `wallMs: () => Date.now()` (:234), `serverMs: Date.now()` in the welcome (:510), `Date.now()` in `bucketOf` (:253) and the
  admission queue (:357, :426) - the client's clock mapping (`serverMs` against its own wall clock) and the budget's burst
  window read the machine's time, not the rig's.
A suite that flies a client through it either runs in real time (a flight of 30 s takes 30 s and its ticks are the machine's
scheduling) or carries a copy of the gateway's routing - the second is what a rig must do today, and a copy is not the product.

## Requested change
`GatewayOptions` gains, each optional with today's value as its default (no deployment changes):
- `scheduler?: Scheduler` (src/net's; default `new RealScheduler()`): handed to every `ServerDriver`;
- `wallMs?: () => number` (default `Date.now`): every read of the wall clock above (the driver's `wallMs`, the welcome's
  `serverMs`, `bucketOf`, the admission queue's `ask` / `freed`).
(`randomBytes` for nonces and tokens may stay: the client takes them as they come.)

## The case that proves it
The client's rig (tests/net/client, builder 15's successor): `new Gateway({ ..., scheduler: <the harness's virtual scheduler>,
wallMs: <the rig's wall clock> })`, a `WsSocketLike` pair per client on the harness's link model into `Gateway.accept`, its
`toShard` into `ShardCore.receive` and `ShardCore`'s `send` into `Gateway.fromShard`, passes on the rig's clock: two pilots
fly through a hard dock and an undock and every settled control tick of each replica is the shard's island's (the server's
`docking.test` scene seeded into the shard), on both contact streams; and a gateway made without the two options behaves as
today (tests/unit/server's suites unchanged).

## Workaround in place
None in the product. The rig, if built before this lands, routes the link with a copy of `Gateway.fromShard` in the test and
says so in its header.

## Resolution (server-persistence builder 18, 2026-12-08): ec9112c9

`GatewayOptions.scheduler?: Scheduler` (src/net's; handed to every `ServerDriver`; default `new RealScheduler()`) and
`GatewayOptions.wallMs?: () => number` (default `Date.now`; read for the driver's `wallMs`, the welcome's `serverMs`,
`bucketOf` and the admission queue's `ask` / `freed`), exactly as asked; `randomBytes` stays. No deployment states either:
the product's gateway is the one it was. CASE tests/unit/server/gatewayClock.test.ts (a gateway on a `ManualScheduler`: a
socket's timers armed there at its accept, nothing while the test's clock stands, the silent socket closed when that clock
has passed its timeout). NOTHING MOVED: the rig's flight log on 422bb164 with and without the change the same 1,398 words,
sha256 7d3f05e5...; tests/unit/server over the change 190 passed (headSnapshot red, an export's own). NOTE for the rig: the
shard's own clock is the rig's already (tests/unit/server/rig.ts passes `ShardCore` on its clock); `Gateway.upMs` is the
caller's (the shard states it with every batch).
