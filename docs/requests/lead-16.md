Status: open - THE SIMULATION'S SIDE IS DONE (contact-docking builder 4, 2026-12-03): no file of src/sim states one of these numbers any more; the pass, the damage plan and the island read each through `contactTuning(rules)` of src/sim/contact/tuning.ts, which takes it from `rules.contact` where the contract has the field. WHAT IS LEFT IS THE CONTRACT'S: the exact lines of `UniverseRules.contact` and of its default document are in docs/requests/server-persistence-13.md (seventeen fields: the fifteen below and `fragmentMergeMass` 5,000 kg, `fragmentMergeDistance` 5 m of fragment merging), as the lead ordered them sent to the server's builder
From: contact-docking (builder 1)
Owner path: src/core/contracts/net.ts (`UniverseRules.contact`, `DEFAULT_UNIVERSE_RULES`), data/defs/rules/*.json
Blocking: no

## Problem
The pair pass and the damage rules (ARCHITECTURE 7.4) read every number the contract has from
`UniverseRules.contact` (`solverIterations`, `restitution`, `restitutionMinSpeed`, `friction`,
`speculativeTravelFraction`, `nascentClearance`, `hypervelocitySpeed`, `hypervelocitySpecificEnergy`,
`explosionImpulsePerKg`, `maxFragmentsPerCollision`, `defaultCrashTolerance`). Ten numbers of 7.4 and of
docs/research/v2/fleet-docking.md 4.3 to 4.6 have no field. They are the constants of ONE file,
`src/sim/contact/tuning.ts`, and of nothing else in src/sim; the brief says every number of the damage
regimes is a rule field.

## Evidence
`src/sim/contact/tuning.ts` (each constant with what it is); `grep -rn "from './tuning'\|contact/tuning" src/sim`.

## Requested change
Add to `UniverseRules.contact` (and to `DEFAULT_UNIVERSE_RULES`, the three rule files and the test of
src/core/contracts/net.test.ts), with these defaults:

| Field | Default | What |
|---|---|---|
| `speculativeMargin` | 0.01 m | A pair takes the sub-stepped path in a tick in which its colliders come this close (THE margin of the integrator rule) |
| `sweepSlack` | 0.05 m | Added to the bounding-sphere sweep of a tick for what thrust moves a vessel off its straight line |
| `contactReach` | 0.005 m | Contacts are made for pieces this much farther apart than they can close in a sub-step |
| `impactTolerance` | 0.002 m | A fast pair's time of impact is the time its colliders are this close |
| `penetrationSlop` | 0.005 m | Penetration that is left alone |
| `correctionFraction` | 0.2 | Fraction of the penetration beyond the slop taken out per sub-step |
| `correctionMaxSpeed` | 0.5 m/s | Largest rate at which a correction moves two vessels apart |
| `impactTime` | 0.05 s | A collision's velocity change is taken over this long when it is compared with a joint's g limit |
| `hypervelocityReferenceSpeed` | 1,000 m/s | A hypervelocity impactor removes its own mass times (speed over this) squared from the target |
| `explosionReachMinDeltaV` | 0.001 m/s | A blast reaches another vessel of the island when it changes its velocity by at least this |

ADDED SINCE (builder 1's eleventh, and builder 2's three, 2026-12-03):

| Field | Default | What |
|---|---|---|
| `restRollingTime` | 0.25 s | Time constant of the rolling resistance of a vessel that rests on a vessel held on the body |
| `outcomePositionTolerance` | 0.0002 m | A member in contact is sent whole when it differs by more than this from what a replica that steps it alone since its last outcome holds (the reconciliation tolerances of 13.4; the client's `TOLERANCE` has the same three numbers and should read them from here) |
| `outcomeVelocityTolerance` | 0.0002 m/s | the same, velocity |
| `outcomeAngleTolerance` | 0.00002 rad | the same, attitude |

ADDED BY BUILDER 3 (2026-12-03, commit 319117c1; no number of the flight: it decides the FORM of an outcome only):

| Field | Default | What |
|---|---|---|
| `outcomeFollowTime` | 1 s | With `Island.compactOutcomes`: how long the island goes on following what a replica holds of a member after a threshold outcome of it, or after it was cut from a member that broke (what broke once breaks again within the second, and a piece still followed then is told by its leaves, not whole) |

`src/sim/contact/tuning.ts` then goes: the pass takes each from the rules it is made with. Not in the list,
because the code already takes them from the vessel code's own constants, which sim-vessel left as they are:
the explosion's cap of 60 m/s per piece (`EXPLOSION_MAX_DELTA_V`) and its energy per kg
(`EXPLOSION_ENERGY_PER_KG`, by which the impulse is recovered from an `explosion` event), both in
`src/sim/dynamics/failure.ts`.

## Workaround in place
The constants of `src/sim/contact/tuning.ts`.
