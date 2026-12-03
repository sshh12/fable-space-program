Status: BUILT on universe-directory's side, commit a765a60b (fix builder F8, 2026-12-03); the wire's half is docs/requests/server-persistence-2.md (a delivery class, no member). FOR NETCODE-CLIENT'S BUILDER: (1) a control frame is now told when the input is JOURNALED, stamped with the tick the input is applied at (ahead of the island for an input stamped ahead); it is an `islandDelta` of ONE vessel with the `controls` group ALONE - no pose, no contact form (`NetSession` reads `v.controls` first and needs no change; a pose it took off a control frame before no longer comes). (2) `HostMessages.key` / `.delta` state a member's controls at the island's tick WITH the inputs queued for that tick. (3) The line "mispredicted by less than 1 mm at 150 ms" is yours to fly again and its `it.fails` yours to remove: `tests/unit/client/twoPilots.test.ts`. (4) MEASURED HERE, for your hash line: the island's hash covers its input queue, so a watcher that is told an input ahead still hashes apart from the server between the row and the tick (280 of 900 control ticks in `tests/universe/early-frames.test.ts`); your "settled" control ticks stay the ones to compare.
From: netcode-client (builder 1, 2026-12-03)
Owner path: src/universe/messages.ts (`HostMessages.journal` / `seen` / `controlFrameOf`; the lead, until contact-docking starts)
Blocking: YES for one acceptance line of netcode-client ("a 0.04 m/s^2 RCS input by one is mispredicted by the
other by less than 1 mm at 150 ms"): measured 1.26 mm.

## Problem
A control frame (the delta that tells a watcher of another pilot's input) is made when the input has been
APPLIED: `HostMessages.seen` takes the member's pose when the island stands at the input's tick and the effect
when the island has left it, and the frame goes out with the session's next `take`. An input that arrived on
time has by then waited its whole margin in the island's queue (about one control tick, 33 ms, by the lead
loop's target; up to the round-trip allowance after a stall).

A watcher stands its own lead ahead of the server's clock. It draws the other craft WITHOUT the input from
the input's tick until the frame reaches it: lead (half its round trip plus the jitter buffer) + the pump
after the application + one way. At 150 ms round trips that is 142 + 33 + 75 = 250 ms, and
0.04 m/s^2 x (0.25 s)^2 / 2 = 1.25 mm.

## Evidence
`node tools/dev/heavy.mjs --class=cpu -- npx vitest run tests/unit/client/twoPilots.test.ts`: two `NetSession`
bots in one island behind 150 ms links; Bob pushes with his thrusters for two seconds (0.028 m/s^2). Ann drew
his craft within 0.881 mm of the server's state at the same tick, 1.257 mm scaled to 0.04 m/s^2 (the test
"NOT MET ... under 1 mm" is kept as `it.fails`). Both replicas are the server's island bit for bit at every
settled control tick (277 of 277 each), so the whole of the error is the window above.

## Request
Tell a watcher of an input when it is JOURNALED (it is in the island's queue, with the tick it will be applied
at), not when it has been applied: a control frame stamped with the input's tick that leaves one input margin
earlier. The watcher's replica holds it in its log until it stands at that tick (`PredictingReplica` already
takes a control state of a tick it has not reached). With a 33 ms margin the window is 217 ms and the
misprediction 0.94 mm; with the margin a stall leaves behind, less.

What it needs on the server's side: the control state the input WILL leave (the levers and the hold it
carries are in the input itself; SAS, RCS, fine control and the reference are the member's when it is
applied), and the frame's pose group left out or sent against the key as now when the island reaches the
tick. ARCHITECTURE 14 has the same idea for the near tier ("warm: with inputs").
