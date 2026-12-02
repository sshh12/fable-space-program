# island-core: hand-off

Work package `island-core` (wave 4.1a, MIGRATION_V2): the island and the view builders; `World` shrinks in
place to a thin single-clock host. State after the SIXTH builder's short round on two requests of the package
that restores a universe (section 0.6: AN ISLAND DECODED FROM ITS CODEC ANSWERS EVERY CALL AS THE ISLAND THAT
WAS NEVER ENCODED, request island-core-11; a far member taken as it was, `FarSet.adopt`, request
island-core-10), on top of the state after the FIFTH builder closed the island's side of the blocker of
the review of solar-system-sim (lead decisions A and A2: the ground of a lazily loaded body; section 0.4 here),
on top of the fourth builder's round on the second review (docs/qa/v2/island-core.review-2.md; section 0.2;
commits e190bed ... the last of `git log --oneline -- src/sim tests/mission tests/unit/sim-island
tests/unit/sim-world tools/sim`). Section 1 is the
API to be signed, and 1.4 with 1.8 is what netcode-client builds on; section 6 is the table the lead's records
agent worked from; section 5 says what is not done.

## 0. Where the work stands

| Step | State | Commit |
|---|---|---|
| The island, the far set, the codec; `stepVessel` options; the view | done | 8edcf83 ... 91119ab |
| Formation by the join distance; `World` under 500 lines (497); SOI of an island of two; snapshot of 64 | done | 2e23f69, 3976a55, 4c9a569 |
| Reference rebase; vessel and port targets; requests solar-system-sim-1, fleet-data-5, fleet-data-7 | done | 8e029b8, a7d53a5, 4c9a569 |
| Fix round: findings 1-9, 11, 13, 14 | done | 26d272a ... 0fd47bf |
| **Finding 15: the Armed tier costs nothing per tick**, with its exact proof and measurements | done | 5c9b853, 40eab22 |
| Findings 10, 12, 17; cycling at 27 km; no ship is ever reduced; the outcome bound | done | 770a9cb, ecfff72 |
| **The altitude read-out is a function of state** (the lead's decision on island-core-5); the seat reach from the rules | done; the attended flight moved as decided | 96f5a9d |
| **No query of a step or of a read-out depends on the terrain cache** (the lead's second decision): the step's queries too, the conic events, the far set | done; the flight moved once more | the commit of this file |
| The Albatross's lost departure burns: cause found (the air), request island-core-4 | not this package's fix | d904064 |
| **The second review, N1 to N9**: one stamp for every operation, operations by vessel id, a late outcome refused, reads that change nothing, the debug mutators and the approach list about the star, the held ship said to be held, `linkedTo` in a grid | done; the flight did not move | e190bed, d66ecaf, and the commit of this file |
| **The review of solar-system-sim, the island's side** (docs/qa/v2/solar-system-sim.review-1.md; lead decisions B, C, D): no ground on a body without a surface; the launch body is the site's; invariant 9 states its finding 12 | B, C, D done (0.3) | a2b470e |
| **Lead decisions A and A2: an unloaded body has no heights, only bounds** (the body held before any height query, released, a refusal instead of a throw; the regime's altitude from the proven bound; the ground ceiling per body); the activated library flown | done (0.4); the flight did not move | efd300b, d54541a, 7b55c78, b40b94c |
| **Requests island-core-10 and -11 (universe-directory's restore): a far member taken as it was; a decoded island answers every call as the island that was never encoded** (the Armed tier's schedule decides nothing; the assertion mode; the property test) | done (0.6); no encoded byte changed; the flight did not move | 92d26c00 (request 10), 19f02178 (request 11) |

Golden: **`d534fd6218d2189d`** (section 9), 596,915 steps, unchanged by the second review's round.
`npm run test:mission`: **39 of 39** in 92 s (the records agent re-recorded the guard and the four QA scenarios
from this flight: request island-core-6 is resolved).
AT THE SIXTH BUILDER'S ROUND (2026-12-02): the flight flown on its tree has the hash `d534fd6218d2189d`, 596,915
steps and 65,670 rails advances in the run's own record (`out/mission/nominal.json`), the golden's three; the
suite is **38 of 39**, the one red being the two tile-set identity lines of the golden (the Earth's and the
Moon's tiles were re-baked since it was recorded; re-recording waits for the user's consent: not this
package's, and not touched). `npx vitest run src/sim tests/unit/sim-island tests/unit/sim-world
tools/dev/boundaries.test.ts`: 392 of 392 in 50 files. Both again, with the same three numbers of the flight,
after the round's second part (the regimes about an away body, 0.6).

### 0.2 The second review's findings (docs/qa/v2/island-core.review-2.md)

"Before" is the review's probe rebuilt on the tree as it stood (7a33550), "after" the test that stays.

| # | Finding | State | The test, before and after |
|---|---|---|---|
| N1 | A replica that follows the stated rule for `rebase` is one tick of orbital motion off about the star | **fixed**: one stamp for every operation (1.4); `RebaseOp` carries the epoch tick of its orbit and is taken at that tick only; the first frame of a member set is no operation; an anchor that leaves inside a step moves the reference when the step is over | `replica.test.ts`, by the rule and nothing else, 1,000 steps with a burn end. Before: 250 of 250 control ticks differ, 248.209 m at 1 AU, 45.319 m at 30 AU. After: the server's hash at every control tick, every position about the star equal TO THE BIT, entered before the first step, after it, and in the middle of the burn; and a replica that did not rebase by itself takes the server's |
| N2 | Operations matched by slot break when slots shift inside a step | **fixed**: `AppliedOp.vesselId`; `Island.applyReported` finds the member by id and knows its own copy by stamp, vessel and content; a predicting island journals its own splits without `recordOps` | 40 seeded entries, 20 capsules and 20 stacks of 42 parts. Before: 39 of 40 (seed 16, a stack, step 195: `vessel "alpha~descent-stage" has no part 2`). After: 40 of 40 with NO `recordOps` on the replica, and the run counts the case (a whole member destroyed before another member's own split in one step) |
| N3 | A late `outcome` is accepted | **fixed**: a member blob of another tick than the island's is refused (`IslandOpError` 'tick', `info.tick` the tick to roll back to), and so is any reported operation at a tick that is not its stamp | The review's hold-back of 365 ticks across two splits. Before: accepted, 3 parts become 10, the member moves 15,643.6 m. After: refused by stamp and by the blob's own tick, nothing changed; on the replica rolled back to that tick it holds, checksum equal |
| N4 | Two inputs that both arrive at their tick are applied in arrival order | **the sentences corrected, not the order** (1.3, 1.6): an input that arrives at its tick is applied AT ONCE because its receipt (a command's result, its events, its operations) is the answer to the call, and `World` and every seat use it so; applying it later, at the step, would change that contract and what a pilot reads after a command inside one control tick. The journal holds the order of the calls | `inputs.test.ts`: queued ahead in either order equal; both at the tick in the two orders differ (lights on or off), as stated |
| N5 | `encode()` or `hash()` between two adds changed the island in the star's sphere | **fixed**: neither makes the frame. Before its first advance an island about the star is body-centred with no reference orbit; that is its state and what its bytes say (1.6) | `reads.test.ts`. Before: `a2ba26bd560a5492` against `7a107ae6fa887f78` at 1 AU. After: the three adds with either read or both at every subset of the three positions equal the three adds alone, at 1 AU and 30 AU, at once and after 600 steps; an island RESTORED from a checkpoint taken after any of the adds goes on as the one it was taken of; and 20 seeded sequences of 70 mutating calls (adds, removes, inputs, pose operations, steps, rails advances) with eleven kinds of read between any two of them: the same final bytes |
| N6 | `debug.setVesselState` read members' offsets as Sun-centred state | **fixed**, `setUt` too: every member leaves through `Island.remove` (state about the body), the anchor last; a state that is not finite is refused; the plan predicts nothing from one; the approach search has a bounded horizon (200,000 samples at most) | `starSession.test.ts`: at 1 AU the pilot's craft is where it was to a millimetre after both mutators (it was at 5,188 AU), and a target on the moved vessel reads finite numbers |
| N7 | One closest approach listed twice, the next one missing | **fixed** in the list (`distinctApproaches` of `src/sim/view/planning.ts`; the search itself is solar-system-sim's): entries closer than one sampling step of the search are one minimum, twice the number shown is asked for | `starSession.test.ts`, two geometries. Before: +0.000 d, +182.408 d, +182.408 d (0.26 s apart). After: +0.000 d 4,997 m, +182.408 d 62,388,729 m, +365.346 d 115,006,906 m, the minima of an independent propagation to the metre. The Earth-Moon mission selects no vessel target (the search is not called): its record is unchanged in every field (section 3) |
| N8 | The held ship | **(a)** decision 24 says what the code does; **(b)** a held ship is `presence: 'projectedEcho'` with `timeOffset` the ticks it has been held, its age stands, a target on it reads the range rate of a point that stands and no closest approaches; **(c)** the refusal of the pilot's rails warp names the vessel and why, in the text and in `TimeView.limitedBy.vesselIds`; **(d)** `heldShip.test.ts`, two host-level tests. And a fault the tests found: a ship that entered the pilot's island at its entry could be put back on its conic and ride it to the ground (decision 24) | Before (the scene of the test): the second ship rides its conic through the air on rails to 25 km, the pilot's warp limit never names it; held about another body it is `solid`, flying at 7.8 km/s. After: section 2, decision 24 |
| N9 | `linkedTo` is quadratic | **fixed**: above 48 members the pairs are found in a grid (section 7) | `linked.test.ts`: 96 seeded queries on islands of 150 to 400 members equal the closure of the rule over every pair; 1,000 chained members in 1.9 ms (it was 17.5 ms with the host's reads) |
| N10 | Between control ticks hashes may differ | **stated** in 1.4 and 1.8 | |

**For universe-directory: what changed in section 1 under you.** Nothing you call changed its signature.
New: `Island.applyReported(op)`, `Island.integrationCause(id)`, `AddOptions.entering`, `AppliedOp.vesselId`,
`RebaseOp` (a `rebase` body with `tick`), `IslandErrorInfo.problem` 'tick' with `info.tick`, the exports
`sameOperation`, `opOfWire` (`wireBodyOf` existed until protocol 4 made it an identity). CHANGED IN MEANING: `AppliedOp.tick` (the stamp, 1.4: the
operations of a step are stamped with the tick the step ENDED at, where the splits, destroys and outcomes
had the tick it began at); the first frame of an island about the star is no longer reported as a `rebase`;
`encode()` and `hash()` no longer make that frame (an island about the star that has not advanced yet has
`reference === null` and body-centred member states); `FarSet.stampAges` leaves a waiting ship's age at the
tick it waits at; `FarSet.nextRun()` beside `nextRunTick()`.

### 0.1 The review's findings

| # | Finding | State | Evidence |
|---|---|---|---|
| 1 | The view read a reference-orbit member's offsets as the Sun-centred state | fixed (26d272a) | `tests/unit/sim-world/heliocentric.test.ts` |
| 2, 3, 11 | A rails advance jumped over queued inputs; inputs of one tick in arrival order | fixed (6d74667) | `inputs.test.ts` |
| 4, 8 | A Reduced piece re-joined 0.49 s old; nothing distinguished debris from a ship | fixed (b9f1e8d) | `far.test.ts`; and now NO ship is reduced at all (decision 24) |
| 5, 6, 9, 13, 14 | Seats; order of adds in the star's sphere; a member's own SOI event; a structural op on an Armed member; `applyOp(rebase)` | fixed (6d74667, ce8ca73) | `inputs.test.ts`, `reference.test.ts`, `soi.test.ts` |
| 7 | No way to reconcile a replica after a threshold outcome | fixed (682195a); **bounded** (770a9cb) | `outcome` and `pose`; at most one `outcome` per member per control tick (1.4). `outcomes.test.ts`: 40 seeded entries, the replica has the server's hash at every control tick |
| 10 | The hash depends on how a tick was reached | **stated and tested; removed for Armed members** | invariant 9 (1.5); `sequence.test.ts` names every field that differs and asserts that nothing else does |
| 12 | `closestApproaches` stale on a coast, one period only | **fixed** (0fd47bf, ecfff72) | three revolutions; `vesselTarget.test.ts`: times within 0.05 s and distances within 1 cm of the minima of an independent propagation, the last one beyond the first period |
| 15 | The Armed tier costs per tick | **fixed** (5c9b853) | section 4.1 |
| 16 | `data.radarAltitude` differs between records with identical state | **fixed** (invariant 12: the read-out and the terrain regime are functions of state) | 574 data fields of the 17 milestones bit-equal in two differently instrumented flights, `LUNAR_ORBIT.data.radarAltitude` 104688.15925073893 m and every touchdown read-out among them; `readout.test.ts` |
| 17 | Behaviour changed without being stated | **fixed** (770a9cb) | an event is tagged with the body it happened about (`eventBodies.test.ts`); cycling reaches 27 km again (`vesselTarget.test.ts`); rails warp near debris in the air: `far.test.ts` shows the Reduced tier carries it to the state (to the bit) and the fate of stepping, so the refusal is not restored |
| - | `hash()` time | measured | 2 vessels 4.4 kB, hash 0.25 ms; 64 capsules 139 kB, 4.2 ms; 64 stacks of 42 parts 490 kB, 24 ms: off the step path |

### 0.3 The review of solar-system-sim: what was the island's (lead decisions A to D)

| | Decision | State | Evidence |
|---|---|---|---|
| A | Finding 1 and 3: an unloaded body has no heights, only bounds; decisions against the top of the range; the body's resident pyramid held under a body slot from the hand-over on; `release`; an over-budget load as a typed result | **done** by the fifth builder: section 0.4 | 0.4, its table of tests |
| B | Finding 5: no ground contact on a body without a surface | **done**: `IslandEnv.terrainHeight` answers `-Infinity` on a body with `surface: 'none'`, so the contact pass, the terrain proximity of `needsIntegration` and the ground of the Reduced tier find nothing to meet; `src/sim/dynamics/contact.ts` needed no edit (its broad phase leaves with an infinite clearance); the radar read-out there is the height above the reference radius; a piece in the Reduced tier ends below the floor (`belowFloor`, fate 'burnedUp') | `tests/unit/sim-island/giant.test.ts`, the review's polar passes (periapsis 500 km above the top of the air over the pole, inside the mean-radius sphere). Before: `touchdown` and the crew lost at +2,453 s at Jupiter, +2,135 s at Saturn. After: both fly through on their conic, whole |
| C | Finding 2: the two root-body conditions mean the site's body | **done, and the flight on the activated library flown by the fifth builder (0.4, C2)**: `src/pilot/missionPilot.ts` takes the launch body from `defs.sites[scenario.site].bodyId`; `Readouts.launchWindow` (`src/sim/view/snapshot.ts`) is produced for a held vessel whose target orbits the body it stands on, whichever body roots the library | No-ops on the shipped library: golden `d534fd6218d2189d`, mission 39 of 39. The reviewer flew the activated library to the golden's hash with exactly these two changes in a scratch worktree; this round did not repeat it (activation in a worktree outside the repository: for the successor or the lead) |
| D | Finding 12: three dependences on the step sequence | **stated** in invariant 9 (the session hash counts advances; one ulp of attitude at a sphere crossing; a grazing pass integrates where advances land), none removed | |

### 0.4 The ground of an away body (lead decisions A and A2 on the review of solar-system-sim; the fifth builder)

Commits efd300b (the wire adapters on protocol 4), d54541a (the rule), 7b55c78 (the tests, the regime of a
newcomer, the ground ceiling), b40b94c (the mission's instruments on the activated library, the lost distance,
the bound under the sub-point) and the commit of this section. The golden did not move: d534fd6218d2189d,
mission 39 of 39, run on the tree of d54541a, of 7b55c78 and of b40b94c.

**THE RULE, as built.** HOME AND AWAY: the bodies of the launch sites' planet systems are HOME (a function of
the library: the Earth and the Moon; every body of a library without a site). A provider that serves the
simulation holds them for its life and nothing changed for them. Every other body with terrain is AWAY: it
has heights only while its holder holds it.

1. **When the body is held.** An island holds the body it is about, under its own slot `body:<island id>`,
   while a member is WITHIN REACH OF THE GROUND: held on the body; under the GROUND GATE (the top of the
   body's elevation range + `terrain.requestRadarAltitude` + 100 m: `groundGate` of environment.ts, a number
   of the definition and the rules, known of a body that is not loaded); on a path whose periapsis is under
   that gate (its conic; the osculating one while it is integrated) unless it is on its way out of an open
   one; or with a conic whose events wait for the ground. All of it is a function of the members' states.
   The need shows, and the body is asked for, at the latest at the hand-over into the body's sphere (the new
   conic says it), and at once for a member that is added or restored within reach (`terrainPending()` asks).
2. **The island does not move without it.** `step()` and `advanceTo()` of an island that needs a body that is
   not in do nothing and say `AdvanceReport.held`; `terrainPending()` requests what the members need at the
   island's tick and is the whole protocol (await it before every advance, as before). A request is never in
   within the call that makes it, for a body the provider has resident too: a host over a preloaded body
   waits at the same ticks as one that loads it, so the two make the same sequence of advances.
3. **Who is answered what.** A member within reach, in an island whose hold is in, has the ground
   (`IslandEnv.ground`, `Island.hasGround`): its queries go to the provider as before. EVERY OTHER vessel on
   an away body is answered from the TOP of the range, whatever is loaded (no ground stands above it): the
   clearance of its step, the proximity rule, its radar read-out. So no code path reaches a height query on
   an unloaded body, and the same state gives the same step on every host. A hold that outlives the need
   (below) answers nobody: what a step asks is decided by the look at its start (`groundGate`).
4. **The events of a conic.** A conic that comes below the top of an away body is never searched for the
   ground in the call that makes it: its event is `'terrain'` (a sixth `RailsEventKind`, codec index 5: the
   instant the search starts from, and the body whose sphere was just entered), and whoever has the ground
   replaces it by the conic's event before the vessel moves on (`resolveTerrainEvent`: the same event from
   the same arguments whenever that is). `nextEvent()` reports a `'wake'` one tick ahead while one waits. A
   rails advance ends at the tick of a hand-over into the sphere of an away body with ground.
5. **When it is released.** At a control tick at which no member is within reach of a gate one regime
   altitude (2 km) higher: a grazing orbit keeps the body all the way round (its periapsis is under the
   gate), an orbit whose periapsis wanders about the gate does not load and unload. And at once when the
   island hands over to another body, loses its last member, or is let go (`Island.dispose()`: the host calls
   it for an island it drops). `TerrainPolicy.drop(slot)` now RELEASES the provider's slot: a member that is
   gone (`vessel:<id>`, `impact:<id>`), an impact marker that is gone, a member out of the terrain regime on
   an away body, `Debris.fate`, `FarSet.dispose()`.
6. **Outside an island** (`FarSet`): the set holds a body under `far:<set id>:<body>` while an object needs
   it (in the Reduced tier; a conic that comes below the top; debris about to enter the air; a `'terrain'`
   event). An object that needs a body that is not in does not move on: its events and its Reduced steps wait
   and are made AT THEIR OWN INSTANTS by the first advance after the body is in, and it is not handed to an
   island meanwhile. The host does not advance its clock while `far.terrainHeld()`.
7. **Over the budget.** `loadBody` / `loadDisc` answer a result. A refused request is no error: the slot is
   'refused', `Island.terrainRefusal()` / `FarSet.terrainRefusal()` / `World.terrainRefusal()` give the
   provider's answer and `refusalText()` a sentence ("Terrain memory is full: titan needs 16.2 MiB more, 381
   of 384 MiB are in use (held: ...)"); the island HOLDS (`terrainHeld()`, `held` reports; never a throw in a
   step); `terrainPending()` then stays non-null with a promise that settles when the request is in, so a
   caller that must not wait for memory asks `terrainRefusal()` before it awaits. The request is asked again
   whenever the same policy lets go of a slot, and at every 120th look of its owner. The single-clock host
   shows it as the warp limit (`TimeView.limitedBy.kind` 'held'); a scenario whose start is refused rejects
   `ready` with the sentence. An impact hint that is refused holds nothing.

**THE REGIME'S ALTITUDE PER BODY** (the lead's decision on the bound, 2026-12-01). The terrain regime begins
at radar altitude T above the stable surface, with
`T = max(terrain.requestRadarAltitude, (stableSurfaceBound(body, band) + REGIME_GROUND_MARGIN) / HAND_OVER_TO)`
(`regimeAltitude` of environment.ts; the margin 100 m; `HAND_OVER_FROM` 0.9 and `HAND_OVER_TO` 0.65 are the
blend's own two shares, in the same file, and scale with T). WHY NOT bound + margin: the regime's own surface
is the whole answer only under 0.65 T; above 0.9 T a query is answered from the stable surface and between
the two from a blend. Ground that stands B above the stable surface is met as it is only when B + margin <=
0.65 T. With T = B + margin on Venus (B 10,947 m) a craft coming down on such ground would be 3 km inside it
before a query saw it. `null` (nothing proven: a tile set baked again since its pass; until 2026-12-01 the
Earth and the Moon: BY PLACE, below) is the rules' altitude, to the bit.
The bound is the provider's `stableSurfaceBound` (asked only of a loaded body, at the band of the query, and
with the member's own sub-point passed on to the one place it is asked, `BodyEnvBase.aboveStable` made in
`BodyFrames`: a bound stated per region is a change of that closure alone); a host may hand its own (`IslandDeps.ground`, `CreateSimOptions.ground`, `GroundOptions.stableSurfaceBound`).
THE GROUND AHEAD OF A MEMBER'S CONIC is looked for on the stable surface RAISED by the bound
(`BodyFrames.memberSurface`), so that no real ground is passed on a conic; a pass that clears the real ground
is taken off its conic all the same and is released at its climb (`climbingAway`). Outside an island a piece
meets the stable surface itself, as before (section 7). From tools/bodies/sources/terrain-bounds.json at the
resident level in use (2), metres:

| Body | Bound | T | Stable above (0.9 T) | Regime's surface under (0.65 T) |
|---|---|---|---|---|
| venus | 10,947 | 16,995 | 15,295 | 11,047 |
| ganymede | 5,451 | 8,540 | 7,686 | 5,551 |
| mars | 5,325 | 8,346 | 7,512 | 5,425 |
| callisto | 5,003 | 7,851 | 7,066 | 5,103 |
| io | 3,544 | 5,606 | 5,045 | 3,644 |
| pluto | 3,355 | 5,315 | 4,783 | 3,455 |
| europa | 3,311 | 5,248 | 4,723 | 3,411 |
| triton | 2,879 | 4,582 | 4,124 | 2,979 |
| titan | 2,673 | 4,266 | 3,839 | 2,773 |
| mercury | 2,304 | 3,698 | 3,328 | 2,404 |
| oberon, titania | 2,042, 2,034 | 3,296, 3,283 | | |
| enceladus, rhea, iapetus, umbriel, ariel, charon | 1,661 to 1,364 | 2,709 to 2,253 | | |
| ceres, deimos, dione, mimas, miranda, phobos, tethys | under 1,200 | 2,000 (the rules') | 1,800 | 1,300 |
| the Earth, the Moon (as whole bodies; null until 2026-12-01) | 6,580, 3,125 | 10,277, 4,962 | | |

(These are the bodies' own bounds, the greatest anywhere on each. Since 2026-12-01 T under a member is made of the
bound at its own sub-point: BY PLACE, below; this table is what T can reach at a body's worst place.)

WHAT THE HIGHER TRIGGER COSTS. Only a member within reach of the ground is ever in the regime, and then one
disc (1.5 km) per 500 m of ground travelled while its radar altitude is under T. On Venus it costs nothing in
practice: below 50 km anything slower than 200 m/s over the ground is in the regime by the rules' slow rule
already, and nothing stays faster in that air (17 km up the density is tens of kg/m3). It shows on the
airless bodies with a large bound, for a fast low pass WITHIN REACH OF THE GROUND (periapsis under the top +
2.1 km): Ganymede at 1.9 km/s under 8.5 km of radar altitude asks four discs a second; measured on Mars
(test 6 below), an awaited request costs about 35 ms (three in 105 ms, the first of them with the body's
pyramid). An orbit whose periapsis stays above the gate asks
nothing at any speed. Ganymede's, Callisto's, Europa's, Triton's and Titan's bounds are the amplification's
worst case, not ground that was found (the data's own part is under 1 m there): a tighter proof by the
provider lowers T.

**THE REGIME'S ALTITUDE BY PLACE** (the lead's decision of 2026-12-01 on the Earth and the Moon; built by the
builder terrain-bounds, not by this package's builders; docs/handoff/solar-system-sim.md R2.10 is the provider's
side and has the numbers). The bound B of the formula above is now the bound AT THE MEMBER'S OWN SUB-POINT:
the terrain authority's `stableSurfaceBoundAt(body, dirFixed, band)`, a continuous upper envelope of what is
proven per cell of a grid over the body, never above the body's own `stableSurfaceBound`. FOR EVERY BODY, THE
EARTH AND THE MOON INCLUDED: their bound is proven (6,580 m and 3,125 m as whole bodies) and no longer null,
so what the paragraph and the table above say of "null: the Earth and the Moon" and section 7's "nothing is
proven on the Earth and the Moon" are SUPERSEDED. T stays a function of the member's state alone, and the
blend's two shares are as they were.
- WHAT CHANGED IN src/sim/island: the closure `BodyEnvBase.aboveStable` made in `BodyFrames` (frames.ts) asks
  the authority's `stableSurfaceBoundAt` where a direction is given and `stableSurfaceBound` where none is;
  `GroundOptions.stableSurfaceBound` (a host's own bound) has an optional third argument, the direction;
  comments in environment.ts and in `regimeOf` (island.ts). Nothing else: the three places that asked with a
  direction already did (`regimeOf`: the member's sub-point; `IslandEnv.terrainHeight`: the direction of the
  query, which is what its radar altitude is measured under; `BodyFrames.memberSurface`: the point of the
  conic the ground is looked for under, so the conic's ground is raised by the bound THERE and a pass over a
  plain is no longer taken off its conic for a mountain elsewhere).
- WHAT STAYS THE BODY'S OWN: everything about HOLDING a body (the ground gate: the top of the range + the
  rules' altitude + 100 m; `withinReach`, `pathBelow`, `asksGround`), the ground ceiling, and the altitude under
  which a member's regime is looked at at all (`regimeOf`: `base.top + regimeAltitude(base, rules, band) +
  GROUND_GATE_MARGIN` with the body's own bound, the greatest anywhere; under the rules' 50 km on every body
  today, so nothing moved there).
- THE NUMBERS (R2.10's table). The Moon: T is the rules' 2 km on 99.8 % of the surface (the bound exceeds
  1,200 m on 0.18 %, at the two poles: T up to 5.0 km there, on the caps as terrain-artefacts re-baked them); the landing site of the original mission 634 m
  (656 m within 30 km). The Earth: the bound exceeds 1,200 m on 13 % of the surface (the mountain ranges, the
  high islands and steep coasts) and 2,000 m on 0.7 %; K2 3,070 m (T 4,877 m), Dhaulagiri 2,958 m; THE LAUNCH
  SITE 1,585 m at the pad, 1,632 m within 10 km (T 2,592 to 2,665 m): NOT under 1,200 m as the decision
  assumed. The record's 995 m there (R2.9) measured the ground above the SEA where the stable surface lies
  under it; `IslandEnv.terrainHeight` measures the radar altitude of its hand-over from the stable surface
  itself, and within a kilometre of the pad that surface is 280 to 380 m under the sea with the ground at sea
  level: 499 m of data within 2 km, and the amplification's worst case (796 m) on top. The pass was corrected
  (R2.10). The original flight does not move for it (below).
- NO STEP, AND HOW MUCH PER TICK. The bound changes by at most G metres per metre of ground (R2.10's last
  column: the Earth 0.27, the Moon 0.06, Mars and Venus under 0.1), so T by at most G / 0.65 per metre. Over a
  control tick a member at ground speed v sees T move by G v / (0.65 x 30): the request of the regime's disc
  is still awaited before any of the regime's surface is taken (a tenth of T, 200 m at the least) while
  G v < 3,900 m/s, 14 km/s over the Earth's steepest cell. What a READ-OUT moves by from the trigger's change
  alone, beyond the two surfaces' own change under the craft: (fine - stable) x the change of the regime's
  share, and the share changes by at most 4 h / T^2 per metre of T at radar altitude h: per metre of ground at
  most 4 h G |fine - stable| / (0.65 T^2). Measured (tests/unit/sim-island/boundByPlace.test.ts): from the
  Tarim basin to K2 at 240 m/s, 1.5 km over the stable surface, 152,771 ticks: T rises from 2,000 to 4,877 m
  by at most 0.10 m a tick, and the trigger's change moves the reading by at most 0.001 m a tick (0.004 m a
  pilot tick; the two surfaces themselves by up to 4.2 m a tick there; section 4.2's hand-over on the lunar
  descent: 0.90 m a pilot tick).
- TESTS (tests/unit/sim-island/boundByPlace.test.ts, on the shipped library and the baked tiles): a descent
  onto K2 and onto Dhaulagiri (the ground stands 2,235 and 2,119 m above the stable surface: with the rules'
  2 km alone the centre of mass is 756 m UNDER the collision surface of K2 before anything is met, shown by
  the same descent with the host's bound null) and onto the Moon's worst place outside its polar pattern ends
  in contact AT the ground: the centre of mass is 3.3 to 3.6 m above the collision surface at the first
  contact (199, 196 and 78 m/s) and never lower before it; the same hash at every control
  tick with the tiles about the K2 descent resident and loaded on demand; the track of the paragraph above.
  The tests of the per-body trigger (the table of tests below, 6 to 8: the Mars witness, the summit above
  25 km, Venus's number) pass unchanged.
- THE ORIGINAL FLIGHT: `npm run test:mission` 39 of 39 at d534fd6218d2189d with the Earth and the Moon on
  the field (R2.10 has the runs). Not because the launch site's trigger is the rules' (it is 2.6 km): nothing
  the flight decides, and no milestone's record, reads a height query between 1.8 and 2.4 km over the stable
  surface above the pad.

**THE GROUND CEILING IS THE BODY'S** (the lead's decision; request island-core-8 is its record).
`VesselEnvironment.groundCeiling` (src/core/contracts/simInternal.ts): above it no ground query is made. It
was 25 km for every body (`TERRAIN_QUERY_CEILING`, and a literal in the proximity rule); the environment now
hands over `max(25 km, top + GROUND_CEILING_MARGIN)` per body: 25 km on the Earth, the Moon and every staged
body but MARS (top 27,801 m: 32,801 m). Before, a craft above 25 km flew through Olympus Mons.

**ENTERING THE REGIME AT ONCE** (away bodies only; the rule as the sixth builder left it, 0.6). About an away
body a member that is NOT in the terrain regime is looked at at EVERY look of the island (`terrainPending`,
the start of every step and rails advance, once the island has the ground it needs): one that is added, born
or come down inside the regime is in it at once, with the disc under it asked for, instead of at the next
control tick. A member that IS in the regime leaves it where it always did, at the work of a control tick; one
that is restored in the regime keeps what its bytes say and has its disc asked for again. The rule reads the
member's state and nothing else (until 0.6 it looked only at members that "came since the last look", which
`encode` does not write). About a home body the regimes are looked at where they always were, at the control
ticks (nothing moves there; a member restored inside the regime about the Earth or the Moon takes up to three
steps on whatever is resident, as before).

**What changed in section 1 under universe-directory.** No signature you call changed incompatibly. NEW on
`Island`: `terrainHeld()`, `terrainRefusal()`, `hasGround(id)`, `dispose()` (CALL IT for every island you let
go of: it gives the body and the discs back); `AdvanceReport.held` (the advance was not made: count no step
for it and ask again after awaiting `terrainPending()`); `IslandDeps.ground`; `RailsEventKind` 'terrain' (a
member handed to you with `conic.event` of that kind is fine to hand back); `nextEvent()` may be a 'wake' one
tick ahead; `advanceTo` may land at the tick of a hand-over into an away body. `FarSet`: a third constructor
argument `FarOptions { policy?, id? }` (give every set over one provider its own `id`, or its own policy),
`terrainHeld()`, `terrainRefusal()`, `envOf(o, ut)`, `lagging(o)`, `discard(o)`, `dispose()`; `take` and
`release` answer null for an object that waits for its body. `BodyFrames`: a third constructor argument
`GroundOptions` and a fourth, the rules' `expiry.lostDistance` (the rails' and the plan's predictions pass it as
`PredictOptions.lostDistance`: an open patch about the root runs to the lost distance; the island and the
single-clock host give it); `coarseHeight` is the top of the range on an away body (use `surfaceFor(bodyId)` only for a
body you hold); `heldSurface`, `memberSurface`, `awayGround`, `asksGround`, `pathBelow`, `withinReach`.
`computeRailsEvent(frames, bodyId, orbit, t, member = false)` asks heights of the body: on an away body call
`railsEventOf(frames, bodyId, orbit, t, crossing, member = false)` unless you hold it. `TerrainPolicy`:
`request` resolves to the provider's `TerrainLoadResult`; `hold`, `stateOf`, `bodyOf`, `holds`, `retry`,
`refusal`, `refusals`; `drop` releases. `viewOfFar(far, o, tick)` lost its first argument. `wireBodyOf` is
gone (1.8). YOUR HOST MUST: await `terrainPending()` of every island before each of its advances (or skip an
island whose report says `held`), not advance a clock while its far set says `terrainHeld()`, show
`terrainRefusal()`, and `dispose()` what it drops. `src/universe/core.ts` passes the chain search a height
function that answers `maxElevation`: that is this rule already.

**Tests** (`tests/unit/sim-world/lazyBody.test.ts`, `tests/unit/sim-island/lazyBody.test.ts`; the real
provider on the baked tiles, the staged library):

| # | Test | Result |
|---|---|---|
| 1 | The review's probe F7 at the level of the session, the runner's loop: Iapetus, periapsis 2.5 km under the summit of the stable surface, 443 m/s there, started 236 km up; Mimas at 135 m/s | ENDS IN CONTACT both; loaded on demand (`preload: 'launchSystems'`) and resident (`preload: ['earth', 'moon', body]`): the same contact events at the same instants, the same steps and advances, the same session hash. BEFORE (on efd300b, the island before this round over the provider as it stands, in a clean worktree: both FAIL with the provider's `TerrainNotLoadedError` at the first height query inside the body's sphere ("body \"iapetus\" is not loaded, so stableHeightAt has no answer for it"); at the reviewed commit the craft flew through the ground and survived) |
| 2 | Invariant 12 on a lazy body: a descent from 3 km to the ground and a pass at orbital speed 2.3 km up (inside Iapetus's regime, T 2,568 m) | the same `hash()` at every control tick resident (with every tile about the track) and on demand; the body is held under `body:r` and gone after `dispose()` |
| 2b | A member whose path stays above the gate | no request, no query of the unloaded body in 480 steps; its read-out is the height over the top; another holder loading the body changes nothing it answers |
| 3 | Outside an island: a ship and a piece of debris on impact courses about Iapetus, and a piece that comes in from outside its sphere (given about Saturn), the clock advanced an hour at a time | the same three fates at the same instants (to the bit) and the same crossing both ways; nothing holds the body afterwards |
| 4 | Landers on six bodies (islands over one provider and one policy, default budget 384 MiB), five let go, six others, then more | each held by `body:<id>` and `vessel:<id>`; after the five: `loadedBodies()` is earth, mercury, moon; the others in; the first that does not fit is REFUSED with the provider's result (the ninth away body: "Terrain memory is full: rhea needs 16.2 MiB more, 379 of 384 MiB are in use (held: mercury, pluto, ceres, venus, callisto, europa, io, triton)"), the island's `step` and `advanceTo` report `held` and change nothing, no throw, another island steps; letting one go brings the refused one in |
| 5 | grep level | the provider's surface queries are named in environment.ts alone (and the bound in frames.ts, the loads and the release in terrainPolicy.ts); `ensureLoaded` nowhere under src/sim; the old call sites by name (`IslandEnv.terrainHeight`, `BodyFrames.coarseHeight`, `computeRailsEvent`, `terrainWork`, the start's provisional surface, the 25 km literal) are what they are now |
| 6 | Mars, the witness of the proof record (the level-5 data 3,500 m above the stable surface): level flight 3 km above the stable surface at 150 m/s | contact; it never came within 1,800 m of the stable surface (the old hand-over): on the old trigger every query of it was the stable surface |
| 7 | Mars, 120 m under the highest real ground about its summit, the whole craft above 25 km | contact |
| 8 | The regime's altitude at Venus's bound | 16,995 m; ground at the bound is the whole answer from just above it, where the rules' trigger answered the stable surface; null is the rules' altitude and the body is not asked again |

**C2, the activated library** (finding 2 of the review; my predecessor's two root-body conditions): flown in this round in a clean worktree of commit 7b55c78 under the git-ignored out/scratch (node_modules and data/tiles as junctions, removed before the worktree; the shared tree's data/defs was never touched). `node tools/bodies/activate.mjs --skip-start-time` was run FOR REAL there (its data/defs became the Sun-rooted library) and flies `lunar-direct` with the mission harness's `fly()`: **root sun, 32 bodies; stopped 'done'; 17 milestones to SPLASHDOWN; 596,915 steps; state hash d534fd6218d2189d: the golden flight** (the hash covers the milestone records: their times are the golden's). The flight was flown again there with the final sources of this round: root sun, 32 bodies, 596,915 steps, d534fd6218d2189d (b40b94c). Then THE WHOLE MISSION SUITE on the activated library, which nobody had run: **28 of 39 at first**. The eleven red were not the flight but its instruments, with the review's finding 2 in the test code: the harness's observers (tests/mission/harness.ts: the Kepler check of the parking orbit, the predicted sphere-of-influence crossing, the entry interface) and tools/sim/entryCorridor.ts (the entry scenarios of the corridor and perturbed tests) took `defs.rootBodyId` for the body the mission launches from, and the golden's tile guard compared all 27 tile sets of the library with the two the golden names. With the launch body the scenario site's (as the pilot's) and the guard on the tile sets the golden names: **39 of 39 on the activated library** (the three perturbed starts and the nine corridor entries included), and 39 of 39 on the shipped library with the same files. The simulation is ready for the activation's flight; `tools/bodies/activate.mjs`'s dry run (the foundations builder's) proves the same hash.

**The tops are the proven ones.** Everything above reads `BodyTerrainDef.maxElevation` of the definition in
force (`BodyEnvBase.top`: the gate, the answer to a vessel without its ground, the clamp of the conic events,
the ground ceiling): the ranges the foundations builder proved (ce99092: Callisto's top 5,004 m, Venus's
16,969 m) are what the tests of this section ran on.

**For bodies-activation.** Create the provider with `preload: 'launchSystems'` (tools/sim/realWorld.ts does);
nothing else is needed for the ground: the island and the far set hold what they need. The transfer flights
(tests/unit/solar-system/transferFlight.test.ts) load their target and its planet's moons by hand in the
test: those lines can go (the plan's look into a sphere it does not hold is answered from the top of the
range, never from a height). A scenario that starts on or near an away body is refused by `ready` when the
provider is over its budget. What still stands between a body and its switch-on from this package's side:
nothing known; Mars needed the ceiling (done).

**For server-persistence** (the shared store's size; docs/handoff/solar-system-sim.md R1.2 has the bytes): a
held away body is its level-2 pyramid, 16.15 MiB, ONCE per provider however many islands and far sets hold it
(126 tiles of 134,162 B in the shared store; 256 B per tile in each provider over it); a member in the
terrain regime adds its disc (0.26 to 2.7 MiB) and, with the body's first disc, the body's collision memo
(10.31 MiB, the provider's own): 26.7 to 29.2 MiB for a body with a lander. Held bodies = the away bodies
with a vessel within reach of the ground (a lander, a descent, an orbit whose periapsis is under the top + 2.1
km, debris on a conic that comes below the top), not the bodies with a vessel in their sphere. At the default
384 MiB: the Earth, the Moon and eight more with landers; the ninth is refused. A refusal is per island: the
shard goes on, that island holds until memory comes free (it retries by itself) or its members are taken
away; a host that journals must not journal a held advance as an advance.

### 0.5 The view reads the SET OF ISLANDS a session sees (universe-directory, builder 3A, 2026-12-01; commit 2416547)

`src/sim/view` was changed by universe-directory for one thing (its hand-off 1.G item 6): a session over the
universe steps several islands (a ship of the pilot's that flies unattended in an island of its own), and
the presenter read one island and the far set, so such a ship was stepped and absent from
`SimSnapshot.vessels`.

- `PresentedHost.islands?: readonly Island[]` (presenter.ts): every OTHER island the session sees beside
  `island` (the pilot's). Optional: a host of one island states nothing and is read exactly as before (`World`
  does not have the member; the mission on it is 39 of 39 at `d534fd6218d2189d` after the change).
- `Presenter.entry(v)`, `.envOf(e)`: a vessel of the roster is read as a member of whichever of those islands
  holds it (the pilot's first), else as an object of the far set. `viewOfMember(island, m, clockTick?)`
  (host.ts): the third argument is the tick of the viewer's clock when the island is not the viewer's own; a
  member of an island that stands BEHIND it has `heldOffset = island.tick - clockTick` (negative), which the
  snapshot states as `presence: 'projectedEcho'` with `timeOffset` (the contract's words for a vessel behind
  the viewer, as for a held ship); at the clock's tick it is solid, tier 'full'. Default: the island's own
  tick, `heldOffset` null (unchanged).
- `Presenter.push(e, bodyId?, island?)` and `.pushAll(events, bodyNow, island?)`: the island whose step
  produced the events (default: the pilot's), so that an `explosion` position is moved to the render root from
  THAT island's frame (its reference orbit about the star).
- Not changed: `subject()`, `follow()`, `reset()`, `target()`, the snapshot builders. `clearance()` compares
  two vessels about one body by their own `r` and is exact only when both are in one frame (two islands with
  reference orbits about the star are not: nothing asks it across islands today).

Tests: `tests/unit/session/islands.test.ts` (the ship in its own island about the pilot's body and about
another: listed with its island's state, tier 'full', solid, a target with a read-out, gone when it is lost;
a member of an island behind the clock is a projected echo with the ticks).

### 0.6 A decoded island is the island that was never encoded; a far member as it was (requests island-core-11 and -10; the sixth builder, 2026-12-02)

**The fault (island-core-11).** An island decoded from its codec and the island that was never encoded had
the same `hash()` and landed the same `advanceTo` on different ticks. THE CAUSE: the Armed tier's schedule
kept the tick of its next sweep (and the pairs it meant to look at) when the tier became EMPTY, and nothing
runs the schedule while it is empty (a rails advance looks ahead only with Armed members; the pass at a test
tick voids an empty tier's schedule, but only at a test tick the island STANDS at). An island that then coasted
past that tick and landed between two test ticks, and armed members again there, held a sweep tick in the
PAST: its next advance swept there, on the conics run backward, found a pair that had been inside its margin
at some earlier test tick, returned that tick as the landing, and did not move, tick after tick, until a step
reached a test tick. The decoded island (schedule made anew) landed on the next test tick. Fuzz seed 412 is
exactly that: copies released at a jump, the jump, the copies and one more admitted at ticks ...084 and ...085.
Read off the never-encoded island of that seed at ...085 (universe-directory's commit aec42d5a, the schedule
printed at the start of the look-ahead): the next sweep stood at tick 112588945188, 2,897 ticks behind the island.

**Why two reviews did not meet it.** Their restore tests STEPPED (a stepped island stands at every test tick,
where an empty tier's schedule is voided within twelve ticks) and compared hashes; where they advanced, the
tier was not empty (the look-ahead keeps the schedule at the island's tick). Nothing emptied the tier, coasted
by ONE advance to a tick between two tests and armed again before the next test tick; and nothing compared
where an advance lands on the two islands.

**The decision: (a), in this form.** Nothing is encoded (no byte of the codec changed; version 1; the hash of
every existing checkpoint and the mission's hash stand). The schedule cannot be REBUILT IDENTICALLY at the
points a decode makes it without sweeping at every test tick (the tier's cost would be per test tick again:
4.1), and encoding it (b) would put a pruning structure of tens of bytes a member and its pairs into the hash,
for what is not state. What is true is smaller: **every answer is the RULE's, and the rule is a function of
what `encode` writes** (a member leaves the tier at the event of its conic, or at the first test tick, the
island's own included, at which the condition holds; in a rails advance the condition is evaluated on the
conics with the attitudes of its start). The schedule only decides which pairs are looked at when. So the
schedule was made unable to answer otherwise, and is HELD to the rule by an assertion mode:
- **It holds nothing from before the island's tick.** The pair part is void whenever the tier is empty
  (`ArmedTier.remove`), as after a decode; the conic part is what `conicChanged` makes of a conic and its
  event at any tick (the gate crossing is a closed form: the same instant, to the bit, from any tick before it).
- **A rails advance that begins at a test tick evaluates the condition there** for every free member the
  schedule has no standing model of (a vessel put in at that tick with nobody calling `refreshMargins`), as
  the first sweep of a decoded island's schedule does. Before, the never-encoded island coasted on to the
  next test tick and the decoded one did not move.
- **Events of one tick are taken in slot order**, never in the order they were scheduled (a member's
  history against the slot order of a decode): which Armed member `nextEvent` names when two come down in
  one tick (the earliest instant, then the lowest slot), and the order of `replan` in a look-ahead.
- **A hand-over that was put off inside a rails advance is made at its landing** (`advanceTo`): the anchor's
  sphere crossing is put off when a companion is being integrated, and a companion that left its conic at
  that very landing made it wait, in a field `encode` does not write, for the end of the NEXT step; a decoded
  island never handed over (not until the anchor's conic was looked at again, 600 s on). Now every state is
  of the landing's instant when the advance returns, and the hand-over is in that advance's report.
- **THE ASSERTION MODE**, `auditArmedTier(island, true)` (tests only): at every look-ahead, every pass at a
  test tick and every `nextEvent`, the schedule is compared with the rule evaluated exhaustively on the
  island's own members: the conic part recomputed for every Armed member (gate crossing, ground need, the
  events a rails advance lands at, the tick it leaves its conic); nothing of the pair part at or before the
  island's tick when an advance begins; NO PAIR with an Armed member inside its margin at ANY test tick an
  advance passed; no member still Armed inside a margin after a pass. A never-encoded island and a decoded
  one both pass it, so they give one answer: the rule's. `ArmedAuditError` otherwise.
- The tier's cost is what it was (4.1; `tools/sim/armedCost.ts` on this tree, other jobs running): 0.213,
  0.028 and 0.012 us per member-second stepped at 100, 1,000 and 10,000 members; 0.018, 0.007 and 0.007 as
  islands of 64 by rails advances; one conic change 0.22, 1.1 and 26 ms.

**The property test** (`tests/unit/sim-island/decoded.test.ts`, 7 tests, about 120 s; `DECODED_REPORT=<file>`
appends the counts, `DECODED_SEEDS`, `DECODED_CALLS`, `DECODED_AUDIT=0`). Seven configurations (Armed members
beside integrated ones; the same with a pair hook that puts members within 150 m in the contact regime; a
converging cluster; neighbours that ignite; three craft at the edge of the Moon's sphere, which the island
crosses; the star's sphere at 1 AU and at 30 AU), the assertion mode on in every island:
- THE SEQUENCES: 3 seeds a configuration of 130 seeded calls of a host (39 kinds: steps, rails advances of 1
  to 14,400 ticks, eleven kinds of input each at the tick and queued ahead (every kind but `reference`),
  vessels put in by the host, by value, as an input and as an operation, vessels leaving for the far set and
  coming back on their conics, a jump of the clock as a host makes it, a merge decided ahead and made by
  value, staging, a destruct, pose and outcome operations, the three pair lists, `settle`, `refreshMargins`,
  the terrain calls; not `applyReported`, which is a replica's). AFTER EVERY CALL
  the island is encoded and decoded (its far set made again through `FarSet.adopt`) and every decoded island
  is given every later call beside the never-encoded one; the return of every call, the tick, `nextEvent`,
  `mustIntegrate`, every member's mode, tier, event, revision and cause of integration and the hash are
  compared. **21 sequences, 2,919 decode points (2,455 with an Armed member), 201,483 calls compared, 455
  rails advances of which 228 moved with an Armed member aboard and 70 of those landed short: 0 differences.**
- THE LANDINGS: from every point of 14 shorter sequences, a rails advance to each of 13 targets (1 to 6,000
  ticks) on an island that was never encoded (the sequence made again up to there) and on the island decoded
  there, then a step: **378 points, 4,914 advances (3,289 moved with an Armed member, 416 landing short),
  9,828 answers compared: 0 differences.**
- The cases, each by itself: seed 412 at the island's level; a vessel put in at a test tick inside an Armed
  member's margin without `refreshMargins`; the hand-over put off at a landing.
- **Would it have caught the fault?** With the one line that voids an empty tier's schedule taken out again:
  the seed-412 case fails; 2 of the 21 sequences and 2 of the 14 landing sequences fail (three by the
  assertion mode: "the next sweep stands at tick ..., at or before the island's"; one by the comparison); with
  the assertion mode off as well, 2 of 21 sequences differ by the comparison alone.
- **What was found beyond seed 412** (each by reading the fields `encode` does not write, each then shown by
  its case test on the tree before the fix): the newcomer at a test tick (the never-encoded island landed 12
  ticks on, the decoded one stood); the hand-over put off at a landing (the never-encoded island handed over
  one step later, the decoded one not at all). The slot order of events of one tick was made by reading; no
  test differed on it.
- **THE GROUND OF AN AWAY BODY, loaded on demand** (the lead's second word on this round; the same file, two
  flights about Iapetus on the baked tiles, skipped without them; the sequences above run on the flat terrain
  of the unit fixtures, where every body is home). One comes down from 60 km on a path that meets the ground:
  the island asks for the body, is HELD, goes on when it is in, enters the terrain regime, and a vessel is put
  in 700 m beside the pilot's craft inside the regime. One climbs from inside the regime out of it and, faster
  than the escape speed, out of reach: the body is let go. The host's protocol throughout (`terrainPending`
  awaited before every advance and read; a step asked of a held island does nothing, says `held`, and is
  checked to change neither tick nor hash). AFTER EVERY CALL, before the never-encoded island looks at
  anything again, it is decoded: most copies over the same authority under their own policy (each asks, is
  held, waits), every twentieth over an authority that holds NOTHING; each goes on for 6 (60) calls and is
  compared after each. **The descent: 345 calls and decode points (17 over an authority that held nothing),
  3,234 comparisons, the copies held 345 times. The climb: 983 calls and decode points (49), 9,422
  comparisons, the copies held 961 times. 0 differences.**
- **What the away-body flights found: the member that "came since the last look".** About an away body the
  island put a vessel that was added or born inside the terrain regime into it at its next look, and knew
  which vessels those were by a flag `encode` does not write; a copy decoded between a vessel's coming and
  that look left it out of the regime until the next control tick (the `terrainRegime` flag of the hash, and
  when its disc is asked for). Both flights failed on it on the tree before (the climb at its first call, the
  descent at the vessel put in beside the craft). MENDED BY A RULE ON THE STATE, nothing written: about an away
  body every member that is NOT in the regime is looked at at every look (0.4, ENTERING THE REGIME AT ONCE;
  `IslandImpl.regimeLook`), so a member that comes down into the regime between two control ticks is in it up
  to three ticks earlier than before, whoever it is; leaving is where it was, at the control ticks; home bodies
  are untouched (the mission's flight is the proof).
- NOT IN IT, said plainly: a REFUSAL of the terrain authority (its byte budget); threshold outcomes; an input
  given for the island's tick while one queued for it is due (1.6, WHAT A DECODED ISLAND DOES NOT REPORT
  AGAIN, is why); `applyReported`.

**For universe-directory (the host).** Nothing is called differently. `HostOptions.renew` is no longer needed
(and its cost with it). The fuzzer's restore lane on hosts that do not renew, run on this tree: seed 412 by
itself equal ("0 sequences differ"; the command of the request, one sequence from 412, compares equal and then
trips the lane's own `expect(kills).toBeGreaterThan(3 * RESTORES)`, 3 kills for one sequence: that file's);
`FUZZ_ISLAND_FROM=400 FUZZ_ISLAND_RESTORE_SEQUENCES=40` and `FROM=716 ... =16` (412 and 727 among them) equal;
the test of seed 412 without `renew` is green. (That file's builder made it a plain test in commit c6382382:
by its note the host that lets a coasting island rest no longer makes the calls of seed 412 that met the
fault, so the fuzzer's sequence is no evidence of the mend any more. The fault as seed 412 met it was reproduced at the
start of this round on universe-directory's commit aec42d5a, where the never-encoded island's schedule was
read as said above, and is kept at the island's level as the first case of `decoded.test.ts`.)
THE TOLERANT REPLAY DID NOT FIRE: in those 56 sequences and in the named tests of seeds 412 and 727 not one
`ReplayLanding` was constructed (counted from outside, by a preload that notes every construction of an error
class of that name; the gate of 1,000 was not run here). `restoreFar` can be `far.adopt(...)`. Two things of
1.6 are a host's to know: the receipts brought forward and the outcomes not yet written are not in a checkpoint.

**Request 10: `FarSet.adopt`** (`src/sim/island/far.ts`).

```ts
adopt(vessel: Vessel, bodyId: string, state: { tier: 'rails' | 'reduced'; waiting: boolean; orbit: Orbit | null;
  railsEvent: RailsEvent | null; reducedTick: number; bornTick: number; revision: number; order: number }): FarObject
```

A member AS IT WAS: every field as given, nothing decided by where the vessel is or by what the host protects,
inserted by `order`, the set's hold of an away body following what the object needs (`regard`), the sink told
nothing. `orbit` is the conic made again from its epoch state (`orbitOf(frames, bodyId, { r: r0, v: v0 }, t0)`);
`reducedTick` is the tick the vessel's state is of (a Reduced piece's last step, a waiting ship's entry).
It throws on a state the set never holds (a conic with anything but a free vessel on rails that does not
wait; an event without a conic; a held vessel that is Reduced or waits; a Reduced piece that waits; a free
vessel on rails with neither a conic nor a wait). `add` is unchanged, for a hand-over. Tests
(`tests/unit/sim-island/far.test.ts`, 3 new): a far set of four (debris falling in the Reduced tier, a capsule
and a shard on an ellipse into the air, a coaster) made again through `adopt` at 40-odd seeded points of two
and a half hours of single ticks and rails advances: every field of every member, the next run, and all that
every later advance does and tells the sink, equal to the end (both fates, the one `needsRun`); THE TWO CASES
of the request, each first shown to be decided otherwise by `add` (a waiting ship and a Reduced piece with
the origin above the top of the air and the centre of mass below it: `add` puts them on a new conic with
`revision + 1`; a Reduced piece that is protected now: `add` makes it wait and asks for a run) and then equal
through `adopt`, to the island that runs the ship and to the piece's fate; the refusals.

## 1. The island API, exactly (`src/sim/island/index.ts`; types and doc comments in `api.ts`)

For `universe-directory`, `netcode-client`, `server-persistence`, `contact-docking` and the wire package.

### 1.1 Functions

```ts
createIsland(deps: IslandDeps, init: IslandInit): Island
decodeIsland(deps: IslandDeps, bytes: Uint8Array, options?: { mode?: StepMode }): Island
islandHash(bytes: Uint8Array): string                    // 16 hex digits; every byte but the header and the names

interface IslandDeps { defs: DefLibrary; system: BodySystem; terrain: TerrainProvider; rules: UniverseRules;
                       resolver?: DefResolver; policy?: TerrainPolicy }      // not state
interface IslandInit { id: string; tick: number; bodyId: string; mode?: StepMode; rate?: number }
type StepMode = 'authoritative' | 'predict'
```

`createIsland` throws when `rules.claim.armedTestInterval` is not a whole number of control ticks.

For tests only: `auditArmedTier(island: Island, on: boolean): void` switches the ASSERTION MODE of the Armed
tier's schedule (0.6): every answer of the schedule is compared with the rule evaluated on every pair at every
test tick, and a difference throws `ArmedAuditError`. Not state; a host never sets it (it costs every pair at
every test tick).

### 1.2 `Island`

```ts
readonly id: string
readonly tick: number                       // every member's state is the state at this tick
readonly ut: number                         // tick / 120
readonly bodyId: string                     // SOI body of the island's frame
readonly reference: ReferenceOrbit | null   // { r0, v0, tick }: set = members' own r, v are OFFSETS from it
readonly mode: StepMode
readonly members: readonly IslandMember[]   // slot order = vessel id order; reading it brings every Armed member to the tick (O(Armed))
readonly anchorId: string | null            // lowest attended id, else lowest id
readonly rate: number
readonly mergeTick: number | null
readonly counters: Readonly<IslandCounters> // steps, railsAdvances, freeSteps, probeSubsteps, pairSubsteps, armedTests, armedSweeps
recordOps: boolean                          // journal split, destroy and outcome operations of the steps (not state); a predicting island journals its own splits whatever this says

member(vesselId: string): IslandMember | null               // an Armed member's vessel is brought to the tick first
add(vessel: Vessel, options?: AddOptions): IslandMember     // vessel given in BCI of bodyId at the tick
remove(vesselId: string, reason?: 'left' | 'removed'): Vessel | null   // returned in BCI
settle(vesselId: string): void
refreshMargins(): void

step(): AdvanceReport                       // one tick; throws at a pending merge tick
advanceTo(tick: number): AdvanceReport      // rails advance; lands on the earliest of: tick, an island event, a queued input, the merge
                                            // tick, and with Armed members: the first test tick a member is inside a margin, the island's hand-over
mustIntegrate(): boolean                    // also true while a queued input is due
integrationCause(vesselId: string): IntegrationCause | null // why that member must be integrated: 'staging' | 'engine' | 'thrusters' | 'contact' | 'chute' | 'atmosphere' | 'terrain' | 'margin' | 'entry'
nextEvent(): IslandEvent | null             // 'atmosphere' | 'impact' of a member on a conic, 'wake' (an Armed member at the terrain gate), 'input'

applyInput(input: IslandInput): InputReceipt
applyOp(op: IslandOp): IslandOpChecksum | null              // executes at the island's tick, the member by the body's slot; throws IslandOpError
applyReported(op: AppliedOp): IslandOpChecksum | null       // a REPLICA's way in (1.4): at the stamp's tick only, the member by op.vesselId, its own copy skipped
checksumOf(vesselId: string): IslandOpChecksum | null

encode(options?: { names?: boolean }): Uint8Array           // the island as it stands; a read (1.6)
hash(): string                                              // a read

tierOf(vesselId: string): MemberTier | null
stateOf(vesselId: string): { r: Vec3; v: Vec3 } | null      // VES origin in BCI, whatever the frame
seatOf(accountId: string): { vesselId; controls; sasHold: Vec3 | null; reference: 'surface' | 'orbit'; latchOpenTick: number | null } | null
environmentOf(vesselId: string): VesselEnvironment | null   // the environment of the member's READ-OUTS (1.5, invariant 12)
reach(point: { r: Vec3; v: Vec3; radius: number }, exceptId?: string): Reach
linkedTo(vesselId: string): ReadonlySet<string>
thresholdWatch(): boolean
terrainPending(): Promise<void> | null
terrainFinalUnder(vesselId: string): boolean
hintImpact(vesselId: string, point: { bodyId: string; latitude: number; longitude: number } | null): void

setPairHook(hook: PairHook): void
readonly nascentPairs: readonly PairRef[]; readonly clearingPairs: readonly ClearingPair[]; readonly captures: readonly CaptureConstraint[]
setNascent(pair: PairRef, on: boolean): void
setClearing(pair: ClearingPair | PairRef, on: boolean): void
setCapture(constraint: CaptureConstraint | PairRef, on: boolean): void
```

`IslandMember`: `vessel`, `slot`, `mode` ('landed' | 'rails' | 'armed' | 'integrated'), `tier`, `orbit`,
`railsEvent`, `pilot` (the HELM), `attended`, `bornTick`, `revision`, `controllable`, `thresholdWatch`,
`terrainRegime`, `previous`, `trackHold`, `admittedFromHead`, `reservation`. `Reach { distance,
closingSpeed, joinDistance, joins, parted, tau, vesselId }`. `AdvanceReport { events, ops: AppliedOp[],
commands, departures, arrivals, replan, incompleteTerrain, frameChange }`. `PairHook { regime; solve }`.
`AddOptions { bornTick?, pilot?, attended?, conic?, revision?, admittedFromHead?, entering? }`: `entering`
for a vessel put in at the point where its conic meets the air (a ship that waited there: `FarSet.runsInto`):
it is integrated from there, as a member that leaves its conic at that event is.

**An Armed member's vessel is read through the island.** Its own `r`, `v`, `age` and `sun` are evaluated
when asked for (`member`, `members`, `stateOf`, `reach`, `linkedTo`, `encode`, `hash`, an operation on
it); a `Vessel` reference kept from an earlier tick is stale. Reading changes nothing (tested).

### 1.3 Inputs (`IslandInput`, each stamped `{ tick, accountId, seq }`)

`controls`, `reference`, `command` (stage, abort, sas, sasMode, rcs, legs, lights, fineControl), `seat`,
`helm`, `add`, `remove`, `reservation`, `destruct`, `timer` (socketLost, socketBack, latchEnd,
deadManRotation, deadManThrottle, graceEnd), `rate`, `mergeAt`.

- **When.** An input stamped for a later tick is QUEUED and applied AT that tick (a rails advance lands
  there): the queued inputs of one tick in the canonical order (tick, account id, sequence), whichever
  arrived first. One stamped for the island's tick or earlier is applied in the call itself, and its receipt
  (a command's result, its events and operations) is the answer: together with whatever is still queued for
  that tick, all of them in the canonical order; and when nothing is queued for it, at once. TWO INPUTS THAT BOTH
  ARRIVE WHEN THE ISLAND ALREADY STANDS AT THEIR TICK ARE THEREFORE APPLIED IN THE ORDER OF THE TWO CALLS,
  whatever their accounts and sequence numbers are. That order is a sequence of calls, which a journal holds
  (1.6). A host that wants the canonical order for inputs of one tick gives them before the island reaches it.
- **Seats and the helm.** Several accounts may hold a seat in one vessel; only the helm's seat steers.
  `controls`, `reference` and `command` of any other account are refused ('Not at the helm'), and of
  anybody on a vessel without command authority ('No command authority'). A seat or a helm taken on an
  Armed member takes it out of the tier at once.

### 1.4 Operations (`IslandOp`, reported as `AppliedOp`; the wire carries them as they are since protocol 4: the vessel id on the message, the epoch in a rebase)

```ts
{ op: 'split';   slot: number; cutJoints: number[]; newVesselIds: string[] }
{ op: 'destroy'; slot: number; parts: number[]; cause: 'impact' | 'overheat' | 'overstress' | 'explosion' | 'collision' }
{ op: 'add';     vesselId: string; vessel: WireBlob }
{ op: 'remove';  slot: number; reason: 'left' | 'destroyed' | 'removed' }
{ op: 'rebase';  anchor: number; bodyId: string; r: Vec3; v: Vec3; tick: number }   // RebaseOp: the orbit through r, v AT `tick`
{ op: 'replace'; slot: number; vessel: WireBlob }
{ op: 'outcome'; slot: number; outcomes: ThresholdOutcome[]; member: Uint8Array }
{ op: 'pose';    slot: number; r: Vec3; v: Vec3; q: Quat; w: Vec3 }
type ThresholdOutcome = 'partDestroyed' | 'jointBroken' | 'crewLost' | 'chuteFailed' | 'touchdown' | 'splash' | 'splashed' | 'asleep' | 'awake'

interface AppliedOp { tick: number; vesselId: string; body: IslandOp; checksum: IslandOpChecksum | null }
```

**THE STAMP AND THE RULE (read this paragraph; everything else in 1.4 follows from it).** `AppliedOp.tick`
is the tick the server's island STOOD AT WHEN THE OPERATION WAS COMPLETE: the state the operation leaves is a
state of that tick. So the operations of `step()` from T to T + 1 (its splits and destroys, the rebase and the
floor of its upkeep, its outcomes) are stamped **T + 1**; the operations of a rails advance are stamped with
its landing tick; the operations of an input, or of an `applyOp`, executed while the island stood at T (before
the step from T: an input that arrived at T, or a queued one applied at the head of that step) are stamped
**T**. One report may therefore hold both stamps, the T ones first. **A replica applies the operations
stamped k, in the order they were reported, WHEN ITS OWN ISLAND STANDS AT k: after its own `step()` from
k - 1 has returned, and before it applies any input of tick k or steps from k.** It gives each to
`replica.applyReported(op)`, which (a) throws `IslandOpError` 'tick' with `info.tick = op.tick` and changes
nothing when the replica stands at any other tick, (b) finds the member by `op.vesselId` and NEVER by the
body's slot, (c) does not execute an operation the replica made itself (below), and otherwise does what
`applyOp(op.body)` does. A client that has predicted past k rolls back to its state at k (the bytes it kept:
`decodeIsland(encode())`), applies the operations stamped k, and replays. `tests/unit/sim-island/helpers.ts`
has the rule as code (`applyStamped`, `stepBoth`); every replica test goes through it.

- **By vessel, not by slot.** A body's `slot` (and a rebase's `anchor`) is the slot the vessel had on the
  SERVER at the moment the server executed the operation. Inside a step slots shift (a destroy removes a
  member, a split adds one) and the replica's own step has already made the separations that run on a timer,
  so the same operation has another slot on the two islands and a slot of the server's can name another
  vessel on the replica. `AppliedOp.vesselId` is the vessel by the id it had BEFORE the operation (the member
  at the slot; the anchor of a rebase; the vessel added). A slot is good for `applyOp` on the island that
  made it and for nothing else.
- **Its own copy.** A predicting island makes by itself what is no threshold outcome: the separations of a
  stage sequence that run on a timer, the rebases of its own rule, the hand-over. It journals them in its own
  reports WITHOUT `recordOps` being set, and `applyReported` knows the server's copy of one by the same stamp,
  the same vessel id and the same content (the joints cut and the ids made; the parts and the cause; the orbit
  and its epoch) and returns the replica's own checksum without executing it again. An island restored from
  its bytes does not remember its last step: there a `split` is known for made when every vessel it states it
  makes is a member already, and a `rebase` when the island holds that very orbit. A split that makes no
  vessel (a joint cut inside a ring of docked craft: contact-docking's) is known only by memory.
- **`rebase`** is the reference orbit through `r`, `v` (BCI of `bodyId`) AT THE TICK `tick`, which equals
  the stamp. An island that holds that very orbit (it rebased by the same rule: the normal case) has nothing
  to do, at whatever tick it stands. Any other island takes it at that tick and at no other ('tick'): every
  member's state moves by the anchor's own, as the sender's did, so equal states give equal states to the
  bit. THE FIRST FRAME of a member set about the star is NO operation: every holder of the island's bytes
  makes it at its first step or rails advance, from the same states (1.6). The rebases that are reported:
  the anchor's offset past `claim.referenceOffsetMax`, the end of its burn, a hand-over into the star's
  sphere, an anchor that left (inside a step: when the step is over).
- **`outcome`: at most ONE per member per control tick** (invariant 11). With `recordOps` the
  authoritative island journals `destroy` and `split` in the step they happen, and with the step that ENDS
  on a control tick (`tick % 4 = 0`) one `outcome` for every member that had a threshold outcome since the
  last control tick and still exists, and one (with `outcomes: []`) for every vessel such a step brought
  into being, in slot order. `outcomes` lists each kind once, in the order of `ThresholdOutcome`: the
  outcomes of up to four steps are folded into it. `member` is the member in the island codec's own form
  as it is AFTER that step: a state of the stamp's tick. None is written for a member that was destroyed or
  removed, nor for one a `replace` was applied to in that control tick.
- **A LATE `outcome` IS REFUSED.** The member blob holds the vessel's age and its tick of birth, so it says
  which tick it is a state of; `applyOp` and `applyReported` refuse it on an island that stands at any other
  tick (`IslandOpError`, `info.problem` 'tick', `info.tick` the blob's tick) and change nothing. Before, a
  late one was laid over the later state: parts that had left came back, the member jumped back kilometres,
  and the checksum agreed. A predicting client is ALWAYS ahead of the server, so every outcome reaches it
  late: it keeps the bytes of its island at the ticks the server has not confirmed (control ticks suffice
  for outcomes; every tick for splits and destroys), rolls back to the stamp, applies, replays.
- **Between control ticks the replica is NOT the server.** After a threshold split or destroy the pieces
  exist on the replica from the stamp's tick, but they were born a step later than the server's and are put
  right by their `outcome` at the next control tick: for at most three ticks hashes differ (the review counted
  411 of 26,325 in-between ticks) and a piece is up to 135 m off. Compare hashes at control ticks only.
- **What a server should send of a long break-up.** `split` and `destroy` are small and must all go, in
  order (they change the member set and the ids). An `outcome` is the whole member (2,233 B for a capsule,
  7,733 B for a 42-part stack on the wire) and replaces the state: only the LATEST of a member matters. A
  sender that is short of budget drops the older ones of that member (or all of them while the member keeps
  breaking, 30 a second at most) and sends one `replace`, or the last `outcome`, when it has come to rest; a
  replica that got the structural operations holds the pieces at their limits meanwhile. (An `outcome` that
  is sent goes at its stamp like every operation; a `replace` carries no tick of its own and is taken at the
  stamp of its message.)
- **`pose`**: position and velocity of the member's VES origin in the island's frame, attitude and body
  rates, float64; refused beyond 100 m, 10 m/s, 0.2 rad, 1 rad/s of the member's state (`IslandOpError`
  'bound': send the vessel). **The wire quantises attitude and rates on the delta's grids (position and
  velocity exact): the SENDER applies `canonicalPoseOp(op)` (the wire package's) to its own island, never
  the unquantised pose, so both sides match to the bit.** A pose on an Armed member takes it out of the tier.
- **The checksum** of an operation the island executes through `applyOp` is taken right after it. For the
  splits and destroys of a STEP it is taken when that vessel's step is over, after every operation of the
  step on it: compare it after the last operation of that stamp on that vessel.
- An operation applied on a control tick has the island derive its margins, pairs and watch flags again.

### 1.5 Invariants

1. **State at a tick is a function of the tick, the vessels and the island's own items** (what `encode`
   writes): no clock base, no phase of the control tick, of the sun sample or of the armed test. **AND SO IS
   EVERY ANSWER: an island decoded from its codec answers every call as the island that was never encoded**
   (where a rails advance lands, `nextEvent`, `mustIntegrate`, the report of a step, a receipt), and so stays
   in its state for as long as the two are given the same calls (0.6; `decoded.test.ts`). What `encode` does
   not write and a decoded island therefore does not have is listed in 1.6, with what each can change.
2. **Order**: members by vessel id; inputs by (tick, account id, sequence); operations in the order given;
   vessels a step brings into being are stepped once in that tick, after the members.
3. **One frame**: BCI of `bodyId`, or offsets from `reference`. The island changes frame as a unit. A member
   that is not the anchor never crosses a sphere of influence by itself (its conic is examined again 600 s later).
4. **An island of one with no reference orbit is v1's `stepVessel` on the tick grid, bit for bit.**
5. **A pair in the contact regime sub-steps together**, through an SOI hand-over too.
6. **`Vessel.age` = (tick - bornTick) / 120**; `controllable` is command authority: it changes only with
   the parts or the crew (never with a burn, a SAS mode, a seat or a tier).
7. **Never past a pending merge tick, never past a queued input.**
8. **The reference orbit** is made for the member set at the island's first step or rails advance about the
   star (no operation: 1.4, 1.6) and replaced as a `rebase` operation (anchor change, hand-over into the
   star's sphere, `claim.referenceOffsetMax`, the anchor's burn end). Its epoch is the tick the island stands
   at when it is made, every member's state being a state of that tick (an anchor that leaves inside a step
   moves it when the step is over); the operation carries that tick and is stamped with it.
9. **What depends on the SEQUENCE of `step` and `advanceTo` calls, and nothing else does** (so a journal
   records the landing tick of every rails advance; `sequence.test.ts`): the `railsWarp` flag (true from a
   rails advance until the next step); and of a member that is NOT Armed its sun sample (taken at a
   landing, else at `tick % 12 = 0`), `trackHold`, its step count, and what only the vessel's own step
   integrates or derives: attitude and rates (a rails advance freezes them, stops rates under 0.5 deg/s,
   or tracks the SAS hold), temperatures, the air sample, a canopy's envelope, the control authority. The
   centres of mass agree (1e-6 m). **An Armed member has none of it**: stepped or advanced to a tick, it is
   in the same state to the bit. Three more, as the review of solar-system-sim measured them (its finding
   12), none removed: (a) **`LocalSession.stateHash()` (the session's, `src/sim/world/stateHash.ts`, the
   golden's) hashes the COUNT of steps and of rails advances**: two sessions whose vessels are bit-equal but
   that got there by other calls have other session hashes. It is the fingerprint of one scripted flight and
   NO test of tick purity: compare `island.hash()` (or the vessels) for that. Taking the counts out would
   change the golden's value and nothing else, which is the lead's to decide. (b) **A sphere crossing reached
   by `step()` and by a rails advance may leave the attitude one ulp apart** (its probe B7: `q.y`
   0.4320086626418974 against ...973, position and velocity bit-equal): the attitude of a member that is not
   Armed is among the fields above. (c) **Whether a pass close to the ground is integrated depends on where
   the advances land.** A rails advance ends at the events of the conic (the air, the ground on the stable
   surface); the proximity rule of `needsIntegration` (within 2.5 km of the ground) is judged at the ticks
   the host stops at. A conic that grazes that band without meeting the ground is coasted through by one
   long advance and integrated over the ticks at which shorter advances land inside the band (its probe B5:
   3 km inside Phobos's sphere, zero physics steps in one advance, 81 in advances of half a second, the two
   states 1.6e-5 m apart). Both are the flight to the integration error; which one a session flew is in its
   journal (the landing tick of every advance).
10. **The Armed tier** (ARCHITECTURE 6.2; `src/sim/island/armed.ts`). A member on rails that nobody attends,
    outside every armed margin and above the terrain gate, is Armed at the next control tick. It is not in
    the step loop: position and velocity are those of its conic at the tick; attitude, rates, temperatures
    and resources stand; its sun sample is that of the last tick before this one that is a multiple of
    120. It leaves the tier (a) in the step in which its conic meets the air, the ground or the terrain
    gate (the highest ground + `terrain.requestRadarAltitude` + 100 m, and `terrain.requestAltitude` too
    unless the conic is faster than `terrain.requestSpeed` over the ground everywhere below it), or in
    which the island hands over and it is the anchor; (b) at the first TEST tick
    (`tick % (claim.armedTestInterval x 120) = 0`) at which the armed-margin condition holds between it
    and another free member on the states of that tick: the rule of 6.2 unchanged, with both members of
    the pair flagged; (c) when it is seated, given a helm, or an operation is applied to it. NO WAKE-UP IS
    MISSED: the schedule only decides which test ticks need the evaluation, by a bound that is proven in
    the header of `armed.ts`, and the tests compare with the rule evaluated on every pair at every test
    tick. A rails advance runs the schedule ahead on the conics and LANDS on the tick of (a) and (b); one
    that begins AT a test tick at which a pair with an Armed member is inside its margin (a vessel was put
    in there and nobody took the margins) does not move, and takes the margins. THE SCHEDULE DECIDES
    NOTHING: it is derived, made anew at a decode, and holds nothing from before the island's tick (the
    pair part is void whenever the tier is empty; several events of one tick are taken in slot order): two
    islands in one state with different schedules give one answer, the rule's (0.6).
11. **At most one `outcome` operation per member per control tick** (1.4).
12. **NO QUERY OF A STEP OR OF A READ-OUT DEPENDS ON WHAT THE TERRAIN CACHE HOLDS** (the lead's decisions on
    island-core-5; `IslandEnv.handOver` in `src/sim/island/environment.ts`, the one module of `src/sim` that
    asks the terrain authority for a height: a test greps for it). THE RULE, for a member of an island: with
    h its radar altitude above the STABLE surface (the authority's `stableHeightAt`: the body, the direction
    and the band alone) and H = `rules.terrain.requestRadarAltitude` (2 km), a band-limited query (the
    step's ground clearance in `contactBroadphase`, the terrain proximity of `needsIntegration`, a radar
    altitude, the land or water under a vessel) is answered from the stable surface at h >= 0.9 H, from the
    surface of the terrain regime at h <= 0.65 H (the band asked for, 0.3 m at the ground: every crater the
    lander is about to meet), and between linearly in h from the one to the other. The island puts a member
    in the terrain regime at h < H, decided on the same stable surface, and requests the disc under it
    there, for EVERY member, commanded or not: by 0.9 H the host has awaited it (a step without it has
    `incompleteTerrain` in its report), so what a query takes of the regime's surface is complete data, the
    same whatever else is resident. Full-detail queries (contact, within metres of the ground) are inside
    the regime. The events of a conic (the ground ahead, the impact marker) are found on the stable surface.
    Outside an island (the far set: the Reduced tier, a vessel on rails) nothing guarantees a finer surface:
    every query is answered from the stable one, normals are radial, the sea is where the stable surface is
    under sea level. `environmentOf(id)` is the environment of a member's read-outs, under the same rule.
    IT HOLDS FOR EVERY BODY (section 0.4): of an away body (one outside the launch sites' planet systems) a
    vessel has the ground only while its island, or the far set, holds the body for it; H there is the
    body's regime altitude `regimeAltitude` (the rules', or more where the proven bound of the real ground
    above the stable surface asks for it: since 2026-12-01 the bound AT THE MEMBER'S OWN SUB-POINT, on the
    home bodies too: 0.4, BY PLACE); every other vessel is answered from the top of the body's
    elevation range, loaded or not, and the island does not move while a body it needs is not in. Read-outs
    are defined once `terrainPending()` has been asked and awaited after an advance, an add or a restore
    (between the two a member that has just come within reach reads the top of the range, a bound).
    Tests: `lazyBody.test.ts` of sim-island and of sim-world (0.4), `residency.test.ts` (real lunar terrain: a descent from 3 km to the ground, 9,000 steps with
    touchdown, and a pass at orbital speed 2.3 km up: the same `hash()` at every control tick with every
    tile about the track resident and with the pinned pyramid alone), `readout.test.ts`. Section 4.2.

### 1.6 What is deterministic, and under which inputs

Given the same `IslandDeps` content (definitions by `defsHash`, the rules, the body library, the same
terrain data level under every contact step), the same starting bytes and THE SAME SEQUENCE OF CALLS
(`applyInput`, `applyOp`, `add`, `remove`, `settle`, each `step` and each `advanceTo` with the tick it
landed on: journal content, invariant 9), two islands have the same `hash()` at every tick. Within that:
the order in which inputs arrive that are QUEUED for a later tick does not matter (two that both arrive
when the island already stands at their tick are two calls, applied in the order given: 1.3), nor the order
of adds before the first advance, nor whether the island was restored from its codec at any tick, nor who
read what when. **A READ CHANGES NOTHING**: `encode`, `hash`, `member`, `members`, `stateOf`, `reach`,
`linkedTo`, `checksumOf`, `tierOf`, `nextEvent`, `mustIntegrate`, `integrationCause`, `environmentOf` may be
called any number of times between any two of the calls above without changing a later hash
(`reads.test.ts`). In particular a checkpoint is no input: about the star an island that has not advanced
yet is body-centred with NO reference orbit, `encode()` writes it so, and the island restored from those
bytes makes the same frame at its own first advance, from the same states, as the island it was taken of
(a checkpoint in the middle of a merge, with more adds after it, included).
NOT covered by the hash: names, `counters`, `recordOps`, `IslandMember.previous`, terrain requests and
hints, the Armed tier's schedule (derived), the island's memory of its own operations of its last step
(`applyReported` falls back on the state: 1.4), outcomes not yet written (a restored island's replicas are
sent the island). The same flight on other terrain data levels is another flight.

**WHAT A DECODED ISLAND DOES NOT HAVE, each with what it can change (the sixth builder's list, by reading
every field of the island and of a member that `encode` does not write; 0.6):**

| Not written | What a decoded island answers otherwise |
|---|---|
| The Armed tier's schedule; a member's gate crossing, ground need, model | NOTHING (0.6: the rule answers; held to it by the assertion mode and `decoded.test.ts`) |
| `counters`, names, `previous`, the environments' caches, `stateTick` / `sunTick` of an Armed member | nothing but themselves (`counters` begin again; an Armed member's sun sample is a function of the tick and its conic) |
| `recordOps`, the pair hook, the assertion mode | the host's settings: it sets them again on the island it decodes |
| Terrain requests, hints, the island's hold of an away body, `groundActive` | what the terrain authority is asked and `terrainPending` returns. On an away body nothing a member reads of its ground is defined before the first awaited `terrainPending()` after a decode (invariant 12 says so of every restore) |
| The operations the island made itself in its last step (`own`) | `applyReported` of its own copy (1.4: it falls back on the state; item 4 below) |
| Outcomes not yet written, and the receipts brought forward | TWO REPORTS, no state: the next paragraph says exactly which |

(Until the sixth builder's round the island also remembered, about an AWAY body, which members had come since it
last looked at the terrain regimes, and a decoded island left such a member out of the regime for up to three
ticks. That memory is gone: 0.4, ENTERING THE REGIME AT ONCE; 0.6.)

**WHAT A DECODED ISLAND DOES NOT REPORT AGAIN** (a restored island, and a replica made at an `islandEnter`):
whoever needs one of these after a kill has made it durable BEFORE the kill. The STATE that each of them
speaks of is in the bytes in every case.
1. **Whatever a call has returned.** The island keeps no report: every `AdvanceReport` of a `step` or an
   `advanceTo` (events, operations, command outcomes, departures, arrivals, re-plans, the frame change) and
   every `InputReceipt` is the caller's the moment it is returned.
2. **The receipts brought forward.** When an input stamped for the island's tick (or earlier) is given while
   inputs QUEUED for that tick are still due, the call applies all of them (1.3) and returns the receipt of
   the input that was given, alone. What the queued ones did, each one's command outcome (`commands`) and the
   events, operations, departures, arrivals, re-plans and frame change of applying it, is held for the report
   of the NEXT `step` or `advanceTo`, and is not written by `encode`: an island decoded between that call and
   that advance never reports it.
3. **The outcomes not yet written.** An authoritative island with `recordOps` writes, in the step that ENDS on
   a control tick, one `outcome` operation for every member that had a threshold outcome, or was born of one,
   in a step since the last control tick (1.4). Which members those are is not written by `encode`: an island
   decoded at a tick that is not a control tick does not write the `outcome` operations of the control tick
   that follows for the steps before the decode. (Their `split` and `destroy` operations and their events were
   returned by those steps: item 1.)
4. **A replica's own copies** (1.4): after a decode `applyReported` does not know which operations of its last
   step the island made itself, and tells them by the state instead; a split that makes no vessel it cannot tell.

### 1.7 `mode: 'predict'` may and may not

May: everything a command or a control input causes, the SOI hand-over, the rebase, rails and Armed
transitions, `applyOp` of the server's operations. May not, and does not: destroy a part, collapse a leg,
break a joint, lose the crew, fail a chute, emit `touchdown` or `splash`, confirm a splashdown, put a
vessel to sleep. It receives each as an operation. 1,000 seeded runs: no threshold event in predict.

### 1.8 What the wire layer carries of it (docs/handoff/wire-protocol.md)

| Wire | Island |
|---|---|
| `IslandEnterMessage.state`, `.members`, `.tick` | `island.encode()` (inflate before `decodeIsland`), member ids in slot order, `island.tick`. About the star, bytes taken before the island's first advance hold no reference orbit: the replica makes it at its own first advance (no operation follows) |
| `IslandOpMessage.tick`, `.vesselId`, `.body`, `.checksum` (protocol 4) | `AppliedOp.tick` (THE STAMP, 1.4), `op.vesselId`, `op.body` (the island's body IS the wire's: a `rebase` carries its epoch), `op.checksum`, of `AdvanceReport.ops` / `InputReceipt.report.ops` with `recordOps` set on the server; `outcome` at most once per member per control tick; `pose` in its canonical form. Back: `{ tick, vesselId, body: opOfWire(body, tick), checksum }` to `applyReported` |
| `IslandKeyMessage` / `IslandDeltaMessage` (pose by slot) | `stateOf(id)` and the member vessel's `q`, `w` (through `member(id)`: an Armed member is evaluated) |
| `InputSample` | `applyInput({ kind: 'controls', tick: applyTick, ... })`; `InputReceipt.appliedTick` is `InputAck` |
| `WireCommand` of the seat | `applyInput({ kind: 'command', ... })`; `CommandOutcome` |
| the SAS velocity reference | `applyInput({ kind: 'reference', ... })` |

**The one adapter** (`src/sim/island`): `opOfWire(body: IslandOpBody, stamp: number): IslandOp | null` gives the
island's operation of a wire body: the body itself, null for `merge`, `capture` and `release`
(contact-docking's), and it refuses a `rebase` whose epoch is not the message's stamp (`IslandOpError` 'tick',
as the wire's codec does). `wireBodyOf` is gone: since protocol 4 (request island-core-7, resolved) the
island's body is the wire's and the vessel id travels on the message; a sender hands `op.body`.

**Open for netcode-client, plainly.** (1) A replica's and the server's `hash()` agree at CONTROL ticks
(`tick % 4 = 0`), not at every tick: a member has one `outcome` per control tick and the replica holds at
its limits for up to three steps before it; after a threshold split the pieces differ for up to three ticks
(1.4). A predicting client compares at control ticks, and rolls back and replays. (2) EVERY operation
reaches a predicting client after its stamp: `applyReported` refuses it then ('tick', with the tick), and the
client's part is the rollback (the bytes of its island at the ticks not yet confirmed), not a way round the
refusal. (3) `canonicalPoseOp` is a STATED duty of the sender with no enforcement in code: it lives in
`src/net/codec/messages.ts`, which `src/sim` may not import, so the island applies the pose it is given; a
sender that hands its own island the unquantised pose is not caught here. Its test belongs with the sender.
(4) A stage command of a pilot makes its separations in the command itself, with no operation: a client
that does not apply that pilot's command (another pilot's island member) learns of them only through that
command being forwarded, or a `replace`; the timed separations that follow are operations.

Island codec: `FSPI`, u16 version (1, unchanged by this round), defsHash, island id, the body as one block
(tick, body, rate, merge tick, rails-warp flag, reference orbit, members with their mode, anchor, nascent
pairs, U5 pairs, capture slots, seats sorted by account, queued inputs in the canonical order), the names.

## 2. Decisions (each with its reason)

1-21 stand as in the history of this file. Since the fix round:

22. **The cycling keys reach a commanded vessel within `rules.claim.seatReach` (27 km) of the pilot's own**
    (the lead did not accept island members only), about the same body, in the island or outside it: the
    island forms about the one taken.
23. **Rails warp is not refused for debris in the air nearby**: shown by `far.test.ts` (a stage falling
    from 90 km: after a 60 s advance it is where 7,200 steps put it, to the bit, and has the same fate).
24. **The Reduced tier flies no ship.** `FarOptions.reduceUnhosted` is gone. A commandable vessel on rails
    is exact in vacuum; where its conic meets the air it WAITS at its entry state. WHAT THE CODE DOES WITH IT
    (corrected after the second review, N8; `World` has ONE island, and no mechanism is added to it):
    - **About the body of the pilot's island** it enters that island at its entry tick and flies on at full
      fidelity, unattended, however far from the pilot it is (the review's was 13,182 km away). It is
      integrated from its entry (`AddOptions.entering`; it could be put back on its conic by the next rails
      advance and ride it to the ground: found by the host-level test and fixed), and formation does not take
      it back while its centre of mass is in the air. While it must be integrated the pilot's rails warp is
      refused (about 16 minutes in the review's run), and the refusal NAMES it: `warp.limitedBy` reads
      `Cannot warp on rails: <its name> is in an atmosphere` (or what else holds it: a stage sequence, an
      engine, thrusters, contact, a parachute, the ground near, another vessel near), and
      `time.limitedBy.vesselIds` holds its id; when a rails advance cannot pass the tick of an entry, the
      reason of the step down is `<its name> is entering an atmosphere`. Nobody commands it: what the air does
      to it is its fate, and the loss of its crew fails the pilot's mission as any command part's does.
    - **About ANOTHER body** it is HELD: it stands at the top of the air (140 km: the body's `simTop`), at the
      state of its entry tick, and does not move about its body, burn or land. The snapshot says so with the
      contract's words for a vessel that is behind the viewer's clock: `presence: 'projectedEcho'` and
      `timeOffset` = the tick it was held at less the clock's (negative, growing); its `age` stands; its `v`
      is the velocity it will fly on with, not a motion. A TARGET on it carries the same `presence` and
      `timeOffset`, its range rate and relative velocity are those to a point that stands about that body
      (no part of the 7.8 km/s), and it has no closest approaches. (The contract has no state named "held":
      `timeOffset` is exact, and 'projectedEcho', a vessel that is behind, is the nearest of the three; a
      projected echo is otherwise drawn where it would be if it coasted, and this one is drawn where it
      stands.) THE CYCLING KEYS DO NOT REACH IT: they take a commanded vessel about the pilot's own body
      within the seat reach, so a ship held about another body cannot be taken with them. It flies on, from
      the state it was held at and at the time of that moment, when the pilot's island is about its body
      again (the pilot flies there, or the pilot's own ship is lost and this one takes over), entering the
      island as in the first case.
    **What a Practice player sees until session-switch**: a second ship left on a conic that enters an
    atmosphere about another body than the one they are flying about stops at the top of the air, is shown
    as behind their clock, and resumes its entry when they are about that body again; about their own body
    it flies its entry by itself and holds their rails warp while it does, by name. A ship on a surface
    rides its body; a ship in vacuum coasts exactly. session-switch's note must name the held ship.
25. A threshold outcome's operation carries the member, not a field per outcome (unchanged).
26, 27. The view's vessel state is the state about the body; a reference orbit is made lazily (unchanged).
28. **The armed margin is still judged at test ticks** (the swept test of 6.2), not at the instant of
    crossing: so the attended craft's flight is exactly the one it was. The schedule finds the ticks.
29. **A rails advance with Armed members ends at the tick of the island's hand-over** (their bounds are of
    one body) and the host asks again: `island.tick` says where it landed, as for every event.
30. **Inside the terrain gate a member is not Armed** (on rails, Full tier): the terrain work of the control
    tick is its, exactly as before; the gate is low (12.9 km on the Moon) for anything in orbit.
31. **A query goes over to the regime's surface linearly, not at an instant** (the pilot's descent sees no
    step), between 0.9 and 0.65 of the regime's altitude (`HAND_OVER_FROM`, `HAND_OVER_TO`: the two numbers
    of it that are not rules): the tenth above is the time the disc is requested and awaited in.
32. **Every member in the terrain regime has its disc**, debris too: its step meets the real ground beside
    a player's craft, on complete data. Outside an island debris meets the stable surface (the Reduced
    tier removes a piece at the ground whatever it does there).

## 3. How to run and verify

- `node tools/dev/heavy.mjs --class=cpu -- npm run test:mission`: 39 of 39 at `d534fd6218d2189d`, 596,915
  steps, 92 s.
- `node tools/dev/heavy.mjs --class=cpu -- npx vitest run src/sim src/pilot tests/unit/sim-island
  tests/unit/sim-world tests/unit/sim-vessel tools/dev/boundaries.test.ts`: 571 of 571 in 65 files
  (tests/unit/session is universe-directory's: 582 of 582 in 68 files with it at 7b55c78).
- The ground of an away body alone: `npx vitest run tests/unit/sim-island/lazyBody.test.ts
  tests/unit/sim-world/lazyBody.test.ts` (12 tests, about 60 s; the baked tiles of the staged bodies).
- A decoded island against the island that was never encoded, and the far set made again (0.6):
  `DECODED_REPORT=<file> node tools/dev/heavy.mjs --class=cpu -- npx vitest run
  tests/unit/sim-island/decoded.test.ts tests/unit/sim-island/far.test.ts` (14 tests, about 120 s; the file
  gets the counts; two of them need the baked tiles of Iapetus). As a consumer: `FUZZ_ISLAND_FROM=400 FUZZ_ISLAND_RESTORE_SEQUENCES=40 npx vitest run
  tests/universe/fuzz-islands.test.ts -t "killed and restored"` (universe-directory's lane, hosts that do not renew).
- The second review's tests alone: `npx vitest run tests/unit/sim-island/replica.test.ts
  tests/unit/sim-island/reads.test.ts tests/unit/sim-island/linked.test.ts tests/unit/sim-island/inputs.test.ts
  tests/unit/sim-world/starSession.test.ts tests/unit/sim-world/heldShip.test.ts` (N1 to N3; N5; N9; N4; N6
  and N7; N8), 20 s.
- The mission's record against the record before the second review's round, EXACT (N7: the map read-outs of
  the Earth-Moon flight did not change): `node tools/dev/heavy.mjs --class=cpu -- npx tsx
  tools/dev/record-mission-baseline.ts --out <file>`, then `npx tsx tools/dev/record-mission-baseline.ts
  --exact <file> --reference tests/mission/rebaseline/2026-11-30-stable-after.json`.
- The proofs of the golden: `npx tsx tools/sim/vesselRecord.ts --compare <before> <after>` (every vessel at
  the guard's 400 control ticks), `npx tsx tools/dev/record-mission-baseline.ts --exact
  tests/mission/rebaseline/2026-11-30-final.json --reference tests/mission/rebaseline/2026-11-25-reduced-after.json`,
  and `npx tsx tools/sim/hashParts.ts` (what the golden is made of, part by part).
- The Armed tier's cost: `node tools/dev/heavy.mjs --class=cpu -- npx tsx tools/sim/armedCost.ts 100 1000 10000`.
- The read-out at its hand-over: `node tools/dev/heavy.mjs --class=cpu -- npx tsx tools/sim/readoutHandOver.ts`;
  the envelope: `npx tsx tools/dev/record-mission-baseline.ts --envelope tests/mission/rebaseline/2026-11-30-stable-after.json
  --controls tests/mission/controls-v1.json [--reference tests/mission/rebaseline/2026-11-30-readout-after.json]`.
- `npx vitest run tools/dev/boundaries.test.ts`; `node tools/dev/check-stubs.mjs`.

## 4. The brief's acceptance lines

| Line | Result |
|---|---|
| An island of one equals `stepVessel` on the tick-grid World bit for bit; debris by fate | **Met for the six fixtures, and for the attended craft up to eed7f024d2b5831e** (400 of 400 guard samples); the read-out rule then moved the flight as decided: the whole guard is re-recorded (section 6) |
| A counter proves it never takes the sub-stepped path where v1 would not | **Met** on the mission (0) |
| Two craft 20 m apart, low orbit and 30 AU, across the pair-regime boundary: under 0.1 mm/s, same tick | **Met**: 3.5e-10 m/s, 4.3e-28 m/s |
| Island codec: checkpoint at a staging tick, a U5 pair, an occupied slot: 6,000 steps; replay of an input list | **Met**; restored at every tick with several seats; with Armed members (`armed.test.ts`) |
| SimSnapshot from the view equals the wave-3 World's on 200 recorded states | **Met** but for the `patches` block of 12 states of `qa-translunar` (the three-period encounter search, stated in the test) |
| `npm run test:mission` on the shrunk World under 5 minutes, zero incomplete terrain queries | **35 of 39**, 92 s, every gate of the flight met, 0 incomplete queries; red: the four comparisons with recordings of the flight before the read-out rule (request island-core-6) |
| World is under 500 lines and contains no physics | **Met**: 497 lines |
| An island crossing an SOI boundary keeps relative positions to 1 um, an Armed member included | **Met**: 1.5e-11 m; a pair in the contact regime 3e-12 m |
| Two vessels 100 m apart at 30 AU: under 1 mm/s over 10 minutes | **Met**: 8.8e-14 m/s |
| A two-island merge is independent of arrival order | **Met**, at 1 AU and 30 AU too |
| Predict mode: 1,000 seeded runs | **Met**; with the operations a replica is the server at every control tick |
| Measured: step cost per regime; armed-tier cost | 2.5-3.5 us per vessel step; **Armed: 4.1** |
| Measured: snapshot of 64 vessels, cut 10 (1.0 ms) | 0.45 ms (5-part vessels), 0.62 ms (42-part) |
| Measured: island codec | section 0.1, last row |

### 4.1 The Armed tier (ARCHITECTURE 6.2: under 0.1 us per second)

`tools/sim/armedCost.ts`: capsules on one 400 km orbit in a train 400 m apart, nobody aboard; 600 s of
island time; taken with other agents' jobs running (PACKAGE_RULES 16): provisional.

| Coasting members | One island, stepped every tick: us per STEP, in all | us per member-second | The same members as islands of 64 (the vessel budget), by rails advances: us per member-second | One member's conic change | A craft burning 20 s beside them |
|---|---|---|---|---|---|
| 100 | 0.23 | 0.278 (the island's own step: 28 us a second whatever it holds) | 0.015 | 0.19 ms | 0.09 ms per second |
| 1,000 | 0.25 | **0.030** | **0.009** | 1.1 ms | under 0.1 ms per second |
| 10,000 | 0.90 | **0.011** | **0.006** | 19.7 ms | 1.6 ms per second |

It was 0.19-0.20 us per member per TICK (24 us per member-second) with a quadratic pair test. A step of an
island of one attended craft on rails costs 3.6 us (430 us a second); an Armed member 0.03 us a second at
1,000. What is left per member is the sweep (2 in 600 s: every free member evaluated once and hashed into
a grid, about 3 us per member per sweep) and nothing per tick. One conic change is one screen against the
others (2 us per member: 20 ms at 10,000, the size ARCHITECTURE 6.3 gives conjunction screening). The
wake-ups (`armed.test.ts`, each against the rule evaluated on every pair at every test tick): a converging
cluster of sixteen over ten minutes (no miss, none without a reason, under 40,000 evaluations where every
pair at every test tick is 720,000); atmosphere entry at 140 km by steps and by a rails advance (the same
tick, the same state to 1e-6 m); a 300 m/s closer woken at the first test tick inside 800 m, 2.6 s before
the meeting, by steps and by an advance that was asked to pass it (it lands on that tick; before, a rails
advance carried Armed members through margins unseen); a neighbour that ignites and two that end their
burns in one tick; a periapsis under the Moon's ground (the advance lands at the gate, then at the ground);
reads change nothing; restore at a tick; 300 in a train: 1,200 steps, 2 sweeps, no member placed.
Limits: section 7.

### 4.2 The hand-over to the regime's surface (`tools/sim/readoutHandOver.ts`, the lunar descent of the mission)

The craft comes through 0.9 H = 1,800 m of radar altitude at -37.9 m/s. The read-out at the two pilot ticks
about it: 1,800.87 m then 1,799.55 m, 0.0333 s apart: 1.32 m, of which the craft's own descent is 1.26 m.
What the read-out changes by per pilot tick BEYOND the craft's vertical motion (the ground passing under it):

| Radar altitude | Pilot ticks | Largest, m per tick | Mean, m per tick |
|---|---|---|---|
| 1,800-7,200 m: the stable surface | 3,138 | 0.42 | 0.10 |
| **1,300-1,800 m: the hand-over** | 394 | **0.90** | 0.18 |
| 450-1,300 m: the regime's surface | 951 | 3.36 (crater rims) | 0.33 |

No step: the hand-over is quieter than the ground the pilot flies over below it.

## 5. What is left

1. **The recordings of the flight** are the lead's to make again (request island-core-6): the whole
   trajectory guard and the four QA scenarios after the lunar descent.
2. **The Albatross's departure**: solar-system-sim's pilot (request island-core-4). Under the manoeuvre hold
   a 35-minute burn centred on its node ignites 70 degrees of arc before it: the held direction points far
   below the horizon, the ship comes down from 200 km under the top of the air (140 km) and its quads and
   its habitat, the command part, burn off (`partDestroyed` overheat at T+348 s; then "Every command part
   was lost"). The helm's authority is not involved. `tests/unit/sim-world/longBurn.test.ts` has both
   flights: the same burn with the node at ignition is whole, commanded and at 750 kN after 35 minutes.
3. **The docking instrument, `Readouts.docking`**: with contact-docking (null for every target).
4. **Rule fields**: the pose bounds, `SOI_RECHECK_TIME`, the reference
   settle limits, the watch fractions and `REDUCED_DT` are still named constants (island-core-2 lists
   them; the test interval, the coast time, the reach acceleration and the reference offset are read from
   the rules now).
5. The held ship of decision 24 has its host-level tests now (`tests/unit/sim-world/heldShip.test.ts`).
   What is NOT changed, by the lead's decision (no new mechanism in `World`, which goes with session-switch):
   a ship held about another body stays held until the pilot's island is about that body or the pilot's
   ship is lost; once it flies, nobody commands it; and its crew loss fails the pilot's mission as any
   command part of the roster does. The shared universe gives every unattended commandable ship its own
   island (universe-directory).
6. **Left of the ground of an away body** (0.4), each stated, none hidden in the code:
   - THE TRIGGER IS BY PLACE since 2026-12-01 (0.4, BY PLACE; builder terrain-bounds): one closure in
     frames.ts, an optional argument of `GroundOptions.stableSurfaceBound`, comments. The Earth and the Moon
     are on it. What it leaves: over the launch site the trigger is 2.6 km, not the rules' 2 km (the proven
     bound there is 1,585 m, of which 796 m are the amplification's worst case of the whole Earth; a bound of
     the amplification by effective level would bring it under 1,200 m only away from the coast, where the
     manifest's source rectangles end). The golden does not move.
   - `TerrainProvider.ensureLoaded` is still in the contract: nothing of src/sim calls it, but the renderer,
     the app's test hooks, labs, tools and other packages' tests do (request island-core-8, item 2).
   - A fast low pass WITHIN REACH OF THE GROUND on a body with a large bound sweeps discs (Ganymede: four a
     second under 8.5 km of radar altitude). Correct, awaited by a headless host, and slow there; a tighter
     bound from the provider is the remedy, not a lower trigger.
   - About a HOME body nothing changed: a member restored inside the terrain regime about the Earth or the
     Moon has its disc asked for at the next control tick (up to three steps on resident data), where about
     an away body it is asked for at once. Making the home bodies the same changes when a start's first disc
     request is made (the snapshot's `terrain.pending` after `ready`, the recorded view states): the lead's.
   - A home body that a provider serves lazily all the same (a `preload` list that leaves it out) is asked
     for by the island that is about it, and held while it is; the far set has no such rule (it throws the
     provider's `TerrainNotLoadedError` there: the bug trap).
   - `debug.setVesselState` on a vessel of the far set that waits for its body answers "unknown vessel".
   - The single-clock host's refusal text is the provider's numbers in a sentence; the shell has no screen
     for it (it is `time.limitedBy`, kind 'held').

## 6. The trajectory guard: the FINAL table for the records agent

Re-record the WHOLE guard ONCE from this tree (`d534fd6218d2189d`; request island-core-6), and capture the
four QA scenarios after the lunar descent again (`tools/sim/captureScenarios.ts`: qa-lunar-surface,
qa-trans-earth, qa-entry, qa-drogues).

**The attended craft.** Equal to the pinned guard at every sample up to the lunar descent (control tick
108,856, where the read-out rule first shows); from there on it is another flight (section 9: the touchdown
0.04 m and 0.008 s from the pinned flight's, the splashdown 2.98 km and 0.000 s). The flight has 214,903
control ticks (the pinned one 214,908), so the guard's last sample tick is no longer reached: the sample
ticks are chosen again. Against the pinned guard (2 s, 500 m) the unattended entries:

| Entry | Pinned | This tree | Difference | |
|---|---|---|---|---|
| Launch clamps (`samples[].firstShed`) | samples 7 to 11 (control ticks 2806, 3367, 3928, 4183, 4489) | differ by up to 8 / 5 / 17 ulp in r / v / q; and, with the sample ticks of the moved flight, the samples after control tick 155,990 | | **re-record**: it leaves the island 33 s after lift-off and rides its body by the orientation at the tick from there |
| Meridian M-1 | impact 938241980.933 (18.0380, -150.3334) | impact 938241981.033 (18.0378, -150.3340) | +0.100 s, 62.0 m | inside |
| Launch escape system with boost cover | impact 938242084.492 (17.7583, -149.3979) | impact 938242084.483 (17.7584, -149.3981) | -0.008 s, 18.2 m | inside |
| Lander adapter fairing panel 1 | impact 938242345.600 (17.8842, -149.8879) | impact 938242345.725 (17.8859, -149.8866) | +0.125 s, 240.3 m | inside |
| Lander adapter fairing panel 2 | impact 938242344.400 (17.8900, -149.9103) | impact 938242344.500 (17.8886, -149.9059) | +0.100 s, 493.8 m | inside |
| Lander adapter fairing panel 3 | impact 938242344.400 (17.9073, -149.9025) | impact 938242344.500 (17.9059, -149.8979) | +0.100 s, **511.9 m** | **outside: re-record** |
| Lander adapter fairing panel 4 | impact 938242345.692 (17.9046, -149.8783) | impact 938242345.867 (17.9025, -149.8785) | +0.175 s, 242.7 m | inside |
| Meridian M-3 | impact 938524721.107 (1.9787, -162.8733) on the Moon | impact 938524721.174 (1.9791, -162.8788) | +0.067 s, 167.5 m | inside (the ground ahead of its conic is found on the stable surface) |
| Heron ascent stage | burnedUp 938920328.533 (32.8545, -149.4602) | burnedUp 938920300.042 (34.9509, -150.7746) | **-28.492 s, 262,756 m** | **outside: re-record**. It stays in the Reduced tier from the top of the air on (b9f1e8d: it re-joined the island 20 ticks old before, and broke up there) |
| Lyra-A methalox ascent engine | burnedUp 938920333.183 (32.0770, -149.0889) | **no such fate** | | **remove the row**: it came into being only because the ascent stage broke up in the Full tier. 9 fates now, the guard has 10 |
| Kestrel apex cover | impact 938921043.833 (15.0383, -140.7675) | impact 938921042.067 (15.0554, -140.7959) | -1.767 s, **3,597.9 m** | **outside: re-record** (it comes off the capsule 3.5 km from where it did: the entry moved with the flight) |
| Survivors | Launch clamps (landed, Earth), Meridian M-2 (orbiting, Earth), Heron descent stage (landed, Moon) | the same three | | the test of the survivors is green |

(Times are universe seconds; latitude and longitude in degrees. The pieces shed before the lunar descent
are exactly where the flight before had them. `out/island-core/stable-vessels.json` holds every vessel at
the sample ticks; `tests/mission/rebaseline/2026-11-30-stable-after.json` the mission record.)

## 7. Known limits and notes

- An island has ONE body. `World` has ONE island (decision 24: the held ship).
- **A body without a surface (`surface: 'none'`) has no ground**: `VesselEnvironment.terrainHeight` is
  `-Infinity` there (whoever adds a consumer of it must take that), `Vessel.groundClearance` stays infinite,
  the radar read-out is the height above the reference radius, and what ends a vessel is the floor
  (`belowFloor`, from the spheroid): an island's member at the control tick after it is below it (destroyed,
  'overstress'), a piece of the Reduced tier at the half-second step after it (fate 'burnedUp').
- **The Armed tier's cost is per sweep, not nil**: every free member is evaluated once per sweep (half a
  radian of the tidal frequency at the lowest member: 280 s in low Earth orbit, hours on a translunar
  coast). A dense cluster in which every pair is near its margin examines its pairs between sweeps (a pair
  at rest just outside its margin: every few minutes); a member that crosses the population at kilometres a
  second is paired with everybody at each sweep. One conic change is O(members).
- **`World`'s own formation still reads every member at every control tick** (`linkedTo`, `reach`: one
  Kepler evaluation per Armed member, 0.25 us): the host's rule about its one pilot, which the directory's
  neighbour lists replace (7.3). A host that does not enumerate pays nothing.
- **`linkedTo` is linear in members that move together, not in all cases.** Up to 48 members every pair is
  tried. Above, each member has a REACH (its radius + part factor x (join base / 2 + closing time x its speed
  relative to the member asked about)); a linked pair is no farther apart than its two reaches, so members
  are put in a grid of cells twice the reach wide and only neighbours are tried: 1,000 members in a train
  400 m apart (455 m/s between its ends) in 1.9 ms where every pair took 17.5 ms. A member whose reach is
  more than 8 times the smallest (it moves at more than about 1.7 km/s relative to the member asked about)
  is tried against EVERY member: an island with many such crossers is quadratic in them. The answer is the
  rule's in every case (`linked.test.ts` against the closure over every pair).
- A rails advance looks ahead with the attitudes of its start: where an attended member turns or tracks
  during the advance, the tick of a wake-up may differ from stepping by the origin's offset from the centre
  of mass (metres on a margin of 200 m), never by a pass through a margin.
- The rule of invariant 12 holds where the regime's surface is within the hand-over of the stable one. That is
  PROVEN on every body, the Earth and the Moon included since 2026-12-01: the regime's altitude under a member
  is made of the provider's bound at its own sub-point (0.4, BY PLACE). (Before, the two home bodies were on
  the rules' 2 km with nothing proven, and such ground WAS there: on K2 the ground stands 2,266 m above the
  stable surface, and a descent onto it was 756 m inside the mountain before anything was met.) NOT in the
  provider's proof: the blend rings of the pads' flatten discs, where the collision surface interpolates across
  a quad in which the pad's weight changes (metres; docs/handoff/solar-system-sim.md R2.10).
- **Between an advance and the next awaited `terrainPending()`** a member that has just come within reach of
  the ground of an away body reads the top of the range (a bound), not the surface; the step is not affected
  (it is not made before the body is in).
- **Outside an island an object that waits for its body is where its conic puts it at the clock's tick**, past
  an event that is still to be made, until the body is in (the host holds the clock meanwhile); its event is
  then made at its own instant.
- **A held advance is not an advance**: `step()` / `advanceTo()` that report `held` changed nothing and are
  not journal content; the inputs that were due were applied and are in the report.
- A host that steps a member through the hand-over without awaiting `terrainPending` takes whatever is
  resident: its report says `incompleteTerrain` (the mission: 0).
- Outside an island debris meets the stable surface, not the real ground: the Reduced tier and the ground
  ahead of a conic (the M-3 hits the Moon 167 m and 0.07 s from where the fine surface put it).
- An explosion in the tick of a hand-over OUT of the star's sphere is tagged with the star but its position
  was an offset from a reference orbit that is gone: it is shown about the star's centre.
- A waiting vessel stands at its entry state until its host takes it; `FarSet.nextRunTick` lets a rails
  advance land there. The floor of a body without a surface, the rebase triggers and formation are looked
  at every 4 ticks. `hash()` is not for the step path.

## 8. Requests

- `island-core-1`, `lead-12`, `solar-system-sim-1`, `solar-system-sim-4`, `fleet-data-5`, `fleet-data-7`: resolved.
- `island-core-2`: the lead's files resolved; the wire carries `outcome`, `pose` and the velocity reference (protocol 3).
- `island-core-3` (terrain): resolved by solar-system-sim (`stableHeightAt`); taken for recorded read-outs.
- **`island-core-4`** (open, solar-system-sim's transfer pilot): the Albatross's departure burn (5.2).
- `island-core-5`: decided by the lead and built (invariant 12; `rules.claim.seatReach`).
- `island-core-6`: resolved by the lead's records agent (the whole guard and four QA scenarios re-recorded; the mission 39 of 39).
- `island-core-7`: resolved (protocol 4, 2ddec8d; the island's side efd300b): the wire's `islandOp` carries the
  vessel id of every operation and the epoch tick of a `rebase` (1.8).
- **`island-core-8`**: item 1 (`VesselEnvironment.groundCeiling`) made on the lead's word, a record; item 2 OPEN (the
  lead): `TerrainProvider.ensureLoaded` has callers outside src/sim and cannot be deleted by this package.
- `island-core-10` (universe-directory: a far member taken as it was) and `island-core-11` (universe-directory: a
  decoded island lands a rails advance elsewhere): resolved by the sixth builder (0.6).

## 9. The golden's history through this package

| Golden | Since | Why | Proof |
|---|---|---|---|
| `72c0893583aa427d` | the tighten step | | |
| `f6efbe54f52a40de` | 91119ab | the Armed tier: coasting debris is not stepped | 400 of 400 attended samples; 17 of 17 milestones EXACT |
| `f0c0855ea40d8c59` | 2e23f69 | formation by the join distance | 400 of 400; 17 of 17 EXACT; the table of every unattended piece |
| `27dd19a26303c181` | b9f1e8d | a Reduced piece at the tick; debris only | 400 of 400; 17 of 17 but `LUNAR_ORBIT.data.radarAltitude` (finding 16) |
| `eed7f024d2b5831e` | 5c9b853 | the Armed tier as events | below |
| `dc750893aa3070a2` | 96f5a9d | the altitude read-out is a function of state (the lead's decision) | the ENVELOPE, below |
| **`d534fd6218d2189d`** | the commit of this file | no query of a step depends on the terrain cache (the lead's second decision) | the ENVELOPE, below |

**`eed7f024d2b5831e`**, the fourth re-baseline of this package (MIGRATION_V2 principle 5). Proof, flight against flight
(`out/island-core/reduced-vessels-after.json` against `events-vessels-after.json` and `final-vessels.json`):
**EVERY vessel, attended and unattended, is exactly equal at all 400 guard samples** (body, r, v, q, mass:
0 samples differ for each of the 13 vessels), **all 9 fates are equal to 0.000 s and 0.000 m**, the
mission record is EXACT in 17 of 17 milestones, steps (596,933), rails advances (65,670) and the end tick
are equal. Of the parts the hash is made of (`tools/sim/hashParts.ts`, run on 306d32f and on this tree:
the clock, every vessel's whole state, the plan, the milestones, the fates) ONE differs: the sun sample of
the Meridian M-2, the stage that reaches the parking orbit with the craft and is an Armed member of the
island through the rails warp there. A rails advance no longer samples an Armed member at its landing
tick: its sample is that of the last whole second, a function of the tick (invariant 9). The M-2 leaves
the island with it and keeps it for the rest of the flight. Unchanged through 770a9cb and ecfff72 (400 of
400 for the attended craft, hash and steps equal).

## 10. For the next packages

- **universe-directory**. An Armed member costs nothing per tick but is read through the island (1.2). A
  rails advance may land before the tick asked for (a wake-up, the hand-over): ask again. `nextEvent` has
  the kind 'wake'. Formation is yours: do not call `linkedTo` / `members` at every control tick on a large
  island (7). `FarSet.receive` takes a member held on its body, any member in vacuum, and DEBRIS in the
  air; it refuses a free ship in the air. A ship whose conic meets the air waits (`FarSink.needsRun`,
  `nextRunTick`): give it an island about its body at that tick; set `protect` for every vessel a session
  targets, has selected, is docked to or owns a seat or session on. Above `rules.docking.islandVesselBudget`
  an island dilates; the Armed tier is measured to 10,000 in one. A RESTORE: an island decoded from its
  checkpoint answers every call as the island that was never encoded (0.6), so a journal replayed on it lands
  every advance where its row says and no island needs to be replaced by its checkpoint; a far set is made
  again member by member through `FarSet.adopt` (0.6), which decides nothing.
- **netcode-client**. 1.4 (its first paragraph is the rule), 1.7, 1.8. An operation is stamped with the
  tick the server stood at when it was complete; apply the operations stamped k through `applyReported` when
  the replica stands at k (after its own step from k - 1, before the inputs and the step of k): it refuses
  any other tick with the tick to roll back to, finds the member by vessel id, and skips the replica's own
  copy. Keep the island's bytes at unconfirmed ticks to roll back to; the hashes agree at CONTROL ticks;
  `outcome` at most once per member per control tick, the latest replaces the earlier; `pose` in its
  canonical form on both sides. The wire carries the vessel id and the epoch of a rebase since protocol 4. An Armed
  member needs no pose stream: its conic is its state.
- **server-persistence**. `island.encode()` is `island_ckpt.state` (version 1, unchanged; it brings the
  Armed members to the tick). The journal is the sequence of calls of 1.6 with the LANDING tick of every
  rails advance (invariant 9). Outcomes not yet written at a checkpoint between two control ticks are not
  state: after a recovery the replicas are sent the island. `hash()` off the step path.
- **contact-docking**. `PairHook` and `SubstepRun` see only members that are not Armed (a pair inside a
  margin is in the Full tier by then); `IslandOp` gains `merge`, `capture`, `release`; a collision's
  outcomes are `outcome` operations under the same bound; the docking instrument (5.3) shares one envelope
  measurement with the capture test (`targetGeometry` of `src/sim/view/target.ts`, `linkRoll`).
- **session-switch**. `World` is the model of a host; `Presenter` takes a `PresentedHost`, `PilotSeat` a
  `SeatHost`, `FramePacer` a `PacedClock`. Name the held ship of decision 24 in the note; the seat reach
  (decision 22) becomes the universe's rule.

**`dc750893aa3070a2`**, the fifth: a change of the FLIGHT, decided by the lead (island-core-5). The scripted
pilot flies its lunar descent on the radar altitude, and above 2 km that is now measured to the stable
surface. Everything up to and including `LUNAR_ORBIT` is exactly the flight before (9 of 17 milestones equal
in every field; every vessel equal at every sample before control tick 108,856). What moved, against the
flight before:

| Milestone | Time | Place | |
|---|---|---|---|
| LUNAR_TOUCHDOWN | +0.008 s | 0.05 m | 0.023 kg less on board |
| LUNAR_LIFTOFF | 0.000 s | 0.07 m | |
| MOON_SOI_EXIT | +0.24 s | 22 m | |
| EARTH_PERIGEE_TARGETED | +0.23 s | 77 m | |
| ENTRY_INTERFACE | +0.20 s | 450 m | |
| DROGUE_DEPLOY, MAIN_DEPLOY | -0.03 s, -0.07 s | 1,407 m | |
| SPLASHDOWN | +0.21 s | 1,407 m | |

The ENVELOPE comparison of `tools/dev/mission-baseline.ts` (same body and situation; event time, da/a, e
and i inside twice the spread of the four control flights of `tests/mission/controls-v1.json`): against
the flight before as the reference, **17 of 17 inside** (the largest: 0.24 s where 343 s are allowed). Against
the v1 baseline, **16 of 17 inside; STAGE_SEP_1 is outside by 0.042 s where 0.033 s is allowed**: that is
not of this change (nothing before the lunar orbit moved) and is in every record of this package since
before its first re-baseline (`tests/mission/rebaseline/2026-11-24-armed-before.json`, golden
72c0893583aa427d: the same 0.042 s): a finding for the lead about the baseline, not about this flight.
Every gate of `npm run test:mission` passes (the touchdown and the splashdown within theirs, 0 incomplete
terrain queries). The read-outs reproduce: three flights instrumented differently (`readoutHandOver.ts`,
`vesselRecord.ts`, `record-mission-baseline.ts`) have this hash, and two records of them are bit-equal in
all 574 data fields of the 17 milestones (`LUNAR_ORBIT.data.radarAltitude` 104688.15925073893 m; the
touchdown at 938534854.625, altitude -1902.3888862414751 m, latitude 0.6614882018027463).

**`d534fd6218d2189d`**, the sixth: the STEP's own queries follow the rule too (`contactBroadphase`,
`needsIntegration`), the hand-over is at 0.9 to 0.65 of the regime's altitude, every member in the regime
has its disc, the events of a conic and the far set take the stable surface. A change of the flight, decided
by the lead. Everything up to and including `LUNAR_ORBIT` is again exactly the flight before (9 of 17
milestones equal in every field); the attended craft differs from control tick 123,445 on (170 of 399
samples). What moved, against `dc750893aa3070a2`:

| Milestone | Time | Place | |
|---|---|---|---|
| LUNAR_TOUCHDOWN | 0.000 s | 0.02 m | 0.026 kg less on board |
| LUNAR_LIFTOFF | 0.000 s | 0.02 m | |
| MOON_SOI_EXIT | -0.025 s | 0.95 m | |
| EARTH_PERIGEE_TARGETED | -0.033 s | 3.7 m | |
| ENTRY_INTERFACE | -0.058 s | 193 m | |
| DROGUE_DEPLOY, MAIN_DEPLOY | -0.20 s, -0.17 s | 2,087 m, 2,091 m | |
| SPLASHDOWN | -0.21 s | 2,091 m | |

ENVELOPE against the flight before as the reference: **17 of 17 inside**. Against the v1 baseline: 16 of 17,
STAGE_SEP_1 as before (0.042 s where 0.033 s is allowed, in every record since before this package: the
lead's records agent audits it). Every gate of `npm run test:mission` passes, 0 incomplete terrain
queries. Three differently instrumented flights (`readoutHandOver.ts`, `vesselRecord.ts`,
`record-mission-baseline.ts`) have this hash; two records of them are bit-equal in all 574 data fields of
the 17 milestones (`LUNAR_ORBIT.data.radarAltitude` 104688.15925073893 m; the touchdown at 938534854.625,
altitude -1902.3891967297532 m). And the hash does not depend on the cache: `residency.test.ts`.
