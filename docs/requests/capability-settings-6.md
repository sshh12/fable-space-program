Status: open
From: capability-settings
Owner path: src/render/sky, src/render/atmosphere (the cloud map), src/terrain (the pinned pyramid), tools/pack and the boot-pack layout (platform-delivery), the vehicle textures (fleet-models-pads)
Blocking: no for this package (the calibration's own needs are listed apart); yes for the cold-start line of ARCHITECTURE 29.2 as a whole (25 MB to the title)

## Problem
ARCHITECTURE 10.4 and 29.2 say the title needs a boot pack of 25 MB ("levels 0-3 of Earth and the Moon,
the low mips of the sky and cloud maps, the menu's assets") and the calibration 150 MB resident. Recorded
on the page that renders the calibration's shots (labs/bench, the real features as they load today), the
page's own start-up alone is about 322 MB, before any shot draws anything:

| What the page loads to draw anything at all | MB | Why it is this size |
|---|---|---|
| `sky/milkyway-*.rgb9e5` (6 files) | 134.2 | the sky feature fetches every face's full mip chain (2048^2 and down) in one file per face, whatever it then keeps |
| `tiles/earth/globals/cloudCoverage.png` | 38.4 | one PNG at full resolution |
| height levels 0-3 of Earth and of the Moon (510 files each) | 47.9 + 50.4 | the terrain provider's pinned pyramid (level 3 alone is 35.5 + 37.2 MB) |
| albedo, night, land cover, water mask levels 0-3 | about 19 | the same pyramid in the other layers |
| terrain materials (`assets/terrain/*`) of both bodies | 29.2 | loaded at feature start for every body, the Moon's included on an Earth pad |

The calibration's shots then draw 150.8 MB more by the first recording, of which 95.1 MB are the vehicle
feature's 69 PNG textures (the whole material library, loaded at start whatever the vehicle on the pad uses).

## Evidence
`src/bench/needs.json` (`boot` and `shots`, recorded by tests/browser/bench/calibration.perf.spec.ts with
NEEDS_RECORD=1; the spec prints the table by category); docs/handoff/capability-settings.md, the section
on the calibration's megabytes.

## Requested change
None of these is a quality setting; each is a loader or a data layout:
1. sky: load the Milky Way coarse first (the mips from 512^2 down are 1.4 MB a face: a ranged read of the
   tail of each file, or the low mips as files of their own) and refine behind the title;
2. atmosphere: the same for the cloud coverage map (a mip pyramid or tiles instead of one 38 MB PNG);
3. terrain / boot pack: the pinned pyramid of the boot pack at the level the 25 MB allows (levels 0-2 are
   12.4 + 13.2 MB of height; level 3 streams behind the title), and the Moon's materials only when the Moon
   is near;
4. vehicle textures: compressed (BC7 / KTX2 with mips) instead of PNG, and only the materials of the
   vehicles and structures in the scene: the calibration's needs then fall from about 151 MB to about 80.
What must not change: the pictures at full quality once everything has streamed in (the reference images).
