Status: open
From: netcode-client (builder 16, 2026-12-08), by the lead's ruling of 2026-12-08 on item 4 ("WHAT A REPLICA NEEDS TO PLACE A CARRIED INPUT IS STATED, NOT INFERRED - the tick the server stood at when it took the input travels WITH the input's operation or its batch ... propose the smallest form and its bytes for PROTOCOL 11 ... with the contract's exact words")
Owner path: src/core/contracts/net.ts (`IslandOpBody`'s `input` variant and its comment), the wire's codec (src/net/codec/messages.ts `islandOpBody`, `islandOpFault`; netcode-client's by the lead's word), the sender (src/universe/messages.ts `inputTaken`, universe-directory's)
Blocking: no for protocol 10 (the replica's rule holds the input until a whole frame and never guesses); yes for an exact replica wherever a take is not framed (the shard's `partOf` frames a session only when its island has moved; the session layer's withheld delta can have the shape of a control frame alone)
Supersedes: request lead-23 (the inference written into the contract's comment), withdrawn by its author with this one

# Request lead-25: protocol 11 - the `input` operation states how far ahead of the server's island it was taken (`ahead`, one varint)

## What the wire has today beside an `input` operation (protocol 10), and why none of it says where the server stood
- The operation's own fields (`IslandOpMessage`): `island`, `epoch`, `tick` - THE INPUT'S OWN TICK (the stamp rule: an encoder
  and a decoder refuse another), `seq` - the island's operation count (an order of its log, not a tick), `vesselId`, `body`
  (`{ op: 'input'; input }`: the island's own input encoding, whose head states the same tick), `checksum` (null).
- No batch tick: a frame of the session layer is a run of records with no header of its own (src/net/codec/framing.ts).
- A `stepped` record states where the island stood after a run it INTEGRATED - none on rails, none between two takes.
- The frames (`islandKey`, `islandDelta`) carry the island's tick, but the shard does not send one after every take (the
  lead's fact: server/shard/core.ts `partOf`), a delta states only the groups that changed, and under `WITHHOLD_POSES` a delta
  cut down to one member's controls has the shape of a control frame alone (`isControlFrame`), whose tick lies ahead of the
  island: the client met one on the harness's compact stream (tests/unit/client/docking.test.ts, the two pilots on bd8c5507:
  one of Bob's six carried inputs).
So the replica can read where its server stood at a take from no field: it infers it from the next whole frame.

## Amended after the lead's word of 2026-12-08 (the shard frames every take that carried an input since 9ece5b03; "the field
## that states where the server stood already exists: the frame's `tick`"; "withdraw unless your rig shows a take the rule does
## not cover") - THE RIG SHOWS ONE
The frame after a take states where the island stands WHEN THE TAKE IS MADE, at the end of the pass - not where it stood when it
TOOK the input, at the pass's start (the inbox is read before the lanes advance the islands). An input the island QUEUED with a
stamp the same pass then advances through is framed at or past its stamp, and a receiver that reads the frame's tick takes it
for one applied in the call (it differs from the server's route wherever something else stands at that stamp: an operation of
the step that ended there, another input due there). ON THE RIG (tests/net/client/harness/shard.ts `ShardRig.takes`, every
carried input of every take against the record's tick of the island at its take; an overlay of HEAD dd5a2dbe, 9ece5b03 in),
THE TWO PILOTS, EACH STREAM: 4 takes carried 9 inputs, every take framed (the rule's sender half holds), 9 of 9 queued, and ONE
THE FRAME HAD PASSED: Bob's `seat`, stamped ..369, taken with the island at ..338, the frame after its take at ..369 (the pass
that took it brought the island 31 ticks on: the shard's passes are as long as its lanes make them - a catch-up, the trailing
lane's batches of 30 ticks). Ann's replica held its line (0 of 6,482 unexplained: nothing else stood at ..369), but the rule did
not cover the take. So a field is still asked - or the sender's other cure, which needs none: THE SHARD HANDS A PASS'S CARRIED
INPUTS, WITH A FRAME OF THE ISLAND WHERE IT STOOD WHEN IT TOOK THEM, BEFORE THE PASS ADVANCES IT. The lead's choice; the field
below is the smaller change of the two to every sender (one varint the sender has at hand), the other changes the shard's pass.

## The smallest form, and its bytes
ONE UNSIGNED VARINT ON THE `input` BODY: `ahead`, how many ticks the input's stamp lies AFTER the tick the server's island stood
at when it took it. `0`: taken in the call (the island stood at the stamp - the stream already stamps a late input there).
`k > 0`: QUEUED, the island standing at `tick - k`. It states the route (queued iff `ahead > 0`) AND the tick the server stood at,
which a flag alone does not: with it a replica gives a queued input to its island's queue at exactly the server's tick, so its
ring holds the input where the server's bytes do - the ticks in between become comparable to the bit (the harness skips them
today: `Bot.hashes.queued`, 450 to 545 ticks of a staging flight).
- BYTES: 1 for `ahead` under 128 ticks (1.07 s at 120 ticks a second: every queued input of the client's lines - a command's
  lead is the session's 18 ticks at 150 ms), 2 under 16,384 (136 s), 3 beyond; against an `input` operation of 26 bytes and
  more. Carried inputs are a handful a flight. A `queued: bool` would cost the same 1 byte and say less.
- The sender has it at hand: src/universe/messages.ts `inputTaken` computes `tick = Math.max(input.tick, h.island.tick)`; `ahead`
  is `input.tick > h.island.tick ? input.tick - h.island.tick : 0`, before the restamp.

## Requested change (protocol 10 -> 11; the contract's exact words)
In src/core/contracts/net.ts, the variant becomes `| { op: 'input'; input: Uint8Array; ahead: number }`, and its comment's
sentence from "THE STAMP RULE:" to "(src/client/net/replica.ts)." reads:

```
   * THE STAMP RULE: the message is stamped at the input's tick (an encoder and a decoder refuse any other, as for
   * `rebase`): the tick the authoritative island applies it at (an input applied late is sent restamped there). Its
   * `vesselId` is the input's (`vesselId` of the kinds that name one) or '' (`add`, `rate`, `mergeAt`, `clearing`); its
   * `checksum` null. At most `MAX_ISLAND_INPUT_BYTES`.
   * `ahead` (protocol 11): HOW FAR AHEAD OF THE AUTHORITATIVE ISLAND THE INPUT WAS TAKEN, ticks - 0 when the island took it
   * in the call (it stood at the stamp), k > 0 when it QUEUED it, standing at `tick - k`. The two routes apply differently:
   * one taken in the call where its stamp stands among the operations, before those its call made; a queued one at the
   * head of the advance from its stamp, after the operations of the step that ended there, in the canonical order of the
   * inputs due there - and a stream carries a queued input WHEN IT IS QUEUED. A replica applies it by the route `ahead`
   * states, a queued one given to its island's queue where the authoritative island stood (`tick - ahead`); nothing of the
   * route is inferred from the frames around it. A kind `INPUT_REPLICATION` marks authoritative-only is refused
   * (src/client/net/replica.ts).
```

In the wire's codec (netcode-client's): `input: { input: blob(MAX_ISLAND_INPUT_BYTES), ahead: uint }` (appended to the variant's
fields: a protocol step, every other variant's bytes unchanged), `islandOpFault` refusing an `ahead` greater than the stamp, and
the comment above `islandOpFault` (the rule of protocol 10) replaced by the field's. The client's half (the replica routes by
`ahead`, its ring holds a queued input from `tick - ahead`; `classifyCarried` and the hold of `inputs.unframed` go) and the
sender's (`inputTaken`) are their owners' in the same step.

## The case that proves it
The wire's corpus and fuzz with the field (tests/unit/net); the client's tests/unit/client/unframed.test.ts flown with no whole
frame after the take and with a control frame alone ahead - the replica the server's island at every settled tick with nothing
held; the two pilots on the harness and on the rig (tests/net/client/harness/shard.ts) with `inputs.unframed` 0 and the
harness's `queued` ticks compared to the bit.

## Workaround in place
Protocol 10's rule (src/net/codec/messages.ts above `islandOpFault`): a carried input is classified by the first whole frame after
it, held until one comes (counted, `ReplicaStats.inputs.unframed`), the island asked for if none comes within the ring's span;
the lead's interim: the server's next builder makes the shard frame a session after every take that carried an input.

## THE LEAD'S ANSWER (2026-12-08, 20:41Z): APPROVED - `ahead` ON THE `input` BODY, IN PROTOCOL 11
The rig showed what the frame rule cannot say (a pass that advances its island before the take: the frame's tick is where
the island stands at the take, not where it stood when it took the input). WHAT A REPLICA NEEDS TO PLACE AN INPUT IS
STATED: the `input` body carries `ahead`, a varint - the input's stamp less the island's tick when the island took it
(0: applied in the call; over 0: queued that many ticks ahead) - as this request words it; the frame after a take stays
as a courtesy of the shard, no longer a rule a replica rests on. PROTOCOL 11 IS THREE THINGS IN ONE VERSION: this field;
the rules' new fields (request lead-22: the work bound's unit, weights and allowance; request lead-20:
`time.rateChangeLead`); the clock's pending change (lead-20). THE WIRE's HALF (the contracts by the lead's leave, the
codec, the replica, the harness) is built first by the client's next builder WITH EVERY NEW FIELD AT A VALUE THAT CHANGES
NO BEHAVIOUR (the lead 0 until the universe's planner uses it; the weights stated and unread; a pending change null);
the universe's half (the stream sets `ahead`; the planner's lead; `workOf` by the weights) follows on it.
