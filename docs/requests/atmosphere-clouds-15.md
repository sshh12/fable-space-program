Status: open
From: the trailer capture effort (docs/qa/v2/trailer-platform-feedback.md; routed by the lead, 2026-12-07: docs/qa/v2/trailer-platform-feedback.routing.md)
Owner path: src/render/atmosphere (shaders/clouds.ts: the resolve; the status)
Blocking: no

## Problem
B21 clouds look blocky from 20 to 400 km (the menu's dive) and speckle at their edges under a telephoto track (the resolve keeps about one march of history for a moving pixel: keep history under pure camera rotation); B30 the atmosphere's status never reports done around a body without an atmosphere render, so a settle runs to its maximum.

## Evidence
Each bug's section of docs/qa/v2/trailer-platform-feedback.md names the repro URL, the take and the file and line (line numbers of commit 54fc4b81); takes are under C:\devable-trailer\out	railer\shots.

## Requested change
Each bug cured where its cause is, or its cause found where the feedback says "not located"; a case that is red before the cure; the pictures looked at. A cure that is meant to move pixels is told to the lead before the image gate is flown (the lead re-records).
