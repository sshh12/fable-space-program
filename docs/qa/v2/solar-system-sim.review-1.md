# Review of solar-system-sim (foundations) at 00faa44

**Verdict:** universe-directory can build on the frames, the body system, the predictor and the chain search as they stand (pass `horizon` for escape paths, finding 7; mind the chain search's two edges, finding 9). bodies-activation cannot activate on it yet: findings 1 and 2 are blockers for that step, 3 to 6 are majors on the bodies it turns on.

Scope: everything but the transfer pilot and its flights (`src/pilot/generic/transfer*.ts`, not read). Independent, adversarial; nothing in the repository was changed except this file. Two one-line changes named in finding 2 were made in the scratch worktree only, to separate causes.

## How this was checked

- **Tree:** a clean detached worktree of 00faa44 outside the repository, `node_modules` and `data/tiles` as junctions. Junctions removed first, then the worktree, then the scratch directory. Main has since moved to ffb3be9; not reviewed. Line numbers are at 00faa44.
- **Probes:** nine scratch vitest files of my own (deleted with the scratch directory; each finding says how its probe was built). The independent parts: a two-body propagator in eccentric-anomaly differences (not the package's universal-variable form), brute-force event and minimum searches by bisection, JPL "approximate positions" Table 1 typed from the published table, hand formulas for reach. All heavy runs through `tools/dev/heavy.mjs --class=cpu`, one at a time.
- **The package's own suites on the clean tree:** `npx vitest run src/sim/orbit src/sim/bodies src/sim/frames src/sim/nav tests/unit/sim-orbits tests/unit/solar-system` plus terrain-core's `lazyResidency`, `readoutHeight`, `sharedStore` and `terrain-guard`: 22 files, 206 tests pass, 10 skipped (the gated flights).
- **The mission on the shipped library** (the harness's `fly()`, with the scratch change to the pilot of finding 2 in place, which is a no-op there): `eed7f024d2b5831e`, 596,933 steps, 17 milestones: the golden.
- **Two slips of mine:** one `tsc --noEmit` over the worktree ran outside the gate (about a minute, early on); a copy of my logs sat beside the scratch directory for a few minutes and is deleted.
- **Session probes** run on `createSession` with the staged library, scenario starts of kind `state` and `landed`, terrain `preload: 'launchSystems'` (what `tools/sim/realWorld.ts:75` passes).

## Findings

### 1. BLOCKER: on a lazily loaded body the ground does not exist for the physics until a trigger measured against the datum loads it

- **Where:** `src/terrain/provider.ts:299-310` (`heightAt` answers 0 for a lazy body that is not loaded; `:280-287` only counts it), `:312-324` (`pinnedBand` is Infinity, `stableHeightAt` the datum). Consumers that take the number as ground: `src/sim/island/frames.ts:91` (the coarse height of every rails impact event), `src/sim/island/island.ts:1543-1558` (the radar altitude that decides the terrain regime and the disc request). Hand-off section 7 tells bodies-activation to switch to `'launchSystems'`; request -1 item 6 says "the World's terrain policy already requests discs with `ensureLoaded` before contact". That sentence is not true.
- **Evidence (probe F7):** Iapetus, a pass built 2.5 km below the highest sampled ground (11,416 m; periapsis 8,916 m above the datum, 443 m/s), started 236 km up, flown with the runner's loop (await `terrainPending`, step or `advanceRails`).
  - `preload: 'launchSystems'`: the craft **survives**, on rails throughout; lowest height above the true ground **-2,508 m**; 2,581 samples below the ground; loaded bodies at the end `earth, moon`; `unloadedQueries.iapetus` 17,108.
  - `preload: ['earth','moon','iapetus']`: same flight ends in touchdown, explosions, `impact` fates, 9 m above the ground.
  - Mimas, same construction at 135 m/s: loads and impacts under both settings, because the speed is under `requestSpeed`. The outcome depends on which trigger happens to fire.
  - Probe F3: `stableHeightAt` before and after `loadBody` differs at 200 of 200 points, up to 18,614 m on Mars and 21,838 m on Iapetus, and returns to the datum after the last slot is released.
- **Exposure:** any airless body whose relief exceeds the 2 km radar trigger and whose low orbit is faster than 200 m/s: Ceres (+17.4 km), Iapetus (+11.5), Io (+8.1), Tethys (+7.4), Charon (+6.9), Pluto (+6.5), Mercury (+4.6), Ariel (+2.8).
- **Fix:** (a) the island loads the resident pyramid of its body at every hand-over into a body with terrain and holds it under a body slot, gated by `terrainPending`; (b) the provider never hands the simulation a plausible number for an unloaded body: throw, or answer `maxElevation` with `complete: false` so rails events and warp gates err on the safe side; (c) keep F7 as a test: a pass below the summit of a lazy body must end in contact.

### 2. BLOCKER for the activation step: on the activated library the Earth-Moon mission fails, and the tool's dry run passes

Not this package's files except the tool; found while checking item 7.

- **Evidence:** in the scratch worktree I ran `node tools/bodies/activate.mjs --skip-start-time` for real, then flew `lunar-direct` with the mission harness.
  - As it stands: **"Crew lost: G-LOC / fatal deceleration" at MET 457 s.** The pilot goes `m2Ascent` to `seco` in 0.04 s at 2,469 m/s and falls back into the air. Cause: `src/pilot/missionPilot.ts:140` takes `defs.rootBodyId` as the launch body (uses at `:153`, `:217`, `:1189-1199`, `:1332`); the root is now the Sun.
  - With that one line pointed at the site's body (scratch only): all 17 milestones, but **another flight**: lift-off at T+10 s instead of T+600 s, 604,481 steps, hash `3766bacf5c121704`. Cause: `src/sim/view/snapshot.ts:273` produces `Readouts.launchWindow` only when `a.bodyId === system.rootId`, so on the pad of a Sun-rooted library it is null (for a player too).
  - With that condition removed as well (scratch only): **`eed7f024d2b5831e`, 596,933 steps, every milestone at the golden's time.** The body system, the predictor and the terrain of this package move no bit of the original flight.
- **The tool:** `--dry-run` printed "dry run passed" on the library that fails the mission. Its re-baseline block (`tools/bodies/activate.mjs:150`) is fixed text, and its reason for a new golden ("the Sun direction at the Earth changes by rounding") is wrong: the direction is bit-equal (probe A, 2,000 instants) and so is the flight.
- **Fix:** the two root-body conditions (lead, island-core; MIGRATION_V2:340 already expects the pilot's to be re-validated); the dry run flies the mission in its temporary layout and compares with `golden.json` instead of printing a list; drop the golden and the trajectory guard from that list once it does.

### 3. MAJOR: a resident pyramid is 65.4 MiB, pinned, and nothing ever releases one

- **Where:** `src/terrain/provider.ts:141` (384 MiB default), `:261` (pinned under `__resident:<id>`), `src/terrain/tileStore.ts:202` (the request is rejected, not evicted for). No caller of `release` exists in `src/`; the `TerrainProvider` contract has no such member; the island's `policy.drop` (`island.ts:786`, `:1150`, `world/debris.ts:64`) forgets the disc and keeps the provider's slot. Slots are per vessel (`vessel:<id>`, `impact:<id>`).
- **Evidence:** probe F1: 510 tiles, 65.4 MiB per body at resident level 3 (Deimos, level 2: 16.2 MiB). Probe F3b, default budget, `'launchSystems'`, one slot per lander: Mars ok (229 MiB), Phobos ok (295), Ganymede ok (360), **Titan rejected**: "68553180 bytes of new tiles do not fit the budget of 402653184 bytes (377395164 in use, 0 evictable)". The island turns a rejected request into a throw at the next step.
- **Consequence:** Earth, the Moon and three more bodies is the ceiling of one provider; a session that leaves landers on four other bodies, or a shard with players on six, dies. "A body is released after its last slot" is true of the provider's API and never happens in the simulation.
- **Fix:** `release` in the contract and called where the island drops a vessel's slot; resident level 2 for lazy bodies or a budget derived from the bodies held; an over-budget load as a typed result the session can act on; the per-body cost in the hand-off (server-persistence sizes the shared store from it).

### 4. MAJOR: this package's altitudes on an oblate body are above the mean sphere, while altitude, air and floor are above the spheroid

- **Where:** `src/sim/nav/readouts.ts:163-164` (apoapsis and periapsis altitude), `src/sim/orbit/patches.ts:321, 357, 369, 372` (marker altitudes, `vacuumPeriapsisAltitude`), `src/sim/orbit/warp.ts:127, 132` (terrain shell and altitude limit from `body.radius`), `src/sim/orbit/events.ts:179` (one atmosphere shell at the equatorial radius for every latitude). The brief: "`surfaceRadius` ... used by altitude, atmosphere sampling, warp limits and the navball switch".
- **Evidence (probe G3, session read-outs):**

| Case | True height above the spheroid | `altitudeAsl` | `periapsisAltitude` |
|---|---|---|---|
| Jupiter, equatorial circle at 72,266 km | 774 km (air top 474 km) | 774 km | **2,355 km** |
| Saturn, equatorial circle at 61,622 km | 1,354 km (air top 1,054 km) | 1,354 km | **3,390 km** |
| Jupiter, polar pass, periapsis 974 km above the pole's 1-bar level | 974 km | n/a | **-2,083 km** |

  The warp ladder allowed index 7 at Jupiter, which the limits table (1,049 km for it) grants only for the mean-sphere altitude. The polar pass is predicted to end at an `atmosphereEntry` marker "at 2,055 km".
- **Consequence:** a pilot who sets a 1,000 km periapsis for an equatorial capture at Jupiter is 581 km below the 1-bar level; the floor is at -62 km.
- **Fix:** apsis and marker altitudes above `surfaceRadius` at the point's body-fixed direction (the markers carry latitude and longitude); warp shells from `surfaceRadiusRange`; the atmosphere event from the spheroid under the track; the lead corrects the contract's "above the reference radius".

### 5. MAJOR (island-core and dynamics; found here): a giant has a solid sphere at its mean radius

- **Where:** `src/sim/island/environment.ts:99` (`terrainHeight` is 0 without terrain) with `src/sim/dynamics/contact.ts:167, 281` (ground at `env.radius + terrainHeight`). Contact is not switched off for `surface: 'none'`.
- **Evidence (probe K, state one step before the loss):** polar orbits with periapsis 500 km above the top of the air over the pole.
  - Jupiter: lost at +2,449 s, "Crew lost: Impact", first event `touchdown`; `|r|` **69,911.0 km** (the mean radius), latitude 65.8 deg, 2,338.9 km above the spheroid, dynamic pressure 0 Pa.
  - Saturn: `|r|` **58,232.0 km**, latitude 62.0 deg, 2,717.8 km above the spheroid, 0 Pa.
- **Consequence:** poleward of about 40 degrees the mean-radius sphere of Jupiter stands above the top of its air; at the pole it is 3,057 km above the 1-bar level (Saturn 3,868 km). No orbit may dip below it there. At Uranus and Neptune it sits inside the air (389 and 281 km above the polar 1-bar level): an aerobraking pass near a pole meets ground.
- **Fix:** no ground contact on a body without a surface; the floor rule (`belowFloor`, spheroid-based, correct) is the only end.

### 6. MAJOR: the closest-approach scan loses a minimum within one sample of either end of its window

- **Where:** `src/sim/orbit/events.ts:428-436` (interior sample minima only; no test at `tFrom` or `tTo`).
- **Evidence:** probe H4: a 26.6-day Earth orbit that passes the Moon at 82,590 km (outside the sphere); the scan's step is period / 64 = 9.99 h. The marker for the pass is present 72, 24, 12, 8 and 6 h before it and **absent 4 h, 2 h, 1 h and 15 min before it**; `Readouts.target` then names the next approach (96,510 km in 303 h). Probe C3 (first two markers against brute-force minima on closed patches): Saturn to Titan 146 of 150 (four first minima at +0.05 to +0.1 d missed), Earth to Moon 149 of 150 (a minimum at 0.994 of the patch), Sun to Mars 148 of 150.
- **Consequence:** the HUD reads entry 0 as THE approach; the transfer pilot's late corrections read this marker (second pass).
- **Fix:** the two end intervals by the sign of the range rate, as `chainApproach.ts:205` does.

### 7. MINOR: an open trajectory about the root is predicted for 60 days

- **Where:** `src/sim/orbit/patches.ts:51, 180`. ARCHITECTURE 8.4 asks a horizon scaled to the patch, capped at 40 years.
- **Evidence:** probe I2: a heliocentric escape path built to enter Jupiter's sphere 200 days ahead. Default: `[sun:horizon(60 d)]`. With `horizon: 400 d`: `[sun:soiEnter(156 d) jupiter:soiExit(89 d) sun:horizon]`. Flight is unaffected (rails re-look every 60 days).
- **Fix:** run an open root patch to the rules' lost distance or `MAX_PATCH_SPAN`. Until then universe-directory passes `horizon` for forecast chains.

### 8. MINOR: inside the target's own sphere the target read-out has no approach

- **Where:** `src/sim/nav/readouts.ts:147` (`targetId !== bodyId` guards the whole block).
- **Evidence:** probe G6, Moon targeted: before the crossing `closestApproaches` holds the periapsis (17,474 km, 1,361 m/s); from the crossing tick on it is `[]` while the patch list still carries the periapsis marker.

### 9. MINOR: chain search, two edges

- **Where:** `src/sim/orbit/chainApproach.ts:203` (a minimum in the last sample interval of the span is skipped), `:174` (two open conics get 64 samples per piece whatever their dynamics).
- **Evidence:** probe C6 against 1 s brute force: 291 of 300 pairs agree to 0.1 s and 1 m. The nine: two LEO pairs whose third approach lay 20 and 37 s before the span's end; three hyperbola pairs with two minima inside one 8,100 s sample; four far shallow minima (30,000 km and more).

### 10. MINOR: the 1 mm of arc at 250 years is met by a function nothing calls

- **Where:** `src/sim/orbit/longLead.ts` (`propagateAtTick`); rails call `propagate` (`src/sim/island/rails.ts:49-53`). The hand-off says so.
- **Evidence:** probe I3, low orbit on the tick grid: the two differ by 0.007 mm after 1 year, 0.07 mm after 10, 0.34 mm after 50, **1.70 mm after 250**.

### 11. MINOR: the Earth is in the equinox-of-date frame, every other body in J2000

- **Where:** `src/sim/bodies/ephemeris.ts:289-318` inverted (the lead's decision, ARCHITECTURE 8.2).
- **Evidence:** probe A1 against JPL Table 1: Earth 0.414 deg in 2030, 0.554 in 2040, 0.694 in 2050 (1.40 deg per century: the general precession), 1.08 million km in 2030. Every other planet is within 0.11 deg through 2050. The hand-off's "planets at most 0.088 of 0.1 deg" leaves the Earth out without saying so.
- **Fix:** a sentence in the hand-off and on the rules screen; windows from Earth fall about a day from the real dates.

### 12. MINOR (island-core, world): three things depend on the step sequence

- `LocalSession.stateHash()` hashes the count of advances (`src/sim/world/stateHash.ts:58`), so it differed in every one of my 43 path comparisons, also where the vessel state was bit-equal. It cannot serve as a tick-purity check.
- One of 13 runs that crossed a sphere with `step()` ended with the attitude quaternion one ulp off (`q.y` 0.4320086626418974 against ...973), position and velocity bit-equal (probe B7, entry 1e-4 tick after a tick).
- Probe B5, a pass 3 km inside Phobos's sphere (13.6 km from its centre, under its highest ground at 14.0 km): flown in one advance, zero physics steps; flown in 0.5 s advances, 81 physics steps and a state 1.6e-5 m away. Whether the session integrates depends on where an advance lands.

### 13. MINOR: sphere events are found to 1e-3 s

- **Where:** `src/sim/orbit/events.ts:23`.
- **Evidence:** against bisection to 1e-9 s the session's entries are 1.3e-4 to 6.6e-4 s late; that is 6.6 cm after three days past the Moon, 4.2 mm at Neptune. Deterministic. A tolerance of 1e-6 costs a few Brent steps.

### 14. MINOR: the dry run deletes a tree that holds junctions to `src` and `node_modules`

- **Where:** `tools/bodies/activate.mjs:164` (`fs.rmSync(work, { recursive: true, force: true })`).
- **Evidence:** on Node 24.16.0 a recursive `rmSync` unlinks a junction and leaves its target (tested on a throwaway pair of directories, single and chained). The safety is the runtime's, not the tool's.
- **Fix:** unlink the two links before the delete.

### 15. MINOR: `tidalLock` needs a frozen ellipse

- **Where:** `src/sim/bodies/bodySystem.ts:250` passes only a `KeplerEphemeris`; `rotation.ts:52` then throws "needs a 'kepler' orbit" for a kepler orbit with rates. No staged body does this today.

## Checked and sound

1. **Sphere changes, continuity:** Earth to Sun, Sun to Mars and back, Earth to Moon and back, Ganymede to Jupiter to Callisto to Jupiter (Lambert-built), Neptune to Triton and back: session against my patched-conic reference 0 to 6.6 cm; position residual per tick across a crossing at most 3.9 mm at 1.5e11 m; no velocity step beyond gravity times the tick.
2. **30 AU:** Sun to Neptune entry at 4.5e12 m (ulp 0.98 mm): 4.2 mm from the reference; the hand-over subtracts the child's state about its parent, never two root positions (`rails.ts:61-65`, `patches.ts:268-281`).
3. **Tick purity of the vessel state:** one advance, random chunks (0.2 s to 3e8 s mean), `step()` across every crossing, `advance()` at the top warp level: bit-equal position, velocity and attitude in 46 of 48 comparisons (the two: finding 12).
4. **Grazes and ticks:** Phobos sphere grazed 0.03 m, 30 m and 3 km deep (3.7 to 1,141 ticks inside): found, deterministic; the 1 s hysteresis holds a 31 ms graze in Phobos's frame for 1.001 s (3.2 m from the exact conic, harmless). Entry placed on a tick, half a tick and +-1e-4 tick from one: same body and bits by both paths.
5. **Long coasts:** 10 years after a slow Earth escape: 0.04 mm from the reference. 250 years on a solar escape (47,335 frames at 1e7x): finite at 1,205 AU, 0.27 m from the reference. Nothing ends the flight there: `boundaryOf` answers `lost` at 101 AU and has no caller yet (universe-directory's). A lunar orbit with its apoapsis 200 km past the sphere: one clean exit, no ping-pong.
6. **Planets:** Mercury to Neptune within 0.003 to 0.11 deg of JPL Table 1 at 2030, 2040, 2050 (that table's own accuracy is what I can verify to). Drift when warped far: Saturn 1.8 deg by 2230, 5.1 by 2500; finite to +100,000 years, no validity edge.
7. **Velocity and bounds:** velocity equals the finite difference of position to 2.5e-7 for all 31 orbits (the difference's own limit); `bounds()` held at 12,400 samples.
8. **Constants:** gravitational parameters within 0.07 % of JPL (Moon +0.042 %, v1's value; Charon 0.2 %); spheres within 0.4 % of published Laplace radii; the Moon's and the Earth's pinned. No sphere reaches into a sibling's, past its parent's or into its parent's air. Phobos: sphere 16.56 km over highest ground 14.02 km.
9. **Rotation:** spin equals the derivative of the orientation to 8.7e-7; poles of Mars, Jupiter, Saturn, Uranus, Venus, Mercury, the Moon and the Sun within 0.03 deg of the IAU values; every moon keeps its face to its planet within 9 deg (Mimas 8.98; bodies-ephemeris quoted 4.0).
10. **Staged against shipped:** Sun direction at the Earth bit-equal at 2,000 instants; the Moon bit-equal; the Earth's file differs in `parent`, `soiRadius`, `orbit` only.
11. **Propagation:** 15,840 states against the independent solver, at most 1.1e-10 relative (the period's conditioning at 121 revolutions); |e - 1| down to 1e-12 against Barker's equation 3.6e-9; 20 degenerate states (exactly circular, parabolic, radial, at rest, below the surface, inside a child's sphere) through `predictPatches` and the read-outs: no throw, no NaN.
12. **Encounter search:** 3,912 passes by Phobos, Deimos, Moon, Mars, Earth, Triton, Mimas, Charon (60 % within 0.5 % of the sphere's edge, 30 % along or against the child's motion, 30 m/s to 30 km/s): 0 missed, 0 false, times within 2.5e-4 s. Three-revolution search: 260 of 260 against brute force, 230 of them on a later revolution.
13. **Cost:** `predictPatches` LEO 0.003 ms; LEO departure through the Sun's sphere with Mars targeted 0.17 ms; heliocentric 0.08 to 0.55 ms; Jupiter and Saturn systems 0.22 and 0.48 ms. Worst found: LEO with a far node and the Moon targeted 5.5 ms (the 20,000-sample cap). Chain search: three LEO orbits 0.082 ms; LEO against a 10-day ellipse over 30 days 22.7 ms.
14. **Chain search on collisions:** 400 pairs of eccentric orbits built to meet near periapsis: 400 found.
15. **Wire patches:** an orbit rebuilt by `patchOrbit` from a JSON round trip is within 2.3 mm of the original after 10 years.
16. **Terrain bounds and cost:** 11 bodies, 40,000 coarse and 7,500 fine samples each, all inside the definition's range; bodies whose tiles are the bare reference surface get procedural relief (Ganymede -156 to +36 m, Callisto -85 to +20 m in five discs). 0.3 to 2.9 us per band-limited query, 11 to 20 us on the collision surface.
17. **Terrain determinism:** 10,800 heights bit-equal between two providers with other cache sizes and load orders. `stableHeightAt` unchanged at 200 points with six discs resident and after 100 discs of eviction churn (Mars, Moon, Iapetus), where plain `heightAt(150 m)` moves up to 75 m. Across cube edges and corners, 12,000 pairs up to 6.8 mm apart: steps at most 4.3 mm.
18. **Touchdown:** `landed` starts on the Moon, Ganymede, Phobos, Mars, Titan, Iapetus: at rest after 60 s (surface speed 0.0000 m/s, radar 0 to 1.4 m), nothing lost.
19. **Navigation:** Lambert, 2,963 arcs, 1.8e-12; `deltaVToOrbit` (Hohmann, no aerobraking) within 0.02 % of my hand values for Mars, Jupiter, Mercury, Venus, Saturn, Neptune; signs of range rate, LVLH and relative velocity as documented; range and range rate continuous across the Moon's sphere (8e-5 m); navball finite, mode kept.
20. **The mission's hash and the bodies:** `stateHash.ts` holds the clock, each vessel's state about its body, body ids, modes, plan, milestones, fates; nothing of the body system directly. See finding 2 for the proof that activation leaves it equal.

## Acceptance

| Line of the brief | State | Evidence |
|---|---|---|
| sim-orbits tests unchanged on the 3-body library; trajectory guard green | **Proven**, one assertion changed as stated | 206 tests; golden flight reproduced |
| Sun declination within 0.0035 deg of v1; start constraints | **Proven** | 0 rad; dry run reproduces `start-time.json` |
| Bodies within their Horizons tolerance through the runtime | **Claimed** for moons (their fixture test passes); planets **proven** to 0.11 deg against Table 1 | Earth excluded: finding 11 |
| LEO departure, Mars patch with periapsis, Phobos at 2 km/s, Triton | **Proven** | their tests; my 700 Phobos passes; Triton entry flown |
| Chain approaches against brute force, 1 m and 0.1 s; 1 ms for three LEO orbits | **Proven** with finding 9 | 291 of 300; 0.082 ms |
| Rails for 250 years at 1e7x, phase under 1 mm, no NaN | No NaN **proven**; the 1 mm **only for an unused function** | finding 10 |
| Transfer pilot flights | not in this pass | |
| `deltaVToOrbit` to 2 % for Mars, Jupiter, Mercury; table of 32 | **Proven** for six planets; the rest of the table **claimed** | 0.02 % |
| Terrain guard green; 27-body provider within 10 %; a body released after its last slot | Guard **proven**. The 10 % holds because 25 bodies are not loaded. Release: the API yes, the simulation **never** | findings 1, 3 |
| Measured prediction cost under 20 ms; snapshot cost | **Proven** (0.55 ms worst heliocentric); snapshot cost **claimed** | |
| Scope: `surfaceRadius` used by altitude, air, warp limits | **Partly**: not in read-outs, markers, warp events | finding 4 |
| Scope: horizon per patch (8.4) | **Partly**: one revolution by default (stated), 60 days on open root patches | finding 7 |
| Scope: lazy residency, shared store interface | **Done**; unsafe as wired | findings 1, 3 |
| Scope: activation tool with dry run | **Done as briefed**; passes a library on which the mission fails | finding 2 |

Not checked: the transfer pilot; launch windows beyond plausibility (two a day to the Moon, two in 800 days to Mars); a sphere change of an integrated (thrusting) vessel; the renderer's bake against the collision surface (the terrain guard stands for it); the body snapshot cost.

**One line:** universe-directory yes, with `horizon` passed for escape paths; bodies-activation no, until the lazy-terrain hole and the two root-body conditions are closed, and not on the giants until findings 4 and 5 are.
