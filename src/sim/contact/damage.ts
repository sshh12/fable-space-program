/**
 * What a collision between two vessels destroys (ARCHITECTURE 7.4; docs/research/v2/fleet-docking.md 4.5):
 * a pure function of the two vessels as they stand after the tick and of the tick's impacts as the pair pass
 * recorded them. It decides; the island executes (parts destroyed with the cause 'collision', joints cut),
 * so that every outcome is an operation of the island's journal.
 *
 * Three regimes by the normal closing speed at the contact:
 *
 *  CONTACT   nothing is over its tolerance: the impulses of the pass were the whole of it.
 *  CRASH     the pass's solve stands (the vessels bounced or stopped). Each impact between two parts lost the
 *            energy E = 1/2 mu vn^2 (1 - e^2) (mu the effective mass at the contact along the normal, e the
 *            restitution of the solve); each of the two parts takes half and is destroyed when its half
 *            exceeds 1/2 m_part tol^2, tol being the part's crash tolerance (`PartDef.crashTolerance`, else
 *            the lowest of its contact points', else `contact.defaultCrashTolerance`): "this part survives
 *            hitting something immovable at this speed", as against the ground. AND THE TOLERANCE IS A FLOOR:
 *            no contact destroys a part while the normal closing speed at that part is at or under its own
 *            tolerance, whatever the masses of the two craft (the energy share alone broke a light part
 *            between two heavy craft far below the speed its data calls survivable). JOINTS: the velocity change
 *            of each vessel, (sum of the normal impulses) / mass, taken over the nominal impact time, is an
 *            acceleration; every joint whose `maxAccelG` is below it breaks.
 *  HYPERVELOCITY   above `contact.hypervelocitySpeed` nothing is solved. The lighter vessel is the impactor.
 *            When its kinetic energy at the relative speed, over the target's mass, exceeds
 *            `contact.hypervelocitySpecificEnergy`, every part of both vessels is destroyed. Otherwise the
 *            impactor is destroyed and the target loses the mass m_impactor (v / reference speed)^2: its
 *            parts in order of the distance of their centres from the impact point (ties by part index),
 *            taken whole until that mass is reached. Survivors keep their velocity.
 */
import type { UniverseRules } from '@/core/contracts/net';
import { G0 } from '@/core/math/scalar';
import { partMass } from '../vessel/massProps';
import { partPoint } from '../vessel/structure';
import type { PartRuntime, Vessel } from '../vessel/types';
import type { PairImpacts } from './pass';
import { contactTuning } from './tuning';

export type CollisionRegime = 'contact' | 'crash' | 'hypervelocity';

export interface CollisionPlan {
  regime: CollisionRegime;
  /** Parts to destroy, by index in each vessel's part list, ascending. */
  destroyA: number[];
  destroyB: number[];
  /** Joints to cut (the child part of each), among the parts that are not destroyed, ascending. */
  cutA: number[];
  cutB: number[];
  /** The equivalent acceleration each vessel's joints were judged by, g (crash regime; 0 otherwise). */
  gA: number;
  gB: number;
}

/** The speed above which a vessel-to-vessel contact destroys a part, m/s. */
export function crashToleranceOf(p: PartRuntime, rules: UniverseRules): number {
  if (p.def.crashTolerance !== undefined) return p.def.crashTolerance;
  let low = Infinity;
  for (const c of p.def.contactPoints ?? []) if (c.crashTolerance < low) low = c.crashTolerance;
  return Number.isFinite(low) ? low : rules.contact.defaultCrashTolerance;
}

const ascending = (s: Set<number>): number[] => [...s].sort((x, y) => x - y);

/**
 * THE RELATIVE ERROR WITHIN WHICH A CLOSING SPEED IS AT A PART'S CRASH TOLERANCE (review 1, finding 8): one part in a
 * million. The speed the pass records at an impact is the closing speed with the sub-step's forces added (`bodyOfRun`
 * of ./pass.ts); a ferry stated at exactly 2.5 m/s against a station is recorded 1.6e-7 m/s above it (6.4e-8 of it), and
 * the floor "no part is destroyed at or under its tolerance" lost the port whose tolerance is 2.5. A measure of the
 * arithmetic, not a number of the rules (no rule set states a tolerance to a millionth): 2.5 um/s at 2.5 m/s.
 */
export const TOLERANCE_RELATIVE_ERROR = 1e-6;

function brokenJoints(v: Vessel, g: number, destroyed: Set<number>): number[] {
  const out: number[] = [];
  for (let i = 0; i < v.parts.length; i++) {
    const p = v.parts[i]!;
    if (p.parent < 0 || destroyed.has(i) || destroyed.has(p.parent)) continue;
    if (g > p.def.joint.maxAccelG) out.push(i);
  }
  return out;
}

/** Parts of `v` nearest to `point` (VES), whole, until `mass` is reached. */
function nearestParts(v: Vessel, point: readonly [number, number, number], mass: number): number[] {
  const order = v.parts
    .map((p, i) => {
      const b = p.def.bounds;
      const c = partPoint(p, [0, (b.yMin + b.yMax) / 2, 0]);
      return { i, d: Math.hypot(c.x - point[0], c.y - point[1], c.z - point[2]) };
    })
    .sort((x, y) => x.d - y.d || x.i - y.i);
  const out: number[] = [];
  let sum = 0;
  for (const o of order) {
    if (sum >= mass) break;
    out.push(o.i);
    sum += partMass(v.parts[o.i]!);
  }
  return out.sort((x, y) => x - y);
}

const all = (v: Vessel): number[] => v.parts.map((_, i) => i);

/** What the impacts of one pair in one tick destroy and break. `a` and `b` are the vessels of `rec.a` and `rec.b`. */
export function planCollision(rules: UniverseRules, a: Vessel, b: Vessel, rec: PairImpacts): CollisionPlan {
  const cr = rules.contact;
  const { hypervelocityReferenceSpeed: HYPERVELOCITY_REFERENCE_SPEED, impactTime: IMPACT_TIME } = contactTuning(rules);
  const plan: CollisionPlan = { regime: 'contact', destroyA: [], destroyB: [], cutA: [], cutB: [], gA: 0, gB: 0 };
  if (rec.impacts.length === 0) return plan;
  if (rec.hypervelocity) {
    plan.regime = 'hypervelocity';
    const ma = a.mp.mass;
    const mb = b.mp.mass;
    // The lighter vessel strikes (equal mass: the one with the higher id, so the lower id is the target as it is the base of a dock).
    const aStrikes = ma < mb;
    const mImpactor = aStrikes ? ma : mb;
    const mTarget = aStrikes ? mb : ma;
    const v = rec.relSpeed;
    if ((0.5 * mImpactor * v * v) / mTarget > cr.hypervelocitySpecificEnergy) {
      plan.destroyA = all(a);
      plan.destroyB = all(b);
      return plan;
    }
    const lost = mImpactor * (v / HYPERVELOCITY_REFERENCE_SPEED) ** 2;
    const hit = rec.impacts[0]!;
    if (aStrikes) {
      plan.destroyA = all(a);
      plan.destroyB = nearestParts(b, hit.pointB, lost);
    } else {
      plan.destroyB = all(b);
      plan.destroyA = nearestParts(a, hit.pointA, lost);
    }
    return plan;
  }
  const da = new Set<number>();
  const db = new Set<number>();
  for (const im of rec.impacts) {
    const e = im.speed > cr.restitutionMinSpeed ? cr.restitution : 0;
    const half = 0.25 * im.mass * im.speed * im.speed * (1 - e * e);
    const pa = a.parts[im.partA];
    const pb = b.parts[im.partB];
    // A PART'S CRASH TOLERANCE IS A FLOOR (the lead's rule of 2026-12-03): no contact destroys a part while the normal
    // closing speed AT THAT PART is at or under its own tolerance; above it the energy rule decides. (The energy
    // rule alone gave a light part half of what two craft of tonnes lose: a docking port of 350 kg between a ferry
    // and a station fell at 1 m/s where its data says 2.5, and so would an antenna or a leg.)
    // AT the tolerance is within `TOLERANCE_RELATIVE_ERROR` of it (review 1, finding 8: a ferry stated at exactly 2.5 m/s
    // is recorded at 2.5000001596 - the sub-steps' forces - and lost a port whose tolerance is 2.5).
    if (pa) {
      const tol = crashToleranceOf(pa, rules);
      if (im.speed > tol * (1 + TOLERANCE_RELATIVE_ERROR) && half > 0.5 * partMass(pa) * tol * tol) da.add(im.partA);
    }
    if (pb) {
      const tol = crashToleranceOf(pb, rules);
      if (im.speed > tol * (1 + TOLERANCE_RELATIVE_ERROR) && half > 0.5 * partMass(pb) * tol * tol) db.add(im.partB);
    }
  }
  plan.destroyA = ascending(da);
  plan.destroyB = ascending(db);
  plan.gA = a.mp.mass > 0 && a.hold === null ? rec.impulse / a.mp.mass / IMPACT_TIME / G0 : 0;
  plan.gB = b.mp.mass > 0 && b.hold === null ? rec.impulse / b.mp.mass / IMPACT_TIME / G0 : 0;
  plan.cutA = brokenJoints(a, plan.gA, da);
  plan.cutB = brokenJoints(b, plan.gB, db);
  if (plan.destroyA.length > 0 || plan.destroyB.length > 0 || plan.cutA.length > 0 || plan.cutB.length > 0) plan.regime = 'crash';
  return plan;
}
