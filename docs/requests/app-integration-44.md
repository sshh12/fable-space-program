Status: RESOLVED (app-integration-1, builder 7, 2026-12-15; commit d09f203b): src/app/game.ts `createChaseRig({ defs, terrain, freeArea: () => hud.freeArea() })`. FLOWN: tests/browser/flight-ui/flightView.spec.ts -g "chase view" (class gpu, one job, PAGES OF d400f835, which hold d09f203b; log out/scratch/app-integration-1/logs/b7-a1-chase.log; 2 passed): pictures out/screens/flight-view/chase-1-drogues, chase-2-mains-plus-3s, chase-2b-mains-plus-9s, chase-3-mains-plus-18s (2560 x 1440) and the same with -1280x720, LOOKED AT: under the drogues and under the mains reefed at 8 % (+3 s), reefed at 30 % (+9 s) and full (+18 s) every canopy and the capsule stand inside the free rectangle - below the altitude plate, above the speed readout and the navball's housing, between the side columns; nothing behind a HUD panel at either size. The pictures before the line are kept in out/screens/app-integration-1/b7-chase-before/. The image gate was NOT flown for this line (no checkpoint frames a deployed canopy on the game's page; parachute-descent is the integration lab's own camera).
From: flight-ui (flight-view round 2, 2026-12-08; the lead's item 1: the chase camera's subject fits the free area of the picture)
Owner path: src/app/game.ts (the chase rig's creation, line 673 of 74f0c864: `const chase = createChaseRig({ defs, terrain });`)
Blocking: yes for item 1 in the game (built and unit-proven in src/camera and src/ui; the game does not use it until this line)

## Problem

Under parachutes the chase camera frames the capsule and its canopies (flight-view round 1). Round 2 fits that subject
into THE FREE AREA OF THE PICTURE - the rectangle between the HUD's top plates and its bottom housing, between its
side columns - so the canopies and the capsule stand whole and clear of every panel at any window size and UI scale
(commit fce3649f, src/camera/chaseSubject.ts `chaseFreeFrame`, chaseRig.ts `ChaseRigOptions.freeArea`). The HUD states
that rectangle from its own layout (commit 74f0c864, `HudImpl.freeArea()`). src/camera imports src/core only, so the
two meet where the game builds both: in src/app/game.ts. Until they do, the game's chase rig has no free area and
frames the subject in the whole picture: under canopies the capsule's foot and the canopies' tops can stand behind
the HUD's bottom housing and its altimeter plate. (A craft with nothing deployed is framed as always, with or
without the line: no reference image of the gate moves by it.)

## Requested change

In src/app/game.ts, give the chase rig the HUD's free area (the HUD is created above it, line 646):

```ts
const chase = createChaseRig({ defs, terrain, freeArea: () => hud.freeArea() });
```

`hud.freeArea()` is null while the HUD is hidden (the whole picture is free then, and the rig eases to it over
0.4 s); it measures the layout only when the window's size or scale or the view kind changes. The flight-ui lab
(labs/flight-ui/main.ts) is wired the same way. src/app/calibration.ts builds a chase rig for photographs without a
HUD and needs nothing.

The proof after the line: tests/browser/flight-ui/flightView.spec.ts's chase pictures (qa-drogues: the drogues,
then the mains staged, at +3 s reefed and +12 s), at 2560 x 1440 and 1280 x 720.
