Status: part 1 resolved (lead, 2026-11-30: `UniverseRules.claim.seatReach`); part 2 is decided by the lead and ordered to island-core (the note at the end)
From: island-core
Owner path: src/core/contracts/net.ts (`UniverseRules`; the lead), src/core/contracts/terrain.ts (`TerrainProvider`; the lead)
Blocking: no

## Problem
Two decisions that are the lead's, each with a workaround inside island-core's paths.
1. **The seat reach has no rules field.** The cycling keys reach a commanded vessel within 27 km of the
   pilot's own (v1's bubble; restored on the lead's word, through the host's vessels, not island
   membership). The number is a named constant, `SEAT_REACH` in src/sim/world/commands.ts.
2. **The live radar altitude still depends on the terrain cache above the terrain regime, and making it
   stable moves the attended flight.** solar-system-sim gave the terrain authority `stableHeightAt`
   (request island-core-3). The RECORDED read-outs take it now (a milestone's data:
   `Island.environmentOf(id, true)`): `LUNAR_ORBIT.data.radarAltitude` is 104688.15925073893 m in two
   flights that ask the terrain differently (it was 104688.063 in one of them), and no field of the 17
   milestones' data differs between the two. The LIVE read-out (`Readouts.radarAltitude`, the warp
   ladder's terrain clamp, the island's terrain-regime test) does not: the pilot flies its lunar descent on
   it, and the stable band is the pinned one (2,665 m on the Moon), coarser than what is resident there.

## Evidence
1. `grep -n SEAT_REACH src/sim/world/commands.ts`; tests/unit/sim-world/vesselTarget.test.ts (the cycling
   test: taken at 3 km, refused beyond 27 km).
2. With the live read-out on stable heights wherever no disc of the island covers the point (one line,
   `env.stableBand` in `IslandImpl.environmentOf`): the flight is another from control tick 108,856 on
   (`npx tsx tools/sim/vesselRecord.ts --compare`: 197 of the attended craft's 400 guard samples differ,
   597,039 steps against 596,933, the descent stage lands 769 m away, hash 2baa1fb677e7315d). Without it:
   400 of 400 equal, hash eed7f024d2b5831e. `terrainWork` (src/sim/island/island.ts) decides the terrain
   regime, an encoded flag, on `heightAt` with a band: a server and a replica with different caches can
   disagree on it by a control tick.

## Requested change
1. A rules field for the seat reach (suggested `claim.seatReach`, 27,000 m), and whether the universe's
   own rule is this distance or "the pilot's own ships anywhere in the relevant set".
2. The lead's decision on the live read-out and the terrain-regime test: either both take the stable
   height where no disc covers the point (a new flight: the WHOLE pinned guard is re-recorded, attended
   craft included, and `stableHeightAt` joins the `TerrainProvider` contract so that the island does not
   ask for it by capability), or they stay as they are and the hand-off's limit stands (section 7).

## Resolution of part 1 (lead, 2026-11-30)

`UniverseRules.claim.seatReach: number` (m), default 27,000 in `DEFAULT_UNIVERSE_RULES`, so every rules
document has it (a rules file is the default with its own values over it; no file under `data/defs/rules`
changed) and nothing moves: it is the value of `SEAT_REACH` in `src/sim/world/commands.ts`, which the host
reads from the rules when its owner next touches it. The universe's own rule IS this distance (the
cycling commands take a commanded vessel within it and refuse one beyond); "the pilot's own ships anywhere
in the relevant set" is not a rule of this release. The wire's rules document carries the field
(`src/net/codec/common.ts`; with the nine fields of 2026-11-24 it is part of what request lead-10 asks
wire-protocol about).

## Part 2 (the lead, 2026-11-30)

Decided and ordered to island-core: the live altitude read-out becomes a deterministic function of state
(the physics surface where contact is armed, the stable height above it). The scripted pilot reads it,
so the attended flight moves; it is proven by the ENVELOPE comparison, not the exact one, and the whole
pinned trajectory guard is re-recorded once by the lead's records agent after island-core reports
(attended samples and debris entries together). Whether `stableHeightAt` joins the `TerrainProvider`
contract is settled with that report.
