Status: open
From: the trailer capture effort (docs/qa/v2/trailer-platform-feedback.md; routed by the lead, 2026-12-07: docs/qa/v2/trailer-platform-feedback.routing.md)
Owner path: src/render/sky (shaders.ts, probe.ts; feature.ts and flare.ts are HELD for the user)
Blocking: no for the flight; high for first impressions

## Problem
B04 the flare discards the whole solar disc even where terrain hides it (a black disc at sunrise); B05 the flare's visibility test samples jittered depth at unjittered positions (a 30 Hz strobe at first light); B10 the Moon is a glare ball for 1 frame in 12 from LEO in the Earth's shadow (the probe's cycle of 12: the far-body impostor's star-wing term, a hypothesis). B06 (the normaliser's freeze) is the uncommitted cure that waits for the user.

## Evidence
Each bug's section of docs/qa/v2/trailer-platform-feedback.md names the repro URL, the take and the file and line (line numbers of commit 54fc4b81); takes are under C:\devable-trailer\out	railer\shots.

## Requested change
Each bug cured where its cause is, or its cause found where the feedback says "not located"; a case that is red before the cure; the pictures looked at. A cure that is meant to move pixels is told to the lead before the image gate is flown (the lead re-records).
