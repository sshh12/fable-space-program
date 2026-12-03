Status: open - THE SHAPE IS FIXED AND BUILT IN THE ISLAND (the lead's decision of 2026-12-03: a compact contact outcome). The island's commit is named at the top of docs/handoff/contact-docking.md
From: contact-docking (builder 2, 2026-12-03)
Owner path: src/net (the sender's rules for it; server-persistence builder 8), src/client (netcode-client builder 7: nothing to build but to switch it on in its harness), src/universe (the host sets `Island.compactOutcomes`)
Blocking: the client's line at a break-up (0 resyncs in the staging runs, no piece put back by more than 5 m): whole-member outcomes leave over 40 to 110 ticks

## THE OPERATION: NO NEW BODY IS NEEDED - it is an `outcome` whose `member` is the state form

    { op: 'outcome'; slot: number; outcomes: []; member: Uint8Array }      // member[0] === 0

- With `Island.compactOutcomes = true` (a host's setting like `recordOps`; default false) the island writes, for a
  member that is due an outcome and of which nothing changed but what a step changes, an `outcome` whose
  `member` is NOT the whole member but the island codec's STATE FORM. `isStateOutcome(member)` (exported by
  src/sim/island) tells the two apart: the state form's first byte is 0, which no whole member's blob has (it
  begins with the length of its vessel's blob).
- The wire carries it AS IT CARRIES EVERY `outcome`: the same body, the same bytes field, no new code, no
  change of `IslandOpBody`. (If the wire wants a code of its own for the structure share of a burst, it has the
  first byte to tell by; the island needs none.)
- A replica applies it through `Island.applyReported(op)` at its stamp, as it applies every outcome: nothing to
  build in the client. Refused, changing nothing, with `IslandOpError` 'tick' (`info.tick` = the blob's) on an
  island at another tick, and 'format' when the member there has another SHAPE than the sender's (a part more
  or less, another pending action, an anchor where there was none): answered as every refusal is.
- The stamp, the place in a report (among the outcomes of the control tick, slot order), the checksum, and "at
  most one outcome per member per control tick" are as they were.

## THE ONE RULE THAT DIFFERS FROM A WHOLE MEMBER: IT MUST NOT BE DROPPED
A whole member replaces the replica's copy: only the latest matters. THE STATE FORM IS A DIFFERENCE AGAINST WHAT
THE REPLICA HOLDS (the pose in full, every other number only where it changed since the last outcome the
replica was sent). A sender must deliver every state-form outcome of a member, in order; it is small so that
it can. A sender that does NOT deliver one calls `Island.replicaLost(vesselId)`: the island then no longer
claims to know what a replica holds of the member, and the member's next outcome is WHOLE. (The same call when
a session joins late or a replica was resynced by other means than the island's operations.)

## THE BLOB (little-endian; `encodeStateOutcome` / `applyStateBytes` of src/sim/island/codec.ts)

| Bytes | What |
|---|---|
| u8 0, u8 1 | the mark of the state form, and its version |
| f64 | the island tick the state is of |
| member items | exactly what the island codec writes of a member AFTER its vessel (mode, attended, pilot, tick of birth, revision, the watch, regime and track flags, coast time, force-integrate, near-other, the admitted head, the reservation, the conic and its event when it has one) |
| f64, uint | the mark of the vessel's shape and the number of its leaves (`vesselLeaves` of src/sim/vessel/leaves.ts: every numeric and boolean leaf of the vessel's own object graph in one fixed order; the mark is a hash of everything else in it but the labels) |
| uint n, then n x (uint gap, f64) | the leaves stated: each by the gap to the one before (the first: its index), with its float64. ALWAYS the thirteen of the pose (r, v, q, w); every other leaf only where the server's member differs from what a replica holds |

## THE RULE THAT CHOOSES, AND WHY IT IS EXACT
The island keeps what a replica holds of a member in contact (its shadow: docs/handoff/contact-docking.md 9.2;
with `compactOutcomes` it is made at the tick a member ENTERS a contact, from its state before that step, so a
first touch has one). At the control tick a member that is due an outcome with NO threshold kind and a valid
shadow of its own shape gets the state form. BEFORE IT IS REPORTED THE ISLAND APPLIES THE BLOB TO THE SHADOW AND
COMPARES THE TWO VESSELS IN THE VESSEL CODEC'S OWN BYTES: only when they are equal is the state form written;
else the whole member. So a replica that held the shadow holds the server's member to the bit after it, by the
codec's own measure. Whole as before: a member whose parts, joints or structure changed; one with a threshold
outcome; a piece born of a break-up, a member a blast moved (the island does not know what a replica holds).

## MEASURED (tests/unit/docking/stateOutcome.test.ts; tests/unit/sim-island/replica.test.ts)
| Scene | Whole form | With the state form |
|---|---|---|
| a ferry that comes to rest against a station | 6 outcomes, 2,760 B each | 4 outcomes, ALL state-only, **230 B each** |
| a bump at 0.6 m/s that bounces | 6 x 2,758 B | 4 x **221 B** |
| a crash at 10 m/s (parts destroyed, pieces born) | 9 outcomes, 10,492 B | 1 state-only (230 B) and 8 whole (7,670 B): the pieces of the break are whole once |
| an impact at 300 m/s | 10 outcomes, 9,043 B | all whole |
| island-core's 40 seeded entries, every second one with the form | - | 52 state-only outcomes in 20 runs, the replica by `replicaAgrees` at every control tick |
After every outcome of either form the replica's member is the server's LEAF FOR LEAF (the test compares every
number of the two vessels by its bits); both replicas end in one hash. A late one is refused with its tick.
NOT MEASURED BY THIS BUILDER: the client's staging scenes (the line's 100 seeds) with the form on: the client's
harness sets `compactOutcomes` on its server's islands and must keep the rule above (deliver each, or call
`replicaLost`).

## Requested change
1. The host / the shard: `island.compactOutcomes = true` beside `recordOps` (src/universe, server/).
2. The sender (src/net session, the gateway's budget): a state-form outcome is never thinned by "the latest of a
   member"; one that cannot be delivered is followed by `island.replicaLost(vesselId)`.
3. The client: none in `applyReported`; its harness switches the form on and runs its line.

## Workaround in place
`compactOutcomes` is false by default: every outcome is whole, as before, until 1 and 2 are built.
