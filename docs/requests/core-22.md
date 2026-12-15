Status: open
From: cockpit (new round, 2026-12-15; the lead's item 1 after the mission critic's fault 1: docs/qa/v2/mission-pictures.review-1.md)
Owner path: src/render/core (post/exposure.ts, post/exposureMeter.ts, post/farExposure.ts, renderer.ts, lighting/deferred.ts, the `gbuffer` chunk, the resolve's history rescale; RENDER_API sections 6 and 13)
Blocking: yes (the lead's law for the cockpit view cannot be met without the meter's second exposure; the cockpit's side is built behind a lab switch with stand-ins meanwhile, see the end)

# Request core-22: an interior view has TWO exposures - the world through the windows as the chase view exposes it, the cabin as rule 9 exposes it

## Problem

THE LEAD's LAW (2026-12-15): IN THE COCKPIT THE EYE SEES BOTH - THE WORLD THROUGH THE WINDOWS EXPOSED AS THE CHASE VIEW
OF THE SAME MOMENT EXPOSES IT, AND THE CABIN EXPOSED AS RULE 9 EXPOSES IT; the two meet at the window's frame. One camera
exposure cannot do it: the mission's cockpit pictures were exposed at EV 6.1 where the chase view of the same moment was
at EV 15.1, nine stops apart (out/screens/mission/06-earth-orbit-cockpit.png | 06-earth-orbit-chase.png). Today an
interior view has ONE exposure, the cabin's (the interior rules and rule 9), and gives the world in the windows its own
level afterwards through `interiorFarGain` (request cockpit-16): a gain under 1 on the pixels beyond `INTERIOR_RANGE`
that puts the outside's 90th percentile three stops over mid-grey. That is not the chase view's exposure, it is not a
gain the frame's features know (the sky, the stars, the clouds, the effects are drawn and bloomed at the cabin's
exposure and scaled after), it counts the vessel's own hull within 8 m of the eye (a window's well, the boost cover)
as cabin, and it does nothing for a window onto black space or a night side, where what a pane shows is the cabin's
reflection at the cabin's exposure.

## Evidence

- The mission's three cockpit pictures (pages of 32e4dea3) against their chase views: 06 orbit EV 6.1 | 15.1.
  What the panes show there, layer by layer (tests/browser/cockpit/windows.spec.ts, run A on the pages of c040b72d;
  out/screens/cockpit/windows/runA-c1/sheet-layers.png; median luma of 255 at the panes' centres): in the parking
  orbit (the real simulation at qa-leo) the forward panes look into BLACK SPACE (the outside alone: 0 / 0) and their
  milky grey (127 / 146) is the panes' own light drawn at the CABIN's EV 5.41 - the dust film the sun lights (90 /
  105 alone) and the reflection of the sunlit cabin (19 / 19) - where the chase view of the moment is at EV 15.14.
  With the Earth in the windows (FakeSim lowOrbit rolled 180) the world is there, under `interiorFarGain` (0.0040):
  198 / 158 against the chase view's exposure's 90 / 66. At the lunar side window the far gain (0.34) leaves the
  ground at 229 against 123 at the chase view's EV 13.04.
- The stand-in of this request's behaviour, built in the cockpit (`setCabinExposure`, `setWindowsShut`; the frame
  pinned with `setExposureOverride` at the chase view's EV100, the cabin's EV100 metered with the windows shut):
  out/screens/cockpit/windows/runA-c1/sheet-two-exposures.png (chase | before | after): the orbit's panes 127 / 146
  -> 34 / 34, the Earth in the windows 179 / 141 -> 92 / 75 (the chase view's 90 / 66 under the glass), the cabin
  at EV 3.11 where the one exposure keyed it to 4.66 for the window. The cabin's EV with its windows shut is what
  the interior rules give the cabin alone: the evCabin of this request.

## Requested change

A switch, then the behaviour; everything below holds only in an INTERIOR view (`CameraState.kind === 'interior'`)
with the switch on. Exterior and map views do not change, to the bit; with the switch off nothing changes.

1. **The switch.** A stage `meterTwoExposures` in `CoreStages` (`__core.setStages`), `RendererOptions.twoExposures`,
   `coretwo=1` / `coretwo=0` in a page's address; off by default until the lead turns it on in the game (the
   cockpit's side is ready behind its own switch; the image gate's three cockpit views move with it).

2. **Which pixels are the cabin: a material id.** `MATERIAL_INTERIOR = 6u` in the `gbuffer` chunk (TS twin beside
   the others): "a surface of a closed interior that is lit by its own feature; its light is complete in RT5, which
   is pre-exposed by the frame's CABIN exposure". The deferred pass adds RT5 and NOTHING else to such a pixel (no
   sun, ambient, planetshine, local lights, probe). Every pixel that is not MATERIAL_INTERIOR - geometry or sky - is
   THE OUTSIDE, seen through a window (the world, the sky, the vessel's own hull in a window's well, an effect).
   The cockpit writes MATERIAL_INTERIOR for every G-buffer pixel it draws (interior, labels, screens, attitude ball)
   from the moment the switch exists; until then it writes the black MATERIAL_STANDARD record it writes today.

3. **Two exposures, each metered by its own rules.**
   - `evOutside`: THE EXTERIOR METER (every rule of section 13 and 13.1 for `kind: 'external'`: the prior, the lit
     range and the compensation curve, the rules under the sun, the incident-light bound, the sky's rules, the
     emitters' rules 3, 4, 7, 11) over the OUTSIDE's samples only, with every share counted against the number of
     outside samples, not the frame's (what the windows show is metered as a chase view would meter that picture);
     the emitter hints marked `inside` (the panes' sheath, request cockpit-19) count there as exterior hints. With no
     outside sample in the frame (the eye on the console), the prior alone. Adapted by the exterior laws (rule 5).
   - `evCabin`: THE INTERIOR RULES (the log-average key, the night key, the highlight term, the bright areas, rule 9)
     over the MATERIAL_INTERIOR samples only, at their true luminance (RT5 / the cabin exposure), WITHOUT the terms the
     outside drove through the one exposure: cockpit-7's window stop-down, cockpit-16's 2.25 EV key and
     `interiorFarGain` (the outside no longer shares the cabin's exposure). Adapted by the interior law.
   - THE FRAME IS EXPOSED FOR THE OUTSIDE: `frame.exposure` / `frame.ev100` = evOutside (adapted). Every feature
     draws, blooms and is resolved exactly as in an exterior view of the same light.
   - `core.interiorFar` does nothing (gain 1) in this mode.

4. **The cabin's exposure, stated with the frame.** `FrameContext.cabinExposure: number` and `FrameContext.cabinEv100:
   number` (the same units as `exposure` / `ev100`; EQUAL to them in exterior and map views and with the switch off).
   The cockpit writes its interior at `frame.cabinExposure` (its gain `cabinExposure / exposure` on the frame's, CPU
   side, in its own uniform: no change to the frame uniforms is needed). `exposureInfo()` adds `cabinEv100`,
   `cabinTargetEv100` and `outsideShare` (the share of the frame's samples that are the outside).

5. **The meter's histograms.** In the pass (exposureMeter.ts) a sample is the cabin's when its `gbuffer.material` id
   is MATERIAL_INTERIOR; its luminance is `luminance(hdr) / (frame.exposure x the cabin's gain)` (the gain in the
   pass's own uniform); the near histogram becomes the cabin's (the depth test against INTERIOR_RANGE is not used in
   this mode); the geometry histogram keeps every lit sample (so FAR = geometry - cabin is the outside's geometry,
   as the code already computes it); the sky histogram is unchanged. The sunlit-share word counts outside samples only.

6. **What carries over frames.** The resolve rescales a MATERIAL_INTERIOR pixel's history by the cabin's exposure
   ratio (this frame's over the last), every other pixel's by the frame's, as today. A cut (cockpit-14) cuts both;
   `renderExact` meters and holds both; `setExposureOverride(ev)` pins the frame's (the outside's) and a new
   `setCabinExposureOverride(ev | null)` pins the cabin's; a rig's `exposureHint` steers the frame's;
   `CameraState.exposureCompensation` applies to both, `minEv100` to the frame's.

MUST NOT CHANGE: exterior and map views (every recorded meter input to the bit: the unit tests of the meter as they
stand); interior views with the switch off; the cut behaviour; the night key and rule 9 as rules (they move to the
cabin's exposure). The image gate's cockpit views (`sweep-cockpit-leo`, `sweep-app-cockpit`, `lunar-surface-cockpit`)
move by design when the switch is on; the lead re-records them after a look.

## What the cockpit does meanwhile (its side, behind a lab switch; nothing of it is in the game)

`CockpitFeature.setCabinExposure(ev100 | null)`: with a value, the cabin's own light (interior, labels, screens,
attitude ball, the panes' image of the cabin) is written at that exposure by the gain `2^(frame EV100 - ev100)`; the
sun's light on the panes' film stays at the frame's. `setWindowsShut(on)`: the window openings drawn as depth at the
inner wall (the G-buffer's clear record there) so that today's interior meter meters the cabin alone: its EV100 is the
stand-in for evCabin. The frame's EV100 is pinned at the chase view's (`setExposureOverride`): the stand-in for
evOutside. When this request lands, the cockpit takes `frame.cabinExposure` in place of the stand-in, writes
MATERIAL_INTERIOR, and the lab switch goes.
