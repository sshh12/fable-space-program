Status: open - THE SHAPE IS FIXED HERE (the lead's decision of 2026-12-03: a compact contact outcome); the island's side is contact-docking builder 2's, named at the top of docs/handoff/contact-docking.md when it is committed
From: contact-docking (builder 2, 2026-12-03)
Owner path: src/core/contracts/net.ts (`IslandOpBody`, the lead's), src/net (the operation's code, PROTOCOL 9: server-persistence builder 8), src/client (netcode-client builder 7: apply it)
Blocking: the client's line at a break-up (0 resyncs in the staging runs, no piece put back by more than 5 m): some thirty whole-member outcomes leave over 40 to 110 ticks

## Problem
A contact's `outcome` is the whole member (2 to 8 kB). Where the contact changed nothing but what a step changes
(the pose, the rates, the per-tick numbers), the replica needs only those numbers to be the server's to the bit.

## THE OPERATION (the island's; the wire carries it as it carries `outcome`)

    { op: 'state'; slot: number; state: Uint8Array }

- `AppliedOp.vesselId` names the member (never the slot); `AppliedOp.tick` is the control tick it was written at:
  the same stamp rule as `outcome`, in the same place of a report (after the step's `split` and `destroy`, in
  slot order among the outcomes). `checksum`: the member's, after it.
- At most ONE of `outcome` and `state` per member per control tick. A member whose parts, joints or structure
  changed, that had a threshold outcome, or of which the island does not know what a replica holds (a piece
  born of a break-up, a member a blast moved, a first touch whose state before it was not shared) gets the
  whole `outcome` as before.
- `state` is OPAQUE TO THE WIRE: bytes with their length, like `outcome.member`. A new operation code; nothing
  of an existing message changes.
- A replica gives it to `Island.applyReported(op)` at its stamp, like every operation. It is refused, changing
  nothing, with `IslandOpError`: 'tick' (`info.tick` = the blob's) on an island at another tick; 'format' when
  the member there has another SHAPE than the sender's (a part more or less, another pending action): the
  client then asks for the island, as after any refusal.

## THE BLOB (little-endian; the island's codec, `src/sim/island/codec.ts`)

| Bytes | What |
|---|---|
| u8 | form, 1 |
| f64 | the island tick the state is of |
| member items | exactly what the island codec writes of a member AFTER its vessel (`wMember`: mode, attended, pilot, tick of birth, revision, the watch, regime and track flags, coast time, force-integrate, near-other, the admitted head, the reservation, the conic and its event when it has one): 30 to 40 bytes |
| u32, uint | the mark of the vessel's shape and the number of its leaves (`vesselLeaves` of src/sim/vessel/leaves.ts: every numeric and boolean leaf of the vessel's own object graph in one fixed order; the mark is a hash of everything else in it) |
| uint n, then n x (uint gap, f64) | the leaves stated: each by the gap to the one before (the first: its index), with its float64. ALWAYS the thirteen of the pose (r, v, q, w); every other leaf only where the server's member differs from what a replica holds |

## THE RULE THAT CHOOSES, AND WHY IT IS EXACT
The island keeps what a replica holds of a member in contact (its shadow: docs/handoff/contact-docking.md 9.2;
now made at the tick a member ENTERS a contact, from its state before that step, so a first touch has one). At
the control tick a member that is due an outcome with no threshold kind and a shadow of the same shape gets
the `state` form: the leaves by which it differs from the shadow, and the pose always (a replica that was put
right by a pose meanwhile differs from the shadow in the pose alone). BEFORE IT IS REPORTED THE ISLAND APPLIES
THE BLOB TO THE SHADOW AND COMPARES THE TWO VESSELS IN THE VESSEL CODEC'S OWN BYTES: only when they are equal
is the `state` form written; else the whole `outcome`. So a replica that held the shadow holds the server's
member to the bit after it, by the codec's own measure, whatever the walk of the leaves knows or does not.

## Sizes (measured by builder 2; the numbers are in the hand-off with the commit)
13 leaves x 9 to 10 bytes and the head: some 170 bytes for a piece that only moved; more by 9 to 10 bytes for
every other number a contact changed (the g-load, the proper acceleration, temperatures in the air).

## Requested change
1. `IslandOpBody` gains `{ op: 'state'; slot: number; state: Uint8Array }` (net.ts, the lead's).
2. The wire: an operation code for it, `slot` as the other bodies', `state` as `outcome.member` (PROTOCOL 9).
3. The client: `applyReported` at the stamp like `outcome`; a 'format' refusal is answered like a 'bound' one.

## Workaround in place
Until the contract has the body the island's `IslandOp` carries it as its own member (`StateOp` of
src/sim/island/api.ts, as `OutcomeOp` and `PoseOp` are), and `Island.compactOutcomes = false` (the default until
the wire knows the operation) keeps every outcome whole.
