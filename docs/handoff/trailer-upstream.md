# trailer-upstream: the trailer effort's bundle merged into main (running state)

STATE (always true): started 2026-12-07; step 1 (bugfixes) committed (B01, B02, B36, B28); step 2 (assets) next.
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
- B02 REWORKED (the bundle's guess by vehicle, `missionRuleOf`, is NOT merged): CONTRACT, ADDITIVE:
  `SimSnapshot.missionScenarioId?: string | null` (src/core/contracts/sim.ts, beside `milestones`): the scenario
  whose rules the active craft's objectives keep; null without objectives; absent from a producer that does not
  state it (NetSession, hand-built snapshots: the UI then reads `scenario`'s rules, as before). Path:
  `ObjectivesObserver.scenarioId` (src/universe/objectives.ts) -> `LocalUniverseSession.blocks()` (one line in
  src/session/local.ts) -> `HostBlocks` / `SnapshotSource` -> `buildSnapshot` (copied only when stated). The fake
  session states its own scenario (tests/unit/fakes/fakeSession.test.ts: the field joins the opaque-id row).
  UI: `milestoneRuleOf` in src/ui/model.ts, used by `milestoneTitle` AND `milestoneSoiBody` (the second had the
  same lookup). Tests: tests/unit/flight-ui/displays.test.ts 'on the menu path names milestones from the mission
  ...' (red before: every title read "Milestone reached"); tests/unit/session/spawnMission.test.ts's flat case
  asserts the field through spawn (the universe's scenario beside the mission), a craft without one (null),
  attach back, and a session of the mission itself.
- B36: src/ui/hud/hudStyles.ts by `git apply --include` (byte-identical, blob bac01dec: the countdown slot
  `min-width: 6.6em` in both layouts). src/ui/model.ts BY HAND (the bundle's patch of that file also carries the
  B02 guess, not merged): `ORBIT_COUNTDOWN_MIN_REAL_SECONDS = 4` with ITS OWN doc comment ABOVE describeOrbit's
  (the bundle put it between describeOrbit's comment and the function, so it took that comment over: the
  feedback's 5.1 note); describeOrbit's comment names the rule. Tests: displays.test.ts 'shows no apsis
  countdowns while the time warp ...' (the limit exactly: shown; 0.1 % faster: both '—', the rest unchanged; the
  15-day orbit at x1e6 / x1e7 '—', at x1e5 shown; no period: no rule) and 'keeps the orbit panel's countdown slot
  one fixed width in both layouts' (both red before).
- B28 (not in the bundle; written here): `PilotDriver.startOrReport(mission, onRefused)` in src/app/pilot.ts - the
  frame loop's start: a mission `createMissionPilot` refuses (no target body) leaves the pilot disengaged and is
  reported ONCE per mission; src/app/game.ts calls it at both places (`&pilot=1` on the direct path, about line
  1215, and the menu path's hand-over) with `refusePilot`: `reportError` (= `__test.errors`) and a HUD note. The
  test API's `__test.pilot.start()` still throws to its caller (a test asked; it hears why). Test:
  tests/unit/app/pilot.test.ts (a target-less pad scenario: start throws, startOrReport three frames = one report,
  disengaged; then lunar-direct engages). The bundle's own suggestion of a target-less ascent pilot is not built.
- Pre-existing red seen at the first at-head run (f2c3ee13, tests/unit/session + tests/unit/fakes: 363 of 364):
  tests/unit/fakes/deprecated.test.ts 'no file looks a vehicle definition up by a value' - `src/app/menu.ts:894:
  const vehicle = mission ? defs.vehicles[mission.vehicle] : undefined;`. Not of this merge (the feedback's 3.1
  saw it at 54fc4b81).
