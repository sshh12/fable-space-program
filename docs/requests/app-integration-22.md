Status: open
From: app-integration-1 (builder 2); the lead's routing of 2026-12-03: to the map's owner, for its visual round
Owner path: src/camera/mapRig.ts (the focus of the map's camera), src/map (what it draws about the focus)
Blocking: no for the mission (it flies); yes for "screenshots at every milestone in all three views" as evidence: four of the map's seventeen pictures show the wrong body

## Problem

THE MAP OPENED AT THE MOON STILL SHOWS THE EARTH. In the browser mission through the menu (run m2 of
app-integration-1, 2026-12-03, pages of c85a3067, 2560 x 1440) the map view is opened at every milestone. On
the pad it opens on the Earth (the body at the render root: `mapRig.ts` `activate`, "without a focus the map
opens on the body at the render root"). The rig then KEEPS that focus for the life of the page (`let focus`,
changed only by `CameraInput.focusBodyId` / `focusVesselId`), so the map opened at MOON_SOI_ENTER, LUNAR_ORBIT,
LUNAR_TOUCHDOWN and LUNAR_LIFTOFF is still centred on the Earth: the Earth's globe with the launch site's label
and the two recovery zones fills the picture, and the craft, the Moon and the craft's lunar orbit are not in it
(the HUD beside it says ORBIT Moon, 110.5 x 98.8 km). A player who opens the map in lunar orbit, having looked at
it once on the pad, sees the planet he left three days ago.

The pictures at TLI_COMPLETE, MOON_SOI_EXIT, EARTH_PERIGEE_TARGETED and ENTRY_INTERFACE (the Earth-Moon system
with the path and its marks) and every picture on the Earth are right.

## Evidence

out/screens/mission-menu/08-moon-soi-enter-map.png, 09-lunar-orbit-map.png (looked at in full size: the Earth's
globe, "Ka Lae Pacific Spaceport, Launch Complex 1", "Central Pacific", "South Pacific", a ring about the globe,
"SATURN +7" at the right), 10-lunar-touchdown-map.png, 11-lunar-liftoff-map.png; the contact sheets
out/scratch/app-integration-1/sheets/menu-02.png and menu-03.png. The spec:
tests/browser/mission/lunar-direct.spec.ts (`MILESTONE_VIEWS`, `setViewAndWait(page, 'map')`: it switches the view
and touches nothing else, as a player's M key does).

## Requested change

By default the map's focus follows the body of the active craft's sphere of influence (a craft that enters the
Moon's sphere has the Moon at the map's centre when the map is opened, or the craft itself); a focus the player
chose (a click on a body or a craft) is kept until he chooses another. The lead's words of 2026-12-03.
