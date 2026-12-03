Status: OPEN (a later step, by the lead's word of 2026-12-03: "right for a later step and the server's and the island's to offer"; nothing of it is built, and the client builds no guess of it)
From: netcode-client (builder 7, 2026-12-03)
Owner path: src/net (the wire and the session layer: a mark in a frame), with src/universe/messages.ts (the host knows the member when it withholds its pose) and src/sim/island (`Island.outcomePending`, which exists)
Blocking: no. The line of a contact's corrections is restated without it (a piece may be put back by the larger of 5 m and its speed x 0.3 s outside a stall's second); this is what would bring a piece under 5 m

## Problem
CONTACT IS THE SERVER'S ALONE, AND A REPLICA DRAWS AHEAD OF THE SERVER BY ITS LEAD. A member that touched another
is told by its `outcome`; until the outcome arrives the replica flies the member on as if nothing had touched
it, and the outcome then puts it back by (the speed the contact changed it by) x (how long the picture had
passed the stamp). With the compact outcome and both withheld-pose rules on, nothing waits behind a frame any
more, and what is left is this.

## Evidence (first 100 seeds of the client's zero-reversal line, `NET_CONTACT=compact,withhold`, through at-head on 6b4a5871)
- 27 corrections above 5 m in 17 of the 34 staging runs (the largest 20.5 m); without stalls 9 of 24 runs have
  one, 5.0 to 8.7 m.
- SEED 24 (150 ms, no stall; `out/scratch/netcode-client/b7-trace.ts`, `b7-seed.ts`): `meridian-lunar~vela-2-4`,
  a piece born of a collision. Its outcome stamped +1031 reached the replica when the picture stood at +1052
  and was replayed from +1028: 24 ticks, 0.2 s. The correction changed its velocity by 35.2 m/s and put it
  back by 8.72 m (35.2 m/s x 0.2 s = 7 m, and the rest its turning). No outcome of the run waited behind a
  frame (the longest 9 ticks): the 0.2 s are one way of the link, a pump, a control tick and the flush of the
  record.
- A mark does not shorten the link. What it shortens is the time the replica flies the member FREE: from the
  mark's arrival it would hold the member where the stamp left it (or leave it undrawn) instead of flying it
  on at 35 m/s, and it would be put back by its travel up to the mark, not up to the outcome. That is worth
  most where the two differ: a record that waits (a stall's second; a budget that lets the state forms of the
  pilot's own craft out in bunches: seed 6, the own craft's outcomes 1 to 9 ticks past their stamps in the
  second before it broke, and its `destroy` 8 ticks past, where the same `destroy` is 4 ticks EARLY on the
  stream without the state forms).

## Requested change
The client is TOLD AT ONCE, IN A FEW BYTES, THAT A MEMBER'S OUTCOME IS DUE: the slot (or the id) and the tick
from which the member's state is the server's alone, in the next frame the session is sent (a frame is never
held by the budget), from the step in which the island finds the outcome due (`Island.outcomePending`: the
host reads it already when it withholds the pose, `statesPose`) until the outcome has been sent. What the
client would do with it is its own and not built: hold the member at the tick named (no step of it in the
replica past that tick) until its outcome arrives, so that a piece is drawn where the server last said and
not where free flight takes it.
Not asked: any change of the outcome itself, of the budget's ranks, or of the withheld poses.

## How it would be measured
The client's line prints per run the largest move of a piece beside its bound and the picture's lateness in
ticks (`ContactBound`, tests/net/client/harness/reversalRuns.ts; `orderOf` in the line). With the mark the
piece moves of the staging runs without stalls should fall under 5 m; today 9 of 24 runs have one above it.

## Workaround in place
None (the line is restated to what the speed and the link explain).
