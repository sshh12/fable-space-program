Status: open (decided by the lead; not started)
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
