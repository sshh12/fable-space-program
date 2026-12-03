Status: open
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
