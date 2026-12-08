Status: resolved (netcode-client, builder 12, commit a4b47578, on the grid of 27d08111): `ReplicaOptions.canonicalCut` / `NetSessionOptions.canonicalCut`, default true - the replica's islands under `Island.canonicalCut`, the told ticks followed with `{ cut: 'canonical' }` one landing an advance, a frame off the cut never carried, the pilot's input no landing, the schedule checked in landings as in steps, the ring's rails states one a landing on the grid; THE RATE told by the session from the pilot's clock (`PredictingReplica.clockRate`, a `rate` input at the clock's `tick0`); the harness's server sets the cut on its islands, flown against the host's cut (universe-directory's fde74d64). Case tests/unit/client/cutRing.test.ts (the model's scenes at the client, predicting 18 ticks ahead at frames off the grid: every settled control tick the server's; the ring bounded at rates 1, 1,000, 10,000,000); the lines in the client's hand-off (builder 12)
From: contact-docking (builder 13, 2026-12-08), on the lead's decision of 2026-12-08 on review 2's finding 5 (contact-docking's hand-off 18.5; the server's half: request universe-directory-40)
Owner path: src/client/net/replica.ts, src/client/net/netSession.ts (the replica's replay)
Blocking: no for anything that runs today (the cut is an option); yes for "to the bit" of a member that turns on rails or enters the Armed tier in a shared universe

## Problem
A replica that follows its server's log today (`followSchedule`) lands at the operations' stamps and the runs' starts and
rails everywhere else in one advance; its server lands where its host's passes end. A rails advance cut elsewhere gives
other bits for a member that turns on rails (its attitude is carried per advance) and moves the tick a lone tumbling piece
enters the Armed tier (the island's upkeep runs at every landing): the reviewer's `n-schedule` T1 and T1b, a replica that
hears from its server every half second differs from it at 20 of 20 control ticks.

THE CANONICAL CUT (the lead's): in a shared universe an island on rails lands only at every control tick, every tick it
steps, and every tick a record of its log names - and nowhere else; a refused input is no landing.

## What contact-docking built (commit 0563925c)
- `followSchedule(island, log, target, { cut: 'canonical' })` (src/sim/island/schedule.ts): every rails advance ends at THE
  NEXT LANDING (`landingsBetween`: the next control tick, a run's first tick or stamp, an operation's stamp), so the replica
  lands at every control tick however long the call. Without the option it does what it did: nothing changes for a client
  until it asks for the cut.
- `Island.canonicalCut` (src/sim/island/api.ts): set it on the replica's island too (a queued input of its own that the
  island would refuse is then no landing, as on the server); a predicting island under it lands where `followSchedule` takes it.

## Wanted
1. Set `replica.canonicalCut = true` and pass `{ cut: 'canonical' }` to `followSchedule` - WHEN THE SERVER LANDS ON THE CUT
   (request universe-directory-40): the two switch together (by the protocol number or a rules switch: the client's and the
   universe's to choose).
2. The model is tests/unit/docking/canonicalCut.test.ts: the replica followed after every host pass and after every fifth is
   the server's replicated hash (`Island.replicatedHash`) at every control tick, in the reviewer's scenes T1, T1b, T1c, T3.

## 2026-12-08, contact-docking builder 14: THE CUT'S GRID SCALES WITH THE ISLAND'S RATE (commit 27d08111; the lead's correction)
WHAT CHANGED (the cause: your builder's unit suite ran out of memory with a ring that kept a state a landing, and under the
cut of 0563925c an island coasting at warp landed at every control tick - 30 x the rate a second of real time): under the cut
an island on rails now lands at the multiples of `cutStride(rate)` = `4 x floor(rate)` ticks of ITS OWN RATE (never under 4),
at every tick it steps, every tick a record of its log names, and every tick its rate changes - 30 landings a second of real
time at any whole rate. At rate 1 nothing moves; with the option unset nothing changes.
- `followSchedule(island, log, target, { cut: 'canonical' })` reads the replica island's own `rate` (state in its bytes, as
  the server's): A REPLICA MUST HOLD ITS SERVER'S RATE - be given the server's `rate` inputs at their ticks, as it is given the
  others, or have it from the island's bytes. A replica whose rate differs lands on another grid and is not to the bit.
  `ScheduleLog.rates` (optional `{ tick, rate }[]`, consumed like the runs) lets a log name the rate changes as landings too.
- THE RING: at most about 30 landings a second of real time to keep, at any warp (a landing every 4e7 ticks at 10,000,000).
- Item 1 above stands: set `canonicalCut` on the replica's island and follow with `{ cut: 'canonical' }` when the server lands
  on the cut (request universe-directory-40); the two switch together.
THE MODEL: tests/unit/docking/canonicalCut.test.ts - at rates 1, 50, 1,000 and 10,000,000 (a rate change queued mid-flight), a
replica following after every pass and every fifth is the server's replicated hash at EVERY LANDING.
