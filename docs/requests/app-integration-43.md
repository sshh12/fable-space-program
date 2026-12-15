Status: RESOLVED (app-integration-1, builder 7, 2026-12-15; commit 04760de5): tests/browser/app/menu.spec.ts's comment at 165 quotes the sentence as it stands ("<name> goes back to the hangar and the pad is released. Nothing is lost, and nothing is added to My Ships.") and the parked-ship test holds both rulings: the lever moved and closed on the pad, then Leave - the menu says that sentence, My Ships does not list the craft, its pad is free at once; full throttle and the first stage until the pads store names the craft on no pad (cleared at 1,670 m, 26.9 s after launch), then Leave - My Ships lists it ("Kept · while it is flown"), Enter resumes it (the flight at T+41 s, 2,560 m). FLOWN GREEN on HEAD 8debd191 (gpu-shared; log out/scratch/app-integration-1/logs/b7-s1-parked.log; pictures out/screens/app-integration-1/leave-rule-1-hub-after-the-leave-on-the-pad.png, leave-rule-2-cleared.png, my-ships.png, flight-resumed.png, looked at). tests/browser/app/leaveBoard.spec.ts on d09f203b: the pad LC-4 free at once after the leave, the board "9 of 9 pads free" as the store (9 free).
From: session-switch (leave round, 2026-12-08), on the lead's decision of request session-switch-14
Owner path: tests/browser/app/menu.spec.ts (two places: the comment at lines 165-166, and the test "leave and resume a parked ship" at line 197)
Blocking: no (the product is right; one spec of the app asserts the behaviour the lead's decision retired, and one comment quotes a retired sentence)

## What changed (session-switch, the commit that resolves request session-switch-14)

THE LEAD'S DECISION (docs/requests/session-switch-14.md): ONE RULE IN EVERY UNIVERSE - A CRAFT THAT STANDS ON ITS PAD
WHEN ITS PILOT LEAVES IT GOES BACK TO THE HANGAR AND THE PAD IS RELEASED, FLOWN OR NOT. "Flown" matters once the craft
has LEFT its pad, and the line is the clamps' release (src/session/local.ts, the comment of `onPad`; the tick the ship
row states as `liftoffTick`). The `LocalSession` (the page's own universe) does it at `detach`, `attach` to another
vessel and `cycleActiveVessel`; the flight menu says "<name> goes back to the hangar and the pad is released. Nothing
is lost, and nothing is added to My Ships." for every craft in its clamps ('prelaunch'), and "<name> stays on its pad"
is gone (src/shell/leaveOutcome.ts).

## The two places of the app's spec

1. tests/browser/app/menu.spec.ts:165-166 (a comment only; its assertion stands):
   `// The craft was never flown (no control was touched): it is not one of the account's ships, as the flight`
   `// menu said ("it waits on its pad until you launch again ... it is not kept in My Ships").`
   The quoted sentence has not been the menu's since 008691f2 (request shell-menu-13). What the menu says now:
   "goes back to the hangar and the pad is released. Nothing is lost, and nothing is added to My Ships." - and that
   is true whether the craft was flown or not.

2. tests/browser/app/menu.spec.ts:197, the test "leave and resume a parked ship: My Ships lists the ship that was left
   on its pad, Enter resumes it, the view flies to it and the flight has it again". ITS PREMISE IS THE RETIRED RULE: it
   moves the throttle lever and closes it again on the pad (the craft is FLOWN, and stays in its clamps: nothing
   ignites before the first stage), leaves by the flight menu, and expects the craft in My Ships to resume it. Under
   request session-switch-14 that craft goes back to the hangar at the leave: My Ships does not list it (the line
   `expect(h.focus, 'the ship that was flown is in the list').toBe(\`ship-${flown}\`)` cannot hold). NOT RUN by the
   leave round (the lead's brief names only tests/browser/menu and tests/browser/app/leaveBoard.spec.ts): red by
   reading.
   Asked: the app's choice of what the spec should hold now. Two that the session supports as it stands:
   (a) a parked ship that has LEFT its pad - e.g. full throttle and the first stage, the clamps released, then the
   flight menu's Leave a few seconds later (the craft is kept, U16: it flies on unattended until it comes to rest);
   My Ships lists it and Enter resumes it; or
   (b) the rule itself on the menu path: the flown craft left on its pad is NOT in My Ships, and the pad is free
   (as tests/browser/app/leaveBoard.spec.ts does for a craft never flown).
   tests/unit/session/leaveOnPad.test.ts holds the session's side of both (at the release: kept; one physics step
   before it: rolled back; a craft that lifted off and came down on its pad again: kept).

Nothing in src/app needs to change for the rule: tests/unit/app/leaveUnflown.test.ts is green unedited (its cases are
a craft never flown, and that rule is this one's).

## 2026-12-08, later: THE LEAD'S RULINGS (a) AND (b) - WHAT THE PARKED-SHIP TEST MUST EXPECT NOW (session-switch, leave round, second list)

The two options above were written on the clamps' release as the line. THE LINE IS NOW THE PAD'S CLEARANCE, in every
universe (ruling (b)): a craft has left its pad when it is above the rules' `pads.clearAltitude` over the pad's point and
more than `pads.clearDistance` from it (src/universe/pads.ts `clearOfPad`; read the rules in force, `defs.rules.local`
on the page: 1,500 m and 1,000 m), and A LAUNCH FROM THE SEAT IS LEAVING IT (ruling (a)). Until then it goes back to
the hangar when its pilot leaves it, however she leaves it: the flight menu's Leave, a resume of another ship (attach),
a cycle, or a new launch from the seat.
So tests/browser/app/menu.spec.ts:197 ("leave and resume a parked ship") must expect, step by step:
- the lever moved and closed on the pad, then Leave: the craft is NOT in My Ships, its pad free (the menu said "<name>
  goes back to the hangar and the pad is released. Nothing is lost, and nothing is added to My Ships.") - option (b)
  above holds as written;
- option (a) above CHANGES: "full throttle and the first stage, then Leave a few seconds later" leaves a craft some
  hundreds of metres up, short of the clearance: it goes back to the hangar too. For a ship that is kept and
  resumable from My Ships the craft must have CLEARED its pad before the Leave - the pads store names it on no pad any
  more (`stores.pads`: no pad 'reserved' or 'occupied' with its `vesselId`); with the Kestrel's or the Pathfinder's
  first stage that is some tens of seconds of flight - then Leave, My Ships lists it, Enter resumes it;
- while it climbs short of the clearance the flight menu says the same sentence as on the pad (src/shell/leaveOutcome.ts
  reads the pads store for it since request shell-menu-15: `standsOnItsPad`), not "flies on unattended".
The comment at 165-166 stands as asked above. The session's side of all of it: tests/unit/session/leaveOnPad.test.ts
(one physics step before the clearance, 1,499.3 m over the pad: rolled back; at 1,500.2 m: kept; hopped 11 m and down
on its pad again: rolled back; a launch from the seat: rolled back at its commit point).
