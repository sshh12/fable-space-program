/**
 * The damage rules of a collision against their tables (ARCHITECTURE 7.4; docs/research/v2/fleet-docking.md
 * 4.5): `planCollision` is a pure function of two vessels and the impacts of a tick, so every regime is
 * tested on numbers computed here by hand, one per cent inside and outside each threshold.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import type { DefLibrary } from '@/core/contracts/defs';
import { DEFAULT_UNIVERSE_RULES, type UniverseRules } from '@/core/contracts/net';
import { G0 } from '@/core/math/scalar';
import { v3 } from '@/core/math/vec3';
import { crashToleranceOf, planCollision } from '@/sim/contact/damage';
import type { PairImpacts } from '@/sim/contact/pass';
import { contactTuning } from '@/sim/contact/tuning';
import type { Vessel } from '@/sim/vessel';
import { partMass } from '@/sim/vessel/massProps';
import { partPoint } from '@/sim/vessel/structure';
import { loadLibrary } from '../sim-island/helpers';
import { craft, FERRY, lowOrbit, STATION } from './scenes';

const rules = DEFAULT_UNIVERSE_RULES;
const { hypervelocityReferenceSpeed: HYPERVELOCITY_REFERENCE_SPEED, impactTime: IMPACT_TIME } = contactTuning(rules);
const cr = rules.contact;
let defs: DefLibrary;
let ferry: Vessel;
let station: Vessel;
beforeAll(async () => {
  defs = await loadLibrary();
  const orbit = lowOrbit(defs, 'earth', 400e3);
  ferry = craft(defs, FERRY, 'ferry', orbit, v3.zero());
  station = craft(defs, STATION, 'station', orbit, { x: 0, y: 0, z: 30 });
});

const index = (v: Vessel, id: string): number => v.parts.findIndex((p) => p.instanceId === id);
const impacts = (list: { a: string; b: string; speed: number; mass: number }[], impulse = 0, relSpeed = 0, hypervelocity = false): PairImpacts => ({
  a: ferry.id,
  b: station.id,
  relSpeed,
  hypervelocity,
  impulse,
  impacts: list.map((x) => ({ partA: index(ferry, x.a), partB: index(station, x.b), speed: x.speed, mass: x.mass, pointA: [0, 0, 0], pointB: [0, 5, 2.2] })),
});

describe('the regimes of a collision', () => {
  it('reads the tolerance from the part, then from its contact points, then from the rules', () => {
    const port = ferry.parts[index(ferry, 'sc-port')]!;
    expect(crashToleranceOf(port, rules)).toBe(2.5);
    const capsule = ferry.parts[index(ferry, 'sc-capsule')]!;
    expect(capsule.def.crashTolerance).toBeUndefined();
    expect(crashToleranceOf(capsule, rules)).toBe(Math.min(...capsule.def.contactPoints!.map((c) => c.crashTolerance)));
    const bare = { ...capsule, def: { ...capsule.def, contactPoints: undefined } };
    expect(crashToleranceOf(bare, rules)).toBe(cr.defaultCrashTolerance);
    const other: UniverseRules = { ...rules, contact: { ...cr, defaultCrashTolerance: 9 } };
    expect(crashToleranceOf(bare, other)).toBe(9);
  });

  it('CONTACT: energy below both tolerances destroys nothing; the research document\'s two ferries at 2 m/s bounce', () => {
    // Two 11 t ferries: mu = 5.5 t. At 2 m/s the collision loses 11 kJ less the restitution's share, half to each capsule (39.5 kJ to break).
    const plan = planCollision(rules, ferry, station, impacts([{ a: 'sc-capsule', b: 'sc-core', speed: 2, mass: 5500 }], 5500 * 2 * 1.2));
    expect(plan.regime).toBe('contact');
    expect(plan.destroyA).toEqual([]);
    expect(plan.destroyB).toEqual([]);
    expect(plan.cutA).toEqual([]);
    // 13,200 N s on 11.15 t over 0.05 s is 2.4 g: no joint of either craft is that weak.
    expect(plan.gA).toBeCloseTo((5500 * 2 * 1.2) / ferry.mp.mass / IMPACT_TIME / G0, 9);
    expect(plan.gA).toBeLessThan(Math.min(...ferry.parts.filter((p) => p.parent >= 0).map((p) => p.def.joint.maxAccelG)));
  });

  it('CRASH: a part is destroyed when its half of the lost energy exceeds 1/2 m tol^2 and the closing speed its own tolerance, one per cent either side of the larger of the two speeds', () => {
    const e = cr.restitution;
    for (const [a, b] of [
      ['sc-capsule', 'sc-core'],
      ['sc-port', 'sc-core'],
      ['sc-sm', 'sc-c-port-1'],
      ['sc-lyra-a', 'sc-quad-1'],
    ] as const) {
      const pa = ferry.parts[index(ferry, a)]!;
      const pb = station.parts[index(station, b)]!;
      const mu = 7000;
      // 1/4 mu vn^2 (1 - e^2) = 1/2 m tol^2, AND NEVER AT OR UNDER THE PART'S OWN TOLERANCE (the floor): the speed from
      // which a part is destroyed is the larger of the two (for a light part between two craft it is the tolerance).
      const at = (m: number, tol: number): number => Math.max(tol, Math.sqrt((2 * m * tol * tol) / (mu * (1 - e * e))));
      const va = at(partMass(pa), crashToleranceOf(pa, rules));
      const vb = at(partMass(pb), crashToleranceOf(pb, rules));
      for (const [speed, wantA, wantB] of [
        [va * 0.99, false, va * 0.99 > vb],
        [va * 1.01, true, va * 1.01 > vb],
        [vb * 0.99, vb * 0.99 > va, false],
        [vb * 1.01, vb * 1.01 > va, true],
      ] as const) {
        if (speed <= cr.restitutionMinSpeed) continue;
        const plan = planCollision(rules, ferry, station, impacts([{ a, b, speed, mass: mu }]));
        expect(plan.destroyA.includes(index(ferry, a)), `${a} at ${speed.toFixed(3)} m/s`).toBe(wantA);
        expect(plan.destroyB.includes(index(station, b)), `${b} at ${speed.toFixed(3)} m/s`).toBe(wantB);
        expect(plan.regime).toBe(wantA || wantB ? 'crash' : 'contact');
      }
    }
    // The document's example: two 11 t ferries at 6 m/s, the capsule wall fails (49.5 kJ less the restitution's share against 39.5 kJ).
    const plan = planCollision(rules, ferry, station, impacts([{ a: 'sc-capsule', b: 'sc-core', speed: 6, mass: 5500 }]));
    expect(plan.destroyA).toEqual([index(ferry, 'sc-capsule')]);
    expect(plan.destroyB).toEqual([]);
  });

  it('CRASH: A PART\'S CRASH TOLERANCE IS A FLOOR: a thruster quad between 4,000 t is not destroyed at or under its own tolerance, however much energy the pair loses; just above it, it is', () => {
    const pa = ferry.parts[index(ferry, 'sc-quad-1')]!;
    const heavy = 4e6;
    const tol = crashToleranceOf(pa, rules);
    // The energy rule alone would take the quad from this speed: under the restitution speed, far under its tolerance.
    const byEnergy = Math.sqrt((2 * partMass(pa) * tol ** 2) / heavy);
    expect(byEnergy).toBeLessThan(cr.restitutionMinSpeed);
    expect(byEnergy).toBeLessThan(0.1 * tol);
    for (const speed of [byEnergy * 1.01, cr.restitutionMinSpeed * 1.5, 0.5 * tol, 0.99 * tol, tol]) {
      expect(planCollision(rules, ferry, station, impacts([{ a: 'sc-quad-1', b: 'sc-core', speed, mass: heavy }])).destroyA, `${speed} m/s`).toEqual([]);
    }
    expect(planCollision(rules, ferry, station, impacts([{ a: 'sc-quad-1', b: 'sc-core', speed: 1.01 * tol, mass: heavy }])).destroyA).toEqual([index(ferry, 'sc-quad-1')]);
  });

  it('CRASH: every joint weaker than the equivalent acceleration breaks, each vessel by its own mass', () => {
    const limits = [...new Set(ferry.parts.filter((p) => p.parent >= 0).map((p) => p.def.joint.maxAccelG))].sort((x, y) => x - y);
    for (const limit of limits) {
      for (const k of [0.99, 1.01]) {
        const impulse = limit * k * G0 * IMPACT_TIME * ferry.mp.mass;
        const plan = planCollision(rules, ferry, station, impacts([{ a: 'sc-capsule', b: 'sc-core', speed: 1, mass: 100 }], impulse));
        const want = ferry.parts.map((p, i) => (p.parent >= 0 && p.def.joint.maxAccelG < limit * k ? i : -1)).filter((i) => i >= 0);
        expect(plan.cutA).toEqual(want);
        expect(plan.gA).toBeCloseTo(limit * k, 9);
        // The station is twice as heavy: the same impulse is half the g for it.
        expect(plan.gB).toBeCloseTo((limit * k * ferry.mp.mass) / station.mp.mass, 9);
        expect(plan.cutB).toEqual(station.parts.map((p, i) => (p.parent >= 0 && p.def.joint.maxAccelG < plan.gB ? i : -1)).filter((i) => i >= 0));
      }
    }
    // A joint of a destroyed part, and of a part whose parent is destroyed, is not cut: the part is gone.
    const hard = planCollision(rules, ferry, station, impacts([{ a: 'sc-capsule', b: 'sc-core', speed: 40, mass: 7000 }], 1e9));
    expect(hard.destroyA).toContain(index(ferry, 'sc-capsule'));
    for (const i of hard.cutA) {
      expect(hard.destroyA).not.toContain(i);
      expect(hard.destroyA).not.toContain(ferry.parts[i]!.parent);
    }
  });

  it('HYPERVELOCITY: 40 kJ/kg destroys both; below it the lighter vessel is gone and the heavier loses its mass times (v / 1 km/s)^2 around the impact', () => {
    const hit = [{ a: 'sc-port', b: 'sc-core', speed: 300, mass: 7000 }];
    // The speed at which the ferry's kinetic energy over the station's mass is the rules' specific energy.
    const vCat = Math.sqrt((2 * cr.hypervelocitySpecificEnergy * station.mp.mass) / ferry.mp.mass);
    const below = planCollision(rules, ferry, station, impacts(hit, 0, vCat * 0.99, true));
    expect(below.regime).toBe('hypervelocity');
    expect(below.destroyA).toEqual(ferry.parts.map((_, i) => i));
    expect(below.destroyB.length).toBeLessThan(station.parts.length);
    const above = planCollision(rules, ferry, station, impacts(hit, 0, vCat * 1.01, true));
    expect(above.destroyA).toEqual(ferry.parts.map((_, i) => i));
    expect(above.destroyB).toEqual(station.parts.map((_, i) => i));
    // 300 m/s: the ferry's 11.15 t take 0.09 of that out of the station, the parts nearest the impact point first, whole.
    const plan = planCollision(rules, ferry, station, impacts(hit, 0, 300, true));
    const lost = ferry.mp.mass * (300 / HYPERVELOCITY_REFERENCE_SPEED) ** 2;
    const order = station.parts
      .map((p, i) => ({ i, d: v3.dist(partPoint(p, [0, (p.def.bounds.yMin + p.def.bounds.yMax) / 2, 0]), { x: 0, y: 5, z: 2.2 }) }))
      .sort((x, y) => x.d - y.d || x.i - y.i);
    const want: number[] = [];
    let sum = 0;
    for (const o of order) {
      if (sum >= lost) break;
      want.push(o.i);
      sum += partMass(station.parts[o.i]!);
    }
    expect(plan.destroyB).toEqual(want.sort((x, y) => x - y));
    expect(sum).toBeGreaterThanOrEqual(lost);
    expect(plan.cutA).toEqual([]);
    expect(plan.cutB).toEqual([]);
    // The heavier vessel is the target whichever side of the pair it is on.
    const swapped: PairImpacts = { a: station.id, b: ferry.id, relSpeed: 300, hypervelocity: true, impulse: 0, impacts: [{ partA: index(station, 'sc-core'), partB: index(ferry, 'sc-port'), speed: 300, mass: 7000, pointA: [0, 5, 2.2], pointB: [0, 0, 0] }] };
    const other = planCollision(rules, station, ferry, swapped);
    expect(other.destroyB).toEqual(plan.destroyA);
    expect(other.destroyA).toEqual(plan.destroyB);
  });

  it('every number of the regimes is the rules\'', () => {
    const soft: UniverseRules = { ...rules, contact: { ...cr, restitution: 0, hypervelocitySpecificEnergy: 1 } };
    // Without restitution the whole 1/2 mu vn^2 is lost: a speed that the default rules let pass breaks the capsule.
    const capsule = ferry.parts[index(ferry, 'sc-capsule')]!;
    const at = Math.sqrt((2 * partMass(capsule) * crashToleranceOf(capsule, rules) ** 2) / 5500);
    expect(planCollision(rules, ferry, station, impacts([{ a: 'sc-capsule', b: 'sc-core', speed: at * 1.01, mass: 5500 }])).destroyA).toEqual([]);
    expect(planCollision(soft, ferry, station, impacts([{ a: 'sc-capsule', b: 'sc-core', speed: at * 1.01, mass: 5500 }])).destroyA).toEqual([index(ferry, 'sc-capsule')]);
    expect(planCollision(soft, ferry, station, impacts([{ a: 'sc-port', b: 'sc-core', speed: 300, mass: 7000 }], 0, 300, true)).destroyB.length).toBe(station.parts.length);
  });
});
