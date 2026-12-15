Status: open
From: app-integration-1 (builder 8, 2026-12-15; the lead's item 2 of mission-pictures review 1: "the parachutes: never in the picture when they open, lines like rods, a canopy that stands up on the sea")
Owner path: the parachutes' look and their state after the splash - data/defs/parts/kestrel-capsule.json (the parachute modules' presentation), data/defs/visuals/plumes.json `parachutes` (the canopy and riser style), src/render/vfx/chutes.ts and canopyModel.ts (they draw them); the chute's state on the water is the simulation's (src/sim: the parachute module after `splash`)
Blocking: no for a flight; yes for the splash and descent pictures of the mission

## What the pictures show

The game's own chase pictures of the whole mission through the menu (pages of 32e4dea3, 2026-12-15; out/screens/mission-menu/,
2560 x 1440), and the critic's (docs/qa/v2/mission-pictures.review-1.md, fault 5; ITS PICTURES ARE THE URL FLIGHT OF
2026-12-03, out/screens/mission/, same chutes):

1. THE RISERS ARE RODS. `15-drogue-deploy-chase.png`: one cream bar 15 px wide from the capsule's apex up out of the
   frame; `16-main-deploy-chase.png`: two yellow-orange bars 20 to 35 px wide (x 1220-1290), even and bright from end
   to end, reading as glowing tubes; `16-main-deploy-plus-8s-chase.png` and `15-drogue-deploy-plus-3s-chase.png` (now
   with the canopies in frame): the suspension lines are a fan of fine lines (good), but each RISER below the
   confluence is still a single bright rod as thick as the capsule's docking ring is tall. The real thing (Orion on
   EFT-1 and Artemis I, Apollo): a riser is a flat dark strap (Kevlar or nylon webbing, a few centimetres wide) that at
   20 to 50 m reads as a thin dark line, never brighter than the sky behind it; the suspension lines fan out from the
   confluence as hair-fine lines.
2. THE CANOPY STANDS ON THE SEA. `17-splashdown-chase.png` (33 s after the splash, the craft `splashed`): a main canopy
   at x 390-850, y 160-500 stands as an upright orange-and-white half-dome beside the capsule, full and round, with
   speckle on its gores; `17-splashdown-splash-plus-10s-chase.png` the same 10 s after. At the splash the mains lose
   their air at once and lie flat on the water within seconds (Apollo, Orion, Dragon recovery footage), a crumpled
   sheet of cloth spread on the swell, half sunk.

## Requested change

1. Risers: a strap, not a bar - a width of the webbing's real size (centimetres; at least one pixel, never a glowing
   cylinder), the strap's own colour lit by the scene (dark under a dusk sky), not emissive and not brighter than
   the sky behind it at any distance; from the confluence up, the suspension lines as now.
2. The canopy on the water: from the splash the cloth deflates within a few seconds and lies on the water surface: no
   canopy stands up out of the sea once its air is gone. MEASURED (tests/browser/app/chaseLaw.spec.ts, arm splash,
   qa-drogues, pages of 6934e7f2; out/screens/app-integration-1/b8-law/after-splash-splash+33s.png): 33 s after the
   splash the simulation states BOTH chutes `cut` (inflation 0) and the craft `splashed` - and two canopies still
   stand upright, round and full, at the frame's edges. So the state is there; what draws a cut chute as a standing
   dome is the effects' (src/render/vfx/chutes.ts): a cut canopy on the water should collapse onto it.

## The camera's side (done here, for reference)

The chase rig frames deployed canopies and their lines inside the HUD's free area once a chute is out (src/camera
chaseSubject.ts `canopySpheres`, `chaseExtent`; THE FLIGHT's LAW of builder 8). At the splash the canopies drop out of
what the rig frames (they collapse): it frames the capsule alone again, so a canopy standing on the water is seen only
where it falls in the frame - which it should not, standing.
