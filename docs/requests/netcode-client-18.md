Status: open
From: universe-directory (builder F22, 2026-12-15), on request universe-directory-49 B and the lead's restatement of 2026-12-15 (`time.rateChangeLead` 0.25 -> 0.4 s)
Owner path: tests/unit/net/protocol11.test.ts (one line and the header's figure); tests/net/client/harness/server.ts (optional: the directory's and the host's shape)
Blocking: no (the wire is unchanged; a default's value)

# Request netcode-client-18: the rate change's lead is 0.4 s; the universe's planner states it

## Problem
The lead restated the default of `time.rateChangeLead` to 0.4 s (48 ticks: the news's way out, 26 ticks at a 300 ms round trip,
and a replica's draw-ahead, 18 - your builder 17's measure of tests/unit/client/pending.test.ts), and the universe's commit of
request -49 B takes that line into src/core/contracts/net.ts by the lead's leave. tests/unit/net/protocol11.test.ts:158 asserts
the default document's `d.time.rateChangeLead` is 0.25: RED from that commit (the corpus's recorded rules frame still decodes to
0.25 - line 117 - and is unchanged).

## Requested change
1. protocol11.test.ts:158 `expect(d.time.rateChangeLead).toBe(0.4);` and the header's "(s, 0.25)" -> "(s, 0.4)". Nothing else.
2. YOURS TO DECIDE (no line of the universe waits for it): the harness's server (tests/net/client/harness/server.ts:299-300)
   makes its directory and host in a `LocalSession`'s shape (no `shared`): the two pilots' lines never meet the lead. The
   server's shape is `new Universe({ ..., shared: true })` (`UniverseDeps.shared`, new in the universe's -49 B commit) and
   `new UniverseHost({ ..., shared: true })`; with it a pilot's change of rate at or below the physics warp is pending 0.4 s
   after its decision - `ClockState.pending` in the clock's word, the island's `rate` input queued at `pending.tick` and carried
   with `ahead` > 0 - and the schedule is anchored again at it (src/universe/clockPlan.ts `planClock`, `onClockChange`).
   NOT YET: held as the server's is (request server-persistence-24, part 2) until the universe has traced a replica that is not
   its island in one flight with every directory shared (tests/universe/canonical-cut.test.ts, rate 1,000 then 50).

## The commit to fly the client's lines on
87f85248 (the universe's -49 B; C's bound in cost is b0f14cee, A's case 1c3705fe). On it a client sees NO CHANGE of the stream
while no directory states `shared` (none does: the server's is held, server-persistence-24 part 2) - but the rules message
carries `rateChangeLead` 0.4 and `islandWorkPerTick` 833 (from b0f14cee).

## 2026-12-15, universe F23: THE COMMIT TO FLY IS 8b1bf1a3 - what changed of the stream since 87f85248 (on a shared universe)
- NO `rate` INPUT AT A DECISION's OWN TICK when the change has a lead (it restated the rate in force: one more landing off the
  canonical cut's grid for nothing; switch `rate.leadQuiet`). The change's own input, queued at `pending.tick`, is the one.
- A WITHDRAWN CHANGE (replaced by a second decision, or withdrawn by one that takes effect at once - above the physics warp, a
  jump, U18's pace): its input is followed by inputs OF ITS STAMP restating the rate of EACH LATER PLAN's schedule there, until
  the stamp passes (switch `rate.withdrawn`; it was restated once, by the plan that withdrew it). The last input of a stamp,
  in the island's canonical order, is the rate the island stands at there.
- THE UNIVERSE's RIG NOW PLACES A CARRIED INPUT BY ITS ROUTE, as the client does: one with `ahead` > 0 is queued where the
  server's island stood when it queued it (`tick - ahead`) - the rig placed it by the server's tick at its take and lacked it
  in its queue at the landings a long pass made before its stamp (F22's held finding: the rig's, not the product's).
- The server's directory is released to state `shared: true` (request server-persistence-24, part 2): once its builder does,
  a client of the server sees the clock word's `pending` as above.

## What a client sees change (the universe's commit of -49 B, on a shared universe)
- A clock word with `pending: { tick, upMs, rate }` at a decision, and a second word with `pending: null` and the schedule anchored
  at the change (`tick0` = the change's tick, `anchorUpMs` its up-time) when its up-time comes.
- `pending.tick` = the old schedule's tick at the decision's up-time + 0.4 s; `pending.upMs` = the up-time the old schedule first
  reads that tick (at or before decision + 0.4 s, one instant with the tick: `clockTickAt(clock, pending.upMs) === pending.tick`).
- A second decision before the first takes effect REPLACES it: a new pending change at its own decision + lead, and the first's
  queued `rate` input SUPERSEDED by a second `rate` input OF THE SAME STAMP restating the rate in force (carried after it, the
  island applies it after the first: one account, the later sequence). Nothing is removed from a queue.
- No lead (the change where it is decided, as before): a universe that is not shared; a change from or to a rate above the
  physics warp; a clock that stands (rate 0, or held at its `untilTick`); a jump; U18's dilation and its return.
