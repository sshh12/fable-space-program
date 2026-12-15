Status: resolved (commit 80b6ac9f; proof flown in jobs r1-after and r1-before, class gpu, pages of 80b6ac9f; the white disc NOT reproduced: back to the fleet-pads lane)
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

## The lead's answer (2026-12-15, machine time 05:38Z)

APPROVED AS ASKED, AND THE LAW IS WIDER THAN RAILS: **A PLUME IS DRAWN ONLY WHILE THE SIMULATION APPLIES ITS FORCE.**
What the effects draw of an engine or a thruster follows what the simulation does to the craft on that tick, not a
module state that happens to stand at a value.

1. ON RAILS NOTHING FIRES AND NOTHING IS DRAWN FIRING: no RCS plume, no engine flame, no exhaust trail fed, for a vessel
   on rails, whatever `levels`, `throttle` or `tier` read. Per VESSEL where the view can tell it (another pilot's craft
   may be on rails while the viewer's is not, and the other way about); if the snapshot or the session's view does not
   say per vessel that it is on rails, that is a request to the owner of that view with the exact field asked - the
   contracts under src/core/contracts are the lead's and the answer will be quick. Until it is answered the session's
   `warp.onRails` is the rule for every vessel in view.
2. WHAT FADES BY AGE FADES BY THE UNIVERSE's SECONDS since the cut (the `engineShutdown` event's `ut`, or the age last
   seen plus the universe's seconds since), the same at x1, under physics warp and on rails - the same clock the vehicle
   package's nozzle heat now uses (src/render/vehicle/nozzleHeat.ts, f823d98b): one craft, one clock, and the flame's
   end and the wall's cooling must not disagree on a frame.
3. THE SAME READING AT x1: a thruster whose level stands over 0 on a tick where the simulation did not fire it (if such
   a tick exists off rails: say so with the case, do not cure it blind) is the same fault.
4. THE SIMULATION's SIDE IS NOT CHANGED NOW. The frozen `levels`, the `shutdownAge` that does not age and the `tier`
   that reads 'full' on rails are state that says what is not so, and they are in the hash: a cure there moves the
   golden flight, whose re-record is the user's to make and is waiting on the user already for another reason. RECORDED
   FOR THAT DAY, not built before it: rails begin with every actuator's level at zero, and an engine's cut is an
   instant (`ut`), not an age that somebody must remember to advance.
5. PROOF: the fleet-pads builder's rails flight again (tests/browser/vehicle/nozzle-cool.spec.ts's flight, or the
   effects' own spec on the same scenario): `plume instances 0` at 5 s, 60 s, an hour and a day on rails; a picture pair
   with | without the effects package a day on rails that does not differ at the stage; and the mission's own moment
   (the coast home at the Moon's sphere exit, the lead's picture `12-moon-soi-exit-chase`) pictured again, where the
   centred white disc and the lit dome are gone - if the disc is NOT gone, it was not the trim's jets, and its cause
   goes back to the fleet-pads lane with that picture.

## Resolution

vfx builder, round 2026-12-15, commit 80b6ac9f (src/render/vfx/actuation.ts; clusters.ts, feature.ts, index.ts).

1. ON RAILS NOTHING FIRES AND NOTHING IS DRAWN FIRING, PER VESSEL: the snapshot already says it -
   `VesselSnapshot.translationMode === 'rails'` (src/sim/view/host.ts: an island member 'rails' or 'armed', an object
   outside the island on its conic). No contract request was needed; `warp.onRails` is not read (the viewer's clock; the
   fake session states it whenever the throttle is closed). A vessel on rails gives no plume cluster, so no residual
   flame, plume light, meter hint, trail, pad cloud or dust either. `VfxDebug.stats().railsHeld` counts the vessels on
   rails whose states would have drawn.
2. A RESIDUAL FLAME FADES BY THE UNIVERSE'S SECONDS SINCE THE CUT (`ShutdownClock`): the cut's instant taken where it is
   first seen (`SimSnapshot.ut` less the stated `shutdownAge`), never less than the simulation's own count, kept for every
   engine in view on rails too - the clock the vehicle package's nozzle heat cools by (`snapshot.ut` frame to frame). The
   two packages keep their own copy of "the universe's time since the cut"; the proposal of one copy (src/core/access, or
   the simulation's own instant on the day the golden flight is re-recorded) is in docs/handoff/vfx.md's STATE.
3. A THRUSTER OVER 0 OFF RAILS ON A TICK THE SIMULATION DID NOT FIRE IT: not found by reading (the integrated step writes
   every level and applies its force in the same step; a held vessel's levels are zeroed; a craft sleeps only with
   thrust 0). The Reduced tier (debris) stands its module states still: its shutdownAge is aged by 2.
5. PROOF (tests/browser/vfx/rails.spec.ts, the fleet-pads flight; logs out/scratch/vfx/logs/r1-after.log and
   r1-before.log): before `plume instances 1 [rcs:plume.rcs:0.055]` at 0 s, 5 s, 60 s, 1 h and 1 d on rails; after
   `plume instances 0` at all five (the session still states 0.055). The pair with | without the effects a day on rails:
   out/screens/vfx/rails/sheet-rails-1d-before-after-novfx.png - the same stage (the 10,035 px that differ lie on the
   self-shadow's edges and the rims: two loads' attitudes). The game's own page (qa-trans-earth, chase view, HUD):
   sheet-moment-before-after.png, sheet-moment-crop.png - the lit puff at the rim and its light on the hull gone. THE
   CENTRED WHITE DISC WAS NOT REPRODUCED, before or after; the effects draw each RCS thruster as a cluster of its own at
   its port, never one merged jet over the engine, so the disc is not the trim's jets: it goes back to the fleet-pads
   lane with these pictures. The mission's own flight to the sphere exit (38 min of a browser mission) was not flown.
