# home-by-role: hand-off, kept as a running state

The presentation, the labs, the fakes and their tests work the same on the three-body library that is live
(the Earth is the root of the body tree) and on the Sun-rooted library of 32 bodies that `bodies-activation`
makes live. One builder, 2026-12-02 (night). A successor reads section 0 first, then
`git log --oneline --grep="home-by-role"`.

THE RULE OF THE CURE: by role, never by name and never by the root. The home body is the body of the scene's
site (`site.bodyId`), or, for code that has no site, `homeBodyId(defs)` of `src/core/defs/home.ts` (the body of
the library's launch sites); the star is the snapshot's `starId` (`starBodyId(defs)` where there is no
snapshot); a moon is an attractor child of the home body (`moonsOf`, `homeMoonId`).

## 0. STATE (the newest line is the truth)

- 2026-12-02 20:20 local: item 1 ESTABLISHED (section 1: THE SESSION'S SNAPSHOT MEETS THE CONTRACT on the
  Sun-rooted library; nothing to cure in src/session or src/sim/view). The helper `src/core/defs/home.ts` with
  its test (3 of 3) is committed. Next: the fake session (item 2).

## 1. ITEM 1, ESTABLISHED BEFORE ANY EDIT: what `LocalSession` puts into a snapshot on the Sun-rooted library

How: `out/scratch/home-by-role/establish.ts` (git-ignored; `npx tsx out/scratch/home-by-role/establish.ts`,
with `TARGET_BY_ROLE=1` for the second table). It runs the drive of `tests/unit/session/viewReference.ts`
(nine scenarios, 200 states, peek and snapshot, flat terrain) once on the live library (`loadLibrary()`: root
`earth`, 3 bodies) and once on the overlay (`loadLibraryOver()`: data/staged over data/defs, root `sun`, 32
bodies: the library the activation makes live, byte for byte), keeps the snapshots themselves and compares
them block by block (the blocks of `VIEW_BLOCKS`), numbers by value. Logs: `out/scratch/home-by-role/
establish.log` and `establish-role.log`.

**THE FRAME (the contract of src/core/contracts/sim.ts: the origin is near the viewer, not the system's root).**

| Scenario (start) | `frame.origin` on the overlay | home body `rRoot` | Moon `rRoot` | star `rRoot` | active vessel `rRoot` | live library |
|---|---|---|---|---|---|---|
| lunar-direct (on the pad) | `{ kind: 'body', bodyId: 'earth' }`, epoch 0 | 0 exactly | 4.000672e8 m | 1.500543e11 m | 6.371141e6 m | the same origin and the same magnitudes |
| qa-leo | body earth | 0 | 4.001315e8 | 1.500535e11 | 6.572771e6 | the same |
| qa-translunar | body earth | 0 | 4.012321e8 | 1.500378e11 | 8.814988e7 | the same |
| qa-lunar-orbit | body moon | 4.055006e8 | 0 exactly | 1.498282e11 | 1.842447e6 | the same |
| qa-powered-descent | body moon | 4.055016e8 | 0 | 1.498315e11 | 1.763114e6 | the same |
| qa-lunar-surface | body moon | 4.055009e8 | 0 | 1.498320e11 | 1.737409e6 | the same |
| qa-trans-earth | body earth | 0 | 4.028619e8 | 1.498138e11 | 3.289079e8 | the same |
| qa-entry | body earth | 0 | 3.959200e8 | 1.497194e11 | 7.212786e6 | the same |
| qa-drogues | body earth | 0 | 3.958780e8 | 1.497189e11 | 6.377998e6 | the same |

Over all 200 states on the overlay: the origin body's own `rRoot` is 0 exactly in every state; the largest
`|rRoot|` of any vessel is 3.2891e8 m (qa-trans-earth at its start, inside the Earth's sphere of 9.248e8 m).
THE SESSION'S SNAPSHOT IS NOT ABOUT THE SUN: `RenderRoot` (src/sim/view/frame.ts, mode `soiBody`, the default
of `createSession`) puts the origin at the focus vessel's SOI body; the body snapshots are built about the
tree's root and the origin's state is subtracted from each (src/sim/view/snapshot.ts:374-385), a vessel is its
body's `rRoot` plus its body-centred state. THE CONTRACT HOLDS; no fault was found and NOTHING was changed in
src/session or src/sim/view. (`createSession(..., { renderRoot: 'rootBody' })` is the stated exception: it
keeps the origin at the library's root, which is the Sun there. Nothing that ships asks for it; one test
does, section 4.)

**EVERY BLOCK, live against overlay, the same drive (200 states each).**

| Block | States that differ | What differs, and by how much |
|---|---|---|
| clock, frame, session (with `starId`), activeVessel, otherVessels, controls, staging, nodes, events, milestones | 0 of 200 | nothing: equal to the bit (the vessels' and the parts' poses, `rRoot`, `vRoot` among them) |
| bodies | 200 of 200 | 32 entries, not 3, in the tree's order from the new root (`sun` first). BY ID: `earth`: `orbit` is a conic about the Sun and `soiRadius` 924,776,246 (both were null); where the Moon is the origin (66 states) `rRoot` differs by at most 1.52e-5 m (3.7e-14 rad in direction) and `vRoot` by 1.9e-12 m/s; orientation, spin, `sunDir`, `sunDistance` equal to the bit. `moon`: `rRoot` by at most 1.53e-5 m (3.5e-14 rad), `vRoot` by 1.9e-12 m/s in 133 states (it is the difference of two positions of 1 AU now); orientation, spin, `sunDir`, `sunDistance`, `orbit`, `soiRadius` equal to the bit. `sun`: `rRoot` and `vRoot` EQUAL TO THE BIT in all 200 states (the Earth keeps the Almanac formula, inverted: minus a vector is exact), so THE STAR'S DIRECTION AND DISTANCE AT THE HOME BODY DO NOT MOVE AT ALL; its own orientation and spin are the Sun's rotation now (they were the identity and zero: the staged `sun.json` states a rotation), and its own `sunDir` is +Z (it was the direction from the root to the star) |
| navball | 170 of 200 | `markers.target` and `antiTarget` (the direction to the targeted Moon in the navball's frame): at most 6.0e-14 per component, the rounding of the Moon's place above. Nothing else |
| readouts, patches | 0 of 200 WITH THE TARGET CHOSEN BY ROLE | the drive of viewReference.ts targets "the first body of the snapshot that is neither the vessel's nor the star" - the Moon among three bodies, CERES among 32 (the tree's order). With that line as it stands 110 states of the read-outs and 22 of the patches differ, all of them the other target (`readouts.target.ref.id: "moon" -> "ceres"`); with the Moon chosen by role (the home body's moon, or the home body for a vessel at the Moon) both blocks are equal to the bit in all 200 states. A fault of the test's drive, not of the session: cured in the drive (section 4) |

So the design held: more bodies; the home body's and the Moon's entries equal but for the rounding of a
difference of heliocentric positions (1.5e-5 m, 3.7e-14 rad); the star's direction not differing at all. What
the brief did not expect and is by the data: the Earth's entry states an orbit and a sphere of influence, and the
Sun's entry rotates.

## 2. What changed, by file (lines before and after)

| File | Before | After | What |
|---|---|---|---|
| src/core/defs/home.ts | - | 50 | NEW: `homeBodyId`, `moonsOf`, `homeMoonId`, `starBodyId` |
| src/core/defs/home.test.ts | - | 66 | NEW: its unit test (3), on the live library and on the overlay |

### Public API added

- `src/core/defs/home.ts`: `homeBodyId(defs: DefLibrary): string` (the body of the first launch site in id
  order; the tree's root for a library without a site), `moonsOf(defs: DefLibrary, bodyId: string): string[]`
  (attractor children in id order), `homeMoonId(defs: DefLibrary): string | null`,
  `starBodyId(defs: DefLibrary): string | null` (the body with `emission`).

## 3. How to run a suite on the activated layout (until bodies-activation's whole-gate dry run exists)

`node out/scratch/home-by-role/layout.mjs` builds or refreshes `out/scratch/home-by-role/activated`: copies of
the WORKING TREE's src, tests, tools, labs, server, deploy and configuration, data/defs with data/staged laid
into it as `tools/bodies/activate.mjs` plans it (68 files, the credits merged), links to node_modules, data/tiles
and data/sky. Then `cd out/scratch/home-by-role/activated && node ../../../../tools/dev/heavy.mjs --class=cpu --
npx vitest run <paths>`. `--remove` unlinks the links first and then deletes the tree (the rule of
tools/bodies/lib/layout.mjs). Refresh it after every edit: it is a copy.

## 4. Left, exactly

Everything of items 2 to 5 and the proof (this section is rewritten at every commit).
