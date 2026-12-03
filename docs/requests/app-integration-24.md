Status: open
From: app-integration-1 (builder 2); the lead's routing of 2026-12-03: to the camera's / the vehicle's owner (the chase framing under a canopy), for its visual round
Owner path: src/camera/chaseRig.ts (the default framing: "follows the size of what is left of the vehicle"); src/render/vehicle or src/sim/view (what a deployed parachute adds to the craft's extent)
Blocking: no

## Problem

THE DROGUES AND THE MAINS ARE ABOVE THE PICTURE'S TOP IN THE CHASE VIEW. In both browser missions of
app-integration-1 (2026-12-03, 2560 x 1440, the chase rig at its default framing: `auto`, pitch 0, zoom 1, which
the spec asserts) the pictures at DROGUE_DEPLOY, three seconds after, MAIN_DEPLOY and eight seconds after show
the capsule alone in the middle of the picture under a dusk sky ("Drogues deployed", "Mains deployed" on the
HUD): no canopy is in any of the four. Only the risers show, as two thin lines leaving the top of the picture,
in `16-main-deploy-plus-8s-chase.png`. The canopy exists: after the splashdown it lies on the water beside the
capsule (`17-splashdown-chase.png`).

So the default framing follows the capsule's own size and does not take the deployed canopy into what it frames:
the event the player has waited eight days for is out of the picture unless he turns the camera.

## Evidence

out/screens/mission/15-drogue-deploy-chase.png, 15-drogue-deploy-plus-3s-chase.png, 16-main-deploy-chase.png,
16-main-deploy-plus-8s-chase.png (flight m1) and the same four names under out/screens/mission-menu (flight m2);
the contact sheets out/scratch/app-integration-1/sheets/url-04.png and menu-03.png, menu-04.png. The framing at
each picture: out/mission/browser-mission-menu.json, `shots[].framing`.

## Requested change

Under a deployed parachute the chase rig's default framing takes the canopy in (the extent of the craft with its
canopy and risers, or a pitch that looks up along them), so that the drogues and then the mains are seen to
open; `resetView()` returns to that framing.
