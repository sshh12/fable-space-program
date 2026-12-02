Status: item 1 resolved (made by island-core on the lead's word, the commit "island-core: the tests of the ground of an away body ... the ground ceiling is the body's"); item 2 OPEN (the lead, with the owners of the callers)
From: island-core (fifth builder; the island's side of review 1 of solar-system-sim)
Owner path: src/core/contracts/simInternal.ts (`VesselEnvironment`) and src/core/contracts/terrain.ts (`TerrainProvider.ensureLoaded`): the lead's
Blocking: item 1 no (made); item 2 no (nothing of src/sim calls the member any more)

## 1. `VesselEnvironment.groundCeiling` (a record of a contract change that is made)

### Problem
The contact pass and the proximity rule of the vessel stopped asking for the ground above 25 km of altitude
(`TERRAIN_QUERY_CEILING` in src/sim/dynamics/contact.ts, the literal 25000 in src/sim/vessel/facade.ts,
`integrationCause`; the Reduced tier above 30 km). On the Earth and the Moon no ground stands that high. The
proven top of Mars is 27,801 m above its reference radius (tools/bodies/sources/terrain-bounds.json; its data
alone reach 26,138 m at the summit of Olympus Mons): a craft more than 25 km up flew through that ground, with
`groundClearance` infinite. Raising the constant changes `Vessel.groundClearance` between 25 km and the new
value on every body, the Earth included, and the golden with it.

### Change (the lead's decision of 2026-12-01, made in the commit above)
```ts
interface VesselEnvironment {
  /** THE GROUND CEILING of the body, m above the reference radius: above it nothing of the body is ground, and the ground is not asked for. */
  groundCeiling: number;
}
```
The environment hands it over per body (`BodyEnvBase.groundCeiling`, src/sim/island/environment.ts):
`max(TERRAIN_QUERY_CEILING, top of the body's elevation range + GROUND_CEILING_MARGIN)`, the margin 5 km (the
proximity rule's 2.5 km, a vessel's size and its travel in a step, twice over). It is 25,000 m on the Earth, the
Moon and every staged body but Mars (32,801 m), so nothing moves where it was 25 km. Read by
`contactBroadphase`, `integrationCause` and `stepVesselReduced` (there: `max(30 km, groundCeiling)`).
Implementations: `IslandEnv`, and the double of tests/unit/sim-vessel/helpers.ts (25 km).

### Evidence
tests/unit/sim-island/lazyBody.test.ts, "a pass over the highest ground of Mars, above the old 25 km ceiling":
level flight 120 m under the highest real ground about the summit, the whole craft above 25 km when it meets the
ground: contact. Mission 39 of 39 at d534fd6218d2189d with the member in.

## 2. `TerrainProvider.ensureLoaded` cannot be deleted by island-core alone

docs/handoff/solar-system-sim.md R1.1 item 5 gives island-core the deletion of `ensureLoaded` "from the
contract, the provider and the three doubles" once its terrain policy asks `loadDisc`. The policy does
(src/sim/island/terrainPolicy.ts: `loadBody`, `loadDisc`, `release`; a test greps that `ensureLoaded` is named
nowhere under src/sim). But the member has other callers, none of them island-core's:

- src/render/terrain/cover.ts:1277 and rocks.ts:551 (the renderer's own discs), src/app/testHooks.ts:242;
- labs/integration/main.ts (3), labs/platform/main.ts, labs/terrain/main.ts (2); the doubles of
  labs/flight-ui/main.ts and tests/unit/flight-ui/camera.test.ts;
- tools/terrain/bench-height.ts, tools/terrain-core (bench, calibrate-regolith, render-hillshade),
  tools/vehicle/site-ground.ts;
- tests/unit/planet-bake (landmarks, tilesets), tests/unit/platform/terrainThroughPacks.ts,
  tests/unit/site-bake/pads.test.ts, tests/unit/terrain-core.

### Requested change
The lead decides: either the member stays as the form that rejects (its comment in the contract then stops
saying that the island's round removes it), or each caller above moves to `loadDisc` (a result instead of a
rejection: the renderer's two callers must then look at `ok`) and the member, `orReject` of
src/terrain/provider.ts and the doubles go. The double of tests/unit/sim-world/helpers.ts (`flatTerrain`) keeps
the member only because the contract requires it.
