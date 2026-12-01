# solar-system-sim: hand-off

Wave 4.1, MIGRATION_V2 step 4.1c. The Sun-rooted body system, prediction and navigation at solar-system scale,
lazy terrain residency, reach, the transfer pilot and the activation tool. Built 2026-11-24 by one agent in one
context; this file is the running state and the hand-off (PACKAGE_RULES 17). A successor continues from section 0
and `git log -- <owned paths>`.

## 0. State

**Done and committed** (in order): 9346808 body system and prediction; 0b6f6c4 Lambert, transfer planning,
reach, launch windows per pad; f94556a rails at any lead and the prediction acceptance; 7c1403c lazy terrain
residency and the shared tile store interface; c1bb1b2 tools/bodies/activate.mjs; d0980eb requests -1 item 6 and
-2; 2d194e2 the transfer pilot's first form. Second builder (successor, 2026-11-24): 8c41d1a the pilot's Lambert
window, the 3-D departure aimed through the origin's sphere, reach with broken-plane arcs, both settings of the
two defaults tested; fba410b the pilot's takeover in a planet's sphere, Newton corrections, the arrival legs;
2098fa6 perigee kicks and the floor rule. Third builder (2026-11-30): 86bd452 the long departure planned as a
finite burn and flown under SAS holds, the flyby targeting of a moon, Callisto flown whole; then this file,
requests island-core-4 (closed) and solar-system-sim-5; 6e1506b the finite capture; aea04df Mercury flown from the
refuel orbit; 4874538 the Dione flight (open).

**Where the flights stand (final; read section 6).** Seven whole transfers fly under real physics through the
player's commands: Mars from three dates, Venus, Phobos to a closed orbit inside its sphere, CALLISTO ON THE
ALBATROSS from the 200 km orbit (bound, e 0.64; 320 of 10,234 m/s left by the propellant read-out) and MERCURY
from the high refuel orbit (bound, e 0.86; 1,217 m/s left of 9,944 on THREE depot flights, 1,525 of 10,234 on
four). The line for this package (the lead, 2026-11-30): Callisto whole AND two of Mercury, Dione, Miranda by
flight. MET: Callisto, Mercury. NOT MET: the second marginal body. Dione was flown and does not close on this
pilot's rendezvous path (item 0 below); Miranda was not tried.

**The fault that stopped Callisto** was not the elliptical `ejectionBurn` (item 0 of the list this replaces): a
test holds it to 0.001 deg and 0.1 m/s on ellipses of e 0.3 to 0.97 with the apse line up to 10 deg off, and it
passes on 2098fa6 too. The fault: every plan after a burn was made on a state still under thrust. PilotCore ends
a manoeuvre within 3 s of the throttle cut; the Canopus-N spools down with a 10 s time constant, so 30-40 m/s
were still to come, and near escape the period moves by hours per metre per second. Measured on 2098fa6: kick 2
planned on a period of 15,814 s where the coasting orbit has 16,173 s, so it was flown wholly before the perigee
(the perigee rose from 198 to 288 km, the apse line turned 8.6 deg); the departure node computed on a 5.79-day
orbit (500,097 s) while the craft coasted on one of 6.05 days (523,029 s and still growing): 12.7 hours before
the perigee, about 150,000 km out, hence "misses Jupiter by 604 Gm".

**Not done** (in the order a successor should take them):
0. DIONE (four depot flights, full tanks; `SOLAR_SYSTEM_FLIGHTS=dione`, run by name only, expects success and
   FAILS). As flown at 4874538: window 208 days after 2030-01-11, 1,718 days; plane trim 0.5 m/s; escape 4,522 m/s
   in 1,234 s (the perigee impulse 4,310: loss 213, 4.9 %; 0.071 deg off the wanted asymptote); corrections 0 and
   8; at Saturn the approach 64, the capture 1,271 at a periapsis 35,000 km inside Dione's orbit, THE ORBIT RUNS
   AGAINST DIONE'S: reversed at the apoapsis for 570, the phasing 2,347, its trim 434, then the final trim is
   refused (over 60 m/s): 1,110 m/s left by the read-out where the velocity match with Dione from that phasing
   orbit (e 0.49) needs about 2,200. What it proves: NOT that the hardware cannot (the ideal sum at Saturn, from
   the excess of 5,984 m/s to Dione's circular speed at its orbit radius, is 5,364 m/s: with the departure flown
   that is about 9,990 of 10,234), but that this rendezvous path wastes over 1,000 m/s that Dione's margin (under
   250 m/s) does not have. What to build: (a) the heliocentric and sphere-edge corrections of a tiny moon aim the
   PROGRADE hyperbola in the moon's plane with its periapsis on the moon's orbit (the first two components of
   `flybyResidual`; today `rendezvousTick` case 0 sets the radius and the plane's node, not the sense); (b) the
   capture at the planet goes straight into the phasing orbit (the period that brings the moon a standoff ahead at
   the next periapsis), not into the 0.3-sphere ellipse and down again; (c) the match at that periapsis. Then the
   sum at the planet is the ideal one plus trims.
1. MIRANDA (three depot flights give 132 m/s by the count, four 423; a 5,600-day cruise: `fly` allows 8 years,
   raise `maxSimTime`): the same rendezvous, so after item 0.
2. Enceladus, Io and Mimas are no longer this package's (the lead: no docked start until contact-docking).
3. The escape is aimed at the planet's centre; for a moon the first correction then moves the flyby to the
   tangent prograde pass and its timing (164 m/s for Callisto at day 5 of the cruise). Aiming the escape at that
   B-plane point and arrival time (the arrival date is free within the moon's period) would save most of it.
4. The planning service (`PlanningService` of session.ts) is not wired by this package: `LocalSession` is
   universe-directory's (4.2). Its five calls map to functions here (section 2, "For the planning service").

**Decisions taken, and why**
- `PredictOptions.encounterRevolutions` defaults to 1 (v1's window), not ARCHITECTURE 8.4's three periods: as the
  default the three-period search changes the World's `patches` block at a recorded state of island-core's
  snapshot reference (qa-translunar's start) and not the flight (mission 36 of 36 at the golden with it on).
  `THREE_PERIOD_ENCOUNTER_SEARCH` is exported for the planners; request solar-system-sim-1 item 1 asks island-core
  to take the default at a re-record.
- The 'auto' SOI rule test of tests/unit/sim-orbits/bodies.test.ts now asserts the v2 rule: the ONE sim-orbits
  assertion changed, and it is the brief's rule, not a regression. `soiRadius: 'auto'` is min(Hill, max(a (m/M)^0.4,
  2.5 R)) (ARCHITECTURE 8.1 table; the brief's SCOPE); v1's rule was the Laplace radius a (m/M)^0.4 alone. For the
  Moon the Hill radius binds: 61.5e6 m against 66.1e6 m. WHERE EACH APPLIES: 61.5e6 m only to a Moon declared
  'auto', which no library does (the synthetic test builds one); the Moon of data/defs/bodies/moon.json and of
  data/staged/bodies/moon.json states 66,100,000 m, so the original mission, the golden and every flight use the
  pinned 66.1e6 m (tests/unit/solar-system/bodySystem.test.ts holds both: the pinned value in both libraries and
  what the rule would give). The Earth of the staged library also states its sphere (924,776,246 m).
- The transfer pilot carries its own Lambert (transferMath.ts) because src/pilot may import only src/core
  (tools/dev/boundaries.test.ts); tests/unit/solar-system/transferMath.test.ts holds it to src/sim/orbit/lambert.ts.
  Moving `solveLambert` to src/core/math (the lead's) would let both share one; not requested (nothing depends on it).
- The flights start in the departure plane: the scenario's parking orbit holds the window's asymptote (a player
  launches at the window). From a fixed plane the pilot costs the true 3-D ejection and refuses a window it
  cannot reach; the 2033 Mars window needs 56 deg.
- `ReachOptions.brokenPlane` and long `searchSpan`s stay OFF by default: fleet-data's reach table holds its numbers
  (request -3 asks it to take them).
- The terrain provider's default stays `preload: 'all'` (v1's behaviour for every existing caller: the terrain
  guard, the mission, the tile workers and the planet-bake tests create providers and query at once).
  `preload: 'launchSystems'` is what a Sun-rooted library needs (request -1 item 6; the activation package).
- Synchronous terrain queries never start a load: a load no step awaits would make the simulation depend on I/O
  timing. Loads start at `ensureLoaded`, `prepareTile` and `loadBody`.
- Warp limits: a stated list shorter than the rails levels is completed from the default (request -2): Earth and
  the Moon load unchanged when the table grows to nine levels.

**The golden and the second builder.** None of the files changed after 2d194e2 is on the mission's import graph
(src/pilot/generic/transfer*.ts, src/sim/nav/transfer.ts and reach.ts are imported by tests and tools only;
`grep` of src for them finds no importer outside src/sim/nav and src/pilot/generic) and the one data file added,
data/defs/scenarios/transfer-albatross-leo-200.json, starts at the library's earliest start (938240818.84, so the
reach default `fromUt` is unchanged) and is not flown by the mission: the golden 72c0893583aa427d is unaffected by
reasoning from the import graph; the mission was not re-run (the flights and the blocker were checked on a clean
worktree of 8c41d1a outside the repository, data/tiles and node_modules linked).

The last round's one change on the mission's graph, src/terrain/provider.ts, only adds two authority members
(`pinnedBand`, `stableHeightAt`); no existing query changes, so the golden of that day (27dd19a26303c181,
island-core's) is unaffected by reasoning; the mission was not re-run by this package.

**The golden during this package.** At 12:53 the shared tree's `npm run test:mission` failed its golden
(2cc620fabf5771ee, 596,933 steps). Flown from a clean worktree of HEAD (b6d80ab, every commit of this package in
it) with the site files before and after fleet-data's pads: 72c0893583aa427d both times. The change came from
uncommitted work in src/sim/world at that moment (island-core's), not from this package.

## 1. How to run and verify

```
npm run typecheck:paths -- src/sim/orbit src/sim/bodies src/sim/frames src/sim/nav src/terrain src/pilot/generic tools/bodies tests/unit/solar-system tests/unit/sim-orbits tests/unit/terrain-core
node tools/dev/heavy.mjs --class=cpu -- npx vitest run src/sim/orbit src/sim/bodies src/sim/frames src/sim/nav src/terrain tests/unit/sim-orbits tests/unit/solar-system tests/unit/terrain-core
node tools/dev/heavy.mjs --class=cpu -- node tools/bodies/activate.mjs --dry-run
SOLAR_SYSTEM_VERBOSE=1 npx vitest run tests/unit/solar-system --silent=false     # prints the measured numbers and the reach table
SOLAR_SYSTEM_FLIGHTS=arrival node tools/dev/heavy.mjs --class=cpu -- npx vitest run tests/unit/solar-system/transferFlight.test.ts   # the arrival legs (section 6)
node tools/dev/heavy.mjs --class=cpu -- npm run test:mission                     # the golden
```

The terrain guard (`tests/unit/terrain-core/terrain-guard.test.ts`, the lead's) changes in exactly the 884 points
the migration names when fleet-data's new pads are in the site files (289 of pads:ka-lae, 594 of pads:madrakah,
1 of site:madrakah); with the site files before them it is 0 points changed on this package's code (measured
against HEAD's provider). Re-recording it is the lead's.

## 2. Public API (exact signatures)

### src/sim/bodies
- `createBodySystem(defs: DefLibrary): BodySystem` (unchanged signature). New on `BodySystem`:
  `orbitNormal(id, ut): Vec3 | null`; `sunDirectionAt(bodyId, rBci, ut): { dir; distance }`;
  `sunVisibilityAt(bodyId, rBci, ut): number`; `sunVisibility(posRoot, ut, bodyId?)` (restricted to the planet
  system); `surfaceRadius(id, dirFixed): number`; `boundaryOf(bodyId, r, v, lostDistance): 'lost' | 'photosphere' | null`.
  `stateRelative` goes through the lowest common ancestor. `BodyInfo` gains `ephemeris: OrbitEphemeris | null`,
  `warpAltitudeLimits`, `surface`, `systemId`.
- `ephemeris.ts`: `interface OrbitEphemeris { stateAt(ut); bounds(t0, t1): { rMin; rMax; vMax }; normalAt(ut); meanPeriod }`;
  `class SecularKeplerEphemeris(def: KeplerOrbitDef, mu, qPlaneToBci)` (rates, fitted mean motion, exact derivative;
  `elementsAt(ut)`); `KeplerEphemeris` unchanged in arithmetic; `SunLowPrecisionEphemeris(inverted = false)`.
- `shape.ts`: `surfaceRadius(body, dirFixed)`, `altitudeAboveSurface(body, rFixed)`, `surfaceRadiusRange(body)`,
  `hasNoSurface`, `floorAltitude(body): number | null`, `belowFloor(body, rFixed)`, `DEFAULT_WARP_LIMIT_RADII`,
  `defaultWarpAltitudeLimit(body, k)`, `warpAltitudeLimitsOf(body): readonly number[]`, `RAILS_LEVELS`.

### src/sim/orbit
- `patches.ts`: `DEFAULT_MAX_PATCHES = 16`, `MAX_PATCH_SPAN` (40 y), `DEFAULT_ENCOUNTER_REVOLUTIONS = 1`,
  `THREE_PERIOD_ENCOUNTER_SEARCH = 3`, `PredictOptions.encounterRevolutions?`. An open patch inside an SOI runs to
  its exit; about a body without one the horizon restarts at every SOI change.
- `events.ts`: `soiStepFloor(o, rsoi, childBounds)` (min(30 s, SOI / 4V)); `findSoiEntry` on any child ephemeris;
  `closestApproaches(system, o, targetId, tFrom, tTo, samples = 64, maxCount = 2)` adaptive over the window
  (`CLOSEST_APPROACH_MAX_SAMPLES`); `findImpact` ends a trajectory at a giant's floor and on a spheroid.
- `chainApproach.ts`: `chainClosestApproaches(system, own, target, opts?: ChainApproachOptions): ChainApproach[]`,
  `ownChain(current, planned)`, `chainOf(patches): ChainEval`, `targetApproachMarkers(approaches, otherVesselId): Marker[]`.
  `ChainApproach = { ut, distance, relSpeed, self: { bodyId, r }, target: { bodyId, r }, onForecast }` (the
  contract's `ClosestApproach`).
- `lambert.ts`: `solveLambert(mu, r1, r2, tof, prograde = true, refNormal = +Z): { v1, v2, dnu } | null`.
- `longLead.ts`: `propagateAtTick(o, epochTick, tick): StateVector`, `reducedTimeOfFlight(o, epochTick, tick)`,
  `periodDD(o)`.

### src/sim/nav
- `target.ts`: `relativeState(system, own: BodyState, target: BodyState, ut): RelativeState` (target minus own;
  `range`, `rangeRate`); `lvlhFrame(r, v)`, `lvlhOffset(own, target)`, `LVLH_MAX_RANGE_SHARE = 0.1`,
  `vesselRelativeInclination(own, target)`, `vesselTargetReadout(input: VesselTargetInput): TargetReadout`,
  `navballTargetVectors(system, own, target, ut): { targetDir; relativeVelocity }`.
- `navball.ts`: `NavballInput.relativeVelocity?` (relative markers; mode 'target' shows it as prograde).
- `transfer.ts`: `hohmannTransferTime`, `hohmannPhaseAngle`, `synodicPeriod`, `departureDeltaV`, `captureDeltaV`,
  `phaseAngle(system, fromId, toId, ut)`, `transferArc(system, fromId, toId, departUt, tof, cost?)`,
  `brokenPlaneArc(system, fromId, toId, departUt, tof, breakShare, cost?)`, `BROKEN_PLANE_SHARES`,
  `bestTransfer(system, fromId, toId, fromUt, toUt, opts?)` (`opts.brokenPlane`), `transferWindows(...)`;
  `TransferArc` (`breakUt?`, `breakDeltaV?` on a broken-plane arc).
- `reach.ts`: `deltaVToOrbit(defs: DefLibrary, bodyId: string, options?: ReachOptions): ReachResult`;
  `ReachOptions = { originId?, parkingAltitude? (200 km), refuel?: 'none' | 'highOrbit' | 'moonOrbit',
  aerobrake? (true), method?: 'lambert' | 'hohmann', fromUt?, searchSpan? (one synodic period; longer: one period
  at a time), brokenPlane? (false) }`; `ReachResult = { bodyId, originId,
  total, beforeRefuel, afterRefuel, refuel, legs, allowances: { burnLosses, corrections }, aerobraked, capture:
  { kind, periapsisAltitude, apoapsisAltitude }, transferTime, departUt }`; `launchBodyOf(defs)`,
  `lowOrbitRadius(system, id)`, the stated allowances `BURN_LOSS_SHARE` (2 %), `CORRECTION_PER_INTERPLANETARY_LEG`
  (30 m/s), `CORRECTION_PER_MOON_LEG` (10 m/s), `CAPTURE_APOAPSIS_SOI_SHARE` (0.1), `REFUEL_HIGH_ORBIT_SOI_SHARE` (0.4).
- `launchWindow.ts`: `launchWindowsForPad(system, pad: { bodyId; latitude; longitude; elevation }, targetBodyId,
  fromUt, toUt, opts?): PadLaunchWindow[]` (the contract's `LaunchWindow`).

For the planning service (universe-directory): `predictPatches` = `predictPatches(system, state, ut, nodes,
{ encounterRevolutions: THREE_PERIOD_ENCOUNTER_SEARCH, ... })`; `closestApproaches` = `chainClosestApproaches(system,
ownChain(current, planned), targetChain, { count, horizon, targetHeadUt })`; `launchWindows` =
`launchWindowsForPad`; `describeConic` = the markers of a patch (`predictPatches` of the conic's state);
`proximityPlot` = `lvlhOffset` sampled along the two chains.

### src/terrain
- `TerrainAuthority.pinnedBand(bodyId): number` (the resident level's data wavelength, lambda0 2^-R) and
  `.stableHeightAt(bodyId, dir, lambdaMin)` (heightAt at max(lambdaMin, pinnedBand): a read-out's height, independent
  of the cache; request island-core-3).
- `TerrainProviderOptions.preload?: 'all' | 'launchSystems' | readonly string[]` (default 'all'),
  `.sharedStore?: SharedTileStore`. `TerrainAuthority` gains `preloadedIds`, `loadedBodies()`,
  `loadBody(bodyId, slot?)`, `release(slot)`; `TerrainDiagnostics` gains `residency` and `unloadedQueries`.
- `sharedStore.ts`: `SharedTileStore { peek(key); acquire(key): Promise<SharedTile | null>; release(key); capBytes }`,
  `SharedTileKey`, `SharedHeightTile`, `SharedU8Tile` (implemented by server-persistence).
- `BodyTerrainDef.residentLevel` is honoured (min with the manifest's level).

### src/pilot/generic
- `transfer.ts`: `createTransferPilot(defs, scenario, opts: TransferPilotOptions): TransferPilot`;
  `TransferPilotOptions = { targetId, periapsisAltitude?, captureApoapsisShare? (0.3), correctionDelay? (5 d),
  windowSpan? (0.8 synodic period), onLog? }`; `TransferPilot.flown` (delta-v per burn label), `.chosenWindow`,
  `TransferPilot.defaultPeriapsisAltitude(defs, bodyId)`; constants `WINDOW_SPAN_SYNODIC_SHARE`, `LATE_CORRECTION_LEAD`,
  `LATE_CORRECTION_CRUISE_SHARE`, `APPROACH_TOLERANCE_SHARE`, `MOON_FLYBY_SHARE` (1), `MOON_AIM_SOI_SHARE` (0.3),
  `MOON_LATE_CORRECTION_RADII` (3), `MOON_LATE_CORRECTIONS` (3), `MOON_LATE_CORRECTION_MIN_LEAD` (2 h).
- `transfer.ts`, the long departure: `TransferPilot.escape: EscapeRecord | null` (the escape as planned and as
  flown: `centreUt`, `ignitionUt`, `cutoffUt`, `wanted`, `planned`, `plannedDeltaV`, `impulsive`, `outOfPlane`,
  `lowestAltitude`, `flownDeltaV`, `flown`, `flownAngle`); constants `KICK_ARC` (0.7 rad), `KICK_APOAPSIS_SOI_SHARE`
  (0.5), `KICK_MOON_CLEARANCE` (0.9), `MAX_KICKS` (6), `MIN_KICK` (200 m/s), `KICK_FLOOR_MARGIN` (0.1),
  `HOLD_ALIGN_LEAD` (420 s), `HOLD_ALIGN_TOLERANCE` (5 deg), `HOLD_ALIGN_PATIENCE` (60 s),
  `ECCENTRIC_DEPARTURE_LEAD_PERIODS` (1.25), `PLANE_TRIM_TOLERANCE` (0.02 deg), `ESCAPE_IN_PLANE_LIMIT` (1e-3 rad),
  `CAPTURE_RESERVE` (5 m/s), `CAPTURE_BOUND_MARGIN` (0.02).
- `transferMath.ts`, finite burns: `interface BurnEngine { thrust; ve; spoolUp; spoolDown }`, `type HoldDirection =
  'prograde' | 'retrograde' | 'normal' | 'antinormal'`, `holdDirection(hold, r, v): Vec3`,
  `velocityAfterTail(hold, r, v, accel, spoolDown): Vec3`, `orbitalEnergy(mu, r, v)`,
  `integrateHoldBurn(mu, r0, v0, ignitionUt, mass0, eng, hold, stop: (r, vAfterTail) => boolean, maxDuration,
  lever = 1, step = 0.5): FiniteBurn | null` (`FiniteBurn = { ignitionUt, cutoffUt, endUt, r, v, mass, deltaV,
  minRadius }`), `asymptoteOf(mu, r, v): { dir; vinf } | null`, `planEscape(mu, r, v, nowUt, mass, eng, vinf,
  earliestUt): EscapePlan | null` (`EscapePlan = { burn, vInf, inPlaneError, outOfPlane, centreUt, impulsive }`),
  `aimEscape(mu, r, v, nowUt, mass, eng, soi, origin, parent, muParent, target, arriveUt, vInf0, earliestUt):
  EscapeAim | null` (`EscapeAim = { plan, vInf, exitUt, exit, residual, miss }`), `ESCAPE_ANGLE_TOLERANCE` (2e-5
  rad), `CIRCULAR_ECCENTRICITY` (0.02).
- The finite capture: `transferMath.ts` `stateOnAnyConic(c, t)`, `planCaptureBurn(mu, r, v, nowUt, mass, eng,
  energy, floor, earliestUt): CapturePlan | null` (`CapturePlan = { burn, periapsis, lowest, feasible, periapsisUt,
  impulsive }`); `transfer.ts` `TransferPilot.capture: CaptureRecord | null` (`bodyId`, `periapsisUt`,
  `approachAltitude`, `ignitionUt`, `cutoffUt`, `plannedDeltaV`, `impulsive`, `lowestAltitude`, `floorAltitude`,
  `apoapsisShare`, `flownDeltaV`), constants `CAPTURE_GROUND_MARGIN` (10 km), `CAPTURE_RAISES` (3),
  `CAPTURE_WIDER_SHARES` (0.6, 0.9). tests/unit/solar-system/flightPlane.ts: `refuelStart(targetId, fromUt, toUt,
  floorInclinationDeg, parkingAltitude): Promise<RefuelStart>` (the cruiser in the high refuel orbit set for a window).
- `transferMath.ts`: `lambert(mu, r1, r2, tof, refNormal)`, `stateOnConic(c, t)`, `positionOnConic(c, t)`,
  `bodyStateAt(body, parent, t)`, `closestToMoon(c, t0, t1, moon, planet)`, `ejectionBurn(mu, r, v, vinf, nearDt):
  EjectionBurn | null`, `stateAfterBurn`, `aimDeparture(mu, r, v, nowUt, soi, origin, parent, muParent, target,
  arriveUt, vInf0, nearDt): DepartureAim | null`, `windowArc(w, departUt, tof)`, `bestWindow(w: WindowSearch):
  WindowArc | null`, `synodic`, `captureDeltaVFromExcess`, and v1's `hohmann`, `ejectionDeltaV`, `ejectionPoint`,
  `timeToDirection`, `captureDeltaV`, `meanOrbit`, `phaseAngle`, `relativeTo`.

### tools/bodies
- `node tools/bodies/activate.mjs [--dry-run] [--keep] [--skip-start-time]`; `npx tsx tools/bodies/activate-check.ts --defs <root> [--reference <root>]`.

## 3. Acceptance, measured

(Machine shared with five other packages; timings provisional.)

| Criterion | Result |
|---|---|
| Every existing sim-orbits test passes unchanged on the 3-body library; trajectory guard green | Met with ONE assertion changed (the synthetic 'auto' SOI rule, section 0); 141+ sim-orbits tests pass; the trajectory guard and the golden pass (mission 36 of 36, three runs; section 0 for the shared-tree episode) |
| Staged library: Sun declination at Earth within 0.0035 deg of v1 over 2029-2031 | Met: 0 deg (the same expression; angle < 1e-12 rad) |
| checkStartConstraints passes for lunar-direct's start on the staged library | Met (tests/unit/solar-system/startTime.test.ts); findStartTime on the activated library REPRODUCES start-time.json (activate.mjs --dry-run) |
| Bodies within their Horizons tolerance through the runtime ephemeris | Met: all 29 judged bodies at the held-out instants (worst against tolerance: Mimas 9.14 of 10.9 deg, Miranda 1.69 of 1.85, the planets at most 0.088 of 0.1 deg); runtime = reference evaluator to 1e-11 relative |
| LEO departure with 3,600 m/s: earth soiExit and a heliocentric patch | Met: earth soiExit after 3.2 d, then a closed heliocentric patch of 442 d |
| Mars at 4,000 km 120 days later: a Mars patch WITH periapsis marker | Met: sun soiEnter at 117.8 d, Mars patch 4.3 d long, periapsis at 4,000 km (within 1 km) |
| Phobos' SOI (16.6 km) entered at 2 km/s | Met: the Phobos patch lasts about 16 s |
| A Neptune approach finds Triton | Met |
| Chain closest approaches against brute force at 1 s: 1 m, 0.1 s; cost at most 1 ms for three LEO orbits | Met (two LEO orbits, a 14 km/s head-on pass, a lunar arrival across an SOI change); 0.08 ms for three LEO orbits |
| Rails of every body and a craft at 1e7x for 250 years: phase error under 1 mm of arc; no NaN | Met with `propagateAtTick` (double-double reduction): 1.2e-5 mm of arc for a low orbit over 47,337 frames; every body finite at every frame. The plain float64 `propagate(o, tick / 120)` is 6 mm: the island should take `propagateAtTick` for rails (not requested yet; a numerics change of island-core's) |
| Transfer pilot: Mars from 200 km with 6.5 km/s, three dates; Venus, Titan or Callisto, Phobos | MET, six whole flights, gated, re-flown at 86bd452: Mars x3 (4,871 / 4,739 / 4,467 m/s of 6,517; bound e 0.959 / 0.959 / 0.960; 17 s wall each), Venus (4,307 m/s, e 0.934, 17 s), Phobos (6,017 m/s, a closed orbit inside its 16.6 km sphere above its highest ground, e 0.031, 32 s), CALLISTO on the Albatross (9,890 of 10,234 m/s by the propellant read-out, 9,810 by the pilot's record; bound e 0.684, periapsis 109 km, apoapsis 10,990 km; 919.7 d; 97-106 s wall) |
| THE OPEN LINE (the lead, 2026-11-30): Callisto whole on the committed deep-space ship, AND two of Mercury, Dione, Miranda by flight, each margin as flown | TWO OF THREE PARTS MET. Callisto: met (320 m/s left of 10,234). MERCURY: MET, and it closes on THREE depot flights: 1,217 m/s left of 9,944 by the read-out (8,727 spent where the table's `after` is 9,721); on four, 1,525 of 10,234. The second marginal body: NOT MET. Dione flown, fails at Saturn on the pilot's rendezvous path with 1,110 m/s left and about 2,200 still needed; Miranda not tried (section 0 items 0, 1) |
| The capture as a finite burn (added) | Callisto: 3,373.7 m/s flown of 3,374.5 planned against the node's impulse of 3,367 (loss 8 m/s, 0.24 %), 460 s, lowest 100.7 km, the orbit left as planned (periapsis 91.8 km). Mercury: 5,095.2 flown of 5,095.8 planned against 5,020 (loss 76 m/s, 1.5 %), 861 s, lowest 91.4 km, periapsis left 60 km (floor 14.6 km). fleet-data's model charges these legs 0.8 % and its cap of 25 %. `planCaptureBurn` against an independent integrator: the same orbit within 0.1 % of the semi-major axis and 200 m of the periapsis |
| The escape as a finite burn (added) | Planned loss against the perigee impulse 54 m/s of 3,227 (1.7 %) from the kick orbit, flown within 0.7 m/s, 0.8 m/s of excess speed and 0.062 deg of the plan; the whole departure 6,397 m/s against 6,307 for one impulse from the parking orbit (1.4 %); lowest altitude 200 km. `planEscape` against an independent integrator: asymptote within 0.02 deg in the plane, excess within 1 m/s, on five orbits (tests/unit/solar-system/transferBurn.test.ts, 13 tests) |
| deltaVToOrbit: Mars, Jupiter, Mercury against hand values to 2 %; the table for 32 bodies with and without refuel | Met (Hohmann legs against a hand computation: within 2 %); the table with the broken-plane and seven-year columns: section 4 |
| Read-out heights independent of the cache (request island-core-3, added) | Met: `stableHeightAt` equal to the bit at the request's point before and after an unrelated 30 km disc is made resident, where `heightAt` moves 0.098 m (tests/unit/terrain-core/readoutHeight.test.ts); the Moon's pinned band 2,665.1 m |
| Terrain guard green; 27-body provider within 10 % of today's two-body provider; a body released after its last slot | Met: 27 bodies ('launchSystems') 625 ms and 162.8 MiB against the two-body provider's 737 ms and 162.8 MiB; release tested (every tile dropped). Guard: section 1 |
| Measured: heliocentric predictPatches (budget 20 ms); body snapshot for 32 bodies | 0.14 ms (LEO departure through the Sun's sphere), 0.24 ms (heliocentric Mars flyby); buildBodySnapshots 38.5 us |

## 4. Reach (deltaVToOrbit from a 200 km parking orbit; km/s; against the Albatross's 10.9 with full tanks)

The default profile (a direct Lambert arc, windows departing in the first synodic period from 2029-09-24) and
the profile with `{ brokenPlane: true, searchSpan: 7 years }`; the refuelled columns are before + after the
high-orbit refuel:

| Body | Default | Default, refuelled | Broken-plane + 7 y | Same, refuelled | Transfer (d) |
|---|---|---|---|---|---|
| mercury | 15.26 | 3.19 + 12.07 | 12.22 | 3.19 + 9.03 | 95 |
| venus | 3.65 | 3.19 + 0.46 | 3.61 | 3.19 + 0.41 | 161 |
| mars | 3.70 | 3.19 + 0.51 | 3.68 | 3.19 + 0.49 | 275 |
| jupiter | 7.26 | 3.19 + 4.06 | 7.27 | 3.19 + 4.08 | 944 |
| saturn | 8.38 | 3.19 + 5.18 | 8.37 | 3.19 + 5.18 | 1837 |
| uranus | 9.17 | 3.19 + 5.98 | 8.94 | 3.19 + 5.74 | 5793 |
| neptune | 9.26 | 3.19 + 6.07 | 9.08 | 3.19 + 5.89 | 13799 |
| moon | 4.05 | - | 4.05 | - | 5 |
| phobos / deimos | 4.27 / 4.38 | 3.19 + 1.08 / 1.19 | 4.25 / 4.36 | 3.19 + 1.06 / 1.17 | 275 |
| io / europa / ganymede / callisto | 13.14 / 12.10 / 10.93 / 10.30 | 3.19 + 9.95 / 8.90 / 7.74 / 7.11 | 13.12 / 12.06 / 10.88 / 10.23 | 3.19 + 9.93 / 8.87 / 7.69 / 7.04 | 966-980 |
| mimas / enceladus / tethys / dione / rhea | 14.48 / 13.82 / 13.29 / 12.80 / 12.28 | 3.19 + 11.29 / 10.63 / 10.10 / 9.60 / 9.08 | 14.44 / 13.77 / 13.22 / 12.72 / 12.18 | 3.19 + 11.25 / 10.57 / 10.03 / 9.52 / 8.99 | 1894-1939 |
| titan / iapetus | 7.66 (aerobraked) / 10.85 | 3.19 + 4.47 / 7.66 | 7.66 / 10.84 | 3.19 + 4.47 / 7.65 | 1577 / 1837 |
| miranda / ariel / umbriel / titania / oberon | 12.47 / 11.99 / 11.85 / 11.65 / 11.44 | 3.19 + 9.28 / 8.80 / 8.66 / 8.46 / 8.25 | 12.21 / 11.72 / 11.58 / 11.38 / 11.21 | 3.19 + 9.02 / 8.53 / 8.39 / 8.18 / 8.02 | 5603-5793 |
| triton | 11.42 | 3.19 + 8.23 | 11.09 | 3.19 + 7.90 | 12018 |
| ceres | 12.74 | 3.19 + 9.55 | 10.34 | 3.19 + 7.15 | 549 |
| pluto / charon | 18.91 / 19.14 | 3.19 + 15.72 / 15.95 | 12.63 / 12.86 | 3.19 + 9.43 / 9.67 | 24995 (68 y) |

**Whether "reachable and orbitable" holds for EVERY body, as built.** Not with the defaults: after the high-orbit
refuel Mercury (12.07), Mimas (11.29), Pluto (15.72) and Charon (15.95) exceed 10.9. (The first builder's text
named only Pluto and Charon; Mercury and Mimas were missed there; fleet-data's held table has all four.) With
broken-plane arcs and a seven-year window search, both built here (`ReachOptions.brokenPlane`; a long `searchSpan`
is searched one synodic period at a time): Pluto 9.43 and Charon 9.67 (a plane change of 1.69 km/s on the way, a
68-year arc, the cheapest in the 0.6-1.5 Hohmann-time range: long, but within the time model), Mercury 9.03 (its
eccentric orbit makes the first synodic period's windows poor): every body but MIMAS, which is short by 0.35 km/s
with full tanks after the refuel by any profile of this function (direct or broken-plane, the flyby or the
planet-capture way into a moon's orbit, a high-orbit or lunar-orbit refuel). What would close Mimas: about 0.4 km/s
more in the cruiser after the refuel, a second refuel point beyond the Earth, or an aerobraking pass in Saturn's
atmosphere (the profile aerobrakes only at bodies with a solid surface). Pluto and Charon need no second refuel.
Request -3 asks fleet-data to take the two options and the lead to put Mimas to Q17.
`SOLAR_SYSTEM_VERBOSE=1 npx vitest run tests/unit/solar-system/reach.test.ts --silent=false` prints the default
table and the four bodies with the options.

## 5. Requests

| Request | To | What | State |
|---|---|---|---|
| solar-system-sim-1 | island-core | the two defaults (items 1, 6), sunlight in the planet frame, altitude above the spheroid, the giants' floor, vessel targets, the terrain guard on bodies without terrain (item 7) | resolved (4c9a569, a7d53a5; item 7 in 26d272a); both library defaults stay as tested in defaults.test.ts |
| solar-system-sim-2 | lead | the two warp levels and the optional warp limits | held by the lead |
| solar-system-sim-3 | fleet-data, lead | the reach table with `brokenPlane` and a seven-year `searchSpan`; Mimas to Q17 | resolved by fleet-data (every body closes with a stated number of depot flights; six marginal and unflown) |
| solar-system-sim-4 | island-core | a craft in the Sun's sphere handed to the view as its reference-orbit offset (BLOCKING) | resolved (26d272a) |
| island-core-4 (to this package) | solar-system-sim | the Albatross's long departure dives into the air | resolved here (2098fa6, 86bd452): the long departure planned as a finite burn and flown under the prograde hold; Callisto whole. Its file also states what stays true of PilotCore (it ends a manoeuvre while slow engines spool down) |
| solar-system-sim-5, addendum | fleet-data | flown since: Mercury closes on a DIRECT arc on three depot flights with 1,217 m/s left; the capture's loss is 1.5 % at Mercury and 0.24 % at Callisto, so the model's 25 % cap is refuted for a burn planned and held retrograde; Dione does not close on the pilot's present rendezvous | open |
| solar-system-sim-5 | fleet-data | the reach table against the flight: the depot count does not give the stated margin (Mercury 222 not 513, Miranda 132 not 423, at three depots); the departure loss model is about 200 m/s conservative for a prograde-held burn; Mercury rests on a broken-plane arc the pilot does not fly (direct: 8,575 m/s impulsive); Enceladus, Io, Mimas have no start a flight can be made from | open |
| island-core-3 (to this package) | solar-system-sim | read-out heights independent of the cache | resolved here: `pinnedBand`, `stableHeightAt`; island-core takes them in src/sim |

## 6. The transfer pilot and its flights

**The pilot** (src/pilot/generic/transfer.ts; its arithmetic in transferMath.ts, src/core imports only):
1. window: a porkchop of Lambert arcs between the origin's and the planet's osculating orbits from the snapshot
   (61 x 31 cells over 0.8 of a synodic period, times of flight 0.6-1.5 Hohmann times, refined by halving), costed
   as the 3-D periapsis burn from THIS parking orbit plus the capture at the planet (a moon: the speed relative to it
   where a flyby tangent to its orbit crosses it); rails warp until one orbit and 30 minutes before it;
2. departure: `aimDeparture` iterates the excess velocity so that the arc continues from where the patched conics
   hand the craft over at the origin's sphere (it leaves about 130 m/s faster than the asymptotic speed; aimed
   from the centres the 283-day 2030-12 arc missed Mars by 2.6 Gm, aimed through the sphere it enters Mars's sphere
   on the first guess); the node at the periapsis of that hyperbola on the parking orbit (`ejectionBurn`: the point
   of the smaller burn where the cone about the asymptote meets the orbit plane); a compass search on the predicted
   patches sets the periapsis at the planet;
3. corrections (heliocentric: 5 days after the burn and 10 days or a tenth of the cruise before the planet's
   sphere): the smallest burn that removes the error, Newton with the minimum-norm step (planner.ts) on the signed
   periapsis error (a moon: first the closest approach into 0.3 of its sphere, then its periapsis);
4. in the planet's sphere: for a moon an early correction (the moon on its osculating orbit) and up to three late
   ones inside three moon-orbit radii (the predictor's closest approach is then the pass itself: over a whole
   flyby it reports the first two minima in time, which against a fast moon are not the pass); in the target's
   sphere an approach correction when the periapsis is off by more than 10 % (best effort);
5. capture: retrograde at the periapsis into an ellipse of apoapsis 0.3 of the target's sphere (a wider one, down
   to 2 % inside the parabola, when the ship holds less than that needs). A capture that would sweep more than
   KICK_ARC of true anomaly at the periapsis speed is not flown on a node: `planHeldCapture` plans it as the finite
   burn it is under the SAS `retrograde` hold (`planCaptureBurn`: every candidate ignition from 1.3 burn times
   before the periapsis to 0.1 is integrated with the spool lag and judged by the lowest radius of its thrust arc
   and the periapsis of the orbit it leaves; the least delta-v that stays above the floor is kept) and `flyHeld`
   flies it, cut when the energy the tail leaves is the ellipse's. The floor: the air's top plus 10 %, or the
   body's DECLARED highest ground (`terrain.maxElevation`, not a height query) plus 10 km. A retrograde burn
   spread about the periapsis flies lower than the hyperbola and leaves a lower periapsis still (Mercury: approach
   at 163 km, lowest 91 km on the way, 60 km left): a plan below the floor raises the approach periapsis first
   (up to three times) and the approach correction is flown again.

**The long departure** (a burn that would sweep more than KICK_ARC of true anomaly, or any departure from an
eccentric orbit; `planLongDeparture`, `flyHeld`). A node holds one inertial direction: over a long arc it points
below the horizon before the node (island-core-4) and wastes thrust after it. So the pilot flies these burns as a
player does, under an SAS hold with the throttle, and plans each as the finite burn it is (`integrateHoldBurn`:
the thrust along the hold of the instantaneous state, the engines' first-order spool-up, the mass falling, the
throttle cut when the cut-off rule holds of the velocity THE CUT WOULD LEAVE after the spool-down tail; the same
rule is judged at every control tick in flight):
- perigee kicks while the schedule has one (`kickSchedule`: what the engines give in KICK_ARC at the perigee
  speed; the apoapsis below half the origin's sphere AND below 0.9 of the nearest any moon's sphere comes, so a
  kick orbit comes back: 261,000 km at the Earth, a 5.8-day orbit): hold `prograde`, cut on the energy. On the
  circular parking orbit the first kick is turned (its ignition shifted) so that the perigee it leaves is the
  point where an impulse leaves on the asymptote of the departure that follows the kicks' orbits;
- at the apoapsis of the last bound orbit a PLANE TRIM when the asymptote the transfer wants (an impulse aimed
  through the sphere, `aimDeparture`) lies more than 0.02 deg out of the orbit plane: hold `normal` or
  `antinormal` at the engines' least thrust, cut when the plane the tail leaves holds the asymptote. A prograde
  burn cannot leave its plane, and the plane is cheapest to turn there (Callisto: 0.6 m/s for 0.185 deg; in the
  escape burn about 50 m/s);
- the ESCAPE about the perigee: `aimEscape` iterates the wanted excess velocity until the coasting hyperbola of
  the planned burn, followed to the sphere, continues on the Lambert arc to the planet; inside it `planEscape`
  solves the ignition time (secant on the integrated burn) so that the hyperbola's asymptote is the wanted one
  in the orbit plane. Hold `prograde`, cut on the energy. Refused before ignition: a thrust arc or a kick orbit
  below the atmosphere's top plus 10 %; an apse line the solve cannot turn (more than 0.06 deg left); a burn the
  tanks do not hold.
No plan of any phase is made while an engine still thrusts (`enginesThrust() > 0`: the tick waits).

**A moon met on the flyby** (not a tiny one): the heliocentric corrections and the first one in the planet's
sphere solve, by Newton on three residuals of the planned planet patch (`flybyResidual`), for the PROGRADE
hyperbola whose periapsis lies on the moon's orbit in the moon's plane (the B-plane point, two components) with
the moon at that point at the periapsis time. The closest approach alone, which the pilot used before, is also
met by a pass that crosses the moon's orbit steeply on the way in: flown so, the capture at Callisto would have
been 12,327 m/s.
The pilot also takes over in the planet's or the target's sphere (a start on the arrival hyperbola, or a resumed
flight). It reads the snapshot and the definitions only and acts through PlayerCommands and ControlInputs.

**The flights** (tests/unit/solar-system/transferFlight.test.ts, gated: minutes of CPU when whole; the starts from
tests/unit/solar-system/flightPlane.ts):

```
SOLAR_SYSTEM_FLIGHTS=1 SOLAR_SYSTEM_VERBOSE=1 node tools/dev/heavy.mjs --class=cpu -- npx vitest run tests/unit/solar-system/transferFlight.test.ts --silent=false
SOLAR_SYSTEM_FLIGHTS=arrival ...        # the four arrival legs only (seconds)
SOLAR_SYSTEM_FLIGHTS=mars,venus ...     # the whole flights of those targets
```

| Flight (whole, gated) | Start | Measured, end to end |
|---|---|---|
| Mars 1 (transfer-leo-200) | 977493600, plane 19 deg; window 2030-12-24, 283 d | departure 3,669, correction 54.9, late 1.1, capture 1,148: 4,872 m/s of 6,517; bound e 0.959, periapsis 213 km; 284 d; 15 s wall |
| Mars 2 | 1050422400, plane 56.4 deg; 2033-04-16 | 3,595 + 48.3 + 2.6 + 0.9 + 1,062 = 4,709 m/s; e 0.959, periapsis 200 km; 201 d; 16 s |
| Mars 3 | 1119636000, plane 19 deg; 2035-06-26 | 3,643 + 122.4 + 0.3 + 2.4 + 700 = 4,467 m/s; e 0.960, periapsis 219 km; 208 d; 14 s |
| Venus | 991573200; 2031-06-05, 128 d | 3,749 + 28.5 + 6.4 + 0.6 + 525 = 4,309 m/s; e 0.934, periapsis 284 km; 130 d; 15 s |
| Phobos | 1119636000 (the 2035 Mars window) | departure, cruise, then the rendezvous at Mars (approach 23 m/s, capture at Phobos's orbit radius 1,041, the orbit reversed at apoapsis 320, phasing 425, trims, match, closing, capture about Phobos, circular trims): 6,086 m/s of 6,517; a closed orbit 15.1 km x 16.4 km from Phobos's centre (its highest ground 14.0 km, its sphere 16.6 km), e 0.019; 222 d; 45 s |
| Callisto (transfer-albatross-leo-200, 10,234 m/s) | 947581200; parking plane 21.57 deg; window 2030-01-25, 910 d | MET. Kicks 1,888.4 and 1,228.3 m/s (591 s and 320 s under the prograde hold; planned 1,888.8 and 1,228.7), plane trim 0.6, escape 3,279.7 (planned 3,280.4; 669 s, from 335 s before the perigee to 334 s after it; excess 8,794.2 of 8,795.0 m/s, 0.062 deg from the wanted asymptote); correction 164.5 planned (the flyby turned to the tangent prograde pass and timed), late 21.3, in Jupiter's sphere 7.8, 2.9, 2.4; capture under the retrograde hold 3,373.7 (planned 3,374.5; the node's impulse 3,367; 460 s, from 254 s before the approach periapsis to 206 s after it; lowest 100.7 km): bound e 0.6387, periapsis 91.8 km, apoapsis 8,937 km; 9,899 m/s by the pilot's record, 9,914 by the propellant (320 m/s left); 919.7 d; about 110 s wall (69 s of it the rails wait in the 200 km orbit before the kicks) |
| MERCURY, three depot flights (the cruiser in the refuel orbit: 200 km x 370,000 km, 9.41 d; 171.5 t LH2 = 36.5 t after the 3,195 m/s raise + 3 x 45 t; 9,944 m/s) | at the apoapsis 1.5 revolutions (14.11 d) before the perigee passage of the window, about 850 days after 2030-01-11 (`refuelStart`; argument of perigee 252.77 deg; the Moon no nearer than 1.85 of its sphere); the direct arc of 95.3 d | MET. Plane trim 0.1 m/s; escape 3,643 (planned 3,643; the perigee impulse 3,520: loss 124, 3.5 %; 1,006 s; excess 9,333.5 of 9,334.1 m/s, 0.034 deg off); corrections 3.9 and 0.3; approach 16.2; capture under the retrograde hold 5,095.2 (planned 5,095.8; the node's impulse 5,020: loss 76, 1.5 %; 861 s; approach at 163 km, lowest 91.4 km): bound e 0.8627, periapsis 61.4 km, apoapsis 31,477 km; 1,217 m/s LEFT by the read-out (8,727 spent); 109.4 d; 26 s wall |
| MERCURY, four depot flights (180 t, full: 10,234 m/s) | the same start | MET. Escape 3,650 (loss 131; 1,042 s), capture 5,086.9 (the node's impulse 5,006: loss 81; 888 s; lowest 54.9 km): bound e 0.8648, periapsis 24.3 km (floor 14.6 km), apoapsis 31,531 km; 1,525 m/s LEFT; 26 s wall |
| Dione, four depot flights (`SOLAR_SYSTEM_FLIGHTS=dione`, by name only) | 1.5 revolutions before the perigee 208 days after 2030-01-11; 1,718 d | NOT MET: section 0 item 0 (fails at Saturn, 1,110 m/s left, about 2,200 still needed on this path) |
| Arrival legs (`SOLAR_SYSTEM_FLIGHTS=arrival`), re-flown at 86bd452 | the planet's sphere on each window's hyperbola | Mars 1,174 m/s, e 0.960, 3 s; Venus 601, e 0.934, 2 s; Callisto 3,495, e 0.737, 17 s; Phobos 1,986, e 0.041 inside its sphere, 29 s |

EVERY FLIGHT RE-FLOWN AT THE FINAL CODE (pilot 6e1506b, tests 4874538; `SOLAR_SYSTEM_FLIGHTS=1`: 11 files, 82
tests passed, the Dione flight skipped as it runs by name only), delta-v left by the propellant read-out: Mars
1,654 / 1,789 / 2,059 m/s of 6,517, Venus 2,220, Phobos 524, Callisto 320 of 10,234, Mercury 1,217 of 9,944 (three
depots) and 1,525 of 10,234 (four); the arrival legs Mars 1,174, Venus 601, Callisto 3,564 (its capture now the
held burn: e 0.645, 19 s), Phobos 1,986 m/s. Earlier, at 86bd452 (totals by the pilot's record; the per-burn
splits of the Mars, Venus and Phobos rows are of the runs before it): Mars 4,871 / 4,739 / 4,467 m/s (284.1 / 201.5 / 207.5 d; e 0.9592 / 0.9591 / 0.9602), Venus
4,307 (130.4 d, e 0.9342), Phobos 6,017 (219.4 d, e 0.0314), 17 s of wall time each and 32 s for Phobos. These
five take the node path as before; what changed under them is that no plan is made while an engine thrusts.

Callisto against the plan and the tables: the pilot's window stated 11,192 m/s (one impulse from the parking
orbit with its plane change, and the speed relative to Callisto where a tangent flyby crosses its orbit, which is
more than the capture into an ellipse); deltaVToOrbit states 10.30 km/s (default) and 10.23 (broken-plane, seven
years) from the 200 km orbit; fleet-data's table, with its loss model and no refuel, 10,792; flown 9,890 by the
propellant. The departure cost 90 m/s over its impulse (1.4 %), the corrections about 200 m/s, the capture 3,367.

Against the reach table (section 4; deltaVToOrbit aerobrakes where it can, the pilot captures by burning):
Mars 4.47-4.87 km/s flown against 3.70 (aerobraked) and about 4.6 propulsive; Venus 4.31 against 3.65 aerobraked;
Phobos 6.09 against 4.25 (the table's moon-orbit model is the coplanar sum; the flight pays a 320 m/s reversal and
the phasing). Venus 3,743 + 603 = 4,346 of 6,517
(deltaVToOrbit 3.65 with aerobraking). Wall time: the departure half about 10 s, the arrival legs 2-11 s; a whole
flight is expected near a minute once the cruise runs on rails at the top level. Departure halves: scratch tool
of the second builder (the test's starts, stopped at the end of the burn); the arrival legs: the gated test.

**The rendezvous with a tiny moon** (`rendezvousTick`, for a moon whose sphere a tangent flyby crosses in less than
TINY_MOON_CROSSING): the periapsis on the moon's orbit; the capture at the planet; at its apoapsis the moon's plane
(an orbit that runs against the moon is reversed there first); the phasing at periapsis from an analytic period
(whole moon periods to a standoff of two spheres) refined by Newton on the moon's osculating orbit; a trim at the
phasing orbit's apoapsis; a last trim a quarter revolution before the meeting on the predictor's closest approach
(the osculating orbit drifts about 250 km from the ephemeris in half a day); the velocity match within ten
standoffs (else the phasing again); capped closing burns into the sphere; the capture at the periapsis; trims to
the circle TINY_ORBIT_BAND_SHARE of the way from the highest ground to the sphere (the thrusters' 0.1 m/s floor
leaves about a kilometre of apoapsis above it).

**The mission and the golden at 86bd452.** The change is in src/pilot/generic/transfer.ts and transferMath.ts and
two test files; `grep` finds no importer of either outside tests/unit/solar-system, so the mission cannot move
through it. Run once in the shared tree (`node tools/dev/heavy.mjs --class=cpu -- npm run test:mission`,
2026-11-30, with island-core's uncommitted src/sim/island, src/sim/world and tests/mission/golden.json in the
tree): 36 of 39; the three that fail are the trajectory guard's (399 samples where the recording has 400), which
island-core's work in progress moves, not this package.

**The marginal bodies.** Mercury: flown, closes on three depot flights (above); the two things that made it
marginal in the table do not hold in flight: the direct arc of the pilot's porkchop (8,575 m/s impulsive) is
cheaper than the table's broken-plane number once the losses are the flown ones, and the capture loses 1.5 %, not
the model's 25 %. Dione: flown, not met (section 0 item 0: the pilot's rendezvous, not the hardware). Miranda:
not tried. Enceladus, Io, Mimas: not this package's any more (no docked start). The tank states are never
hand-set: `refuelledLoad` (transferFlight.test.ts) computes them from fleet-data's `cruiserOf`, `depotOf` and
`costed` (what the ascent left, less the raise with its loss, plus 45 t per depot, up to 180 t).

**Measured on the way** (the defects fixed here): the old Stumpff form lost the long arcs (1 - cos z cancels near
the upper bracket); a departure aimed by the arc between the centres misses by gigametres; a compass search moves
prograde first and spent 1,106 m/s on a correction that Newton does with 12; the Albatross's slow-spool engines
leave up to 83 m/s of a burn unflown by PilotCore's cut-off (src/pilot/core.ts, not this package's: a burn ends
untrimmed above 6 m/s left; the corrections absorb it); a cost that let an encounter with a large periapsis error
cost more than a near miss made the search leave Jupiter (fixed: MOON_MISS, NO_ENCOUNTER, NOTHING_FOUND).

## 7. For the next packages

- **universe-directory**: `boundaryOf(bodyId, r, v, rules.expiry.lostDistance)` is the 'lost' and
  'photosphere' query; the planning service calls are listed in section 2; forecast chains for passive vessels
  can use `propagateAtTick` (exact phase at any lead).
- **session-switch**: re-run tests/unit/solar-system on `LocalSession` (they are session-free except the transfer
  flight tests, whose commands are in section 6). The whole flights need request -4 first; the arrival legs
  (`SOLAR_SYSTEM_FLIGHTS=arrival`) run today and are the cheap part of the gate.
- **bodies-activation**: `node tools/bodies/activate.mjs --dry-run`, then without `--dry-run`; it prints what to
  re-baseline. Switch the terrain consumers to `preload: 'launchSystems'` (request -1 item 6: realWorld.ts:73,
  game.ts:182). After the activation the shipped root is the Sun: request -4 must be in first, or every craft that
  leaves the Earth's sphere is broken in the shipped game too. The reach table's four open bodies: request -3.
- **contact-docking**: relative state and LVLH are in src/sim/nav/target.ts (port alignment is yours).
- **map-multiplayer**: targetApproach markers from `targetApproachMarkers`; `Patch.bodyPosAtEnd` stays the body
  at the patch end (the at-intercept anchor is computed on the map side, RENDER_API 19.1).
