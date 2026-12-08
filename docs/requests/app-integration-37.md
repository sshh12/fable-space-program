Status: open
From: the trailer capture effort (docs/qa/v2/trailer-platform-feedback.md; routed by the lead, 2026-12-07: docs/qa/v2/trailer-platform-feedback.routing.md)
Owner path: src/app (game.ts, pilot wiring), src/camera (menuRigs.ts, viewManager.ts), src/pilot/missionPilot.ts
Blocking: B25 and B24: yes for 'the page never stalls'

## Problem
B24 first-use hitches of 450 to 550 ms at the first exterior view or the first Sun in frame; B25 hitches between the title and the first launch (183 and 317 ms on the production page; a8eb8f6d targets it and is unflown with a cold cache); B26 the dawn dive goes near-black for about 1.4 s (transitExposure holds the pad's sunlit prior: blend toward the meter, or derive the pad's EV from the Sun's elevation); B28 pilot=1 throws inside the frame loop for a scenario without a target body; B29 the briefing's OUTSIDE or CABIN choice is stored and not applied (apply it or hide it); B33 the pad board keeps 'Taken by a briefing' after a craft that never flew is left; B22 the cockpit-to-chase blend clips through the hull and swings past the Sun.

## Evidence
Each bug's section of docs/qa/v2/trailer-platform-feedback.md names the repro URL, the take and the file and line (line numbers of commit 54fc4b81); takes are under C:\devable-trailer\out	railer\shots.

## Requested change
Each bug cured where its cause is, or its cause found where the feedback says "not located"; a case that is red before the cure; the pictures looked at. A cure that is meant to move pixels is told to the lead before the image gate is flown (the lead re-records).
