Status: resolved (commit 008691f2, with session-switch-12's 019d6192; menu-round)
From: app-integration-1 (builder 6; B33 of docs/qa/v2/trailer-platform-feedback.md, request app-integration-37; THE LEAD'S WORD OF 2026-12-08: "a craft that never flew and is left - from the transit as from the pad - is rolled back and its pad is free at once, by the same path Leave takes")
Owner path: src/shell/leaveOutcome.ts (`leaveOutcome`, the `local` sentence for a never-flown craft on its pad, line 100 at 2a22def3; the comment at 58 to 62); the shell's builder this round is `first-leg`
Blocking: no (a sentence); it lands WITH request session-switch-12, not before (until then the present sentence is the true one)

## Problem

The flight menu tells a player who leaves a craft that never flew, on the page's own universe (`local`):
"<name> was never flown: it waits on its pad until you launch again. That launch sends it back to the hangar and
frees its pad. Nothing is lost, and it is not kept in My Ships." That was true by the lead's word of 2026-12-03 and
is what src/session/local.ts does today. The lead's word of 2026-12-08 (B33) replaces it: a never-flown craft that is
left is rolled back AT THE LEAVE and its pad is free at once, on every universe - request session-switch-12 makes the
LocalSession do it, and the app now leaves the seat from a transit turned round too (src/app/seatLeaving.ts).

## Requested change

When session-switch-12 has landed: the `local` branch for a never-flown craft on its pad says what a network session
says ("<name> goes back to the hangar and the pad is released. Nothing is lost, and nothing is added to My Ships."),
i.e. the `local` argument no longer changes that sentence; the comment at 58 to 62 says so. Nothing else of the
outcome changes (a flown craft on its pad, Practice, the other situations).

The app's case for the behaviour is tests/unit/app/leaveUnflown.test.ts; the shell's own case for the sentence is the
shell's.

## Resolution

menu-round, 2026-12-08: 008691f2 - `leaveOutcome` has one sentence for a never-flown craft on its pad on every
universe ("<name> goes back to the hangar and the pad is released. Nothing is lost, and nothing is added to My
Ships."); its `local` argument is gone, the flight menu passes no link; tests/unit/shell/localLink.test.ts. THE BOARD
FLOWN (tests/browser/app/leaveBoard.spec.ts, class gpu-shared, PAGES OF f39d7627 - which hold 019d6192 and 008691f2;
log out/scratch/menu-round/logs/g1-leave-board.log; 1 passed in 44.7 s): the Pathfinder launched to ka-lae/lc-4, the
pads store 'reserved' before the leave; Esc, Leave without flying; AT THE HUB lc-4 'free', no vessel; on "Choose a pad"
the board says "9 of 9 pads free" and LC-4 "Free NOW" (out/screens/app-integration-1/leave-board-5-board-after-leave.png,
looked at); the flight menu's sentence as above (leave-board-4-flight-menu.png, looked at).
