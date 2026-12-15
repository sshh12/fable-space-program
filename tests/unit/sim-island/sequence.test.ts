/**
 * What of an island's state depends on HOW a tick was reached (hand-off section 1.6, review finding 10): the
 * same tick reached by steps and by a rails advance. A journal therefore records the landing tick of every
 * rails advance; this test says exactly which state the dependence is in, and that an Armed member has none.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { comStateOf, type Island } from '@/sim/island';
import type { Vessel } from '@/sim/vessel';
import { v3 } from '@/core/math/vec3';
import { islandAt, loadLibrary, orbiter, PILOT, setup, TICK0, type Setup } from './helpers';

/** The paths of the numbers, strings and booleans that differ between two vessels' dynamic states (definitions and caches left out). */
function differing(a: unknown, b: unknown, path: string, out: Set<string>, depth = 0): void {
  if (a === b || depth > 6) return;
  if (typeof a !== 'object' || typeof b !== 'object' || a === null || b === null) {
    if (!(typeof a === 'number' && typeof b === 'number' && Number.isNaN(a) && Number.isNaN(b))) out.add(path);
    return;
  }
  const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
  for (const k of keys) {
    if (k === 'def' || k === 'struct' || k === 'rt' || k === 'env' || k.startsWith('_')) continue;
    const next = Array.isArray(a) || ArrayBuffer.isView(a) ? path : path === '' ? k : `${path}.${k}`;
    differing((a as Record<string, unknown>)[k], (b as Record<string, unknown>)[k], next, out, depth + 1);
  }
}

describe('the same tick by steps and by a rails advance', () => {
  let s: Setup;
  let mu: number;
  let leo: number;
  beforeAll(async () => {
    s = setup(await loadLibrary());
    mu = s.system.body('earth').mu;
    leo = s.system.body('earth').radius + 400_000;
  });

  const make = (): Island => {
    const island = islandAt(s, 'earth');
    island.add(orbiter(s.defs, 'alpha', 7, mu, leo), { pilot: PILOT, attended: true });
    island.add(orbiter(s.defs, 'bravo', 7, mu, leo, { x: 0, y: 700, z: 0 }));
    island.settle('alpha');
    island.settle('bravo');
    island.refreshMargins();
    return island;
  };

  it('the difference is the rails-warp flag, and of a member that is not Armed its sun sample and what only its own step integrates; an Armed member is the same to the bit', () => {
    const stepped = make();
    const advanced = make();
    const to = TICK0 + 1205;
    while (stepped.tick < to) stepped.step();
    while (advanced.tick < to) advanced.advanceTo(to);
    expect(advanced.hash()).not.toBe(stepped.hash());
    // The Armed member: identical in every field.
    expect(stepped.tierOf('bravo')).toBe('armed');
    const armedDiff = new Set<string>();
    differing(advanced.member('bravo')!.vessel, stepped.member('bravo')!.vessel, '', armedDiff);
    expect([...armedDiff]).toEqual([]);
    // The attended member on rails: the same centre of mass; what differs is named here and nothing else does.
    const a: Vessel = advanced.member('alpha')!.vessel;
    const b: Vessel = stepped.member('alpha')!.vessel;
    expect(v3.dist(comStateOf(a).r, comStateOf(b).r)).toBeLessThan(1e-6);
    expect(v3.dist(comStateOf(a).v, comStateOf(b).v)).toBeLessThan(1e-9);
    const diff = new Set<string>();
    differing(a, b, '', diff);
    // The sun sample (taken at the landing); the count of the steps it was given; and what only the vessel's own step
    // integrates or derives: temperatures, the air sample, a canopy's envelope, the control authority, and attitude,
    // rates and with them the origin about the centre of mass when it turns; AND THE STATE ORDERED LIKE ITS STRUCTURE
    // (`carried`: its probes' contact, wetness and wake), WHICH THE STEP WRITES - a member that has been on rails since its
    // part set was made holds none, whoever read its structure (contact-docking builder 24: a read writes no byte; until
    // then a read in the rails advance gave it an all-free block).
    const allowed = ['sun.', 'stepCount', 'parts.temps', 'parts.modules.surfaceTemp', 'parts.modules.envelope', 'aero.', 'authority', 'q.', 'w.', 'r.', 'v.', 'carried'];
    expect([...diff].filter((p) => !allowed.some((a) => p === a || p.startsWith(a)))).toEqual([]);
    expect(diff.has('stepCount')).toBe(true);
  });
});
