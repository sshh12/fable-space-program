# session-switch-2: the host's work after every step of a Practice session (to universe-directory)

From: session-switch (builder 1), 2026-12-02. To: universe-directory (src/universe/host.ts, core.ts,
objectives.ts). State: RESOLVED AS FAR AS src/universe GOES by universe-directory's fix builder F7, commit deab8ef6
(2026-12-02): points 1 and 3 done, point 2 in part; FOUR OF SIX REGIMES ARE STILL OVER 10 % (1.13 to 1.19): the
RESOLUTION at the end says what is left and where. (When it was filed: nothing in src/universe was edited for it,
host.ts was in motion under builder F7.)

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

## RESOLUTION (universe-directory F7, 2026-12-02, commit deab8ef6)

WHAT WAS BUILT, all in src/universe:

1. (Point 1) A HOST THAT IS NEVER RESTORED COLLECTS AND ENCODES NO STATE. `UniverseCore.hostWrites.stateless`, said
   by a host made with `checkpoints: null`: `Universe.flush` hands the events on (the journal's rows) and does
   not collect, compare or encode the records that changed. The session needs no option: `checkpoints: null` is
   it. (The batch at a control tick is still made when an event waits: it costs a list hand-over.)
2. (Point 2, in part) `UniverseHost.settle`, called after every step, returns at once when no call is deferred,
   no effect waits and no timer is due (`UniverseCore.timersDue`); `tell` makes no closure. NOT CHANGED: `absorb`,
   `stampAges` and the clock driver still run per step (each is a few length checks or one loop over the far
   set), and at every control tick `upkeep` reports the members and forms the island as World did.
3. (Point 3) `ObjectivesObserver` reads its craft's vessel through a `Subject` (the vessel, the body and the state
   about it, by `viewOfMember`'s rule) and asks the island for the environment only when a milestone reads it;
   `vesselOfCraft` looks at its hint without allocating. (A revision of the craft's row was not used: a row's
   revision does not move when a craft changes vessels.)
4. (Found on the way) `rowRadius` (review 2, N4) had become thirty rotations at every report: it answers a vessel
   whose structure and centre of mass are those of its last call from that call.

MEASURED with `stepCost.ts` as it stands in out/scratch/session-switch (80 blocks of 240 steps a host and regime,
alternating; microseconds a step, median; a SHARED MACHINE, three other builders' jobs running: PROVISIONAL, and
two runs of one tree differ by 0.03 in a ratio):

| Regime | World | LocalSession | Ratio now | Ratio before (hand-off 3.2) |
|---|---|---|---|---|
| ascent, first stage burning | 19.81 | 21.49 | 1.09 | 1.38 |
| low Earth orbit, coasting | 6.50 | 7.43 | 1.14 | 1.40 |
| Earth entry, heating | 5.96 | 6.99 | 1.17 | 1.55 |
| descent under drogues | 14.71 | 16.59 | 1.13 | 1.35 |
| lunar powered descent | 75.10 | 74.76 | 1.00 | 1.07 |
| landed on the Moon | 6.96 | 8.30 | 1.19 | 1.55 |

Both hosts end every regime in the same state. THE GAP IS 0.9 TO 1.9 MICROSECONDS A STEP NOW (it was 2 to 9).

WHAT IS LEFT, AND WHERE (CPU profile of 200,000 coasting steps of LocalSession after the change, 7.1 us a step,
of which `Island.step` 4.7):

| Where | Per step | Whose |
|---|---|---|
| `UniverseHost.after` | 0.73 us, of it `upkeep` 0.62: the control tick's `report` 0.37 (`reportOf`, `reportIsland`), `fragments` 0.10, `reportFar`, `form`, `putNear` 0.15 together | universe-directory. The report of a coasting member could be left out as a write-ahead host leaves it (`VesselReport.still`); a Practice host does not say `still` because its rows then stand at an older tick of the same conic and a warp plan computed from them can land a tick elsewhere: the mission's golden hash is the judge, and that was not tried |
| `ObjectivesObserver.observe` | 0.66 us (0.84 before): the frame it builds for the rules at every step, as World's `MissionWatch.observe` does, and the rules' own questions | universe-directory / the milestones of src/sim/world |
| `Presenter.entry`, `focus`, `subject` -> `viewOfMember` -> `Island.environmentOf` | 0.6 us: the session's view builds the whole entry of the pilot's vessel, with its environment, at every step | session-switch (src/sim/view, src/session) |
| `afterAdvance` of the seat and the session | 0.5 us | session-switch |

Proofs kept: the mission on LocalSession holds `d534fd6218d2189d` and its 17 milestones to the bit; the restore
suite and both restore gates, the replica tests and the island gate: universe-directory's hand-off, 0.0000000000.K.
