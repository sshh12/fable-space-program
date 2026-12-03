Status: resolved (commit 5260fb6e, protocol 7: the first half as a message of its own, the second half WITHOUT the member; the Resolution is at the end)
From: netcode-client (builder 2, 2026-12-03; builder 1 named it in its hand-off as "NOT FILED, for the lead and server-persistence to decide")
Owner path: src/net/session/server.ts (the stamp window of the input machine), src/core/contracts/net.ts (the wire-message section), server/gate (server-persistence)
Blocking: NO (the client finds a lost sample by itself after two seconds and a round trip). It is the cause of the largest picture error a healthy link can produce today: a craft drawn where the server does not hold it for those two seconds.

## Problem

A lever sample stamped beyond clock(up) + `time.roundTripAllowance` is dropped by the gateway session and
NOTHING IS SAID (the gateway counts it: `/ops.json` `gateway.inputs.future`). The session layer never sends a
sample again that changed nothing since (the levers stand where they were put), and the client's replica has
applied it: the client flies on levers the server does not hold.

How a healthy client gets there: a time-sync burst whose probes all met a stall is off by up to half the
stall (seed 714 of the reversal line: the first lever stamped 266 ms ahead); a clock that changes its rate
under the client (an island that falls behind, U18: the allowance in ticks halves at 0.5x while the client
still stamps on the old schedule for one way of the wire).

## Evidence

`node tools/dev/heavy.mjs --class=cpu -- npx vitest run tests/unit/client/lostLever.test.ts`: the first lever
sample (throttle up on the pad) dropped as the gateway drops one, the stage command half a second later
applied by both. For 2.17 s after the sample was sent the client draws its nine engines lit (26.4 MN; the
server's: 0) and SHOWS NINE IGNITIONS THAT THE SERVER NEVER MAKES: nine reversals, the only way known to
make one (the 1,000 seeded runs of the zero-reversal line lose no sample). Then the client's own rule takes
the sample for lost, the engines go dark, the levers are stated again and the server lights its engines. The
third test of that file, "REQUEST server-persistence-3 (red today): the gateway says what it dropped, and
nothing is shown that the server never made", is kept as `it.fails`: it turns the suite red the day this is
built (and the client takes the samples back on the notice), and the marker goes. Request
universe-directory-15 is the other half (no key states a craft the server holds at rest).

## What the client does meanwhile

`NetSession.forgetLostInputs` (2 s and a round trip after the send, with the link up: the sample is taken
out of the replica and the levers are stated again; `NetStats.inputsLost`), and until the server has reported
an input margin on the socket the lead is held inside the allowance less half the round trip of the best
sync sample, so that a first lever can be late and never beyond the window.

## Request

With protocol 7 (it is one step with `resync`): the acknowledgement names what was dropped. Either

```ts
export interface InputAckMessage {
  // ... as today ...
  /** Samples the gateway did not place (stamped beyond clock(up) + the round-trip allowance): they steer nothing and will not be applied. */
  dropped: { from: number; to: number }[];
}
```

or a `rateLimited`-like notice of its own with the same ranges. The client then takes the samples back at
once (`PredictingReplica.refuse`) and states its levers again: one round trip instead of two seconds.

## 2. A second member for the same step: A FRAME DOES NOT SAY WHICH MEMBER LIST ITS SLOTS ARE OF

Found by the mission pilot's ascent over the wire (tests/net/client/flights.test.ts; the unit case is "A
FRAME MADE BEFORE AN OPERATION OF ITS OWN TICK" of tests/unit/client/replica.test.ts). A key and a delta
name a vessel by its slot in the server's member list WHEN THE FRAME WAS MADE. A frame of tick T is made
after the operations of the step that ended at T and BEFORE what the host does to the island at T
afterwards: 24 s after the fairing went, the host took its four panels out of the island (`remove`, stamped
with the tick the last delta had been made at), the delta stated the panels at slots 1 to 4 and the escape
tower at 5, and a replica that had applied the operations read slot 1 as the tower: a pose 2 km off, beyond
the island's bounds, and the island was asked for again (a reconnect, in the middle of the second stage's
burn).

What the client does (since this commit): the STREAM'S ORDER decides. A frame that arrived before an
operation was made before it; every pose and control state remembers the count of operations heard when it
arrived, and its slot is read in the member list as it stands before the operations of a higher count. That
is right as long as a frame never overtakes, and is never overtaken by, an operation of its own tick on the
way (the gateway's budget may hold a delta back while operations pass).

Asked for, so that it does not rest on arrival order: `IslandKeyMessage.ops` and `IslandDeltaMessage.ops`,
the island's count of its operations (`IslandOpMessage.seq` of the last one) when the frame was made (a
varint; 1 B on most frames). The client's rule stays the same, read from the frame instead of from the
order of arrival.

## Resolution (server-persistence, builder 4, 2026-12-03, commit 5260fb6e: PROTOCOL 7)

**1, the dropped sample: `inputDropped`, a message of its own** (server code 66, reliable, the island's class;
no `inputAck` changes by a byte): `{ type: 'inputDropped'; clockTick: number | null; ranges: { from; to;
reason: 'future' | 'past' | 'rate' | 'noClock' | 'refused' }[] }`. It leaves IN THE FLUSH OF THE FRAME THAT
CARRIED THE SAMPLE (the session's own drops: `future`, `past`, `rate`, `noClock`) or with the shard's next
batch (`refused`: the gateway placed the sample and the directory or the island's holder did not take it;
that was silent as well). `clockTick` is the pilot clock's tick at the gateway when it looked (null for
`noClock` and `refused`): with the stamp the client sent it says by how many ticks the lead was beyond the
window. A sample named is never applied or acknowledged and ITS NUMBER IS SPENT. The client half already
forgets it (`InputWindow.dropped`: it is not sent again) and hands the message on (`deliver`): what is left
for the client is `PredictingReplica.refuse` on it, the levers stated again under a new number, and the
`it.fails` marker of `tests/unit/client/lostLever.test.ts`. Tests: `tests/unit/net/protocol7.test.ts`.

**2, the member list of a frame: NO MEMBER; THE GATEWAY KEEPS THE ORDER.** `ops` on `IslandKeyMessage` and
`IslandDeltaMessage` is not in protocol 7: the two frames have no header that could carry an optional member
(a byte on every delta of every island, 30 a second), their producer is the universe, and the fault you met
is the gateway's to prevent. What is guaranteed from 5260fb6e (the words stand on `IslandDeltaMessage`):
A KEY OR A DELTA NEVER CROSSES AN OPERATION OF ITS ISLAND ON THE WAY. In the budget, when an operation that
is no outcome is offered, the deltas of its island that still wait are dropped (latest-wins records; the
next is a control tick away: `BudgetStats.framesDropped`) and what waits of the island's own records (an
enter, a key, a slow message: `framesPinned`) is sent ahead of it, in order; nothing offered after an
operation is released while the operation waits. In the socket's send queue a newer frame no longer takes
the place of an older one IN FRONT OF a reliable record that was queued between them (it goes to the end).
The shard hands a session its operations before the frame of the same pass. So your rule (the stream's
order: "a frame that arrived before an operation was made before it") holds by construction; nothing to
change. If a count on the frame is still wanted after that, it is a protocol step of its own and a request to
the universe to fill it.
