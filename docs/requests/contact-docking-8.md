Status: open
From: universe-directory (builder F17, 2026-12-08), by the lead's decision on request universe-directory-6 (APPROVED: one carrier for every island input the wire has none for; the wire goes to protocol 10 for it)
Owner path: src/sim/island (codec.ts: the input encoding; the replica's `applyInput`)
Blocking: the carrier (request netcode-client-8 waits on this; the universe's stream after both). Nothing is wrong without it: it is bytes - and on a large island hundreds of kilobytes

## Problem

An island input the wire has no carrier for (`UNCARRIED`, src/universe/messages.ts: `input seat`, `input helm`,
`input add`, `input remove`, `input reservation`, `input destruct`, `input timer`, `input rate`, `input mergeAt`,
`input protect`, `input unplaced`, `command abort`, `command lights`, and the host's calls `add`, `settle`,
`clearing`) costs EVERY session aboard the island the whole island again (an `islandEnter`, 3.5 to 3.9 kB in the
two-pilot dock case; on an island of a hundred members, tens to hundreds of kB). Since the host gives the island a
`protect` input at every target taken or let go (F16) and a `reservation` input at every admission, grant and
commit of a copy, every session of a large island is sent the island again at each of them, against a downstream
budget of a few kB a second.

## Requested change (the lead's order: this first)

1. EXPORT THE ISLAND'S OWN INPUT ENCODING (the journal's form: `wInput` / its reader in src/sim/island/codec.ts, at
   `ISLAND_CODEC_VERSION`): `encodeIslandInput(input: IslandInput): Uint8Array` and `decodeIslandInput(bytes:
   Uint8Array): IslandInput` (refusing what it does not read, as `decodeIsland` does, with `IslandOpError`). There is
   then ONE encoding of an input, the journal's and the wire's.
2. STATE WHICH KINDS A REPLICA APPLIES (`applyInput` at the input's tick, exactly as the authoritative island did when
   it journaled it) - at least every kind above that is island state in the bytes and the hash: `seat`, `helm`,
   `add`, `remove`, `reservation`, `destruct`, `timer`, `rate`, `mergeAt`, `protect`, `unplaced`, and the commands
   `abort` and `lights` - and what a replica does with an input it may not apply (none, preferably).
3. `settle` AND `clearing` ARE HOST CALLS, NO INPUTS: say whether they become island inputs (then they ride the same
   carrier, and the journal holds them as inputs) or name a body of their own for the wire's builder.

## The case that proves it (yours)

For every kind of (2): an island and a replica of it; the input given to the island at a tick, and to the replica as
`decodeIslandInput(encodeIslandInput(input))` at the same tick in stamp order with the operations and the `stepped`
runs it is sent: the two are one hash at the next control tick (the law of contact-docking-6: no tolerance outside a
contact). And `encodeIslandInput` of each kind round-trips to the same input.

## What it saves (for the record; the universe's hand-off, section F17, item 5)

The two-pilot dock case (tests/unit/client/docking.test.ts; F16's trace): Ann is sent the island again for Bob's
`seat` at his attach and for the `lights` command of his undock, Bob for Ann's first undock's `lights` - three
enters of 3.5 to 3.9 kB, 10.5 to 11.7 kB. As inputs in the journal's encoding (computed from `wInput`'s layout, not
measured): a seat about 70 to 110 B (kind, tick, account, seq, vessel id, aboard, craft id), a lights command about
70 B - about 0.3 kB with the messages' frames. An admission into an island of a hundred members: one `reservation`
input of about 60 B to each session, where each is sent the island today.
