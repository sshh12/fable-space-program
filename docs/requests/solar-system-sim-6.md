Status: resolved (granted by the lead as written; the commit of solar-system-sim that adds the section "Resolution" below)
From: solar-system-sim (fix round after review 1 of the foundations, finding 4; the lead's decision 3 of that round)
Owner path: src/core/contracts/sim.ts (`Readouts`, `Marker`; the lead), then the producers and the screens named below
Blocking: bodies-activation on the bodies with a shape (Jupiter, Saturn, Uranus, Neptune, Mars, Mercury, Ceres, Iapetus); nothing on the shipped library (the Earth and the Moon have no shape: every number below is equal there)

## Problem
An apsis or a marker altitude is shown to a player as what the altimeter will read there. The altimeter
(`Readouts.altitudeAsl`), the air and the floor are above the body's SURFACE OF REFERENCE (the spheroid of
`BodyDef.shape`, `surfaceRadius` at the point's latitude; the sphere of `radius` where a body has no shape). The
apsis read-outs and the marker altitudes are above the REFERENCE RADIUS (the mean sphere): the orbital element's
convention, which pilots and planners use and which the scripted pilot of the original mission reads (its flight
is pinned to the bit). On an oblate body the two differ by the bulge: the review's probe G3 read a periapsis of
2,355 km on an equatorial circle 774 km above Jupiter's 1-bar level (air top 474 km), and -2,083 km for a polar
pass 974 km above the pole's.

The lead's decision: the existing fields keep their meaning; the values above the surface of reference are ADDED
beside them under names that cannot be confused, and the HUD and the map show the new ones.

## Requested change (exact fields)
In `src/core/contracts/sim.ts`:

```ts
export interface Readouts {
  // unchanged: "Current osculating orbit about the SOI body. Altitudes above the reference radius, m."
  apoapsisAltitude: number;
  periapsisAltitude: number;
  /**
   * The same two apsides as the altimeter will read them there: above the body's surface of reference under
   * the apsis point (the spheroid of `BodyDef.shape` at that latitude, less the sea level where the body has
   * an ocean), the convention of `altitudeAsl`, of the atmosphere and of the floor. Equal to the two fields
   * above on a body without a shape. THE HUD AND THE MAP SHOW THESE.
   */
  apoapsisAltitudeAsl: number;
  periapsisAltitudeAsl: number;
}

export interface Marker {
  /** Altitude above the reference radius, m (apsides, impact, entry). */   // unchanged
  altitude?: number;
  /**
   * The same point above the body's surface of reference under it (the convention of `Readouts.altitudeAsl`),
   * m: on every marker that states `altitude`. THE MAP'S LABELS SHOW THIS ONE.
   */
  altitudeAsl?: number;
  vacuumPeriapsisAltitude?: number;                                         // unchanged (reference radius)
  /** For atmosphereEntry: the vacuum periapsis above the surface of reference under the periapsis point, m. */
  vacuumPeriapsisAltitudeAsl?: number;
}
```

Both `Readouts` members required (every producer states them, a hand-built snapshot included: the fake session
states the same numbers as the two existing fields, its bodies have no shape); the two `Marker` members optional
like `altitude`.

## What is built behind it (this package; committed, tested, not yet in any snapshot)
- `apsisAltitudesAsl(system, bodyId, r, v, ut): { apoapsisAltitudeAsl: number; periapsisAltitudeAsl: number }`
  (src/sim/nav/readouts.ts), beside `computeOrbitalReadouts`, which keeps returning exactly today's fields (its
  result is spread into `Readouts` by `buildReadouts`, so it cannot grow before the contract does).
- `markerAltitudeAsl(system, marker): number | undefined` and `vacuumPeriapsisAltitudeAsl(system, patch): number`
  (src/sim/orbit/patches.ts).
- `surfaceRadiusInertial(system, bodyId, dirInertial): number` (src/sim/orbit/events.ts): the surface of reference
  under a direction given in the body's inertial frame.
- Tests: tests/unit/solar-system/oblateAltitudes.test.ts (probe G3's three cases: 774 km, 1,354 km and 974 km
  where the reference-radius fields read 2,355 km, 3,390 km and -2,083 km).

## The lines that change with the contract
1. `computeOrbitalReadouts` (src/sim/nav/readouts.ts; this package): its `Pick` gains the two fields and its
   result states them from `apsisAltitudesAsl`. One line each; no caller changes (`buildReadouts` spreads it).
2. `buildMarkers` (src/sim/orbit/patches.ts; this package): `altitudeAsl` beside `altitude` on the apsides, the
   sphere exit, the impact and the entry; `vacuumPeriapsisAltitudeAsl` on the entry.
3. `src/core/fakes/fakeSession.ts` (the lead): the two read-outs, equal to the existing two.
4. The HUD's orbit tiles and the map's marker labels (flight-ui, map-multiplayer: `src/map/labels.ts:93-98`
   formats `m.altitude` and `m.vacuumPeriapsisAltitude`): show the `Asl` members.
5. Pilots keep reading `apoapsisAltitude` / `periapsisAltitude` / `Marker.altitude` (the mission pilot is pinned
   on them; the transfer pilot plans in radii).

## Not part of this request (corrected in the simulation itself, in this round)
The atmosphere-entry event and the rails warp limits are taken above the spheroid under the track
(`surfaceAltitudeEntryTime`, src/sim/orbit/events.ts; `nextWarpEvent`). On the shipped library they are the same
numbers (no shape). One line of island-core's is left: the warp ladder passes `maxWarpIndexForAltitude` the
altitude above the mean sphere (src/sim/world/warpLadder.ts:171); it must pass the altitude above the surface of
reference (`frames.altitudeAt`), listed in docs/handoff/solar-system-sim.md for its round.

## Resolution
Granted by the lead on 2026-12-01 as written, and built by the second builder of solar-system-sim's fix round under
its delegation (the read-out and marker types for exactly these fields, the fakes as far as compiling, the lines of
src/sim/view/snapshot.ts that fill them).

In the contract (src/core/contracts/sim.ts): `Readouts.apoapsisAltitudeAsl`, `Readouts.periapsisAltitudeAsl`
(required), `Marker.altitudeAsl`, `Marker.vacuumPeriapsisAltitudeAsl` (optional: on every marker that states
`altitude`, and on the entry marker beside `vacuumPeriapsisAltitude`). The four existing fields keep their
meaning and, on the shipped library, their bits.

Producers: `computeOrbitalReadouts` (src/sim/nav/readouts.ts) states the pair, and takes `altitudeAsl` above the
surface of reference at its source too (the same bits on a body without a shape; the session already overrode it
on a body with one); `buildMarkers` (src/sim/orbit/patches.ts) states the marker fields; the empty read-outs of
src/sim/view/snapshot.ts state 0. Hand-built producers, one line each, the same numbers as the existing pair
(their bodies have no shape): src/core/fakes/fakeSession.ts, src/map/testing/syntheticSnapshots.ts,
labs/flight-ui/flightState.ts; src/audio/config.ts names the two keys in its table of every read-out.
tests/unit/sim-world/viewReference.ts leaves the four added members out of the blocks it hashes, so the recording
of the wave-3 World stands and every member it holds is still compared to the bit.

Shown by: the HUD's orbit tiles and the MFD (flight-ui: src/ui/model.ts:342-384 and :737, src/ui/hud/hud.ts:1276
and src/ui/mfd/mfdPainter.ts:192 read `periapsisAltitude` and `apoapsisAltitude` today) and the map's marker
labels (map-multiplayer: src/map/labels.ts:93-98 reads `m.altitude` and `m.vacuumPeriapsisAltitude`). Each shows
the `Asl` member, and judges "below the surface" and "inside the air" on it. NOT DONE HERE: those are their
owners' files; until they switch, the screens read as before (right on the Earth and the Moon, off by the bulge on
the bodies with a shape).

Tests: tests/unit/solar-system/oblateAltitudes.test.ts (probe G3 through the read-out and the markers: 774 km,
1,354 km and 974 km where the reference-radius fields read 2,355 km, 3,390 km and -2,083 km; on the shipped
library every new field has the bits of its twin at 2,000 states about the Earth and the Moon). The mission flies
39 of 39 at the golden d534fd6218d2189d: nothing of a snapshot is in the hashed state.

## The screens (presentation-sweep, 2026-12-01, commit 72e5f70)
DONE for the flight's screens: the HUD's orbit block, the MFD's orbit page (rows and the diagram's labels) and
the judgements on an apsis read the `Asl` pair through `shownApsides` of src/ui/model.ts; the map's apsis and
entry labels read `Marker.altitudeAsl` and `vacuumPeriapsisAltitudeAsl`. Tests on the review's cases:
tests/unit/flight-ui/shownAltitudes.test.ts, tests/unit/map-view/shownAltitudes.test.ts. No reference image
moved (30 of 30, the 27 exact at 0 pixels). Hand-off: docs/handoff/presentation-sweep.md section 10. Left, with
their owners: request presentation-sweep-12 (another vessel's altitude in the map's hover text; the shell's two
orbit lines and the ship record).
