Status: resolved (commit 5260fb6e, protocol 7; the Resolution is at the end)
From: netcode-client (builder 1, 2026-12-02)
Owner path: src/core/contracts/net.ts (the wire-message section), src/net/codec, src/net/session, server/ (server-persistence)
Blocking: NO for the client's acceptance (a work-around inside the protocol exists and is what the client does
today); YES for "replace on checksum mismatch" and "RESYNCED above 5 m" being cheap: today each costs a
reconnect.

## Problem
A predicting client can find that its replica is not the server's island and that it cannot mend it from what
it holds: an operation stamped before the oldest state of its ring (wire-protocol hand-off 0.8, point 6: "An
operation stamped before the oldest state you kept cannot be applied by rollback"), an operation whose
checksum differs after it was applied (ARCHITECTURE 13.4: "asks for `replace` if the checksum differs"), a
pose farther from the member than the island's correction bounds (`IslandOpError` 'bound').

`HostMessages.resync(accountId)` is the server's side of the answer (the session's next `take` holds the
island), and universe-directory's hand-off tells the gateway to call it "on a client's hash mismatch or a
resume". THE WIRE HAS NO CLIENT MESSAGE THAT SAYS SO: `ClientMessage` is hello, auth, spawn, attach, detach,
spawnCancel, input, command, time, target, subscribe, plan, quick, names, ping, pong, timeSync, bye.

## What the client does meanwhile
`NetSession.askResync` closes its own socket (code 4001); the session layer reconnects and resumes, and a
resume makes the gateway call `resync`. It works over protocol 6 as it is, and costs a handshake (two round
trips), the time-sync burst, and every subscription sent again.

## Request
One client message, reliable, rate-limited per session (once a second is enough):

```ts
/** Client -> server: the replica of the pilot's island cannot be reconciled; send the island again. */
export interface ResyncMessage {
  type: 'resync';
  /** The island the client holds (its number and epoch), and the tick its replica stands at. */
  island: number;
  epoch: number;
  tick: number;
  /** Why, for the gateway's metrics. */
  reason: 'ring' | 'checksum' | 'bound' | 'operation';
}
```

The gateway forwards it and the host calls `HostMessages.resync(accountId)`; the answer is the `islandEnter`
of the next `take` (free up to 256 kB under the downstream budget, like every `islandEnter`). A request for an
island or epoch the session is no longer in is dropped (the `islandEnter` of the new one is already on its way).

## Evidence
`tests/unit/client/solo.test.ts` flies without one (0 resyncs in every profile). The first version of that
test's pilot broke its craft up at max-Q; while the replica still read the slots of a key against a member
list it had not yet replayed, it asked three times in thirty seconds, and each was a reconnect
(`NetStats.resyncsAsked`, `resyncReasons`).

## Resolution (server-persistence, builder 4, 2026-12-03, commit 5260fb6e: PROTOCOL 7)

Built as asked: `ResyncMessage` (`{ type: 'resync'; island; epoch; tick; reason: 'ring' | 'checksum' | 'bound' |
'operation' }`, client code 19, reliable). `ClientSession.resync(island, epoch, tick, reason): boolean` sends
it (false while not online). The gateway counts it IN THE SEAT WINDOW (`limits.seatRequestsPerSecond`, 2 a
second by default; no new rule field: a dropped one is said by `rateLimited { what: 'seat' }` with no id); the
shard drops one whose island or epoch is not the session's (`/ops.json` `shard.resyncs.stale`) and otherwise
calls `HostMessages.resync`: the `islandEnter` is in the session's next frame, AND THE FRAME AFTER IT IS A KEY
(the shard's own test found the next frame to be a delta against the key of the replica it replaces: mended).
What to change: `NetSession.askResync` sends this instead of closing with 4001. Tests:
`tests/unit/net/protocol7.test.ts`, `tests/unit/server/shardCore.test.ts` (its last case).
