Status: open
From: the trailer capture effort (docs/qa/v2/trailer-platform-feedback.md; routed by the lead, 2026-12-07: docs/qa/v2/trailer-platform-feedback.routing.md)
Owner path: src/pilot/dockingPilot.ts, src/universe/claims.ts (read only), tools
Blocking: no

## Problem
B16 the docking pilot's align loop diverges with a lateral offset (0.26 m grows to 4.6 m) and waits for ever at the 2.5 m gate with a 30 degree roll (dockingPilot.ts:324: a lateral controller that holds under roll, hysteresis on the gate, a back-off and retry with a reported failure) - the independent review's finding 6 is the same matter; B17 a craft placed inside the 1 km join distance passes through (by design: document it for tools or offer an 'as approached' placement); after a soft capture the docked pair turns at 0.23 deg/s and nothing holds its attitude.

## Evidence
Each bug's section of docs/qa/v2/trailer-platform-feedback.md names the repro URL, the take and the file and line (line numbers of commit 54fc4b81); takes are under C:\devable-trailer\out	railer\shots.

## Requested change
Each bug cured where its cause is, or its cause found where the feedback says "not located"; a case that is red before the cure; the pictures looked at. A cure that is meant to move pixels is told to the lead before the image gate is flown (the lead re-records).
