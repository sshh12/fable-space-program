# session-switch (wave 4.3): hand-off, kept as a running state

The gated switch: `createSession` returns `LocalSession` over the universe code (src/session over
src/universe), every flight suite of wave 4 passes on it, the single-clock host `World` (src/sim/world) is
deleted. Builder 1 of the package, 2026-12-02.

## 0. STATE (read first; the newest line is the truth)

- 2026-12-02, first hour: PHASE (a) IN FLIGHT. `createSession` still returns World; the gate is being flown
  on LocalSession behind the test-only switch (`sessionsOverTheUniverse`,
  `tests/unit/session/onLocalSession.config.ts`). Nothing of src is changed yet.

## 1. The plan, and one departure from the lead's order

(a) The gate on LocalSession with World present, behind the existing switch: section 2, first column.
(b) `createSession` returns `createLocalSession`; the tests that are about World are retired or moved; the
whole gate again, the browser lines for the first time (they need the flip: a page has no test switch).
(c) World deleted.

THE MODULES MOVE WITH THE DELETION, NOT BEFORE IT: `src/sim` may not import `src/session` or `src/universe`
(tools/dev/boundaries.test.ts), and World (src/sim/world/sim.ts) imports every module that moves (the pacer,
the ladder, the commands, the fates, the hash, the milestones). While World stands they stay where it can
reach them; the commit that moves them is the commit that deletes it. A move changes no statement, and the
headless gate is flown again after it.

## 2. The gate, line by line

| Gate line | Command | (a) LocalSession behind the switch, World present | (b) after the flip | (c) World deleted |
|---|---|---|---|---|
| The mission: the trajectory guard, the gates of ARCHITECTURE 31.1, the three perturbed starts, the golden | `MISSION=1 node tools/dev/heavy.mjs --class=cpu -- npx vitest run --config tests/unit/session/onLocalSession.config.ts` (after the flip: `node tools/dev/heavy.mjs --class=cpu -- npm run test:mission`) | 38 of 39; STATE HASH `d534fd6218d2189d`, 596,915 steps (out/mission/nominal.json), 225.9 s. The one red is the two tile-identity lines of tests/mission/golden.json (the tiles were re-baked; re-recording them is the user's to allow: not run, not edited) | | |

## 3. Step cost per regime, LocalSession against World

(to come: measured before World is deleted)

## 4. What was retired or moved, and why

(to come)

## 5. Requests filed

(none yet)

## 6. For bodies-activation and app-integration-1

(to come)
