Status: resolved (solar-system-sim, 86bd452; first part 2098fa6): the long departure is planned as a finite burn and flown under the prograde hold; the Albatross transfer to Callisto is flown whole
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

## Resolution, final (solar-system-sim, 86bd452)
The request's first option is what flies: a departure that is long against its orbit is held on SAS `prograde`
with the throttle and cut on the osculating energy, by the transfer pilot itself through the player's commands
(`TransferPilot.flyHeld`, src/pilot/generic/transfer.ts). `PilotCore` is unchanged and nothing is asked of it: a
`hold` option of `ManeuverSpec` is not needed.
- The plan is the FINITE burn (transferMath.ts `integrateHoldBurn`, `planEscape`, `aimEscape`): the burn integrated
  with the steering law flown and the engines' spool lag, the ignition time solved so that the coasting
  hyperbola's asymptote is the one the transfer wants through the origin's sphere, the throttle cut when the
  energy the engines' tail will leave reaches the target. The check asked for is part of it: the lowest radius
  of the integrated thrust arc (and of the orbit a kick leaves) against the atmosphere's top plus 10 %; a plan
  below it is refused before ignition.
- The kicks of 2098fa6 are flown the same way (prograde hold, cut on the energy), no longer on nodes.
- Why the Callisto flight still failed after 2098fa6 (it was not the elliptical `ejectionBurn`, which a new test
  holds to 0.001 deg on the old code too): every plan after a burn was made on a state still under thrust.
  `PilotCore` ends a manoeuvre within 3 s of the throttle cut (`flyManeuver`, stage `tail`), the Canopus-N spools
  down with a 10 s time constant, so 30-40 m/s were still to come: kick 2 was planned 322 s before the true perigee
  of the coasting orbit (and flown wholly before it: the perigee rose from 198 to 288 km and the apse line turned
  8.6 deg), and the departure node was computed on a 5.79-day orbit while the craft coasted on one of 6.05 days:
  12.7 hours before the perigee. The transfer pilot now makes no plan while any engine still thrusts. THIS IS
  STILL TRUE OF `PilotCore` FOR EVERY OTHER PILOT: `endManeuver` runs `then` while slow engines spool down, and
  its record of a burn (`planned - left at that moment`) misses the tail (a 3,367 m/s capture reads "82 m/s left
  untrimmed"). Not requested as a change (the transfer pilot waits on its own side); stated for island-core.
Measured on `transfer-albatross-leo-200` to Callisto (tests/unit/solar-system/transferFlight.test.ts,
`SOLAR_SYSTEM_FLIGHTS=callisto`): kicks 1,888 and 1,228 m/s (591 s and 320 s), a 0.6 m/s plane trim at the
apoapsis of the 5.8-day kick orbit, the escape 3,280 m/s in 669 s from 335 s before the perigee to 334 s after
it (planned loss against the perigee impulse 54 m/s; flown within 1 m/s and 0.06 deg of the plan), lowest
altitude of the whole departure 200 km; the departure 6,397 m/s against 6,307 for the one impulse from the
parking orbit (1.4 % finite-burn loss, where the single 27-minute burn under the node's hold lost the ship).
