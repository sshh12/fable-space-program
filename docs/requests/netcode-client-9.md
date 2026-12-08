Status: open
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
