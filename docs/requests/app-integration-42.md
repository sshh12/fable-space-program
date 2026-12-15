Status: RESOLVED (app-integration-1, builder 7, 2026-12-15; commits 5ac785f8, 214da8ce): on the lead's rule of 2026-12-15 - the display craft stands on the first free pad of ITS CLASS (the class the menu's own analysis states of it: `capabilities(...).padClass`, no lookup in the vehicle table); every pad of its class taken: on the first of them all the same, and the universe's craft standing there is not drawn while the display craft does (`present`: never two crafts through each other); never on a pad of another class. FLOWN (tests/browser/vehicle/fleet-turntable.spec.ts, FLEET_TURNTABLE_STILL=1, gpu-shared, pages of 8130c1ac; log out/scratch/app-integration-1/logs/b7-s1-turntable.log): the Pathfinder on LC-4 (light); the Kestrel LF, the Pelican and the Atoll on LC-3 (medium); the Albatross, the Egret, the lunar stack and the Pelican Heavy on LC-1 (heavy). Sheet out/screens/app-integration-1/b7-turntable-s1-sheet/sheet-01.png (the eight, looked at; the Pathfinder whole: b7-turntable-s1/azimuth-pathfinder/menu-turntable.png, on the light mount's small deck). The hero's asks ahead follow the class (one pad of each class: MenuHost.turntablePads).
From: fleet-pads (builder 4, 2026-12-08; the lead's item 4: every craft of the menu's turntable looked at, "a craft off its pad")
Owner path: src/app/menu.ts (`displayPad`, line 462: the pad the display craft stands on)
Blocking: no (the turntable draws every craft; one of them stands on the wrong kind of pad)

## Problem

The menu stands every display craft on "the first pad of the home site no craft stands on or is bound for"
(`displayPad`), whatever the craft's class. Every pad of a site has its class (`PadDef.class`: light, medium,
heavy) and its hardware built to it - the mount's deck, its opening and its clamp seats (fleet-pads: the heavy
class's 22 m deck with a 4.78 m opening and seats on a 5.6 m circle; the light class's 8.4 m deck, 0.95 m opening,
seats on 1.34 m) - and every vehicle states its class (`VehicleDef.padInterface.class`; the menu's own list says
"Light pads", "Medium pads", "Heavy pads" under each craft).

Seen (the game's menu, 1280 x 720, tests/browser/vehicle/fleet-turntable.spec.ts with FLEET_TURNTABLE_STILL=1, pages
of eafd7ddc; out/screens/fleet-pads/b4-turntable/azimuth-pathfinder/menu-turntable.png, crop
out/screens/fleet-pads/b4-turntable/crop-azimuth-base.png): THE AZIMUTH 1 / PATHFINDER ("No crew - Light pads")
STANDS ON KA LAE LC-1, THE HEAVY PAD: its 1.1 m first stage hangs over the heavy mount's 4.78 m opening on its own
small clamps, which meet nothing; LC-1's clamp seats stand far outside it. All eight crafts are shown on LC-1 (the
turntable's lines: "on lc-1" for each); the medium ones (Solstice Kestrel LF, Pelican, Atoll) stand on the heavy
mount too, with its opening wider than their 3.3 m first stages' clamp circle (4.31 m on a medium pad).

## Requested change

`displayPad` takes the first free pad of the home site whose class is the craft's
(`padOf(site, id).class === defs.vehicles[vehicleId].padInterface?.class`; a vehicle without a `padInterface` as
now), falling back to the first free pad as now when the site has none of the class free. Ka Lae has a pad of every
class (LC-1 and LC-2 heavy, LC-3 and LC-9 medium, LC-4 to LC-8 light). The turntable's camera frames the craft where it
stands (`turntablePose`), so nothing else should need to change; fleet-turntable.spec.ts prints the pad of each.

## Evidence

out/screens/fleet-pads/b4-turntable/sheet.png (all eight), the crop above; the spec's log lines
`[turntable] <vehicle> on lc-1`.
