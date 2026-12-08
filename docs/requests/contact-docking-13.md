Status: open
From: netcode-client (builder 14, 2026-12-08), by the lead's order (item 2b: the server's builder 17's finding - at some drop heights of a hard landing the replica differs from the server at settled ticks with no explanation the harness accepts)
Owner path: src/sim/island (the island's step and its codec: what a step reads that the bytes do not hold)
Blocking: no for the session (within the reconciliation tolerances: 1e-16 relative); yes for the line "every settled control tick is the server's to the bit" in these scenes

## Problem
AN ISLAND'S STEP IS NOT A FUNCTION OF ITS BYTES IN THIS SCENE: the server's own bytes of a tick, decoded (with the client's
deps or THE HOST ISLAND'S OWN, predict or authoritative) and stepped ONE tick, are not the server's bytes of the next tick.
So no replica can be the server's island to the bit there, whatever the stream carries. Not the stream's, not the replica's.

## Evidence (HEAD 39c19556; probe out/scratch/netcode-client/b14/probes/dockProbe.test.ts flying
out/scratch/server-persistence/b17/pileTrace.test.ts, `PILE_OVER_H=22`, `NET_CONTACT=compact,withhold`; b14/pile-probe-{1,2,3}.txt)
- Reproduced on HEAD: 22 m, compact 61 of 1,504 settled ticks unexplained, stated 92 of 1,478 (builder 17 on 6aac26e5: 61 of
  2,454). First: `i1@112624036471`, the pilot's lander `meridian-lunar` after the pile's first break, in ground contact
  (`vessel.contact.maxForce` 18,823 N), no member touching another (the harness's contact ticks: none in the 12 before), under
  the threshold watch: the compact stream sends its state form at every control tick (outcomes at ..460, ..464, ..468).
- The differing fields (server | replica at ..471): `state.v` (-1.8072428138922469 | -1.8072428138922465, and y, z),
  `vessel.q`, `vessel.w`, `aero.aoa`, `aero.airVelocity`, `gLoad`, `properAccel`, `contact.maxForce` (18823.413732936515 |
  18823.413732936511 at ..470) - the last bits, a contact's force.
- THE DETERMINISM TEST: the server's bytes of ..467, ..468, ..469 and ..470, each decoded and stepped to ..471 - in predict
  mode with the client's deps, in authoritative mode with them, and in authoritative mode WITH THE HOST ISLAND'S OWN `deps` -
  DIFFER from the server's bytes of ..471 in every case (12 to 17 fields, the same ones). The server applied no input in that
  span. What the live island carries from step to step and its bytes do not (a contact's memory - the collapsed leg's rigid
  contact of c4a1810e / 9efd7186, a resting anchor, a solver's warm start) changes the next step's last bits.

## Requested change
Either the bytes hold whatever a step reads (so that `decodeIsland(encode(island))` steps as `island` does - the premise of
every replica and of a restore), or such a member is held to the tolerances by the island's own word (`inContact` /
`contactTolerance` true for it, as for a member that touched another) so that whoever compares islands compares it by them.

## The case that proves it
A ground contact of this kind (the pile at 22 m, or the bare island: a lander crushed on flat ground and sliding), the island
encoded and decoded at every tick of the contact and both stepped on: the same bytes at the next tick.

## Workaround in place
None. The differences at the first unexplained ticks are in the last bits; what the session corrects in the flight (ann: 34
corrections, the largest 34.8 m, 2 resynced) was not traced to them and is not claimed either way.
