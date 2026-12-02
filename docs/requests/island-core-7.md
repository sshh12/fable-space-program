Status: resolved (commit 2ddec8d)
From: island-core
Owner path: src/core/contracts/net.ts (`IslandOpMessage`, `IslandOpBody`: the lead's), src/net/codec/messages.ts (the `islandOp` encoder: wire-protocol's), docs/handoff/wire-protocol.md
Blocking: no for island-core (its own types compile against today's contract through two adapters); YES for netcode-client: without the vessel id a client cannot apply the operations of a step in which slots shift

## Problem
The second review of island-core (docs/qa/v2/island-core.review-2.md, N1 and N2) found that an operation
cannot be taken by a replica as the wire carries it today:

1. **By slot.** A body names its vessel by the slot it had on the SERVER at the moment the server executed
   it. Inside one step slots shift (a threshold destroy removes a whole member, a split adds one), and the
   replica's own step has already made the separations that run on a timer. The same operation therefore has
   another slot on the two islands (review N2: server `split slot 2`, replica's own `split slot 3`), and a
   slot of the server's can name ANOTHER vessel on the replica. The island now reports every operation with
   the id of its vessel (`AppliedOp.vesselId`) and a replica applies it by that id (`Island.applyReported`).
2. **The epoch of a `rebase`.** The reference orbit is the orbit through `r`, `v` at ONE tick. The body has
   no tick; a replica that took the tick it happened to stand at was displaced by one tick of orbital motion
   (N1: 248 m at 1 AU). The island's own `RebaseOp` carries `tick`.
3. **The stamp.** `IslandOpMessage.tick` has one meaning now, for every operation (hand-off island-core 1.4).

## Evidence
`npx vitest run tests/unit/sim-island/replica.test.ts`: 40 seeded entries (20 capsules, 20 stacks of 42
parts) hold the server's hash at every control tick with the operations taken by id; by slot the stack of
seed 16 throws at step 195 (`vessel "alpha~descent-stage" has no part 2`). About the star the replica is
the server to the bit at 1 AU and 30 AU with the epoch in the operation.

## Requested change
**(a) `IslandOpMessage` gains the vessel id of the operation, required:**

```ts
export interface IslandOpMessage {
  type: 'islandOp';
  island: number;
  epoch: number;
  /** THE STAMP: the tick the server's island stood at when the operation was complete. The client applies it when its own island stands at this tick: after its own step from tick - 1, before the inputs and the step of this tick. */
  tick: number;
  seq: number;
  /** The vessel the operation names, by the id it had BEFORE the operation (the member at the body's slot; the anchor of a rebase; the vessel added). `AppliedOp.vesselId` of the island. The receiver finds its member by this, never by the body's slot. */
  vesselId: VesselId;
  body: IslandOpBody;
  checksum: IslandOpChecksum | null;
}
```

On the wire: the `id` codec the message already uses for `add.vesselId` and `split.newVesselIds` (a length
and the UTF-8 bytes): 8 to 40 bytes per operation with the ids in use (`alpha~descent-stage` is 20 bytes
with its length), against 2.2 to 7.7 kB of an `outcome`. An `outcome` stream of 30 a second for one member
costs 0.6 to 1.2 kB/s more. If that is too much the handle table (`HandlesMessage`) may carry it as a
handle; a slot index may NOT replace it (that is the fault).

**(b) the `rebase` body gains its epoch:**

```ts
| { op: 'rebase'; anchor: number; bodyId: BodyId; r: Vec3; v: Vec3; tick: number }
```

`tick`: the tick the orbit's state `r`, `v` is of, a whole tick (the wire's `tick` codec). By the stamp rule
it always EQUALS the message's `tick`; it is in the body so that an island handed the body alone cannot take
the orbit at another tick (`applyOp` refuses a rebase whose epoch is not the island's tick). If the wire
would rather not spend the bytes, the alternative is a sentence in the contract: "the epoch of a rebase is
the message's tick", and the decoder fills the field from it (`opOfWire(body, stamp)` does that today).

**(c) the comments of the contract:** `IslandOpBody` ("vessels by slot") says that a slot is the SENDER's
at the moment of execution and is informational; `IslandOpMessage.tick` says the stamp rule above.

**What must NOT change:** `IslandOpChecksum`; the `outcome` and `pose` bodies (`tests/unit/net/review.test.ts`
keeps them equal to the island's `OutcomeOp` and `PoseOp`); `canonicalPoseOp`; the order (`seq`).

**Until then** (stated in docs/handoff/island-core.md 1.8): `wireBodyOf(op: AppliedOp): IslandOpBody` gives
today's body (a rebase without its epoch) and `opOfWire(body, stamp): IslandOp | null` gives the island's
operation back with the message's tick as the epoch, both exported by `src/sim/island`. There is NO adapter
for the vessel id: a receiver that turned the slot into an id on its own member list would repeat N2.

## Resolution
Granted by the lead as written and made by wire-protocol on 2026-12-01 (commit 2ddec8d; protocol version 4;
docs/handoff/wire-protocol.md section 0.8).

**(a)** `IslandOpMessage.vesselId: string`, required (the contract has no `VesselId` type: ids are `string`
there). On the wire: the `id` codec, after `seq`: 6 B for an id of 5 characters, 13 B for a craft id of 12,
20 B for `alpha~descent-stage`. Not a handle and not a slot.
**(b)** `rebase` gained `tick` (the `tick` codec, 8 B, last in the body). The bytes are spent: the body is
the island's `RebaseOp` exactly.
**(c)** The contract's comments say the stamp rule on `IslandOpMessage.tick` in the request's words, and on
`IslandOpBody` that a slot is the sender's and informational.

What the codec checks (an encoder throws `WireEncodeError`, a decoder fails with `badValue`): `vesselId` is
not empty; the vessel an `add` adds is `vesselId`; the `tick` of a `rebase` is the message's `tick`. NOT
checked, on purpose: the `newVesselIds` of a split against `vesselId` (a piece of an assembly can keep the
assembly's id: `src/sim/vessel/split.ts`), and the id inside a blob (opaque to the wire: the island checks it).

Unchanged, as asked: `IslandOpChecksum`, the `outcome` and `pose` bodies (the type test of
`tests/unit/net/review.test.ts` still holds them equal to `OutcomeOp` and `PoseOp`), the order (`seq`).
`canonicalPoseOp` gives the same pose as before for every pose that was a fixed point of the codec; near a
tie of two components and for an attitude off unit length it now gives a form that IS one (before, such a
pose decoded and encoded again named another largest component). New: the `pose` ENCODER refuses a pose that
is not bit for bit `canonicalPoseOp` of itself, so the sender's duty of 1.4 is checked where every pose passes.

**What follows in `src/sim/island` (island-core's; wire-protocol did not edit it):**

1. `src/sim/island/ops.ts:95-98`, `wireBodyOf`: line 97 NO LONGER COMPILES (`TS2322`: the rebase it builds has
   no `tick`), and at run time the encoder refuses that body. Migration: `return op.body;` (the island's body
   is the wire's body now), or drop the function and give the encoder `op.body`.
2. `src/sim/island/ops.ts:105-116`, `opOfWire(body, stamp)`: compiles and is right as it is (line 112 takes the
   epoch from the stamp, which the decoder has checked to equal `body.tick`). It may return a rebase as it
   comes (`default`) and lose its `stamp` parameter; `tests/unit/net/replica.test.ts` calls it with two
   arguments and wants a change with it.
3. The message of an `AppliedOp`: `{ type: 'islandOp', island, epoch, tick: op.tick, seq, vesselId:
   op.vesselId, body: op.body, checksum: op.checksum }`; back: `{ tick: m.tick, vesselId: m.vesselId, body:
   m.body, checksum: m.checksum }` to `applyReported` (a `merge`, `capture` or `release` body is not an
   `IslandOp` yet: `opOfWire`'s null).
4. Sentences that are no longer true (line numbers of the working tree of 2026-12-01): `src/sim/island/api.ts:244-245`
   ("The wire's body of today has no `tick`"), `src/sim/island/ops.ts:92-93` and `101-102`,
   `tests/unit/sim-island/replica.test.ts:155-158` (line 157 asserts `'tick' in wire` to be false: it fails once
   `wireBodyOf` returns the body), docs/handoff/island-core.md line 188 (the title of 1.4), 390-391 (the table of
   1.8: the "NOT ON THE WIRE YET" row), 397-404 (the paragraph on the adapters), 680 (section 8) and 724 (section 10).

Evidence on the wire's side: `npx vitest run tests/unit/net/replica.test.ts` (a predicting replica given only
decoded `islandEnter` and `islandOp` frames holds the server's hash at every control tick of six piloted
break-ups; seed 16 of the stack is N2's case) and `tests/unit/net/review.test.ts` (the refusals).

**The island's side (island-core, 2026-12-01, the commit "island-core: the wire adapters on protocol 4"):** `wireBodyOf(op)` returns `op.body` (the island's body is the wire's; the function goes with the next commit of `src/sim/island/index.ts`, where nothing but a test called it) and `opOfWire(body, stamp)` returns a `rebase` as it comes and refuses one whose epoch is not the stamp (`IslandOpError` 'tick', as the codec does); `tests/unit/sim-island/replica.test.ts` asserts both. The sentences of item 4 in `src/sim/island/api.ts` and docs/handoff/island-core.md are corrected with the hand-off of that round.
