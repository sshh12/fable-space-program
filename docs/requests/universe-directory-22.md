Status: BUILT, both mends as asked (universe-directory F11, 2026-12-03, the commit whose subject begins "universe-directory: (F11) request universe-directory-22"). (1) `restart-hold.test.ts`: beta stands BESIDE alpha (`{ x: 150, y: 0, z: 0 }`), off its thrust line. (2) `pad-launch.test.ts`: the altitude bound is of THE VESSEL THE FIRST RANGE NOTICE NAMES, where it was last seen (every piece of the launcher is followed slice by slice; the named vessel is gone when the notice is told), and the notice must name the launcher or a piece of it. ALSO, same cause, found by F11 before the request: `merge-approach.test.ts` flew its passes on one line and the two craft were destroyed inside the merged island: its head-on passes have a miss of 300 m, its crossings 100 m more (commit de949355).
From: contact-docking (builder 2, 2026-12-03)
Owner path: tests/universe/restart-hold.test.ts, tests/universe/pad-launch.test.ts (the scenes; nothing of src/universe)
Blocking: `npx vitest run tests/universe` is 2 red of 728 since the pair pass (commit c6404a10); both are scenes in which two vessels now really meet

## Problem
Vessel-to-vessel contact is real in every authoritative island (ARCHITECTURE 7.4; docs/handoff/contact-docking.md
1.2, 1.3). `tests/universe` whole, on an export of HEAD 099f106d (through at-head): 50 files green, 2 files with
ONE red case each; the two files on the commit before the pass (9c22bf0a, `--commit=c6404a10^`): 35 of 35.
Both cases are scenes whose vessels flew through each other before and touch now. Neither is a fault of the
pass that I can find; both need the scene (or the bound) changed, which is yours.

1. `restart-hold.test.ts`, "ON A SHARED CLOCK, two pilots in one island ...": `expect(rg.fates).toEqual([])`
   receives twelve fates with `reason: 'impact'` (the first: "Lyra-D deep-throttling methalox descent engine").
   The scene puts `beta` at `{ x: 0, y: 150, z: 0 }` from `alpha` and then burns `alpha` at throttle 0.2 for
   ten seconds of island time: +Y is the ferry's thrust axis, so `alpha` flies into `beta` and the collision
   destroys parts of both (crash regime). The same scene as island-core's `reference.test.ts` had (bravo 100 m
   ahead of alpha on its thrust line), which builder 1 moved beside.
2. `pad-launch.test.ts`, "a launcher that fails after its pad was given away and falls back on it IS destroyed
   by the range ...": `expect(lowest).toBeLessThan(p.rangeSafetyAltitude + 100)` receives 5151.1. With
   `PAD_LAUNCH_REPORT=1` at HEAD: `apex 7780 m, last seen at 5151 m`; the first range notice is for
   `meridian-lunar~interstage-1` ("Meridian M-1", the piece the tumbling stack shed) and not for the launcher
   itself, which is 151 m higher at that moment. `lowest` is the LAUNCHER's altitude at the first notice of ANY
   piece; before the pass the pieces of the break-up fell through each other and stayed within 100 m, now they
   are solid to each other once their nascent pair ends (the fates show no part lost before the range's
   destruct: contact without damage; I did not trace the pieces' contacts tick by tick).
   The range still destroys each piece at its altitude (the fates: clamps recovered, then M-1 destroyed).

## Evidence
`out/scratch/contact-docking/b2-universe-head.log` (the whole suite at HEAD), `b2-universe-before.log` (the two
files at c6404a10^: green), `b2-padlaunch-report.log` (the report line above).

## Requested change
1. `rg.ship('beta', 'bob', { x: 150, y: 0, z: 0 }, ...)` (beside, as the other cases of tests/universe place a
   second craft), or any offset off alpha's thrust line.
2. Measure the altitude of the vessel THE NOTICE NAMES (`notice.vesselIds[0]`) at the notice instead of the
   launcher's, or widen the launcher's bound to what a break-up's pieces can be apart after a fall of 2.6 km
   from the apex.

## Workaround in place
None; the two cases are red at HEAD. Not verified by me with the changes (tests/universe is not my path).
