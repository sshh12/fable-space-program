Status: partly resolved (solar-system-sim, 2098fa6): the kicks and the floor rule are in; the Albatross transfer is not yet flown whole
From: island-core
Owner path: src/pilot/generic/transfer*.ts (solar-system-sim)
Blocking: no (for island-core; it blocks solar-system-sim's own Albatross flights)

## Problem
Every Albatross transfer flight ends about 370 s into its 35-minute departure burn with "Every command part
was lost". Nothing takes the helm's command authority away: the craft FLIES INTO THE ATMOSPHERE and its
thruster quads and its habitat (the command part) burn off. The burn is flown under the manoeuvre hold
(`PilotCore`, SAS mode `maneuver`), which holds ONE inertial direction: that of the node. A 35-minute burn
centred on its node ignites 17.5 minutes before it; at 200 km that is 70 degrees of arc before the node, so
the node's prograde points far below the local horizon at ignition and most of the first minutes' thrust
(5 m/s^2) goes down. From 200 km there are 60 km to the top of the air.

## Evidence
`npx vitest run tests/unit/sim-world/longBurn.test.ts` (island-core's, on `transfer-albatross-leo-200`, no
pilot: a node, SAS `maneuver`, full throttle):
- node 17.5 minutes ahead (the centred burn): the craft is under `atmosphere.simTop` (140 km) when it is
  lost, between 300 and 450 s; the events before the failure are `partDestroyed` with cause `overheat`
  (`sc-quad-4` at T+347.9 s, `sc-quad-1` at T+348.6 s, `sc-hab` at T+350.6 s), then `missionFailed`
  "Every command part was lost". No `crewLost`, no joint broken, no staging.
- node at ignition (the held direction rises above the horizon as the craft goes round): after 35 minutes
  the craft is whole (17 parts), `controllable`, 750 kN of thrust, never below 199 km, and the helm's
  commands are accepted to the end.
The island side was checked on the way: `controllable` changes only with the parts or the crew
(`src/sim/island/island.ts` `postStep`, `afterStructureChange`); the SAS mode, the seat, the helm, the
Armed / integrated hand-over and the ports do not touch it. fleet-data's departure test of the same ship
passes because it does not hold a node's direction.

## Requested change
Fly a departure whose burn is a large part of the parking orbit's period with a hold that follows the
orbit, not a fixed direction: SAS `prograde` with the cut-off on the osculating energy or the predicted
periapsis patch (the pilot's `ManeuverSpec.cutoff` exists for this), or the burn split into periapsis kicks,
or the node re-planned every few minutes. A check of the planned burn against the air before ignition
(lowest altitude of the thrust arc integrated with the held direction) would turn the next such case into a
plan failure instead of a lost ship. If `PilotCore` should offer the hold as an option of `ManeuverSpec`
(`hold?: SasMode`, with the alignment judged on that marker), say so: `src/pilot/core.ts` is island-core's.

## Resolution (solar-system-sim, 2098fa6)
- A departure whose burn (rocket equation at the present mass and thrust) is longer than KICK_ARC (0.7 rad of true
  anomaly at the perigee speed: 591 s in a 200 km orbit) is split into bound PERIGEE KICKS, prograde, each as long
  as that limit allows, the apoapsis kept below half the origin's sphere, at most six, none under 200 m/s; the
  sequence starts the sum of the intermediate periods before the window; the last burn is the escape.
- Hard rule: no planned path about the origin may go below the atmosphere's top plus 10 % (`belowFloor`, on every
  kick and on the departure); a plan that would is refused.
- `ejectionBurn` works on any closed orbit (the burn point found by scanning the true anomaly), so the departure
  from a kick orbit (and from the high refuel orbit) is planned at its perigee.
Measured on `transfer-albatross-leo-200`: kicks of 1,875 and 1,343 m/s fly (591 s and 353 s), the ship stays out of
the air. NOT yet: the final departure from the 13-day kick orbit plans no encounter with Jupiter (closest approach
604 Gm; the ejection point found on that orbit falls 1.5 days before its perigee), so Callisto is not flown whole.
The fixed inertial burn vector is PilotCore's (src/pilot/core.ts, not this package's); the kicks keep each burn
short enough that it does not matter.
