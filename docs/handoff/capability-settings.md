# capability-settings (wave 4.1): the capability gate, the calibration, feature-declared quality, the settings model

Status: FIX ROUND after review 1 (docs/qa/v2/capability-settings.review-1.md), running state of 2026-11-30.
Section 1 is the findings table (what is fixed, with its evidence, and what is not). The first round's
measurements that still stand are in sections 8 and 9.

Machine for every number: RTX 5090, Ryzen 9 9950X3D, 2560 x 1440, Chrome 157. Every browser run went through
the one GPU slot; other agents' CPU jobs (vitest, bakes) ran beside them, so every perf number here is
provisional under rule 16.

## 1. The review's findings

| # | Finding | State | What was done, and the evidence |
|---|---|---|---|
| 1 | Unit gate red (code written into the page) | FIXED | index.html holds no code: `<script type="module" src="/src/gate/boot.ts" data-fsp-gate>` and `<meta name="fsp-main">`. `npx vitest run tests/unit/fakes/deprecated.test.ts`: 17 of 17 |
| 2 | The gate cannot fail open | FIXED (unit; browser: section 2) | `requestAdapter` and `requestDevice` each race `GATE_TIMEOUT_MS` = 8 s into the `deviceFailed` page (Reload, safe mode); a device that arrives late is destroyed; a program that does not arrive ends on "the game could not be loaded" with Reload (a module script element with `onerror`, no `import()` in the gate); where no script runs the boot screen reveals a help line by CSS after 12 s, and `<noscript>` says what is needed. In a build the gate is IN the page: the checks start with no request. `tests/unit/bench/gate.test.ts` (the reviewer's never-settling adapter), `gatePlugin.test.ts` (the built page), `tests/browser/gate/{gate,built}.spec.ts` |
| 3 | A calibration stored from shots with no frames | FIXED | A shot without frames is NaN and no measurement; the controller waits while the tab is hidden and says so, flies a shot again that the tab was hidden under, aborts with `CalibrationAborted` (no profile, nothing stored, nothing sent); the store refuses a result that is not `measuredResult`. `tests/unit/bench/calibration.test.ts` (the reviewer's four hosts: all aborted or honest); browser: a real hidden tab, section 3 |
| 4 | The settings key drops the player's choices | FIXED | The key is the adapter alone (`adapterKeyOf`: vendor, architecture, device, description); the browser and the display are the calibration's context (`contextOf`), which only makes it STALE (offered, never forced); the game always starts on the stored profile; overrides are kept apart and applied on top of every new result; a benchmark bump the same. `gate.test.ts` (the reviewer's eight window / zoom / browser cases: one key), `store.test.ts` (his five-step sequence) |
| 5 | The Intel class table | FIXED from the source, not on an Arc | The table is Dawn's `src/dawn/gpu_info.json` at revision `cf74b1adf2d96d8ce833aad3313f1c5356397c26` (2026-05-05), spelled by its generator's `Name.js_enum_case` (read in `generator/dawn_gpu_info_generator.py` and `generator/templates/dawn/common/GPUInfo.cpp` at that revision): `gen-12hp` (Arc A) and `xe-2hpg` (Arc B) discrete; every other Intel architecture of the file integrated; one the table does not know is `unknown`. Matched on letters and digits alone, so a hyphen elsewhere still finds its row. `tests/unit/bench/fixtures/dawn-gpu-names.json` holds every vendor and architecture name of the file (written by a script from the file); `gate.test.ts` runs all 56 through the gate and through `classifyAdapter`. NOT done: a look at a real Arc or Lunar Lake adapter report (none here). And no class leaves a player on Low: the probe (finding 9) is not skippable |
| 6 | The confirmation measures the governor; a pessimistic model is never corrected | FIXED (unit; browser: section 3) | The confirmation runs with the governor OFF and per-pass timings; the pixel exponents are refit from this machine's two measurements of the confirmation shot (`refitModel`), the solver runs once more: upward once (taken back if it does not hold) or downward with single steps; at most 2 + `confirmStepsMax` confirmation runs. `calibration.test.ts`: the ballast machine goes from all-Low to the best profile that holds, an optimistic model is corrected down, a machine nothing holds on ends in 2 + 2 runs |
| 7 | The pixel cap and the floor | FIXED | Section 4 |
| 8 | The cockpit's instruments at Low | PARTLY: an interior minimum in the model and the renderer; the measurement of the number and the pictures: section 5 | `ResolutionProfile.interiorPixelMin`, `resolutionLimits(..., interior)`: in an interior view neither the cap nor the floor is under it; the solver predicts the cockpit shot at those pixels; requests capability-settings-4 (cockpit, render core) and -5 (flight-ui) for the proper forms |
| 9 | The first minute on a slower machine | PARTLY: the probe and the idle wait are built; the megabytes are split and stated, not under 150 by every accounting (section 6) | A one-second probe of the lift-off at the seed preset comes first on every machine: it sets the preset a skip leaves the player on, the preset the shots are flown at (predicted under twice the budget) and "below the minimum" at once (no shot flown). Every shot waits for renderer idle, at most 8 s, before it ignites and settles |
| 10 | The CPU score cannot carry a threshold | PARTLY: the score is fixed; the relation and the reference in the app's zone: section 7 | Best of the warm probes (the first of four is flown and not counted), one frame statistic on both paths (`PerfSnapshot.cpu.p95` over the measured frames), `null` when not measured, never sent from an aborted or failed calibration. `weakClientCpuScore` stays unset |
| 11 | A level changes brightness | NOT DONE | Lead decision 10 puts it last, on the tree where the exposure meter change is in; STATUS does not say so yet (the meter jobs were running during this round). The numbers of the review stand: `splashdown` 13.2 of 255 at Low |
| 12 | Rows of the brief missing | NOT DONE in code; listed in section 10 | The timed measurement of the ocean's FFT size and cascades, the cloud and effect march resolution, aerial slices and rock density was not made in this round; "other craft detail" and "texture budget" stay unbuilt (section 10 names them for fleet-models-pads and planet-render). The Ultra perf lines of wave 2 were not run |
| 13 | The LEO row is noise | nothing for this package (the lead's records agent changes the statistic) | |
| 14 | A pending `setQuality` is invisible to captures | FIXED | `isIdle()` is false and `busy()` names `core.quality` from the call to the end of the fade; the leak test counts textures and buffers alive, pipelines and bind groups created, over five preset cycles. `tests/browser/bench/settings.spec.ts`, section 3 |
| 15 | The plugin | FIXED | The code is handed to `replace` through a function (the reviewer's probe is a unit test); the plugin emits `gate-csp.json` (section 2) |
| 16 | Block-page copy and the mobile rule | FIXED | Steps per operating system (the two-chips step is Windows Settings only on Windows, System Settings on a Mac, DRI_PRIME on Linux); Linux gets the flags, not "update Chrome"; an insecure page gets "open over https"; a missing feature in an untested browser says to try Chrome first; `?safe=1` is linked from `deviceFailed` and honoured by `startGraphics`; a Windows 2-in-1 without its keyboard and a Chromebook in tablet mode pass with a notice ("attach a keyboard and a mouse"), an Android in desktop-site mode is still a phone. `gate.test.ts` |
| 17 | Evidence hygiene | PARTLY | `quality.json` is 4.5 kB (the paths are `src/bench/needs.json`, a chunk loaded on demand); `out/capability-settings/calibration.json` now keeps every result of a run (reference, ballast, hidden tab, probe, no timestamps). Per-setting pictures and valid lift-off pictures: not re-taken in this round |
| 18 | Robustness | FIXED, except the limits | A host error and a lost device end at the safe preset as `outcome: 'failed'` (stored as 'failed', offered from Settings, never a loop); a stored record is validated before use (`validRecord`: anything the renderer would refuse is not read and not written). The seven limits above WebGPU's defaults are still checked on the 5090 only: section 11 says what Dawn's tiers make of them |

## 2. The gate

- `src/gate` imports nothing. `boot.ts` starts `startGate()`, which reads the page's meta elements:
  `fsp-main` (the program), `fsp-status`, `fsp-credits`.
- **Development**: the page is served as written; the gate is a handful of module requests before the program.
- **Build** (`tools/server/gatePlugin.ts`, registered in vite.config.ts): the gate is bundled by rolldown
  into one classic script compiled for es2017 (no `?.`, `??`, bare `catch`, no `import()`), put into the
  page in place of the script element (function replacement), and the program is an entry chunk whose
  address is written into `fsp-main`. The plugin refuses a built page with a script `src` or a preload.
  In-memory production build (`tests/browser/gate/builtPage.ts`, `write: false`, nothing written; 0.4 s):
  `index.html` 21,872 B (gzip 8,566), of which the inline gate 18,471 B (gzip 7,293); the program
  `assets/main-*.js` 2.66 MB, named only by the meta element; no gate chunk; no CSS asset.
- **What a Content-Security-Policy must allow for the gate** (for deploy-loadtest; the build emits it as
  `gate-csp.json`: `{ page, "script-src": [sha256 of the inline gate], "style-src": [sha256 of index.html's
  own style element, sha256 of the style element the gate adds] }`): `script-src 'self' '<the script
  hash>'`; `style-src '<the two style hashes>'` (or 'unsafe-inline'); `img-src data:` for the page's icon;
  `connect-src 'self'` for `/status.json` and the credits. The hashes change with every build: read them
  from the build's `gate-csp.json`. The gate sets no inline style attribute and uses no `eval`. The app's
  own needs (workers, WebGPU, inline styles of the HUD) are not in this list.
- Browser evidence: pending the run recorded below (section 3).

## 3. Browser runs of this round

Pending at this writing: `NEEDS_RECORD=1 node tools/dev/heavy.mjs --class=gpu -- npx playwright test
tests/browser/gate tests/browser/bench --project=functional --project=perf` was queued behind other packages'
GPU jobs. Its results replace this paragraph.

## 4. Resolution: native on top, a floor relative to the cap (decision 7)

- `QualityProfile.pixelCap` at or above the display's pixel count is NATIVE; the Ultra preset is
  `NATIVE_PIXEL_CAP` (1000 MP; "native" in quality.json). The solver's caps for a display are the table's
  caps below 97 % of its pixel count (0.9, 1.2, 1.6, 2, 2.4, 3, 3.7, 5, 6.2 MP), then native: 2560 x 1440
  chooses between 0.9 ... 3 and native; 3840 x 2160 between 0.9 ... 6.2 and native. It chooses native when
  the predicted cost holds the limit there (unit: a GPU three times the reference gets 3840 x 2160 at Ultra;
  the reference itself gets a cap below it on 4K). The reference-image and budget gates run at 2560 x 1440,
  where Ultra was and is the display's own pixels: they do not move.
- The floor (`resolutionLimits`, src/render/core/quality.ts): `renderScaleMin` is now a FRACTION OF THE CAP,
  0.6 (36 % of the cap's pixels: the range the temporal upscale had at Ultra before profiles), and the
  governor never goes under `pixelFloor` = 0.9 MP (1280 x 720: below it the upscale to a 1440p display is
  more than 2 x per axis). Both are data: quality.json `resolution.floorOfCap`, `.floorPixels`.

  | Display | Low (0.9 MP) | Medium (1.6 MP) | High (2.4 MP) | Ultra (native) |
  |---|---|---|---|---|
  | 1920 x 1080 | 1265 x 712, no range | 1687 x 949, floor 0.9 MP | native, floor 0.9 MP | native, floor 0.9 MP (0.66) |
  | 2560 x 1440 | 1265 x 712, no range | 1687 x 949, floor 0.9 MP | 2066 x 1162, floor 0.9 MP | 2560 x 1440, floor 1536 x 864 (0.6) |
  | 3840 x 2160 | 1265 x 712, no range | 1687 x 949, floor 0.9 MP | 2066 x 1162, floor 0.9 MP | 3840 x 2160, floor 2304 x 1296 (0.6) |

  Low sits on the absolute minimum on every display and has no dynamic range, by design; Medium and High
  now have one on every display (they had none on 4K).
- AT THE FLOOR (`atFloor`, `CoreRenderer.governorState().atFloor`): the quality scale and the render scale
  both at their minimum AND the smoothed GPU frame over the budget. A profile without range that holds its
  frame rate is not at the floor. `FloorMeter` (src/bench/store.ts) accumulates the share of a session;
  `withFloorShare` / `wantsFloorPrompt` are unchanged (three sessions over 30 %).

## 5. The interior minimum (decision 8)

Built: `interiorPixelMin` in the profile (quality.json `resolution.interiorPixels`, 2.4 MP until the
measurement), applied by the renderer whenever the camera is an interior one, counted by the solver for the
cockpit shot. An interior shot that is over the limit even at the lowest profile is EXEMPT (named in the
result and in the calibration's notes) so that the exterior views are not put on Low for it. The measured
minimum, the pictures at every preset and the cost: pending `tests/browser/bench/interior.perf.spec.ts`.

## 6. The calibration's megabytes and seconds (decision 6)

- The needs are no longer the lab's network log in one list: `src/bench/needs.json` holds `boot` (what the
  page loads to draw anything: the sky, the global maps, levels 0-3 of every body, the terrain materials)
  apart from `shots` (what each shot draws beyond that). The orbital shots are flown on the coarse globe
  (`shots[].tiles: 'coarse'`): their finer tiles are not a need. By the first builder's recording, split
  by that rule: boot 321.9 MB (request capability-settings-6 says what in it is a loader's doing: 134 MB
  of Milky Way at full resolution, a 38 MB cloud map, 98 MB of level-3 height pyramids, 29 MB of terrain
  materials); the shots 150.8 MB: 95.1 MB the vehicle feature's 69 PNG textures, 8.0 MB the cockpit's,
  about 48 MB the launch site's tiles at levels 4-12.
- So: 150.8 MB against the 150 MB line for what the shots draw, and about 473 MB with what the page loads
  before them today. The line of ARCHITECTURE 29.2 is met only when the loaders of request
  capability-settings-6 exist; nothing in this package's paths can make the sky or the cloud map load coarse.
- Seconds: pending the run of section 3 (the reference calibration, and the probe alone).

## 7. The CPU score (decision 9)

`cpuScore = 100 x sqrt((frameRef / frame) x (simRef / sim))`; `frame` is the p95 of the 'frame' zone over
the measured frames of the confirmation, `sim` the best of the warm probes of 1,200 steps. The reference in
quality.json is still the first round's (6.86 ms in the LAB's zone, 43.7 ms). The relation under CPU
throttling (rates 1, 2, 4, 6), the reference recorded in the app's zone and the proposed threshold: pending
`tests/browser/bench/cpu.perf.spec.ts`. Until the lead sets it, `weakClientCpuScore` is null and no client
is treated as weak.

## 8. Public API (as of this round)

```ts
// src/gate (imports nothing)
startGate(opts?: { loadMain?: () => Promise<unknown>; env?: GateEnv }): Promise<GateResult>     // never rejects
runGate(env: GateEnv): Promise<GateResult>         // { report, missing, warnings, insecure }
GATE_TIMEOUT_MS = 8000
adapterKeyOf({ vendor, architecture, device?, description? }): string     // CapabilityReport.fingerprint
contextOf(report): { browser: string; displayBucket: number }
window.__fspGate: { report: GateReport; warnings: string[]; safe: boolean; ms: number; context: CalibrationContext }

// the render core (RENDER_API 20)
Renderer.setQuality(profile: ResolutionProfile): Promise<void>
interface ResolutionProfile extends QualityProfile { pixelFloor?: number; interiorPixelMin?: number }
NATIVE_PIXEL_CAP = 1000
resolutionLimits(profile, displayW, displayH, interior): { scaleMin, scaleMax }
atFloor({ qualityScale, qualityMin, renderScale, renderScaleMin, gpuMs, budgetMs }): boolean
CoreRenderer.governorState(): GovernorReport       // { on, qualityScale, renderScale, renderScaleMin, renderScaleMax, budgetMs, gpuMs, atFloor }
CoreRenderer.isIdle()                              // false while a setQuality is pending

// src/bench
parseQualityTable(json): QualityTable              // presets, resolution, probe, calibration, shots (tiles), ...
presetProfile(table, name, settingIds): ResolutionProfile        profileOf(table, pixelCap, levels, targetFps?)
seedPreset(table, adapterClass, safe): PresetName
runProbe(host, table, opts): Promise<ProbeResult>                // { seed, measurement, preset, profile, predictedMs, start, belowMinimum, wallMs }
runCalibration(host, table, opts): Promise<CalibrationResult>    // opts: { now, cpuReference, seed, probe?, targetFps?, onProgress? }
  // throws CalibrationNotReady | CalibrationAborted('hidden' | 'tooFewFrames'); outcome 'calibrated' | 'belowMinimum' | 'failed'
measuredResult(result, table): boolean
startGraphics(input: GraphicsBootInput): GraphicsBoot            // { profile, preset, stored, calibrationDue: 'none'|'firstRun'|'safe', stale: StaleReason[], floorPrompt }
storeCalibration(input, result, wallMs) / storeProbe(input, probe, wallMs) / storeManual(input, base | null, profile, predictedGpuMs): StoredGraphics
readGraphics(storage, adapterKey) / staleReasons(rec, benchVersion, context) / validRecord(r) / FloorMeter
solve(input): SolveResult        capsFor(table, displayPx)        refitModel(model, from, to, settings)
new GraphicsSettings(table, settings, displayPx, profile, shots?, calibratedWallMs?, model?)
loadNeeds(): Promise<BenchNeeds>   residentFor(needs.shots, has)   prefetchNeeds(needs.shots, fetcher, done)
cpuScoreOf(m, ref)   bestProbe(runsMs)
```

`CalibrationHost` (labs/bench/main.ts is the reference implementation): `settings()`, `displayPx()`,
`resident()`, `visible()`, `whenVisible()`, `runShot(shot, profile, { governor, attribution, settleS,
measureS, idleWaitS })` -> `{ frames, cpuP95Ms, pixels, lost, hidden }`, `cpuProbe()`.

## 9. What app-integration-1 must do

1. Read `window.__fspGate` (`report.fingerprint` is the adapter key, `report.adapterClass`, `context`,
   `safe`); load `/defs/render/quality.json` (4.5 kB) and `parseQualityTable`.
2. `startGraphics({ table, adapterKey, adapterClass, context, safe, storage: localStorage, settingIds,
   presetOf })` and `renderer.setQuality(boot.profile)` before the title. Expose `setQuality` on the app's
   renderer handle (the two app reference pages could then take a profile).
3. Behind the title: `loadNeeds()` and `prefetchNeeds(needs.shots, ...)`; `residentFor` gates the pre-flight check.
4. At the first Play when `boot.calibrationDue === 'firstRun'`: `runProbe` (not skippable; one second),
   then offer the calibration: on skip `storeProbe` and apply `probe.profile`; else `runCalibration({ probe })`,
   `storeCalibration`, apply the RECORD's `profile` (the result with the player's choices on top). On
   `CalibrationAborted` store nothing and say "interrupted"; on `CalibrationNotReady` keep streaming.
5. `boot.stale` non-empty: offer "Recalibrate" (loudly for 'notCalibrated', 'benchVersion', 'display';
   a line on the settings screen for 'browser'); never run it unasked.
6. Send `record.cpuScore` in hello only when it is a number (it is null unless measured).
7. Per session feed `FloorMeter.sample(dt, renderer.governorState().atFloor)` and store
   `withFloorShare(record, meter.share())`; `boot.floorPrompt` offers the recalibration.
8. The settings screen (shell-menu): `GraphicsSettings.model()`; a change -> `renderer.setQuality` and
   `storeManual(input, record, profile, model.estimate.gpuMs)`.
9. Implement `CalibrationHost` over the app's session and cameras as labs/bench does: `runShot` applies the
   profile, places the scene, waits for idle (bounded), ignites, settles, resets the perf window, records
   frames with `onGpuFrame`, reports `hidden` from `visibilitychange`.

## 10. For the next packages (rows of the brief that are not built)

- **fleet-models-pads**: the row "other craft detail" (full-detail remote vessels nearby: 2 / 4 / 6 / 10):
  declare it as a setting of the vehicle feature when remote-vessel LOD exists (`FeatureQualityDecl`, live).
  And the vehicle textures as compressed files with mips (request capability-settings-6).
- **planet-render**: the row "texture budget" (mip bias -2 / -1 / 0 / 0 of vehicle and cockpit textures,
  rebuild) needs the core's texture manager to load reduced levels; and the measurements this package did
  not make: the ocean's FFT size and cascades (`ocean.fft` is a timed pass), the cloud and effect march
  RESOLUTION (quarter / half), aerial-perspective slices, rock density. Each that buys more than about
  0.2 ms of the lift-off or the splashdown frame at Ultra is worth a level.

## 11. Known limits

- The required limits (finding 18): seven of the nine minimums are above WebGPU's defaults, and they sit on
  Dawn's limit tiers (`src/dawn/native/Limits.cpp` at the same revision): an adapter reports
  `maxSampledTexturesPerShaderStage` 16 or 48 and nothing between, so the game's 32 means the top tier;
  `maxStorageBuffersPerShaderStage` 8, 10 or 16 (10 needed); `maxStorageTexturesPerShaderStage` 4 or 8 (8);
  `maxColorAttachmentBytesPerSample` 32, 64 or 128 (64); `maxTextureArrayLayers` 256 or 2048 (2048, with
  16384 textures); `maxBufferSize` 256 MB, 1, 2 or 4 GB (1 GB); `maxStorageBufferBindingSize` 128 MB to
  4 GB in six steps (1 GB). Which adapters reach those tiers was not checked on any machine but this one:
  a visitor below one gets the `lowLimits` page naming the limit, with the copy-report control.
- The Intel names are from Dawn's source at a pinned revision, not from a real adapter report.
- No Content-Security-Policy exists yet; section 2 says what the gate needs from one.
- Findings 11 and 12, the Ultra perf lines of wave 2 and the budget table at Ultra were not run in this
  round; the reference-image gate after this round's render-core change (the limits follow the view, a
  pending change is busy): pending.

## 12. Requests

- `capability-settings-1`: part 1 resolved in this round (the plugin registered under the lead's grant);
  part 2 open (retire `QualitySettings`, make `setQuality` required).
- `capability-settings-2`: resolved (first round).
- `capability-settings-3` (lead): the contract's words and two optional members of `QualityProfile`.
- `capability-settings-4` (cockpit, render core): the instrument glass at display resolution.
- `capability-settings-5` (flight-ui): the essential read-outs as HUD in the cockpit view.
- `capability-settings-6` (sky, atmosphere, terrain, platform-delivery, fleet-models-pads): coarse-first
  loaders and compressed vehicle textures, for the 25 MB and 150 MB lines.

## 13. How to run and verify

```
node tools/dev/heavy.mjs --class=cpu -- npx vitest run src/gate src/bench tests/unit/bench tests/unit/render-core/quality.test.ts tests/unit/fakes/deprecated.test.ts tools/dev/boundaries.test.ts
node tools/dev/heavy.mjs --class=gpu -- npx playwright test tests/browser/gate --project=functional            # block pages, hang, load failure, the built page
node tools/dev/heavy.mjs --class=gpu -- npx playwright test tests/browser/bench --project=functional --project=perf   # setQuality, leaks, the calibration
NEEDS_RECORD=1 ... calibration.perf.spec.ts -g "reference GPU"     # re-record src/bench/needs.json (read by the next run)
CPU_RECORD=1 ... cpu.perf.spec.ts                                   # the CPU relation; writes cpuReference
... interior.perf.spec.ts                                           # the interior minimum and its pictures
```
