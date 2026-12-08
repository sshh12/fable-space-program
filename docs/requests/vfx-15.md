Status: open
From: fleet-pads (builder 4, 2026-12-08; the lead's item 1: "the engine's nozzle is a pure white disc with the engine off",
out/screens/mission-menu/12-moon-soi-exit-chase.png - the lunar stack's ascent stage seen from behind, coasting home on
rails at x10, five days into the flight)
Owner path: src/render/vfx (feature.ts: the plume clusters of "every vessel with something burning"; clusters.ts
`gatherPlumeClusters`; plumeModel.ts `engineEmissionState`)
Blocking: no (the mission flies; the picture of the coast home shows a light that is not there)

## Problem

ON RAILS THE SIMULATION'S MODULE STATES STAND AS THEY WERE WHEN RAILS BEGAN, AND THE EFFECTS DRAW PLUMES FROM THEM FOR
AS LONG AS THE RAILS LAST. Rails do not run `updateEngines` or the RCS: an RCS thruster's `levels` and an engine's
`shutdownAge` keep their values of the last physics step (the vessel's `tier` even reads 'full'). The effects draw an
RCS plume from any level over 0 and an engine's residual flame from `exp(-shutdownAge / fadeTime)`.

THE MISSION'S OWN STATE AT THE LEAD'S PICTURE (the golden flight's pilot flown headless to its coast home,
out/scratch/fleet-pads/b4/coastState.ts, log out/scratch/fleet-pads/b4/coastState.log): the trans-Earth burn ends
(`tei:tail`), the pilot trims with the RCS (`tei:trim`, RCS levels up to 1.0), the coast begins under physics warp x4
while the trim is still firing, and RAILS BEGIN at ut 938631543.867 (x1000) WITH AN RCS LEVEL OF 0.075 AND THE LYRA-A'S
`shutdownAge` AT 8.14 s. Both stay so for the 54,289 s of the coast to the Moon's sphere exit (ut 938685832.667, the
picture's moment: "RCS max level 0.075", shutdownAge 8.1417). So: no engine flame (exp(-8.14 / 0.25) is nothing),
BUT AN RCS PLUME AT 0.075 DRAWN FOR FIFTEEN HOURS of a coast on which nothing fires.

REPRODUCED in the game's own pages (tests/browser/vehicle/nozzle-cool.spec.ts, the integration lab on the real
session, qa-trans-earth; pages of eafd7ddc; log out/scratch/fleet-pads/b4/jobA.log): the Lyra-A burnt 10 s and cut,
rails granted 3.17 s later (once the craft stopped turning), the RCS's level then 0.055 - the effects report a plume
cluster `rcs:plume.rcs:0.055` at 0 s, 5 s, 60 s, an hour AND A DAY on rails, and draw it: out/screens/fleet-pads/
b4-nozzle/flight/rails-1d-vfx-novfx.png (a day on rails: with the effects a lit plume at the top of the stage; the
same flight without the effects package, nothing). The white dome at the top right of the mission picture is that
plume. The mission's trim fires aft along the stack's axis; its jets merge behind the craft
(`mergeDistance`), and seen end-on from behind the merged jet stands over the engine: that is the reading of the
picture's centred white disc this package can give - the renderer's own nozzle is ruled out (below). PLEASE CONFIRM
the disc with your instruments: fly coastState.ts's state (the rails beginning while the trim fires) and look from
behind the stage.

RULED OUT, the vehicle package's (same spec): the nozzle's own glow (presentation state advanced by the universe's
time: the Lyra-A 1019.0 K at 5 s, 542.9 K at 60 s after the cut both at x1 and on rails, 260 K an hour on - cold, dark
metal); the Sun seen in the bell (the cold engine with the Sun pinned ahead of the nose, the mission's light, in the
game's environment: out/screens/fleet-pads/b4-nozzle/lab-backlit/flight-backlit-sun-ahead.png, the bell dark); the engine's residual flame as the mission flies it
(rails come seconds after the cut).

## Requested change

What a vessel shows of its engines and thrusters follows the universe's time, the same at x1, under physics warp and
on rails: ON RAILS NOTHING FIRES. While the session states `warp.onRails` (or per vessel, if a vessel can be on rails
while the viewer is not), draw no RCS plume and no engine flame from the module states the rails froze; a residual
flame's age is the universe's seconds since the shutdown (the `engineShutdown` event's `ut`, or the shutdownAge last
seen plus the universe's seconds since), not `shutdownAge` as rails left it. (Whether the simulation should zero the
RCS levels and advance `shutdownAge` on rails is the simulation's: both are in the vessel's state and its hash, so
a change there moves the golden flight - the lead's decision. The effects can draw the truth without it.)

## Evidence

out/scratch/fleet-pads/b4/coastState.log (the mission's state, tick by tick from the burn to rails, and at the
sphere exit); out/scratch/fleet-pads/b4/jobA.log (the rails flight's lines: `plume instances 1 [rcs:plume.rcs:0.055]`
a day on); out/screens/fleet-pads/b4-nozzle/flight/ (flight-rails-*.png, flight-novfx-rails-*.png, rails-1d-vfx-novfx.png).
