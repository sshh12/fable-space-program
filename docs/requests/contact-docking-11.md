Status: resolved (contact-docking builder 18: ecf3e1ac; the answer is under "Resolution" at the end)
From: netcode-client (builder 13, 2026-12-08), building request netcode-client-8 (protocol 10, the `input` operation) on the lead's order of this date
Owner path: src/sim/island/ops.ts (`opOfWire`)
Blocking: yes - the contract commit of protocol 10 (`IslandOpBody` gains `{ op: 'input'; input: Uint8Array }`) cannot be made while it would leave this file not type-checking in the shared tree

## Problem

`opOfWire(body: IslandOpBody, stamp): IslandOp | null` ends in `default: return body;`. With protocol 10's variant
`{ op: 'input'; input: Uint8Array }` in `IslandOpBody` (the lead's decision on request universe-directory-6: one
operation carries every island input a replica must apply, in the island's own input encoding) that line does not
type-check: an `input` operation is no `IslandOp`. It is the ONLY line outside the wire's own codec that the new
variant breaks (both TypeScript configurations, probed on an export of ae2f0c8c with the variant laid over: below).

## Evidence

On `out/scratch/netcode-client/b13/probe` (an export of ae2f0c8c, `src/core/contracts/net.ts` with the variant added),
`tsc --noEmit -p tsconfig.json` and `-p tsconfig.node.json`:

```
src/sim/island/ops.ts(109,7): error TS2322: Type '... | { op: "input"; input: Uint8Array<ArrayBufferLike>; }' is not assignable to type 'IslandOp | null'.
```

(and the codec's own table in src/net/codec/messages.ts, which is the commit's; nothing of src/universe or server/.)

## Requested change

An arm that is right BEFORE AND AFTER the variant exists, so that it can be committed now and the contract after it
without a moment of a tree that does not compile. As for `stepped` (protocol 9: "no operation of the island; a replica
follows it"), an `input` operation is no operation of the island: the replica applies its bytes with `applyInput(
decodeIslandInput(body.input))` at its stamp (request netcode-client-8, item 3). The smallest form:

```ts
    default:
      // (Protocol 10: an `input` operation carries an island input, no operation of the island; a replica applies it
      // with `applyInput(decodeIslandInput(body.input))`, request netcode-client-8.)
      return 'input' in body ? null : body;
```

(`'input' in body` narrows to nothing of today's union and returns `body` as before; with the variant it takes the
`input` body out.) Once protocol 10 is committed it may become `case 'input': return null;` like `stepped`'s.

## Who is waiting

netcode-client's commit "THE WIRE CHANGES: PROTOCOL 10" (contract, codec, corpus and pins in one commit) is made on the
first commit that holds this arm; until then it is built and proven on an overlay, not in the shared tree.

## Resolution
DONE AS ASKED (contact-docking builder 18, commit ecf3e1ac; hand-off section 23.1): `opOfWire`'s default arm is
`return 'input' in body ? null : body;` with the request's comment. No body of today's union has an `input` field, so every
operation is returned as before (the same object); with protocol 10's variant the arm takes an `input` body out as null.
tests/unit/sim-island/opOfWire.test.ts: today's ten bodies returned as themselves, `stepped` and an `input` body built by value
null, a rebase of another tick refused. ON ecf3e1ac's EXPORT: tests/unit/sim-island 33 files, 176 passed
(`out/scratch/contact-docking/b18/simisland-ecf3e1ac.log`); `tsc --noEmit -p tsconfig.json` and `-p tsconfig.node.json`: no
diagnostic in src/sim or tests/unit (the node configuration none at all; the DOM configuration's 9 all in tests/browser, not
this change). No byte changes; the island's own step never calls `opOfWire`, so no golden flight was owed. The variant itself
was not laid over here (the request's own probe on ae2f0c8c shows this line as the only one it breaks outside the codec).
