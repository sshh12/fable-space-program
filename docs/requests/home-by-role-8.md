Status: open
From: home-by-role (the fix round after review 1 of bodies-activation, 2026-12-03; found by the first runs of `npm run gate:all`)
Owner path: src/sim (contact-docking, builder 1's commit c6404a10) with tests/unit/session/viewReference.test.ts and its recording (session-switch); tools/dev/at-head.mjs (the lead)
Blocking: no for this round; item 1 is a red suite of the session's own gate on HEAD

## Problem

1. **`tests/unit/session/viewReference.test.ts` IS RED ON HEAD SINCE c6404a10** (contact-docking, "VESSEL-TO-VESSEL
   CONTACT IS REAL IN EVERY ISLAND"): three of its four tests, `expected 'sample 43 (qa-leo, after cycle,
   snaps...' to be null`: a block of the recorded snapshot reference of the wave-3 World differs at sample 43
   (the scenario `qa-leo`, after a cycle). The suite is in the session's gate and in the gate of a data step
   (tools/bodies/gate.mjs: tests/unit/session), so the next data step's gate is red on it.
2. **`tools/dev/at-head.mjs` REMOVES AN EXPORT THAT A RUN IS USING.** When it makes a new export it keeps the two
   newest directories of `out/scratch/at-head/` and removes the others, whoever runs in them. With several
   builders (and one builder bisecting) a run of more than a few minutes loses its tree: the first run of the
   whole gate on 8b9843f1 lost it after 12 minutes, at the third other export, and every later directory
   reported 0 files (the gate said so: `162 test file(s) neither run nor excluded`). Any long at-head run of
   any builder is exposed the same way and may read a half-removed tree as test failures. (The second run,
   on 5a73c91f, lost its export twice more to other builders' runs, at tests/unit/sim-island and at
   tests/universe, made it again each time and ended whole.)
3. **`tools/dev/boundaries.test.ts` IS RED ON HEAD SINCE 69138983** (session-switch, round 3, rider A, "A LAUNCH
   IS ANSWERED IN SLICES"): `headless packages are deterministic and free of DOM, WebGPU, sockets and storage`
   finds six lines of `src/session/local.ts`: 91 and 100 `uses timer`, 1830, 1833, 1835 and 1996 `uses
   performance.*` (PACKAGE_RULES 6: the test passes before every commit). The boundary test is a suite of a
   data step's gate too. **CURED by its owner at d0837bbd** ("the session reads no clock and sets no timer
   again"): 93 of 93 in the data step's gate on 4f6f9180. Item 3 is closed; items 1 and 2 are open.

## Evidence

1. Bisected with at-head, one file a run (`node tools/dev/at-head.mjs --commit=<sha> -- npx vitest run
   tests/unit/session/viewReference.test.ts`): f4eb47bb 4 of 4; 9c22bf0a (the parent of c6404a10) 4 of 4;
   **c6404a10 1 of 4**; 5e899a31, 9732e744, 95eea48b, 2047563f, 97ece908 1 of 4. Nothing of this round is
   between 9c22bf0a and c6404a10.
2. `out/scratch/activation-fix/gate-all-1.log` (git-ignored): the table up to tests/unit/sim-island, then
   `0 of 8 files` and on. at-head.mjs lines 53 to 64 (`.slice(2)`).

## Requested change

1. contact-docking and session-switch: either the contact pass moves a block of a state it should not touch
   (cure it), or the reference is to be recorded again on the session owner's word; the suite's own message
   names the block.
2. at-head keeps an export that is in use: a marker file the run holds (its pid, removed at exit; a dead pid
   is stale), or no removal of an export younger than an hour. `tools/dev/gate-all.mjs` meanwhile holds its
   export to be whole before and after every directory and starts again on a removed one (5a73c91f); it does
   not protect other runs.
