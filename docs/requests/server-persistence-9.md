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

## ADDED BY BUILDER 3 (2026-12-03; commits 319117c1 and 3f1934ea; docs/handoff/contact-docking.md section 10): THE PIECES OF A BREAK ARE STATE FORMS TOO - the sender's facts
- NOTHING NEW TO CALL AND NO CHANGE OF THE BLOB. With `compactOutcomes` the island now follows what a replica
  makes of the step's `split` and `destroy` operations (its twin of the member is cut and destroyed as the
  replica's copy is, the replica's own blast pushes the other twins), so the vessel that broke and every piece
  born of the break are told in the state form. `outcomes` of a state-form outcome may therefore NAME THRESHOLD
  KINDS (`partDestroyed`, `jointBroken`, `touchdown`, `crewLost`), where it was always empty before.
- THE RULE "NEVER DROPPED" NOW RESTS ON THE STRUCTURAL OPERATIONS TOO. A state form is exact for a replica that
  has applied, in order, EVERY operation of the member's island stamped up to it: the `split` or `destroy` that
  cut the piece it is of, and the `destroy` whose blast pushed it. Those were always to be delivered, in order;
  a session that missed one, or that is sent its island whole, is told to the island member by member with
  `replicaLost` (the shard and the client's harness do). `replicaLost(id)` now also reaches every member whose
  twin was cut from that member's twin while both are followed.
- A replica that takes a state form makes the vessel's structure again of the new leaves (`applyStateBytes`;
  nothing for a client to do: it is inside `applyReported`). Before 319117c1 it did not, and a state form that
  changed a leaf the structure derives from (a crew lost) left the replica stepping another vessel.
- WHOLE STILL, and to be budgeted as whole members: a vessel the replica held on the body that a contact broke
  loose (one or two launch clamps a staging run, 0.9 kB each); a member whose shape a threshold changed (a
  canopy that failed, a vessel put to sleep or woken, a capture, a hard dock); a member that broke with no twin
  and what it made and pushed; every member after `replicaLost`, after a host's `applyOp`, on a restored island.
- MEASURED: the client's staging scene at the island's level, the first second from the first `destroy`: 42
  whole members, 49,677 B -> 1 whole (934 B) and 41 state forms (12,772 B). The client's first 100 seeds on
  3f1934ea with `NET_CONTACT=compact,withhold`: a staging run's first second 2.2 whole members (2.2 kB) and
  49.8 state forms (13.8 kB) where fdde4338 had 40.3 (45.3 kB) and 8.5 (2.7 kB); no outcome overtaken by a
  frame; 0 reversals; one island asked for (seed 66, not traced).
- WHAT THE BUDGET STILL DOES NOT CARRY IS NOT THE BURST BUT THE STANDING STREAM OF A WRECK: pieces that lie awake
  on each other are due at every control tick until they sleep: 5,689 state forms, 1.7 MB in the 34 staging
  runs (50 kB a run; the first second is 16 kB of it). A sender that lets a member's state forms go after its
  two seconds must go on withholding that member's poses until its next (whole) outcome has left: seed 66's
  refused pose (23.65 m/s from the replica's copy: 2.4 s of free fall) reads like a pose stated after the
  member's forms were let go. A guess from the number, for the server's builder to confirm or refute.

## Requested change
1. The host / the shard: `island.compactOutcomes = true` beside `recordOps` (src/universe, server/).
2. The sender (src/net session, the gateway's budget): a state-form outcome is never thinned by "the latest of a
   member"; one that cannot be delivered is followed by `island.replicaLost(vesselId)`.
3. The client: none in `applyReported`; its harness switches the form on and runs its line.

## Workaround in place
`compactOutcomes` is false by default: every outcome is whole, as before, until 1 and 2 are built.
