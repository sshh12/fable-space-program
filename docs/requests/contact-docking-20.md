Status: open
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
