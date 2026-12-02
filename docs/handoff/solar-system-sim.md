# solar-system-sim: hand-off

Wave 4.1, MIGRATION_V2 step 4.1c. The Sun-rooted body system, prediction and navigation at solar-system scale,
lazy terrain residency, reach, the transfer pilot and the activation tool. Built 2026-11-24 by one agent in one
context; this file is the running state and the hand-off (PACKAGE_RULES 17). A successor continues from section 0
and `git log -- <owned paths>`. THE FOUNDATIONS AFTER REVIEW 1 ARE R2 (the second builder: final) AND R1 (the
first builder: as written, its superseded statements marked).

## R2. The fix round, second builder: the bounds proven, the shown altitudes, findings 7, 8, 9, 15 (13 held)

Built 2026-12-01 by the second builder of the fix round, after R1 (which stays below as written, with its
superseded statements marked). Commits: 32a0137 (the stable surface's bound), ce99092 (the proven elevation
ranges), then finding 15, finding 9, finding 7, finding 8, the shown altitudes of request solar-system-sim-6, and
this section. The mission was flown after each group on the mission's path, each time 39 of 39 at the golden
d534fd6218d2189d (R2.6).

### R2.1 FOR ISLAND-CORE'S BUILDER: the bound of the stable surface

```ts
interface TerrainProvider {
  // ... every member of R1.1, and:
  stableSurfaceBound(bodyId: string, lambdaMin: number): number | null;   // NEW; throws TerrainNotLoadedError on a body that is not loaded
}
```

`stableSurfaceBound(bodyId, lambdaMin)` is a PROVEN upper bound, over every direction of the body, of
(ground - `stableHeightAt(bodyId, dir, lambdaMin)`) for the resident pyramid the provider holds; the ground is the
collision surface and `heightAt` at any band no coarser than the stable one. `lambdaMin` at or below the pinned
band (pass 0) gives the bound of the stable surface the island uses. `null` means NOTHING IS PROVEN for the body's
data: a tile set with sparse levels or a body with flatten discs (THE EARTH AND THE MOON), or a tile set baked
again since its proof (the proofs are keyed by `TileManifest.contentHash`).

**What the island must do with it.** The terrain regime begins at a radar altitude H above the stable surface
(invariant 12; `rules.terrain.requestRadarAltitude`, 2 km) and is safe only if real ground never stands higher
above the stable surface than the altitude down to which the stable surface is still what a query answers. With
B = `stableSurfaceBound(body, 0)`: real ground may stand B above the surface the island measures from, so a
vessel at a radar altitude h above the stable surface may be only h - B above the ground. By the island's own
statement of its limit (its hand-off, section 7) the stable surface answers down to 0.9 H: H must exceed B / 0.9.
The stricter reading, that a touch of real ground is judged on the regime's surface ALONE (the hand-over is
complete at 0.65 H), needs H above B / 0.65. Which of the two, and the margin, is the island's builder's to
decide; either way H is per body, `max(rules.terrain.requestRadarAltitude, that)`, in every place the 2 km stands
today (the trigger in `island.ts`, the hand-over in `environment.ts`, the Armed tier's terrain proximity). Where
the bound is `null` (the Earth, the Moon) nothing changes: the rules' value stands, as flown. TWELVE of the 25
away bodies have B above 2 km (R2.2); three of them by
their data alone, attained: on Venus the real ground stands 4,404 m above the stable surface, on Mars 3,500 m, on
Pluto 2,399 m. R1.2's "inside the 1,800 m except Venus" was a lattice miss of the sampling tool (its 400,000
directions stand 19 km apart on Mars): Mars and Pluto are outside it too, at level 3 as well (2,914 m and 2,640 m
found).

**The top.** `elevationRange(id).max` of every away body is now a proven top (R2.2): above `radius + max` there is
no ground. It rose on every body (Callisto 296 -> 5,004 m, Ganymede 323 -> 5,451 m, Venus 11,231 -> 16,969 m,
Mars 26,205 -> 27,801 m): everything the island derives from `def.terrain.maxElevation` moves with it, with no
change of code.

### R2.2 The two bounds: how they are proven, and the table

**The proof** (src/terrain/surfaceBounds.ts; tools/bodies/terrain-bounds.ts; no sampling anywhere in it):
1. The surface of a data level is the Catmull-Rom bicubic of its tiles: on every cell a bicubic polynomial, which
   lies inside its 16 Bezier control values. The largest and smallest control value of a tile's net (769 x 769
   values) bound the surface over the whole tile.
2. A cell of a finer level lies in one cell of a coarser level of the same face, so over it the coarser surface is
   a polynomial too; its control values on the fine cell are the polynomial's blossom at the sub-interval's ends.
   The difference of the two nets is the net of the difference: its extremes bound (fine level - coarse level).
3. Every height the provider answers is a convex combination of level surfaces (the data chain of
   src/terrain/evaluator.ts is D += c (bicubic_L - D), 0 <= c <= 1) plus the amplification. The stable surface at
   its pinned band is the surface of the resident level alone.
4. The amplification is bounded by construction: a point reads the 2 x 2 x 2 block of hash cells of each crater
   class, `slots` candidates a cell, so at most 8 x slots craters of a class reach it; one raises the ground by at
   most a fresh rim of the class's largest diameter and lowers it by at most its depth and a quarter of its
   rounding; the noise octaves and the rocks by the model's own analytic bound. A worst case no body comes near
   (eight fresh craters of the largest diameter of every class with their rims through one point), which is why
   the bottom is so far down and why the bodies of bare reference surface (Ganymede, Callisto, Triton) carry bounds
   of kilometres: proven, and far from tight. Tightening it means enumerating the crater field per body; it was not
   done.
5. The collision surface is the bilinear of the ground at the vertices of a quad: the bound adds the slope of the
   stable data across one quad (centimetres to a metre) and, where the resident level is the tile set's deepest
   (Deimos; any body held at its deepest level), what the amplification can lower the stable surface itself by.

`node tools/dev/heavy.mjs --class=bake -- npx tsx tools/bodies/terrain-bounds.ts [--bodies a,b]` makes ONE
EXHAUSTIVE PASS over every height tile of every level of a body (seams reconciled as at run time): 41,550 tiles on
the 25 away bodies, 12 minutes on a loaded machine (Mars, Mercury and Pluto 8,190 tiles and 100 to 200 s each).
(The commit message of 32a0137 says 43,494 tiles: wrong, it is 41,550.) It writes
tools/bodies/sources/terrain-bounds.json (per body: content hash, tile count, the extremes of every level, of every
(level - stable level) pair for stable levels 0 to 3, the slope, the parts of every bound, and a WITNESS: the
difference the two surfaces really have in the cell where the nets differ most) and src/terrain/provenSurfaces.ts
(the proofs by content hash, which the provider reads). tools/bodies/lib/build.mjs takes `maxElevation` and
`minElevation` from that record and refuses a body whose baked manifest states another content hash. A body baked
again has no bound and no generated terrain section until the tool is run on it.

**The table** (m; resident level 2 is what every away body is held at; "found" is the witness: how much of the
proven data bound is attained; sorted by the bound):

| Body | Tiles | Top: data + rise = declared | Bottom: data - drop = declared | Band L2 | **L2: data (found) + rise = bound** | L3: data (found), bound | Over 2 km |
|---|---|---|---|---|---|---|---|
| venus | 2,046 | 10,979 + 5,990 = 16,969 | -4,522 - 38,538 = -43,061 | 18,567 | **4,956 (4,404) + 5,990 = 10,947** | 3,640 (3,336), 9,632 | **yes, by its data** |
| ganymede | 510 | 0 + 5,451 = 5,451 | -0 - 33,817 = -33,817 | 8,072 | **0 (0) + 5,451 = 5,451** | 0, 5,595 | yes (the amplification's worst case) |
| mars | 8,190 | 26,138 + 1,663 = 27,801 | -18,374 - 10,717 = -29,091 | 10,399 | **3,661 (3,500) + 1,663 = 5,325** | 3,101 (2,914), 4,766 | **yes, by its data** |
| callisto | 510 | 0 + 5,003 = 5,004 | -0 - 30,975 = -30,975 | 7,395 | **0 (0) + 5,003 = 5,003** | 0, 5,034 | yes (the amplification's worst case) |
| io | 510 | 7,910 + 3,543 = 11,454 | -5,790 - 22,996 = -28,787 | 5,588 | **1 (1) + 3,543 = 3,544** | 0, 3,629 | yes (the amplification's worst case) |
| pluto | 8,190 | 6,509 + 623 = 7,132 | -4,102 - 3,823 = -7,926 | 3,646 | **2,730 (2,399) + 623 = 3,355** | 3,003 (2,640), 3,629 | **yes, by its data** |
| europa | 510 | 1,800 + 3,311 = 5,111 | -1,300 - 20,226 = -21,527 | 4,788 | **1 (1) + 3,311 = 3,311** | 0, 3,314 | yes (the amplification's worst case) |
| triton | 510 | 0 + 2,879 = 2,879 | -0 - 17,482 = -17,483 | 4,150 | **0 (0) + 2,879 = 2,879** | 0, 2,956 | yes (the amplification's worst case) |
| titan | 2,046 | 390 + 2,672 = 3,063 | -290 - 16,536 = -16,827 | 7,899 | **1 (1) + 2,672 = 2,673** | 0 (0), 2,672 | yes (the amplification's worst case) |
| mercury | 8,190 | 4,553 + 1,171 = 5,724 | -5,383 - 7,681 = -13,064 | 7,484 | **1,132 (1,039) + 1,171 = 2,304** | 923 (859), 2,095 | yes (data and worst case) |
| oberon | 510 | 1,071 + 1,624 = 2,696 | -6,072 - 9,880 = -15,952 | 2,336 | **416 (388) + 1,624 = 2,042** | 0, 1,632 | yes (the amplification's worst case) |
| titania | 510 | 1,220 + 1,677 = 2,898 | -7,329 - 10,221 = -17,550 | 2,420 | **355 (291) + 1,677 = 2,034** | 0, 1,682 | yes (the amplification's worst case) |
| enceladus | 510 | 4,727 + 534 = 5,262 | -4,571 - 3,262 = -7,833 | 773 | **1,117 (1,067) + 534 = 1,661** | 0, 577 | no |
| rhea | 510 | 1,500 + 1,628 = 3,129 | -1,100 - 9,907 = -11,007 | 2,342 | **1 (1) + 1,628 = 1,629** | 0, 1,634 | no |
| iapetus | 510 | 11,400 + 1,569 = 12,969 | -22,200 - 9,530 = -31,730 | 2,253 | **1 (1) + 1,569 = 1,569** | 0, 1,586 | no |
| umbriel | 510 | 1,144 + 1,223 = 2,367 | -5,723 - 7,533 = -13,256 | 1,794 | **312 (297) + 1,223 = 1,537** | 0, 1,230 | no |
| ariel | 510 | 2,798 + 1,212 = 4,010 | -5,822 - 7,464 = -13,287 | 1,776 | **314 (308) + 1,212 = 1,530** | 0, 1,219 | no |
| charon | 2,046 | 6,910 + 634 = 7,544 | -14,133 - 3,895 = -18,029 | 1,859 | **729 (609) + 634 = 1,364** | 525 (455), 1,162 | no |
| dione | 510 | 2,000 + 1,180 = 3,180 | -1,800 - 7,256 = -9,057 | 1,722 | **1 (1) + 1,180 = 1,180** | 0, 1,181 | no |
| tethys | 510 | 7,300 + 1,120 = 8,421 | -4,800 - 6,879 = -11,680 | 1,629 | **1 (1) + 1,120 = 1,121** | 0, 1,128 | no |
| ceres | 2,046 | 17,358 + 461 = 17,819 | -27,651 - 2,969 = -30,621 | 1,441 | **299 (290) + 461 = 763** | 89 (86), 553 | no |
| miranda | 510 | 4,830 + 499 = 5,330 | -5,447 - 3,040 = -8,487 | 723 | **111 (93) + 499 = 612** | 0, 518 | no |
| mimas | 510 | 9,864 + 425 = 10,290 | -9,638 - 2,568 = -12,207 | 608 | **99 (92) + 425 = 526** | 0, 429 | no |
| phobos | 510 | 2,939 + 24 = 2,963 | -2,929 - 139 = -3,069 | 34 | **101 (99) + 24 = 140** | 0, 59 | no |
| deimos | 126 | 1,604 + 26 = 1,630 | -1,136 - 156 = -1,292 | 19 | **0 + 26 = 30** | (level 2 is its deepest) | no |

Twelve bodies exceed the rules' 2 km at level 2: Venus, Mars and Pluto by their data alone (attained to 89, 96
and 88 %); Mercury by data and worst case together (1,132 + 1,171); Ganymede, Callisto, Io, Europa, Triton,
Titan, Oberon and Titania by the amplification's worst case alone (their data stands within 1 m to 416 m of the
stable surface). Level 3 (65 MiB a body instead of 16) brings NONE of the first four under 2 km and only Oberon
and Titania of the others: the level is a choice of memory, not of safety, and the trigger must come from the
bound. The Earth and the Moon: NOT PROVEN (sparse levels; their ranges are the lead's data, on the mission's
path, untouched); `stableSurfaceBound` answers null for them and nothing of theirs changed.

What the proven ranges cost: the top rises by the amplification's worst case (the island loads a body and enters
the terrain regime that much higher; the warp shell of src/sim/orbit/warp.ts and the transfer pilot's floors,
radius + maxElevation + margin, move by the same: Dione +1,111 m, Callisto +4,708 m, Mercury +1,157 m). The bottom
falls by up to 38 km (Venus), 34 km (Ganymede): only the renderer's horizon occluder (radius + minElevation,
src/render/terrain/feature.ts:611) reads it, and culls less behind the horizon on those bodies; say so to
terrain-render at activation.

Tests: tests/unit/terrain-core/surfaceBounds.test.ts (10: the net against the run-time bicubic itself, equal at
the cell corners, 20,000 random points each inside its cell's control values; a coarser tile's net on finer
cells at 2, 4, 16 and 256 cells to one), tests/unit/terrain-core/provenBounds.test.ts (51 on the 25 bodies: the
record is of the live data and the provider's table holds the same proof; EVERY stored sample of EVERY tile of
the finest level, read from the tile files without the tool's arithmetic, inside the proven extremes and the
declared range; the declared range is the proven one to the metre; on the three highest summits and the lowest
point of the stable surface and two fixed places, with full detail loaded, 1,500 points a body at a band of 2 m
and on the collision surface stay inside the range and no higher above the stable surface than the bound).

### R2.3 The findings, final

| # | Finding | State | Test |
|---|---|---|---|
| 1 | The ground of a lazy body does not exist for the physics | provider's side **fixed** (R1.1); the bounds the island decides on **proven** (R2.2); the island's side is island-core's | tests/unit/terrain-core/lazyResidency.test.ts, provenBounds.test.ts |
| 2 | The dry run passes on a library the mission fails on | **fixed** (R1.4) | the dry run itself |
| 3 | 65.4 MiB per body, pinned, nothing released | provider's side **fixed** (R1.2); the calls of `release` are island-core's | tests/unit/terrain-core/terrainBudget.test.ts |
| 4 | Altitudes above the mean sphere on an oblate body | **fixed**: the atmosphere event and the warp limit (R1), and the shown values are in the snapshot (R2.4; request solar-system-sim-6 resolved); one line of island-core's is left (R1.1 item 7) | tests/unit/solar-system/oblateAltitudes.test.ts |
| 5 | A giant has a solid sphere | island-core's (done there: a2b470e) | |
| 6 | The closest-approach scan loses a minimum at either end | **fixed** (R1) | tests/unit/solar-system/closestApproachEnds.test.ts |
| 7 | An open root patch is predicted for 60 days | **fixed**: to `PredictOptions.lostDistance` or MAX_PATCH_SPAN; and the sphere-entry search no longer crawls on a near-radial escape | tests/unit/solar-system/openRootPatch.test.ts |
| 8 | No approach inside the target's own sphere | **fixed**, in a closed orbit too: the next periapsis | tests/unit/solar-system/targetInsideSphere.test.ts, tests/unit/sim-world/targetReadout.test.ts |
| 9 | The chain search's two edges | **fixed**: the last sample interval; two open conics by their dynamics. The review's four far shallow minima: found and fixed after review 2 (R2.11, N7: an approach listed twice) | tests/unit/solar-system/chainApproach.test.ts |
| 10 | The 1 mm at 250 years is met by a function nothing calls | **the claim is withdrawn** (R1.6); the one call is island-core's and moves the golden | |
| 11 | The Earth is in the equinox-of-date frame | **stated** (R1.5); request solar-system-sim-7 is with shell-menu, open | |
| 12 | Three things depend on the step sequence | island-core's | |
| 13 | Sphere events to 1e-3 s | **held, not a fault** (the lead, 2026-12-01): measured, kept for the next re-baseline, the patch and its records in docs/qa/v2/held/solar-system-sim-finding13/ (R2.5) | |
| 14 | The dry run deletes a tree that holds junctions | **fixed** (R1.4) | tests/unit/solar-system/activateLayout.test.ts |
| 15 | `tidalLock` needs a frozen ellipse | **fixed**: the rate of the mean longitude from a kepler orbit with rates | tests/unit/solar-system/tidalLockRates.test.ts |

Finding 7, for callers. `predictPatches` with no `horizon` runs an open patch about the root to
`PredictOptions.lostDistance` (pass `rules.expiry.lostDistance`) and never beyond MAX_PATCH_SPAN; an explicit
`horizon` wins; `DEFAULT_HORIZON` is exported for a caller that wants v1's 60 days. Two callers pass neither and
changed: the rails (src/sim/island/rails.ts:41: an escape about the root is looked at again after 40 years or at
the lost distance, where it was every 60 days) and the view's planning (src/sim/view/planning.ts:171, :204);
both should pass `lostDistance`. src/sim/orbit/conjunction/chain.ts passes its own horizon and is unchanged.
Found with it: `findSoiEntry` stepped by distance over the vessel's PERIAPSIS speed, which for an escape that left
almost radially is as good as unbounded: every step fell to the 30 s floor (172,800 samples a child on the 60
days; the forty years did not finish in three minutes). For an open conic whose periapsis lies outside the window
the speed bound is now its largest speed in the window; a closed conic is searched to the bit as before.

Finding 8, what a player sees. With the Moon targeted: on the coast the tile counts down to the periapsis of the
flyby; inside the Moon's sphere the same periapsis (R1); after the capture, in orbit, it used to go blank and now
names the next periapsis of the orbit (of the plan when there is one): time, distance from the centre, speed
there. A path that meets the ground before its periapsis lists none. Twenty recorded states of
tests/unit/sim-world/viewReference.test.ts differ in the readouts block by design and are entered there.

Finding 9, for src/sim/orbit/conjunction. Same signature and options; lists can be longer (an approach in the last
sample interval; a second approach of two open conics inside what was one sample); a piece on which either conic
is closed is sampled to the bit as before. Before and after: two low orbits with their third approach 20 s and
37 s before the span's end, 2 found, now 3; two flybys of the Earth 300 s apart on six days, 1 found (-492 s,
2,142 km), now both (+896 s, 2,256 km).

### R2.4 The shown altitudes (finding 4; request solar-system-sim-6, granted and resolved)

In every snapshot since 1c4ebd5: `Readouts.apoapsisAltitudeAsl`, `Readouts.periapsisAltitudeAsl` (required),
`Marker.altitudeAsl` (on every marker that states `altitude`) and `Marker.vacuumPeriapsisAltitudeAsl` (on the
entry marker): the apsides and the marker points above the body's SURFACE OF REFERENCE (the spheroid of its shape
under the point, less the sea level), the altimeter's convention. The four reference-radius fields keep their
meaning and, on the shipped library, their bits; pilots and planners read them. `computeOrbitalReadouts().altitudeAsl`
is above the surface of reference at its source too.

**FOR THE HUD'S OWNER (flight-ui): show, and judge "below the surface" and "inside the air" on,
`readouts.periapsisAltitudeAsl` and `readouts.apoapsisAltitudeAsl`** (src/ui/model.ts:342-384 and :737,
src/ui/hud/hud.ts:1276 and src/ui/mfd/mfdPainter.ts:192 read `periapsisAltitude` / `apoapsisAltitude` today).
**FOR THE MAP'S OWNER (map-multiplayer): the labels show `marker.altitudeAsl` and
`marker.vacuumPeriapsisAltitudeAsl`** (src/map/labels.ts:93-98 formats `m.altitude` and
`m.vacuumPeriapsisAltitude` today). Until they switch, the screens read as before: right on the Earth and the
Moon, off by the bulge on a body with a shape (2,355 km shown for 774 km at Jupiter's equator).

Edited beyond the delegation (the contract's four members, the two lines of src/sim/view/snapshot.ts, the fake
session), each the least that keeps the tree compiling and its suites green; ACCEPTED BY THE LEAD AS MADE
(2026-12-01), with the regenerated staged terrain, the twenty BY_DESIGN entries of finding 8 and this hand-off's
commit without the pilot builder's lines:
src/map/testing/syntheticSnapshots.ts, labs/flight-ui/flightState.ts (the pair, equal to the existing one),
src/audio/config.ts (two keys in its table of every read-out), tests/unit/fakes/fakeSession.test.ts (the two paths
beside their twins in the conformance table), tests/unit/sim-world/viewReference.ts (the four added members left
out of the hashed blocks: with them in, all 200 recorded states differ; with them out, the readouts and patches
blocks equal the recording in every state but the designed ones).

### R2.5 Finding 13: held, not a fault; not in the tree

THE LEAD'S DECISION (2026-12-01): NOT TAKEN NOW. A sphere event found to 1e-3 s is deterministic and far below the
model's own error (the patched-conic switch is itself an approximation of kilometres); it does not buy a re-record
of the golden, the guard, the scenarios and the view reference by itself. It is kept for the next re-baseline that
happens for another reason: docs/qa/v2/held/solar-system-sim-finding13/ holds the patch, the envelope table, the
two records and a README (what it changes, what moved, how to apply and prove it). The measurement, as made:

The change is one line: `EVENT_TIME_TOLERANCE` 1e-3 -> 1e-6 in src/sim/orbit/events.ts:23 (the Brent roots and the
golden-section refinements of the sphere-entry search). It MOVES THE FLIGHT, as expected, and nothing else of
this round does: so it is not committed and not in the working tree (other builders fly the shared tree). The
patch and the records are in out/scratch/sss-foundations-2/finding13/ (git-ignored: finding13.patch, before.json,
after.json, the two comparison tables, the mission suite's log).

How it was measured: an isolated copy of the committed tree at 1c4ebd5 (`git archive HEAD`, with links to
node_modules and data/tiles; none of the other builders' uncommitted work), the flight recorded with
tools/dev/record-mission-baseline.ts before and after the one line, compared with its `--envelope` against the
flight before (`--reference`), and the whole mission suite run on the changed copy.

| | Before (1c4ebd5) | With finding 13 |
|---|---|---|
| State hash | d534fd6218d2189d (the golden) | 8c17600333a0fae4 |
| Steps | 596,915 | 596,935 |
| Milestones | 17 | 17 |

What moved, milestone by milestone (event time; the state differences are in the table of
finding13/f13-envelope-vs-before.log): LIFTOFF to TLI_COMPLETE: NOTHING, every number equal. MOON_SOI_ENTER:
27.5 microseconds EARLIER (the review measured the entries 0.13 to 0.66 ms late), da/a 6.6e-11, e 3.2e-11.
LUNAR_ORBIT, LUNAR_TOUCHDOWN, LUNAR_LIFTOFF: the same event times, states equal to 1e-11 and better. Then the
scripted pilot's 30 Hz decisions carry the difference on: MOON_SOI_EXIT +154.5 ms (da/a 4.9e-6),
EARTH_PERIGEE_TARGETED +166.7 ms, ENTRY_INTERFACE +91.7 ms, DROGUE_DEPLOY +200.0 ms, MAIN_DEPLOY +166.7 ms,
SPLASHDOWN +258.3 ms.

THE ENVELOPE: all 17 milestones about the same body in the same situation and inside twice the controls' spread
(the allowed differences there are 107 s to 1,430 s in event time from the Moon's sphere on: the envelope is a
sanity bound after TLI, as tools/dev/mission-baseline.ts says of itself). THE MISSION SUITE: 34 of 39; every
gate of the flight passes (the landing, the entry corridor, the splashdown, the perturbed flights, the browser
loop). The five that fail are the pins, each of which a re-record replaces: the golden (hash and step count), the
trajectory guard's attended craft at 400 ticks, its launch clamps (130 samples, from sample 265 on: the same
states at ticks 0.8 to 1.6 s apart), its debris fates (ONE piece outside: the Kestrel apex cover comes down
698.3 m from the recorded place, against the guard's 500 m), and the QA scenarios on disk (captures of the flight:
tools/sim/captureScenarios.ts). One more pin moves outside the mission: tests/unit/sim-world/viewReference.test.ts
(the readouts block of the recorded qa-translunar states, first at sample 46: the approach it predicts changes in
its last digits); the orbit, navigation, world and island suites are otherwise green on the changed copy (463
pass; on the copy without the change that test passes too). (The same tool's comparison against tests/mission/baseline-v1.json puts
STAGE_SEP_1 outside by 0.042 s of 0.033 s for the flight before AND after alike: that is today's golden against
the v1 baseline, not this change.)

What it buys: the sphere crossings of every vessel to a microsecond instead of a fraction of a millisecond (the
review: 6.6 cm after three days past the Moon, 4.2 mm at Neptune), at a few more Brent steps per crossing. What
it costs: one more re-record of the golden, the trajectory guard, the QA captures and whatever was captured from
them. The lead decides; to apply it: the patch, then the re-record.

### R2.6 The original flight

`node tools/dev/heavy.mjs --class=cpu -- npm run test:mission`, each time 39 of 39, which asserts the golden
d534fd6218d2189d (tests/mission/golden.json):
- on the shared tree with 32a0137 and ce99092 committed and findings 7, 8, 9 and 15 in it (16:29, 200 s);
- again with the sphere-entry search's speed bound of finding 7 (16:37, 186 s): then b711ffb, 9a1888f, 7d7a8f5
  and 347368c were committed, one finding each;
- with the shown altitudes in the tree (16:46): then 1c4ebd5;
- and the committed tree BY ITSELF: an isolated copy of 1c4ebd5 (`git archive HEAD`, none of the other builders'
  uncommitted work) recorded with tools/dev/record-mission-baseline.ts flies state hash d534fd6218d2189d in
  596,915 steps, 17 milestones.
The shared tree held island-core's uncommitted work on the terrain regime throughout; the flight was the golden
with it each time. At 1c4ebd5 two suites fail in the shared tree with that work and not from this package:
tests/unit/sim-world/scenario.test.ts (the pad start: `terrain.pending` true) and the `session` block of twenty
lunar-direct states of tests/unit/sim-world/viewReference.test.ts; both passed ten minutes earlier on 347368c
(the commit message of 1c4ebd5 says "an hour": ten minutes), and both pass on the isolated copy of 1c4ebd5.

### R2.7 Acceptance of the fix round

| Line | State | Evidence |
|---|---|---|
| `elevationRange(id).max` and `.min` are proven bounds for every body | **MET for the 25 away bodies**, by an exhaustive pass over every baked tile plus the amplification's bound by construction; **NOT for the Earth and the Moon** (sparse levels; the lead's data on the mission's path; unchanged) | R2.2; provenBounds.test.ts |
| A test per body: the declared range contains every height of an exhaustive or adversarial scan | **Met** (25 bodies): every stored sample of the finest level; 1,500 points on the summits and the lowest ground at a band of 2 m and on the collision surface | provenBounds.test.ts (51) |
| A contract member with a proven bound of (ground - stable surface) for the resident level in use | **Met**: `stableSurfaceBound`; null where nothing is proven (the Earth, the Moon) | 32a0137; R2.1, R2.2 |
| The bound for each lazy body, and which exceed 2 km | **Met**: the table; twelve exceed it, three by their data alone | R2.2 |
| The shown altitudes in the snapshot, the golden unchanged, the request resolved, the line for the HUD and the map | **Met**; the screens themselves are their owners' | R2.4; 1c4ebd5 |
| Finding 7 | **Met** | openRootPatch.test.ts (3) |
| Finding 9, signatures kept | **Met** for the two edges; the four far shallow minima of the review not reproduced | chainApproach.test.ts (8) |
| Finding 15 | **Met** | tidalLockRates.test.ts (3) |
| Finding 13 | **Held, not a fault** (the lead): measured, the patch kept under docs/qa/v2/held/ | R2.5 |
| Finding 8 in a closed orbit | **Met** | targetInsideSphere.test.ts (3), targetReadout.test.ts |
| The original flight after every commit on its path | **Met**: 39 of 39 at d534fd6218d2189d, three runs | R2.6 |

### R2.8 What is left, and for whom

- **SUPERSEDED IN PART BY R2.10** (2026-12-01, later the same day): the bound by place is built, the Earth and the
  Moon are on it, the island's trigger is by place.
- **The lead**: finding 13 is decided (held, R2.5); the edits beyond the delegation are accepted (R2.4). THE ROAD
  FOR THE EARTH AND THE MOON (R2.9): their stable bound is proven (6,580 m and 2,853 m; under 1,200 m on
  everything the original mission flies) and `stableSurfaceBound` still answers null for them; a bound by region
  (`stableSurfaceBoundAt`, from the record's table per level-6 tile) is not built. Their declared ELEVATION RANGES
  are still not proven (on the mission's path, the lead's data). And two finds in the baked data for the bakes'
  owners: oceanic islands kilometres too high on the Earth, a pattern at the Moon's poles (R2.9).
- **island-core**: the trigger of the terrain regime from `stableSurfaceBound` per body (R2.1); `lostDistance`
  to the rails' and the planning's `predictPatches` (R2.3, finding 7); R1.1's list is otherwise as it was.
- **flight-ui, map-multiplayer**: show the `Asl` members (R2.4).
- **terrain-render, at activation**: the horizon occluder reads `minElevation`, which is now a proven bottom tens
  of kilometres down on the bodies of procedural craters (R2.2).
- **The transfer pilot's builder**: the declared tops rose (Dione +1,111 m, Callisto +4,708 m, Mercury +1,157 m,
  Venus +5,738 m); its floors are radius + maxElevation + margin. Its flights were not re-flown here.
- **Not done**: a tighter proven bound of the amplification (enumerating the crater field per body), which would
  bring Ganymede, Callisto, Io, Europa, Triton, Titan, Oberon and Titania under 2 km and the bottoms back up.
  shell-menu's sentence (request solar-system-sim-7) is with its builder.

### R2.9 The Earth and the Moon: the bound of the stable surface, proven, for the lead's decision (nothing changed)

(DECIDED AND BUILT: R2.10. Two things below are superseded there: the sea rule of this pass, which understated
the bound where the stable surface lies under the sea (the launch site: 1,297 m within 2 km of the pad, not 995 m),
and the table per level-6 tile in the record, replaced by the fields of src/terrain/provenFieldsHome.ts.)

`node tools/dev/heavy.mjs --class=bake -- npx tsx tools/bodies/terrain-bounds-home.ts` (627009c): ONE EXHAUSTIVE,
STREAMING PASS over every baked height tile of every level above the resident level 3, global and sparse (the
regional levels of the launch sites and the lunar sites included), each tile's Bezier net against the net of its
level-3 ancestor on the same cells (a tile nine levels finer covers half a cell of it). On the Earth, per cell,
min(ground - stable, ground - sea level), and nothing under the sea (a craft meets the water there, and the
altitude above the stable surface is taken above the sea): "raw" is the same without the sea, seabed included.
Added: 1 m for the seams the streaming pass does not reconcile, the amplification's worst case (the analytic
bound of `earth-landcover`; craters by construction on the Moon; both at the global level, and far smaller inside
the finest regional level, where the data wavelength is 19 m and 5 m), the slope of the stable surface across a
collision quad. NOT in it: the blend rings of the pads' flatten discs (inside a disc both surfaces are the pad).
`stableSurfaceBound` STILL ANSWERS NULL for the two bodies, the trigger is untouched, the flight is the golden.
Record: tools/bodies/sources/terrain-bounds-home.json (with a table per level-6 tile, 6 x 64 x 64, for a bound by
region).

| Body | Tiles | Data bound (raw) | + seams + amplification + quad | **Bound** | Level-6 tiles over 1,200 m / 2,000 m |
|---|---|---|---|---|---|
| earth | 154,344 (levels 4..12) | 5,782 (5,782) | 1 + 796 + 1.39 | **6,580** | 3,589 / 185 of 24,576 |
| moon | 33,294 (levels 4..12) | 2,423 (2,423) | 1 + 428 + 1.83 | **2,853** | 8 / 2 of 24,576 |

By level (data bound, m): earth L4 1,335, L5 2,870, L6 4,219, L7 5,782, L8 608, L9 620, L10 627, L11 630, L12 631; moon L4 2,036, L5 2,282, L6 2,423, L7 205, L8 141, L9 141, L10 116, L11 70, L12 68.

**Where the maxima stand** (the worst tile of each place, places at least a degree apart; data bound, m):

| Body | Data bound | Where | Level, tile | Ground there |
|---|---|---|---|---|
| earth | 5,782 | 20.49 S 29.35 W | 7, 0/28/36 | 5,889 m |
| earth | 4,870 | 8.25 S 124.51 E | 7, 2/108/52 | 5,836 m |
| earth | 4,010 | 15.93 S 5.64 W | 7, 0/57/45 | 4,351 m |
| earth | 3,871 | 3.83 S 32.41 W | 7, 0/23/58 | 4,248 m |
| earth | 3,856 | 40.35 S 9.94 W | 7, 0/52/8 | 4,256 m |
| earth | 2,984 | 8.94 S 157.96 W | 7, 1/89/53 | 2,984 m |
| earth | 2,739 | 23.10 S 134.98 W | 7, 3/0/25 | 3,294 m |
| earth | 2,266 | 35.88 N 76.51 E | 7, 2/48/111 | 8,488 m |
| earth | 2,179 | 5.35 N 162.95 E | 7, 1/44/70 | 2,179 m |
| earth | 2,145 | 28.70 N 83.49 E | 7, 2/56/99 | 8,075 m |
| moon | 2,423 | 88.73 S 44.78 E | 6, 5/32/31 | 1,181 m |
| moon | 2,375 | 88.73 S 134.78 W | 6, 5/31/32 | 1,905 m |
| moon | 2,282 | 89.81 S 141.01 W | 5, 5/15/16 | 1,360 m |
| moon | 1,240 | 88.73 S 45.00 W | 6, 5/32/32 | 1,801 m |
| moon | 1,102 | 88.74 S 135.00 E | 6, 5/31/31 | 1,617 m |
| moon | 1,007 | 88.73 N 134.78 E | 6, 4/31/32 | 303 m |
| moon | 984 | 89.80 N 126.47 E | 5, 4/15/16 | 139 m |
| moon | 944 | 88.73 N 44.78 W | 6, 4/32/31 | 227 m |
| moon | 798 | 87.17 S 108.34 W | 6, 5/31/33 | 1,244 m |
| moon | 797 | 67.11 N 2.11 W | 6, 4/45/31 | 348 m |

**Over the regions the original mission flies** (m; "regional" = with the amplification of the finest regional
level, which holds where that level's data covers the region):

| Region | Data bound | Bound (global amplification) | Bound (regional) | Where it stands |
|---|---|---|---|---|
| earth, launch: Ka Lae, 10 km about the pad (the ascent to 6 km of altitude) | 197 | 995 | 237 | 19.04 N 155.57 W, level 4, ground 197 m |
| earth, launch: Ka Lae, 30 km about the pad | 318 | 1,116 | 358 | 19.17 N 155.58 W, level 12, ground 1,141 m |
| earth, the island of Hawaii, 150 km about the pad | 631 | 1,429 | 671 | 19.69 N 155.87 W, level 12, ground 2,501 m |
| earth, splashdown: 30 km about 15.07 N 140.80 W | 0 | 799 | 41 | no ground above the sea |
| earth, splashdown: 300 km about 15.07 N 140.80 W | 0 | 799 | 41 | no ground above the sea |
| moon, landing: Mare Tranquillitatis, 10 km about the site | 77 | 508 | 96 | 0.70 N 23.20 E, level 8, ground -1,765 m |
| moon, landing: 100 km about the site | 227 | 658 | 247 | 0.44 S 20.41 E, level 6, ground -675 m |
| moon, approach: latitude -3 to 4.5, 20 degrees of longitude either side of the site | 359 | 789 | 378 | 0.18 S 17.74 E, level 6, ground -488 m |

**What the numbers say, for the three roads.** (1) NOT under 1,200 m everywhere: the Earth 6,580 m, the Moon
2,853 m. (2) UNDER IT ON EVERYTHING THE ORIGINAL MISSION FLIES: the pad and its ascent 995 m with the global
amplification (237 m with the regional one, which holds there: the Ka Lae pack reaches level 12), 30 km about the
pad 1,116 m (358 m); the landing site 508 m (96 m), 100 km about it 658 m (247 m), the approach band 789 m (378 m);
the splashdown lies over open sea with no ground above it (the 799 m of that row is the amplification of a seabed
under water; the "regional" column has no meaning there). So the second road fits: a bound per region keeps the
mission's bits. The table per level-6 tile is in the record: on the Earth 3,589 of 24,576 tiles are over 1,200 m
and 185 over 2,000 m (every mountain range, and most high islands); on the Moon 8 and 2. (3) The island of Hawaii
150 km about the pad is over it with the global amplification (1,429 m; Mauna Loa's flank) and under it with the
regional one (671 m), which is the honest number where level 12 covers.

**TWO THINGS THE PASS FOUND IN THE BAKED DATA, for the lead and the bakes' owners; not this package's to change.**
- THE EARTH'S WORST PLACES ARE OCEANIC ISLANDS BAKED KILOMETRES TOO HIGH. The stored samples themselves (read
  from the tile files): 5,405 m at 20.49 S 29.34 W (Trindade: about 600 m in reality), 2,697 m at 8.94 S 157.95 W
  (Penrhyn, an atoll), and by the same pattern the tiles at 8.25 S 124.51 E, 15.93 S 5.64 W (St Helena), 3.83 S
  32.41 W (Fernando de Noronha), 40.35 S 9.94 W (Gough), 23.10 S 134.98 W (Mangareva), 5.35 N 162.95 E (Kosrae):
  islands that rise from deep sea stand about as high above it as the sea floor lies below. The first real
  mountains in the list are K2 (2,266 m of bound, ground 8,488 m) and Dhaulagiri (2,145 m, 8,075 m). The game's
  ground is what is baked, so the bound is right for the game as it is; with those islands baked right the Earth's
  data bound would be about 2,300 m.
- THE MOON'S WORST PLACES ARE AT ITS TWO POLES, on a pattern and not on relief: at 88.73 degrees of latitude on
  both poles, at longitudes 45, 135, -45 and -135 (the four level-6 tiles that meet at the pole, on both polar
  faces), 2,423 m at the south pole and 1,007 m at the north, and again at 89.8 degrees in level 5: what a seam of
  the bake's polar data would look like (the next is 798 m at 87.17 S). Outside 87.2 degrees of latitude the
  Moon's worst is 797 m of data (67.11 N 2.11 W), 1,228 m with the amplification's worst case.

### R2.11 After review 2 (docs/qa/v2/solar-system-sim.review-2.md): N1, N2, N3, N6, N7

One short round (sim-minors, 2026-12-01), commits 3e32fc1 (N6), 024fad0 (N1 to N3), f2658a7 (N7). The mission
after all five: **39 of 39 at d534fd6218d2189d**. The view reference (tests/unit/sim-world/viewReference.test.ts)
did not move: no by-design entry was added. N4 needs nothing; N5 and N8 are not of this round.

| | State | The test, on the code before and now |
|---|---|---|
| N1 a refusal hangs an awaiter | **fixed** (the policy's part; the runners and the contract are the lead's, 2aa6625, 5d20c66) | T11 in tests/unit/sim-world/lazySlots.test.ts: hung, passes; tests/unit/sim-island/terrainPolicy.test.ts 4 of 5 red, 5 of 5 |
| N2 the impact hint's slot | **fixed**: the hint holds no body | T4: the body held under `impact:meridian-lunar`, now nothing held; T12b: 21 loads in 20 changes, now none |
| N3 slot names | **fixed**: every policy's slots under a name of its own | T5: `TerrainNotLoadedError` inside `step()`, now the hashes of a session that was alone; the policy's test 3 of 3 red, 3 of 3 |
| N6 the approach after it has passed | **fixed** | targetInsideSphere.test.ts and targetReadout.test.ts: 3 red (an approach -1 s, -600 s from now), 9 of 9 |
| N7 the four far minima | **fixed**, and the cause found | chainApproach.test.ts: 300 seeded pairs against a 1 s brute force, 272 of 300, now 300 of 300 |

**N6.** `closestApproachToBody(system, patches, targetId, ut)` (src/sim/nav/readouts.ts; a fourth argument, its
one caller passes the present instant) reads only a marker that is not passed. One addition to the letter of
the finding: a patch about the target that ends 'closed' is one revolution of an orbit that repeats, so its
periapsis AHEAD is listed (the marker's instant plus whole periods) however long ago the list was predicted.
Without it finding 8's tile ("in orbit it names the next periapsis") would go blank after the first periapsis of
a coast on rails, where it showed a past one before.

**N7.** The four were not passed over by the samples. A shallow far approach was LISTED TWICE: found from the
sampled minimum over both its intervals and again from the turning of the range rate in one of them, and the two
answers were taken for one when they lay within 0.01 s; two golden sections of a minimum thousands of
kilometres deep in tens of thousands differ by more. The duplicate took the place of the third approach. Now
every interval between two samples is searched at most once, and no two answers are compared. And as the review
asked, a long piece is sampled by its dynamics: an interval of the grid of a piece with a closed conic is walked
through by the local step (a 64th of the local period, as for two open conics) wherever that is under half the
grid's (two ellipses of ten days: a grid of 3.75 h, the periapsis passed in minutes; one of two approaches
300 s apart was found, now both); where it is not, the grid is what it was, to the bit. The step of two open
conics is no longer held at a 200,000th of the piece (105 minutes on an escape of forty years, where both
approaches of the two hyperbolas of finding 9 were found from six starts of thirteen; now from all): its floor
is the tolerance, and a search that has used half its sample budget finishes in equal steps. The search ends
with the `count`-th approach instead of sampling the whole span first. Signatures and options unchanged.
- The test's 300 pairs are tests/unit/solar-system/chainPairs.ts (one seed; the reviewer's seeds are not in the
  repository): sixty each of two low orbits, a hyperbola against a low orbit, two hyperbolas, two ellipses of
  ten days at any phase, and two with their periapses together; the brute force has a propagator of its own
  (the test holds it within 0.5 m of the simulation's; measured 0.02 m). Before: 9 pairs with an approach listed twice, 19 with an approach at the
  periapsis of a ten-day ellipse not found. It costs the suite about thirty seconds.
- For src/sim/orbit/conjunction: its suites (conjunction.test.ts, tests/universe/measure and rules-u1-u5) with
  the chain test, 80 of 80 before and 86 of 86 after (three more are universe-directory's own new scenarios, three
  the chain test's). A list can differ from before by up to the tolerance in an approach's instant (the search
  brackets one interval where it bracketed two; measured 0.5 ms on 466 approaches), has no approach twice, and
  can be longer about the periapsis of a long ellipse.
- Cost, old and new alternating in one process, the machine loaded: three LEO orbits 0.093 ms, now 0.062 ms;
  LEO against a 10-day ellipse over 30 days: the next three 23.97 ms, now 0.20 ms (it ends with the third);
  every approach (466) 29.86 ms, now 25.93 ms.
- Left, stated in the module: an approach narrower than a sample interval whose two ends show neither a
  turning nor a lower sample (a maximum and a minimum inside one interval) is passed over.

**N1, N2, N3: what a session holds of the terrain authority** (src/sim/island/terrainPolicy.ts,
src/sim/view/seat.ts; these are the sentences for docs/handoff/island-core.md 0.4 and 5.6, which held another
builder's uncommitted lines when this was written, as did src/sim/island/island.ts).
- **N1, the rule.** `TerrainPolicy.pending()` is the requests IN FLIGHT and nothing else: it settles when every
  one is answered, a refusal included, and is null while a refusal stands; the owner holds (`terrainHeld`) and
  says why (`terrainRefusal`). A caller asks for the refusal after EVERY `terrainPending()`, before it awaits
  and before it takes a null to mean that it can move (the session contract; `awaitSessionTerrain`). WHEN A
  REFUSED REQUEST IS ASKED AGAIN, as a function of its own side's calls: (1) when the same policy lets go of a
  slot; (2) at the owner's first LOOK after a body the refusal named as held is no longer loaded, which is the
  session's NEXT call after somebody else's release; (3) at every 120th look otherwise (room that came free
  without a body being released); (4) `retry(slot, true)`. A look is one `terrainPending()`, `terrainHeld()`,
  `step()` or `advanceTo()` of an island and one `terrainHeld()` of a far set: every `terrainPending()`, `held`,
  `step()`, rails advance and frame of a session. While it is asked again a request is in flight, not refused.
  `settleRequests` (src/sim/world/start.ts) asks for the refusal once nothing is in flight: a start that is
  refused rejects `ready` with the sentence, as before. This replaces 0.4 item 7's "`terrainPending()` then
  stays non-null with a promise that settles when the request is in".
- **N2, the choice: the hint holds NO body.** What the hint is for: a prefetch of the full-detail tiles at the
  predicted impact point, so that the disc of the terrain regime is in memory when the craft gets there (in a
  frame loop that does not await: no step on incomplete data, no warp clamp under 300 m). Nothing reads a height
  through it: the marker, the plan and the read-outs take the stable surface, or the top of the range of a body
  that is not held. So `PilotSeat.hintImpact` gives the island a point only where the marker stands on ground
  the craft HAS (a home body; the island's own away body while `Island.hasGround`), and `null` at every look
  without one (no impact any more, a marker on a body nobody holds, the vessel on the ground, the pilot gone to
  another vessel), which lets the slot go. LOST without the body held: the head start of those tiles before the
  hand-over into the body's sphere, for a point that was decided against the top of the range and is predicted
  again on the surface as soon as the island holds the body, when the hint follows. NOT EXACT: the island lets
  go of its body inside a step and the seat says null at the next control tick or before the next rails
  advance, so the hint's slot can keep the body for one control tick more; and `Island.hintImpact` itself still
  takes any point (the rule is its one caller's, stated in api.ts).
- **N3, the choice: a name the policy takes, not one it is given.** Every policy takes its slots at the
  authority under `policy-<n>/<slot as its owner calls it>`, n counted by the module, one for every policy made:
  there is no id to pass and none to get wrong, so no two policies can hold, replace or release each other's
  slots whatever their islands, far sets and vessels are called (two sessions of one scenario both have an
  island 'local' and a vessel of the same id). Unique among the policies of one instance of the module, which is
  where a provider object can be shared. `TerrainPolicy.name`, `providerSlot(slot)`, `ownSlot(providerSlot)`; the
  owners' side is unchanged, and the universe host passes nothing new. This corrects 0.4's "give every set over
  one provider its own `id`, or its own policy" to: every set over one POLICY its own `id`; sets over different
  policies cannot meet. Inside one policy the names are still its owners' to keep apart.
- Request island-core-9 (open, not blocking): tests/unit/session/lazyBody.test.ts:86 states the old promise and
  is red; two filters of tests/universe/lazy-terrain.test.ts pass without testing; three comment sentences of
  src/universe/host.ts describe the old promise.

### R2.10 The bound BY PLACE: `stableSurfaceBoundAt`, for every body, the Earth and the Moon included (builder terrain-bounds, 2026-12-01)

The lead's decision on R2.9's three roads: the bound becomes a function of PLACE for every body, and the island's
trigger is computed for each member from the bound at its own sub-point. Built by one builder in one context
(commits `terrain-bounds: ...`). What R2.1, R2.2 and R2.9 say of the per-body numbers stands; R2.9's "nothing
changed" and "`stableSurfaceBound` still answers null for the two bodies" are SUPERSEDED: the Earth and the Moon answer their proven bound (6,580 m and 3,125 m as whole bodies; the Moon 2,853 m before its polar re-bake of 19:01; and `stableSurfaceBoundAt` at a place), the island's trigger is by place on them as on every body, and the original flight is still the golden. One premise of the decision did NOT hold and is stated below: the launch site is not under 1,200 m.

```ts
interface TerrainProvider {
  stableSurfaceBound(bodyId: string, lambdaMin: number): number | null;              // the body's own: the greatest value of the bound by place
  stableSurfaceBoundAt(bodyId: string, dir: Vec3, lambdaMin: number): number | null; // NEW: at a place; throws TerrainNotLoadedError on a body that is not loaded
}
```

**What it answers.** A PROVEN upper bound of (ground - `stableHeightAt(bodyId, dir, lambdaMin)`) at `dir`: never
below the truth at the place, never above the body's own bound, CONTINUOUS in `dir` over the whole body, a function
of the body, the direction and the band alone. Null as `stableSurfaceBound` (a tile set baked again since its
pass). Where a provider holds a body at another resident level than its field is of (a worker's `residentLevel`, a
library without sites) it answers the body's own number at every place.

**THE FIELD** (src/terrain/surfaceField.ts). Per body a table of proven values per cell of a cube-sphere grid of a
stated level F (6 x 2^F x 2^F cells, uniform in the face coordinates of cubeSphere.ts, so a cell is a whole
number of cells of every height tile): the greatest value, over every baked tile of every level above the stable
level that reaches into the cell, of (the tile's Bezier net - the net of its stable-level ancestor on the same
cells): the data part of R2.2's proof, kept where it stands instead of as one maximum. The away bodies' pass
(tools/bodies/terrain-bounds.ts) writes src/terrain/provenFields.ts, the home bodies' streaming pass
(tools/bodies/terrain-bounds-home.ts) src/terrain/provenFieldsHome.ts: ONE FORMAT (`SurfaceFieldRecord`), keyed by
the content hash of the tile set like the proofs. A cell is one byte: its value in units of 1, 2, 4, 8 or 16 m
(the smallest that keeps the body's greatest value within 254 counts, at most 16), rounded UP; the top code stands
for the body's greatest value. Runs of equal bytes are run-length coded and the stream is base64 text.
WHY COMPILED IN and not a file beside the tiles: the field is part of what the simulation IS (the trigger of the
terrain regime, hence which surface a step asks): every host of a universe must hold the same one, and a file one
host has and another has not (a pack built before the pass, a failed fetch) would be a silent fork. It costs the
bytes in the table below in the client and the server build.

**THE ENVELOPE, and why it covers and has no step.** A NODE is a corner of a cell; its value is the greatest of
the cells that touch it (four inside a face, the cells of both faces along a cube edge, three at a cube corner:
nodes are identified by their point on the cube, so the faces of an edge read the same values). At a point the
envelope is the bilinear interpolation, in the face coordinates of the cell the point lies in, of that cell's four
nodes. (1) IT COVERS EVERY POINT OF EVERY CELL: each of the four nodes of a cell C touches C, so each value is at
least C's; a bilinear interpolation is a convex combination of its four values; so the envelope anywhere in C is at
least C's value. No wider footprint is needed, whatever the level. (2) NO STEP: inside a face it is the bilinear
interpolant of one grid of nodes; along a cube edge both faces interpolate linearly in the edge's own coordinate
between the same two nodes. Its change per metre of ground is at most `SurfaceField.slopeBound` (in a cell the
derivative along a face coordinate is at most the difference of two nodes over the cell's width; a step of the
face coordinates is at least radius / (1 + s^2 + t^2) of ground): the last column of the table.

**The bound at a place** (`boundOf` in provider.ts), at or below the pinned band:
envelope(dir) + the seams a streaming pass leaves (1 m on the home bodies, 0 elsewhere) + the amplification's rise
(R2.2, 4) + what the amplification lowers the stable surface by + the slope of the stable data across a collision
quad; and never more than the body's own bound. At a band ABOVE the pinned one (never asked by the island on the
bodies whose trigger exceeds the rules': it needs an altitude of 50 bands) the stable surface is a convex
combination of two coarser levels a and b: the data part is max(envelope + coarse[c][R], coarse[c][L] for a <= L <=
R) over c in {a, b} (`fieldDataBound`; (S_L - S_c) = (S_L - S_R) + (S_R - S_c)), looser than the body's own proof
pair by pair and clamped by it.

**THE SEA, CORRECTED.** R2.9's pass took, per cell of a body with an ocean, the smaller of (ground - stable) and
(ground - sea level). That is right for the regime's trigger (`regimeOf` measures from max(stable, sea)) and TOO
SMALL for the hand-over of a height query: `IslandEnv.terrainHeight` measures the radar altitude from the stable
surface ITSELF, sea or not, so an island rising from a sea floor the stable level does not resolve stands its
whole height over that floor above what the query is measured from, and with the smaller number a craft would be
inside it before the regime's surface was the whole answer. The pass now counts the whole (ground - stable
surface) of every cell whose ground can stand above the sea (greatest control value + the amplification's rise >
sea level) and nothing of a cell that cannot (a craft meets the water there). The Earth's data bound by level
moved with it: L4 1,451, L5 3,257, L6 4,360, L7 5,781, and 1,014 m and 823 m on the sparse levels 8 and 9 to 12 (R2.9: L4 1,335, L5 2,870, L6 4,219, L7 5,782); the body's bound is 6,580 m as before (its worst place stands on a stable surface that is above the sea).

**THE LEVELS, chosen from the data.** From the cells of the home pass at level 10 pooled to each level (the text's
size; the share of the surface where the bound exceeds 1,200 m / 2,000 m; the bound's greatest change per metre of
ground; the envelope at the mission's place):

| | Level 5 | Level 6 | Level 7 | Level 8 | Level 9 | Level 10 |
|---|---|---|---|---|---|---|
| Earth | | 20 KB; 38.5 % / 6.6 %; 0.07; pad 1,660 | 63 KB; 22.7 % / 2.2 %; 0.14; pad 1,615 | **210 KB; 13.4 % / 0.68 %; 0.27; pad 1,585** | 712 KB; 7.7 % / 0.21 %; 0.54; pad 1,528 | 2.43 MB; 4.5 % / 0.07 %; 1.08; pad 1,401 |
| Moon | 9 KB; 0.56 % / 0.20 %; 0.03; site 697 | **35 KB; 0.15 % / 0.05 %; 0.05; site 634** | 141 KB; 0.06 % / 0.02 %; 0.09; site 590 | 559 KB; 0.02 % / 0.004 %; 0.17; site 538 | | |

THE EARTH: LEVEL 8 (393,216 cells of 20 to 39 km). NO LEVEL BRINGS THE LAUNCH SITE UNDER 1,200 m: the 2 km about
the pad hold 499 m of data by themselves (1,297 m with what stands beyond the data), so the choice is between
bytes and how far a mountain range spreads: level 8 is 210 KB and spreads the bound over 13 % of the surface where
level 9 spends 712 KB for 8 %; and the coarser the grid the gentler the envelope (0.27 m per m against 0.54). THE
MOON: LEVEL 6 (24,576 cells of 14 to 43 km): 35 KB, the landing site 634 m with 566 m to spare, the bound over
1,200 m on 0.15 % of the surface (the two poles). THE AWAY BODIES: level min(6, g + 2) for a tile set whose
deepest level is g (a cell of the field is 64 x 64 cells of the finest tiles; 83 km on Mars, 149 km on Venus): a
body's worst place raises the bound over the nine cells about it, 0.15 % of the surface at level 6. The fields
are 475 KB of generated text in all (246 KB the home bodies, 229 KB the 25 others), in the client and the server
build; in memory a field is one byte a cell and one a node, decoded at its first use (the Earth 0.8 MiB).
(The Moon's row of the table above is of the tiles before the polar re-bake; on the re-baked caps level 6 is
35 KB, 0.18 % / 0.06 %, 0.058, the site 634 m: the table per body below.)

(m. "Whole body": `stableSurfaceBound`. "Median place": the bound at the median cell. The shares are of the surface, by the envelope. Venus's amplification alone is 5,990 m, Mars's 1,663 m: R2.2.)

| Body | Field level, cells | Text, B | Whole body | Median place | Over 1,200 m | Over 2,000 m | Change per m of ground |
|---|---|---|---|---|---|---|---|
| **earth** | 8, 393,216 | 209,948 | 6,580 | | 13.38 % | 0.68 % | 0.2714 |
| **moon** | 6, 24,576 | 35,328 | 3,125 | | 0.18 % | 0.06 % | 0.0580 |
| venus | 6, 24,576 | 34,296 | 10,947 | 6,129 | 100.0 % | 100.0 % | 0.0593 |
| ganymede | 5, 6,144 | 128 | 5,451 | 5,451 | 100.0 % | 100.0 % | 0.0000 |
| mars | 6, 24,576 | 34,188 | 5,325 | 1,948 | 100.0 % | 71.1 % | 0.0724 |
| callisto | 5, 6,144 | 128 | 5,003 | 5,004 | 100.0 % | 100.0 % | 0.0000 |
| io | 5, 6,144 | 128 | 3,544 | 3,544 | 100.0 % | 100.0 % | 0.0000 |
| pluto | 6, 24,576 | 16,376 | 3,355 | 625 | 9.7 % | 0.3 % | 0.1163 |
| europa | 5, 6,144 | 128 | 3,311 | 3,312 | 100.0 % | 100.0 % | 0.0000 |
| triton | 5, 6,144 | 128 | 2,879 | 2,879 | 100.0 % | 100.0 % | 0.0000 |
| titan | 6, 24,576 | 512 | 2,673 | 2,673 | 100.0 % | 100.0 % | 0.0000 |
| mercury | 6, 24,576 | 34,608 | 2,304 | 1,258 | 99.9 % | 0.2 % | 0.0207 |
| oberon | 5, 6,144 | 8,348 | 2,042 | 1,749 | 100.0 % | 0.1 % | 0.0104 |
| titania | 5, 6,144 | 8,336 | 2,034 | 1,807 | 100.0 % | 0.3 % | 0.0081 |
| enceladus | 5, 6,144 | 1,852 | 1,661 | 547 | 0.7 % | 0.0 % | 0.0735 |
| rhea | 5, 6,144 | 128 | 1,629 | 1,629 | 100.0 % | 0.0 % | 0.0000 |
| iapetus | 5, 6,144 | 128 | 1,569 | 1,570 | 100.0 % | 0.0 % | 0.0000 |
| umbriel | 5, 6,144 | 8,372 | 1,537 | 1,321 | 100.0 % | 0.0 % | 0.0083 |
| ariel | 5, 6,144 | 8,388 | 1,530 | 1,312 | 100.0 % | 0.0 % | 0.0109 |
| charon | 6, 24,576 | 14,628 | 1,364 | 636 | 0.1 % | 0.0 % | 0.0753 |
| dione | 5, 6,144 | 128 | 1,180 | 1,181 | 0.0 % | 0.0 % | 0.0000 |
| tethys | 5, 6,144 | 128 | 1,121 | 1,121 | 0.0 % | 0.0 % | 0.0000 |
| ceres | 6, 24,576 | 34,692 | 763 | 493 | 0.0 % | 0.0 % | 0.0263 |
| miranda | 5, 6,144 | 8,412 | 612 | 539 | 0.0 % | 0.0 % | 0.0094 |
| mimas | 5, 6,144 | 8,440 | 526 | 459 | 0.0 % | 0.0 % | 0.0144 |
| phobos | 5, 6,144 | 940 | 140 | 40 | 0.0 % | 0.0 % | 0.1850 |
| deimos | 4, 1,536 | 32 | 30 | 30 | 0.0 % | 0.0 % | 0.0000 |

WHAT THE TRIGGER IS AWAY FROM THE WORST PLACES (max(2 km, (bound + 100) / 0.65)): Venus 9.6 km at the median place (17.0 km at the worst, and no lower than 9.4 km anywhere: the amplification's worst case), Mars 3.2 km at the median (8.3 km at the worst; 2.7 km at the least), Pluto, Charon and Enceladus the rules' 2 km on 90 %, 99.9 % and 99.3 % of the surface (5.3, 2.3 and 2.7 km as whole bodies before), Mercury 2.1 km at the median (3.7 km). The bodies of bare reference surface (Ganymede, Callisto, Io, Europa, Triton, Titan, Rhea, Iapetus, Dione, Tethys) have a flat field: their bound is the amplification's worst case everywhere, as before.

**Over the regions the original mission flies** (the envelope's greatest value in the region + what stands beyond
it; the island's trigger is the rules' 2 km wherever this is at most 1,200 m):

| Region | Data in the pass's cells there | Bound of the region | The envelope's greatest value there |
|---|---|---|---|
| earth, Ka Lae: at the pad | | | **1,585** |
| earth, 2 km about the pad (the ascent to 2 km of radar altitude) | 499 | 1,297 | **1,602** |
| earth, 10 km about the pad | 499 | 1,297 | 1,632 |
| earth, 30 km about the pad | 836 | 1,634 | 1,647 |
| earth, the splashdown, 30 km and 300 km about 15.07 N 140.80 W | 0 | 799 | 799 |
| moon, the landing site | | | **634** |
| moon, 10 km about the site | 77 | 508 | 645 |
| moon, 100 km about the site | 227 | 658 | 735 |
| moon, the approach (latitude -3 to 4.5, 20 degrees of longitude either side) | 359 | 789 | 799 |

THE LAUNCH SITE IS NOT UNDER 1,200 m, AND WHY R2.9 SAID IT WAS. R2.9's 995 m about the pad is the ground above the
SEA where the stable surface is under it. Measured at the pad (full detail loaded): the stable surface is 22 m at
the pad and -135 m 1 km north, -282 m 1 km south, -378 m 1 km east, where the ground stands at 26 m, 11 m and 1 m:
the level-3 surface cannot follow the island's flank, and the ground stands up to 430 m above it within 10 km (499 m
of data in the proof). That is real for the island's hand-over, which measures from the stable surface; the
amplification's worst case of the whole Earth (796 m) stands on top, though the amplification there is under a
metre (the effective level is 12 at the pad; the model's own bound by effective level is 38 m at level 12, 68 at
11, 125 at 10, 231 at 9, 428 at 8). The island's trigger over the launch site is therefore 2,592 m at the pad and
at most 2,619 m within 2 km of it, not the rules' 2,000 m. A BOUND OF THE AMPLIFICATION BY EFFECTIVE LEVEL was
built and taken out again: by the manifest alone the effective level is at least M only on the level-M source tiles
whose eight neighbours are source tiles too, and the source rectangles end at the coast, 1 km from the pad: every
cell of a field coarser than a level-12 tile (1.8 km) that holds the pad holds coastal tiles on the global level's
rise as well.

**The tools: one command each, deterministic.**
`node tools/dev/heavy.mjs --class=bake -- npx tsx tools/bodies/terrain-bounds-home.ts` (the Moon 263 s, the Earth 911 s on the loaded machine) and
`node tools/dev/heavy.mjs --class=bake -- npx tsx tools/bodies/terrain-bounds.ts` (the 25 bodies, 471 s) read the tiles in
a fixed order and nothing else but the definitions: the same tiles give the same records and the same generated
modules, byte for byte. FOR WHOEVER BAKES A BODY AGAIN (terrain-artefacts): run the body's tool as the last step
(`--bodies earth` or `--bodies mars,...`); until then the provider answers null for it (the content hash does not
match) and the island's trigger there is the rules'. `--max-level` cuts a home run short for a trial: it then
writes under out/scratch and nothing in the tree. The tests pin properties, not today's maxima (R2.9's two finds
are still in the data: the oceanic islands and the lunar poles are the fields' greatest cells).

**Tests** (tests/unit/terrain-core/boundByPlace.test.ts, tests/unit/sim-island/boundByPlace.test.ts):
- THE FIELD ITSELF (3): the cells' text decodes to the bytes it was made of, rounded up, the top code for the
  body's greatest value; on random cells with spikes at the corners and the edges of the cube the envelope is at
  least the cell at 81 points of every cell, and the faces of a corner and of an edge read the same value; along
  17 great circles of 40,000 points the change per metre is within `slopeBound` and reaches a tenth of it.
- (a) THE ENVELOPE DOMINATES, a scan of the test's own (the stored samples of the tile files against the
  provider's stable surface at the sample's direction; in every tile the samples nearest the bound are found on a
  lattice and asked exactly; then the full detail, the ground at a band of 2 m and the collision surface, about
  the places that came nearest). The 25 away bodies: EVERY tile of the finest level (Mars, Mercury, Pluto 6,144
  tiles each): no sample above the data part of the bound at its place; least slack of a sample Mars 2.1 m,
  Mercury 0.6 m, Venus 4.4 m, Pluto 0.0 m. The Earth: every tile of level 5, the level-7 tiles under the field's
  150 greatest cells, 1,500 more and 300 of every sparse level (8,978 tiles): least slack 1.8 m; the full detail
  794.7 m. About the launch pad, 2,670 points of ground above the sea within 10 km (a third within 600 m: the
  pad's disc and ring; the collision surface too): the ground stands up to 430 m above the stable surface, least
  slack 1,149 m. K2 and Dhaulagiri: ground more than 1,300 m above the stable surface found, under the bound at
  its place (3,070 and 2,958 m). The body's own bound is the bound at the field's greatest node.
  THE MOON: GREEN on the tiles the pass read (18:31), and RED since 19:01: terrain-artefacts re-baked the polar
  caps (208 tiles of levels 4 to 6, 0f49bf72) WITHOUT A NEW CONTENT HASH, and the scan finds the sample of tile
  6/5/32/31 at (16, 240) 2,544 m above the stable surface, 121 m more than the field of the old tiles says there.
  The test did what it is for. THE HOME TOOL WAS RUN AGAIN ON THE MOON at 19:13 (`--bodies moon`, 266 s): the field in the tree is of the re-baked caps, and the scan is green on it (the last paragraph of this section).
- (b) NO STEP: per body, on 18 great circles of 30,000 points through a corner of the cube, across an edge and
  at random, and at 1 m steps 2 km either side of the corner and the edge, the bound changes by no more per metre
  than the record states (the Earth 0.16 measured, 0.2714 stated; Mars 0.047, 0.0724).
- THE ISLAND (tests/unit/sim-island/boundByPlace.test.ts, 6): (d) a descent of the crewed capsule onto K2 (the
  ground 2,235 m above the stable surface, the bound there 3,070 m, the regime from 4,877 m): first contact with
  the centre of mass 3.30 m ABOVE the collision surface at 199 m/s, never lower before it; onto Dhaulagiri (2,119
  m; 2,958 m; 4,705 m): 3.60 m above at 196 m/s; onto the Moon's worst place outside its polar pattern (66.76 N
  2.29 W: 767 m; 1,231 m; 2,047 m): 3.38 m above at 78 m/s. THE SAME DESCENT ONTO K2 ON THE RULES' ALTITUDE ALONE
  (the host's bound null, as the home bodies were): the centre of mass is 756 m UNDER the collision surface before
  the first contact. (e) The K2 descent with every tile about it resident and loaded on demand: the same hash at
  every control tick. (b) From the Tarim basin to K2 at 240 m/s, 1.5 km over the stable surface, 152,771 ticks:
  the trigger goes from 2,000 to 4,877 m by at most 0.102 m a tick (0.835 allowed by the record's number); what a
  member reads is exactly the blend by the trigger under it, and the trigger's change moves it by at most 0.001 m
  a tick (0.004 m a pilot tick; the two surfaces themselves move it by up to 4.2 m a tick there).
- (c) The suites built for the per-body trigger: tests/unit/sim-island whole (lazyBody.test.ts's Mars witness pass, the summit above 25 km and Venus's number among them; residency; readout), tests/unit/terrain-core whole, src/terrain, tests/unit/sim-world/lazyBody.test.ts and the package boundaries: 394 of 397 at 19:11. The three red are the Moon's scan (above) and two pins of tests/unit/terrain-core/terrain-guard.test.ts on the Moon's polar tiles (terrain-artefacts' re-bake: 11 to 14 of the guard's recorded points moved; its to re-record).

**The original flight.** `node tools/dev/heavy.mjs --class=cpu -- npm run test:mission`, 39 of 39 each (it asserts d534fd6218d2189d): at 18:24 with the Earth on a level-9 field and the Moon on level 7 (the first pass; the pad's trigger 2,549 m), and at 19:04 on the committed tree (b414a4b4: the Earth level 8, the Moon level 6, the away fields; after the Moon's polar re-bake). ONE COMMIT, not two: without the home fields the closure answers null for the two bodies and is not asked again, the old behaviour by construction. The flight does not move although the launch site's trigger is 2.6 km: nothing it decides and no milestone's record reads a height between 1.8 and 2.4 km over the stable surface about the pad. NO HELD PATCH: nothing had to be held.

**What is NOT met, and what is left.**
- THE LAUNCH SITE'S TRIGGER IS 2.6 km, not the rules' 2 km (above). The golden holds all the same; a margin
  "under 1,200 m" there does not exist with a proven bound unless the amplification is bounded by place, finer
  than the manifest's source rectangles allow (the effective level itself would have to be bounded per cell).
- THE BLEND RINGS OF THE PADS' FLATTEN DISCS are not in the proof (as R2.9): ground and stable surface are mixed
  with the pad by the same weight, but the collision surface interpolates across a quad (0.15 m) in which the
  weight changes: the weight's change over a quad x the pad's height over the natural stable surface, metres.
  The scan about the pad (above) covers the disc and the ring by sampling.
- A CONTENT HASH THAT DOES NOT CHANGE WITH A BAKE defeats the key of the proofs and the fields (the Moon, today):
  the provider then answers a bound of other data. For the bakes' owners and the lead: a bake that changes tiles
  must change `contentHash`, or run the tools in the same step.
- At a band above the pinned one the bound by place is the envelope plus what the coarser levels stand over each
  other anywhere on the body (not by place); the island never asks it where it matters.
- The Earth's and the Moon's declared ELEVATION RANGES are still not proven (R2.8, unchanged).
- The fields' greatest cells on the two home bodies are R2.9's two finds (the oceanic islands, the lunar poles):
  the tools are to be run again by terrain-artefacts after its bakes; no test pins their values.
- Not run here: the browser suites and the rest of the unit tree. Run besides the suites named above, on d5b21401
  (19:20): tests/unit/sim-world, tests/unit/solar-system and tests/unit/flight-ui whole, 369 passed and 15 skipped
  (the view reference and the scenario starts among them: no recorded read-out moved).

**THE MOON AFTER ITS POLAR RE-BAKE** (terrain-artefacts, 0f49bf72: 208 tiles of levels 4 to 6 at the two caps, the
resident levels 0 to 3 left as they were, the content hash unchanged). The home tool run again on it: the data
bound 2,423 -> 2,694 m (89.80 S, level 4: the re-baked caps now stand that far above a stable surface that is
still the first bake's), the body's bound 2,853 -> 3,125 m; the north cap 1,007 -> 1,326 m; outside 87.2
degrees of latitude nothing moved (797 m at 66.76 N 2.29 W), and the mission's regions are the same cells (645,
735, 799 m). The field: 35,328 B, the bound over 1,200 m on 0.18 % of the surface and over 2,000 m on 0.06 %,
0.058 m per m. The Moon's scan (8,414 tiles: least slack of a sample 7.7 m, of the full detail 437.7 m) and the lunar descent are green on it, and the mission is 39 of 39 at d534fd6218d2189d on that tree (19:17).
WHEN THE RESIDENT LEVELS OF THE CAPS ARE BAKED TOO (the re-bake's report: 26 tiles of levels 0 to 3 would move
by up to 2,500 m) the stable surface itself changes there: the tool must be run again, and the Moon's bound
should fall back toward the 800 m of its real relief.

## R1. The fix round after review 1 of the foundations (docs/qa/v2/solar-system-sim.review-1.md)

Built 2026-11-30 / 12-01 by the foundations' fix-round builder (the provider's, the navigation's, the predictor's
and the tool's side; the island's side is island-core's round, the transfer pilot is section 0's). Commits:
5d4dbc8 (findings 1 and 3), 75f2172 (2 and 14), dfdc307 (6), c773848 (8), a426c1e (4), then this section. The
mission was flown three times in the round, each 39 of 39 at the golden d534fd6218d2189d: on 5d4dbc8, on the
tree with findings 6 and 8, and on the tree with finding 4 (75f2172 touches no code on the mission's path).

### R1.1 FOR ISLAND-CORE'S BUILDER: the terrain contract as changed in this round

`src/core/contracts/terrain.ts` (the lead's file, edited for exactly these members by the lead's decision):

```ts
interface TerrainProvider {
  heightAt(bodyId: string, dir: Vec3, lambdaMin?: number): number;            // THROWS TerrainNotLoadedError on a body that is not loaded
  stableHeightAt(bodyId: string, dir: Vec3, lambdaMin: number): number;       // NEW in the contract (it was the authority's): the stable surface; throws the same
  normalAt(bodyId: string, dir: Vec3, baseline: number): Vec3;                // throws the same
  surfaceKind(bodyId: string, dir: Vec3): SurfaceKind;                        // throws the same
  bodyLoaded(bodyId: string): boolean;                                        // NEW
  loadBody(bodyId: string, slot: string): Promise<TerrainLoadResult>;         // NEW: hold the body (its resident pyramid) under a slot
  loadDisc(bodyId: string, dir: Vec3, radius: number, slot: string): Promise<TerrainLoadResult>;   // NEW: ensureLoaded with a result
  release(slot: string): void;                                                // NEW in the contract
  ensureLoaded(bodyId: string, dir: Vec3, radius: number, slot?: string): Promise<void>;   // KEPT for the island's terrain policy; rejects where loadDisc answers a result; YOUR ROUND REMOVES IT
  prewarmCollision(bodyId: string, dir: Vec3, radius: number, maxVertices: number): number;        // throws the same
  residency(bodyId: string, dir: Vec3): TerrainResidency;                     // never throws: nothing resident on an unloaded body
  elevationRange(bodyId: string): { min: number; max: number };               // ALWAYS answers (the definition's); max is the TOP
}
class TerrainNotLoadedError extends Error { readonly bodyId: string; readonly query: string }
interface TerrainHolding { bodyId: string; bytes: number; slots: string[] }
type TerrainLoadResult =
  | { ok: true }
  | { ok: false; reason: 'overBudget'; bodyId: string; slot: string; neededBytes: number; budgetBytes: number; usedBytes: number; evictableBytes: number; held: TerrainHolding[] }
  | { ok: false; reason: 'released'; bodyId: string; slot: string };
```

`RockField.rocksNear` throws the same error. The doubles that implement the interface gained the five new members,
and nothing else changed in them: `flatTerrain` of tests/unit/sim-world/helpers.ts, the chase rig's in
tests/unit/flight-ui/camera.test.ts, the lab's in labs/flight-ui/main.ts. `TerrainAuthority` (src/terrain) adds
`pinnedBand` (throws on an unloaded body), `holdings(): TerrainHolding[]`, `loadedBodies()`, `preloadedIds`, and the
bytes per body in `diagnostics().residency`.

**The rule.** An unloaded body has no heights, only bounds. Heights are metres above the reference radius; the top of
a body's ground is `radius + elevationRange(id).max`, available from the definition alone. Above the top there is
no ground and nothing need be loaded; a path that comes below it needs the body loaded FIRST. `stableHeightAt` is
a function of the body, the direction and the band alone: it throws before the load and answers the same bits ever
after (after a release and a reload, with any discs resident, in a provider that preloads the body). A slot holds
one body and, after `loadDisc`, that disc; a new request of the slot replaces what it held ONLY when it succeeds;
`release(slot)` lets go, and a lazy body no slot holds is dropped whole.

**What the island's round must now do (the exact list):**
1. **Hold the body.** At creation and at every hand-over into a body with terrain, `loadBody(bodyId, slot)` under a
   slot of the island (one per island and body), outstanding in `terrainPending` like a disc request, BEFORE any
   height query on that body; `release` it when the island leaves the body or ends. The same for every vessel the
   far set carries below the top of a body. Above the top (`|r| > radius + elevationRange.max` along the whole
   conic) no query may be made and nothing need be held. Today the read-out's radar altitude asks on every
   snapshot wherever the vessel is (`buildReadouts` -> `shownRadarAltitude` -> `probeClearance` ->
   `env.terrainHeight`, src/sim/vessel/facade.ts:753, no altitude guard: read), and the review's probe F7 counted
   17,108 queries on an unloaded body in one pass 236 km up; the other callers of `terrainHeight` were not traced
   here. On an unloaded body each such query now throws.
2. **The conservative decisions against the top**, not against 0: the coarse height of a rails impact event
   (`src/sim/island/frames.ts:91`: for a body that is not loaded pass `findImpact` a height function that answers
   `elevationRange(id).max`, so the event is the entry of the top shell, and load the body there), the trigger of
   the terrain regime (`island.ts:1598-1615`: it already begins at `maxElevation + requestRadarAltitude + 100`;
   the body must be loaded by then), the warp gate.
3. **Act on the result.** `TerrainLoadResult.ok === false, reason 'overBudget'` is not an error: release a slot
   the island can do without (`held` lists every lazy body in memory with its bytes and slots), or keep the vessel
   above the top and say so; never a throw in a step (`TerrainPolicy.settle` turns a rejection into `error`, which
   the next step throws: `loadDisc` and `loadBody` no longer reject for the budget).
4. **Release.** `policy.drop(slot)` forgets the disc and keeps the provider's pins (`island.ts:786`, `:1150`,
   `world/debris.ts:64`): call `terrain.release(slot)` there (`vessel:<id>`, `impact:<id>`).
5. **Move `TerrainPolicy.request` to `loadDisc`** and then delete `ensureLoaded` from the contract, the provider
   (`ensureLoaded` and `orReject` in src/terrain/provider.ts) and the three doubles; drop the cast in
   `stableHeight()` (`environment.ts:44`): the member is in the contract.
6. **Keep the review's probe F7 as a session test**: a pass 2.5 km below the summit of a lazy body (Iapetus,
   periapsis 8,916 m above the datum, 443 m/s) under `preload: 'launchSystems'` must end in contact. The provider's
   half is tested here; that flight is the island's.
7. **Finding 4, one line**: `src/sim/world/warpLadder.ts:171` asks `maxWarpIndexForAltitude(def, alt)` with the
   altitude above the mean sphere; the limits are altitudes above the surface of reference: pass
   `frames.altitudeAt(...)`. (The event side, `nextWarpEvent`, is corrected here.)
8. **Finding 10, to decide with the lead**: rails call `propagate` (`src/sim/island/rails.ts:49-53`); the 1 mm of
   arc at 250 years holds only for `propagateAtTick` (R1.6). One call site; it moves the golden.
9. Findings 5 and 12 are yours unchanged.

**UNTIL 1 IS IN**, a session over a provider with lazy bodies throws `TerrainNotLoadedError` at its first height
query inside the sphere of a body that is not loaded (it used to fly through the ground there). The transfer flights
create their provider with `preload: 'launchSystems'` (tests/unit/solar-system/transferFlight.test.ts:70): they
need `await terrain.loadBody(targetId, slot)` after creating it, or the target in `preload`, until then.

### R1.2 Memory per body, and the level chosen (finding 3; server-persistence sizes the shared store from this)

| What | Tiles | Bytes |
|---|---|---|
| A decoded height tile in a provider's own cache (259 x 259 int16 + 256 B of bookkeeping) | 1 | 134,418 B |
| The same tile over a shared store (`sharedStore`): bookkeeping only | 1 | 256 B |
| The resident pyramid of a HOME body (the launch sites' planet systems: the Earth and the Moon), level 3 | 510 | 65.4 MiB of heights; the Earth and the Moon together measure 162.8 MiB (the Earth's land cover is the rest) |
| The resident pyramid of an AWAY body (every other body), level 2 | 126 | **16.15 MiB** |
| The collision memo of an away body (512 max-level tiles; allocated with its first disc, charged against the budget, freed with the body) | | **10.31 MiB** |
| A lander's disc (1.5 km) beyond the pyramid | 2 to 21 | 0.26 to 2.7 MiB |
| **An away body with a lander** (measured: Ganymede, Iapetus 26.72; Titan 26.98; Mars, Mercury 27.49; Phobos 29.16) | | **26.7 to 29.2 MiB** |
| An away body held without a disc (a vessel on rails below its top) | | 16.15 MiB |
| The collision memo of a home body (1,024 tiles; outside the budget, as in v1) | | 20.6 MiB each once used |

Over a shared store (NOT measured in this round: these follow from the tile counts above and from
`TileStore.cost`) a provider's own memory is its collision memos (10.31 MiB per away body with a disc) and 256 B
per tile it reads, and the store holds the tiles themselves: 126 of 134,162 B (16.1 MiB) per away body in use, 510
per home body plus the Earth's land cover. At the default budget of 384 MiB one provider holds the Earth, the Moon and EIGHT away bodies with
landers (measured: 381.0 MiB in use; the ninth is refused with a result). The review's probe F3b failed at the
fourth.

> SUPERSEDED BY R2.2. The table below is SAMPLED and too low: its lattice missed Mars (1,420 m here, 3,500 m
> found by the exhaustive pass) and Pluto (1,582 m here, 2,399 m), so "inside the 1,800 m except Venus" is false.
> The proven bounds per body, at levels 2 and 3, are the table of R2.2.

**The level, with numbers** (`AWAY_RESIDENT_LEVEL = 2`, `TerrainProviderOptions.awayResidentLevel`;
`node tools/dev/heavy.mjs --class=cpu -- npx tsx tools/bodies/stable-surface.ts`: 400,000 lattice directions per
body and a local search from the 64 worst; the real ground is the height function at a band of 8 m with every data
level resident; a sampled bound, not a proof). What the island needs of the stable surface (its hand-off, section
7): ground that stands more than 0.9 x 2 km = 1,800 m above it would be met before the terrain regime. Largest
height of the real ground above the stable surface, m, and the pinned band, m:

| Body | Band L3 | L3 | Band L2 | **L2** | L1 | | Body | Band L3 | L3 | Band L2 | **L2** | L1 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| venus | 9,283 | 2,032 | 18,567 | **3,863** | 5,642 | | titania | 1,210 | 48 | 2,420 | **293** | 720 |
| pluto | 1,823 | 1,199 | 3,646 | **1,582** | 2,731 | | ariel | 888 | 42 | 1,776 | **286** | 449 |
| mars | 5,199 | 690 | 10,399 | **1,420** | 2,563 | | oberon | 1,168 | 52 | 2,336 | **274** | 676 |
| mercury | 3,742 | 523 | 7,484 | **1,001** | 1,438 | | umbriel | 897 | 48 | 1,794 | **253** | 540 |
| enceladus | 387 | 20 | 773 | **871** | 1,423 | | ceres | 721 | 64 | 1,441 | **246** | 556 |
| charon | 930 | 458 | 1,859 | **609** | 893 | | ganymede | 4,036 | 212 | 8,072 | **211** | 212 |
| callisto | 3,697 | 171 | 7,395 | **176** | 176 | | miranda | 362 | 19 | 723 | **85** | 192 |
| titan | 3,950 | 80 | 7,899 | **78** | 78 | | triton | 2,075 | 75 | 4,150 | **77** | 77 |
| europa | 2,394 | 72 | 4,788 | **73** | 77 | | mimas | 304 | 14 | 608 | **66** | 170 |
| phobos | 17 | 1 | 34 | **59** | 130 | | iapetus | 1,126 | 56 | 2,253 | **57** | 56 |
| rhea | 1,171 | 57 | 2,342 | **51** | 57 | | dione | 861 | 44 | 1,722 | **44** | 44 |
| tethys | 815 | 42 | 1,629 | **42** | 44 | | io | 2,794 | 33 | 5,588 | **33** | 33 |
| deimos | (level 2 already) | | 19 | **1** | 3 | | | | | | | |

Level 2 costs a quarter of the memory and twice the band, and keeps every body inside the 1,800 m EXCEPT VENUS,
which is outside it at level 3 as well (2,032 m; 3,863 m at level 2): on Venus nothing flies fast near the ground
(the regime also begins for any vessel under 200 m/s below `requestAltitude`), but it is the one body where the
island's own limit does not hold at any affordable level, and the island's round should say what it does there.
Mars keeps 380 m of that margin at level 2 (1,110 m at level 3) and Pluto 218 m. Level 1 (3.8 MiB) breaks the bound
on Mars and Pluto. The level is a rule of the provider keyed on the library's launch systems, not on `preload`:
the staged terrain files all state `residentLevel: 3` (bodies-ephemeris's), and a per-body choice (Mars at 3) would
be that field with the cap lifted. Every host of one universe must use the same `awayResidentLevel`.

(SUPERSEDED: since ce99092 the top and the bottom of every away body are proven, R2.2.) THE TOP IS NOT PROVEN, ONLY SAMPLED. Nothing here proved that no ground stands above `elevationRange.max`: the
declared tops are the bakes' data maxima and the procedural detail rides on them. What was measured: the stable
surface stays inside the range at 500 directions on each of the 25 away bodies (lazyResidency.test.ts), and
`stable-surface.ts` prints the highest fine ground it finds against the declared top; it was run on FOUR bodies
(Deimos 1 m under its top, Iapetus 48 m, Mars 87 m, Io 176 m under) and not on the other 21. Deimos's metre says
the tops are tight: a consumer deciding "certainly no ground" keeps its own margin (the island's
`requestRadarAltitude + 100` is far above anything seen).

### R1.3 The findings

(The first builder's table, as it stood. THE FINAL TABLE IS R2.3.)

| # | Finding | State | Test |
|---|---|---|---|
| 1 | The ground of a lazy body does not exist for the physics | **provider's side fixed** (R1.1); the island's side open | tests/unit/terrain-core/lazyResidency.test.ts (11 queries throw; probe F3 on Mars and Iapetus: 200 of 200 refused before the load, the same bits after) |
| 2 | The dry run passes on a library the mission fails on | **tool fixed**; the two root-body conditions are island-core's and are in the shared tree uncommitted | the dry run itself: fails on HEAD's two files with "Crew lost: G-LOC / fatal deceleration" at 457.2 s after 3 milestones; with the working tree's it is the golden flight (R1.4) |
| 3 | 65.4 MiB per body, pinned, nothing released | **provider's side fixed** (R1.2); the calls of `release` are island-core's | tests/unit/terrain-core/terrainBudget.test.ts (six landers, five released, six others; the over-budget result) |
| 4 | Altitudes above the mean sphere on an oblate body | **simulation side fixed** (the atmosphere event and the warp limit above the spheroid under the track); **the shown values built behind request solar-system-sim-6** (the contract fields are the lead's); one line of island-core's (R1.1 item 7) | tests/unit/solar-system/oblateAltitudes.test.ts (probe G3's three cases) |
| 5 | A giant has a solid sphere | island-core's | |
| 6 | The closest-approach scan loses a minimum at either end | **fixed** | tests/unit/solar-system/closestApproachEnds.test.ts (probes H4 and C3) |
| 7 | An open root patch is predicted for 60 days | **NOT DONE** (R1.7) | |
| 8 | No approach inside the target's own sphere | **fixed for an arrival** (an open conic about the target); a closed orbit about the target lists none, as tests/unit/sim-world/targetReadout.test.ts asserts | tests/unit/solar-system/targetInsideSphere.test.ts (probe G6) |
| 9 | The chain search's two edges | **NOT DONE** (R1.7) | |
| 10 | The 1 mm at 250 years is met by a function nothing calls | **the claim is withdrawn** (R1.6) | |
| 11 | The Earth is in the equinox-of-date frame | **stated** (R1.5); request solar-system-sim-7 to shell-menu | |
| 12 | Three things depend on the step sequence | island-core's | |
| 13 | Sphere events to 1e-3 s | **NOT DONE**: it moves the flight (R1.7) | |
| 14 | The dry run deletes a tree that holds junctions | **fixed** | tests/unit/solar-system/activateLayout.test.ts |
| 15 | `tidalLock` needs a frozen ellipse | **NOT DONE** (R1.7) | |

### R1.4 The activation tool (findings 2 and 14)

`node tools/dev/heavy.mjs --class=cpu -- node tools/bodies/activate.mjs --dry-run` now FLIES the mission on the
activated library in its temporary layout (tools/bodies/activate-flight.ts over the harness's `fly()`; copies of
tools/sim, the harness and the flight script, links to src, node_modules and data/tiles) and passes only when the
state hash and the step count are those of tests/mission/golden.json. Its list of what to record again is gone,
with its reason (the Sun's direction is equal to the bit, and so is the flight). Measured on 2026-11-30:
- with src/pilot/missionPilot.ts and src/sim/view/snapshot.ts AS COMMITTED (HEAD; a scratch layout with those two
  files from `git show HEAD:`): `"stop":"missionFailed","failure":"Crew lost: G-LOC / fatal deceleration"`, mission
  time 457.2 s, milestones LIFTOFF, MAX_Q, STAGE_SEP_1, 54,859 steps, hash 66bc0639aefe2b5e: the dry run FAILS and
  prints that reason;
- with the shared tree as it stands (island-core's uncommitted changes to those two files): root sun, 32 bodies,
  17 milestones to SPLASHDOWN, 596,915 steps, **d534fd6218d2189d: the golden flight**, 29 s of wall time; the dry
  run passes. Nothing was activated.
The links are unlinked before the layout is deleted (tools/bodies/lib/layout.mjs: a tree that still holds a link
is not deleted). `--keep` keeps the layout WITH its links and says so.

### R1.5 The Earth's frame (finding 11)

The Earth is in the equinox-of-date frame by the lead's decision of ARCHITECTURE 8.2 (the inverted low-precision
solar formula, so the Sun's direction at the Earth and the original mission are equal to the bit); every other
body is in J2000. The Earth therefore stands about 0.4 to 0.7 degrees from its J2000 place through 2050 (0.414 in
2030, 0.554 in 2040, 0.694 in 2050: the general precession, 1.40 degrees a century; 1.08 million km in 2030), and
a window from the Earth falls about a day from the real date. Section 3's "the planets at most 0.088 of 0.1 deg"
is about the seven other planets: the Earth is not judged by that fixture.

### R1.6 Rails at 250 years (finding 10)

The acceptance line (a craft's phase within 1 mm of arc after 250 years at 10,000,000x) is met by
`propagateAtTick` (1.2e-5 mm) and NOT by the rails as wired: they call `propagate(o, ut)` with the float64 time,
which differs from it by 0.007 mm after 1 year, 0.07 mm after 10, 0.34 mm after 50 and 1.70 mm after 250 (the
review's probe I3). No NaN at any tick holds for both. Making it true is one call in island-core's
src/sim/island/rails.ts (the tick it already has, into `propagateAtTick(o, epochTick, tick)`); it changes the last
bits of every rails state, so it moves the golden and needs the envelope proof and a re-record: R1.1 item 8.

### R1.7 What is left of this round (the builder stopped here on its context budget)

(SUPERSEDED: findings 7, 9 and 15 are fixed, R2.3; the request's contract step and producer lines are in,
R2.4; finding 13 is measured and held for the lead, R2.5. What is left now: R2.8.)

- **Finding 7**: `runChain` (src/sim/orbit/patches.ts:180) ends an open patch about the root at `horizon` (60
  days). To build: `PredictOptions.lostDistance` (the rules' `expiry.lostDistance`), an open root patch running
  to its outbound crossing of it (`nextRadiusCrossing(o, lostDistance, 1, t)`) or `MAX_PATCH_SPAN`; an explicit
  `horizon` still wins. On the Earth-rooted shipped library the default must stay 60 days or be proven on the
  mission (the pilot reads the smallest closest-approach marker, missionPilot.ts:532, and a 40-year open patch
  against the Moon is the 20,000-sample scan). Until then universe-directory passes `horizon`.
- **Finding 9**: `chainApproach.ts:203` skips the last sample (a turning of the range rate in the last interval
  needs only the sample before it: take it); `:174` gives two open conics 64 samples per piece (take the step
  from the circular period at the smaller of the periapsis, when its passage lies in the piece, and the radii at
  the piece's ends). Signatures unchanged.
- **Finding 13**: `EVENT_TIME_TOLERANCE` 1e-3 to 1e-6 in src/sim/orbit/events.ts. NOT TRIED: the review measured
  the session's sphere entries 0.13 to 0.66 ms late, so the change is expected to move the mission's two crossings
  of the Moon's sphere and with them the golden; whether it does was not run. It is the one change of this round
  that would belong in the flight-moving batch of the lead's decision 5 (the envelope comparison of
  tools/dev/mission-baseline.ts, then the lead's word). Nothing of it is in the tree, and THERE IS NO BATCH
  WAITING: every change that was made left the golden equal (warp limits and the atmosphere event included: the
  Earth and the Moon have no shape).
- **Finding 15**: `createBodySystem` hands `rotationModel` only a frozen `KeplerEphemeris`
  (src/sim/bodies/bodySystem.ts:250). To build: the mean direction to the parent at the epoch and the rate of the
  mean longitude (n + the node's and the apsides' rates) from `SecularKeplerEphemeris`, the frozen ellipse's
  arithmetic untouched (the Moon's rotation is on the mission's path).
- The contract step of request solar-system-sim-6, then its two producer lines here.

## 0. State

**Done and committed** (in order): 9346808 body system and prediction; 0b6f6c4 Lambert, transfer planning,
reach, launch windows per pad; f94556a rails at any lead and the prediction acceptance; 7c1403c lazy terrain
residency and the shared tile store interface; c1bb1b2 tools/bodies/activate.mjs; d0980eb requests -1 item 6 and
-2; 2d194e2 the transfer pilot's first form. Second builder (successor, 2026-11-24): 8c41d1a the pilot's Lambert
window, the 3-D departure aimed through the origin's sphere, reach with broken-plane arcs, both settings of the
two defaults tested; fba410b the pilot's takeover in a planet's sphere, Newton corrections, the arrival legs;
2098fa6 perigee kicks and the floor rule. Third builder (2026-11-30): 86bd452 the long departure planned as a
finite burn and flown under SAS holds, the flyby targeting of a moon, Callisto flown whole; then this file,
requests island-core-4 (closed) and solar-system-sim-5; 6e1506b the finite capture; aea04df Mercury flown from the
refuel orbit; 4874538 the Dione flight (open). Fourth builder (2026-12-01, the pilot only): 6b5d6af the arrival at a
planet for a moon, planned (the B-plane aim, the choice by cost, the phasing, the moon's track); af918e5 that
arrival flown, Dione closes; 66fe027 every moon flight on it (Dione on three depot flights, Callisto, Phobos);
then this file and the second addendum to request solar-system-sim-5; 0cc251e the capture floor on the proven tops (the
ground above the sphere of the reference radius, the air above the spheroid) and the approach altitude beside the
map's marker; f695ac0 the flights with the ground held by the island, none by hand.

**Where the flights stand (final, at f695ac0; read section 6).** Ten whole transfers fly under real physics
through the player's commands, all in `SOLAR_SYSTEM_FLIGHTS=1` (15 tests with the five arrival legs: 15 passed):
Mars from three dates, Venus, Phobos to a closed orbit inside its sphere (1,181 of 6,517 m/s left), CALLISTO ON
THE ALBATROSS from the 200 km orbit (bound, e 0.66; 753 of 10,234 m/s left by the propellant read-out), MERCURY
from the high refuel orbit (1,217 m/s left of 9,944 on THREE depot flights, 1,525 of 10,234 on four) and DIONE
from the refuel orbit to a closed orbit inside its sphere (683 m/s left of 9,944 on THREE depot flights, 965 of
10,234 on four). The line for this package (the lead, 2026-11-30): Callisto whole AND two of Mercury, Dione,
Miranda by flight: MET with Callisto, Mercury and Dione. Miranda was not flown; by the pilot's own plan it does
not close on the window tried (item 1 below).

**The fault that stopped Callisto** was not the elliptical `ejectionBurn` (item 0 of the list this replaces): a
test holds it to 0.001 deg and 0.1 m/s on ellipses of e 0.3 to 0.97 with the apse line up to 10 deg off, and it
passes on 2098fa6 too. The fault: every plan after a burn was made on a state still under thrust. PilotCore ends
a manoeuvre within 3 s of the throttle cut; the Canopus-N spools down with a 10 s time constant, so 30-40 m/s
were still to come, and near escape the period moves by hours per metre per second. Measured on 2098fa6: kick 2
planned on a period of 15,814 s where the coasting orbit has 16,173 s, so it was flown wholly before the perigee
(the perigee rose from 198 to 288 km, the apse line turned 8.6 deg); the departure node computed on a 5.79-day
orbit (500,097 s) while the craft coasted on one of 6.05 days (523,029 s and still growing): 12.7 hours before
the perigee, about 150,000 km out, hence "misses Jupiter by 604 Gm".

**Not done, and where the arrival is not what the words of its brief say** (in the order a successor should take
them):
0. THE ARRIVAL FOR A MOON (section 6) is built and flown. Four things a reviewer should hold against the words
   "the capture orbit prograde and in the moon's orbital plane, the phasing chosen by the capture orbit's period":
   - The capture orbit about the planet is prograde with its APSE LINE in the moon's plane (0.005 deg out of it
     at Saturn). It is NOT in that plane, and cannot be when the approach is not: every orbit a capture burn at
     the periapsis leaves holds the approach asymptote. Dione's window arrives 18.9 deg out of Dione's plane; with
     the periapsis deep the capture orbit stands 69.4 deg to it. The burn at the far node turns it: 305 m/s there,
     where the coplanar raise of the periapsis alone would be 181.
   - The phasing is planned by the capture orbit's period (`phasedApoapsis`: the energy the capture burn is cut
     at), and for a slow moon the cut holds it (Callisto: 11 deg of its orbit left). For a fast moon it cannot:
     0.24 m/s of the cut at Saturn's periapsis moved the meeting 155 deg along Dione's orbit. What the cut leaves
     is taken by the radial part of the far-node burn: 15.1 m/s at Saturn, 17.1 at Jupiter, 15.4 at Mars. No
     phasing trim is flown; the 434 m/s trim of the flight of 4874538 is gone.
   - The periapsis is the cheapest for the whole sequence of the radii scanned, and the scan starts at the
     pilot's own periapsis for the planet (a giant: 0.2 radii above its equator, 11,646 km at Saturn), not at the
     capture floor (the air's top plus a tenth, above the spheroid: 1,160 km). The plan puts about 15 m/s below it.
   - A tiny moon is met by a velocity match behind it, a closing arc and a capture: 3,916 m/s planned at Dione
     where one impulse at Dione would be 3,744 (172 more). The match is a node burn of PilotCore on one inertial
     direction (3,760 m/s; the slow engines left 76 m/s, which two trims took out). A burn held on the
     target-relative retrograde marker would be the cleaner way; not built.
   The flyby (the pilot's way to a large moon until af918e5) is kept and costed, and the planner chose the capture
   sequence for every moon flown: the flyby is flown today only by the Callisto arrival leg with
   `arrival: 'flyby'`.
1. MIRANDA: NOT FLOWN (the line did not need it), and by the pilot's plan it does not close on the window tried.
   The cheapest direct arc of the 400 days from 2030-01-11 (6,312 days, arriving 2047, three years before
   Uranus's equinox) comes in 70.2 deg out of Miranda's plane. No flyby exists, and a periapsis can lie in the
   moon's plane only at 459,000 km or more (3.5 radii of Miranda's orbit): `planMoonArrival` states 2,114 m/s for
   the capture at 461,400 km, 164 at the far node, 2,624 at Miranda: 4,902, with the departure impulse of 5,194
   that is 10,095 m/s before any loss, correction or trim (Dione's flight spent 311 over its impulses), against
   9,944 on three depot flights and 10,234 on four. The reach table's Miranda (802 m/s at three flights) is a
   coplanar sum (`capture at` 3,831 m/s). The same holds for every Uranian moon on an arrival near that equinox.
   What might close it: a three-burn sequence (the capture deep in whatever plane holds the asymptote, a burn at
   the far apoapsis onto an orbit whose far node lies in the moon's plane, the turn into that plane there); not
   built, not costed. `fly(..., pilotOptions, maxSimYears)` takes the 17-year cruise.
2. Enceladus, Io and Mimas are contact-docking's (no docked start before it). Section 7 states what the pilot
   needs for them and what the arrival planner already says about them.
3. The escape is aimed at the planet's centre; the first correction then moves the approach onto the B-plane
   aim: 11.4 m/s planned for Dione, 62.7 for Callisto, 131.3 for Phobos (most of that last one is the departure's
   own error, as on the Mars flight of the same start). Aiming the escape at the B-plane point would save part.
4. The planning service (`PlanningService` of session.ts) is not wired by this package: `LocalSession` is
   universe-directory's (4.2). Its five calls map to functions here (section 2, "For the planning service").
5. CLOSED at f695ac0: the flight tests load no terrain by hand. The island holds its away body's ground before a
   member is within reach of it and holds the clock until it is in (island-core efd300b to 9ddb28b); `fly` asks
   `terrainRefusal()` before each await of `terrainPending` and would end the flight with the refusal's text.
   All fifteen flights pass so, with every margin unchanged (section 6, "The ground held by the island").
6. `PilotCore` (src/pilot/core.ts, not this package's) ends a node burn while slow engines still spool down, and
   its record of a burn leaves the tail out: on the Albatross the pilot's record of a flight is up to 130 m/s
   below the propellant read-out (Dione: 9,141 against 9,269). Every margin in this file is the read-out's.

**Decisions taken, and why**
- `PredictOptions.encounterRevolutions` defaults to 1 (v1's window), not ARCHITECTURE 8.4's three periods: as the
  default the three-period search changes the World's `patches` block at a recorded state of island-core's
  snapshot reference (qa-translunar's start) and not the flight (mission 36 of 36 at the golden with it on).
  `THREE_PERIOD_ENCOUNTER_SEARCH` is exported for the planners; request solar-system-sim-1 item 1 asks island-core
  to take the default at a re-record.
- The 'auto' SOI rule test of tests/unit/sim-orbits/bodies.test.ts now asserts the v2 rule: the ONE sim-orbits
  assertion changed, and it is the brief's rule, not a regression. `soiRadius: 'auto'` is min(Hill, max(a (m/M)^0.4,
  2.5 R)) (ARCHITECTURE 8.1 table; the brief's SCOPE); v1's rule was the Laplace radius a (m/M)^0.4 alone. For the
  Moon the Hill radius binds: 61.5e6 m against 66.1e6 m. WHERE EACH APPLIES: 61.5e6 m only to a Moon declared
  'auto', which no library does (the synthetic test builds one); the Moon of data/defs/bodies/moon.json and of
  data/staged/bodies/moon.json states 66,100,000 m, so the original mission, the golden and every flight use the
  pinned 66.1e6 m (tests/unit/solar-system/bodySystem.test.ts holds both: the pinned value in both libraries and
  what the rule would give). The Earth of the staged library also states its sphere (924,776,246 m).
- The transfer pilot carries its own Lambert (transferMath.ts) because src/pilot may import only src/core
  (tools/dev/boundaries.test.ts); tests/unit/solar-system/transferMath.test.ts holds it to src/sim/orbit/lambert.ts.
  Moving `solveLambert` to src/core/math (the lead's) would let both share one; not requested (nothing depends on it).
- The flights start in the departure plane: the scenario's parking orbit holds the window's asymptote (a player
  launches at the window). From a fixed plane the pilot costs the true 3-D ejection and refuses a window it
  cannot reach; the 2033 Mars window needs 56 deg.
- `ReachOptions.brokenPlane` and long `searchSpan`s stay OFF by default: fleet-data's reach table holds its numbers
  (request -3 asks it to take them).
- The terrain provider's default stays `preload: 'all'` (v1's behaviour for every existing caller: the terrain
  guard, the mission, the tile workers and the planet-bake tests create providers and query at once).
  `preload: 'launchSystems'` is what a Sun-rooted library needs (request -1 item 6; the activation package).
- Synchronous terrain queries never start a load: a load no step awaits would make the simulation depend on I/O
  timing. Loads start at `ensureLoaded`, `prepareTile` and `loadBody`.
- Warp limits: a stated list shorter than the rails levels is completed from the default (request -2): Earth and
  the Moon load unchanged when the table grows to nine levels.

**The golden and the second builder.** None of the files changed after 2d194e2 is on the mission's import graph
(src/pilot/generic/transfer*.ts, src/sim/nav/transfer.ts and reach.ts are imported by tests and tools only;
`grep` of src for them finds no importer outside src/sim/nav and src/pilot/generic) and the one data file added,
data/defs/scenarios/transfer-albatross-leo-200.json, starts at the library's earliest start (938240818.84, so the
reach default `fromUt` is unchanged) and is not flown by the mission: the golden 72c0893583aa427d is unaffected by
reasoning from the import graph; the mission was not re-run (the flights and the blocker were checked on a clean
worktree of 8c41d1a outside the repository, data/tiles and node_modules linked).

The last round's one change on the mission's graph, src/terrain/provider.ts, only adds two authority members
(`pinnedBand`, `stableHeightAt`); no existing query changes, so the golden of that day (27dd19a26303c181,
island-core's) is unaffected by reasoning; the mission was not re-run by this package.

**The golden during this package.** At 12:53 the shared tree's `npm run test:mission` failed its golden
(2cc620fabf5771ee, 596,933 steps). Flown from a clean worktree of HEAD (b6d80ab, every commit of this package in
it) with the site files before and after fleet-data's pads: 72c0893583aa427d both times. The change came from
uncommitted work in src/sim/world at that moment (island-core's), not from this package.

## 1. How to run and verify

```
npm run typecheck:paths -- src/sim/orbit src/sim/bodies src/sim/frames src/sim/nav src/terrain src/pilot/generic tools/bodies tests/unit/solar-system tests/unit/sim-orbits tests/unit/terrain-core
node tools/dev/heavy.mjs --class=cpu -- npx vitest run src/sim/orbit src/sim/bodies src/sim/frames src/sim/nav src/terrain tests/unit/sim-orbits tests/unit/solar-system tests/unit/terrain-core
node tools/dev/heavy.mjs --class=cpu -- node tools/bodies/activate.mjs --dry-run
SOLAR_SYSTEM_VERBOSE=1 npx vitest run tests/unit/solar-system --silent=false     # prints the measured numbers and the reach table
SOLAR_SYSTEM_FLIGHTS=arrival node tools/dev/heavy.mjs --class=cpu -- npx vitest run tests/unit/solar-system/transferFlight.test.ts   # the arrival legs (section 6)
node tools/dev/heavy.mjs --class=cpu -- npm run test:mission                     # the golden
```

The terrain guard (`tests/unit/terrain-core/terrain-guard.test.ts`, the lead's) changes in exactly the 884 points
the migration names when fleet-data's new pads are in the site files (289 of pads:ka-lae, 594 of pads:madrakah,
1 of site:madrakah); with the site files before them it is 0 points changed on this package's code (measured
against HEAD's provider). Re-recording it is the lead's.

## 2. Public API (exact signatures)

### src/sim/bodies
- `createBodySystem(defs: DefLibrary): BodySystem` (unchanged signature). New on `BodySystem`:
  `orbitNormal(id, ut): Vec3 | null`; `sunDirectionAt(bodyId, rBci, ut): { dir; distance }`;
  `sunVisibilityAt(bodyId, rBci, ut): number`; `sunVisibility(posRoot, ut, bodyId?)` (restricted to the planet
  system); `surfaceRadius(id, dirFixed): number`; `boundaryOf(bodyId, r, v, lostDistance): 'lost' | 'photosphere' | null`.
  `stateRelative` goes through the lowest common ancestor. `BodyInfo` gains `ephemeris: OrbitEphemeris | null`,
  `warpAltitudeLimits`, `surface`, `systemId`.
- `ephemeris.ts`: `interface OrbitEphemeris { stateAt(ut); bounds(t0, t1): { rMin; rMax; vMax }; normalAt(ut); meanPeriod }`;
  `class SecularKeplerEphemeris(def: KeplerOrbitDef, mu, qPlaneToBci)` (rates, fitted mean motion, exact derivative;
  `elementsAt(ut)`); `KeplerEphemeris` unchanged in arithmetic; `SunLowPrecisionEphemeris(inverted = false)`.
- `shape.ts`: `surfaceRadius(body, dirFixed)`, `altitudeAboveSurface(body, rFixed)`, `surfaceRadiusRange(body)`,
  `hasNoSurface`, `floorAltitude(body): number | null`, `belowFloor(body, rFixed)`, `DEFAULT_WARP_LIMIT_RADII`,
  `defaultWarpAltitudeLimit(body, k)`, `warpAltitudeLimitsOf(body): readonly number[]`, `RAILS_LEVELS`.

### src/sim/orbit
- `patches.ts`: `DEFAULT_MAX_PATCHES = 16`, `MAX_PATCH_SPAN` (40 y), `DEFAULT_ENCOUNTER_REVOLUTIONS = 1`,
  `THREE_PERIOD_ENCOUNTER_SEARCH = 3`, `PredictOptions.encounterRevolutions?`. An open patch inside an SOI runs to
  its exit; about a body without one the horizon restarts at every SOI change.
- `events.ts`: `soiStepFloor(o, rsoi, childBounds)` (min(30 s, SOI / 4V)); `findSoiEntry` on any child ephemeris;
  `closestApproaches(system, o, targetId, tFrom, tTo, samples = 64, maxCount = 2)` adaptive over the window
  (`CLOSEST_APPROACH_MAX_SAMPLES`); `findImpact` ends a trajectory at a giant's floor and on a spheroid.
- `chainApproach.ts`: `chainClosestApproaches(system, own, target, opts?: ChainApproachOptions): ChainApproach[]`,
  `ownChain(current, planned)`, `chainOf(patches): ChainEval`, `targetApproachMarkers(approaches, otherVesselId): Marker[]`.
  `ChainApproach = { ut, distance, relSpeed, self: { bodyId, r }, target: { bodyId, r }, onForecast }` (the
  contract's `ClosestApproach`).
- `lambert.ts`: `solveLambert(mu, r1, r2, tof, prograde = true, refNormal = +Z): { v1, v2, dnu } | null`.
- `longLead.ts`: `propagateAtTick(o, epochTick, tick): StateVector`, `reducedTimeOfFlight(o, epochTick, tick)`,
  `periodDD(o)`.

### src/sim/nav
- `target.ts`: `relativeState(system, own: BodyState, target: BodyState, ut): RelativeState` (target minus own;
  `range`, `rangeRate`); `lvlhFrame(r, v)`, `lvlhOffset(own, target)`, `LVLH_MAX_RANGE_SHARE = 0.1`,
  `vesselRelativeInclination(own, target)`, `vesselTargetReadout(input: VesselTargetInput): TargetReadout`,
  `navballTargetVectors(system, own, target, ut): { targetDir; relativeVelocity }`.
- `navball.ts`: `NavballInput.relativeVelocity?` (relative markers; mode 'target' shows it as prograde).
- `transfer.ts`: `hohmannTransferTime`, `hohmannPhaseAngle`, `synodicPeriod`, `departureDeltaV`, `captureDeltaV`,
  `phaseAngle(system, fromId, toId, ut)`, `transferArc(system, fromId, toId, departUt, tof, cost?)`,
  `brokenPlaneArc(system, fromId, toId, departUt, tof, breakShare, cost?)`, `BROKEN_PLANE_SHARES`,
  `bestTransfer(system, fromId, toId, fromUt, toUt, opts?)` (`opts.brokenPlane`), `transferWindows(...)`;
  `TransferArc` (`breakUt?`, `breakDeltaV?` on a broken-plane arc).
- `reach.ts`: `deltaVToOrbit(defs: DefLibrary, bodyId: string, options?: ReachOptions): ReachResult`;
  `ReachOptions = { originId?, parkingAltitude? (200 km), refuel?: 'none' | 'highOrbit' | 'moonOrbit',
  aerobrake? (true), method?: 'lambert' | 'hohmann', fromUt?, searchSpan? (one synodic period; longer: one period
  at a time), brokenPlane? (false) }`; `ReachResult = { bodyId, originId,
  total, beforeRefuel, afterRefuel, refuel, legs, allowances: { burnLosses, corrections }, aerobraked, capture:
  { kind, periapsisAltitude, apoapsisAltitude }, transferTime, departUt }`; `launchBodyOf(defs)`,
  `lowOrbitRadius(system, id)`, the stated allowances `BURN_LOSS_SHARE` (2 %), `CORRECTION_PER_INTERPLANETARY_LEG`
  (30 m/s), `CORRECTION_PER_MOON_LEG` (10 m/s), `CAPTURE_APOAPSIS_SOI_SHARE` (0.1), `REFUEL_HIGH_ORBIT_SOI_SHARE` (0.4).
- `launchWindow.ts`: `launchWindowsForPad(system, pad: { bodyId; latitude; longitude; elevation }, targetBodyId,
  fromUt, toUt, opts?): PadLaunchWindow[]` (the contract's `LaunchWindow`).

For the planning service (universe-directory): `predictPatches` = `predictPatches(system, state, ut, nodes,
{ encounterRevolutions: THREE_PERIOD_ENCOUNTER_SEARCH, ... })`; `closestApproaches` = `chainClosestApproaches(system,
ownChain(current, planned), targetChain, { count, horizon, targetHeadUt })`; `launchWindows` =
`launchWindowsForPad`; `describeConic` = the markers of a patch (`predictPatches` of the conic's state);
`proximityPlot` = `lvlhOffset` sampled along the two chains.

### src/terrain
- THE CONTRACT'S TERRAIN MEMBERS AS OF REVIEW 1 ARE IN R1.1 (signatures), with what throws on an unloaded body.
- `TerrainAuthority.pinnedBand(bodyId): number` (the resident level's data wavelength, lambda0 2^-R; throws on an
  unloaded body), `.holdings(): TerrainHolding[]`; `stableHeightAt` is the contract's (heightAt at
  max(lambdaMin, pinnedBand): a read-out's height, independent of the cache; request island-core-3).
- `TerrainProviderOptions.awayResidentLevel?: number` (default `AWAY_RESIDENT_LEVEL` = 2), `AWAY_COLLISION_TILES`
  (512); `src/terrain/tileStore.ts`: `TileBudgetError` (what the v1 forms reject with).
- `TerrainProviderOptions.preload?: 'all' | 'launchSystems' | readonly string[]` (default 'all'),
  `.sharedStore?: SharedTileStore`. `TerrainAuthority` gains `preloadedIds`, `loadedBodies()`,
  `loadBody(bodyId, slot)` and `release(slot)` (both the contract's now); `TerrainDiagnostics` gains `residency` (with the bytes per body) and `unloadedQueries` (the queries REFUSED).
- `sharedStore.ts`: `SharedTileStore { peek(key); acquire(key): Promise<SharedTile | null>; release(key); capBytes }`,
  `SharedTileKey`, `SharedHeightTile`, `SharedU8Tile` (implemented by server-persistence).
- `BodyTerrainDef.residentLevel` is honoured (min with the manifest's level).

### src/pilot/generic
- `transfer.ts`: `createTransferPilot(defs, scenario, opts: TransferPilotOptions): TransferPilot`;
  `TransferPilotOptions = { targetId, periapsisAltitude?, captureApoapsisShare? (0.3), correctionDelay? (5 d),
  windowSpan? (0.8 synodic period), onLog? }`; `TransferPilot.flown` (delta-v per burn label), `.chosenWindow`,
  `TransferPilot.defaultPeriapsisAltitude(defs, bodyId)`; constants `WINDOW_SPAN_SYNODIC_SHARE`, `LATE_CORRECTION_LEAD`,
  `LATE_CORRECTION_CRUISE_SHARE`, `APPROACH_TOLERANCE_SHARE`, `MOON_FLYBY_SHARE` (1), `MOON_AIM_SOI_SHARE` (0.3),
  `MOON_LATE_CORRECTION_RADII` (3), `MOON_LATE_CORRECTIONS` (3), `MOON_LATE_CORRECTION_MIN_LEAD` (2 h).
- `transfer.ts`, the long departure: `TransferPilot.escape: EscapeRecord | null` (the escape as planned and as
  flown: `centreUt`, `ignitionUt`, `cutoffUt`, `wanted`, `planned`, `plannedDeltaV`, `impulsive`, `outOfPlane`,
  `lowestAltitude`, `flownDeltaV`, `flown`, `flownAngle`); constants `KICK_ARC` (0.7 rad), `KICK_APOAPSIS_SOI_SHARE`
  (0.5), `KICK_MOON_CLEARANCE` (0.9), `MAX_KICKS` (6), `MIN_KICK` (200 m/s), `KICK_FLOOR_MARGIN` (0.1),
  `HOLD_ALIGN_LEAD` (420 s), `HOLD_ALIGN_TOLERANCE` (5 deg), `HOLD_ALIGN_PATIENCE` (60 s),
  `ECCENTRIC_DEPARTURE_LEAD_PERIODS` (1.25), `PLANE_TRIM_TOLERANCE` (0.02 deg), `ESCAPE_IN_PLANE_LIMIT` (1e-3 rad),
  `CAPTURE_RESERVE` (5 m/s), `CAPTURE_BOUND_MARGIN` (0.02).
- `transferMath.ts`, finite burns: `interface BurnEngine { thrust; ve; spoolUp; spoolDown }`, `type HoldDirection =
  'prograde' | 'retrograde' | 'normal' | 'antinormal'`, `holdDirection(hold, r, v): Vec3`,
  `velocityAfterTail(hold, r, v, accel, spoolDown): Vec3`, `orbitalEnergy(mu, r, v)`,
  `integrateHoldBurn(mu, r0, v0, ignitionUt, mass0, eng, hold, stop: (r, vAfterTail) => boolean, maxDuration,
  lever = 1, step = 0.5): FiniteBurn | null` (`FiniteBurn = { ignitionUt, cutoffUt, endUt, r, v, mass, deltaV,
  minRadius }`), `asymptoteOf(mu, r, v): { dir; vinf } | null`, `planEscape(mu, r, v, nowUt, mass, eng, vinf,
  earliestUt): EscapePlan | null` (`EscapePlan = { burn, vInf, inPlaneError, outOfPlane, centreUt, impulsive }`),
  `aimEscape(mu, r, v, nowUt, mass, eng, soi, origin, parent, muParent, target, arriveUt, vInf0, earliestUt):
  EscapeAim | null` (`EscapeAim = { plan, vInf, exitUt, exit, residual, miss }`), `ESCAPE_ANGLE_TOLERANCE` (2e-5
  rad), `CIRCULAR_ECCENTRICITY` (0.02).
- The finite capture: `transferMath.ts` `stateOnAnyConic(c, t)`, `planCaptureBurn(mu, r, v, nowUt, mass, eng,
  energy, floor, earliestUt): CapturePlan | null` (`CapturePlan = { burn, periapsis, lowest, feasible, periapsisUt,
  impulsive }`); `transfer.ts` `TransferPilot.capture: CaptureRecord | null` (`bodyId`, `periapsisUt`,
  `approachAltitude`, `ignitionUt`, `cutoffUt`, `plannedDeltaV`, `impulsive`, `lowestAltitude`, `floorAltitude`,
  `apoapsisShare`, `flownDeltaV`), constants `CAPTURE_GROUND_MARGIN` (10 km), `CAPTURE_RAISES` (3),
  `CAPTURE_WIDER_SHARES` (0.6, 0.9). tests/unit/solar-system/flightPlane.ts: `refuelStart(targetId, fromUt, toUt,
  floorInclinationDeg, parkingAltitude): Promise<RefuelStart>` (the cruiser in the high refuel orbit set for a window).
- The arrival for a moon: `transferMath.ts` `planMoonArrival(a: MoonArrivalInput): MoonArrivalPlan` (`{ flyby:
  FlybySequence | null; capture: CaptureSequence | null; choice }`), `captureSequence(a, rp): CaptureSequence |
  null` (`periapsis`, `inclination`, `captureDeltaV`, `nodeDeltaV`, `relativeSpeed`, `moonDeltaV`, `cost`,
  `duration`, `aim`), `arrivalAim(mu, sIn, vinf, W, rp): ArrivalAim | null` (`B`, `P`, `h`, `inclination`,
  `declination`), `approachOf(c): { sIn; vinf; B } | null`, `phasedApoapsis(mu, rp, apoapsis, tangent, tPeriapsis,
  P, W, track, maxSpan = 0.25): { apoapsis; meetUt; miss } | null`, `bodyTrack(orbit: TrackElements | null, muSum,
  osculating, r0, v0, nowUt): BodyTrack` (`at(t)`, `period`, `secular`), `closestOnTrack(c, t0, t1, track, samples =
  256)`, `closingPass(muMoon, rp, soi, factor, atLeast = 0): { speed; offset }`, `moonCaptureDeltaV`,
  `spheroidRadius(equatorial, polar, sinLat)`, `ARRIVAL_PERIAPSIS_STEPS` (400), `ARRIVAL_PERIAPSIS_TOP_SHARE` (0.5).
  `transfer.ts`: `TransferPilotOptions.arrival?: 'flyby' | 'capture'` (asked for: flown whatever it costs),
  `TransferPilot.arrival: ArrivalRecord | null` (`choice`, `byCost`, `flybyCost`, `captureCost`, `vinf`,
  `declination`, the sequence as planned: `periapsis`, `apoapsis`, `inclination`, `captureDeltaV`, `nodeDeltaV`,
  `relativeSpeed`, `moonDeltaV`, `periapsisFloor`, `captureFloor`, `approachAltitudeOwn`, `approachAltitudeAsl`; as flown: `flownPeriapsis`, `flownApoapsis`,
  `flownInclination`, `flownApseLatitude`, `phasedApoapsis`, `phaseAtNode`, `nodeBurn`, `nodeRadial`,
  `meetingDistance`, `meetingSpeed`), `TransferPilot.planetCapture: CaptureRecord | null` (the capture at the
  planet of a capture sequence); constants `RING_CLEARANCE` (0.02), `ARRIVAL_AIMS` (3), `ARRIVAL_AIM_TOLERANCE`
  (0.002), `ARRIVAL_AIM_MIN_LEAD` (6 h), `ARRIVAL_NODE_TRIMS` (2), `MEETING_TRIM_LEADS` (5, 0.5, 0.1 moon periods),
  `MEETING_SAMPLES` (512), `RENDEZVOUS_MATCH_MISS_SHARE` (0.25), `RENDEZVOUS_MATCH_TRIMS` (2),
  `RENDEZVOUS_MATCH_TRIM_MIN` (1 m/s), `RENDEZVOUS_TIMING_ALLOWANCE` (120 s), `RENDEZVOUS_CLOSING_SPEED` (1.25),
  `RENDEZVOUS_CLOSING_MIN_TIME` (600 s), `RENDEZVOUS_CLOSING_PERIOD_SHARE` (0.12), `RENDEZVOUS_LAST_CLOSING_LEAD`
  (900 s), `TINY_SPHERE_TRIMS` (2), `TINY_SPHERE_TRIM_LEAD` (120 s), `TINY_SPHERE_GROUND_SHARE` (0.25). GONE with
  the old rendezvous: `RENDEZVOUS_MATCH_STANDOFFS`, `RENDEZVOUS_PHASINGS`, `RENDEZVOUS_FINAL_TRIM_SHARE`,
  `RENDEZVOUS_MIN_PERIOD_SHARE`, `RENDEZVOUS_APSIS_OFFSET`. `fly(scenarioId, targetId, startUt, arrival?, refuel?,
  pilotOptions = {}, maxSimYears = 8)` of the flight test returns `arrival` and `planetCapture` too.
- `transferMath.ts`: `lambert(mu, r1, r2, tof, refNormal)`, `stateOnConic(c, t)`, `positionOnConic(c, t)`,
  `bodyStateAt(body, parent, t)`, `closestToMoon(c, t0, t1, moon, planet)`, `ejectionBurn(mu, r, v, vinf, nearDt):
  EjectionBurn | null`, `stateAfterBurn`, `aimDeparture(mu, r, v, nowUt, soi, origin, parent, muParent, target,
  arriveUt, vInf0, nearDt): DepartureAim | null`, `windowArc(w, departUt, tof)`, `bestWindow(w: WindowSearch):
  WindowArc | null`, `synodic`, `captureDeltaVFromExcess`, and v1's `hohmann`, `ejectionDeltaV`, `ejectionPoint`,
  `timeToDirection`, `captureDeltaV`, `meanOrbit`, `phaseAngle`, `relativeTo`.

### tools/bodies
- `node tools/bodies/activate.mjs [--dry-run] [--keep] [--skip-start-time]` (flies the mission: R1.4); `npx tsx tools/bodies/activate-check.ts --defs <root> [--reference <root>]`; `npx tsx tools/bodies/activate-flight.ts` (the flight alone, on the library of the layout it stands in); `npx tsx tools/bodies/stable-surface.ts [--bodies a,b] [--samples n] [--levels 3,2,1]` (R1.2); `tools/bodies/lib/layout.mjs`: `linkDir(target, at, links)`, `unlinkDir(at)`, `linksUnder(dir)`, `removeLayout(work, links, removeTree?)`.
- New in src/sim/orbit and src/sim/nav in the fix round (R1.3, finding 4): `surfaceRadiusInertial(system, bodyId, dirInertial): number`, `surfaceAltitudeEntryTime(system, o, altitude, tFrom): number | null`, `SURFACE_SHELL_MIN_STEP` (events.ts); `markerAltitudeAsl(system, marker): number | undefined`, `vacuumPeriapsisAltitudeAsl(system, patch): number` (patches.ts); `apsisAltitudesAsl(system, bodyId, r, v, ut): { apoapsisAltitudeAsl; periapsisAltitudeAsl }` (nav/readouts.ts).

### Added by the fix round's second builder (R2)
- `TerrainProvider.stableSurfaceBound(bodyId: string, lambdaMin: number): number | null` (the contract; R2.1).
- src/terrain/surfaceBounds.ts: `interface SurfaceProof { levelMin: number[]; levelMax: number[]; above: number[][]; slope: number[] }`,
  `bezierNet(q: Int16Array, scale: number, offset: number, cell0X: number, cell0Y: number, cellsPerCell: number, out: Float64Array): void`,
  `amplificationBound(def: BodyDef, globalMaxLevel: number, model: AmplificationModel, log2Band?: number): { rise: number; drop: number; basis: string }`,
  `stableBoundFromProof(proof: SurfaceProof, residentLevel: number, level: number, rise: number, quadReach: number, stableDrop?: number): number | null`,
  `slopeBound`, `shortestCell`, `collisionQuadReach`, `NET_SIZE`, `PROVEN_STABLE_LEVELS`; src/terrain/provenSurfaces.ts:
  `PROVEN_SURFACES: Readonly<Record<string, SurfaceProof>>` by content hash (generated).
- tools/bodies/terrain-bounds.ts (the exhaustive pass; R2.2); tools/bodies/sources/terrain-bounds.json (its record).
- src/sim/orbit/patches.ts: `PredictOptions.lostDistance?: number`; `horizon` absent no longer means 60 days (R2.3).
- src/sim/bodies: `SecularKeplerEphemeris.meanLongitudeRate: number`, `.meanDirectionAt(ut: number): Vec3`;
  `rotationModel(def: RotationDef, orbit: KeplerEphemeris | SecularKeplerEphemeris | null, bodyId: string): RotationModel`.
- src/sim/nav/readouts.ts: `computeOrbitalReadouts` states `apoapsisAltitudeAsl` and `periapsisAltitudeAsl`;
  src/sim/orbit/patches.ts: every marker with `altitude` states `altitudeAsl`, the entry marker
  `vacuumPeriapsisAltitudeAsl` (the contract's members of request solar-system-sim-6; R2.4).

## 3. Acceptance, measured

(The lines of the fix round after review 1 are in R2.7.)

(Machine shared with five other packages; timings provisional.)

| Criterion | Result |
|---|---|
| Every existing sim-orbits test passes unchanged on the 3-body library; trajectory guard green | Met with ONE assertion changed (the synthetic 'auto' SOI rule, section 0); 141+ sim-orbits tests pass; the trajectory guard and the golden pass (mission 36 of 36, three runs; section 0 for the shared-tree episode) |
| Staged library: Sun declination at Earth within 0.0035 deg of v1 over 2029-2031 | Met: 0 deg (the same expression; angle < 1e-12 rad) |
| checkStartConstraints passes for lunar-direct's start on the staged library | Met (tests/unit/solar-system/startTime.test.ts); findStartTime on the activated library REPRODUCES start-time.json (activate.mjs --dry-run) |
| Bodies within their Horizons tolerance through the runtime ephemeris | Met: all 29 judged bodies at the held-out instants (worst against tolerance: Mimas 9.14 of 10.9 deg, Miranda 1.69 of 1.85, the seven planets other than the Earth at most 0.088 of 0.1 deg; the Earth is NOT judged by this fixture and stands 0.4 to 0.7 deg from its J2000 place through 2050: R1.5); runtime = reference evaluator to 1e-11 relative |
| LEO departure with 3,600 m/s: earth soiExit and a heliocentric patch | Met: earth soiExit after 3.2 d, then a closed heliocentric patch of 442 d |
| Mars at 4,000 km 120 days later: a Mars patch WITH periapsis marker | Met: sun soiEnter at 117.8 d, Mars patch 4.3 d long, periapsis at 4,000 km (within 1 km) |
| Phobos' SOI (16.6 km) entered at 2 km/s | Met: the Phobos patch lasts about 16 s |
| A Neptune approach finds Triton | Met |
| Chain closest approaches against brute force at 1 s: 1 m, 0.1 s; cost at most 1 ms for three LEO orbits | Met (two LEO orbits, a 14 km/s head-on pass, a lunar arrival across an SOI change); 0.08 ms for three LEO orbits |
| Rails of every body and a craft at 1e7x for 250 years: phase error under 1 mm of arc; no NaN | NOT MET BY THE RAILS AS WIRED (review 1, finding 10; R1.6): the 1 mm holds for `propagateAtTick` (double-double reduction: 1.2e-5 mm of arc for a low orbit over 47,337 frames), which no rails call; the rails' `propagate` differs from it by 1.70 mm after 250 years (0.34 mm after 50; the review's measurement). No NaN: met, every body finite at every frame |
| Transfer pilot: Mars from 200 km with 6.5 km/s, three dates; Venus, Titan or Callisto, Phobos | MET, six whole flights, gated, re-flown at f695ac0 (delta-v left by the propellant read-out): Mars x3 (1,654 / 1,789 / 2,059 m/s of 6,517; bound e 0.959 / 0.959 / 0.960), Venus (2,220, e 0.934), Phobos (1,181; a closed orbit 14.6 x 15.3 km from its centre, inside its 16.6 km sphere and above its highest ground at 14.0 km, e 0.024), CALLISTO on the Albatross (753 of 10,234 m/s; bound e 0.663, periapsis 105 km, apoapsis 10,011 km; 1,038.2 d; 198 s wall) |
| THE LINE (the lead, 2026-11-30): Callisto whole on the committed deep-space ship, AND two of Mercury, Dione, Miranda by flight, each margin as flown | MET, by the propellant read-out. Callisto: 753 m/s left of 10,234 from the 200 km orbit. MERCURY: closes on THREE depot flights, 1,217 m/s left of 9,944 (four: 1,525 of 10,234). DIONE: closes on THREE depot flights, 683 m/s left of 9,944 in a closed orbit 951 x 1,152 km from its centre (its highest ground 565 km, its sphere 1,954 km); on four, 965 of 10,234; the reach table states 333 and 606. Miranda: not flown, and by the pilot's plan it does not close on the window tried (section 0 item 1) |
| The arrival for a moon, planned (added) | Each planning function against an independent calculation (tests/unit/solar-system/arrival.test.ts, 26 tests). `arrivalAim`, a state far out on the asymptote through its B-plane point turned into a conic, five cases: the periapsis radius within 0.01 %, the periapsis within 0.01 deg of the moon's plane, the inclination within 0.01 deg of asin(sin(declination) / sin(turn)). `planMoonArrival`: every burn of the sequence again from velocity vectors on the three conics (1e-3 m/s), the periapsis chosen the cheapest of a 50 km scan within 1 m/s, nothing offered within the rings' radii. `phasedApoapsis`: the two half ellipses flown by the simulation's Kepler code, the moon from the simulation's ephemeris: under 1 m from the tangent point for Dione, Callisto and Phobos (asserted: 5 km). `bodyTrack`: within 1 km of the ephemeris over 320 days for five moons (Dione 4 m, Callisto 391 m), where the snapshot's osculating conic is 149,049 km off after 140. `closingPass`: the periapsis of the pass to 1e-9. AS FLOWN at Saturn: periapsis 71,834 km for 71,914 aimed (0.11 %), the apse line 0.005 deg out of Dione's plane, 69.4 deg to it for 70.2 planned, the far-node burn 304.9 m/s for 306.0, Dione met at 3,988 m/s for 3,990, 2.5 km from the aimed point. The pilot reckons altitudes above the spheroid itself (`spheroidRadius`: the plan of a burn not flown yet works in radii from the centre): equal to the simulation's `surfaceRadius` to 1e-6 m (tested), and in flight equal to what the map's periapsis marker shows (`Marker.altitudeAsl`, 1c4ebd5): 11,566.4 km for both at Saturn, 165.0 km for both at Mercury |
| The capture as a finite burn (added) | Callisto: 3,373.7 m/s flown of 3,374.5 planned against the node's impulse of 3,367 (loss 8 m/s, 0.24 %), 460 s, lowest 100.7 km, the orbit left as planned (periapsis 91.8 km). Mercury: 5,095.2 flown of 5,095.8 planned against 5,020 (loss 76 m/s, 1.5 %), 861 s, lowest 91.4 km, periapsis left 60 km (floor 14.6 km). fleet-data's model charges these legs 0.8 % and its cap of 25 %. `planCaptureBurn` against an independent integrator: the same orbit within 0.1 % of the semi-major axis and 200 m of the periapsis |
| The escape as a finite burn (added) | Planned loss against the perigee impulse 54 m/s of 3,227 (1.7 %) from the kick orbit, flown within 0.7 m/s, 0.8 m/s of excess speed and 0.062 deg of the plan; the whole departure 6,397 m/s against 6,307 for one impulse from the parking orbit (1.4 %); lowest altitude 200 km. `planEscape` against an independent integrator: asymptote within 0.02 deg in the plane, excess within 1 m/s, on five orbits (tests/unit/solar-system/transferBurn.test.ts, 13 tests) |
| deltaVToOrbit: Mars, Jupiter, Mercury against hand values to 2 %; the table for 32 bodies with and without refuel | Met (Hohmann legs against a hand computation: within 2 %); the table with the broken-plane and seven-year columns: section 4 |
| Read-out heights independent of the cache (request island-core-3, added) | Met: `stableHeightAt` equal to the bit at the request's point before and after an unrelated 30 km disc is made resident, where `heightAt` moves 0.098 m (tests/unit/terrain-core/readoutHeight.test.ts); the Moon's pinned band 2,665.1 m |
| Terrain guard green; 27-body provider within 10 % of today's two-body provider; a body released after its last slot | Met: 27 bodies ('launchSystems') 625 ms and 162.8 MiB against the two-body provider's 737 ms and 162.8 MiB; release tested (every tile dropped). Guard: section 1 |
| Measured: heliocentric predictPatches (budget 20 ms); body snapshot for 32 bodies | 0.14 ms (LEO departure through the Sun's sphere), 0.24 ms (heliocentric Mars flyby); buildBodySnapshots 38.5 us |

## 4. Reach (deltaVToOrbit from a 200 km parking orbit; km/s; against the Albatross's 10.9 with full tanks)

The default profile (a direct Lambert arc, windows departing in the first synodic period from 2029-09-24) and
the profile with `{ brokenPlane: true, searchSpan: 7 years }`; the refuelled columns are before + after the
high-orbit refuel:

| Body | Default | Default, refuelled | Broken-plane + 7 y | Same, refuelled | Transfer (d) |
|---|---|---|---|---|---|
| mercury | 15.26 | 3.19 + 12.07 | 12.22 | 3.19 + 9.03 | 95 |
| venus | 3.65 | 3.19 + 0.46 | 3.61 | 3.19 + 0.41 | 161 |
| mars | 3.70 | 3.19 + 0.51 | 3.68 | 3.19 + 0.49 | 275 |
| jupiter | 7.26 | 3.19 + 4.06 | 7.27 | 3.19 + 4.08 | 944 |
| saturn | 8.38 | 3.19 + 5.18 | 8.37 | 3.19 + 5.18 | 1837 |
| uranus | 9.17 | 3.19 + 5.98 | 8.94 | 3.19 + 5.74 | 5793 |
| neptune | 9.26 | 3.19 + 6.07 | 9.08 | 3.19 + 5.89 | 13799 |
| moon | 4.05 | - | 4.05 | - | 5 |
| phobos / deimos | 4.27 / 4.38 | 3.19 + 1.08 / 1.19 | 4.25 / 4.36 | 3.19 + 1.06 / 1.17 | 275 |
| io / europa / ganymede / callisto | 13.14 / 12.10 / 10.93 / 10.30 | 3.19 + 9.95 / 8.90 / 7.74 / 7.11 | 13.12 / 12.06 / 10.88 / 10.23 | 3.19 + 9.93 / 8.87 / 7.69 / 7.04 | 966-980 |
| mimas / enceladus / tethys / dione / rhea | 14.48 / 13.82 / 13.29 / 12.80 / 12.28 | 3.19 + 11.29 / 10.63 / 10.10 / 9.60 / 9.08 | 14.44 / 13.77 / 13.22 / 12.72 / 12.18 | 3.19 + 11.25 / 10.57 / 10.03 / 9.52 / 8.99 | 1894-1939 |
| titan / iapetus | 7.66 (aerobraked) / 10.85 | 3.19 + 4.47 / 7.66 | 7.66 / 10.84 | 3.19 + 4.47 / 7.65 | 1577 / 1837 |
| miranda / ariel / umbriel / titania / oberon | 12.47 / 11.99 / 11.85 / 11.65 / 11.44 | 3.19 + 9.28 / 8.80 / 8.66 / 8.46 / 8.25 | 12.21 / 11.72 / 11.58 / 11.38 / 11.21 | 3.19 + 9.02 / 8.53 / 8.39 / 8.18 / 8.02 | 5603-5793 |
| triton | 11.42 | 3.19 + 8.23 | 11.09 | 3.19 + 7.90 | 12018 |
| ceres | 12.74 | 3.19 + 9.55 | 10.34 | 3.19 + 7.15 | 549 |
| pluto / charon | 18.91 / 19.14 | 3.19 + 15.72 / 15.95 | 12.63 / 12.86 | 3.19 + 9.43 / 9.67 | 24995 (68 y) |

**Whether "reachable and orbitable" holds for EVERY body, as built.** Not with the defaults: after the high-orbit
refuel Mercury (12.07), Mimas (11.29), Pluto (15.72) and Charon (15.95) exceed 10.9. (The first builder's text
named only Pluto and Charon; Mercury and Mimas were missed there; fleet-data's held table has all four.) With
broken-plane arcs and a seven-year window search, both built here (`ReachOptions.brokenPlane`; a long `searchSpan`
is searched one synodic period at a time): Pluto 9.43 and Charon 9.67 (a plane change of 1.69 km/s on the way, a
68-year arc, the cheapest in the 0.6-1.5 Hohmann-time range: long, but within the time model), Mercury 9.03 (its
eccentric orbit makes the first synodic period's windows poor): every body but MIMAS, which is short by 0.35 km/s
with full tanks after the refuel by any profile of this function (direct or broken-plane, the flyby or the
planet-capture way into a moon's orbit, a high-orbit or lunar-orbit refuel). What would close Mimas: about 0.4 km/s
more in the cruiser after the refuel, a second refuel point beyond the Earth, or an aerobraking pass in Saturn's
atmosphere (the profile aerobrakes only at bodies with a solid surface). Pluto and Charon need no second refuel.
Request -3 asks fleet-data to take the two options and the lead to put Mimas to Q17.
`SOLAR_SYSTEM_VERBOSE=1 npx vitest run tests/unit/solar-system/reach.test.ts --silent=false` prints the default
table and the four bodies with the options.

## 5. Requests

| Request | To | What | State |
|---|---|---|---|
| solar-system-sim-1 | island-core | the two defaults (items 1, 6), sunlight in the planet frame, altitude above the spheroid, the giants' floor, vessel targets, the terrain guard on bodies without terrain (item 7) | resolved (4c9a569, a7d53a5; item 7 in 26d272a); both library defaults stay as tested in defaults.test.ts |
| solar-system-sim-2 | lead | the two warp levels and the optional warp limits | held by the lead |
| solar-system-sim-3 | fleet-data, lead | the reach table with `brokenPlane` and a seven-year `searchSpan`; Mimas to Q17 | resolved by fleet-data (every body closes with a stated number of depot flights; six marginal and unflown) |
| solar-system-sim-4 | island-core | a craft in the Sun's sphere handed to the view as its reference-orbit offset (BLOCKING) | resolved (26d272a) |
| island-core-4 (to this package) | solar-system-sim | the Albatross's long departure dives into the air | resolved here (2098fa6, 86bd452): the long departure planned as a finite burn and flown under the prograde hold; Callisto whole. Its file also states what stays true of PilotCore (it ends a manoeuvre while slow engines spool down) |
| solar-system-sim-5, addendum 2 | fleet-data | DIONE AS FLOWN: three depot flights leave 683 m/s (the table: 333), four 965 (606); the table's `after` is 9,612 where the flights spend 9,261 and 9,269; its moon-orbit leg (4,919 + 85) is about 270 m/s over the flown arrival, and a coplanar sum where the approach is 18.9 deg out of Dione's plane; Callisto 753 m/s left from the 200 km orbit; MIRANDA IN DOUBT BY PLAN (not flown): 70 deg out of its plane, 10,095 m/s of impulses against 9,944 | open |
| solar-system-sim-5, addendum | fleet-data | flown since: Mercury closes on a DIRECT arc on three depot flights with 1,217 m/s left; the capture's loss is 1.5 % at Mercury and 0.24 % at Callisto, so the model's 25 % cap is refuted for a burn planned and held retrograde; Dione did not close on the rendezvous of 4874538 (superseded by addendum 2) | open |
| solar-system-sim-6 | lead (then flight-ui, map-multiplayer) | `Readouts.apoapsisAltitudeAsl` / `periapsisAltitudeAsl`, `Marker.altitudeAsl` / `vacuumPeriapsisAltitudeAsl`: the values above the surface of reference beside the reference-radius fields; the HUD and the map show them (review 1, finding 4) | open; this package's side built behind it |
| solar-system-sim-7 | shell-menu | one sentence on the rules screen: the Earth's frame, 0.4 to 0.7 degrees through 2050, windows about a day from the real dates (review 1, finding 11) | open |
| solar-system-sim-5 | fleet-data | the reach table against the flight: the depot count does not give the stated margin (Mercury 222 not 513, Miranda 132 not 423, at three depots); the departure loss model is about 200 m/s conservative for a prograde-held burn; Mercury rests on a broken-plane arc the pilot does not fly (direct: 8,575 m/s impulsive); Enceladus, Io, Mimas have no start a flight can be made from | open |
| island-core-3 (to this package) | solar-system-sim | read-out heights independent of the cache | resolved here: `pinnedBand`, `stableHeightAt`; island-core takes them in src/sim |

## 6. The transfer pilot and its flights

**The pilot** (src/pilot/generic/transfer.ts; its arithmetic in transferMath.ts, src/core imports only):
1. window: a porkchop of Lambert arcs between the origin's and the planet's osculating orbits from the snapshot
   (61 x 31 cells over 0.8 of a synodic period, times of flight 0.6-1.5 Hohmann times, refined by halving), costed
   as the 3-D periapsis burn from THIS parking orbit plus the capture at the planet (a moon: the speed relative to it
   where a flyby tangent to its orbit crosses it); rails warp until one orbit and 30 minutes before it;
2. departure: `aimDeparture` iterates the excess velocity so that the arc continues from where the patched conics
   hand the craft over at the origin's sphere (it leaves about 130 m/s faster than the asymptotic speed; aimed
   from the centres the 283-day 2030-12 arc missed Mars by 2.6 Gm, aimed through the sphere it enters Mars's sphere
   on the first guess); the node at the periapsis of that hyperbola on the parking orbit (`ejectionBurn`: the point
   of the smaller burn where the cone about the asymptote meets the orbit plane); a compass search on the predicted
   patches sets the periapsis at the planet;
3. corrections (heliocentric: 5 days after the burn and 10 days or a tenth of the cruise before the planet's
   sphere): the smallest burn that removes the error, Newton with the minimum-norm step (planner.ts) on the signed
   periapsis error (a moon: first the closest approach into 0.3 of its sphere, then its periapsis);
4. in the planet's sphere: for a moon an early correction (the moon on its osculating orbit) and up to three late
   ones inside three moon-orbit radii (the predictor's closest approach is then the pass itself: over a whole
   flyby it reports the first two minima in time, which against a fast moon are not the pass); in the target's
   sphere an approach correction when the periapsis is off by more than 10 % (best effort);
5. capture: retrograde at the periapsis into an ellipse of apoapsis 0.3 of the target's sphere (a wider one, down
   to 2 % inside the parabola, when the ship holds less than that needs). A capture that would sweep more than
   KICK_ARC of true anomaly at the periapsis speed is not flown on a node: `planHeldCapture` plans it as the finite
   burn it is under the SAS `retrograde` hold (`planCaptureBurn`: every candidate ignition from 1.3 burn times
   before the periapsis to 0.1 is integrated with the spool lag and judged by the lowest radius of its thrust arc
   and the periapsis of the orbit it leaves; the least delta-v that stays above the floor is kept) and `flyHeld`
   flies it, cut when the energy the tail leaves is the ellipse's. The floor: the air's top plus 10 %, or the
   body's DECLARED highest ground (`terrain.maxElevation`, not a height query) plus 10 km. A retrograde burn
   spread about the periapsis flies lower than the hyperbola and leaves a lower periapsis still (Mercury: approach
   at 163 km, lowest 91 km on the way, 60 km left): a plan below the floor raises the approach periapsis first
   (up to three times) and the approach correction is flown again.

**The long departure** (a burn that would sweep more than KICK_ARC of true anomaly, or any departure from an
eccentric orbit; `planLongDeparture`, `flyHeld`). A node holds one inertial direction: over a long arc it points
below the horizon before the node (island-core-4) and wastes thrust after it. So the pilot flies these burns as a
player does, under an SAS hold with the throttle, and plans each as the finite burn it is (`integrateHoldBurn`:
the thrust along the hold of the instantaneous state, the engines' first-order spool-up, the mass falling, the
throttle cut when the cut-off rule holds of the velocity THE CUT WOULD LEAVE after the spool-down tail; the same
rule is judged at every control tick in flight):
- perigee kicks while the schedule has one (`kickSchedule`: what the engines give in KICK_ARC at the perigee
  speed; the apoapsis below half the origin's sphere AND below 0.9 of the nearest any moon's sphere comes, so a
  kick orbit comes back: 261,000 km at the Earth, a 5.8-day orbit): hold `prograde`, cut on the energy. On the
  circular parking orbit the first kick is turned (its ignition shifted) so that the perigee it leaves is the
  point where an impulse leaves on the asymptote of the departure that follows the kicks' orbits;
- at the apoapsis of the last bound orbit a PLANE TRIM when the asymptote the transfer wants (an impulse aimed
  through the sphere, `aimDeparture`) lies more than 0.02 deg out of the orbit plane: hold `normal` or
  `antinormal` at the engines' least thrust, cut when the plane the tail leaves holds the asymptote. A prograde
  burn cannot leave its plane, and the plane is cheapest to turn there (Callisto: 0.6 m/s for 0.185 deg; in the
  escape burn about 50 m/s);
- the ESCAPE about the perigee: `aimEscape` iterates the wanted excess velocity until the coasting hyperbola of
  the planned burn, followed to the sphere, continues on the Lambert arc to the planet; inside it `planEscape`
  solves the ignition time (secant on the integrated burn) so that the hyperbola's asymptote is the wanted one
  in the orbit plane. Hold `prograde`, cut on the energy. Refused before ignition: a thrust arc or a kick orbit
  below the atmosphere's top plus 10 %; an apse line the solve cannot turn (more than 0.06 deg left); a burn the
  tanks do not hold.
No plan of any phase is made while an engine still thrusts (`enginesThrust() > 0`: the tick waits).

**The arrival for a moon** is decided once, far out (at the first heliocentric correction; on a take-over, in the
planet's sphere), by cost, between two ways (`planMoonArrival`; the choice and both costs are in
`TransferPilot.arrival` and in the flight's log):
- THE FLYBY: the approach hyperbola itself passes the moon, tangent to its orbit, and the one burn is the capture
  at the moon. Its cost is the capture from the speed relative to the moon, which the approach's angle out of the
  moon's plane sets: the hyperbola crosses that plane at asin(sin(declination) / sin(turn)).
- THE CAPTURE SEQUENCE: a capture at the planet, deep, into a far ellipse (apoapsis 0.3 of the planet's sphere);
  at the far node of the moon's plane one burn; the moon met on the tangent pass. Its cost is the sum of the
  three impulses at the periapsis radius that makes it least, of the radii from the pilot's periapsis for the
  planet upward that keep every crossing of the ring plane RING_CLEARANCE clear of the rings the planet's
  definition states (`BodyDef.rings`; the ring plane is the planet's equator, from its orientation in the
  snapshot). No body is named: the planet's air, shape and rings and the moon's orbit are read from the definitions.
A moon whose sphere a tangent flyby crosses in under an hour (TINY_MOON_CROSSING) is always reached by the
capture sequence; `TransferPilotOptions.arrival` asks for one way.

As flown, the choices: DIONE flyby 7,933 m/s (the approach 18.9 deg out of its plane: met at 8.2 km/s) against
4,648; CALLISTO 3,374 against 3,087 (7.5 deg out of its plane); PHOBOS 1,866 against 1,572. The capture sequence
every time. Both ways flown from one start (the Callisto arrival leg, a hyperbola set for the flyby): 3,564 m/s by
the flyby, 3,436 by the capture sequence.

**The capture sequence, step by step** (`arrivalTick`):
1. THE AIM, in the cruise and again in the planet's sphere (at its edge, then each time four fifths of the time
   to the periapsis are gone, when off by more than 0.2 % of the B vector): Newton with the minimum-norm step on
   the two components of the planned planet patch's B vector against `arrivalAim`: the hyperbola along the same
   asymptote that rounds the planet the way the moon goes with its PERIAPSIS IN THE MOON'S PLANE at the radius the
   plan chose. Dione: 11.4 and 9.8 m/s in the cruise, 5.5 at 100 days and 2.8 at 20 days before the periapsis.
2. THE CAPTURE at that periapsis as a finite burn under the retrograde hold (`planHeldCapture`, as at a target),
   cut at the energy of the ellipse whose period brings the moon to the tangent point (`phasedApoapsis`, the moon
   on `bodyTrack`: its orbit definition with rates and fitted mean motion, oriented by its state in the snapshot;
   the osculating conic the pilot used before is 149,049 km off Dione after 140 days). The floor of the burn is
   the air's top plus a tenth above the SPHEROID under the periapsis (`spheroidRadius` at its latitude; Saturn's
   mean sphere is 2,036 km below its equator), or the declared highest ground plus 10 km above the sphere of the
   reference radius (what terrain heights are measured from), whichever is higher: never a height query.
   A plan below the floor raises the aim and the approach is aimed again.
3. AT THE FAR NODE of the moon's plane (the apoapsis when the apse line lies in that plane; whichever of the two
   makes the sequence cheaper: on an orbit a third of a degree from the moon's plane the node wandered to 104 Mm
   of 170, where the burn was 556 m/s for 60) ONE BURN, Newton on four residuals of the orbit it leaves: the plane
   (two), the periapsis on the moon's orbit, the moon's arc from the tangent point at that periapsis. Its normal
   part turns the plane, its prograde part raises the periapsis, its radial part takes what the capture's cut
   left of the timing. Then up to two trims of what the burn left.
4. THE TANGENT PASS, trimmed at five, a half and a tenth of the moon's period before it on the pilot's own
   closest approach along the moon's track (a few tenths of a metre per second each).
5. THE MOON. One with a sphere to capture in is entered on the pass and captured at its periapsis (Callisto:
   1,371 m/s on a node). A TINY one: the pass is aimed at the point of the moon's orbit a standoff BEHIND it (two
   spheres, and never less than the craft covers in RENDEZVOUS_TIMING_ALLOWANCE at the speed of the pass: a match
   burn that runs a stage dry and fires the next ended 23 km further on at Phobos, whose two spheres are 40 s of
   flight). Behind, not beside: beside Dione at two spheres the planet's tide shears the craft past at 155 m/s.
   The velocity match there is all of the relative speed but a closing speed, aimed by a Lambert arc about the
   planet at a pass beside the moon whose periapsis is the orbit radius (`closingPass`: 1.25 times the least speed
   that reaches that radius from the sphere's edge; a craft at rest beside a moon with a well falls onto it).
   Then trims onto that arc, closing burns (Newton on the periapsis about the moon; the third and fourth 15
   minutes before the sphere), the capture at the periapsis, trims toward the circle TINY_ORBIT_BAND_SHARE of the
   way from the highest ground to the sphere.

**A moon met on the flyby** (when the planner chooses it, or it is asked for): the heliocentric corrections and
the first one in the planet's sphere solve, by Newton on three residuals of the planned planet patch
(`flybyResidual`), for the PROGRADE hyperbola whose periapsis lies on the moon's orbit in the moon's plane (the
B-plane point, two components) with the moon at that point at the periapsis time. The closest approach alone,
which the pilot used before, is also met by a pass that crosses the moon's orbit steeply on the way in: flown so,
the capture at Callisto would have been 12,327 m/s.
The pilot also takes over in the planet's or the target's sphere (a start on the arrival hyperbola, or a resumed
flight). It reads the snapshot and the definitions only and acts through PlayerCommands and ControlInputs.

**The flights** (tests/unit/solar-system/transferFlight.test.ts, gated: minutes of CPU when whole; the starts from
tests/unit/solar-system/flightPlane.ts):

```
SOLAR_SYSTEM_FLIGHTS=1 SOLAR_SYSTEM_VERBOSE=1 node tools/dev/heavy.mjs --class=cpu -- npx vitest run tests/unit/solar-system/transferFlight.test.ts --silent=false
SOLAR_SYSTEM_FLIGHTS=arrival ...        # the five arrival legs only (two minutes)
SOLAR_SYSTEM_FLIGHTS=mars,venus ...     # the whole flights of those targets
```

| Flight (whole, gated) | Start | Measured, end to end |
|---|---|---|
| Mars 1 (transfer-leo-200) | 977493600, plane 19 deg; window 2030-12-24, 283 d | departure 3,669, correction 54.9, late 1.1, capture 1,148: 4,872 m/s of 6,517; bound e 0.959, periapsis 213 km; 284 d; 15 s wall |
| Mars 2 | 1050422400, plane 56.4 deg; 2033-04-16 | 3,595 + 48.3 + 2.6 + 0.9 + 1,062 = 4,709 m/s; e 0.959, periapsis 200 km; 201 d; 16 s |
| Mars 3 | 1119636000, plane 19 deg; 2035-06-26 | 3,643 + 122.4 + 0.3 + 2.4 + 700 = 4,467 m/s; e 0.960, periapsis 219 km; 208 d; 14 s |
| Venus | 991573200; 2031-06-05, 128 d | 3,749 + 28.5 + 6.4 + 0.6 + 525 = 4,309 m/s; e 0.934, periapsis 284 km; 130 d; 15 s |
| Phobos | 1119636000 (the 2035 Mars window) | By the capture sequence (the plan at day 7: flyby 1,866 m/s, capture sequence 1,572; the approach 2.5 deg out of Phobos's plane). Departure 3,644.8, correction 131.3, late 0.5, aims 2.2 and 0.4; capture at Mars under the retrograde hold 698 (23 s; lowest 196.9 km, floor 184.5 km); at the apoapsis 62.5 (15.4 of it radial); trims 1.4 and 0.3; meeting trims 1.1, 0.8, 1.3; the match 785.5 (it ran the stage dry and fired the next; the craft ended 23 km further on, inside the 97 km standoff); trim 4.1, closing 1.9, capture about Phobos 22.3: a closed orbit 14.6 km x 15.3 km from Phobos's centre (its highest ground 14.0 km, its sphere 16.6 km), e 0.024; 1,181 m/s LEFT of 6,517 by the read-out (the rendezvous of 4874538: 524); 218.0 d; 64 s wall |
| Callisto (transfer-albatross-leo-200, 10,234 m/s) | 947581200; parking plane 21.57 deg; window 2030-01-25, 910 d | MET, by the capture sequence. Kicks 1,888.4 and 1,228.3 m/s, plane trim 0.6, escape 3,279.7 (planned 3,280.4; excess 8,794.2 of 8,795.0 m/s, 0.062 deg from the wanted asymptote): as before. The arrival decided at day 20: flyby 3,374 m/s (Callisto met at 4,988 m/s, 10.4 deg to its plane) against the capture sequence 3,087 (436 + 1,197 + 1,454). Correction 62.7 planned (164.5 on the flyby), late 7.9, aim 1.6; capture at Jupiter under the retrograde hold 445.4 (planned 446.0; 70 s; periapsis 85,301 km, lowest 13,809 km above the equator, floor 521 km); apoapsis 13,727 Mm (phased: 0.947 of the 0.3-sphere apoapsis), 40.5 deg to Callisto's plane, the apse line 0.005 deg out of it; at the far node 58.7 d later 1,260.6 (801 prograde, 973 normal, 17 radial); trims 15.1 and 3.3; meeting trims 0.7, 0.0, 0.2; capture about Callisto 1,371.3 on a node: bound e 0.6632, periapsis 105.2 km, apoapsis 10,011 km; 753 m/s LEFT by the propellant (9,481 spent; the flyby flight of 6e1506b spent 9,914 and left 320); 1,038.2 d (the flyby: 919.7); 198 s wall (150 s of it before the escape) |
| MERCURY, three depot flights (the cruiser in the refuel orbit: 200 km x 370,000 km, 9.41 d; 171.5 t LH2 = 36.5 t after the 3,195 m/s raise + 3 x 45 t; 9,944 m/s) | at the apoapsis 1.5 revolutions (14.11 d) before the perigee passage of the window, about 850 days after 2030-01-11 (`refuelStart`; argument of perigee 252.77 deg; the Moon no nearer than 1.85 of its sphere); the direct arc of 95.3 d | MET. Plane trim 0.1 m/s; escape 3,643 (planned 3,643; the perigee impulse 3,520: loss 124, 3.5 %; 1,006 s; excess 9,333.5 of 9,334.1 m/s, 0.034 deg off); corrections 3.9 and 0.3; approach 16.2; capture under the retrograde hold 5,095.2 (planned 5,095.8; the node's impulse 5,020: loss 76, 1.5 %; 861 s; approach at 163 km, lowest 91.4 km): bound e 0.8627, periapsis 61.4 km, apoapsis 31,477 km; 1,217 m/s LEFT by the read-out (8,727 spent); 109.4 d; 26 s wall |
| MERCURY, four depot flights (180 t, full: 10,234 m/s) | the same start | MET. Escape 3,650 (loss 131; 1,042 s), capture 5,086.9 (the node's impulse 5,006: loss 81; 888 s; lowest 54.9 km): bound e 0.8648, periapsis 24.3 km (floor 14.6 km), apoapsis 31,531 km; 1,525 m/s LEFT; 26 s wall |
| DIONE, four depot flights (180 t, full: 10,234 m/s) | at the apoapsis of the refuel orbit 1.5 revolutions before the perigee passage 208 days after 2030-01-11 (`refuelStart`; the Moon no nearer than 4.91 of its sphere); the direct arc of 1,718 d | MET. Plane trim 0.5 planned; escape 4,522.3 (planned 4,522.9; the perigee impulse 4,310: loss 213, 4.9 %; 1,234 s; 0.071 deg off). The arrival decided at day 21: flyby 7,933 m/s against the capture sequence 4,648 (598 + 306 + 3,744). Corrections 11.4 and 9.8 planned onto the B-plane aim; in Saturn's sphere aims 5.5 (100 d out: 50,461 km off an aim 361,345 km out) and 2.8 (20 d out); capture at Saturn under the retrograde hold 595.5 (planned 595.9; the impulse 595.7; 117 s; periapsis 71,834 km, 11,566 km above the equator, floor 1,160 km, inside the rings' inner radius of 74,658 km): apoapsis 16,319 Mm, 69.4 deg to Dione's plane, the apse line 0.005 deg out of it; at the far node 138.6 d later ONE burn of 304.9 (303.1 normal, 28.8 retrograde, 15.1 radial); trims 11.2 and 2.5; meeting trims 0.2, 0.5, 0.5; the tangent pass 2.5 km from its aim, 3,915 km behind Dione at 3,988 m/s; the match 3,759.5 (it leaves 202 m/s of closing), trims 21.8 and 4.3, closing 25.9, capture about Dione 104.3: a closed orbit 951 km x 1,148 km from Dione's centre (its highest ground 565 km, its sphere 1,954 km), e 0.094; 965 m/s LEFT by the read-out (9,269 spent; the plan's burns sum to 9,384, the pilot's record to 9,141); 2,009.6 d, 282 of them about Saturn; 88 s wall |
| DIONE, three depot flights (171.5 t: 9,944 m/s) | the same start | MET. Escape 4,511.5 (the lighter ship), capture at Saturn 595.4, the far-node burn 304.7 (13.5 radial), the same sequence: a closed orbit 952 km x 1,152 km from Dione's centre, e 0.095; 683 m/s LEFT of 9,944 (9,261 spent); 88 s wall |
| Arrival legs (`SOLAR_SYSTEM_FLIGHTS=arrival`), re-flown at f695ac0 | the planet's sphere on each window's hyperbola | Mars 1,174 m/s, e 0.960, 5 s; Venus 601, e 0.934, 5 s; Callisto with the flyby asked for 3,564 (e 0.645; 77.6 d; 30 s) and by the planner's capture sequence 3,436 (e 0.654; 213.1 d; 42 s; the start is the flyby's hyperbola, so the first aim moves the periapsis from 1.9 Gm to 85 Mm at the sphere's edge); Phobos 1,620 (e 0.057, 14.7 x 16.5 km from its centre; 46 s; the old rendezvous: 1,986) |

EVERY FLIGHT RE-FLOWN AT THE FINAL CODE (f695ac0, 2026-12-01, with the foundations' fix round complete in the tree:
the proven elevation tops of ce99092, the open patch about the root to the lost distance, the chain search's
edges, the shown altitudes of 1c4ebd5; `SOLAR_SYSTEM_FLIGHTS=1`: 15 tests, 15 passed; the same numbers as at
66fe027 an hour earlier), delta-v left by the propellant read-out, against the last run before this round (pilot
6e1506b, tests 4874538):

| Flight | Left at f695ac0, m/s | Before | What moved it |
|---|---|---|---|
| Mars 1 / 2 / 3 | 1,654 / 1,789 / 2,059 of 6,517 | the same | nothing: the same to the metre per second |
| Venus | 2,220 of 6,517 | 2,220 | nothing |
| Mercury, three / four depots | 1,217 of 9,944 / 1,525 of 10,234 | the same | nothing |
| Phobos | 1,181 of 6,517 | 524 | this round's pilot: the capture sequence (no capture at Phobos's orbit radius, no reversal of 320, no phasing of 425) |
| Callisto | 753 of 10,234 | 320 | this round's pilot: the planner takes the capture sequence (3,087 against the flyby's 3,374 by plan); 118 days longer |
| Dione, three / four depots | 683 of 9,944 / 965 of 10,234 | failed with 1,110 left and about 2,200 still needed | this round's pilot |
| Arrival legs: Mars, Venus | 1,174, 601 spent | the same | nothing |
| Arrival leg: Callisto | 3,564 spent (flyby asked for), 3,436 (the planner's) | 3,564 | the planner's choice |
| Arrival leg: Phobos | 1,620 spent | 1,986 | this round's pilot |

The foundations and the island changed under these flights on the same day (the provider refuses an unloaded
body: R1.1; the closest-approach scan to the ends of its window: dfdc307; the atmosphere event above the spheroid:
a426c1e; no solid sphere in a giant: a2b470e). None moved a flight that this round's pilot did not move: the
five node-path flights and both Mercury flights repeat to the metre per second. The provider's refusal stopped
the first Dione run (a planned path through Rhea's sphere); the tests then held the terrain by hand, and since
f695ac0 the island holds it (below).

ON THE PROVEN TOPS (ce99092: the declared highest ground of the away bodies rose; the pilot's floors and orbit
radii read `terrain.maxElevation`, so they moved with it), flight by flight, at 0cc251e against the same flights on the
old tops an hour earlier:
- Mars x3, Venus: the capture is a node burn at 213 / 200 / 219 km and 284 km, above the air; no ground floor is
  in their plans. Unchanged.
- Mercury (top 4,567 to 5,724 m): the held capture's floor is the reference radius plus the top plus 10 km: 14.6
  km above the equatorial radius. The orbit the burn leaves has its periapsis at 60.0 km (three depot flights) and
  22.9 km (four): above it both times. The plans (5,096 and 5,088 m/s) and the margins (1,217 and 1,525) are
  unchanged.
- Callisto (top 296 to 5,004 m): by the capture sequence the capture about Callisto is a node burn at a
  periapsis of 105.2 km, 100 km above the new top: unchanged, 753 m/s left. The flyby arrival leg's held capture
  has its floor at 15.0 km (10.3 before) and leaves its periapsis at 45.9 km: plan unchanged, 3,564 m/s.
- Phobos (top 2,941 to 2,963 m: 14.02 to 14.04 km from its centre): the orbit radius aimed at goes from 14.91 to
  14.93 km; the orbit flown is 14.6 x 15.3 km as before; 1,181 m/s left both times.
- Dione (top 2,069 to 3,180 m): the orbit radius aimed at goes from 1,050.0 to 1,050.7 km; the orbit flown 951 x
  1,148 km (e 0.0938; 0.0934 on the old top); 683 and 965 m/s left both times.
ONE FAULT OF THIS ROUND FOUND ON THE WAY AND FIXED (0cc251e): af918e5 measured the ground floor from the spheroid
under the periapsis, as it measures the air's; terrain heights are metres above the sphere of the REFERENCE
radius. At Mercury's capture latitude that put the floor 1 km lower than it should be (13.6 km for 14.6; the
flights left 22.9 km and more). The air's floor stays on the spheroid; the ground's is on the reference radius;
the capture floor is the higher of the two.

THE GROUND HELD BY THE ISLAND (f695ac0, on the tree with island-core's efd300b to 9ddb28b): the first flights in
which no terrain is loaded by hand. The provider is created with `preload: 'launchSystems'` (the Earth and the
Moon); every other body is loaded by the island when a member or a planned path comes within reach of its ground,
with the clock held (`terrainPending`, which `runHeadless` awaits) until it is in. `SOLAR_SYSTEM_FLIGHTS=1`: 15
tests, 15 passed; nothing threw, nothing was refused (`terrainRefusal()` null at every await); every margin is
the one of the table above, to the metre per second:

| Flight | Left (or spent), m/s | Holds of the clock | Their wall time | Away bodies loaded |
|---|---|---|---|---|
| Mars 1 / 2 / 3, Venus | 1,654 / 1,789 / 2,059, 2,220 | 0 | 0 | none: the capture orbits (200 km and more) stay above the ground ceiling |
| Mercury, three / four depots | 1,217 / 1,525 | 2 / 1 | 0.13 s / 0.13 s | Mercury (124 and 132 ms) |
| Dione, three / four depots | 683 / 965 | 2,246 / 2,234 | 0.75 s / 0.47 s | Dione, and Rhea for planned paths through its sphere at the far-node burn (five loads of 73 to 104 ms in the three-depot flight, one of 83 ms in the other) |
| Callisto | 753 | 1,158 | 0.32 s | Callisto (162 ms) |
| Phobos | 1,181 | 49 | 0.19 s | Phobos (127 ms) |
| Arrival legs: Mars, Venus | 1,174, 601 spent | 0 | 0 | none |
| Arrival legs: Callisto by the flyby / by the capture sequence | 3,564 / 3,436 spent | 1,390 / 2,467 | 0.30 s / 0.32 s | Callisto (118 and 73 ms) |
| Arrival leg: Phobos | 1,620 spent | 78 | 0.21 s | Phobos (108 ms) |

In all 9,625 holds for 2.8 s of wall time in about nine minutes of flights. Thirteen of them are loads (73 to 162
ms each); the rest settle in under a millisecond: they come in runs while a node is planned near a moon (each
evaluation of a plan whose path reaches the moon is a hold) and inside the moon's sphere. The island's slot
holds one away body: about Saturn the plans that cross Rhea's sphere make it load Rhea and Dione in turn.

Callisto against the plan and the tables: deltaVToOrbit states 10.30 km/s (default) and 10.23 (broken-plane, seven
years) from the 200 km orbit; fleet-data's table, with its loss model and no refuel, 10,792; flown 9,481 by the
propellant (the flyby flight of 6e1506b: 9,914). The departure cost 90 m/s over its impulse (1.4 %).

DIONE against the plan, the table and the flight that failed (four depot flights; three in brackets):

| Leg | Plan (impulses) | Reach table (`npx tsx tests/unit/fleet/reachTable.ts`) | Flown (the pilot's planned burns) |
|---|---|---|---|
| Departure from the refuel orbit | 4,310 (the perigee impulse) | 4,179 + 188 of loss, planned by integration, + 201 for the plane change of its broken-plane arc: 4,568 | 4,522.3 (4,511.5): loss 213 |
| Cruise corrections | - | 40 allowed | 11.4 + 9.8 planned |
| At Saturn, into Dione's orbit | 598 + 306 + 3,744 = 4,648 | `capture at` 4,919 + 85 of loss: 5,004 | aims 8.3; capture 595.5; far node 304.9, trims 13.7; meeting trims 1.2; match 3,759.5, trims 26.1; closing 25.9; capture about Dione 104.3: 4,839 |
| After the refuel, in all | 8,958 | 9,612 | 9,269 (9,261) by the propellant read-out |
| Left | - | 606 (333) | 965 (683) |

Against the flight of 4874538, which had spent 9,124 m/s when it stopped at Saturn with about 2,200 still to
match Dione and the closing and capture after that: this one ends in orbit about Dione having spent 9,269. At
Saturn that flight spent 64 + 1,271 + 570 (the reversal) + 2,347 + 434 (the phasing and its trim) = 4,686 and had
not met Dione; this one spends about 4,730 by the read-out for the whole arrival. The navigated arrival is worth
about 2,300 m/s.

Against the reach table (section 4; deltaVToOrbit aerobrakes where it can, the pilot captures by burning):
Mars 4.47-4.87 km/s flown against 3.70 (aerobraked) and about 4.6 propulsive; Venus 4.31 against 3.65 aerobraked;
Phobos 6.09 against 4.25 (the table's moon-orbit model is the coplanar sum; the flight pays a 320 m/s reversal and
the phasing). Venus 3,743 + 603 = 4,346 of 6,517
(deltaVToOrbit 3.65 with aerobraking). Wall time: the departure half about 10 s, the arrival legs 2-11 s; a whole
flight is expected near a minute once the cruise runs on rails at the top level. Departure halves: scratch tool
of the second builder (the test's starts, stopped at the end of the burn); the arrival legs: the gated test.

**The rendezvous with a tiny moon** is step 5 of the capture sequence above. `rendezvousTick` holds what is left of
the old one: the closing burns from beside the moon and the wait for its sphere. The capture at the moon's orbit
radius, the reversal at the apoapsis, the phasing orbit, its trim and the trim on the predictor's closest-approach
marker are gone (the pilot no longer reads that marker anywhere in the capture sequence: it searches the moon's
track itself; the flyby path's late corrections still read it, and dfdc307 keeps it to the end of a pass).

**The mission and the golden at 86bd452.** The change is in src/pilot/generic/transfer.ts and transferMath.ts and
two test files; `grep` finds no importer of either outside tests/unit/solar-system, so the mission cannot move
through it. Run once in the shared tree (`node tools/dev/heavy.mjs --class=cpu -- npm run test:mission`,
2026-11-30, with island-core's uncommitted src/sim/island, src/sim/world and tests/mission/golden.json in the
tree): 36 of 39; the three that fail are the trajectory guard's (399 samples where the recording has 400), which
island-core's work in progress moves, not this package.

**The marginal bodies.** Mercury: flown, closes on three depot flights (above); the two things that made it
marginal in the table do not hold in flight: the direct arc of the pilot's porkchop (8,575 m/s impulsive) is
cheaper than the table's broken-plane number once the losses are the flown ones, and the capture loses 1.5 %, not
the model's 25 %. DIONE: flown, closes on three depot flights with 683 m/s left (the table: 333) and on four with
965 (606): its table row is conservative by about 350 m/s, for the reasons in the table above. Miranda: not flown,
in doubt by the pilot's plan (section 0 item 1). Enceladus, Io, Mimas: contact-docking's (section 7). The tank
states are never hand-set: `refuelledLoad` (transferFlight.test.ts) computes them from fleet-data's `cruiserOf`,
`depotOf` and `costed` (what the ascent left, less the raise with its loss, plus 45 t per depot, up to 180 t).

**Measured on the way** (the defects fixed here): the old Stumpff form lost the long arcs (1 - cos z cancels near
the upper bracket); a departure aimed by the arc between the centres misses by gigametres; a compass search moves
prograde first and spent 1,106 m/s on a correction that Newton does with 12; the Albatross's slow-spool engines
leave up to 83 m/s of a burn unflown by PilotCore's cut-off (src/pilot/core.ts, not this package's: a burn ends
untrimmed above 6 m/s left; the corrections absorb it); a cost that let an encounter with a large periapsis error
cost more than a near miss made the search leave Jupiter (fixed: MOON_MISS, NO_ENCOUNTER, NOTHING_FOUND).

## 7. For the next packages

- **universe-directory**: `boundaryOf(bodyId, r, v, rules.expiry.lostDistance)` is the 'lost' and
  'photosphere' query; the planning service calls are listed in section 2; forecast chains for passive vessels
  can use `propagateAtTick` (exact phase at any lead).
- **session-switch**: re-run tests/unit/solar-system on `LocalSession` (they are session-free except the transfer
  flight tests, whose commands are in section 6). The whole flights need request -4 first; the arrival legs
  (`SOLAR_SYSTEM_FLIGHTS=arrival`) run today and are the cheap part of the gate.
- **bodies-activation**: `node tools/dev/heavy.mjs --class=cpu -- node tools/bodies/activate.mjs --dry-run`, then
  without `--dry-run`: both fly the mission on the activated library and pass only on the golden flight (R1.4).
  NO BODY MAY BE SWITCHED ON before island-core's side of review 1 is in (R1.1): on a lazy body the provider now
  refuses every height query until the island holds the body. Switch the terrain consumers to `preload: 'launchSystems'` (request -1 item 6: realWorld.ts:73,
  game.ts:182). After the activation the shipped root is the Sun: request -4 must be in first, or every craft that
  leaves the Earth's sphere is broken in the shipped game too. The reach table's four open bodies: request -3.
- **flight-ui (the HUD and the MFD)**: show `readouts.periapsisAltitudeAsl` and `readouts.apoapsisAltitudeAsl`, and
  judge "below the surface" and "inside the air" on them (R2.4); `readouts.target.closestApproaches[0]` is the next
  periapsis while the vessel orbits its target (R2.3, finding 8).
- **map-multiplayer (the map's labels)**: show `marker.altitudeAsl` and `marker.vacuumPeriapsisAltitudeAsl` (R2.4).
- **island-core**: the trigger of the terrain regime from `stableSurfaceBound` per body (R2.1: twelve away bodies
  need more than the rules' 2 km); `lostDistance: rules.expiry.lostDistance` to the rails' and the planning's
  `predictPatches` (R2.3, finding 7).
- **contact-docking**: relative state and LVLH are in src/sim/nav/target.ts (port alignment is yours).
  FOR THE FLIGHT OF ENCELADUS, IO OR MIMAS FROM A DOCKED START (fuel moved in a coast, the empty depot undocked
  before the next burn), what the transfer pilot has and what it must gain:
  - What it flies as it is. The docked assembly is one vessel to the pilot: `refuelStart`, the plane trim and the
    escape are planned on `Readouts.mass` and the armed engines' thrust at the time of each plan (`planEscape`
    integrates the burn at whatever the assembly weighs, and the cut is on the energy, not on a duration). It
    needs of the docked vessel: `Readouts.mass` the whole assembly's; `Readouts.deltaVTotal` counting only the
    propellant the engines can draw (a drop tank feeds no engine), or the pilot refuses an escape it could fly;
    the cruiser's engines found armed in `VesselSnapshot.parts` of the active vessel.
  - Where the coast is. The transfer (45 t at 40 kg/s: 1,125 s a port) goes right after the escape burn's tail:
    in `planLongDeparture` the `then` of the held `departure` burn, before `go('cruise')`. The craft is then on
    the escape hyperbola about three days from the sphere's edge and the pilot does nothing until the first
    correction five days after the burn (`correctionDelay`): room for a few hundred transfers. The escape of a
    Saturn window burns about 40 % of the assembly's mass (4.5 km/s): more room in the cruiser's tanks than two
    depots hold, so both empty there. Later coasts, if a rule ever wants them: 139 days from the capture at the
    planet to the far node, 140 from there to the tangent pass.
  - What it must gain: one phase between the escape and the cruise. For each docked depot: the transfer command,
    a wait at a warp level at which transfers run (the pilot's `warpFor` goes on rails: if a transfer does not
    run on rails, `cruiseWarp(true)` for its 1,125 s), the tank levels read from the snapshot until the depot is
    empty or the cruiser full, then the undock command for that port. The pilot must stay on the cruiser
    (`activeVesselId`) after the `undocked` event. No plan is carried across the undock (each reads the mass
    when it is made); the first correction, five days later, also takes out what the undock's push left.
  - Commands it would issue, which `PlayerCommands` does not have today (the contract has the `undocked` event
    and no command for either): a resource transfer between two parts across a port (source, destination,
    resource, amount or all), and an undock of a port.
  - What the arrival planner already says of them (`planMoonArrival` on the cheapest direct arc of the 400 days
    from 2030-01-11, impulses only; all three are tiny by the crossing rule, so: the capture sequence, the match
    behind the moon, the closing, a circular orbit a third of the way from the highest ground to the sphere):
    ENCELADUS: departure 4,327; the approach 19.1 deg out of its plane; capture at Saturn 625 at 71,914 km + 244
    at the far node + 4,964 at the moon (met at 5,096 m/s): 10,159 m/s. MIMAS: 4,320; 629 + 217 + 5,732 (met at
    5,821): 10,899. IO: 3,181; 7.2 deg; 498 at 85,474 km + 479 + 5,815 (met at 6,827): 9,973. Dione's flight
    spent 311 m/s over its own impulses (9,269 against 4,310 + 4,648), 172 of it in the match, closing and
    capture at the moon. The capture orbit's periapsis lies inside the rings' inner radius and the tangent pass outside their
    outer one for Enceladus and Mimas (238,400 and 184,800 km against 136,780).
  - What is not proven for them: a match burn of 5 to 7 km/s as ONE node burn (Dione's was 3,760 m/s in 13
    minutes and left 76 m/s to two trims; Io's would be about 20 minutes). The standoff allows two minutes of
    timing error at the speed of the pass; a burn that long wants the hold on the target-relative retrograde
    marker (section 0 item 0).
- **map-multiplayer**: targetApproach markers from `targetApproachMarkers`; `Patch.bodyPosAtEnd` stays the body
  at the patch end (the at-intercept anchor is computed on the map side, RENDER_API 19.1).
