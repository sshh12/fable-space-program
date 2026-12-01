Status: open
From: capability-settings
Owner path: src/render/cockpit (the cockpit package), src/render/core (the shared-code maintainer)
Blocking: no (an interior resolution minimum stands in: see below; it costs frame time on slow GPUs)

## Problem
What the player flies by must be legible at every graphics profile (lead decision 8 on review finding 8).
The instrument displays of the cockpit are drawn into the SCENE, at the internal resolution: at the Low
profile's 0.9 MP on a 1440p display the changing digits of the MFD (speed, altitude, vertical speed, the
clock) are smears after the temporal upscale, and the app's cockpit view has no other read-out of them.

The stand-in built in capability-settings: in an interior view the internal resolution has a minimum of its
own (`QualityProfile.interiorPixelMin`, data in data/defs/render/quality.json `resolution.interiorPixels`;
`resolutionLimits` of src/render/core/quality.ts), so the cockpit never renders under it whatever the
profile. Its cost is counted by the calibration's solver, and it is real: on a GPU that is slow on pixels
the cockpit is the one view that cannot be brought under the frame budget by resolution (the solver then
names the cockpit shot "exempt" instead of putting the exterior views on Low for it).

## Evidence
`out/screens/capability-settings/levels-cockpit-low.png` against `levels-cockpit-ultra.png` of the first
round (the review's finding 8); docs/handoff/capability-settings.md, the section on the interior minimum
(the measured minimum and what it costs per preset).

## Requested change
The proper form: the instrument glass (the MFD pages, the navball, the caution panel text) composited at
DISPLAY resolution, after the temporal upscale, the way the UI scrim and the HUD are: the cockpit feature
draws the glass's content into the overlay stage (`drawOverlay`, or a core stage after `post.resolve`) with
the panel's depth and the cabin's exposure, instead of as emissive texture on scene geometry that the
upscale then resamples. What the render core would add: the resolved depth (or the panel quads' own depth
test against a display-resolution depth) for the overlay stage in interior views. With that in place the
interior minimum goes to 0 in quality.json (one number, no code) and Low in the cockpit costs what Low
costs outside.
What must not change: the cockpit's look at Ultra (the reference images `cockpit-*` and `sweep-app-cockpit`).
