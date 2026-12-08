Status: open
From: fleet-models (the builder of the fleet's models, 2026-12-07)
Owner path: data/defs/assemblies/kestrel-lf.json, data/defs/parts/atoll-core.json or data/defs/assemblies/atoll.json (part and vehicle definitions: the lead's / fleet-data's)
Blocking: no (both vehicles are presentable and drawn; two joints are drawn wrong until this is answered)

## Problem

Two placements of the fleet's definitions cannot be modelled plausibly with the models the parts must share.

1. **The Kestrel LF's escape tower stands on the face of its docking port.** `kestrel-lf.json` puts `les`
   (part `kestrel-les`) on `port.face`, 0.50 m above the apex cover's top. The same part `kestrel-les` stands on
   the apex cover in `meridian-lunar`, and its model (one model per part definition) puts the boost cover's skirt
   at the capsule's widest ring for THAT placement (`les.tower`: the skirt at `-bounds.yMin + maxDiameterY`). On
   the Kestrel LF the whole boost cover therefore floats 0.50 m above the capsule's shoulder, its window ports do
   not line up with the cabin windows (the crew's sight lines hit the cover), and the port's guide petals stand
   0.26 m into the tower's base plate. Nothing on the model's side can fit both vehicles: the lunar stack must not
   move by a pixel.
2. **The Atoll's aft H port stands on the side of the core with its base plane INSIDE the hull.** `atoll.json`
   places `aft-port` (dock-port-h, base 2.9 m across) at (1.414, 2.0, 1.414) on `core` (atoll-core, radius 2.2 m):
   its flat base plane is 2.0 m from the axis, inside the 2.2 m barrel. Along the barrel's axis the hull stands
   0.2 m above the port's base (it cuts the port's housing); at the port's sides the hull falls away to 1.65 m
   (a gap of 0.35 m under the port's flange). A real side port of this size stands on a saddle (a short
   structure from the curved hull to the flat interface); a saddle 2.9 m across on this barrel reaches 2.5 m
   from the axis, past the core's 5 % bounds (2.31 m), so it cannot be part of the core's model either.

## Evidence

- `tests/unit/vehicle/parts.test.ts`, 'every window the boost cover lists under windowPorts sees out from every
  seat': it names the fault (`solstice-kestrel: sc-les 0.500 m over where its cover fits`) and holds the line
  until the definition changes.
- Pictures: `out/screens/fleet-models/solstice-kestrel/` (the tower's cover over the capsule) and
  `out/screens/fleet-models/solstice-atoll/` (the aft port), named in docs/handoff/fleet-models.md.
- `npx tsx out/scratch/fleet-models/stack.ts solstice-kestrel solstice-atoll` (a scratch print of every part's
  place; not committed): `sc-les ... pos 0,3.650,0` against `les ... pos 0,3.150,0` in meridian-lunar;
  `sc-aft-port ... pos 1.414,2.000,1.414` on `sc-core` of radius 2.2.

## Requested change

1. Either a part of its own for the LF's tower, `kestrel-les-lf` (the same modules and mass, `bounds.yMin` 0.5 m
   lower, a bottom node that receives the port's face), whose model I then author with a cover that encloses the
   port; or the port placed where the tower does not stand on it (for example the tower on the apex cover as in the
   lunar stack and the port under the tower's cover, mated only after the tower's jettison). Either is a change of
   the simulation's definition and the golden-hash question is the lead's.
2. Either the aft port's base plane at the hull's radius or outside it (2.2 m or more, with the port's own skirt
   or a saddle part of its own), or a saddle part `dock-saddle-h` between core and port, or the aft port moved to
   the aft END of the core as the forward one is (fleet-data's own note: "one H at each end" otherwise).

Until then: the tower's cover floats half a metre over the Kestrel LF's capsule on the pad and in the first
minutes of flight (the tower is jettisoned with the service-module fairing), and the Atoll's aft port shows its
hull joint.

## fleet-pads, 2026-12-08: NOT CURED - the two placements are not in the vehicles' files

The lead gave fleet-pads the two VEHICLES' definitions for these faults (data/defs/vehicles/solstice-kestrel.json,
solstice-atoll.json). Neither placement is there: both vehicles are `uses` of assemblies and carry no part of their
own (`"parts": []`), and a use can only say where an assembly's ROOT attaches (`VehicleUseDef`: parent, parentNode,
node, resources). The tower is `les` on `port.face` in data/defs/assemblies/kestrel-lf.json; the port is `aft-port`
at [1.414214, 2, 1.414214] in data/defs/assemblies/atoll.json. Curing them from the vehicles' files means copying
each assembly into its vehicle (some 300 lines each, the assemblies left unused): not done without the lead's word.
What each cure is, once the lead says in which file:
1. Atoll: `aft-port` at [1.555635, 2, 1.555635] (its base plane on the 2.2 m hull, as the four C ports and the
   quads stand) takes it out of the hull; its 2.9 m flange then stands up to 0.55 m off the curving barrel at its
   sides (the hull at 1.65 m from the axis 1.45 m to either side), which a saddle closes - a part of its own
   (request item 2), since the shared `dock-port-h` stands flat on the core's top node too.
2. Kestrel LF: no placement of the shared parts cures it. With `les` on the apex cover (the lunar stack's place,
   where its cover fits the capsule) the port's 0.5 m stands inside the tower's base; on the port's face the cover
   floats 0.5 m. It needs request item 1's part (`kestrel-les-lf`, `bounds.yMin` 0.5 m lower, a bottom node on the
   port's face), whose model fleet-pads or the next vehicle builder then draws; `kestrel-les`'s model stays the
   lunar stack's to the byte.
The pin in tests/unit/vehicle/parts.test.ts stays.

## fleet-pads builder 2, 2026-12-08: the lead's two cures, built; NEITHER COMMITTED (docs/handoff/fleet-pads.md, item 5)

1. Atoll (the lead's cure: the port at the hull's radius on a saddle part): IT DOES NOT FIT UNDER THE FAIRING. With
   the saddle (`dock-saddle-h`, built and measured) the port's base stands at 2.25 m from the axis and its 2.9 m rim
   reaches 3.468 m where the 6.6 m ogive fairing's inner wall is at 3.240 m (parts.test.ts: "sc-aft-port reaches
   through sc-fairing"); on the bare skin it would still reach 3.33 m. The port sits inside the hull because only
   there it fits. The lead's choice: the aft port on the core's aft end (on the axis), a type C port on the side, or a
   wider fairing. Pinned by name in tests/unit/vehicle/seats.test.ts. The saddle's files: out/scratch/fleet-pads/b2/saddle/.
2. Kestrel LF (the lead's cure: `kestrel-les-lf`): built (part, model, assembly line, the pin dropped: parts.test.ts
   green) and kept in out/scratch/fleet-pads/b2/kestrel-les-lf/; the corpus's Kestrel LF blobs (codec v4, recorded
   under the current definition) must be re-recorded and re-pinned before it can be committed green
   (tests/unit/sim-vessel/codec.test.ts, tools/dev/guard-pins.test.ts: not fleet-pads' paths).

## fleet-pads builder 3, 2026-12-08: (a) CURED; (b) the lead's decision is a docking alcove in the hull's model

1. Kestrel LF (a): `kestrel-les-lf` committed with the lead's word on the corpus - solstice-kestrel's two blobs
   (fleet-pad-solstice-kestrel, fleet-orbit-kestrel-lf) re-recorded by corpus/record.ts on an export of the commit's
   files and their two guard pins moved, every other blob and pin byte-identical (docs/handoff/fleet-pads.md,
   builder 3, item 2). The pin in tests/unit/vehicle/parts.test.ts is dropped: every tower stands where its cover
   fits.
2. Atoll (b): CURED by the lead's decision - the port's definition and place stay; the Atoll core's model has a
   faired docking alcove round it (`module.hab` param `alcoves`; builder 3, item 3): a flat land in the port's
   base plane under its whole flange, radiused walls down to it where the barrel stands over it and shoulders up
   to it where the barrel falls away; nothing of the hull inside the port. The pin in
   tests/unit/vehicle/seats.test.ts is dropped. Both placements are drawn right: for the lead to close.
