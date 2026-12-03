/**
 * Scenes of wreckage for the weld rules (tests/unit/docking/pile.test.ts, tools/sim/pileCost.ts): the pieces the
 * mission stack sheds when it is staged, as pieces of other wrecks; a stack of apex covers that touch; the cloud
 * of 200 pieces beside a piloted craft.
 */
import { DEFAULT_UNIVERSE_RULES, type UniverseRules } from '@/core/contracts/net';
import { Prng } from '@/core/math/hash';
import { v3, type Vec3 } from '@/core/math/vec3';
import type { ContactTuning } from '@/sim/contact/tuning';
import { createIsland, isDebris, type Island, type IslandDeps } from '@/sim/island';
import { cloneVessel, computeMassProps, type Vessel } from '@/sim/vessel';
import { singleCraftVesselId } from '@/sim/vessel/ids';
import { input, islandAt, orbiter, PILOT, TICK0, type Setup } from '../sim-island/helpers';

export const EARTH_MU = 3.986004418e14;
export const LEO = 6_371_000 + 400_000;
export const LEO_SPEED = Math.sqrt(EARTH_MU / LEO);

/** The default rules with some of the contact numbers and of the docking numbers stated. */
export const wreckRules = (contact: Partial<ContactTuning>, docking: Partial<UniverseRules['docking']> = {}): UniverseRules => ({ ...DEFAULT_UNIVERSE_RULES, contact: { ...DEFAULT_UNIVERSE_RULES.contact, ...contact }, docking: { ...DEFAULT_UNIVERSE_RULES.docking, ...docking } });

/**
 * The pieces the stack sheds when it is staged, free debris with a lineage, lightest first: an apex cover of
 * 60 kg (a disc 0.30 m thick, 0.55 m in radius, on its craft's +Y from 0 to 0.30 m), four fairing panels of
 * 1.5 t (six wedges each, 10 m long), an escape tower of 3.8 t, and the heavier ones (a capsule adapter of 12 t
 * first).
 */
export function shedPieces(s: Setup): Vessel[] {
  const island = islandAt(s, 'earth');
  island.add(orbiter(s.defs, 'alpha', 2, EARTH_MU, LEO), { pilot: PILOT, attended: true });
  for (let press = 0; press < 9; press++) {
    island.applyInput(input(island.tick, { kind: 'command', vesselId: 'alpha', command: { kind: 'stage' } }));
    for (let i = 0; i < 70; i++) island.step();
  }
  return island.members
    .map((m) => m.vessel)
    .filter((v) => v.crafts[0]!.parent !== null && isDebris(v) && v.hold === null)
    .map((v) => cloneVessel(v))
    .sort((a, b) => a.mp.mass - b.mp.mass);
}

/** A copy of a piece as the piece of another wreck: its own craft and vessel ids, at a place and a velocity relative to the orbit's point. */
export function debrisOf(piece: Vessel, wreck: string, at: Vec3, dv: Vec3 = v3.zero(), spin: Vec3 = v3.zero()): Vessel {
  const v = cloneVessel(piece);
  const craft = v.crafts[0]!;
  craft.parent = wreck;
  craft.craftId = `${wreck}.${craft.root}`;
  v.id = singleCraftVesselId(craft);
  v.r = v3.add({ x: LEO, y: 0, z: 0 }, at);
  v.v = v3.add({ x: 0, y: LEO_SPEED, z: 0 }, dv);
  v.w = v3.clone(spin);
  v.hold = null;
  v.anchor = null;
  v.surface = 'none';
  computeMassProps(v);
  return v;
}

/** The thickness of an apex cover's collider along its axis, m: covers this far apart along +Y touch face to face. */
export const COVER_THICKNESS = 0.3;

/**
 * THE CLOUD: a piloted capsule and 200 pieces (apex covers, fairing panels and escape towers, 60 kg to 3.8 t)
 * in a lattice ten by ten by two, `spacing` metres apart, each with up to 0.3 m/s and 0.1 rad/s of its own.
 * At 8 m the 10 m panels are in each other (one pile in mutual contact); at 30 m nothing is near anything.
 */
export function cloud(deps: IslandDeps, pieces: readonly Vessel[], spacing: number): Island {
  const island = createIsland(deps, { id: 'i-1', tick: TICK0 - 5, bodyId: 'earth' });
  island.add(orbiter(deps.defs, 'alpha', 7, EARTH_MU, LEO, { x: 0, y: -60, z: 0 }), { pilot: PILOT, attended: true });
  const light = pieces.filter((p) => p.mp.mass <= 5000);
  const rng = new Prng(2026);
  for (let k = 0; k < 200; k++) {
    const at = { x: spacing * (k % 10), y: spacing * (Math.floor(k / 10) % 10), z: spacing * Math.floor(k / 100) };
    island.add(debrisOf(light[k % light.length]!, `wreck-${String(k).padStart(3, '0')}`, at, { x: 0.6 * (rng.next() - 0.5), y: 0.6 * (rng.next() - 0.5), z: 0.6 * (rng.next() - 0.5) }, { x: 0.2 * (rng.next() - 0.5), y: 0, z: 0.2 * (rng.next() - 0.5) }));
  }
  return island;
}
