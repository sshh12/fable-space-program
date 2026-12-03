Status: BUILT (contact-docking builder 2, 2026-12-03, the commit whose subject begins "contact-docking: (builder 2) DOCKING INSIDE ONE ISLAND"). `sameShape` takes a member that is null in a fresh module state (a port's `peer`) as fitting null, a number, a string or a plain object. Proof: tests/unit/docking/dockingOps.test.ts (an island encoded at eight points of a soft capture and after the hard dock, each port naming its peer, decodes and goes on with the hash of the island never encoded). NOT done: no blob of an assembly in the corpus of tests/unit/sim-vessel. Your case "WHAT THE SWEEP FOUND" is red from that commit: request server-persistence-7
From: server-persistence (builder 7)
Owner path: src/sim/vessel/codec.ts (`sameShape`, `partFromSaved`), src/sim/vessel/modules/dockingPortState.ts (`refreshPortStates`)
Blocking: every restart of a universe in which a docked assembly is parked (the rollout row's "parked three-craft assembly"; the decode sweep keeps such a lobby closed)

## Problem
A DOCKED ASSEMBLY WRITTEN BY THE VESSEL CODEC DOES NOT DECODE, under the build that wrote it. Once a vessel's
port states have been brought into agreement with its structure (`refreshPortStates`: a linked port is `hard`
and its `peer` is `{ vesselId, partKey }`), `decodeVessel` refuses the blob:

    vessel codec: part "sc-c-port-1" (dock-port-c): the block of module 0 is a "dockingPort" state that does
    not fit the definition's "dockingPort" module

The fit check compares the saved module state with a fresh one of the definition (`sameShape(createModuleState(md),
sm.state)`); a fresh port has `peer: null`, and `sameShape(null, <object>)` is false (a null model equals only
null or a number). So every port that is docked makes its vessel undecodable. The codec's own round-trip case
of an assembly (tests/unit/sim-vessel/codec.test.ts, "an assembly round-trips") encodes right after `dockMerge`,
before anything refreshes the ports (`peer` still null), which is why it is green.

## Evidence
Found by the server's decode sweep on its first day (server/shard/decodeSweep.ts): a three-craft assembly made
by value (`dockMerge` at `snapPose`, three vehicles of the library), entered into a `UniverseHost`
(`UniverseHost.enter`), written to the store by the host (`vessel_dyn`) and read back at the restart.
- At HEAD de949355, on an export without any uncommitted src/sim: the stored blob of the assembly is refused
  with the sentence above; a single ferry of the same library decodes.
- The live vessel as the host holds it: the two linked ports of the base are `{"state":"hard","peer":
  {"vesselId":"a~solstice-atoll~<tick>","partKey":"solstice-kestrel/sc-port"}}` (and the peers likewise).
- The case that holds it today: tests/unit/server/decodeSweep.test.ts, "WHAT THE SWEEP FOUND" (it asserts the
  refusal; it turns red when this is mended and is then rewritten as an opening).

## Requested change
The codec's, whichever way its owner prefers: `sameShape` accepts an object (or a string) where the model is
null for members that are nullable by their type (the `peer` of a port), or the port's `peer` is written and
read by a field of its own; with a round-trip case of an assembly AFTER `refreshPortStates` (and after a step
of an island that holds it) in tests/unit/sim-vessel/codec.test.ts, and a blob of such an assembly in the corpus.

## Workaround in place
None in src/sim. The server's decode sweep names the row and keeps the lobby closed (it does not delete or
rewrite the assembly). Until this is mended a universe with a docked assembly parked by value cannot be
restarted: the seeding step's assemblies (`POST /ops/seed`, form `vehicles` with several craft) are for one
process's life only, and the stack's rollout case with a parked assembly waits for it.
