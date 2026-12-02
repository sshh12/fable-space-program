Status: open
From: presentation-sweep
Owner path: src/core/contracts/sim.ts and src/sim/view/snapshot.ts (solar-system-sim, the lead); src/shell/leaveOutcome.ts and src/shell/screensMore.ts (shell-menu); the ship record of src/core/contracts/net.ts with its producers src/session/local.ts and src/universe/messages.ts (universe-directory, the lead)
Blocking: no (every number is right on the Earth and the Moon, which are spheres; off by the bulge on a body with a shape)

## Problem
The screens of the flight show altitudes above the body's true (flattened) surface: the HUD's orbit block, the
MFD's orbit page and the map's labels read the `Asl` members of the snapshot (the condition of review 2 of
solar-system-sim; request solar-system-sim-6; docs/handoff/presentation-sweep.md section 10). Three altitudes
a player is shown are left on the reference radius, and none of them can be put right in the files of the
flight's presentation:

1. **The map's hover text of a vessel other than the active one** (src/map/controller.ts, `tooltipLines`:
   "Altitude ..."). The snapshot states the altitude above the surface of reference for the active vessel only
   (`Readouts.altitudeAsl`, which the hover text of the active vessel reads now). For another vessel the map
   has its position alone and shows `|r| - BodyDef.radius`. The surface radius under a point is
   `surfaceRadius` of src/sim/bodies (ONE function, says the contract of `BodyDef.shape`); the presentation
   does not import the simulation and must not restate it.
2. **The line the shell shows on leaving a flight** (src/shell/leaveOutcome.ts:70-71: "ORBITING · ap × pe" and
   "stays in its orbit (periapsis ...)") formats `Readouts.apoapsisAltitude` and `periapsisAltitude`. The
   `Asl` pair is in the same read-outs.
3. **My Ships** (src/shell/screensMore.ts:21: "Orbiting <body> · ap × pe") formats the `orbit` of a ship record
   (src/core/contracts/net.ts), which has the reference-radius pair only. Its producers:
   src/session/local.ts:972, src/universe/messages.ts:712 and the fakes (src/core/fakes/menuStores.ts,
   src/core/fakes/fakeSession.ts:2029). src/universe/messages.ts:714 also judges "In orbit" against
   "Sub-orbital" on `orbit.periapsisAltitude > top`: the air's top is a height above the surface of reference,
   so over a pole of Jupiter an orbit 974 km up (2,083 km below the reference sphere) is listed as sub-orbital.

## Evidence
- Jupiter (data/staged/bodies/jupiter.json): reference radius 69,911 km, equatorial 71,492 km, polar 66,854 km.
  A vessel 774 km above the equator is 2,355 km above the reference radius; one 974 km above a pole is
  2,083 km below it.
- `grep -n "apoapsisAltitude\|periapsisAltitude" src/shell/*.ts src/universe/messages.ts src/session/local.ts`.
- tests/unit/map-view/shownAltitudes.test.ts, "the hover text of the active vessel states the altimeter's
  altitude": the one vessel whose hover text is right today.

## Requested change
1. The altitude above the surface of reference of EVERY vessel of a snapshot (a member of `VesselSnapshot`
   beside its position, filled where `Readouts.altitudeAsl` is computed). The map's hover text then reads it
   for every vessel, and the stand-in in src/map/controller.ts goes.
2. shell-menu: leaveOutcome.ts formats `readouts.apoapsisAltitudeAsl` and `periapsisAltitudeAsl`.
3. The ship record's orbit states the pair above the surface of reference beside the pair it has (or in its
   place, if no planner reads a record), its producers fill it (`apsisAltitudesAsl` of src/sim/nav/readouts.ts),
   My Ships formats it, and "In orbit" is judged on it.

Must NOT change: the reference-radius members and what pilots and planners read of them.
