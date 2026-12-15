Status: open
From: flight-ui (app builder 8, by the lead's leave, 2026-12-15; the lead's item 4(a): the project's B18, mission-pictures review 1 fault 20)
Owner path: src/sim/nav/landingTarget.ts (`computeLandingTargetReadout`: the target's choice and `predicted`)
Blocking: no (the HUD holds the last good target meanwhile: src/ui/model.ts `LandingTargetHold`)

## Problem

During a lifting entry the recovery panel named "Central Pacific, 3 871 km" at the entry interface, "Central Atlantic,
13.92 Mm, down-range 18.27 Mm ahead, cross-range 5 922 km left, Entry point 10.02 Mm" at the peak of the heating (lift
up, 59.9 km, 10.14 km/s), and "Central Pacific, 2 678 km" at the peak of the load (lift down) - the game's flight
through the menu on 32e4dea3's pages, out/screens/mission-menu/14-entry-interface-*.png; the critic's pictures of
2026-12-03 show the same.

THE CAUSE: `computeLandingTargetReadout` chooses the target nearest the first arrival marker of the current VACUUM
patches (`arrivalMarker`: the first 'impact' or 'atmosphereEntry'), and states that marker as `predicted`. Inside the
air a capsule flying lift-up above circular speed has an osculating conic that does not meet the ground: its first
arrival is the NEXT atmosphere entry after a vacuum arc most of the way round the world (10 Mm on), and the zone nearest
that point is another ocean. With the lift turned down the conic meets the ground again and the readout returns. So
the readout flips between oceans within a minute, and its "Entry point" says nothing about where the craft comes down.

## Requested change

While the vessel is inside its body's atmosphere, coming down:
1. no 'atmosphereEntry' marker of a vacuum conic is a prediction of arrival (it is a skip-out's re-entry the drag never
   lets happen): `predicted` is an impact or null, never that entry;
2. the target is not re-chosen from such a marker: keep the target chosen before the entry interface (or the one
   nearest the sub-point), so a readout never names another ocean in mid-entry;
3. better, where the cost allows: an atmospheric prediction of the splash point (drag and the present lift vector over
   the remaining descent), which is what a recovery display shows.

The HUD's hold (shown with the prediction's age) stays as the presentation's guard either way; with (1) and (2) it
would never have to act.
