Status: open (B15 resolved in aed56c6c; B14 and B13 not taken: see Resolution)
From: the trailer capture effort (docs/qa/v2/trailer-platform-feedback.md; routed by the lead, 2026-12-07: docs/qa/v2/trailer-platform-feedback.routing.md)
Owner path: src/render/vehicle (vesselFeature.ts departedVessels; the canopy's material; the pad's lamps)
Blocking: B15: yes for a docking seen in the picture

## Problem
B15 at a hard dock the base vessel is drawn fading and flying off for 1.2 s (departedVessels spares only docked.absorbedVesselId: spare every vessel that left in the snapshot of a docked event and whose parts are in the merged vessel); B14 cut parachute canopies on the water render with teal and cyan stripes; B13 pad floodlights render as fixed-size white orbs at every exposure (request shell-menu-9, open). Also from 3.1: the model-against-bounds test and the docking port's petals; the Kestrel LF's escape tower on the port's face.

## Evidence
Each bug's section of docs/qa/v2/trailer-platform-feedback.md names the repro URL, the take and the file and line (line numbers of commit 54fc4b81); takes are under C:\devable-trailer\out	railer\shots.

## Requested change
Each bug cured where its cause is, or its cause found where the feedback says "not located"; a case that is red before the cure; the pictures looked at. A cure that is meant to move pixels is told to the lead before the image gate is flown (the lead re-records).

## Resolution (fleet-models, 2026-12-07)

- B15 RESOLVED in aed56c6c. Cause: `departedVessels` (src/render/vehicle/vesselFeature.ts) spared only the vessel
  the `docked` event names as absorbed; at a hard dock whose merged vessel carries a new id, the base vessel left
  the snapshot too and was drawn as a ghost fading and flying off for `fadeSeconds`. Cure: in a snapshot with a
  `docked` event, every vessel that left whose parts (part keys `craftId/instanceId`) the merged vessel (the event's
  `vesselId`) holds is spared. Case: tests/unit/vehicle/ghosts.test.ts 'at a hard dock the base vessel leaves no
  fading copy either when the merged vessel is a new one (B15)': on the old function it gives [station, debris]
  where [debris] (run on a copy of the old file); green on the cure. No pixel of a reference image moves (no
  checkpoint shows a docking). Not looked at in a browser picture: the docking takes are the trailer's.
- B14 NOT TAKEN: the canopies, cut ones on the water included, are drawn by the effects package
  (src/render/vfx/chutes.ts, the canopy's style and pattern), not by this package; it belongs to the vfx request
  list.
- B13 NOT TAKEN by fleet-models (not in its brief): the pad's floodlights, request shell-menu-9.

## fleet-pads, 2026-12-08

- B14: the cause is written into docs/requests/vfx-13.md (the sea's swell rises through the flattened cut canopy;
  the canopy is src/render/vfx/chutes.ts). Nothing of this package's draws it.
- B13, what the pad's lamps emit (for the picture-stability builder, who looks at the bloom; nothing tuned here to
  hide it): a floodlight bank is eight round lenses 0.72 m across (material `lamp`, LAMP_LUMINANCE 6.0e5 cd/m^2,
  times the pad's night 0..1) on a pole 34 m (heavy pads), 26 m (medium) or 18 m (light) high; each bank is one spot
  light of 3.0e7 cd (heavy, 80 m from the vehicle), 1.5e7 cd (medium, 56 m) or 6.1e6 cd (light, 36 m), radius
  1.2 m, and a wide apron pool of 8 % of that. The tower's lamps are the same 6.0e5 cd/m^2 on 0.7 x 1.1 m lenses
  (spots of 2.6e5 cd) and work lights of 0.5 x 0.12 x 0.22 m at every level; its beacons `lamp-red` 2.0e4 cd/m^2,
  balls 0.22 to 0.25 m across. Every dressed pad has them now (docs/handoff/fleet-pads.md).

## 2026-12-08, picture-stability (the render core's round; docs/handoff/picture-stability.md)
- B13 MEASURED: bench-pad-dawn warped to the next blue hour (the sun 6 deg under the horizon), floodlights on, the
  chase camera's framing (out/screens/picture-stability/head/b-pad-floodlit-*): the lamp heads are white discs of
  about 50 px at 2560 x 1440 (EV 6.5); still, they do not blink (the scene's largest single-frame event is 27 px, on
  the tower). The stack under them is clipped white.
- THE CAUSE OF A FIXED-SIZE ORB, as the core sees it: a lamp head's emitted luminance stands far over the HDR range;
  it is clipped there (writeHdr, HDR_MAX), so what the bloom spreads is the clip's energy over the head's pixels, not
  the lamp's - the same disc at EV 0 and at EV -3. And (request shell-menu-9) the resolve keeps a sub-pixel source's
  energy according to the camera's motion: still, its firefly rejection takes most of a head that the jitter catches
  in some phases only (points); moving, the history is reprojected and clipped and the current frame's bright samples
  are kept (discs).
- THE CURE I WOULD MAKE, in this package: the head's emissive as a luminance the HDR range holds (its lens's real
  luminance times the share of the head it covers, not the bulb's), so that the clip does not decide its glow and
  the exposure does; in the core (a later round): an energy-keeping resolve for a source smaller than a pixel. The
  round's bloom history (e5f3d3bc) does not change a steady lamp's glow.
