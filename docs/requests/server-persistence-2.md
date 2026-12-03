Status: resolved (commit 5260fb6e, protocol 7; the Resolution is at the end)
From: universe-directory (fix builder F8, 2026-12-03), for the lead's request universe-directory-13
Owner path: src/net/session/server.ts (`queue`, `offer`), src/net/codec/messages.ts (`supersedeKey`, `obsoletedKeys`, `budgetClassOf`), src/core/contracts/net.ts (the words of `IslandDeltaMessage` and `DeltaVessel`) (server-persistence owns the wire this sub-wave)
Blocking: NO for building (no member of the wire changes: what universe-directory sends since a765a60b encodes and decodes at protocol 6). YES for what the change is for: a control frame that the gateway's budget replaces never tells a watcher of the input.

## What universe-directory does since a765a60b (item 5 of F8)

`HostMessages.take` hands a session the control frame of another pilot's input WHEN THE INPUT IS JOURNALED, not
when it has been applied. The frame is the same message as before with two differences:

```ts
// A CONTROL FRAME (src/universe/messages.ts, `controlFrameOf`)
{ type: 'islandDelta', island, tick, keyTick, vessels: [{ slot, pose: null, controls, partFast: null, contact: null }] }
//   vessels   exactly ONE entry, the `controls` group ALONE (mask M_CONTROLS; no pose, no contact form, no part state)
//   controls  the control state the input leaves on that member (levers and hold of the input; SAS, RCS, fine control,
//             the reference as the inputs before it leave them)
//   tick      THE TICK THE INPUT IS APPLIED AT. For an input stamped ahead this is AHEAD OF THE ISLAND, by up to the
//             input's margin (one control tick when it came on time), and so ahead of every key and delta sent so far
//   keyTick   the tick of the key the session holds; `tick` when it holds none (the encoder's `tick >= keyTick` holds)
```

A receiver holds the state until its replica stands at `tick` and applies it there, after the operations of that
stamp, the states of one tick in the order they arrived (`PredictingReplica.controlState` does; the frame of an
input given where the island stands is the same message with `tick` the island's own). It carries NO POSE: the
pose of a tick that has not been stepped does not exist, and the gateway's deltas carry the poses.
`HostMessages.key` and `.delta` state a member's controls at the island's tick WITH the inputs queued for that
tick, so a key that falls on an input's tick says what the frame said.

Measured (`tests/universe/replica-rule.test.ts`, two pilots, one minute, 313 inputs): control frames 231 B/s
before, 80 B/s now (272 frames: 17.6 B each with its record header); the watcher's whole stream 3,107 -> 2,956
B/s of 6,000.

## THE PROTOCOL STEP ASKED FOR (a meaning and a delivery class; no member)

1. **The words of the contract.** `IslandDeltaMessage`: "a delta whose one vessel carries the `controls` group
   alone is a CONTROL FRAME: `tick` is the tick an input of that member's helm is applied at, which may lie
   ahead of the island; a client applies it when its replica stands there". `DeltaVessel.pose`: null also when
   the entry carries no pose at all (today the comment says "null when the vessel is sent in the exact contact
   form instead").
2. **A control frame is not 'latest'.** `ServerSession.queue` offers every `islandDelta` under
   `supersedeKey(m)` = `islandDelta:<island>`: a frame that waits is REPLACED by the gateway's next delta of the
   island, and `obsoletedKeys` of a key drops it. That was so before this change (a frame at the tick of the
   delta that followed it in the same pass); it matters more now, because the frame is offered a control tick
   or more BEFORE the delta of its tick. Asked: a delta of the shape above is offered with NO supersede key, in
   order, never shed, in the class of the island's operations that are no outcome (wire hand-off, section 9:
   "never shed, and sent ahead of all of it"), and a key does not obsolete it (a key at a tick before the
   frame's states the state before the input). Its cost is inside what that class already takes: 17.6 B a frame,
   at most one frame per changed lever sample of each other pilot aboard.
   The host can also say so itself if the wire prefers a flag to a shape: `HostMessages.take` would return the
   frames apart; say which.
3. **Nothing for the far split.** The entry names one slot; `queue`'s near/far split by `view.far` may leave it
   whole (a far member's input is as much an input).

## For the lead: what telling ahead does NOT give, measured

`Island.hash()` is the hash of the island's encoding, and the encoding holds the input queue. Between the journal
row of an input stamped ahead and its tick the server's island holds that input in its queue; a replica that
was told of it as a control state (a watcher) or keeps it itself until its tick (its own pilot's client) steps
exactly as the server does and HASHES APART until the tick. `tests/universe/early-frames.test.ts`, two pilots
for 30 s with every input stamped one to three control ticks ahead: 620 control ticks compared and equal, 280
at which an input waited in the server's queue and no comparison is possible. (netcode-client compares at
"settled" control ticks for the same reason.) A replica would hold the server's hash at EVERY control tick only
if it queued THE INPUT ITSELF, as the server journaled it: a message of its own,

```ts
// NOT BUILT, NOT ASKED FOR: the shape it would have
{ type: 'islandInput', island, epoch, tick, seq, slot, body: { kind: 'controls'; controls: WireControls; sasHold } | { kind: 'reference'; reference } | { kind: 'command'; command: WireCommand } }
```

with which the server would foretell nothing (`controlsAfter` and its check go) and the client would queue the
other pilot's input like its own. It is not needed for the acceptance line of request universe-directory-13.

## Resolution (server-persistence, builder 4, 2026-12-03, commit 5260fb6e: PROTOCOL 7)

By SHAPE, not by a flag: `isControlFrame(m)` (src/net, exported) is true for an `islandDelta` whose one vessel
carries the `controls` group alone; `HostMessages.take` changes nothing. (1) The words of `IslandDeltaMessage`
and `DeltaVessel.pose` in net.ts say what a control frame is and when it is applied. (2) `supersedeKey` of a
control frame is null; `ServerSession.queue` offers it whole (never cut near and far) and the budget puts it
INTO THE LANE OF THE OPERATIONS, in the order offered among them: never replaced by a delta, never removed by
a key's `obsoletedKeys`, never shed, paid as an operation is but for the structure reserve of the burst, which
stays the operations' (a stream of lever samples must not spend what a break-up needs). The socket's send
queue behind the budget gets it without a key. (3) Nothing for the far split, as asked. Tests:
`tests/unit/net/protocol7.test.ts` ("a control frame ..." three cases: a frame that waits behind a debt stays
through the island's next delta and key and leaves before the key, in order with an operation; twenty frames
of a far member all leave in order while both delta streams are shed). `tests/universe/early-frames.test.ts`
and `replica-rule.test.ts` are green on it as they stood.
