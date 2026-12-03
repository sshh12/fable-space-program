/**
 * THE NUMBERS OF CONTACT ARE THE RULES' (`contactTuning` of src/sim/contact/tuning.ts; requests lead-16 and
 * server-persistence-13): the pass, the damage plan and the island take each from `rules.contact` where a rule
 * set states it. Flown here with rule sets that state three of them (as the contract will let a file state
 * them): the margin of the integrator rule, the time a collision's impulse is taken over, the mass a weld
 * may absorb.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { DEFAULT_UNIVERSE_RULES, type UniverseRules } from '@/core/contracts/net';
import { G0 } from '@/core/math/scalar';
import { planCollision } from '@/sim/contact/damage';
import type { PairImpacts } from '@/sim/contact/pass';
import { CONTACT_TUNING_DEFAULTS, contactTuning, type ContactTuning } from '@/sim/contact/tuning';
import { createIsland } from '@/sim/island';
import { loadLibrary, setup, TICK0, type Setup } from '../sim-island/helpers';
import { approach, craft, FERRY, lowOrbit, STATION } from './scenes';

let s: Setup;
beforeAll(async () => {
  s = setup(await loadLibrary());
});

/** The default rules with some of the contact numbers stated. */
const stating = (over: Partial<ContactTuning>): UniverseRules => ({ ...DEFAULT_UNIVERSE_RULES, contact: { ...DEFAULT_UNIVERSE_RULES.contact, ...over } });

describe('the numbers of contact as the rules state them', () => {
  it('a rule set that states none has the values flown today; one that states some has those and the others as before', () => {
    expect(contactTuning(DEFAULT_UNIVERSE_RULES)).toEqual(CONTACT_TUNING_DEFAULTS);
    const t = contactTuning(stating({ impactTime: 0.1, fragmentMergeDistance: 12 }));
    expect(t.impactTime).toBe(0.1);
    expect(t.fragmentMergeDistance).toBe(12);
    expect({ ...t, impactTime: CONTACT_TUNING_DEFAULTS.impactTime, fragmentMergeDistance: CONTACT_TUNING_DEFAULTS.fragmentMergeDistance }).toEqual(CONTACT_TUNING_DEFAULTS);
    // Every name is one the request asks the contract for, and none is a field the contract has under another value.
    for (const name of Object.keys(CONTACT_TUNING_DEFAULTS)) expect(name in DEFAULT_UNIVERSE_RULES.contact, name).toBe(false);
  });

  it('the damage plan takes the impulse over the rules\' time: twice the time, half the g a joint is held against', () => {
    const orbit = lowOrbit(s.defs, 'earth', 400e3);
    const station = craft(s.defs, STATION, 'station', orbit, { x: 0, y: 0, z: 0 });
    const ferry = craft(s.defs, FERRY, 'ferry', orbit, { x: 0, y: 0, z: 10 });
    const rec: PairImpacts = { impacts: [{ partA: 0, partB: 0, point: { x: 0, y: 0, z: 5 }, normal: { x: 0, y: 0, z: 1 }, speed: 1, impulse: 4000 }], relSpeed: 1, impulse: 4000, hypervelocity: false } as unknown as PairImpacts;
    const now = planCollision(DEFAULT_UNIVERSE_RULES, station, ferry, rec);
    const slow = planCollision(stating({ impactTime: 0.1 }), station, ferry, rec);
    expect(now.gB).toBeCloseTo(4000 / ferry.mp.mass / 0.05 / G0, 9);
    expect(slow.gB).toBeCloseTo(now.gB / 2, 12);
  });

  it('the island\'s pass takes the margin of the integrator rule from its rules: a ferry 5 cm from a wall and at rest is free under the default centimetre and in the contact regime under 20 cm', () => {
    const run = (rules: UniverseRules): number => {
      const scene = approach(s, 0, 0.05);
      const island = createIsland({ ...s.deps, rules }, { id: 'i-2', tick: TICK0, bodyId: 'earth' });
      for (const m of scene.island.members.slice()) island.add(scene.island.remove(m.vessel.id)!);
      for (let i = 0; i < 8; i++) island.step();
      return island.counters.pairSubsteps;
    };
    expect(run(DEFAULT_UNIVERSE_RULES)).toBe(0);
    expect(run(stating({ speculativeMargin: 0.2 }))).toBeGreaterThan(0);
  });
});
