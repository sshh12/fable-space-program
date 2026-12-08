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

## Amended 2026-12-08 by app-integration-1 (builder 6), the lead's item 6: THE APP'S SIDE IS BUILT; WHAT THE INTENT MUST CARRY

THE LEAD'S WORD: the choice is applied (not taken out); the shell's builder this round is `first-leg`.

EXACTLY WHAT THE SHELL SENDS (src/shell/types.ts, `ShellIntent`):

    | { kind: 'transit'; request: SpawnRequest; practice: boolean; startView: 'chase' | 'cockpit' }

- `'chase'` is the briefing's OUTSIDE, `'cockpit'` its CABIN; the values are `Selection.startView`'s own.
- EVERY `transit` intent carries it, filled from `sel.startView` at the moment of the call - the three calls at
  8750126f: shell.ts:453 (`goToPad`, a ready pad's flight), :589 (`onPhase`, a seat that lands on its own briefing),
  :632 (`beginTransit`). A resume sends no transit intent: it begins in the chase view.
- A CRAFT WITHOUT A CABIN IS NOT OFFERED THE CHOICE, AND THE SHELL DECIDES IT BY THE CRAFT'S DEFINITION (the lead's
  word): where `VehicleDef.cockpit` is null (the analysis says `firstPerson: 'sensorCamera'`; the Azimuth Pathfinder,
  the craft the list opens on, is one) the briefing shows no OUTSIDE | CABIN segment (today it shows OUTSIDE | CAMERA,
  screens.ts:1048, and nothing on this page draws a sensor camera's view: the app's rigs are chase, cockpit, map) and
  the intent carries `'chase'`. Settings' "You start" line is a preference over every craft and may stay; its caption
  could say that a craft without a cabin always starts outside.
- THE APP NEEDS NOTHING MORE: src/app/handOverView.ts `startViewOf(intent)` reads the field where it is present
  ('cockpit' the cabin; absent or anything else the chase view, as today), menu.ts keeps it with the transit, and the
  hand-over (game.ts `handOver`) switches the view manager to 'cockpit' and falls back to 'chase' where the view
  manager refuses the cabin (a craft with no cabin seat). Into the cabin the hand-over's blend presents the outside
  until the eye reaches its seat (the view manager's own rule for that blend, `presentedEnd`, B22); into the chase
  view it presents what it did before (tests/unit/app/startView.test.ts; the transit's hook `lastTransit.startView`
  says which view the flight began in). The app compiles with the field present or absent: no change of the app is
  needed the day the field lands, only the menu spec's hand-over in both choices, flown then.
