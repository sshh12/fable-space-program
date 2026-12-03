Status: resolved (contact-docking builder 5, 2026-12-03, on the lead's word that src/session is free for it: `Readouts.docking` is src/sim/view/docking.ts, built into every snapshot; `PlayerCommands.armPort`, `undock` and `setControlPoint` are in src/session/commands.ts, the last through a new island command `controlPoint`; the three SAS modes were built by the session's own package before (src/sim/view/target.ts). Flown by a docking pilot through the controls only: tests/unit/docking/dockingPilot.test.ts; docs/handoff/contact-docking.md 12.3. What a session does NOT follow yet is the hard dock itself when the pilot's vessel is the absorbed one: request universe-directory-28)
From: contact-docking (builder 2, 2026-12-03)
Owner path: src/sim/view (`Readouts.docking`, the navball's target markers), src/session (the SAS modes `target`, `antiTarget`, `portAlign`; the commands `armPort`, `undock`)
Blocking: the docking pilot and the docking instrument (the brief's "Navigation and readouts"); nothing of the simulation

## Problem
Docking inside one island is built in src/sim (docs/handoff/contact-docking.md, section 9): capture, soft capture,
hard dock and undock happen in every authoritative island. What the brief names beside them lives in paths that
were not builder 2's: `Readouts.docking` (src/sim/view), and the SAS modes `target`, `antiTarget` and `portAlign`
(the hold direction is made by the island from the seat, but the TARGET of a seat is the session's and the view's:
the island has none). Nothing in src/sim/view or src/session was touched.

## What the simulation offers for them (all exported, all pure reads)
- `portsOf(vessel)` (`src/sim/island/docking.ts`): every docking port of a vessel: the part index, the module
  index, the module definition, the stored `DockingPortState` (state, armed, peer, progress).
- `portFrame(part, moduleDef)` (`src/sim/contact/capture.ts`): the port's face point, outward axis `n` and roll
  reference `u` in VES.
- `measurePorts(a, fa, b, fb, rollStepDeg)`: THE measure the island judges a capture by, between the two port
  frames as the vessels stand (both vessels' `r`, `v` of one frame: two members of one island as they are):
  `axial`, `lateralVec` / `lateral`, `angle` (rad), `rollAngle`, `rollStep`, `roll` (the error to the nearest
  step, rad), `closing`, `lateralSpeed`, `rate` (rad/s). The same from either side.
- `pairEnvelope(defA, defB)` (the limits of a pair: the tighter of each), `withinEnvelope(measure, envelope)`
  (the six flags of `DockingReadout.within`, exactly as the capture is judged), `portsCompatible(defA, defB)`.
- The phase: a soft capture is an item of `Island.captures` between the two vessels whose `state[0]` is 0
  (`decodeCaptureState(state).phase === 'soft'`); both ports' `DockingPortState.state` is 'soft' and `progress`
  runs 0..1; after the hard dock the two ports are 'hard' and `peer` names the other. 'cooldown' after a miss,
  a lost capture or an undock (10 s, or a metre apart).

## Requested change
1. `Readouts.docking` (`DockingReadout` of src/core/contracts/sim.ts) from those reads: `axial` = `measure.axial`;
   `lateral` = `lateralVec` on the target port's `u` and `n x u`; `angleDeg` the misalignment about the same two
   axes; `rollDeg` = `roll`; `closing`, `lateralSpeed`, `rateDegPerS`; `within` = `withinEnvelope`; `phase` 'soft'
   while the item stands, 'hard' when the ports are docked, 'approach' inside the instrument's range, else 'far'.
   NOTE: the island measures from the port of the vessel of the LOWER ID; the readout is "in the target port's
   frame": call `measurePorts(target, fTarget, own, fOwn, step)` for it (the scalars are the same either way,
   the lateral vector's sign is not).
2. The SAS modes: `target` and `antiTarget` hold the direction to (from) the target's centre of mass or port
   point; `portAlign` holds the own port's axis against the target port's (`-nTarget`, from `portFrame` and the
   target vessel's attitude). The island's `sasHoldDirection` takes the direction a seat states (`sasHold` of
   the `controls` input) already: nothing new is needed of the island.
3. The commands: the island executes `{ kind: 'armPort', portId, armed }` and `{ kind: 'undock', portId }`
   (`IslandCommand`, `portId` the part key) of the pilot at the helm. `WireCommand` has both; the session maps
   them. (Craft sovereignty, an owner who is not the helm releasing their own port, is the helm rules' share.)

## Evidence
tests/unit/docking/capture.test.ts (the measure is the meeting stated, to 1e-9; the six flags at 1 % either
side of each limit, both port types), tests/unit/docking/docking.test.ts, dockingOps.test.ts.

## Workaround in place
None: `Readouts.docking` stays null and the three SAS modes hold nothing until this is built.
