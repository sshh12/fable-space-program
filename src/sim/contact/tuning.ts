/**
 * THE NUMBERS OF THE PAIR PASS, THE DAMAGE REGIMES, THE LAW OF A CONTACT'S OUTCOMES AND FRAGMENT MERGING AS THE
 * RULES STATE THEM (ARCHITECTURE 7.4; the brief: every number of the damage regimes is a rule field).
 *
 * Nothing in src/sim states one of these numbers: the pass, the damage plan and the island take them from
 * `contactTuning(rules)`, and that is `rules.contact`: the contract has every one of them as a field of
 * `UniverseRules.contact`, with the values flown in its default document (request server-persistence-13,
 * answered by the server's commit 47ba10d8). There is no stand-in: a rule set that does not state one of them
 * as a finite number is refused by the field's name.
 */
import type { UniverseRules } from '@/core/contracts/net';

/** The fields of `UniverseRules.contact` that are the authoritative island's own (the contract's words for each are beside its field). */
export const CONTACT_TUNING_FIELDS = [
  // The pair pass: the speculative-contact margin, the slack of the bounding-sphere sweep, how far beyond one sub-step's closing a contact is made, the gap at which a fast pair's impact is timed.
  'speculativeMargin',
  'sweepSlack',
  'contactReach',
  'impactTolerance',
  // Penetration that is left alone, the fraction of the rest corrected per sub-step, the largest speed a correction adds.
  'penetrationSlop',
  'correctionFraction',
  'correctionMaxSpeed',
  // The damage regimes: the time a collision's velocity change is taken over, the speed a hypervelocity impactor's removed mass is measured by, the least velocity change by which a blast reaches a vessel.
  'impactTime',
  'hypervelocityReferenceSpeed',
  'explosionReachMinDeltaV',
  // The rolling resistance of a vessel that rests on one held on the body.
  'restRollingTime',
  // THE LAW OF A CONTACT'S OUTCOMES: a member in contact is told when it differs by more than these (m, m/s, rad)
  // from what a replica that steps it alone since its last outcome holds; and how long the island follows a
  // replica's copy after a threshold outcome or a break (`IslandImpl.followOps`: the form of an outcome only).
  'outcomePositionTolerance',
  'outcomeVelocityTolerance',
  'outcomeAngleTolerance',
  'outcomeFollowTime',
  // FRAGMENT MERGING above the island's vessel budget (`IslandImpl.mergeFragments`): the mass a weld may absorb, the gap it may close.
  'fragmentMergeMass',
  'fragmentMergeDistance',
  // THE COST BACKSTOP OF CONTACT (`IslandImpl.weldTouching`): the pairs of members the pass may solve in one step.
  'contactPairBudget',
] as const satisfies readonly (keyof UniverseRules['contact'])[];

export type ContactTuning = Pick<UniverseRules['contact'], (typeof CONTACT_TUNING_FIELDS)[number]>;

const made = new WeakMap<UniverseRules, Readonly<ContactTuning>>();

/**
 * The numbers as a rule set states them: each is its field of `rules.contact`. One object per rules document (a
 * rules document is not changed once it is handed to an island). A document that does not state one of them as
 * a finite number is no rule set of this build: refused, by the field's name.
 */
export function contactTuning(rules: UniverseRules): Readonly<ContactTuning> {
  let out = made.get(rules);
  if (out !== undefined) return out;
  const stated = rules.contact;
  const next = {} as ContactTuning;
  for (const name of CONTACT_TUNING_FIELDS) {
    const value: unknown = stated[name];
    if (typeof value !== 'number' || !Number.isFinite(value)) throw new Error(`contactTuning: the rules do not state contact.${name} (${String(value)})`);
    next[name] = value;
  }
  out = Object.freeze(next);
  made.set(rules, out);
  return out;
}
