Status: open
From: the trailer capture effort (docs/qa/v2/trailer-platform-feedback.md; routed by the lead, 2026-12-07: docs/qa/v2/trailer-platform-feedback.routing.md)
Owner path: src/app (game.ts, pilot wiring), src/camera (menuRigs.ts, viewManager.ts), src/pilot/missionPilot.ts
Blocking: B25 and B24: yes for 'the page never stalls'

## Problem
B24 first-use hitches of 450 to 550 ms at the first exterior view or the first Sun in frame; B25 hitches between the title and the first launch (183 and 317 ms on the production page; a8eb8f6d targets it and is unflown with a cold cache); B26 the dawn dive goes near-black for about 1.4 s (transitExposure holds the pad's sunlit prior: blend toward the meter, or derive the pad's EV from the Sun's elevation); B28 pilot=1 throws inside the frame loop for a scenario without a target body; B29 the briefing's OUTSIDE or CABIN choice is stored and not applied (apply it or hide it); B33 the pad board keeps 'Taken by a briefing' after a craft that never flew is left; B22 the cockpit-to-chase blend clips through the hull and swings past the Sun.

## Evidence
Each bug's section of docs/qa/v2/trailer-platform-feedback.md names the repro URL, the take and the file and line (line numbers of commit 54fc4b81); takes are under C:\devable-trailer\out	railer\shots.

## Where each stands (app-integration-1, builder 6, 2026-12-08; docs/handoff/app-integration-1.md section 0)
- B25: GONE ON THE PRODUCTION PAGE - the lunar stack to lc-1 cold at 50 Mbit/s, gpu-quiet: the transit 0 of 33 ms in 895 (l3) and 911 (q4, a44f6430) frames.
- B24: LOCATED - the first exterior view after a cabin start and the first Sun in frame are the one flare normalisation in `sky.prepare` (483.3 ms behind 486.5 ms, traced): request sky-lighting-14 (amended), the user's held cure.
- B33: LOCATED - the LocalSession's `detach` leaves a never-flown craft on its pad: request session-switch-12 (and shell-menu-13 for the flight menu's sentence); the app's part built (src/app/seatLeaving.ts: the transit turned round leaves its seat as the Leave does); its case tests/unit/app/leaveUnflown.test.ts red until then; the board's picture red on HEAD (leave-board-5).
- B29: CURED AND FLOWN - the host's side (src/app/handOverView.ts) and the shell's (929f03d8, shell-menu-11): tests/browser/app/startView.spec.ts, 2 passed (pages of f4c167a4): CABIN on the lunar stack's briefing begins the flight in the cabin, the outside presented until the eye is at its seat; the Pathfinder is offered no choice and begins outside.
- B33: session-switch-12 landed (019d6192): tests/unit/app/leaveUnflown.test.ts green; the board's picture not re-flown since.
- B26, B22: built and unit-proven by builder 5 (dawnDive, viewBlendHull); not flown as pictures this round. B28: cured upstream by trailer-upstream's d439242f (pilot=1 for a mission the scripted pilot cannot fly no longer throws inside the frame loop); not re-flown here.

## Requested change
Each bug cured where its cause is, or its cause found where the feedback says "not located"; a case that is red before the cure; the pictures looked at. A cure that is meant to move pixels is told to the lead before the image gate is flown (the lead re-records).
