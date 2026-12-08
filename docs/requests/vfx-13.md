Status: open
From: the trailer capture effort (docs/qa/v2/trailer-platform-feedback.md; routed by the lead, 2026-12-07: docs/qa/v2/trailer-platform-feedback.routing.md)
Owner path: src/render/vfx (plume glow, smoke.ts)
Blocking: no now; yes for concurrent launches

## Problem
B11 far rocket plumes flash a glow ball on alternate frames while low (seen from 6 to 14 km); B31 one pad-smoke volume for the whole world, ground effects for the active vessel only, the flame of a pad without hardware pointing into the ground; B27 one dropped capture frame about 70 ms after LIFTOFF in every take.

## Evidence
Each bug's section of docs/qa/v2/trailer-platform-feedback.md names the repro URL, the take and the file and line (line numbers of commit 54fc4b81); takes are under C:\devable-trailer\out	railer\shots.

## Requested change
Each bug cured where its cause is, or its cause found where the feedback says "not located"; a case that is red before the cure; the pictures looked at. A cure that is meant to move pixels is told to the lead before the image gate is flown (the lead re-records).
