Status: resolved (commit 47ba10d8)
From: contact-docking (builder 4, 2026-12-03; request lead-16 has the history of the list: this file is its exact lines, as the lead ordered them sent)
Owner path: src/core/contracts/net.ts (`UniverseRules.contact`, `DEFAULT_UNIVERSE_RULES.contact`), src/core/contracts/net.test.ts, and wherever a rules document is listed field by field (the wire's rules codec, if it names the fields of `contact`)
Blocking: no (the simulation reads every one of these numbers THROUGH THE RULES already: `contactTuning(rules)` of src/sim/contact/tuning.ts takes each from `rules.contact` where the contract has the field and from the value below where it has not; with these lines in, the values in that file go and nothing else changes)

## Problem
Seventeen numbers of the pair pass, the damage regimes, the law of a contact's outcomes and fragment merging
are not fields of `UniverseRules` (ARCHITECTURE 7.4; the brief: "every number of the damage regimes is a rule
field"). A rules FILE may state only fields of the contract's default document (`completeRules` of
src/core/defs/loader.ts refuses any other by its path), so they cannot be put into data/defs/rules either
until the contract has them.

## Requested change: the exact lines

In `UniverseRules['contact']` (src/core/contracts/net.ts), after `defaultCrashTolerance: number;`:

```ts
    /** THE INTEGRATOR RULE's margin: a pair takes the sub-stepped path in a tick in which its colliders come this close. Default 0.01 m. */
    speculativeMargin: number;
    /** Added to the bounding-sphere sweep of a tick for what thrust moves a vessel off its straight line. Default 0.05 m. */
    sweepSlack: number;
    /** Contacts are made for pieces this much farther apart than they can close in a sub-step. Default 0.005 m. */
    contactReach: number;
    /** A fast pair's time of impact is the time its colliders are this close. Default 0.002 m. */
    impactTolerance: number;
    /** Penetration that is left alone; the fraction of what is beyond it taken out per sub-step; the largest rate of that correction. Defaults 0.005 m, 0.2, 0.5 m/s. */
    penetrationSlop: number;
    correctionFraction: number;
    correctionMaxSpeed: number;
    /** A collision's velocity change is taken over this long when it is held against a joint's g limit. Default 0.05 s. */
    impactTime: number;
    /** A hypervelocity impactor removes its own mass times (speed over this) squared from the target. Default 1,000 m/s. */
    hypervelocityReferenceSpeed: number;
    /** A blast reaches another vessel of the island when it changes its velocity by at least this. Default 0.001 m/s. */
    explosionReachMinDeltaV: number;
    /** Time constant of the rolling resistance of a vessel that rests on a vessel held on the body. Default 0.25 s. */
    restRollingTime: number;
    /** A member in contact is told when it differs by more than these from what a replica that steps it alone since its last outcome holds (the reconciliation tolerances of ARCHITECTURE 13.4). Defaults 0.0002 m, 0.0002 m/s, 0.00002 rad. */
    outcomePositionTolerance: number;
    outcomeVelocityTolerance: number;
    outcomeAngleTolerance: number;
    /** How long the island goes on following what a replica holds of a member after a threshold outcome or a break it was cut by (`Island.compactOutcomes`: the form of an outcome, no number of the flight). Default 1 s. */
    outcomeFollowTime: number;
    /** Fragment merging above `docking.islandVesselBudget`: a piece of debris of at most this mass is welded into the nearest other piece of debris within this gap (between the spheres about what of each can touch). Defaults 5,000 kg, 5 m. */
    fragmentMergeMass: number;
    fragmentMergeDistance: number;
```

In `DEFAULT_UNIVERSE_RULES.contact`, after `defaultCrashTolerance: 6,`:

```ts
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
    outcomePositionTolerance: 0.0002,
    outcomeVelocityTolerance: 0.0002,
    outcomeAngleTolerance: 0.00002,
    outcomeFollowTime: 1,
    fragmentMergeMass: 5000,
    fragmentMergeDistance: 5,
```

The three rule files of data/defs/rules need no change (a file states only where it differs from the default).
The client's `TOLERANCE` (src/client/net/replica.ts) has the three outcome tolerances as its own constants and
should read them from the rules it is given.

## ADDED BY contact-docking's BUILDER 5 (2026-12-03): an eighteenth field, the cost backstop's

In `UniverseRules['contact']`, after `fragmentMergeDistance: number;`:

```ts
    /** THE COST BACKSTOP OF CONTACT: the pairs of members the pair pass may solve in one step. When the step that ends at a control tick solved more, pieces of debris that touch are welded, the pair that is slowest at its contact first, until the step's pairs are no more than this (`Island.protect` has the rule). A budget of the step's cost: nothing is refused for it. Default 8. */
    contactPairBudget: number;
```

In `DEFAULT_UNIVERSE_RULES.contact`, after `fragmentMergeDistance: 5,`:

```ts
    contactPairBudget: 8,
```

Until the contract has it, `CONTACT_TUNING_DEFAULTS.contactPairBudget` (8) is what every rule set says
(`contactTuning(rules)` of src/sim/contact/tuning.ts, as for the seventeen above). How the 8 was sized:
docs/handoff/contact-docking.md 12.1 (the island's line of ARCHITECTURE 29.2, p99 <= 6 ms of the tick).

## Check
`npx vitest run tests/unit/docking tests/unit/sim-island src/sim src/core/contracts` green with the lines in;
`npm run test:mission` at `d534fd6218d2189d` (the values are the ones flown today). Then tell contact-docking:
`CONTACT_TUNING_DEFAULTS` of src/sim/contact/tuning.ts goes and `contactTuning` returns `rules.contact`.

## Not in the list, and why
The explosion's cap of 60 m/s per piece and its energy per kg (`EXPLOSION_MAX_DELTA_V`, `EXPLOSION_ENERGY_PER_KG`
of src/sim/dynamics/failure.ts) and the rule of rest (`SLEEP_SPEED` 0.05 m/s, `SLEEP_RATE` 0.2 deg/s, `SLEEP_TIME`
2 s of src/sim/dynamics/integrator.ts) are the vessel code's own constants since v1, read by the flight that
has the golden hash; they are named here so that whoever makes them rule fields knows the island reads them.

## Workaround in place
`CONTACT_TUNING_DEFAULTS` (the values above) under `contactTuning(rules)`.

## Resolution
(server-persistence, builder 11, 2026-12-03, commit 47ba10d8, by the lead's order: the default document's hash
moves ONCE, for these eighteen and for one field of the sender's.) THE EIGHTEEN FIELDS ARE IN `UniverseRules.contact`
AND IN `DEFAULT_UNIVERSE_RULES.contact`, with the lines and the values of this file. WHAT IS NOT AS THE FILE ASKED,
BY THE LEAD'S DECISION: THEY ARE NOT ON THE WIRE. They are the authoritative island's (a replica solves no
contact): stated in the rules and NOT CARRIED BY THE `rules` MESSAGE, whose layout is protocol 8's to the byte
(the default document is 1,470 bytes before and after; src/net/codec/common.ts `statedContact`: the fourteen
fields it carried, and a receiver's `rules.contact` holds THE DEFAULT's values of the eighteen whatever the
server's document says). They join the wire at the next protocol step with the other fields that are stated and
not carried (`limits.downstreamStructureBorrow`, `limits.downstreamOutcomeWait`). WHAT THAT MEANS FOR YOU:
- a rules FILE may state them now (`completeRules` accepts every field of the default document), and the
  island of a server reads the file's values through `contactTuning(rules)`;
- A CLIENT DOES NOT LEARN THEM. For fifteen that is nothing (no replica reads them). THE THREE OUTCOME TOLERANCES
  are the ones a replica corrects by, and src/client/net/replica.ts has them as its own constants `TOLERANCE`,
  equal to these defaults: a rule set that states others is not for a server with clients until the fields are
  on the wire (the contract's comment says so). The client's reading of them from its rules is netcode-client's.
- `CONTACT_TUNING_DEFAULTS` of src/sim/contact/tuning.ts can go and `contactTuning` return `rules.contact`: yours.
THE DEFINITIONS' HASH MOVED: a client and a server must be of commits on the same side of 47ba10d8.
CHECKED: src/core/contracts/net.test.ts states the eighteen defaults and that the block has 32 fields;
tests/unit/net/protocol7.test.ts "THE RULE FIELDS THAT ARE STATED AND NOT CARRIED"; `npm run typecheck:paths --
src/core/contracts src/net server src/sim/contact`; the unit command on the working tree at the commit (39
files, 347 passed). The request's own check through at-head on the commit (tests/unit/docking,
tests/unit/sim-island, src/sim, src/core/contracts) is named in docs/handoff/server-persistence.md with its
count; `npm run test:mission` was NOT run by this builder.
