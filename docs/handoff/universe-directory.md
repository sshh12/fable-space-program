# universe-directory: hand-off (RUNNING STATE)

Package: the rules of the shared universe as pure, headless TypeScript (ARCHITECTURE 5, 6.1, 6.2, 9.3, 9.4,
15.5, 28.2). Brief: `docs/WORK_PACKAGES_V2.json`, id `universe-directory`, with its three LEAD NOTES and the
lead's facts of 2026-11-24 to 30 (the island's tiers, protocol 3, the launch queue and the seat, 25 pads).

**This file is kept current while the package is built. A successor continues from section 1.**

## 0. Where the work stands

| Scope item | State | Evidence |
|---|---|---|
| A. Directory (records, worldlines, tombstones, lineage, holder and epoch, hand-over, passive index) | not started | - |
| B. Clocks (schedules, kinds, membership, fork, follow, carry limit, live clock) | not started | - |
| C. Rules U1-U19, U8b | not started | - |
| D. Forecast chains and screening (`src/sim/orbit/conjunction`) | chains, path filter, time search, screening, in-phase tick BUILT; re-screen on commit is in C | `src/sim/orbit/conjunction/conjunction.test.ts`: 11 of 11 |
| E. Island lifecycle, scheduler interface | not started (after the second review of island-core, as the lead ordered) | - |
| F. Pads, launch queue, expiry, objectives observer, admission hooks, UniverseHost | not started | - |
| G. LocalSession | not started | - |

## 1. Exactly what is next

1. `src/universe/clock.ts` (B) with `tests/universe/clock.test.ts`.
2. `src/universe/directory.ts` (A), `src/universe/universe.ts` (C: U1-U5 first), rule tests, then the fuzzer.
3. Pads and the launch queue, expiry (F).

## 2. Files

| Path | What |
|---|---|
| `src/core/contracts/universe.ts` | Injected time (`UniverseTimeSource`), the write-ahead store (`UniverseStorage`, `DirectoryWrite`), the closed form of a clock (`clockTickAt`, `clockUpMsAt`), the scheduler's types (`StepBudget`, `IslandPlan`, `InputAcceptance`) |
| `src/sim/orbit/conjunction/chain.ts` | `createChain`, `extendChain` (lazy, capped), `chainStateAt`, `chainHorizon`, `orbitClearForEver` |
| `src/sim/orbit/conjunction/moid.ts` | `conicMinima`: every local minimum of the distance between two conics |
| `src/sim/orbit/conjunction/screen.ts` | `orbitApproaches`, `screenChain`, `chainDistanceAt`, `inPhaseTick` |

## 3. Decisions on the architecture's ambiguities

| # | Section | Decision | Why |
|---|---|---|---|
| D1 | 5.2 (the closed form) | `clockTickAt` reads `tick0` for an up-time before the anchor, and the live clock is HELD in its resume window as rate 0 and re-anchored at the window's end with rate 1 | The formula of net.ts has no clamp; a schedule that is anchored in the future would run backwards on a client. Holding with rate 0 needs no change to the contract |
| D2 | U14 (chain end of a closed orbit) | A closed patch is valid for the revolutions that were searched for an encounter; a closed orbit that cannot reach air, ground or a child's sphere is `clear` for ever (one patch, no search, published with `chainEndTick` = the lead cap's tick) | "Infinite when the computed chain is a closed orbit clear of every surface and atmosphere"; a closed orbit that passes near a moon is not such an orbit |
| D3 | U10 (screening across spheres) | Two patches about different bodies are sampled in time over their overlap in the root frame; landed objects are not screened against rails trajectories (a mover meets the ground only at its own horizon, which stops its clock first) | The path and time filters need one central body |

## 4. Open requests

None.

## 5. Measured numbers

(filled as the acceptance lines are measured)
