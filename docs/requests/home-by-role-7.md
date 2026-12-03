Status: open
From: home-by-role (the fix round after review 1 of bodies-activation, 2026-12-03)
Owner path: src/net/codec/census.ts (wire-protocol); tests/unit/client/warp.test.ts, reconnect.test.ts, stagedLibrary.test.ts (netcode-client); labs/flight-ui/main.ts:335, labs/platform/main.ts:156, labs/vfx/labSim.ts:389 (their labs' owners)
Blocking: no

## Problem

MINOR findings of review 1 (9b and 9e) in paths this round does not own, and one consequence of the removal
of data/staged's second library.

- **9b. Names of bodies in engine code (PACKAGE_RULES 7).** `src/net/codec/census.ts:400, 411, 413, 486, 554`:
  the random-entry generators of the codec's own file pick `'earth'`, `'moon'`, `'sun'`, `'mars'`. In the labs:
  `labs/flight-ui/main.ts:335` (`'moon'`), `labs/platform/main.ts:156` (`'moon'`), `labs/vfx/labSim.ts:389` (a
  day is 86,400 s on the home body and 29.6 days anywhere else).
- **9e. The client's "deep space" is another place.** `tests/unit/client/warp.test.ts:34`,
  `reconnect.test.ts:228`: "a coasting craft about the root body ... well outside everything that goes round
  the root body in the three-body library". The root is the Sun: the craft is on a circle of 2.33 AU (between
  Mars and Ceres) and the island runs on a reference orbit. The suites pass; they no longer test the regime
  their comment names.
- **`tests/unit/client/stagedLibrary.test.ts`** skips itself when `data/staged` does not exist and calls
  `loadLibraryOver()`. data/staged holds no body library any more (95eea48b: its 68 files were the live files
  to the byte) and `loadLibraryOver()` with no root IS the live library, so the suite runs on data/defs as
  every other; its guard and its title ("the staged definition library") name a thing of before.

## Evidence

docs/qa/v2/bodies-activation.review-1.md, 9b, 9e; `git show 95eea48b -- tools/sim/realWorld.ts`.

## Requested change

- census.ts: ids taken from the definitions the generator is given, or made-up ids that are no body's name.
- The labs' three lines by role (`homeMoonId(defs)` of `src/core/defs/home.ts`; the day from the body's
  rotation).
- The client's two tests: the craft about the home body by role (or the comment says what regime it is), so
  that "deep space about the root" is tested where it is meant.
- stagedLibrary.test.ts: no guard on data/staged; `loadLibrary()`.
