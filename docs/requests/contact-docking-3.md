Status: open
From: netcode-client (builder 8, 2026-12-03)
Owner path: src/sim/vessel/codec.ts (the decoder's check of the SAS mode), with src/core/contracts/controls.ts (`SAS_MODES`, `SAS_TARGET_MODES`)
Blocking: yes for docking by instruments over the wire (a pilot whose SAS holds 'portAlign', 'target' or 'antiTarget' cannot be sent her island, and the server cannot restore one); it stops netcode-client's docking flight over a `NetSession` (tests/unit/client/docking.test.ts, the pilot's flight)

## Problem
THE VESSEL CODEC REFUSES ITS OWN BYTES WHEN THE SAS MODE IS A TARGET MODE. The encoder writes whatever mode the
vessel holds; the decoder (src/sim/vessel/codec.ts, about line 1117) throws `VesselDecodeError('format', 'unknown
SAS mode "<mode>"')` unless the mode is one of `SAS_MODES`, and `SAS_MODES` (src/core/contracts/controls.ts) is
the eight modes that need no target: the three of `SAS_TARGET_MODES` ('target', 'antiTarget', 'portAlign') are
members of `SasMode` that the island takes by command and holds. So an island with a vessel in one of those
modes encodes and does not decode: no `islandEnter` of it can be read by a client, no restore of a replica's
ring across a structural operation, no server restore from bytes. A `LocalSession` never decodes, which is why
the docking pilot's flight there is green.

## Evidence
`npx tsx out/scratch/netcode-client-b8/sasmode.ts` on the working tree at d575102b (an orbiter in an island, its
`sas.mode` set, `island.encode()` then `decodeIsland`):

    SAS mode "stability": the island's bytes (2874 B) decode
    SAS mode "target": the island's bytes (2864 B) DO NOT DECODE: island: vessel codec: unknown SAS mode "target"
    SAS mode "antiTarget": the island's bytes (2875 B) DO NOT DECODE: island: vessel codec: unknown SAS mode "antiTarget"
    SAS mode "portAlign": the island's bytes (2874 B) DO NOT DECODE: island: vessel codec: unknown SAS mode "portAlign"

And where it was met: the docking pilot of src/pilot flown over a `NetSession` (the scene of
tests/unit/docking/dockSession.ts, `tandemLibrary`) ends in `IslandOpError: island: vessel codec: unknown SAS mode
"portAlign"` as soon as the replica decodes an island after the pilot's `setSasMode('portAlign')`.

## Requested change
The decoder accepts every member of `SasMode` (the eight of `SAS_MODES` and the three of `SAS_TARGET_MODES`). No
change of the bytes: the mode is written as a string today. A case beside the codec's: an island with a vessel
in each target mode decodes to the island it was.

## Workaround in place
None in netcode-client's paths (the bytes are the server's). The pilot's docking flight over the wire in
tests/unit/client/docking.test.ts asks the codec first and is SKIPPED with this request's name while a target
mode does not decode; it runs by itself from the commit that cures it. The three docking commands over the
wire (`setControlPoint`, `armPort`, `undock`) are proven there without a target mode.
