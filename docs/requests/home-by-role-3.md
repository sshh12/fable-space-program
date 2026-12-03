Status: open
From: home-by-role (the fix round after review 1 of bodies-activation, 2026-12-03; the lead's decision 7)
Owner path: src/app (the menu's list of scenarios, `src/app/menu.ts`), src/shell (app-integration-1)
Blocking: no        (nothing of the Earth-Moon mission; it is the condition under which the menu may grow)

(The lead named `docs/requests/app-integration-17.md` for this line; that number is app-integration-1's own
request about the half-second task at the launch key, so the line stands here, in the sender's series.)

## Problem

UNTIL planet-render HAS BUILT THE FRAME'S BODIES BEYOND THE HOME SYSTEM, THE MENU MUST OFFER NO SCENARIO THAT
STARTS BEYOND THE HOME SYSTEM (or leaves it within the flight it offers). One step outside the home body's
sphere of influence the frame's origin is the star, the frame holds the star and three of the ten bodies round
it, and THE MOON IS DRAWN BY NOTHING: its far image fades out at a lit width of 7 display pixels and no frame
body replaces it (review 1 of bodies-activation, finding 2; docs/handoff/home-by-role.md, section 10, "for
planet-render").

## Evidence

- docs/qa/v2/bodies-activation.review-1.md, finding 2 and section 4.2: 1920 by 1080, fov 55 deg, the craft
  0.999 sphere radii from the Earth: a Moon of 6.9 px with 52 pixels lit; at 1.001 radii, the same camera:
  the brightest level 8, 0 pixels lit. A full Moon is drawn by nothing nearer than 514,931 km at 1080p
  (686,574 km at 1440p, 1,029,862 km at 2160p).
- Three scenarios of data/defs go there and are reachable by `?scenario=` today: `fleet-albatross-departure`,
  `transfer-leo-200`, `transfer-albatross-leo-200`. They may stay reachable by URL (the lead).

## Requested change

- The menu lists no scenario whose start is outside the home system, by role and never by a name: the
  start's body is the home body (`homeBodyId(defs)` of `src/core/defs/home.ts`) or one of its attractor
  children (`moonsOf`), and a scenario made to depart it (the three above) is not offered either. Until
  planet-render's hand-off says the frame at the star holds the nearest system's moons.
- Of the same review, 9b, MINOR, in the same paths: the hero subject of the title screen is called `'earth'`
  (`src/shell/*.ts`, `src/camera/menuRigs.ts:277, 286`, `src/app/menu.ts`: 19 lines; its body is found by role
  at menu.ts:183) and `src/core/fakes/menuStores.ts:498` falls back to `bodies[0]` where the library has no
  body of that name: a name in engine code (PACKAGE_RULES 7). A subject named by its role costs the same.

What must NOT change: the app's direct path (`?scenario=`), the mission, the reference images.
