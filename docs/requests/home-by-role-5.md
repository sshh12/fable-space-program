Status: decided by the lead (2026-12-03); items 4 and 5 done, item 3 waits for the user, items 1 and 2 as written here.
  (1) THE THREE FILES STAY WHERE THEY ARE. data/staged is from now the bakes' TRACKED OUTPUTS THAT RECORDS READ (the
  planet bake's own credits list; site-bake's resolved pads), not a second definition library: nothing of it is
  laid over data/defs, no loader reads it. A move would edit five bake tools nobody runs (the user's word: no new
  real datasets; nothing is baked) for a name. (2) The bakes' Python tools that still name data/staged for
  DEFINITION files (config.py's radii check, the giants' maps): changed by whoever next runs a planet bake, before
  the run; carried in planet-render's brief; until then the tools are not run. (3) THE PADS' STAMP: the test now
  judges the ground first (844e0056): on the live tile set 2344143b520fd3c4 all 25 pads stand (height within
  0.00 m, steepest disc 3.84 and 0.28 deg, no sea inside the shore distance); the two reds are the recorded tile
  set f5e6ef420bda7cea alone - the same identity record as the golden's two tile lines, re-stamped with them when
  the user consents (STATUS, "waiting for the user"). (4) DONE: --tiles-additions / --tiles-replaced write the
  sets in the RECORDED order. (5) DONE: lazyResidency.test.ts asserts, beside the reads, that no creation charges
  a lazy body's memo and that every body outside the launch systems is unloaded, unheld, 0 bytes.
From: home-by-role (the fix round after review 1 of bodies-activation, 2026-12-03)
Owner path: data/staged/credits.json, data/staged/sites (the lead; planet-bake, site-bake); tools/bake/planet/*.py, tools/bake/earth/*.py; tests/unit/site-bake/pads.test.ts; tests/unit/terrain-core/terrain-guard.record.ts and lazyResidency.test.ts (the lead)
Blocking: no

## Problem

1. **data/staged IS NOT WHOLLY REMOVED: THREE FILES ARE NOT THE LIVE FILE TO THE BYTE, AND THE REMOVAL STOPPED
   AT THEM (the lead's own condition).** Removed at 95eea48b: the 68 files of `data/staged/bodies` (33),
   `terrain` (25) and `render` (10), each compared with its twin under data/defs on disk (`cmp`) and in the
   commit (the blob ids): all equal. LEFT, tracked:
   - `data/staged/credits.json`: the planet bake's own list (35 entries). It is MERGED into
     `data/defs/visuals/credits.json` (53 entries), never a copy of it: every one of the 35 is there field for
     field (the group of the Credits screen apart). Written by `tools/bake/planet/bake.py --credits`, read by
     `tools/bake/planet/verify.py`, `tests/unit/planet-bake/staged.test.ts`, `tools/bodies/activate-check.ts`
     (`--staged`) and `tests/unit/solar-system/libraryState.test.ts` (where it stands).
   - `data/staged/sites/ka-lae.pads.json`, `madrakah.pads.json`: site-bake's resolved pads. They have NO twin
     under data/defs. Written by `tools/bake/earth/padresolve.py`, read by `verify.py`, `groundquality.py`,
     `tests/unit/site-bake/pads.test.ts` and THE GUARD'S RECORDER (`terrain-guard.record.ts`, the pads' groups).
   Nothing of the three is read over the live library by any loader.
2. **The bakes' Python tools still name data/staged for definition files** (not run and not edited in this
   round: nothing is baked): `tools/bake/planet/config.py:307` compares with `data/staged/bodies/radii.json`
   "when it exists" (it no longer does: the check is silently off; the live table is
   `data/defs/bodies/radii.json`); `rt.py:29`, `giants.py` and `verify.py:409, 489` write and check the giants'
   maps under `data/staged/render` (the live ones are `data/defs/render`).
3. **`tests/unit/site-bake/pads.test.ts:340` IS RED ON HEAD, twice** (ka-lae, madrakah): `the pads record the
   tile set they were resolved on: the live one: expected 'f5e6ef420bda7cea' to be '2344143b520fd3c4'`. The pads
   were resolved on the Earth tiles of before the re-bake, as the golden's two tile-identity lines; the whole
   gate (`npm run gate:all`) shows it on every run.
4. **Review 1, 9g**: a clean `--tiles-additions` of the guard's recorder rewrites
   `terrain-guard.tiles.json` in the library's order (`ariel` first), no longer the recorded text with the new
   sets appended: equal as JSON, another file (SHA-256 `b241c3e2...` before, `a690a88b...` after; seen in a
   scratch export only).
5. **Review 1, 9f**: the deterministic lines of `lazyResidency.test.ts` hold the reads and not the cost (a
   creation that takes twice as long and keeps 108 MiB more passes the gate's mode; `TERRAIN_PERF=1` fails it).

## Evidence

Items 1 and 2: `git show --stat 95eea48b`; `ls data/staged`. Item 3: `npx vitest run
tests/unit/site-bake/pads.test.ts`. Items 4 and 5: docs/qa/v2/bodies-activation.review-1.md, 6.3 and 6.4.

## Requested change

1. The lead's word on the three files: `credits.json` can go with a one-line change of the bake's writer and
   its readers to a scratch place (or stay as the bake's tracked output); the pads need a home that is not
   called staged (they are live inputs of the guard's recorder), or stay.
2. `config.py` reads `data/defs/bodies/radii.json`; the giants' maps are checked where they live.
3. The pads resolved again on the live Earth tiles (a bake), or the line's recorded tile set with the
   golden's, when the user consents to the re-bake's records.
4. The recorder writes in the recorded order, new sets appended (as `--new-tilesets` does), or writes nothing
   when nothing was added.
5. `lazyResidency.test.ts` asserts what is countable beside the reads (`diagnostics().cache.charged === 0`,
   every body outside the launch systems unloaded with 0 bytes), and the perf run is a named line of a data
   step.
