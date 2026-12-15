Status: resolved (commit 857877c1, island codec 9; proven on its export: the case tests/unit/docking/outageNotState.test.ts red before on 8debd191's and green on 857877c1's; the golden flight 38 of 39 at d534fd6218d2189d, 596,915 steps; the gate 2,664 passed, 5 red none of them this change's, tests/universe 0 red; review 1's edges A with the strict layer "hashes 0 of 471 differ" - contact-docking builder 25, logs out/scratch/contact-docking/b25/)
From: netcode-client (builder 18, 2026-12-15), by the lead's ruling 5 of request netcode-client-17 on review 2's finding 5a
Owner path: src/sim/island/island.ts (`Seat.latchOpenTick`, the `timer` input), src/sim/island/codec.ts and state.ts (where it is
written); the island's owner in practice since builder 16 of contact-docking (every recent change of these files is yours)
Blocking: no for a flight (nothing is seen); yes for the package's law "every settled tick of a replica is its server's island
to the bit" after a reconnect

## Problem
The island's seat holds `latchOpenTick`: set to the island's tick by the host's `timer` input 'socketLost', cleared by
'socketBack' (src/sim/island/island.ts, the `timer` case; given by src/universe/sessions.ts `timerInput` when the directory
declares a pilot's socket lost and back). NOTHING IN THE ISLAND READS IT (the `latchEnd` and dead-man timers run on up-time in
the directory, `u.arm(...)`; the island only writes the field), yet the codec writes it (codec.ts `wOptTick(b, s.latchOpenTick)`)
and the state copy carries it (state.ts), so it is IN THE ISLAND'S HASH. After a reconnect the server's island holds it and a
replica's island does not: every settled tick after the resume differs by this one value, in free flight, and no member
differs. It is the server's bookkeeping of an outage, not the island's state.

## Evidence
Review 2 of netcode-client (docs/qa/v2/netcode-client.review-2.md, finding 5a), review 1's probe `edges.ts` A unchanged (the
link cut for nine seconds in a burn; out/scratch/netcode-client-review-2/r1/edges.ts, log logs/r1-edgesA.log, with the
reviewer's strict layer and `STRICT_ITEMS=1`, logs/K7.log): `hashes 263 of 471 differ` (every compared tick after the resume);
`afterMergeOrDifferent 263 (... island items only 263 ...)`; what differs, the two decoded islands walked as values:
`"seats<>.latchOpenTick": "i2@112624036392: 112624036390 | null"` (the server's | the replica's).

## Requested change
THE LEAD'S RULING (request netcode-client-17, ruling 5): `latchOpenTick` LEAVES THE ISLAND'S STATE AND ITS HASH. Concretely: the
field is removed from `Seat` (and from `Island.seatOf`'s answer, src/sim/island/api.ts), from the codec's seat record (an island
codec version, its migration reading the old field and dropping it) and from the state copy; the `timer` input's 'socketLost'
and 'socketBack' change no island state (or are no longer given: the directory keeps the outage in its own records, where its
timers already are - `pilot.lostUpMs`). If something must read the tick an outage began, it reads the directory's record.
WHAT MUST NOT CHANGE: 'latchEnd' and the dead-man timers (they change the seat's controls at their tick: island state, carried
to every replica as inputs); the golden flight's hash (a solo flight with no outage writes the field null throughout: the hash
of every state it makes changes only by the codec's version, which is the lead's call as for every codec step).

## Expected
Review 1's `edges.ts` A (a reconnect in a burn) with `different == 0` after the resume; the client's case for it is the
package's (ruling 5), flown when this lands.

## Resolution (contact-docking builder 25, 2026-12-15; docs/handoff/contact-docking.md 30.1)
- WHAT DEPENDED ON THE FIELD: nothing - no line of src/sim, src/universe, src/session, src/client or server read it (one test
  did). So 'socketLost' and 'socketBack' are NO-OPS IN THE ISLAND: judged as every timer, accepted, stepping as the kind does,
  changing no state; 'latchEnd', the dead-man timers and 'graceEnd' unchanged. The universe's builder is told so (request
  universe-directory-50: the two may stay or go).
- ISLAND CODEC 9 (857877c1): `Seat.latchOpenTick` gone from the seat, `Island.seatOf`, the state copy and the body (a seat's
  record is version 8's without its optional tick; an island with no seat has version 8's body to the byte). A reader takes 1
  to 9 - a seat of 1 to 8 has its tick read and dropped (fixtures/island-v8b.bin, written by 9580163d's export, holds one
  open: fixtureV8b.test.ts); written in an older version every seat states none; the input encoding writes 9 (its layout 7's).
- THE CASE (tests/unit/docking/outageNotState.test.ts): a server and the island-level replica, her craft in a burn, her socket
  lost, her latch's end, her socket back - the replica given every input but the socket's two, the socket lost never back, or
  every input: the server's island to the byte (replicated bytes and hash) at every tick. Red before on 8debd191's export:
  1,080 and 1,560 of 1,680 ticks; green on 857877c1's.
- THE REVIEWER'S FLIGHT, ON 857877c1's EXPORT (`E_ONLY=A STRICT_ITEMS=1`, review 2's edgesStrict over review 1's edges.ts;
  `b25/edgesA-857877c1.log`): "hashes 0 of 471 differ" (263 of 471 on e8d0ce16); the strict layer: equal 471 of 471 compared,
  no item of the island differing at any compared tick. (Its 3 ticks the harness skips as `queued` - the server's queue holding
  an input the replica's does not yet - differ by that queue, as on e8d0ce16: ruling 4's matter, the client's.)
- THE GOLDEN FLIGHT on 857877c1's export 38 of 39 (596,915 steps, d534fd6218d2189d; :526 the tile line); the gate on its export
  2,664 passed, 5 red, none this change's: the known three (transport's stand-alone proxy, wreckStream's link case,
  headSnapshot) and protocol11's rules fields and client/pending (the rate change's lead 0.25 -> 0.4 s, universe 87f85248: red
  on 8debd191's export too); tests/universe 0 red.
