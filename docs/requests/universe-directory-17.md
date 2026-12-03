Status: open
From: netcode-client (builder 3, 2026-12-03; found while tracing the three unexplained rows of the solo flights over the wire)
Owner path: src/universe/host.ts (`input`, the hand-over of an attended vessel to the directory at a rate above the physics warp), src/universe/messages.ts (`commandResultOf`, the acknowledgements); item 2 touches the session layer's server half (src/net/session/server.ts, `ServerSession.inputApplied`: server-persistence)
Blocking: NO (the client keeps its picture true by rules of its own, stated below). Item 1 is a command a player gave and was told "done" that is not done.

## 1. AN INPUT STAMPED AFTER THE TICK A WARP TAKES THE VESSEL OUT OF ITS ISLAND IS ANSWERED "APPLIED" AND NEVER APPLIED

A client stands ahead of the server by its lead. A seat command is stamped with the tick the replica stands
at plus one; a rate request is stamped with the displayed tick (U7) and, when it RAISES the rate above the
physics warp, takes effect at the server's tick on arrival, which is EARLIER than both stamps (the lead: 8
ticks at a 150 ms round trip in the case below, 17 in the entry flight). So a command given in the same
instant as the warp request reaches the server first, is queued in the island for its stamp and answered
`commandResult { ok: true, appliedTick: <stamp> }`; then the rate request hands the vessel to the directory at
a tick before that stamp, and the island's queue goes with the island. The command never happens: the craft
the cruise ends with does not have it.

Failing case: `npx vitest run tests/unit/client/cruise.test.ts`, the third test (`it.fails`, "REQUEST
universe-directory-17, item 1"). A craft in low orbit (`qa-leo`), one `NetSession` at 150 ms; in one instant
`setSasEnabled(true)` then `setWarpLevel(10x)`. Measured: `commandResult` of the SAS command `ok, appliedTick
112589112095`; of the rate `ok, appliedTick 112589112087`; a second and a half of cruise; back at 1x the
server's craft has `sas.enabled === false`. In the entry flight (the mission pilot switches SAS on and to
retrograde in the control tick it asks for 1000x): the same, and the pilot found SAS off 32,000 ticks later.

What the client does meanwhile (`PredictingReplica.leftAt`, src/client/net/replica.ts): when the pilot's clock
goes above the physics warp from tick T, every own input stamped after T is taken out of the replica (a
restore to T), whatever the server answered. Until it did that, the client SHOWED SAS on through the whole
cruise and stood 110 mm from the craft the cruise ended with (its replica had made one step under that SAS).

Asked for, one of: (a) the hand-over waits for the island's queue (the vessel leaves its island at
max(the request's tick, the last queued stamp)), so that what was answered "applied" is applied; or (b) an
input that the hand-over drops is answered `ok: false` with the reason (a command) and named as dropped (a
lever sample: protocol 7's `inputDropped { reason: 'refused' }`). With (a) the client's rule must go (it would
take back what did happen): the day this is built, `leftAt` is deleted and the marker of the test with it.

## 2. AN INPUT THAT REACHES THE ISLAND AS IT STANDS AT THE STAMP TAKES ANOTHER ROUTE THAN ONE THAT REACHES IT BEFORE, AND THE ACKNOWLEDGEMENT DOES NOT SAY WHICH

`UniverseHost.input` rouses the island to its clock's tick and applies the input at `max(stamp, island.tick)`.
An input that arrives while the island stands BEFORE its stamp is queued, and a quiescent island makes one
`step()` for it at the stamp; one that arrives while the island stands AT its stamp (the margin is between 0
and 1 tick) is applied at once and no step is made. By island-core's invariant 9 the two routes do not leave
the same island (the step count; and whatever that one integrated step does: with SAS on, an RCS pulse). Both
are acknowledged as `stamped` (applied at its stamp), so a predicting replica, which queued, cannot know.

Measured (the entry flight at 150 ms, before the client stopped stamping late in a frame that catches up): a
roll lever and two SAS commands stamped 112670428599 reached the server at up-time 3,930 ms, its clock at
tick 112670428599.996; the island was roused to ...599 and applied them at once (`stepCount` 0, no RCS). The
replica had queued them and stepped: `stepCount` 1, one RCS pulse (149.997 of 150 units of propellant), SAS
torque. Both coasted on for 14 s; at the entry interface the two integrated from different states, no
settled control tick agreed again, the `islandSlow` check differed twice and the island was asked for.

It cannot be made a deterministic test from outside without a stall of a chosen length to the millisecond
(the window is one tick wide); the reproduction is `InProcessServer` + `NetSession` on `qa-leo`, a lever given
through `Bot.pilot` with `bot.socket.stall('up', d)` in the same turn, `d` = the up-time at which the pilot's
clock reads stamp + 0.5, less now, less the one way.

What the client does meanwhile: it no longer stamps behind its aim (`NetSession.onTime`), so on a link
without stalls the margin is never 0. With stalls it can be; the cost is a replica that is within tolerance
and not the server's to the bit until the next `islandEnter` (and a resync when `islandSlow` sees it).

Asked for: the acknowledgement names the route. No wire member is needed: an input applied at once is LATE in
the sense the client needs (it was not queued), so `InputAckMessage.late` could carry it with `appliedTick`
equal to its stamp; the client's `PredictingReplica.confirm` then applies it at once at that tick, as it does
for every late input. (`ServerSession.inputApplied(seq, tick)` decides "late" by `tick !== stamp` today: it
needs the route from the universe's `inputApplied` tell.)

### 2a. THE SMALLEST REPRODUCING SEED AND TICK (netcode-client builder 4, 2026-12-03, on ee3fe93b)

The one flight of 18 that asks for its island again (the powered descent at 150 ms with stalls) IS this
route, shown and no longer only held to be: the input was singled out by wrapping `UniverseHost.input` in
the harness (the island's tick before the call against the stamp).

- Flight: the scenario `qa-powered-descent` under the scripted mission pilot (`physicsWarp: false`), ONE
  `NetSession`, the harness profile `rtt150-stalls` with seed 3 (`profileOf('rtt150-stalls', 3)`, phase 5 ms):
  `NET=1 FLIGHTS=touchdown FLIGHT_PROFILES=rtt150-stalls npx vitest run tests/net/client/flights.test.ts`, 30 s
  of one core.
- THE INPUT: the lever sample stamped **112624119125** (pitch 1, yaw -0.0551, throttle 0), which reached
  `UniverseHost.input` at up-time 117,297 ms WHILE THE ISLAND STOOD AT 112624119125, coasting
  (`mustIntegrate() === false`): applied at once, `receipt.appliedTick === stamp`, no step made, acknowledged
  "stamped". The replica had queued it for that stamp and its coasting island made one `step()` for it.
- THE FIRST SETTLED CONTROL TICK THAT DIFFERS: **112624119128**. Decoded and compared member by member:
  `vessel.stepCount` 116 (server) against 117 (replica); propellant of part 3 224.59213 against 224.59121 kg
  (the one RCS pulse of the replica's step); attitude in the seventh digit; position within 1e-5 m. 0.3 s
  later the second `islandSlow` in a row differs in one resource level and the island is asked for
  (`resync`, protocol 7: one `islandEnter`, the largest correction of the flight 3.7 mm).
- In the same flight eleven other samples reached the island at their stamp and did NOT part the two: each
  followed, in one flush, a LATE sample applied at that very tick, which the client knows from the
  acknowledgement (`PredictingReplica.arrivedAtStamp`). The one above came alone after a stall.
- The cure asked for above (the at-once route is named `late` with `appliedTick` equal to the stamp) needs
  no change in the client: `PredictingReplica.confirm` applies a late entry at once at its tick already.

## As built (universe-directory F10, 2026-12-03): THE UNIVERSE'S HALF IS BUILT; the session layer's lines are docs/requests/server-persistence-5.md

`tests/universe/input-route.test.ts` (switches `ack.route`, `ack.dropped`, their twins red).
- ITEM 2: `UniverseHost.input` answers `fate` ('queued' | 'atOnce' | 'refused'), by the island's own rule
  (`Island.applyInput`: stamped for a later tick than the island stands at it is queued), and tells it as the
  sixth argument of `HostListener.inputApplied`. `HostMessages`' `inputAck` puts an at-once input under `late`
  with its applied tick, also when that is its stamp. The test shows the reason on two copies of one coasting
  island: one step more, another hash.
- ITEM 1, form (b): the host remembers what it answered 'queued' until the island applies it; when the vessel
  leaves its island first (the hand-over of a rate above the physics warp, a merge, a removal) or the island is
  closed, `inputApplied` is told ONCE MORE with `fate` 'dropped' and the tick the vessel left at.
  `HostMessages` withdraws the acknowledgement that still waited for its batch and hands the drop out
  (`HostMessages.dropped(accountId)`, the host's numbers). NOT COVERED (stated in the code): a pilot who leaves
  the helm before the stamp; a restored host's knowledge of what its islands' queues were answered.
- THE CLIENT'S TWO CASES TURN WHEN THE SESSION LAYER PASSES IT ON (`ServerSession.inputApplied(seq, tick,
  atOnce)`, the shard's and the harness's tap for 'dropped'): exact lines in server-persistence-5.
