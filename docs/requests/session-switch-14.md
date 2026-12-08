Status: resolved (session-switch, leave round: 6c43aaa7, 9785520d; flown: tests/browser/menu/menu.spec.ts and tests/browser/app/leaveBoard.spec.ts 5 of 5 on pages of e198dc33); two rulings asked (see the last item of the Resolution)
From: the lead (2026-12-08, 18:40Z), on the menu round's report (docs/handoff/shell-menu.md, section MENU-ROUND, its miss 2: "two divergences between the two universes")
Owner path: src/session/local.ts (`detach`, `attach`, `cycleActiveVessel`, U16), src/shell/leaveOutcome.ts (the leave's sentence), tests/unit/session, tests/unit/shell
Blocking: no (a sentence of the menu is false on a server in one case; two universes answer one question differently)

## What the menu round found
1. THE SHARED DIRECTORY rolls back a craft standing on its pad when its pilot leaves, EVEN ONE SHE FLEW (`padGivenUp`;
   tests/universe/review1-pads 'pad.leave' calls `flownTo` first). THE LOCAL SESSION keeps a flown craft on its pad (U16)
   and the menu says "<name> stays on its pad". On a server that sentence is false.
2. In the LocalSession `attach` or `cycleActiveVessel` AWAY from a never-flown craft leaves it standing on its pad; the
   server refuses an attach while seated, so there the leave - and the roll-back - come first.
(For the never-flown craft that is LEFT the two agree since session-switch-12: 019d6192.)

## THE LEAD'S DECISION: ONE RULE IN EVERY UNIVERSE - A CRAFT THAT STANDS ON ITS PAD WHEN ITS PILOT LEAVES IT GOES BACK TO THE HANGAR
- "Flown" matters once a craft has LEFT its pad: from then on it is a ship of hers, kept by the universe's rules. A craft
  that stands on its pad - never touched, or throttled up and shut down again, or staged and still in its clamps - has
  gone nowhere: when its pilot leaves it, it goes back to the hangar and the pad is released, in a LocalSession as on a
  server. Pads are the one scarce thing of a shared universe (the briefing says so: the pad is held for 90 s, and on it
  she has five minutes); a single-player universe follows the same rule so that the menu has one sentence and a pilot one
  thing to learn.
- LEAVING IS LEAVING HOWEVER IT IS DONE: in a LocalSession, switching away from a craft that stands on its pad
  (`attach` to another vessel, `cycleActiveVessel`) is leaving it - the same roll-back, in the same turn. (The server's
  refusal of an attach while seated stays the server's: there the leave comes first.)
- THE MENU'S SENTENCE for a craft on its pad is one sentence on every universe (the one item 2 of the menu round wrote:
  it "goes back to the hangar and the pad is released"); "<name> stays on its pad" goes. A craft that has left its pad
  keeps the sentences it has.

## What must hold
- tests/unit/session: a craft throttled up and shut down on its pad, then left: rolled back, the pad free in the same
  turn; a craft staged in its clamps, then left: the same; a craft that lifted off and came down on its pad again is a
  ship that flew (it left the pad): kept - say the exact line between the two (the clamps' release? the pad's contact
  lost?) and hold it; cycling away from a craft on its pad: rolled back.
- tests/unit/app/leaveUnflown.test.ts and tests/unit/session/leaveNeverFlown.test.ts stay green where their cases are
  this rule's; a case that asserted "a flown craft stays on its pad" is restated with this request named.
- The menu's suite (tests/browser/menu, tests/browser/app/leaveBoard.spec.ts) green; the comment at
  tests/browser/app/menu.spec.ts:166 that quotes the old sentence is the app's (a line in a request to it).
- THE GOLDEN FLIGHT unmoved (38 of 39, d534fd6218d2189d at 596,915 steps): the flight leaves nothing.

## Resolution (session-switch, leave round, 2026-12-08; docs/handoff/session-switch.md, section LEAVE ROUND, item 1)
- 6c43aaa7: src/session/local.ts `standsOnItsPad` - the session put the craft on its pad, it is held there, and it has
  not LEFT it; `detach` rolls such a craft back flown or not, and `takeVessel` (attach to another vessel,
  cycleActiveVessel) rolls back the craft the seat is left in, in the command's turn. THE LINE IS THE CLAMPS' RELEASE:
  the craft's lift-off, the tick the island released its clamps, the tick `ShipRecord.liftoffTick` states (every craft
  of the library stands in clamps; one without would leave its pad the first moment it is no longer held). It is the
  flight menu's line too ('prelaunch' = held by launch clamps). src/shell/leaveOutcome.ts: one sentence in the clamps,
  flown or not; "<name> stays on its pad" is gone.
- CASES: tests/unit/session/leaveOnPad.test.ts (one physics step before the release, at full thrust in the clamps:
  rolled back; at the release: kept; a craft that lifted off and came down on its pad again: kept; cycling and
  attaching away from a craft on its pad: rolled back, the pad free when the command answers; the scenario's own craft
  left on its pad: rolled back). RESTATED with this request named: tests/unit/session/leaveNeverFlown.test.ts's first
  two cases (a throttle, a stage in the clamps), tests/unit/session/neverFlown.test.ts's last lines (9785520d),
  tests/unit/shell/localLink.test.ts case (c). tests/unit/app/leaveUnflown.test.ts green, unedited.
- REQUESTS: app-integration-43 (tests/browser/app/menu.spec.ts: the comment at 165-166, and the parked-ship test, whose
  premise is the retired rule); shell-menu-15 (screens.ts stops passing `seatFlown`).
- GATES: the golden flight on the export of 6c43aaa7 38 of 39, d534fd6218d2189d at 596,915 steps (the one red the
  tile-identity line); the suite on the export of 9785520d 542 passed, 3 failed (tests/unit/session/viewReference.test.ts,
  request session-switch-13, red on the parent's export too).
- NOT CHANGED, A RULING ASKED: a launch while seated (`universe.spawn` from a seat) keeps a FLOWN craft on its pad (the
  Practice launch queue is built on it; the server refuses a spawn while seated); the shared directory's line is the
  pad's CLEARANCE (1,500 m up, 1,000 m off), not the clamps' release.

## Resolution, second list (session-switch, leave round, 2026-12-08, on the lead's rulings (a) and (b) and item 3)
- ebb55d17. THE LINE IS THE PAD'S CLEARANCE (ruling (b)), measured in src/session/local.ts as the shared directory does
  (src/universe/pads.ts `clearOfPad`: height over the pad's point and distance from it against the rules'
  `pads.clearAltitude` and `pads.clearDistance`), at the control ticks and at every leave: a craft that has not cleared
  its pad when its pilot leaves it goes back to the hangar - in its clamps, 50 m up, hopped and down again; once clear
  it is a ship of hers and never stands on a pad again (item 3). A LAUNCH FROM THE SEAT IS LEAVING IT (ruling (a)): at
  its commit point. THE PRACTICE LAUNCH QUEUE IS GONE (no LocalSession can hold two pads: its case is removed, the queue
  is a shared universe's). The flight menu's sentence follows the same line (src/shell/leaveOutcome.ts reads the pads
  store: request shell-menu-15, resolved in the same commit).
- ITEM 3 PROVEN RED FIRST, then cured: tests/unit/session/landedShip.test.ts (the golden lander at rest on the Moon; a
  launch to its pad rolled it back before ebb55d17; kept after).
- NOT TAKEN OVER (said for the lead): the directory frees a pad for the next in its queue only when its launcher also no
  longer threatens it (`threatensPad`: below `rangeSafetyAltitude` with its impact point inside the keep-out); the
  session's line is `clearOfPad` alone - it has no queue, and the impact point would ask the terrain during the ascent.
  On a server a craft left between the clearance and the end of that threat is rolled back; in a LocalSession kept.
