Status: open - flight-view round 2 (1cf8d271, 3de762c5; the hand-off's FLIGHT-VIEW block): B19 CURED (the terrain
notice once the work has been pending 0.25 s, model.ts terrainPendingFor; unit); B34 CURED (the 'Limited to xN' note
only while the warp stands at its cap; the clock's amber edge still says a cap is there; unit; IT MOVES FIVE HUD
CHECKPOINTS OF THE GATE - sweep-hud-leo, sweep-map-translunar, sweep-lunar-orbit, sweep-separation-debris,
sweep-rails-warp: their clocks carried the note at x1 - the lead re-records or the cure is taken back); B18 NOT REPRODUCED on today's tree - the trailer's scenario trailer-entry-dawn is not in data/defs; through
the game's own entry (qa-entry, pages of 119428e9) the recovery line read the same zone 60 times over 15 s. Its
likely cause, read not proven: src/sim/nav/landingTarget.ts computeLandingTargetReadout takes the zone nearest the
PREDICTED ARRIVAL (the current patches' arrival marker) and, without one, the zone nearest the POINT UNDER THE CRAFT -
a prediction whose arrival marker comes and goes once a second flips the zone between the two (src/sim is not this
package's; a request to the sim if the scenario is brought into the tree and it reproduces). B32 NOT CURED: the
fixture numbers are src/core/fakes/menuStores.ts's (src/core, the lead's path) - the honest form is the lead's to
choose (a lab banner saying the stores are fixtures, or the numbers marked as such). Earlier status: B35 (the HUD toggle drops a frame) addressed by the HUD's warm-up of the flight-view round (822ee1cb,
7fd53aa7: every later look, the key help and the failure banner included, rastered at the mount; see flight-ui-12's
status) but the toggle itself NOT measured; B18, B19, B34, B32 not worked on in that round.
From: the trailer capture effort (docs/qa/v2/trailer-platform-feedback.md; routed by the lead, 2026-12-07: docs/qa/v2/trailer-platform-feedback.routing.md)
Owner path: src/ui (hud/hud.ts, model.ts), src/core/fakes/menuStores.ts
Blocking: no

## Problem
B18 the HUD's RECOVERY line flips between two zones once a second during entry; B19 the 'Loading terrain' pill flashes for single frames (show it only after 250 ms of pending work); B34 the orange 'Limited to x4' note stays on for a whole piloted flight near surfaces; B35 the HUD toggle drops a frame; B32 the shell lab's fixture numbers look like live data. (B36, the orbit panel at extreme warp, is merged with the bundle's bugfixes.)

## Evidence
Each bug's section of docs/qa/v2/trailer-platform-feedback.md names the repro URL, the take and the file and line (line numbers of commit 54fc4b81); takes are under C:\devable-trailer\out	railer\shots.

## Requested change
Each bug cured where its cause is, or its cause found where the feedback says "not located"; a case that is red before the cure; the pictures looked at. A cure that is meant to move pixels is told to the lead before the image gate is flown (the lead re-records).
