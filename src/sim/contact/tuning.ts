/**
 * Numbers of the pair pass that `UniverseRules.contact` does not carry yet (ARCHITECTURE 7.4; each is asked
 * for as a rule field with this default in docs/requests/lead-16.md). Until the contract has
 * them they are the constants of this one file, and nothing else in src/sim states one of them.
 */

/** A pair is in the contact regime in a step in which its colliders come this close, m (the speculative-contact margin). */
export const SPECULATIVE_MARGIN = 0.01;
/** Added to the bounding-sphere sweep of a step for what thrust and the gravity gradient move a vessel off its straight line, m. */
export const SWEEP_SLACK = 0.05;
/** Contacts are made for pieces this much farther apart than they can close in one sub-step, m. */
export const CONTACT_REACH = 0.005;
/** A fast pair's time of impact is the time its colliders are this close, m. */
export const IMPACT_TOLERANCE = 0.002;
/** Penetration that is left alone, m, the fraction of the rest corrected per sub-step, and the largest speed a correction adds, m/s. */
export const CONTACT_SLOP = 0.005;
export const CORRECTION_FRACTION = 0.2;
export const CORRECTION_MAX_SPEED = 0.5;
/** A collision's velocity change is taken to have happened over this long when it is compared with a joint's g limit, s. */
export const IMPACT_TIME = 0.05;
/** The speed at which a hypervelocity impactor removes its own mass from the target (the mass removed goes with the square of the speed over this), m/s. */
export const HYPERVELOCITY_REFERENCE_SPEED = 1000;
/** Time constant of the rolling resistance of a vessel that rests on a vessel held on the body, s (its rocking dies in about this long). */
export const REST_ROLLING_TIME = 0.25;
/**
 * A member in contact is sent whole (an `outcome`) when its state differs by more than these from what a replica
 * that steps it alone since its last outcome holds: m, m/s, rad. The reconciliation tolerances of ARCHITECTURE
 * 13.4, which the client compares with (`TOLERANCE` of src/client/net/replica.ts).
 */
export const OUTCOME_POSITION_TOLERANCE = 2e-4;
export const OUTCOME_VELOCITY_TOLERANCE = 2e-4;
export const OUTCOME_ANGLE_TOLERANCE = 2e-5;
/**
 * How long the island goes on following what a replica holds of a member after a threshold outcome of it, or
 * after it was cut from a member that broke, s (`IslandImpl.followOps`, `Island.compactOutcomes`): what broke
 * once breaks again within the second, and a piece that is still followed then is told by its leaves, not whole.
 * No number of the flight: it decides the form of an outcome only.
 */
export const OUTCOME_FOLLOW_TIME = 1;
/** A blast reaches another vessel of the island when it changes its velocity by at least this much, m/s. */
export const EXPLOSION_REACH_MIN_DELTA_V = 0.001;
/**
 * FRAGMENT MERGING above the island's vessel budget (`IslandImpl.mergeFragments`): a piece of debris of at most
 * this mass, kg, is welded into the nearest other piece of debris when the gap between the two (between the
 * spheres about what of each can touch) is at most this, m.
 */
export const FRAGMENT_MERGE_MASS = 5000;
export const FRAGMENT_MERGE_DISTANCE = 5;
