Status: open
From: shell-menu (fifth builder, 2026-12-02, run 13 on the tree with core 3b6a3076)
Owner path: src/render/core (bloom, the temporal resolve) or whoever draws the pad's lamp heads (src/render/site, src/render/vehicle)
Blocking: no. The Hangar, the stages view and Settings > Graphics are judged "at the bar by day; by night with this reservation" in docs/handoff/shell-menu.md section 6.

## Problem
At night, with the lunar stack on Ka Lae LC-1 under its floodlights, the lamp heads bloom into LARGE WHITE DISCS
(four to six of them, each about a twentieth of the frame's height, standing on the stack) WHILE THE CAMERA MOVES
SLOWLY, and are small bright points when the camera stands still. The menu's turntable orbits the craft at 3
degrees a second (frontend-ux 4.1: the scene moves), so the Hangar, the stages view and Settings > Graphics show
the discs at every size; the briefing's view of the pad, the hold and the flight hand-over stand still and are
clean.

## Evidence (run 13, out/screens/shell-menu, all at the meter's own exposure, EV100 11.2 to 11.4)
- Moving (the turntable's drift): `hub-hangar-1920x1080-night.png`, `hub-hangar-stages-1920x1080-night.png`,
  `hub-settings-graphics-row-1920x1080-night.png`; the same at 1280x720, 2560x1440, 3440x1440 and 3840x2160
  (the discs are larger against the frame at 1280x720 and at 3840x2160).
- Still (the same page with `&reduced=1`: no drift), the same craft, pad and hour, twelve bearings 30 degrees
  apart: `explore-hangar-night-turn0.png` to `turn11.png`: no disc at any bearing.
- Still: `deploy-briefing-1920x1080-night.png`, `flight-1920x1080-night.png`: no disc.
- Page: `/labs/shell/?governor=off&queue=free&padhour=23` (Enter, E: the Hangar); `&reduced=1` stops the drift.

## Requested change
The lamps' bloom should not depend on whether the camera moves: either the still picture is right (points) and
the moving one should match it, or the reverse. Nothing in the menu was changed to hide it (the turntable still
drifts by night).
