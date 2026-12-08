Status: open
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

The island's own cases: tests/unit/sim-island/inputCarrier.test.ts (both kinds round-trip, are found in a queue's bytes,
are refused by a version-5 writer; for each, server and replica one replicated hash at the first landing after, the next
control tick and a second later, a replica not given it is not the server's; the thin senders are the inputs byte for byte;
a journal of both replayed on its checkpoint is the live island byte for byte).
