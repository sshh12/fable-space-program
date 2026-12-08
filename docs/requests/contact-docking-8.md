Status: resolved (items 1 and 2: contact-docking builder 15, 285e87fb; ITEM 3 BUILT by builder 16 on the lead's order of 2026-12-08: 6bd3fa89, island codec version 6 - `settle` and `clearing` are island inputs, `Island.settle` / `Island.setClearing` thin senders of them; what src/universe changes: request universe-directory-41). The answer is under "Resolution" at the end; request netcode-client-8 can go on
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

## Resolution

2026-12-08, contact-docking builder 15 (commit 285e87fb; hand-off section 20.2). NO BYTE OF THE ISLAND CHANGES: island codec
version 5 as it was (an export of two functions and a table).

1. THE ENCODING, ONE: `encodeIslandInput(input: IslandInput, version = ISLAND_CODEC_VERSION): Uint8Array` and
   `decodeIslandInput(bytes: Uint8Array): IslandInput`, exported from src/sim/island (codec.ts). The bytes: the island codec
   version they are written in (u16 little-endian, as an island blob's header states it), then THE INPUT EXACTLY AS AN ISLAND
   BLOB OF THAT VERSION WRITES A QUEUED INPUT (`wInput`: kind, tick, account, sequence, fields), and nothing after it - the
   case finds those bytes verbatim in an island blob whose queue holds the input. THEY WRITE VERSION 5 (`ISLAND_CODEC_VERSION`;
   an older one only when asked, refusing what it cannot state). A READER TAKES THE VERSIONS THE ISLAND CODEC READS, 1 TO 5
   (`ISLAND_CODEC_FIRST_VERSION` to `ISLAND_CODEC_VERSION`, now exported too), each as it meant then (a version-1 seat names no
   craft: the helm's). Refusals, `IslandOpError` as `decodeIsland`'s: 'version' for a version it does not read; 'format' for
   bytes that are not one whole input of their version - cut short, an unknown kind or value, bytes after it, or what that
   version cannot state (a seat naming her craft before 2, a `protect` before 3, a reservation 'committed' before 4).
   MEASURED SIZES (ids of the universe's lengths, `out/scratch/contact-docking/b15/sizes.txt`): a seat 71 B, a helm hand-over
   86 B, a `lights` or `abort` command 52 B, a reservation 48 B, a protect 43 B, a timer 52 B, a rate 32 B, a merge tick 38 B,
   a remove 43 B (an `add` is the vessel's blob and about 45 B more, by its layout).
2. WHICH KINDS A REPLICA APPLIES: THE ONE TABLE `INPUT_REPLICATION` (src/sim/island/api.ts; the island reads it). For every
   kind: `replica` 'apply' or 'authoritative', `steps` 'always' or 'accepted', and `what` it changes.
   - A REPLICA APPLIES (`applyInput` at the input's tick, exactly as the authoritative island did - the same input on the same
     state, accepted or refused alike): `controls`, `reference`, `command` (every command: `abort` and `lights` among them),
     `seat`, `helm`, `add`, `remove`, `reservation`, `timer`, `rate`, `mergeAt`, `protect` - every kind of your list BUT ONE.
   - AUTHORITATIVE-ONLY: `destruct`. It is told to a replica by THE `destroy` OPERATION IT MAKES (every part of the vessel, cause
     'explosion', stamped at its tick, in the report of the advance that applies it - or of the receipt, applied at once: the
     host's `absorb`) and the departure that follows; a replica follows that operation as every other, and the input applied
     as well would destroy the vessel a second time. `applyInput` ON A REPLICA REFUSES IT, changing nothing: "Authoritative
     only (a replica does not apply a destruct): ..." - at once whatever its tick (it is not queued), and a queued one that a
     replica holds (it came in the island's bytes) is refused when it comes due. So: DO NOT SEND A DESTRUCT; send its operation.
   - STEPS: a due input (one queued for a later tick) makes the island step at its tick - EVERY KIND 'always', accepted or
     refused, BUT `controls` AND `reference` ('accepted': a refused one forces no step and makes no landing). A tick an input
     makes the island step is a run of the log (`stepped`) and a landing of the canonical cut: a replica steps there by the run.
3. `settle` AND `clearing`: THE ISLAND'S OWNER DECIDES THEY BECOME ISLAND INPUTS, AND THEY ARE NOT BUILT IN THIS ROUND. Both
   change state that is in the island's bytes and hash: `settle(vesselId)` the member's mode and, put on rails, its conic and
   next event (the member's items in the body); `setClearing(pair, on)` the U5 clearing pairs with the tick each began (the
   body's clearing list). What is state in the bytes goes by an input: `{ kind: 'settle'; vesselId }` and `{ kind: 'clearing';
   a; b; on; sinceTick }`, journaled as inputs (the host's rows 'settle' and 'clearing' become input rows), applied by a replica
   (`replica` 'apply'), riding the `input` operation. NO BODY OF THEIR OWN ON THE WIRE: that would be a second encoding of the
   island's state outside the island's own; protocol 10 needs nothing more for them. WHY NOT BUILT: an input kind is in the
   island's bytes (a queued input is written with its kind's index, `INPUT_KINDS`), so two new kinds are a step of the island
   codec - version 6, as `protect` came with version 3 - and the lead closed version 5 for this round. Until the lead orders it
   (version 6, or into 5 by his word), they stay host calls and cost the island said again (`UNCARRIED` keeps 'settle' and
   'clearing'). Its case then: as for every applied kind below, and `settle` of a member the replica holds to the bit (a
   member followed through a contact is held within the tolerances, and `settle` reads `memberMustIntegrate` of it).

THE CASE (tests/unit/sim-island/inputCarrier.test.ts, 20): every kind round-trips and is found in an island's queue bytes;
versions 1 to 5 read; the refusals. FOR EACH APPLIED KIND (the command as `lights`, `abort` and `controlPoint`): an
authoritative island under the canonical cut (`recordOps`) and a replica decoded from its bytes, following its log by the cut
(`followSchedule(..., { cut: 'canonical' })`) and given `decodeIslandInput(encodeIslandInput(input))` - AT THE INPUT'S TICK, or
WHEN THE SERVER QUEUED IT, or WHERE BOTH STAND when the server applied it at once - ARE ONE `replicatedHash` at the first
landing after the input's tick, at the next control tick and a second later; the server stepped at the tick of a due one; a
replica NOT given it is not the server's (each kind is state in the hash). The levers of a pilot not at the helm: no step and
no landing at their tick, the replica refuses them alike. A destruct: refused by a replica at once and when due from the
bytes, the replica following the `destroy` operation to the server's hash. tools/dev/boundaries green; the golden flight and
the gate on the export: hand-off section 20.

WHAT THE STREAM MUST KEEP (for universe-directory and netcode-client; found by the case):
- THE ORDER WITHIN ONE STAMP is the island's: the operations of the step that ended at the tick, then the inputs of the tick
  in their canonical order (tick, account, sequence), each before any operation its application made.
- A QUEUED INPUT IS IN THE ISLAND'S BYTES FROM THE TICK IT WAS QUEUED (its queue is in the body and the hash). A replica sent it
  when it is queued queues it as the server did and is the server's island at every tick between; sent it at its tick, it is
  the server's from that tick on (between, the server's queue holds one input more). And a session sent the island
  (`islandEnter`) after an input was queued HOLDS IT ALREADY: it must not be sent it again (a `lights` or a `stage` applied twice
  is two presses) - a session is sent the inputs journaled after the island bytes it holds were written.
- A refused input of a kind that steps 'accepted' (the levers, the reference) is no landing: never send one (a replica that
  landed at its tick for it lands off the cut; the control frame carries only what was taken). Every other kind is a step and
  a landing at its tick whether accepted or refused.
- `protect`: the island still owes the member an outcome at the next control tick when its protection changes (`recordOps`);
  with the input carried it is redundant, and it stays until someone asks (cutting it changes what the stream carries).
