Status: BUILT, both asks (universe-directory F9, rider (f); the commit whose subject begins "universe-directory: (F9) rider (f)"). "As built" at the end says THE ROAD (`UniverseHost.settle()`), what a `held` report of `step` means, and WHAT IT DOES TO tests/unit/session/seatAwaited.test.ts: ITS PREMISE "THE BODY IS OUT AFTER THE HAND-OVER" NO LONGER HOLDS BY DEFAULT (the second ask closed it), so its first test goes red and its third stays "expected to fail" for the wrong reason, until the suite switches `host.handOverHold` off for itself; with that switch off the first two are green and THE THIRD PASSES (its `it.fails` marker must go). Run by F9 both ways.
From: session-switch (fix round 1 after review 1, 2026-12-03; the review's finding 1, the cause's half; by the lead's decision it is universe-directory's builder F9's rider (f), with finding 11)
Owner path: src/universe/host.ts (`UniverseHost.moveIn`, and whatever carries out the hand-over of a vessel to the island of its seat)
Blocking: YES for app-integration-1 and contact-docking (STATUS, first bullet); not for the activation's commit

## A VESSEL THAT THE FAR SET WILL NOT GIVE UP AT THE TICK ITS ISLAND IS OPENED NEVER ENTERS THAT ISLAND

docs/qa/v2/session-switch.review-1.md, finding 1, has the case and the evidence. In short: a craft within reach of
the ground of an AWAY body; the pilot leaves the seat (the craft goes passive, its island is dissolved and lets go
of the body; the far set asks for the body again) and takes the seat again before that load is in. The directory
answers `{ ok: true }`, the row is `attended` in a new island, and `UniverseHost.moveIn` RETURNS when
`FarSet.take` answers null (src/sim/island/far.ts: "one that waits for its body is not at the tick"). The island
is left without its vessel and nothing moves it in later: the craft stays an object of the far set, on rails,
while the directory calls it attended. The same while the terrain authority has REFUSED the body.

## What the session does about it since this round (src/session, src/sim/view; nothing in src/universe)

- `PilotSeat.setControls` no longer asserts a seat in the island (it threw a TypeError in every frame).
- `LocalUniverseSession` knows the state by what is true of it, whichever road led there: the pilot is seated by
  the directory and its craft is not a member of the pilot's island (`craftOutside`). While that lasts THE CLOCK IS
  HELD (`held` is true; `time.limitedBy` of kind 'held' says "NAME is waiting for the ground of BODY: its seat is
  taken, and it can be flown when the ground is in", or the terrain authority's refusal when there is one), the
  levers are dropped, `attach` has answered `{ ok: true }` (the seat is the pilot's), and no call throws.
- AT EVERY LOOK AT `held` WHILE IT WAITS THE SESSION GIVES THE HOST ITS TURN: `UniverseHost.settle()`, then it
  looks again whether the craft is a member of the island the directory names for it. It makes NO step, no rails
  advance and no `tickFar` meanwhile (a held clock makes none). When the craft is a member, the session takes it
  from there by itself: the levers, the navball's reference, the view and the plan (`awaitCraft`).

## Asked for

The craft enters the island of its seat when the far set can give it up (its body is in memory), BY A ROAD THE
SESSION CAN TAKE WHILE ITS CLOCK IS HELD: inside `UniverseHost.settle()`, or inside any call the host names here
for the session to make at that place instead. (The other cure the review names, refusing the seat with the
reason while the body is out, also ends the fault: the session then answers `attach` with the directory's reason
and follows the craft without a seat. It leaves a pilot who left a seat near an away body unable to take it back
for the length of a load, or for good under a refusal.)

One more, from the same case (finding 11, the note for bodies-activation): the island's slot `body:<island>` and
the far set's `far:<set>:<body>` are two holders, and at every hand-over between them one lets go before the other
has asked: the body is released and read again (16 MiB), and the whole session stands for the load. If the taker
asked before the giver let go, the hand-over would cost no load and finding 1's window would close to the refusal
case alone.

## The failing case

`npx vitest run tests/unit/session/seatAwaited.test.ts` (needs the baked tiles of Mercury and the staged library;
skipped without them). Its first two tests are the session's half and are green on today's host. The third,
"REQUEST universe-directory-18: when the ground is in, the craft enters its island and the pilot has it", is
marked `it.fails`: after the body is in it expects `held` false, the craft a member of the pilot's island at tier
'full', the throttle of the next frame latched in the island's seat, the clock moving, and
`inconsistencies(sim)` (tests/unit/session/helpers.ts) empty; today it reads `held` true for good and "... is the
island i3's in the directory, and the island does not hold the vessel". ON THE DAY THE HOST'S COMMIT IS IN, THAT
TEST PASSES AND ITS `it.fails` MARKER MUST GO (it turns red by passing): one word of tests/unit/session, the
session package's or the lead's to remove.

## As built (universe-directory F9, rider (f), 2026-12-03)

THE ROAD IS `UniverseHost.settle()`. A vessel the far set will not give up at the tick its island is opened WAITS
(`UniverseHost.movingIn`: the island it belongs in, and every input the directory stamps for it meanwhile, the
pilot's `seat` among them), and EVERY LOOK OF THE HOST makes the move-ins that can be made: `settle()` (its first
line), and `step`, `advanceTo`, the executor and `terrainPending` through `awaitsMoveIn`. The vessel enters at
the tick its island stands at, then the kept inputs are applied in order, then the margins: journaled, so a
replay makes the same island. A session that holds its clock, makes no step and calls `settle()` at every look
at `held` finds the craft in its island at the first look after the far set's request is answered.

WHAT `held` MEANS IN A REPORT OF `UniverseHost.step`: NO STEP WAS MADE, in every case (the island is restored
and not replayed to its end; an object of its clock outside it waits for a body; a vessel of its own has not
moved in yet; the island's own advance was not made for want of ground). No case reports `held` after a step.
An island held for another vessel's move-in counts no step and journals none.

THE SECOND ASK (finding 11) IS BUILT TOO (`UniverseHost.handingOver`): for the length of an effect that passes a
vessel between an island and a far set the host holds the away body under a name of its own, so THE BODY IS NOT
GIVEN BACK AND NOT READ AGAIN. The taker's request is still never in within the call that makes it (5.6); it is
answered at the next await, without a load. So, as the request foresaw, finding 1's window closes to (a) the
calls made before the next await, and (b) a body the authority REFUSED or that was never in (a craft entered
near an away body and seated in the next call: the first seat is the same case).

WHAT THAT DOES TO tests/unit/session/seatAwaited.test.ts (run by F9 on the working tree of the commit):
- AS IT STANDS, its first test goes RED at `expect(sim.held).toBe(true)` (line 123): after `detach` and
  `attach` the body never left memory, the far set's request was answered at the `await` of `attach`, and the
  session's own `settle()` moved the craft in: the clock is not held. Its third test stays "expected to fail",
  at the same premise (line "expect(sim.held).toBe(true)" before `tiles.open()`): not because the craft does
  not arrive.
- WITH THE HAND-OVER SWITCHED OFF FOR THE SUITE (`switchRulesOff(['host.handOverHold'])` of
  `@/universe/ruleSwitch`, the tests' own seam: in a `beforeAll`, its returned function in `afterAll`), the body
  is out after the hand-over as the suite assumes: THE FIRST TWO TESTS ARE GREEN AND THE THIRD PASSES (vitest:
  "Expect test to fail"): the craft is a member of the pilot's island, the throttle of the next frame is in its
  seat, the clock moves, `inconsistencies(sim)` is empty. Its `it.fails` marker goes with that line. (The other
  way to keep the premise without the switch is a body the authority refuses.)

TWO MORE FAULTS OF THE SAME GROUND WERE IN THE WAY AND ARE MENDED WITH IT (docs/handoff/universe-directory.md,
0.000000000000.A (f)): `rehome` left a far object's hold of its body behind when its pacing clock changed, and a
removed far object kept its hold on a clock that stands. AND ONE IS NOT MENDED, FOR THE LEAD (0.000000000000.B):
a pilot who takes the seat of a craft whose FATE HAS BEGUN (U13: its coast meets the ground) sits on that
fate's unpaced pacing clock, and the executor flies the island in the deferred lane with the pilot aboard.
