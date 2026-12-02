# session-switch-2: the host's work after every step of a Practice session (to universe-directory)

From: session-switch (builder 1), 2026-12-02. To: universe-directory (src/universe/host.ts, core.ts,
objectives.ts). State: OPEN. Nothing in src/universe was edited for it (host.ts was in motion under builder F7).

## What was measured

session-switch's acceptance asks that a step of `LocalSession` cost within 10 % of the same step on the
single-clock host `World`. It does not: docs/handoff/session-switch.md section 3 (six regimes, both hosts in one
process, alternating blocks). After the session's own part was fixed (992b1e69: the session read its island
through `UniverseHost.journaled`, a Proxy, at every step) the gap is 2 to 5 microseconds a step (9 in the
ascent with two vessels), which is +7 % to +55 % because World's whole step costs 4 to 25 microseconds.

`Island.step` costs the same on both hosts (980 ms against 1,021 ms inclusive over 200,000 coasting steps).
What is left is in `UniverseHost.after`, called after every step of a hosted island, and in the objectives'
lookup. CPU profile, 200,000 steps of `qa-leo` (one vessel coasting, nobody else), LocalSession, 1,837 ms in
`LocalUniverseSession.step`:

| Where | Inclusive | Per step |
|---|---|---|
| `UniverseHost.after` | 380 ms | 1.9 us |
| of it `Universe.flush` with `collectState`, `docOf`, `encodeDoc` | about 150 ms | 0.75 us |
| of it `upkeep` (formation at the control tick) | 140 ms | 0.7 us |
| of it `report` / `reportOf`, `tell`, `settle`, `drain` | about 90 ms | 0.45 us |
| `ObjectivesObserver.observe` (World's `MissionWatch.observe`: 136 ms) | 226 ms | +0.45 us |

## What is asked

1. A HOST THAT IS NEVER RESTORED WRITES NO BATCH AT A CONTROL TICK. `batchDue` returns true for a host with
   `checkpoints: null` ("hands its journal on at every control tick as before"), so a Practice session collects
   and encodes the directory's changed records every 4 steps into a memory store of 8 batches that nothing
   reads. Either an option of the host (the session passes it) under which a stepped island's control tick
   makes a batch only when something was decided (`UniverseCore.decided`), or the cadence of the write-ahead
   host (`stateTicks`, `eventTicks`) without its checkpoints.
2. The per-step part of `after` for an island of one whose advance reported nothing (no event, no operation,
   no arrival, no departure, no replan): today `farSaid`, `absorb` -> `touched` -> `reportOf`, `stampAges`,
   `settle` and `tell` run whatever the report holds.
3. `ObjectivesObserver.locate`: the craft's vessel and its island are looked up at every observation
   (`vesselOf(craftId)`, `islandOf(vesselId)`); the session's source could be asked only when the craft's row
   changed (a revision), as `vesselOfCraft`'s hint already half does.

## How to verify

World is deleted by session-switch; the last commit with both hosts is named in section 0 of
docs/handoff/session-switch.md. `git worktree add <dir> <that commit>`, then in it
`npx tsx out/scratch/session-switch/stepCost.ts` (the script's text is described in section 3.3 of the hand-off;
it is git-ignored scratch) gives the two side by side. Without World: World's medians of that section are the
reference (provisional: the machine was running other builders' jobs).
