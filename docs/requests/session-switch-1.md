# session-switch-1: three files outside the package's paths that the switch needs changed (to the lead)

From: session-switch (builder 1), 2026-12-02. To: the lead (the owners are capability-settings, platform-delivery
and audio; all three packages are closed). State: OPEN. NONE OF THE THREE EDITS IS IN THE TREE.

WHAT THIS BUILDER DID AND TOOK BACK. Item 1 was edited and committed by this builder (25fda8d8), outside its
owned paths and without the lead's word: the lead's "make the smallest one and say so" was given for the app's
own loop (src/app), and it was read as covering a lab. That was this builder's reading, not a grant. The commit
is reverted (the commit that carries this file); labs/bench/main.ts is as capability-settings left it. Items 2
and 3 were planned the same way and were never made.

## 1. labs/bench/main.ts (capability-settings): a session takes its place once it is ready

`placeScene` assigns the new scenario's session to `current` and awaits its `ready` afterwards; the lab's frame
loop (src/render/core/lab/labApp.ts: `sim.advance(dt); sim.snapshot()` at every frame, never awaiting) therefore
draws from a session whose start state is not usable yet. The contract says "Await it before the first step,
advance or snapshot" (src/core/contracts/session.ts, `LocalSession.ready`); the single-clock host answered all
the same (it held a preliminary island from its constructor). The session over the universe has no craft in
the universe until its ground is in: `snapshot()` before `ready` throws
"LocalSession: await session.ready before the first step, advance or snapshot", and `step` / `advance` /
`advanceRails` do nothing before `ready` (706d5f19).

FOUND BY READING, NOT BY A RUN: capability-settings' bench spec (tests/browser/bench/calibration.perf.spec.ts,
the four shots through the scripted pilot) was not flown on the session over the universe. Expected on the
tree as it stands: the page throws in its frame loop at the first change of scenario.

Asked, one of:
- (a) the lab: make the new session, await its `ready`, then assign it (three lines in `placeScene`); or
- (b) the session: answer a snapshot before `ready` as World did. Looked at and not built: the craft would
  stand in a preliminary island outside the universe and be entered a second time, and for orbit starts that
  is the same vessel object as the golden's start state.

## 2. deploy/bench/derating.ts (platform-delivery) and 3. tools/audio/entryProfile.ts (audio): `createWorld`

Both make their session with `createWorld(defs, scenarioId, { renderRoot: 'rootBody', terrain })` of src/sim.
`createWorld` goes with the single-clock host: THESE TWO FILES ARE WHAT STANDS BETWEEN THE DELETION AND A CLEAN
`git grep` (and a tree that compiles). Asked: `createSession` of src/session with the same options
(`SessionOptions.renderRoot` is the same option under the same name, since 74525ac1), by their owners or by
the lead's word to session-switch. Note for the derating benchmark: its recorded figures were taken on World,
and a step of the session over the universe costs 2 to 9 microseconds more (docs/handoff/session-switch.md
section 3).
