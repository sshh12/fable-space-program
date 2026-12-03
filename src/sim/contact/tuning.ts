/**
 * THE NUMBERS OF THE PAIR PASS, THE DAMAGE REGIMES, THE LAW OF A CONTACT'S OUTCOMES AND FRAGMENT MERGING AS THE
 * RULES STATE THEM (ARCHITECTURE 7.4; the brief: every number of the damage regimes is a rule field).
 *
 * Nothing in src/sim states one of these numbers: the pass, the damage plan and the island take them from
 * `contactTuning(rules)`, and that takes each from `rules.contact` WHERE THE CONTRACT HAS THE FIELD. Seventeen
 * of them the contract does not have yet (requests lead-16 and server-persistence-13: the exact lines of
 * `UniverseRules.contact` and of its default document, with these names and these values): until it has,
 * `CONTACT_TUNING_DEFAULTS` below is what the rules say of them, in every rule set alike. When the lines are
 * in, the defaults here go and `contactTuning` is `rules.contact`.
 */
import type { UniverseRules } from '@/core/contracts/net';

export interface ContactTuning {
  /** A pair is in the contact regime in a step in which its colliders come this close, m (the speculative-contact margin). */
  speculativeMargin: number;
  /** Added to the bounding-sphere sweep of a step for what thrust and the gravity gradient move a vessel off its straight line, m. */
  sweepSlack: number;
  /** Contacts are made for pieces this much farther apart than they can close in one sub-step, m. */
  contactReach: number;
  /** A fast pair's time of impact is the time its colliders are this close, m. */
  impactTolerance: number;
  /** Penetration that is left alone, m, the fraction of the rest corrected per sub-step, and the largest speed a correction adds, m/s. */
  penetrationSlop: number;
  correctionFraction: number;
  correctionMaxSpeed: number;
  /** A collision's velocity change is taken to have happened over this long when it is compared with a joint's g limit, s. */
  impactTime: number;
  /** The speed at which a hypervelocity impactor removes its own mass from the target (the mass removed goes with the square of the speed over this), m/s. */
  hypervelocityReferenceSpeed: number;
  /** A blast reaches another vessel of the island when it changes its velocity by at least this much, m/s. */
  explosionReachMinDeltaV: number;
  /** Time constant of the rolling resistance of a vessel that rests on a vessel held on the body, s (its rocking dies in about this long). */
  restRollingTime: number;
  /**
   * A member in contact is told (an `outcome`) when its state differs by more than these from what a replica
   * that steps it alone since its last outcome holds: m, m/s, rad. The reconciliation tolerances of
   * ARCHITECTURE 13.4, which the client compares with (`TOLERANCE` of src/client/net/replica.ts).
   */
  outcomePositionTolerance: number;
  outcomeVelocityTolerance: number;
  outcomeAngleTolerance: number;
  /**
   * How long the island goes on following what a replica holds of a member after a threshold outcome of it, or
   * after it was cut from a member that broke, s (`IslandImpl.followOps`, `Island.compactOutcomes`): what broke
   * once breaks again within the second, and a piece that is still followed then is told by its leaves, not
   * whole. No number of the flight: it decides the form of an outcome only.
   */
  outcomeFollowTime: number;
  /**
   * FRAGMENT MERGING above the island's vessel budget (`IslandImpl.mergeFragments`): a piece of debris of at
   * most this mass, kg, is welded into the nearest other piece of debris when the gap between the two (between
   * the spheres about what of each can touch) is at most this, m.
   */
  fragmentMergeMass: number;
  fragmentMergeDistance: number;
  /**
   * THE COST BACKSTOP OF CONTACT (`IslandImpl.weldTouching`; the lead's order of 2026-12-03): the pairs of members
   * the pass may solve in one step. When the step that ends at a control tick solved more, pieces of debris that
   * TOUCH are welded, the pair that is slowest at its contact first, until the step's pairs are no more than this
   * (or nothing that touches may be welded). A budget of the step's cost, as `docking.islandVesselBudget` is of
   * its members: nothing is refused for it.
   */
  contactPairBudget: number;
}

/** What the rules say of the numbers the contract has no field for yet (requests lead-16, server-persistence-13). */
export const CONTACT_TUNING_DEFAULTS: Readonly<ContactTuning> = {
  speculativeMargin: 0.01,
  sweepSlack: 0.05,
  contactReach: 0.005,
  impactTolerance: 0.002,
  penetrationSlop: 0.005,
  correctionFraction: 0.2,
  correctionMaxSpeed: 0.5,
  impactTime: 0.05,
  hypervelocityReferenceSpeed: 1000,
  explosionReachMinDeltaV: 0.001,
  restRollingTime: 0.25,
  outcomePositionTolerance: 2e-4,
  outcomeVelocityTolerance: 2e-4,
  outcomeAngleTolerance: 2e-5,
  outcomeFollowTime: 1,
  fragmentMergeMass: 5000,
  fragmentMergeDistance: 5,
  contactPairBudget: 8,
};

const NAMES = Object.keys(CONTACT_TUNING_DEFAULTS) as (keyof ContactTuning)[];
const made = new WeakMap<UniverseRules, Readonly<ContactTuning>>();

/**
 * The numbers as a rule set states them: each from `rules.contact` where the contract has the field, else as
 * `CONTACT_TUNING_DEFAULTS` has it. One object per rules document (a rules document is not changed once it is
 * handed to an island).
 */
export function contactTuning(rules: UniverseRules): Readonly<ContactTuning> {
  let out = made.get(rules);
  if (out !== undefined) return out;
  const stated = rules.contact as unknown as Partial<Record<keyof ContactTuning, unknown>>;
  const next: ContactTuning = { ...CONTACT_TUNING_DEFAULTS };
  for (const name of NAMES) {
    const value = stated[name];
    if (typeof value === 'number' && Number.isFinite(value)) next[name] = value;
  }
  out = Object.freeze(next);
  made.set(rules, out);
  return out;
}
