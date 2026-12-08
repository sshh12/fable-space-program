# trailer-upstream: the trailer effort's bundle merged into main (running state)

STATE (always true): started 2026-12-07; step 1 (bugfixes) under way: B01 committed; B02, B36, B28 not yet.
Bundle: C:\dev\fable-trailer\out\trailer\upstream\ as of 2026-12-06 15:13 (report.json: no worktree file is newer;
not regenerated). Decisions: docs/qa/v2/trailer-platform-feedback.routing.md.

## Order and status

| Step | What | Status | Commits |
|---|---|---|---|
| 1 | bugfixes.diff: B01, B02 (reworked), B36, B28 | under way | - |
| 2 | assets.diff: docking hardware (moves the definitions' hash) | not started | - |
| 3 | tooling.diff: tools/footage | not started | - |
| 4 | footage-hooks.diff (without the sky hunk) | not started | - |

## Notes as they come

- B01 (`src/camera/chaseRig.ts` groundRadius): the bundle's hunk applied by `git apply --include` (byte-identical,
  blob 7e7e0b3b). Test: tests/unit/camera/chase.test.ts 'the ground under the eye (B01 ...)': a rig over a body
  the provider does not hold (heightAt throws `TerrainNotLoadedError`) asks no height and keeps the eye its
  clearance above `elevationRange(id).max`; held, the provider's height. Red before the cure (the
  `TerrainNotLoadedError` from the frame's update), green after; 26 of 26 in the file.
