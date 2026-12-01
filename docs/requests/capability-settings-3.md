Status: open
From: capability-settings
Owner path: src/core/contracts/render.ts, src/core/contracts/net.ts (the lead)
Blocking: no (the render core carries the members in a type of its own meanwhile; nothing reads the stale comments)

## Problem
The fix round of capability-settings (review findings 4, 7 and 8; lead decisions 3, 7 and 8) changed what three
contract members MEAN, and added two numbers that the contract's `QualityProfile` has no place for:

1. `QualityProfile.renderScaleMin` is now the governor's floor as a FRACTION OF THE CAP's scale (it was a
   scale of the display, which left Low on 1440p and Low, Medium and High on 4K with no dynamic range).
2. `QualityProfile.pixelCap`: the top of the scale is NATIVE, the display's own pixels, written as a cap no
   display reaches (`NATIVE_PIXEL_CAP` = 1000 MP, `src/render/core/quality.ts`). The comment still lists
   "presets: 0.9, 1.6, 2.4, 3.7".
3. Two resolution minima in megapixels travel with a profile: `pixelFloor` (the governor never goes under
   it) and `interiorPixelMin` (in an interior view neither the cap nor the floor is under it: what the
   player flies by stays legible). The render core reads them from `ResolutionProfile extends
   QualityProfile` (both optional), and `Renderer.setQuality` takes that type structurally.
4. `CapabilityReport.fingerprint` is the key of the ADAPTER alone (vendor, architecture, and device and
   description where the browser fills them). Its comment still says "Hash of vendor, architecture,
   features, limits, browser major, display bucket and dpr". `CapabilityReport.displayPx` is the SCREEN in
   device pixels (zoom and window size do not move it), as its comment already says.

## Evidence
`src/render/core/quality.ts` (`ResolutionProfile`, `resolutionLimits`, `NATIVE_PIXEL_CAP`);
`src/gate/report.ts` (`adapterKeyOf`, `contextOf`); `npx vitest run tests/unit/bench` (the tables of the
floor per display and of the keys per window, zoom and browser version).

## Requested change
At the tighten step after 4.3, with request capability-settings-1 part 2:
- `QualityProfile`: add `pixelFloor?: number` and `interiorPixelMin?: number` (megapixels), reword
  `renderScaleMin` ("fraction of the cap's scale") and `pixelCap` ("megapixels; a value at or above the
  display's own pixel count is native"). `ResolutionProfile` of the render core then becomes an alias.
- `CapabilityReport.fingerprint`: "the key the graphics settings are stored under: the adapter alone".
- Nothing else: `SettingsModel.graphics` is unchanged, and `UniverseRules.planning.weakClientCpuScore`
  stays null (the hand-off has the measured relation and a provisional proposal; no value should be set
  from one machine).
