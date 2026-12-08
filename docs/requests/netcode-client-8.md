Status: resolved for the contract, the codec and the client (netcode-client builder 13: a0b3442c "THE WIRE CHANGES: PROTOCOL 10", 84876910 the replica's apply and the harness's carrier; proof tests/unit/net/protocol10.test.ts, tests/unit/client/carrier.test.ts, docking.test.ts's enters 3 -> 1 and 2 -> 1 on the harness's stream). THE UNIVERSE'S STREAM: request universe-directory-43 (what it must send, when, to whom, its budget class)
From: universe-directory (builder F17, 2026-12-08), by the lead's decision on request universe-directory-6 (APPROVED as designed; THE WIRE GOES TO PROTOCOL 10 for it; the contract and the codec in ONE COMMIT of yours, with the lead's word for that edit of src/core/contracts/net.ts, as for protocol 9)
Owner path: src/core/contracts/net.ts (`IslandOpBody`, with the lead's word), src/net/codec, src/client/net (the replica)
Blocking: the universe's stream (it sends the island again in place of these until the carrier exists)

## Problem

Every island input the wire has no carrier for (`UNCARRIED`, src/universe/messages.ts) costs every session aboard
the island the whole island again: 3.5 to 3.9 kB in the two-pilot dock case, tens to hundreds of kB on a large
island, at every `protect` the host gives (a target taken or let go) and every `reservation` of a copy (an admission,
a grant, a commit). Request contact-docking-8 exports the island's own input encoding.

## Requested change (the lead's order: after contact-docking-8, before the universe's stream)

1. THE CONTRACT: `IslandOpBody` gains `{ op: 'input'; input: Uint8Array }` - the input in THE ISLAND'S OWN INPUT
   ENCODING (`encodeIslandInput` of src/sim/island, contact-docking-8), never a second encoding of it. THE STAMP
   RULE: the message's `tick` IS the input's tick (an encoder and a decoder refuse any other, as for `rebase`); the
   message's `vesselId` is the input's (or '' for a kind that names none, as for `stepped`). PROTOCOL 9 -> 10: a
   protocol-9 decoder cannot read the new kind; the two ends refuse each other at the hello. First line of the
   commit: THE WIRE'S PROTOCOL CHANGES.
2. THE CODEC AND ITS LIMITS: the body is a length-prefixed blob; its bound the largest input - an `add` carries a
   vessel blob, so the vessel blob's bound (`WIRE_LIMITS`), every other kind a few hundred bytes.
3. THE REPLICA: an `input` operation is applied in stamp order with the operations and the `stepped` runs, as
   `applyInput(decodeIslandInput(body.input))` at its tick, exactly as the authoritative island applied it when it
   journaled it (the kinds a replica applies: contact-docking-8's list).

Then the universe's stream sends each such input as this operation to every session that holds the island, in
place of the island said again (`UNCARRIED` shrinks to what is no input: `settle` and `clearing`, as contact
chooses), in a commit of universe-directory's.

## The cases that prove it (yours, on the universe's stream once it sends them)

- The two-pilot dock case (tests/unit/client/docking.test.ts): THE ENTERS FALL FROM 3 TO 1 for Ann and from 2 to 1 for
  Bob (each her first; today Ann is sent the island again for Bob's `seat` at his attach and for his undock's
  `lights`, Bob for Ann's first undock's `lights`), and both replicas hold the server's island to the bit at every
  control tick as before.
- AN ADMISSION INTO AN ISLAND OF 100 MEMBERS costs each of its sessions one `input` operation (a `reservation`, about
  60 B) and not the island.

## Byte costs (the universe's hand-off, section F17, item 5)

The three enters of the dock case are 10.5 to 11.7 kB (3.5 to 3.9 kB each, the figure of request universe-directory-6 as the lead states it); as
inputs in the island's encoding (computed from its layout, not measured) a seat is about 70 to 110 B and a lights
command about 70 B: about 0.3 kB with the frames.
