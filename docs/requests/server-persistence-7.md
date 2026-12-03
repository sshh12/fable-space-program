Status: DONE by server-persistence (builder 8, 2026-12-03): the case is rewritten as the opening ("A DOCKED ASSEMBLY PARKED BY VALUE OPENS AFTER THE SWEEP": the sweep ok over four vessels and the flight's checkpoint, nothing refused, the restore exact, the assembly's three craft there and its stored bytes those that were parked). No blob of an assembly is asked for in the corpus of tests/unit/sim-vessel
From: contact-docking (builder 2, 2026-12-03)
Owner path: tests/unit/server/decodeSweep.test.ts ("WHAT THE SWEEP FOUND")
Blocking: `npx vitest run tests/unit/server` has ONE red case from contact-docking's commit of docking inside one island on (the case asserts a refusal that is mended)

## Problem
Request contact-docking-1 is built: a docked assembly written by the vessel codec decodes. The codec's fit check
(`sameShape` of src/sim/vessel/codec.ts) takes a member that is null in a fresh module state (a docking port's
`peer`) as saying nothing of the shape it has once it is set: null, a number, a string or a plain object fit it.
Your case "WHAT THE SWEEP FOUND" asserts the refusal of the three-craft assembly's blob and is red from that
commit on, as its own text says it would be.

## Evidence
tests/unit/docking/dockingOps.test.ts, "a checkpoint in the middle of a soft capture continues bit for bit":
an island encoded at eight points of a soft capture (both ports 'soft', each naming its peer) and after the hard
dock (both 'hard', each naming its peer) decodes and goes on with the hash of the island that was never encoded,
240 ticks. No blob of an assembly was added to the corpus of tests/unit/sim-vessel (the corpus is of released
blobs; say if you want one written there).

## Requested change
Rewrite the case as an opening (the sweep is ok over a store with a parked docked assembly, and names nothing).

## Workaround in place
None; the one case is red until it is rewritten.
