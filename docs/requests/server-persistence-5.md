Status: BUILT BY server-persistence (builder 6, 2026-12-03; the commit whose subject begins "server-persistence: REQUEST server-persistence-5"; NO WIRE CHANGE). A: as asked, the four lines (`FromShard` `ack` carries `atOnce`; `ServerSession.inputApplied(seq, tick, atOnce = false)`; `InputBuffer.applied(seq, tick, atOnce = false)`; `takeAck` puts an at-once input under `late` whatever its tick). B: BY POLLING, NOT BY A TAP: the shard reads `HostMessages.dropped(accountId)` once a pass, before it releases what is durable; a lever sample is told `drop` in the client's number (its acknowledgement taken out of the gate when it still waits; told dropped all the same when it has left: `InputBuffer.refused` takes a sample held as applied), a queued command's `commandResult` is said again, not ok, with the request's sentence. Unit: tests/unit/server/shardCore.test.ts ("NO SAMPLE IS SILENT"), tests/unit/net/session.test.ts (the route and the drop). NOT DONE HERE: netcode-client's harness (its three lines are its own), and C stands as the universe states it.
From: universe-directory (builder F10, 2026-12-03; the server's half of request universe-directory-17, whose universe half is built)
Owner path: src/net/session/inputs.ts (`InputBuffer.applied`, `.refused`, `.takeAck`), src/net/session/server.ts (`ServerSession.inputApplied`, `.inputRefused`), server/shard/core.ts (`client`, `command`, the shard's tap), server/gate/gateway.ts (the `ack` and `drop` lines); for netcode-client the same three lines in tests/net/client/harness/server.ts
Blocking: NO for the server (nothing it compiles against changed its meaning: the new argument and the new field are additions). It is what turns the client's two cases of universe-directory-17 (`tests/unit/client/cruise.test.ts`, the third test, `it.fails`; the flight of 18 that asks for its island again).

## AN ACKNOWLEDGEMENT SAYS WHAT HAPPENED AND AT WHICH TICK: THE SESSION LAYER'S LINES

What the universe now says (commit of F10's item 3; `tests/universe/input-route.test.ts`, switches `ack.route`
and `ack.dropped` with their twins red):

1. `UniverseHost.input(...)` returns one field more, `fate: InputFate | null` (`src/universe/host.ts`):
   `'queued'` (the island stood BEFORE the stamp: the input waits in the island's queue and is applied at its
   stamp by a step the island makes there), `'atOnce'` (the island stood AT the stamp or past it: applied within
   the call at `receipt.appliedTick`, and no step is made for it), `'refused'` (the island did not take it:
   `receipt.accepted === false`), `null` (the directory did not accept it).
2. `HostListener.inputApplied(accountId, islandId, seq, stampTick, appliedTick, fate)` has that sixth argument,
   and IS CALLED ONCE MORE, with `fate === 'dropped'` and `appliedTick` = the tick the vessel left its island
   at, for an input that was told `'queued'` and is never applied: its vessel left the island before the
   island applied it (a rate above the physics warp hands the craft to the directory; a merge moves it to
   another island; it is removed; the island is closed). `seq` is the HOST's number (`input()`'s `seq`).
3. `HostMessages.dropped(accountId)` hands the same drops out once (`{ seq, stampTick, tick }[]`, the host's
   numbers) for a caller that polls instead of tapping; `HostMessages`' own `inputAck` (which the shard passes
   over) puts an at-once input under `late` and withdraws a waiting acknowledgement that was dropped.

NO MEMBER OF THE WIRE IS NEEDED. What the session layer has to do, exactly:

### A. The route (item 2 of the request): three lines

- `server/shard/core.ts`, `client()`, case `'input'`: the `ack` the shard holds for the gate carries the route:
  `this.gate.hold({ t: 'ack', session: s.n, seq: sample.seq, tick: r.receipt.appliedTick, atOnce: r.fate === 'atOnce' })`
  (the `ack` member of the shard-to-gateway message type gains `atOnce: boolean`).
- `server/gate/gateway.ts`, case `'ack'`: `s.inputApplied(m.seq, m.tick, m.atOnce)`.
- `src/net/session/server.ts`: `inputApplied(seq: number, tick: number, atOnce = false): boolean { return this.inputs.applied(seq, tick, atOnce); }`
- `src/net/session/inputs.ts`: `applied(seq, tick, atOnce = false)` keeps it on the buffered sample
  (`b.atOnce = atOnce` beside `b.appliedTick = tick`), and `takeAck` decides by it:
  `if (b.appliedTick === b.sample.applyTick && !b.atOnce)` it is `stamped`, `else late.push({ seq, appliedTick: b.appliedTick })`.
  So `late` means "applied at once at this tick, not queued for its stamp", and the tick may be the stamp.
  The client needs no change for it (`PredictingReplica.confirm` applies a late entry at once at its tick).

### B. The input that is never applied (item 1): one tap, two tells

- The shard keeps, per session, the host's number of each input it gave with the client's: for a lever sample
  `r.seq -> sample.seq` (it has `inputRows` with the client's number already), for a command `answer.seq ->
  m.cmdId`. Entries go when the input's applied tick has passed (or with the session).
- The shard taps the host: `this.host.taps.push({ inputApplied: (accountId, _islandId, seq, _stamp, tick, fate) => { if (fate === 'dropped') this.droppedInput(accountId, seq, tick); } })`.
  `droppedInput` looks the host's number up:
  - A LEVER SAMPLE: `this.say({ t: 'drop', session: s.n, seq: <the client's seq> })`, the line a refused sample
    takes today (`inputDropped { reason: 'refused' }`, protocol 7). ONE CHANGE BEHIND IT: `InputBuffer.refused(seq)`
    answers false for a sample it "holds as applied" (`appliedTick !== null`). A sample that was acknowledged
    for a tick still ahead and is then dropped IS held as applied: `refused` must take it too (the sample goes
    from the buffer, `droppedNow` gets it; if its `inputAck` already left, the client has `stamped` and then
    `inputDropped` for one number: the later one is the truth). If the `ack` is still held by the `ToldGate`
    (its batch is not durable yet), it is taken out of the gate instead and only the drop is said.
  - A COMMAND: its `commandResult { ok: true, appliedTick }` left when it was queued. Say it again, not ok:
    `this.gate.hold({ t: 'cmd', session: s.n, cmdId, ok: false, appliedTick: null, reason: 'The craft left its island before the command was applied', alternative: null })`.
    `ServerSession.answer` stores the latest answer per id (`seen`), so a client that asks again is told the
    same. Whether a client takes a second `commandResult` for one `cmdId` is netcode-client's line (its
    `PredictingReplica.leftAt` rule, which takes every own input stamped after the hand-over out of the
    replica whatever the server answered, can go the day this is in: the request says so).

### C. What the universe does NOT tell (limits of the universe's half, stated)

- A pilot who leaves the helm before the stamp of an input the island holds: the island refuses it at its tick
  and nothing says so (the same class, not built).
- A host that was restored does not know which queued inputs its islands were answered for: a drop in the
  window between a restart and the input's stamp is not told (the resumed session sends its unacknowledged
  inputs again, 15.4, which covers what was not acknowledged; an input acknowledged `stamped` for a tick after
  the kill and dropped after the restore is the gap).
- An input the island REFUSED at once was told `inputApplied` before; it is now told with `fate === 'refused'`
  and `HostMessages` no longer acknowledges it as applied. The shard already tells such a sample dropped
  (`r.receipt?.accepted`): no change.

For netcode-client's harness (`tests/net/client/harness/server.ts`): the same as A and B with its own names
(`gate.applied.set(a.seq, { wireSeq, tick, atOnce: a.fate === 'atOnce' })`, `s.inputApplied(a.wireSeq, a.tick, a.atOnce)`,
and a tap for `'dropped'` that calls `s.inputRefused(wireSeq)` or `s.commandResult(cmdId, false, null, reason)`).
