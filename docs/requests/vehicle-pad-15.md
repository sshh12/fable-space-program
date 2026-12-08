Status: open
From: the trailer capture effort (docs/qa/v2/trailer-platform-feedback.md; routed by the lead, 2026-12-07: docs/qa/v2/trailer-platform-feedback.routing.md)
Owner path: src/render/vehicle (vesselFeature.ts departedVessels; the canopy's material; the pad's lamps)
Blocking: B15: yes for a docking seen in the picture

## Problem
B15 at a hard dock the base vessel is drawn fading and flying off for 1.2 s (departedVessels spares only docked.absorbedVesselId: spare every vessel that left in the snapshot of a docked event and whose parts are in the merged vessel); B14 cut parachute canopies on the water render with teal and cyan stripes; B13 pad floodlights render as fixed-size white orbs at every exposure (request shell-menu-9, open). Also from 3.1: the model-against-bounds test and the docking port's petals; the Kestrel LF's escape tower on the port's face.

## Evidence
Each bug's section of docs/qa/v2/trailer-platform-feedback.md names the repro URL, the take and the file and line (line numbers of commit 54fc4b81); takes are under C:\devable-trailer\out	railer\shots.

## Requested change
Each bug cured where its cause is, or its cause found where the feedback says "not located"; a case that is red before the cure; the pictures looked at. A cure that is meant to move pixels is told to the lead before the image gate is flown (the lead re-records).
