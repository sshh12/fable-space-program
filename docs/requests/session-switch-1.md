# session-switch-1: three files outside the package's paths that the switch touches (to the lead)

From: session-switch (builder 1), 2026-12-02. To: the lead (the owners are capability-settings, platform-delivery
and audio; all three packages are closed). State: THE EDITS ARE MADE, each in a commit of its own marked
"session-switch", each the smallest that keeps the file working on the session that `createSession` returns
now. They are listed here so that they can be looked at, or taken back, one by one.

## 1. labs/bench/main.ts (capability-settings): a session takes its place once it is ready

`placeScene` assigned the new scenario's session to `current` and awaited its `ready` afterwards; the lab's frame
loop (src/render/core/lab/labApp.ts: `sim.advance(dt); sim.snapshot()` at every frame, never awaiting) therefore
drew from a session whose start state was not usable yet. The contract says "Await it before the first step,
advance or snapshot" (src/core/contracts/session.ts, `LocalSession.ready`); the single-clock host answered all
the same (it held a preliminary island from its constructor), the session over the universe has no craft in
the universe until its ground is in: `snapshot()` throws the contract's sentence, and `step` / `advance` /
`advanceRails` do nothing before `ready`. The edit: the new session is made, awaited, and only then assigned.

## 2. deploy/bench/derating.ts (platform-delivery) and tools/audio/entryProfile.ts (audio): `createWorld`

Both made their session with `createWorld(defs, scenarioId, { renderRoot: 'rootBody', terrain })` of src/sim,
which is deleted with the single-clock host. The edit in each: `createSession` of src/session with the same
options (`SessionOptions.renderRoot` is the same option under the same name). NOT RUN by this package: the
derating benchmark is a cloud job (its numbers were taken on World: a step of the session over the universe
costs 2 to 9 microseconds more, docs/handoff/session-switch.md section 3, so the benchmark's absolute figures
move by that much when it is next run); the entry profile's output file is recorded data of the audio package
and was not written again.

## What the lead may want instead

- For 1: a session that answers a snapshot before `ready` as World did. It was looked at and not built: the
  craft would have to stand in a preliminary island outside the universe and be entered a second time, and for
  orbit starts that is the same vessel object (the golden's start state). The contract's sentence is the rule.
