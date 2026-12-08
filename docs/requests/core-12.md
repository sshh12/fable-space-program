Status: open
From: the trailer capture effort (docs/qa/v2/trailer-platform-feedback.md; routed by the lead, 2026-12-07: docs/qa/v2/trailer-platform-feedback.routing.md)
Owner path: src/render/core (post/exposure.ts, frame/math.ts, the lighting's specular term)
Blocking: no for the flight; high for every hero view

## Problem
B07 the exposure meter tests the body's mean sphere for the Sun where the image uses terrain (a white-out at sunrise over low terrain); B08 the exposure surges for about 3 s before an orbital sunrise (the target falls to EV_MIN while the disc is geometrically up but extinct); B09 a large emitter (the entry plasma) pulls the target down by about 7 EV and blows out; B12 specular glints, cockpit caution lights and floodlit skin strobe for single frames (no specular anti-aliasing under the jitter; or the meter's lit-fraction thresholds flipping).

## Evidence
Each bug's section of docs/qa/v2/trailer-platform-feedback.md names the repro URL, the take and the file and line (line numbers of commit 54fc4b81); takes are under C:\devable-trailer\out	railer\shots.

## Requested change
Each bug cured where its cause is, or its cause found where the feedback says "not located"; a case that is red before the cure; the pictures looked at. A cure that is meant to move pixels is told to the lead before the image gate is flown (the lead re-records).
