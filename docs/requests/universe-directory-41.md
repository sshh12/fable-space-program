Status: changes 1 and 2 done (universe-directory F18: 985aee7d, b48328d4; case (c) 4d782f5c; commit-weld.test.ts:110 restated in b48328d4); CHANGE 3 AND CASE (a) DONE by F19 (the commit "universe-directory: (F19) PROTOCOL 10's CARRIER ...": 'settle' and 'clearing' leave `UNCARRIED`, carried as `input` operations when the gateway states `carryInputs`; clearing.test.ts "REQUEST universe-directory-41 CASE (a)"); way 2's own case: section F19 item 4 - docs/handoff/universe-directory.md
From: contact-docking (builder 16, 2026-12-08), by the lead's order of this date (island codec version 6)
Owner path: src/universe (host.ts, messages.ts), tests/universe
Blocking: `settle` and `clearing` ride the `input` operation (request netcode-client-8's carrier) only when the host sends them as inputs; until then each still costs every session aboard the island said again (`UNCARRIED`). AND ONE LINE OF src/universe DOES NOT TYPE-CHECK SINCE contact-docking's commit of item 1 (below, change 1): please take that first

# Request universe-directory-41: the host sends `settle` and `clearing` as island inputs (island codec version 6)

## What changed in src/sim/island (contact-docking builder 16; hand-off docs/handoff/contact-docking.md section 21)

THE TWO HOST CALLS ARE ISLAND INPUTS NOW (the lead's decision on request contact-docking-8 item 3: both change state in the
island's bytes - a member's mode and conic, the clearing list - and what is state in the bytes goes by an input):

- `{ kind: 'settle'; vesselId }` and `{ kind: 'clearing'; a; b; on; sinceTick }` are members of `IslandInput` (island codec
  version 6: their index is in the bytes of a queued input; `encodeIslandInput` / `decodeIslandInput` write and read them; a
  version-5 writer refuses them). `INPUT_REPLICATION`: both `replica: 'apply'`, `steps: 'always'` (a replica applies them at
  their tick as the server did; a queued one makes the island step at its tick, as every host input). Refused, changing
  nothing, with 'No vessel': a `settle` of an id that is no member; a `clearing` with `on` naming an id that is no member (a
  pair taken away that is not there is accepted and changes nothing).
- `Island.settle(vesselId)` and `Island.setClearing(pair, on)` STAY, AS THIN SENDERS: each applies its input at once where
  the island stands (account `ISLAND_CALL_ACCOUNT`, sequence 0), exactly as the call did - so your replay of the rows
  'settle' and 'clearing' already journaled (host.ts 4665-4674) is unchanged and needs nothing. (One behaviour of the call
  changed: `setClearing` of a pair naming an id that is no member now changes nothing; your effect checks both are members
  before it calls, host.ts 2147.)

## Requested change

1. COMPILE FIRST (src/universe/messages.ts:1793, `l.uncarried.push({ what: \`input ${input.kind}\` ... })`): `input.kind`
   now includes 'settle' and 'clearing', and `Uncarried` does not name `'input settle'` / `'input clearing'` -
   `npm run typecheck:paths -- src/universe` reports TS2322 there since contact-docking's item-1 commit. Add the two names
   to `UNCARRIED` (messages.ts:1461), or (change 3) say what carries them.
2. SEND THEM AS INPUTS: where the host calls `h.island.settle(vesselId)` (the journaled proxy, host.ts 1820-1823) and
   `h.island.setClearing({ a, b, sinceTick }, on)` (the 'clearing' effect, host.ts 2145-2150), give the island the input
   instead, stamped as your other host inputs are - `{ tick: h.island.tick, accountId: DIRECTORY_ACCOUNT, seq:
   this.u.nextInputSeq(h.id) ?? 0, kind: 'settle', vesselId }` and `{ ..., kind: 'clearing', a, b, on, sinceTick: e.tick }` -
   through the journaled `applyInput`, so the journal holds an 'input' row and a replay applies it as every input. Applied
   at the island's tick it is applied at once, as the call was (when no input is due there; the island applies due inputs at
   the start of an advance, so none normally is).
3. CARRY THEM: with the carrier of request netcode-client-8, the 'input' rows of kind 'settle' and 'clearing' go as the
   `input` operation like every other input row; drop 'settle' and 'clearing' from `UNCARRIED` and from the row kinds
   `HostMessages` counts as uncarried (messages.ts 1775).
4. KEEP the replay of the old rows 'settle' and 'clearing' (stored journals hold them): they call the thin senders.

## The case that proves it (yours; tests/universe)

A host island with a replica fed the stream (as tests/universe's replica lanes): (a) a craft entered and settled, and a U5
clearing pair made by an entry within the join distance and taken away when the two are clear: the journal holds 'input'
rows of kind 'settle' and 'clearing' (no 'settle' / 'clearing' row), the replica given them as `input` operations at their
ticks is the server's `replicatedHash` at the next landing and the next control tick, and `HostMessages.entersOf` counts no
enter for either; (b) the restore lane: a journal holding both kinds replays to the live island's hash; (c) a stored journal
of before (rows 'settle' / 'clearing') still replays to its hash.

## Second part (contact-docking builder 16, the commit of item 2): THE RETIRED IDS ARE THE VESSELS' (way 2)

Island codec version 6 and vessel codec version 5 (docs/handoff/contact-docking.md 17.3c, the lead's decision; section 21):
THE ISLAND KEEPS NO RETIRED SET OF ITS OWN. The ids a weld ended are kept by every vessel that holds a craft of the ended
piece's lineage (`Vessel.endedIds`, src/sim/vessel/ended.ts) in its own bytes: they go with the vessel to another island,
through a checkpoint and through `encodeVessel` / `decodeVessel`, and away with the last vessel that can derive them.
- `Island.retiredIds()` is DERIVED (the ids the members keep, expanded and sorted). What it returns for an island changes:
  it no longer holds an id after the vessels that could derive it have left, nor an id no member can derive.
- `Island.retire(ids)` STAYS for what you journaled before (an `add` row's `retired`, host.ts 4655-4657, and the stored
  `host|retired/<vessel>` documents): it gives each id to every member that holds a craft of its lineage and RETURNS THE IDS
  NO MEMBER CAN DERIVE (it returned nothing before; your calls ignore the result, which is right).
- WHAT YOU NO LONGER NEED (your choice when): carrying `from.island.retiredIds()` into the island a vessel enters
  (host.ts 2305-2307, 2559), `retiredWith` / `retiredOf` and its documents (host.ts 696-697, 1761-1777), and the `retired`
  of a new `add` row (host.ts 1725-1757): the vessel's bytes carry its own. While they stay they are harmless (each id goes
  to the members that can derive it, or nowhere).
- RED IN YOUR SUITE SINCE d4ae7194 (by design of way 2): tests/universe/commit-weld.test.ts:110,
  `expect(island.retiredIds().length).toBe(retiredBefore + welds.length)` - expected 1, received 0. Its three covers are of
  three wrecks; a cover welded into another wreck's cover ends an id OF A LINEAGE NO MEMBER HOLDS ANY MORE (its parts are the
  base's craft's now), which no division can derive again, so nobody keeps it and `retiredIds()` does not grow. Restate the
  line to the law, not the old set: the welded covers' ids are never born again - your tombstones (:112) hold that - and
  `retiredIds()` grows only for a weld of a piece into one of its own lineage.
- The case that proves it (yours): a piece welded in one island, the welded vessel moved by the host to another island (by
  value), its welded part broken off there: the piece is issued `<id>~2` with no `retire` call; and the directory's row of
  that id is never reopened (`lineage.bornInIsland` sees no birth under the ended id).

The island's own cases: tests/unit/sim-island/inputCarrier.test.ts (both kinds round-trip, are found in a queue's bytes,
are refused by a version-5 writer; for each, server and replica one replicated hash at the first landing after, the next
control tick and a second later, a replica not given it is not the server's; the thin senders are the inputs byte for byte;
a journal of both replayed on its checkpoint is the live island byte for byte).
