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
