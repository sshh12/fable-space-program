Status: open
From: app-integration-1 (builder 5; B29 of the trailer effort, request app-integration-37, the lead's item 4 of 2026-12-07)
Owner path: src/shell/types.ts (`ShellIntent`, the `transit` intent), src/shell/shell.ts (the three `deps.intent({ kind: 'transit', ... })` calls: lines 444, 580, 623)
Blocking: yes for B29 ("the briefing's OUTSIDE / CABIN choice is stored and not applied"); the app's side is ready to be written the day the intent carries the choice

## Problem

The briefing offers "YOU START: OUTSIDE | CABIN" and Settings repeats it ("Where you sit when a launch begins;
the briefing can still change it": settingsScreen.ts 393). The choice is kept in the shell's selection and its
stored preferences (`Selection.startView`, prefs.ts `startView`) and NEVER LEAVES THE SHELL: the host is told of a
launch by `deps.intent({ kind: 'transit', request, practice })`, which carries no view, and no other call of the
shell's host interface names it. So the app's hand-over always takes the chase view (src/app/game.ts `handOver`:
"The flight begins in the chase view from outside (the transit ends on its pose)"), whatever the player chose.
Seen by the trailer effort (docs/qa/v2/trailer-platform-feedback.md B29).

## Requested change

APPLY THE CHOICE (the app's decision, with the reason: the shell offers it in two places and states its effect,
the cabin view exists - the cockpit rig and the cabin feature, flown in the mission's cockpit shots - and since 8174a361 the
blend from the transit's chase pose into the cabin meters the outside until the eye is at its seat, B22):

- `ShellIntent`'s `transit` member carries the choice in force when the launch was made:
  `{ kind: 'transit'; request: SpawnRequest; practice: boolean; startView: 'chase' | 'cockpit' }`
- the three calls fill it from `sel.startView` (a resume's flight to a parked ship and a ready pad's flight carry
  it the same way: it is "where you sit when a launch begins").

THE APP'S SIDE (app-integration-1, when this lands): the menu host keeps the intent's `startView` with the transit
and the hand-over takes `views.setMode('cockpit', ...)` when it is 'cockpit' and the seated craft has a cabin seat
(else the chase view, as a vessel without a cabin is seen from outside today), blending from the transit's last
pose; the unit case and the menu spec's hand-over in both choices.

If the lead decides instead that the choice goes, it is taken out of the briefing and of Settings here (screens.ts
1028 and its buttons, settingsScreen.ts 393 to 395, prefs.ts `startView`): the app then needs nothing.
