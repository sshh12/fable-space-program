# Second pass on solar-system-sim (foundations) at 9ddb28b

**Verdict: yes, the bodies may be switched on.** Every finding of the first review that I rebuilt a probe for is gone or stated as agreed, no path I could build reaches the ground of an away body without the body held first, contact comes within 31 ms of the true first meeting on the worst ground I could find, and the original flight is the golden one on the shipped and on the activated library. Eight new findings, all minor. One thing should travel with the activation: the HUD and the map still show the mean-sphere altitudes (finding 4's screens, their owners named below), which misleads a pilot at the giants.

Scope: the fix round on findings 1 to 15 and what it built (docs/handoff/solar-system-sim.md R1 and R2, docs/handoff/island-core.md 0.3, 0.4, 5.6). Not the transfer pilot, not the pass over the Earth's and the Moon's tiles. Nothing in the repository was changed except this file.

Words used below: the **top** of a body is `elevationRange(body).max`; the **gate** is the top + 2,100 m (a member under it, or whose periapsis is, is "within reach" and its island holds the body); the **stable surface** is the level-2 surface `stableHeightAt` answers; **B** is `stableSurfaceBound`; **T** = max(2 km, (B + 100 m) / 0.65) is the radar altitude above the stable surface at which the terrain regime begins.

## How this was checked

- **Tree:** a clean detached worktree of 9ddb28b under `out/scratch/sss-review-2/wt` (git-ignored), `node_modules` and `data/tiles` as junctions. Junctions removed first, then `git worktree remove`, then that directory alone. The old scratch path was not touched. Main has since moved to 60dfbf8; not reviewed. Line numbers are at 9ddb28b.
- **Probes:** eight scratch vitest files, rebuilt from the first review's notes, with the same seeds where the comparison needs the same cases (C1, C3, C6). The truth for every ground comparison is a provider of my own with complete data loaded about the points (the whole body in the scan), and the independent two-body propagator of the first pass. Session probes run on `createSession` with the staged library and `preload: 'launchSystems'`, in the runner's loop (await `terrainPending`, then step or `advanceRails`) unless said.
- **Suites, through the gate, in the worktree:**
  - `node tools/dev/run-mission.mjs` on the shipped library: **39 of 39** in 147 s, which asserts the golden `d534fd6218d2189d`.
  - `node tools/bodies/activate.mjs --dry-run`: start time reproduced; the flight on the activated copy is root sun, 32 bodies, 17 milestones, 596,915 steps, `d534fd6218d2189d`: "THE GOLDEN FLIGHT"; `git status` clean after it.
  - The package's and the fix round's suites (`src/sim/orbit src/sim/bodies src/sim/frames src/sim/nav src/terrain tests/unit/sim-orbits tests/unit/solar-system tests/unit/terrain-core` and the three lazy-body and giant files of the island): 50 files, 459 tests pass, 15 skipped (the gated flights).
  - The activation FOR REAL in the worktree (`node tools/bodies/activate.mjs --skip-start-time`): its `data/defs` then holds 32 bodies rooted at the Sun, and the tool's own flight is the golden one. The harness's `fly()` on it: root sun, 32 bodies, stopped `done`, 17 milestones at the golden's times, 596,915 steps, `d534fd6218d2189d`, 0 incomplete terrain queries, cheat counter 0. `node tools/dev/run-mission.mjs` on it: **39 of 39** in 141 s.
- **One slip of mine:** the second batch of probes was started detached with `&` instead of as a tracked background command. It went through the gate, one command at a time, like the others.

## The first review's findings

| # | State | Evidence from the rebuilt probe |
|---|---|---|
| 1 | **Gone** | F7, Iapetus: pass 2.5 km under the summit of the stable surface (8,900 m up, 443 m/s, started 236 km up). Contact (touchdown, parts destroyed) at +3,674.37 s, centre of mass 9.8 m above the true ground, never under it. On demand and resident: the same events, 23,916 steps and 2,826 advances, hash `4d229d63886aea23` both. Mimas at 135 m/s: contact at +3,680.27 s, hash `df400c3ef3dbe662` both. Before a load all seven surface queries throw `TerrainNotLoadedError` on Mars, Iapetus and Callisto; `elevationRange` answers. More under "attacked" below |
| 2 | **Gone** | The dry run flies the mission and compares with the golden (above). My own activation, for real in the worktree: root sun, 32 bodies, 17 milestones, 596,915 steps, `d534fd6218d2189d`; the whole mission suite on the activated library 39 of 39 |
| 3 | **Gone**, one residue (N2) | A held body is 16.15 MiB; with a lander 26.6 to 28.0 MiB. Eight landers fit (378 of 384 MiB); the ninth is refused with a typed result, nothing thrown; one released, it fits. All released: 162.8 MiB, as at creation. 60 landings on 10 bodies in turn: 162.8 MiB after every tenth, peak 192.0. In a session, 30 hops over 10 bodies: only the body in hand loaded, peak 191 MiB |
| 4 | **Gone in the simulation; the screens not yet** | Jupiter, equatorial circle 774 km above the spheroid: `altitudeAsl` 774, `periapsisAltitudeAsl` 774 (the old field 2,355), marker `altitudeAsl` 774; warp max index 6, which is what the limits give for 774 km (it was 7). Saturn: 1,354 (old 3,390), index 7. Polar pass 974 km above Jupiter's pole: `periapsisAltitudeAsl` 974 (old -2,083), no entry marker. Entry over the pole: marker `altitudeAsl` 474 km (the air's top), `vacuumPeriapsisAltitudeAsl` -300. **Left:** `src/ui/model.ts:341-384, :737`, `src/ui/hud/hud.ts:1276`, `src/ui/mfd/mfdPainter.ts:192` and `src/map/labels.ts:58` still read the old fields in the shared tree: the HUD says 2,355 km for 774 and calls the polar orbit "below the surface". flight-ui and map-multiplayer, with the activation |
| 5 | **Gone** | Polar passes 500 km and 100 km above the air at Jupiter and Saturn: flown on rails in 0 steps, alive, lowest 973.8 and 573.8 km (Jupiter), 1,554.3 and 1,154.3 km (Saturn) above the spheroid. A periapsis 300 km under the 1-bar level: burned up 232.8 km above the spheroid at radius 67,386 km, which is 2,525 km INSIDE the mean-radius sphere, with no touchdown (Saturn: 468.4 km up, radius 55,637 km). The floor itself was not reached: heating ends the craft first |
| 6 | **Gone** | H4: the marker of the pass (82,590 km) is present 72, 12, 6, 4, 2, 1, 0.25 and 0.02 h before it and gone 0.02 h after. C3, same cases: first two markers against brute-force minima 150 of 150 for Earth to Moon, Sun to Mars and Saturn to Titan (149, 148, 146 before) |
| 7 | **Gone** | I2, the escape built to enter Jupiter's sphere: with no option `[sun:soiEnter(156 d) jupiter:soiExit(89 d) sun:horizon]`, 0.07 ms; with the lost distance the last patch ends after 9,537 d. Six other open paths (a 45 km/s escape, a barely open one, radial, near-radial, from 30 AU, an inbound hyperbola): 0.04 to 0.15 ms, 0.21 to 0.84 ms with Mars targeted, 4.3 ms with Mercury targeted over 26 years. The entry search behind it: 3,912 passes of the first review 0 missed, 0 false; 750 outbound escapes whose periapsis lies before the window (the case of the new speed bound) 0 missed, 0 false |
| 8 | **Gone**, one residue (N6) | G6: with the Moon targeted the approach (17,474 km, 1,361 m/s) is listed before, at and after the sphere crossing |
| 9 | **Partly** | C6, the same 300 pairs: 296 agree to 0.1 s and 1 m (291 before); no reported approach that is no minimum. The two LEO pairs and the three hyperbola pairs are fixed. The four far shallow minima are still passed over, with the same seeds: a third approach of 453,023 km (hyperbola against LEO) and of 34,530, 34,756 and 41,822 km (two 10-day ellipses). The hand-off says they were not reproduced; they are these |
| 10 | **Withdrawn**, as agreed | R1.6 states the 1.70 mm at 250 years and that the one call is island-core's |
| 11 | **Stated** | R1.5 |
| 12 | **Stated** | island-core invariant 9. One more instance: T12a below, the state after a crash differs between 60 s and 3 s advances while every event is at the same instant |
| 13 | **Held by the lead** | not reviewed |
| 14 | **Gone** | `tools/bodies/lib/layout.mjs:21-49` unlinks every link and refuses a tree that still holds one; the dry run left the worktree clean |
| 15 | **Gone** (read, not probed) | `rotation.ts`: the rate of the mean longitude from a kepler orbit with rates; its test passes |

## What the fix round built, attacked

| Attack | Result |
|---|---|
| **The proven bounds against a scan of my own** (the whole body resident at full detail, 2.5 million global samples, then 2,000 local ones about each of the 310 worst) | Mars: highest ground 26,098 m (top 27,801); largest ground minus stable surface 3,507 m (the record's witness 3,500; B 5,325). Venus: 10,833 m (16,969); 4,409 m (B 10,947). Callisto: 227 m (5,004); 227 m (B 5,003). Pluto: 6,504 m (7,132); 1,996 m in the scan, 2,399 m at the record's witness (B 3,355). Nothing above a top, under a bottom or above a bound. The record: 25 bodies, 41,550 tiles, every content hash that of the live manifest, every staged range the proven one |
| **Is the trigger sufficient** | The worst real ground, with the 100 m margin, stands at 66 % (Mars), 41 % (Venus), 72 % (Pluto) and 6 % (Callisto) of 0.65 T, the share under which the regime's own surface is the whole answer. No ground I found reaches the blend between 0.65 T and 0.9 T |
| **A graze of the worst ground, no air** | Pluto, ground 2,399 m above the stable surface, pass 150 m under it at 1,080 m/s (2,249 m above the stable surface: over the old 1,800 m hand-over): first contact **1 ms** before a point on the conic meets the true ground; 600 m under: 31 ms before. Callisto, 60 m under its highest procedural ground at 2,183 m/s: 25 ms before. On demand and resident: the same events and hash, 0 incomplete queries |
| **Mars, from 3,000 s before the periapsis of a 30,000 km ellipse (4.7 km/s there), by the runner and by the app's loop at the top warp level** | Worst point, 150 m and 1,000 m under its ground; summit, 120 m under the highest ground with the craft 26 km up (above the old 25 km ceiling): each ends at the true ground (centre of mass -3.4, 12.7 and 1.4 m), the same events and hash on demand and resident. The air breaks the craft up 200 s earlier, so the instant is not the conic's |
| **Created below the top** | A craft made 400 m above the worst ground of Venus (4,409 m above the stable surface), Mars and Pluto, at rest on it: it comes down on the TRUE ground (the centre of mass no lower than 0.4 m, -0.3 m and 10.4 m above it), not on the stable surface kilometres below; the same on demand and resident |
| **Put down by `debug.setVesselState`** from Mars orbit onto each | Contact at the true ground (3.2, 11.0, 5.2 m) |
| **A break-up above the top** | Iapetus, 300 km up on an impact path: the stage is dropped, the ship burns into a 93 km orbit and flies on. The piece leaves the island, is held for by `far:local:iapetus`, and ends in `impact` at the same instant and place on demand and resident; the ship's state is bit-equal, the hash equal |
| **Two bodies in one flight** | T12a: Pluto 8 km up (over its top, under its gate), on to Charon and into Charon's ground. No throw, no refused query; the island's slot goes from Pluto to Charon at the hand-over (+32,964 s); the same sphere change, touchdown instant and hash on demand and with both resident |
| **The hold against the step sequence** | A flyby of Iapetus 14 km up, sampled every 10 s for 1,300 s: by single advances, by random 0.3 to 7 s advances and with `step()` across the periapsis, the provider's holders (held until +140 s, then released), the vessel's bits and the radar read-out are the same at every sample |
| **The same flight over three cache contents** | A fall through the gate over the highest stable ground of Pluto, Mars and Venus with the pyramid alone, with a foreign 30 km disc resident, and with the body preloaded: state, radar read-out, incomplete count (0) and hash equal at every look. (A falling craft is within reach by its periapsis long before the gate, so the regime's disc is asked for and awaited before any fine query) |
| **Time warp across the trigger** | The Mars grazes by `advance()` at the top warp level, awaited and not: the same end as each other, at the true ground |
| **No sphere reaches a gate** | Phobos: sphere 16.56 km, gate 16.14 km from its centre; no moon's sphere comes near its planet's top |

## What a hold costs

- **Wall time:** `loadBody` of an away body from the file source 67 to 99 ms (126 tiles). Arrival at Mars under the top warp level on a path that comes under its top: with the protocol's await 110 ms over the whole arrival and descent (616 awaits); with frames that go on, 48 frames without progress. Over a network it is the time to fetch 16 MiB.
- **Is the reason shown:** yes. While the clock does not move `time.limitedBy` is `{ kind: 'held', text: 'Terrain data loading' }` and `warp.limitedBy` the same text; on a refusal the provider's sentence (N1).
- **In the regime:** discs are awaited as the craft travels: 3.3 a second in a 3 km orbit of Callisto (9,999 in 3,000 s, 106 ms in all from files).

## New findings

### N1. MINOR: a headless runner waits for ever on a refusal, and goes on waiting when memory comes free

- **Where:** `src/pilot/runner.ts:235` (`for (p = sim.terrainPending(); p !== null; ...) await p`); `src/sim/island/terrainPolicy.ts:115-118` (`pending()` hands out a promise that settles only when the refused request is in); `terrainRefusal()` is a method of `World` and of `LocalUniverseSession`, not of the `LocalSession` contract.
- **Evidence (T11):** budget one body short, another slot holding Venus, a craft arriving at Mars on a path under its top. The session itself is right: no throw, 20 steps, an `advanceRails` and an `advance` move the clock 0 s, `time.limitedBy` is `held: Terrain memory is full: mars needs 16.2 MiB more, 179 of 183 MiB are in use (held: venus)`. A start within reach over a full budget rejects `ready` with the same sentence after 39 ms. `runHeadless` with an idle pilot **did not return in 4 s**. After the other slot was released it **still did not return**: the retry is made at a look, and nothing looks while the runner waits. A loop that went on calling `advance` moved again after 65 frames, and only then did the hung runner return.
- **Where every runner stands:**

| Runner | On a refusal |
|---|---|
| `runHeadless`, `replayHeadless` | hangs; no failure, no stop reason |
| the mission harness (`tests/mission/harness.ts`) | flies through those two: the same. The lunar mission touches no away body |
| the transfer flights' tests | the same, until vitest's timeout |
| `LocalUniverseSession` | `step` and `advance` do nothing while held (the session, its far set or any of its islands); its host's `run` skips an island whose `terrainPending()` is non-null and looks at it every run, so it resumes by itself |
| the browser (`src/app/game.ts:538`) | never awaits; frames go on, the clock holds, the HUD's warp line shows the sentence; it resumes by itself (the retry at every 120th look). `game.ts:439` counts the session as busy for as long as the refusal stands |

- **Fix:** `terrainRefusal()` into the `LocalSession` contract (the lead); `runLoop` asks it before it awaits and stops with a reason and the sentence as the failure; and `TerrainPolicy.pending()` stops handing out a promise that only somebody else's release can settle (settle it at the refusal: the caller asks again and reads `held`).

### N2. MINOR: the impact hint's slot is never let go, and it swaps a whole body

- **Where:** `src/sim/view/seat.ts:101-105` (`if (marker) island.hintImpact(...)`: it never says the marker is gone, so the branch of `island.ts:1802-1807` that drops the slot is never taken); `island.ts:1811` (one slot `impact:<vessel>` for whatever body the marker is on).
- **Evidence:**
  - T4: the ship that burned into a 93 x 126 km orbit of Iapetus still holds the body 9,000 s later under `impact:meridian-lunar`, with no impact on its plan. It counts against the eight bodies of the budget, one per vessel.
  - T12b, the transfer pilot's builder's observation rebuilt: about Saturn, the current path alternates between a pass of Dione and a pass of Rhea, each under the moon's declared top. Twenty changes: **Rhea loaded 10 times and Dione 10 times**, 1,642 ms awaited from files (82 ms and 16 MiB a time). (I changed the path with the debug mutator, which makes the island anew: each change is a release and a load, as it is for a hint that moves from one moon to the other.)
  - It is correct: the plan never asks a height of the body the hint holds (the top of its range stands for it), no refused query in any run. When the hint loads is a matter of looks (+60 s by the runner, +3 s by small advances in T12a), and nothing reads it: hashes equal.
- **Fix:** the seat passes null when there is no marker; a hint keeps the body it held for a while after the marker moves (or holds no body at all: the disc is a hint, the top stands for the surface).

### N3. MINOR: slot names are the provider's, and two requesters with the same names take each other's ground

- **Where:** `src/sim/world/sim.ts:109, 150` (the far set and the island of every `World` are named 'local'); `src/sim/island/terrainPolicy.ts:292-299` (`drop` releases the provider's slot by name).
- **Evidence (T5):** two sessions landed on Iapetus over ONE provider. Both hold it as `body:local` and `vessel:meridian-lunar`. One leaves for Mars: the provider releases Iapetus, and the other session **throws inside `step()`**: `terrain: body "iapetus" is not loaded, so stableSurfaceBound has no answer for it`. Its own policy still says the slot is in.
- **Reach:** nothing shipped puts two sessions over one provider. At 9ddb28b the universe host makes one far set per clock with the default name and a policy of its own (`src/universe/host.ts:217`), which is this case inside one host; the shared tree's uncommitted host passes `{ policy: this.policy, id: clockId }`, which should be committed before the activation. The island hand-off's "its own `id`, or its own policy" is wrong in its second half: a policy of its own does not separate the names.
- **Fix:** the policy puts a name of its own before every slot (or the provider hands out slot handles); universe-directory and server-persistence keep slot names unique per provider.

### N4. MINOR: outside an island a piece meets the stable surface, which is now level 2

- **Where:** `src/sim/island/far.ts` (`envOf`, a `handOver` of null: every query the stable one), stated in island-core's hand-off; new is how far that surface stands from the ground on an away body.
- **Evidence (P1e, Pluto's worst point, the pieces of a crash):** every member of the island stays above the true ground (lowest -0.1 m). The pieces that leave it end in `impact` on the stable surface: one **62.9 m under** the true ground, two **473 m and 764 m above** it, in mid-air. At that point the two surfaces are up to 2,399 m apart (Mars 3,507 m, Venus 4,409 m).
- **Fix:** none needed for the switch-on. A piece that ends on the stable surface could be put on the ground when an island next takes it; or the far set meets the stable surface raised by B, as a member's conic does.

### N5. MINOR: what the loose amplification bound costs a low orbit and a plan

- **Where:** `src/sim/island/frames.ts:145-151` (a member's conic ends at the stable surface + B), `environment.ts:225, 146` (a vessel not within reach is answered the top; the gate is the top + 2,100 m) against `src/sim/vessel/facade.ts:773, 808` (integrate within 2,500 m of the ground).
- **Evidence (T13, Callisto: real ground under 0.23 km, top 5,004 m, B 5,003 m), circular orbits flown for 3,000 s:**

| Altitude | Flown | Warp |
|---|---|---|
| 3 km, 4.5 km | 360,000 steps, never on rails | index 3: "Cannot warp on rails ... near terrain" |
| 5.5 km | 0 steps, 50 rails advances | on rails |
| **7.5 km** | **360,000 steps, never on rails** | index 3, the same sentence |
| 12 km | 0 steps | on rails |

  A conic that comes within B of the stable surface is never on rails: on Callisto, which is flat, that is every orbit under 5.0 km (v1's rule would coast from about 2.7 km). And between the gate (7,104 m) and the top + 2,500 m + the craft's radius (about 7,530 m) a craft is answered the top as its ground and is "near terrain", although one 2 km lower coasts. The first band is as thick as B on each body (Ganymede 5,451 m, Io 3,544 m, Europa 3,311 m, Triton 2,879 m above the stable surface); the second, 400 m and the craft's radius, stands above every gate.
- **And the plan (T12b):** from Saturn, a pass of Rhea 2.3 km over its reference radius shows `rhea:impact` at 3.13 km, its declared top; the pass then flies through. It is the stated price of deciding against the top ("never later than the real one"), and the pilot aims above the tops.
- **Fix:** the gate at the top + max(the regime's altitude, the proximity distance) + margin, so that only real ground is ever "near"; and the tighter bound of the amplification the hand-off names as not done, which lowers every number here.

### N6. MINOR: the approach to the target is still listed after it has passed

- **Where:** `src/sim/nav/readouts.ts:110-121` (`closestApproachToBody` takes the best marker of the patch list whatever its instant) and `:183`; with finding 8's fix the periapsis about the target is such a marker for the whole stay in its sphere.
- **Evidence (G6):** at +60,000 s, 7,290 s after the periapsis about the Moon, `Readouts.target.closestApproaches` is `17,474 km in -7,290 s`: the patch that holds the marker began before it and still spans the present.
- **Fix:** pass the present instant and list only a marker that is ahead of it.

### N7. MINOR: the four far minima of the chain search (finding 9's rest)

In the table above. A list of "the next three" that skips a minimum of 34,530 km names a later one in its place. Sample an open piece by its dynamics as the two-open-conics fix does, or say in the contract that shallow minima may be passed over.

### N8. MINOR: the World's frame loop steps while a disc is still loading

Not of this round: it is v1's protocol ("the browser does not wait"). On an away body the surface without its disc is the level-2 one, kilometres from the ground. Counted on the Mars summit graze by `advance()`: 8 incomplete queries when `terrainPending` is awaited once a frame, 120 when it is not, with files that answer in a millisecond; the end was the same there. A slow source and a fast low pass could differ. The universe host does not advance an island whose terrain is pending, so this goes with `World` at session-switch.

## The two questions of the transfer pilot's builder

1. **`runHeadless` on a refusal:** confirmed; N1 has the probe and every runner.
2. **An island within reach of two away bodies:** an island is about one body and its body slot follows it: Pluto, then Charon at the hand-over, never both (T12a). What holds a second body is the impact hint of the pilot's plan (N2): Charon was loaded under `impact:<vessel>` while the island was about Pluto, and about Saturn the hint swaps between Rhea and Dione. **Correct:** no query ever went to a body that was swapped out; the plan decides against the top of any body its island does not hold. **A function of state:** everything a step or a hash reads, yes (on demand against resident, bit-equal). When a hint's body is in memory depends on when the session was looked at, and nothing reads it. **Does it thrash:** yes, a 16 MiB load at every change of the hint's body (20 loads in 20 changes), and never let go when the marker goes.

## Not checked

- A member RESTORED below the top (the island's codec), and a vessel handed from one island to another under the universe host: only the World's paths were flown (island and far set, the debug mutator's re-seating). The island's own tests claim both.
- The floor of a giant as the end of a flight: heating ended every entry first.
- The Earth's and the Moon's bounds (null), finding 13, the transfer pilot and its flights.
- In the pieces probe the snapshot listed a destroyed piece as landed some kilometres from the wreck for a sample; not followed up (the view).
- The global scan's caps left about 6 % of its spot checks on data that was not complete (cap edges); it is an adversarial scan, not a second proof.

**One line: switch the bodies on; take the `Asl` members into the HUD and the map in the same step, and N1 to N3 soon after.**
