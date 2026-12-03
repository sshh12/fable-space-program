# session-switch-3: five import lines of four other packages, so that tests/unit/sim-world can go (to the lead)

From: session-switch (builder 2), 2026-12-03. To: the lead (the owners are fakes, fleet-data, flight-ui and
wire-protocol; none of the five files is in session-switch's paths). State: GRANTED BY THE LEAD (2026-12-03) AND
CARRIED OUT: `tests/unit/sim-world/helpers.ts` is `tests/unit/session/fixtures.ts`, the five lines below import
it from there (one line each; in fakeSession.test.ts also the header's path), and tests/unit/sim-world is gone.

## What stands

The tests of `tests/unit/sim-world` moved as the code moved (commit 52924fc5): 26 files to `tests/unit/session`,
two to `tests/unit/sim-island`. ONE FILE IS LEFT in the directory: `tests/unit/sim-world/helpers.ts` (the shared
fixtures: `flatTerrain`, `makeSim`, `loadLibrary`, `createRealTerrain`, `orbitScenario`, `withScenario`,
`settleTerrain`, `stepUntil`, `active`, `controls`, `comState`). It is real code and nothing else is there. It
cannot move without these five lines changing, each an import of it:

| File | Line |
|---|---|
| `tests/unit/fakes/fakeSession.test.ts` | 52 (and the header's line 7 names the path) |
| `tests/unit/fleet/flights.ts` | 16 (and the header's line 7) |
| `tests/unit/flight-ui/bindings.test.ts` | 18 |
| `tests/unit/flight-ui/resources.test.ts` | 21 |
| `tests/unit/net/fixtures/record.ts` | 30 |

## What is asked

The lead's word for session-switch (or its successor) to `git mv tests/unit/sim-world/helpers.ts
tests/unit/session/fixtures.ts` and change those five import lines with it, in one commit; the importers inside
session-switch's own paths (tests/unit/session, tests/unit/sim-island, tests/universe/hostRig.ts,
tools/sim/armedCost.ts: 37 lines) change in the same commit. Or the owners change their lines after the move.

## Also stale after the move (documents; not this package's to edit)

The verify commands of five hand-offs name `tests/unit/sim-world`: the tests are now under
`tests/unit/session` (and `snapshotCost`, `eventBodies` under `tests/unit/sim-island`). A comment of
`src/sim/vessel/migrations/legacyV3.ts` (pinned, never edited) names `tests/unit/sim-world/milestones.test.ts`:
it is `tests/unit/session/milestones.test.ts`.
