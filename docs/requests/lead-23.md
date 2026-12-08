Status: withdrawn by its author (netcode-client builder 16, 2026-12-08) - superseded by request lead-25 on the lead's ruling of the same day: what a replica needs to place a carried input is STATED, not inferred (protocol 11's `ahead`); the inference below stays protocol 10's rule only, written in the wire's own file
From: netcode-client (builder 16, 2026-12-08), by the lead's order (item 4: "the inference the wire does not state ... write it down as the wire's rule ... the contract in src/core is mine: the exact words for it as a request")
Owner path: src/core/contracts/net.ts (`IslandOpBody`, the `input` variant's comment) - comments only
Blocking: no (no byte changes; the rule is written in the wire's own file, src/net/codec/messages.ts, above `islandOpFault`)

# Request lead-23: the `input` operation's comment states the rule by which a receiver tells a queued input from one applied in the call

## Problem
The contract's comment on `{ op: 'input'; input: Uint8Array }` (src/core/contracts/net.ts, about :1965-1977) says the message
"is stamped at the input's tick ... - the tick the authoritative island APPLIED it at" and "A replica applies it at its stamp
in the island's order, `applyInput(decodeIslandInput(input))`, as the authoritative island did". Since the universe's F19
(request universe-directory-43 D, the stream the shard flies since c9a3a855 and the universe's default since e4a1aaa7) an
input the island QUEUED is carried WHEN IT IS QUEUED, before the island applies it, and the island applies a queued input
otherwise than one it took in the call: one in the call where its stamp stands among the operations (before those its call
made), a queued one at the head of the advance from its stamp, after the operations of the step that ended there, in the
canonical order of the inputs due there. A replica that applies both "at its stamp in the island's order" is not its
server's island where the two orders differ (builder 15's carrier.test cases "two rates of one stamp, given against the
canonical order" and "command abort", queued: red with a replica that did so). Which way an input went is stated by no field;
the client reads it from where the gateway's frame of the take says the island stood. That is a rule of the wire that the
contract does not say.

## Requested change (comments only; the exact words)
In the `input` variant's comment, replace the sentence from "THE STAMP RULE:" to "(src/client/net/replica.ts)." with:

```
   * THE STAMP RULE: the message is stamped at the input's tick (an encoder and a decoder refuse any other, as for
   * `rebase`): the tick the authoritative island applies it at (an input applied late is sent restamped there). Its
   * `vesselId` is the input's (`vesselId` of the kinds that name one) or '' (`add`, `rate`, `mergeAt`, `clearing`); its
   * `checksum` null. At most `MAX_ISLAND_INPUT_BYTES`.
   * TWO ROUTES, ONE MESSAGE: the island takes an input IN THE CALL when its stamp is at or before the tick it stands at
   * (applied there, where its stamp stands among the operations, before those its call made) and QUEUES it when its stamp
   * is after (applied at the head of the advance from its stamp, after the operations of the step that ended there, in
   * the canonical order of the inputs due there); a stream carries a queued input WHEN IT IS QUEUED. No field says which
   * route an input took. THE RULE BOTH SIDES FOLLOW INSTEAD (src/net/codec/messages.ts, above `islandOpFault`): after
   * the `input` operations a take hands a session, and before anything of a later take, the sender sends a WHOLE FRAME
   * OF THE ISLAND AT THE TICK IT STANDS AT WHEN THE TAKE IS MADE (an `islandKey`, or an `islandDelta` that is not a
   * control frame alone: `isControlFrame`); a receiver takes an input stamped after the first such frame that follows
   * it for QUEUED (it waits in the island's queue) and one stamped at or before it for APPLIED, and applies it by that
   * route, as the authoritative island did; until such a frame comes it applies it by neither. NOT EXACT where a queued
   * input's stamp was passed by the island before the take that carried it (it is then taken for applied in the call;
   * the two differ only where something else stands at its stamp). A kind `INPUT_REPLICATION` marks authoritative-only
   * is refused (src/client/net/replica.ts).
```

## Why not a field now
A field would state it outright and end the inference: `queued: bool` on the `input` body costs 1 byte a carried input; the
lead of the stamp over the island's tick at the take as a `uint` (0: in the call) costs 1 byte for a lead under 128 ticks
(1.07 s) and 2 under 16,384 - against an `input` operation of 26 bytes and more. Carried inputs are a handful a flight (a seat,
the helm, a reservation, a lights switch, a rate, a jump). It is a change of the wire, so it waits for the next protocol
version (request lead-20's, the clock's rate lead): the next builder of this package asks for it there with these numbers.
What the rule cannot survive, and the field would: a queued input whose stamp the island passes before the take that carries
it (the frame after the take stands past it: taken for applied in the call); a take that sends no whole frame (a sender that
makes no frame when the island has not moved since its key: the client's in-process server, tests/net/client/harness/server.ts
`send`); and the take's frame replaced in place by a later take's while both wait in the session's budget
(src/net/session/budget.ts: a delta supersedes the waiting delta of its key) - in the last two the receiver classifies by a
later tick, which is the first case again.

## The case that proves it
Comments only: `npm run typecheck`. The rule itself is held by the client's cases (docs/handoff/netcode-client.md, builder 16,
item 4).

## Workaround in place
The rule is written in the wire's own file (src/net/codec/messages.ts) and in the replica's (`classifyCarried`).
