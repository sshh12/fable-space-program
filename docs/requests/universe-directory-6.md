# Request universe-directory-6: a carrier for a journaled island input, and an `add` that says how the vessel enters

From: universe-directory (builder 3C, 2026-12-01). To: wire-protocol (the contract, `IslandOpBody`) and
island-core (the two blobs). Lead decision D-A: "an `islandEnter` is not a way to say that something changed".

## What is built with protocol 4 as it is (`src/universe/messages.ts`, `tests/universe/replica-rule.test.ts`)

A session is sent `islandEnter` once when it enters an island and again when it is in another island (a merge,
a split, a fork), when the island's epoch changes, or when it asks (`HostMessages.resync`). Everything below is
carried without it, and a replica fed only these messages has the server's hash at every control tick:

| A call on the server's island | Carried by |
|---|---|
| Another pilot's `controls`, `reference`, and the commands `sas`, `sasMode`, `rcs`, `fineControl` | A CONTROL FRAME: an `islandDelta` at the tick the input was applied at, naming that one member, with its `controls` (`WireControlState`). The replica gives that member's helm the inputs that make the state (`inputsOfControlState`) when it stands at that tick |
| Another pilot's `stage`, `legs` | The island's reliable events `stageFired`, `legsToggled` (only those commands make them); `EventMessage.tick` is the tick the command was applied at (`inputOfCommandEvent`) |
| A member the host takes out (formation: a spent stage leaving, a split that leaves the session where it was, a copy given back) | `islandOp` `remove`, made by the host at the island's tick |
| Everything the island reports (`split`, `destroy`, `rebase`, `outcome`, `pose`) | `islandOp`, as before |

Measured (two pilots in one island, one working the controls for 60 s, the other following her levers; 313
inputs and a staging): the watcher is sent no `islandEnter`; 231 B/s of control frames, 3,107 B/s in all with
a key a second and a delta at every control tick (1,403 B/s with deltas at the 10 Hz floor).

## What protocol 4 cannot carry (each still costs the sessions aboard ONE `islandEnter`: `UNCARRIED` of messages.ts)

1. **Directory inputs of the island**: `seat`, `helm`, `timer` (socket lost and back, latch end, the dead-man
   timers, grace end), `reservation` (grant, denial, release of an Armed copy), `rate`, `mergeAt`, `destruct`,
   and the directory's own `remove` and `add` inputs. They change the island's own state (seats, the merge
   tick, the rate, the tiers), which is in its hash and in no operation.
2. **Another pilot's `abort` and `lights`**: no event names them and `WireControlState` has no bit for the lights.
3. **A vessel that enters** (`Island.add(vessel, options)`: formation, an admitted copy, a merge): the wire's
   `add` holds the vessel alone; the island needs `AddOptions` (`bornTick`, `revision`, the conic and its next
   event, `entering`, `admittedFromHead`) and, for a vessel with pilots aboard, their seats.
4. **The U5 clearing pair** (`Island.setClearing`), and `Island.settle` (a local session's only).

What it costs today: a merge is TWO `islandEnter` for every session of both islands (one when the merge tick is
decided, one at the merge: "moved" for the island that is absorbed, `add` for the one that stays); a split is
one for the sessions that leave and none for those that stay; a pilot who takes or leaves a seat, a lost socket
and a physics-warp change are one each for everybody aboard.

## The change asked for

- **wire-protocol**: one more `IslandOpBody`, `{ op: 'input'; input: Uint8Array }`: a journaled input of the
  island in the island codec's own form, opaque to the wire like `outcome.member`, stamped with the tick it is
  applied at (the message's `tick`), reliable, class 1. And `add` gains `member: Uint8Array | null`: the member
  as the island holds it right after the add (the island codec's member form), which the receiver restores
  after adding the vessel.
- **island-core**: export the input codec the island's own bytes already use for its queued inputs
  (`encodeInput(input): Uint8Array`, `decodeInput(bytes): IslandInput`) and `encodeMember` (it is what an
  `outcome` carries); `applyReported` of `{ op: 'input' }` is `applyInput(decodeInput(...))` at the stamp; of
  an `add` with a member blob, `add` then `restoreMemberBytes`. A `setClearing` as an input (request
  universe-directory-1 asks for the same) puts the clearing pair on this path too.
- With both, `HostMessages.journal` sends every row of kind `input` as that operation and every `add` with its
  member, `UNCARRIED` is empty, and the control frames and the two events stay as the cheap form of the levers
  (a control frame is latest-wins under the budget; the operation is reliable).

Nothing else is blocked on this: the list above is what `HostMessages.entersOf(accountId)` counts by reason.
