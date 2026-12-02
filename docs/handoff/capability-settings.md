# capability-settings (wave 4.1): the capability gate, the calibration, feature-declared quality, the settings model

Status: FIX ROUND after review 1 (docs/qa/v2/capability-settings.review-1.md), state of 2026-12-01.
Section 1 is the findings table. NOT READY to be called finished: findings 12 and parts of 8, 9, 10 and 17
are open (section 1 says which), and the acceptance lines "every reference image" and "every wave-2 perf
line" were not re-run in this round (section 12).

Machine for every number: RTX 5090, Ryzen 9 9950X3D, 2560 x 1440, Chrome 157 (new headless). Every browser run
went through the one GPU slot; other agents' CPU jobs (vitest, bakes, headless missions) ran beside every one
of them, so EVERY perf number here is provisional under rule 16. The runs: `out/capability-settings/run1.log`
to `run5.log` (five batches; batch 4's two failures were another agent's half-saved contract file in the frozen page server, and batch 5 is those two tests again on committed states of this package's paths; each log ends with the harness's
list of what other agents saved under it).

## 1. The review's findings

| # | Finding | State | What was done, and the evidence |
|---|---|---|---|
| 1 | Unit gate red (code written into the page) | FIXED | index.html holds no code: `<script type="module" src="/src/gate/boot.ts" data-fsp-gate>` and `<meta name="fsp-main">`. `tests/unit/fakes/deprecated.test.ts` 17 of 17 |
| 2 | The gate cannot fail open | FIXED | `requestAdapter` and `requestDevice` each race 8 s into the `deviceFailed` page (Reload, safe mode); a program that does not arrive ends on "the game could not be loaded" with Reload; where no script runs the boot screen reveals a help line by CSS after 12 s. In a build the gate is IN the page. Browser (twice, dev page and built page): the `deviceFailed` page 8.6 s after a device request that never settles; the built page's first request after the document is the program's chunk; a blocked phone makes no request under `/assets/`; Reload asks for the program again. Pictures looked at: `gate-deviceFailed.png`, `gate-loadFailed.png`, `gate-boot-help.png` |
| 3 | A calibration stored from shots with no frames | FIXED in the code and by unit tests on the reviewer's four hosts; in the browser only the WAITING is shown, not a truly hidden window | A shot without frames is NaN and no measurement; the controller waits while the tab is hidden and says so ("paused · bring this tab to the front"), flies again a shot the tab was hidden under, then aborts with `CalibrationAborted` (no profile, nothing stored or sent); the store refuses a result that is not `measuredResult`. Browser: the harness's headless Chrome does not hide a minimised window (180 frames were drawn in 3 s "hidden"), so the spec switches the page's own visibility state: the calibration waited 3 s with nothing flown, then ran to Ultra. A headed run (`E2E_HEADED=1`) would show the real thing; not made |
| 4 | The settings key drops the player's choices | FIXED | The key is the adapter alone (`adapterKeyOf`); the browser and the display are the calibration's context and only make it STALE (offered, never forced); the game always starts on the stored profile; the player's choices are kept apart as overrides and applied on top of every new result; a benchmark bump the same. Unit: the reviewer's eight window / zoom / browser cases give one key, his five-step store sequence keeps 1.6 MP with clouds and shadows Low through Chrome 143, a 4K display and a benchmark bump |
| 5 | The Intel class table | FIXED from the source; never seen on an Arc | Dawn's `src/dawn/gpu_info.json` at revision `cf74b1adf2d96d8ce833aad3313f1c5356397c26` (2026-05-05), spelled by its generator's `Name.js_enum_case` (read at that revision): `gen-12hp` (Arc A) and `xe-2hpg` (Arc B) discrete, the other nine Intel architectures integrated, an unknown one `unknown`. `tests/unit/bench/fixtures/dawn-gpu-names.json` (written by a script from the file) holds all 56 vendor / architecture names; each is run through the gate and through `classifyAdapter`. No class leaves a player on Low: the probe is not skippable, and on this GPU with the class forced to integrated the probe alone gave Ultra |
| 6 | The confirmation measures the governor; a pessimistic model is never corrected | FIXED | The confirmation runs with the governor OFF and per-pass timings; the pixel exponents are refit from this machine's two measurements of the lift-off and the solver runs once more (up once, taken back if it does not hold; or down by single steps); at most 2 + `confirmStepsMax` confirmation flights. Three ballast runs, section 3 |
| 7 | The pixel cap and the floor | FIXED | Section 4 |
| 8 | The cockpit's instruments at Low | PARTLY | An interior resolution minimum of 2 MP, measured and looked at (section 5), applied by the renderer in interior views and counted by the solver. The proper forms are requests capability-settings-4 (the glass at display resolution) and -5 (HUD read-outs in the cockpit view). On a GPU that is slow on pixels the cockpit is then the dearest view (section 3, the third ballast run) |
| 9 | The first minute on a slower machine | PARTLY | Built: the one-second probe, shots flown where it puts them, the idle wait (8 s at most), the needs split. The megabytes: the shots' own needs are 143.7 to 147.1 MB by three recordings, under the 150 MB line, but the page loads 321.6 MB before them that the calibration cannot do without today (section 6; request capability-settings-6) |
| 10 | The CPU score cannot carry a threshold | PARTLY | The score is steadier (94 to 112 on this machine over five calibrations with different outcomes, beside other agents' CPU jobs; it was 75 to 131); the relation under CPU throttling is measured and a threshold proposed as provisional (section 7). NOT done: the reference recorded in the app's zone (the app has no calibration host); `weakClientCpuScore` stays unset |
| 11 | A level changes brightness | FIXED | Measured per setting (section 8): the whole of it was the ambient-occlusion level with ONE slice. Every level has two slices now; at every setting's Low, and at all of them at Low, the mean display level is within 0.35 of 255 of Ultra's in five scenes (it was 6.08 in the splashdown) |
| 12 | Rows of the brief missing | NOT DONE | No measurement was made of the ocean's FFT size and cascades, the cloud and effect march resolution, aerial slices or rock density; "other craft detail" and "texture budget" stay unbuilt (section 11 hands the rows on). The Ultra perf lines of wave 2 were not run |
| 13 | The LEO row is noise | not this package's (the lead's records agent) | |
| 14 | A pending `setQuality` is invisible to captures | FIXED | `isIdle()` is false and the busy list names `core.quality` from the call to the end of the fade (browser: false at the call and 300 ms into the fade). The leak test over the level sweep and five preset cycles: 238 textures and 4,896 buffers alive before and after, no label changed; 0 pipelines created; 558 to 560 bind groups per cycle, steady (three runs) |
| 15 | The plugin | FIXED | The code goes to `replace` through a function (the reviewer's probe is a unit test); `gate-csp.json` (section 2) |
| 16 | Block-page copy and the mobile rule | FIXED | Steps per operating system; Linux gets the flags instead of "update Chrome"; an insecure page gets "open over https"; a missing feature in an untested browser says to try Chrome first; `?safe=1` is linked from `deviceFailed` and honoured by `startGraphics`; a Windows 2-in-1 without its keyboard and a Chromebook in tablet mode pass with a notice; Android in desktop-site mode is still a phone. Unit only (no such device here) |
| 17 | Evidence hygiene | PARTLY | `quality.json` is 4.7 kB (the paths are `src/bench/needs.json`, loaded on demand); `out/capability-settings/calibration.json` keeps every result of a run (reference, ballast, hidden tab, probe, no timestamps). NOT done: per-setting pictures and valid lift-off pictures of the level table (`quality-levels.perf.spec.ts` was not re-run) |
| 18 | Robustness | FIXED, except the limits | A host error and a lost device end at the safe preset as `outcome: 'failed'` (stored as such, offered from Settings, never a loop); a stored record is validated before use (`validRecord`). The seven limits above WebGPU's defaults are still seen on the 5090 only (section 13) |

## 2. The gate

- `src/gate` imports nothing. `boot.ts` starts `startGate()`, which reads the page's meta elements `fsp-main`
  (the program), `fsp-status`, `fsp-credits`, and loads the program with a module script element after a pass.
- **Development**: the page is served as written; the gate is a few module requests before the program
  (pass in 134 to 143 ms).
- **Build** (`tools/server/gatePlugin.ts`, registered in vite.config.ts under the lead's grant): the gate is
  bundled by rolldown into one classic script compiled for es2017 (no `?.`, `??`, bare `catch`, no
  `import()`), put into the page in place of the script element, and the program is an entry chunk whose
  address is written into `fsp-main`. The plugin refuses a built page with a script `src` or a preload.
  In-memory production build (`tests/browser/gate/builtPage.ts`: Vite's API with `write: false`, 0.4 to
  0.8 s, nothing written): `index.html` 21.9 kB (gzip 8.6 kB), of which the inline gate 18.5 kB (gzip
  7.3 kB); the program `assets/main-*.js` 2.66 MB, named only by the meta element; pass in 126 to 157 ms.
- **What a Content-Security-Policy must allow for the gate** (for deploy-loadtest). The build emits
  `gate-csp.json`: `{ page, "script-src": [sha256 of the inline gate], "style-src": [sha256 of index.html's
  own style element, sha256 of the style element the gate adds when it shows a page or a banner] }`.
  So: `script-src 'self' '<that script hash>'`; `style-src '<the two style hashes>'`; `img-src data:` for
  the page's icon; `connect-src 'self'` for the status and credits documents. The hashes change with every
  build: read them from the build. The gate sets no inline style attribute and uses no `eval`. What the APP
  needs from a policy (workers, the HUD's styles) is not in this list.

## 3. The calibration, measured

| Run (bench lab, 2560 x 1440) | Wall | Probe (at the seed) | Shots flown at | Result | Confirmation p95, governor off |
|---|---|---|---|---|---|
| Reference (three runs) | 27.7 / 27.9 s (30.3 s before the lift-off shot served as the confirmation) | High: 4.8 to 4.9 ms | Ultra | Ultra, native 2560 x 1440 | 6.51 / 7.01 ms of 11 (the lift-off shot itself: no second flight) |
| Ballast A (sized under the governor: about 2.6 x a 7 ms ballast) | 32.8 s | High: 19.6 ms, 37 frames | High | 0.9 MP, shadows Low, the rest Ultra | 8.99 ms; first solution "over budget", corrected UP after the refit (fixed exponent 0.5 to 0.92) |
| Ballast B (heavier still) | 30.3 s | High: 25.7 ms, 30 frames | Medium | Low at 0.9 MP | 10.76 ms of 11: nothing higher holds |
| Ballast C (7.00 ms at the seed, sized with the governor off) | 30.9 s | High: 12.6 ms | Ultra | 0.9 MP, every level Ultra | 6.61 ms in the lift-off; the cockpit at its 2 MP minimum is the dearest view (9.6 ms predicted at the 2.4 MP of that run) |
| Ballast D (7.01 ms at the seed, the interior minimum at 2 MP: the table as committed) | 37.7 s | High: 12.0 ms | Ultra | 1.6 MP, shadows Low, the rest Ultra | 8.67 ms of 11 (79 %); first solution 0.9 MP, corrected UP after the refit (fixed exponent 0.88), two confirmation flights. With the governor ON afterwards: quality scale 1, the scale at the cap, 8.5 ms, not at the floor |
| Class forced to integrated (probe only) | 3.0 s with the pad idle; 8.4 to 9.3 s straight after the page came up (the idle wait) | Low: 2.9 ms | (would be Ultra) | a skip leaves Ultra (8.1 ms predicted) | |
| Without timestamp queries (twice) | 41 to 43 s | High | Ultra | High at 2.4 MP / Medium at 1.6 MP | 10.16 / 8.98 ms by queue latency (pessimistic: the timestamps say Ultra is 6.6 ms) |

- The ballast is a march over every internal pixel; how heavy it is under sustained load varied from run to
  run until it was sized with the governor off (run C). In every run the result holds the budget with the
  governor off, and the binding view uses 60 to 98 % of it. Run A is the reviewer's case: it used to end on
  all-Low at 8.1 ms.
- An observation for the lead, not acted on: with the governor ON, run A's profile sat at quality scale 0.66
  (smoothed 8.4 ms). The governor's pressure line is 0.92 x 11 = 10.1 ms and its recovery line 0.72 x 11 =
  7.9 ms; the solver's share is 0.85 (9.35 ms), between the two, so a profile solved to the limit is trimmed
  by the governor after the first peak and does not come back. A share at or under 0.72 would keep the
  governor at 1; that is one number in quality.json and the lead's to decide.
- After a profile with a HIGHER cap is applied the resolution rises by the governor's recovery steps (1/16
  per 20 frames), not at once (`applyQualityLimits`). The renderer file had another agent's uncommitted
  work in it during this round, so it was left as it is.

## 4. Resolution: native on top, a floor relative to the cap (decision 7)

- A `pixelCap` at or above the display's pixel count is NATIVE; the Ultra preset is `NATIVE_PIXEL_CAP`
  ("native" in quality.json). The solver's caps for a display are the table's caps below 97 % of its pixel
  count (0.9, 1.2, 1.6, 2, 2.4, 3, 3.7, 5, 6.2 MP), then native. It chooses native when the predicted cost
  holds the limit there (unit: a GPU three times the reference gets 3840 x 2160 at Ultra; the reference
  gets a cap below it on 4K). The reference-image and budget gates run at 2560 x 1440, where Ultra was and
  is the display's own pixels.
- The floor (`resolutionLimits`): `renderScaleMin` is a FRACTION OF THE CAP, 0.6 (36 % of the cap's pixels:
  the range the temporal upscale had at Ultra before profiles), never under `pixelFloor` = 0.9 MP (1280 x
  720: below it the upscale to a 1440p display is more than 2 x per axis). Data: quality.json
  `resolution.floorOfCap`, `.floorPixels`.

  | Display | Low (0.9 MP) | Medium (1.6 MP) | High (2.4 MP) | Ultra (native) |
  |---|---|---|---|---|
  | 1920 x 1080 | 1265 x 712, no range | 1687 x 949, floor 0.9 MP | native, floor 0.9 MP | native, floor 0.9 MP |
  | 2560 x 1440 | 1265 x 712, no range | 1687 x 949, floor 0.9 MP | 2066 x 1162, floor 0.9 MP | 2560 x 1440, floor 1536 x 864 |
  | 3840 x 2160 | 1265 x 712, no range | 1687 x 949, floor 0.9 MP | 2066 x 1162, floor 0.9 MP | 3840 x 2160, floor 2304 x 1296 |

  Low sits on the absolute minimum and has no dynamic range, by design; Medium and High have one on every
  display (they had none on 4K).
- AT THE FLOOR (`atFloor`, `CoreRenderer.governorState().atFloor`): the quality scale and the render scale
  both at their minimum AND the smoothed GPU frame over the budget. `FloorMeter` (src/bench/store.ts)
  accumulates a session's share; the prompt is unchanged (three sessions over 30 %).

## 5. The interior minimum (decision 8): 2 MP

`tests/browser/bench/interior.perf.spec.ts`: the commander's seat in low orbit, frozen, frame-exact captures
at every pixel cap with the minimum switched off and every setting at Ultra, against the native capture. The
text blocks are the 3 % of 32 x 32 blocks with the most fine detail (108 blocks: the instrument displays);
legibility is their normalised cross-correlation with the native picture.

| Cap | 0.9 MP | 1.2 | 1.6 | 2 | 2.4 | 3 | native |
|---|---|---|---|---|---|---|---|
| Mean over the text blocks | 0.879 | 0.925 | 0.964 | 0.986 | 0.992 | 0.994 | 1 |
| Worst text block | 0.72 | 0.81 | 0.91 | 0.96 | 0.98 | 0.98 | 1 |
| The cabin with every setting at Low, GPU ms | 1.18 | 1.26 | 1.36 | 1.46 | 1.56 | 1.68 | 1.85 |

- Looked at (`interior-sheet.png`, `interior-0.9.png`, `interior-2.png`): at 0.9 MP the values (thrust, TWR,
  the percentages) are smears although the MEAN correlation is 0.88, so the mean is not the criterion; at
  1.6 MP the small resource rows are still doubled strokes; at 2 MP every value and label reads. The
  criterion is the WORST text block at 0.95 or more: 2 MP, which is `resolution.interiorPixels`.
- Its cost on the reference GPU: the cabin at the Low preset 1.46 ms instead of 1.18 (+24 %). On a display
  of 2 MP or less the cabin is drawn at the display's own pixels.
- The solver predicts the cockpit shot at those pixels. An interior shot that is over the limit even at the
  lowest profile is EXEMPT (named in the result and the notes) so that the exterior views are not put on Low
  for it.

## 6. The calibration's megabytes (decision 6)

`src/bench/needs.json`, recorded by the calibration spec (`NEEDS_RECORD=1`; three recordings agree):

| What | Files | MB | What each megabyte buys |
|---|---|---|---|
| **The shots' needs** (what `residentFor` waits for) | 2,134 to 2,200 | 143.7 to 147.1 | |
| the launch site's tiles at levels 4 and up (pad dawn, lift-off) | about 2,130 | 43 to 44 | the ground the two pad shots stand on; the terrain is 1.7 ms of their 6 |
| the vehicle feature's 69 textures (PNG) | 69 | 95.1 | the rocket and the pad structures; all of the feature's materials load at start, used or not |
| the cockpit's 3 textures | 3 | 8.0 | the cabin of the cockpit shot |
| the orbital shots' tiles | 0 | 0 | they fly on the coarse globe (`shots[].tiles: 'coarse'`): terrain is 0.1 ms there |
| **The page's boot set** (not a need of the calibration; loaded before any shot) | 3,283 | 321.6 | sky 134.5 (the Milky Way at full resolution), levels 0 to 3 of Earth 67.0 and of the Moon 51.7, the cloud map and low-res albedo 38.7, terrain materials 29.2 |

So the calibration's own needs meet the 150 MB line by 3 to 6 MB, and only because the vehicle's textures
are counted as they are; what the page must have loaded before it (the title's boot set by ARCHITECTURE
10.4, which says 25 MB) is 321.6 MB today. Nothing in this package's paths can make the sky, the cloud map
or the level-3 pyramid load coarse: request capability-settings-6 names the four loaders.

## 7. The CPU score (decision 9)

`cpuScore = 100 x sqrt((frameRef / frame) x (simRef / sim))`.
- `frame`: the p95 of the 'frame' zone over ONE SECOND of the lift-off at a FIXED profile (`cpuFrameProfile`:
  the minimum preset's cap and live levels, no attribution), the same main-thread work whatever the
  calibration chose. Taken from the confirmation's own frames it read 85, 124 and 112 on this machine for
  three outcomes; at the fixed profile five calibrations with different outcomes read 94, 97.4, 99.1, 99.6 and 112.2 (the frame second 3.7 to 5.0 ms: other agents' CPU jobs ran beside each).
- `sim`: the best of the warm probes of 1,200 steps (the first of four is flown and not counted).
- The reference in quality.json is this machine in the BENCH LAB's frame zone: 4.53 ms and 46.4 ms (recorded
  by `cpu.perf.spec.ts` with `CPU_RECORD=1` while other agents' CPU jobs ran: provisional). NOT in the app's
  zone as the lead decided: the app has no calibration host and no `setQuality`. app-integration-1 records
  it again on its own host with the same command.

The relation under Chrome's CPU throttling (`tests/browser/bench/cpu.perf.spec.ts`, `out/capability-settings/cpu.json`):

| Rate | Score | The app's frame zone at lift-off, p50 / p95 ms (default settings) | Of the 16.7 ms frame period (p95) | Bench frame zone, fixed profile, p95 ms | One prediction step |
|---|---|---|---|---|---|
| 1 | 100 | 7.8 / 12.9 | 77 % | 4.53 | 38.7 us |
| 2 | 38.2 | 16.6 / 26.7 | 160 % | 9.16 | 131 us |
| 4 | 11.5 | 82.6 / 101.5 | 609 % | 34.2 | 387 us |
| 6 | 5.9 | 174 / 212 | 1274 % | 60.3 | 822 us |

- The app's frame zone p95 reaches the frame period at a score of **71** (between rates 1 and 2, on
  logarithms); its p50 reaches it at about 38; a prediction step is 2.5 times the reference's (the planning
  worker's limit of ARCHITECTURE 29.2) at about 49.
- PROPOSAL, provisional: `weakClientCpuScore` = 70, the score under which the client no longer holds a 60 Hz
  tick at lift-off at p95. Three reasons not to set it yet: throttling slows one thread evenly, which a
  slower machine does not; the rate-1 row was taken beside other agents' CPU jobs (the app at 77 % of the
  frame period on the reference machine is itself a finding for app-integration-1); only four rates, with
  the crossing between the first two. Until the lead sets it the field is null and no client is planned for
  on that basis.

## 8. A level changes detail and noise, not exposure (decision 10)

`tests/browser/bench/levels-exposure.spec.ts`, on the tree with the meter change 7a33550: five reference
checkpoints at their frozen instants and at native resolution; each setting alone at Low, then all at Low,
against Ultra; the mean display level of the picture (0..255). Tolerance stated: 2.

| Scene (Ultra's mean level) | Before: AO at Low / all at Low | After: the largest single setting / all at Low |
|---|---|---|
| splashdown (72.4) | +6.08 / +6.05 | atmosphere -0.07 / -0.03 |
| parachute-descent (83.9) | +2.21 / +2.15 | atmosphere -0.08 / -0.06 |
| pad-sunset (117.2) | +1.19 / +1.31 | ambient occlusion +0.08 / +0.21 |
| ocean-climb-20km (172.2) | 0 / -0.33 | clouds -0.35 / -0.33 |
| pad-noon (100.2) | -0.52 / -0.57 | clouds -0.23 / -0.01 |

- The cause was this package's own hook: the ambient-occlusion level with ONE slice. A slice's
  cosine-weighted arc is above 1 on one side of a tilted surface and below it on the other; two perpendicular
  slices average to 1, and the pass clamps at 1, so with one slice the sea got darker, the meter opened up
  and the whole picture got brighter. (A first fix kept one slice and raised the steps: the browser run
  showed it wrong to two decimals.) Every level has two slices now: 2 x 4 at Low and Medium, 2 x 6 at High
  and Ultra. No feature's march moves the level by more than 0.35, so no request was filed.
- The setting now saves 0.014 ms at Low on the reference GPU; it could be retired.
- Picture looked at: `exposure-splashdown-low.png`.

## 9. Public API (as of this round)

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
measureCpu(host, table, opts, applied) / cpuFrameProfile(table, settings, applied)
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

## 10. What app-integration-1 must do

1. Read `window.__fspGate` (`report.fingerprint` is the adapter key; `report.adapterClass`, `context`,
   `safe`); load `/defs/render/quality.json` and `parseQualityTable`.
2. `startGraphics({ table, adapterKey, adapterClass, context, safe, storage: localStorage, settingIds,
   presetOf })` and `renderer.setQuality(boot.profile)` before the title. Expose `setQuality` on the app's
   renderer handle (the two app reference pages could then take a profile).
3. Behind the title: `loadNeeds()` and `prefetchNeeds(needs.shots, ...)`; `residentFor` gates the pre-flight check.
4. At the first Play when `boot.calibrationDue === 'firstRun'`: `runProbe` (not skippable; one second once
   the pad is drawn), then offer the rest: on a skip `storeProbe` and apply `probe.profile`; else
   `runCalibration({ probe })`, `storeCalibration`, and apply the RECORD's `profile` (the result with the
   player's choices on top). On `CalibrationAborted` store nothing and say "interrupted"; on
   `CalibrationNotReady` keep streaming.
5. `boot.stale` non-empty: offer "Recalibrate" (loudly for 'notCalibrated', 'benchVersion', 'display'; a
   line on the settings screen for 'browser'); never run it unasked.
6. Send `record.cpuScore` in hello only when it is a number. Record the CPU reference on the app's own host
   (`CPU_RECORD=1`, section 7) before any threshold is set.
7. Per session: `FloorMeter.sample(dt, renderer.governorState().atFloor)`, then
   `withFloorShare(record, meter.share())`; `boot.floorPrompt` offers the recalibration.
8. The settings screen (shell-menu): `GraphicsSettings.model()`; a change -> `renderer.setQuality` and
   `storeManual(input, record, profile, model.estimate.gpuMs)`.
9. Implement `CalibrationHost` over the app's session and cameras as labs/bench does: `runShot` applies the
   profile, places the scene, waits for idle (bounded), ignites, settles, resets the perf window, records
   frames with `onGpuFrame`, reports `hidden` from `visibilitychange`.
10. The app's frame zone at lift-off is 12.9 ms p95 on the reference machine (section 7): 77 % of a frame.

## 11. For the next packages (rows of the brief that are not built)

- **fleet-models-pads**: the row "other craft detail" (full-detail remote vessels nearby: 2 / 4 / 6 / 10):
  a setting of the vehicle feature when remote-vessel LOD exists. And the vehicle textures as compressed
  files with mips, only for what is in the scene (request capability-settings-6: 95 of the calibration's 147 MB).
- **planet-render**: the row "texture budget" (mip bias -2 / -1 / 0 / 0, rebuild) needs the core's texture
  manager to load reduced levels; and the measurements this package did not make: the ocean's FFT size and
  cascades (`ocean.fft` is a timed pass), the cloud and effect march RESOLUTION (quarter / half),
  aerial-perspective slices, rock density. Each that buys more than about 0.2 ms of the lift-off or the
  splashdown frame at Ultra is worth a level.

## 12. Acceptance, in short

| Line | State |
|---|---|
| Ultra: every reference image | `pad-noon` 0 pixels with no profile, with Ultra and back from Low (four runs of this round). The full gate was NOT re-run: another agent's uncommitted exposure work was in the render core during the round, so a run would have judged that. The default path is unchanged by reading (the limits follow the view only when a profile is set; a pending change only affects `isIdle`) |
| Ultra: wave-2 perf lines, the budget table within 3 % | NOT RUN in this round |
| Unit: reasons per feature and limit; mobile and iPadOS; Intel not integrated by default; solver Ultra at 1440p, x3 valid, step-down ends | MET: 195 tests in 7 files (`tests/unit/bench`, the core's quality test), with the deprecation and boundaries tests green |
| Browser: three block pages, no main bundle | MET, on the dev page and on the built page |
| Browser: calibration under 30 s, Ultra | MET: 27.7 / 27.9 s (provisional; three seconds of margin) |
| Browser: ballast gives a lower profile that holds | MET with the governor off (section 3) |
| Browser: every level, no error, no leak | MET: textures, buffers, pipelines, bind groups |
| Title on the hint preset; refuses until resident | bench lab only, as before |
| Predicted cost within 25 % | NOT re-measured (the first round's 64 of 72 stands for the unchanged settings; the AO ratios changed) |
| The first minute in the app | not this package's (app-integration-1) |

## 13. Known limits

- The required limits: seven of the nine minimums are above WebGPU's defaults and sit on Dawn's limit tiers
  (`src/dawn/native/Limits.cpp` at the same revision): `maxSampledTexturesPerShaderStage` is 16 or 48 (the
  game needs 32, so the top tier), `maxStorageBuffersPerShaderStage` 8, 10 or 16 (10),
  `maxStorageTexturesPerShaderStage` 4 or 8 (8), `maxColorAttachmentBytesPerSample` 32, 64 or 128 (64),
  `maxTextureArrayLayers` 256 or 2048 (2048), `maxBufferSize` 256 MB to 4 GB (1 GB),
  `maxStorageBufferBindingSize` 128 MB to 4 GB (1 GB). Which adapters reach those tiers was checked on no
  machine but this one; a visitor below one gets the `lowLimits` page naming the limit.
- The Intel names are from Dawn's source at a pinned revision, not from a real adapter report.
- No hidden window was produced in the browser (finding 3); no 2-in-1, Chromebook, Linux or Mac was seen
  (finding 16): those are unit tests on signal sets.
- The contract's comments on `QualityProfile.renderScaleMin`, `.pixelCap` and `CapabilityReport.fingerprint`
  are stale until request capability-settings-3 is made.
- Pictures of this round that were saved but not looked at: the other gate pages (the same template as the
  three looked at), `bench-*` (the calibration's shots at the chosen profiles), `settings-pad-liftoff-*`,
  the other `exposure-*` and `interior-*` crops.

## 14. Requests

- `capability-settings-1`: part 1 resolved in this round (the plugin registered); part 2 open.
- `capability-settings-2`: resolved (first round).
- `capability-settings-3` (lead): the contract's words and two optional members of `QualityProfile`.
- `capability-settings-4` (cockpit, render core): the instrument glass at display resolution.
- `capability-settings-5` (flight-ui): the essential read-outs as HUD in the cockpit view.
- `capability-settings-6` (sky, atmosphere, terrain, platform-delivery, fleet-models-pads): coarse-first
  loaders and compressed vehicle textures, for the 25 MB and 150 MB lines.

## 15. How to run and verify

```
node tools/dev/heavy.mjs --class=cpu -- npx vitest run src/gate src/bench tests/unit/bench tests/unit/render-core/quality.test.ts tests/unit/fakes/deprecated.test.ts tools/dev/boundaries.test.ts
node tools/dev/heavy.mjs --class=gpu -- npx playwright test tests/browser/gate tests/browser/bench --project=functional --project=perf
  # gate (dev and built page), setQuality and leaks, exposure per level, the calibration (5 tests), the CPU relation, the interior minimum: about 22 minutes
NEEDS_RECORD=1 ... calibration.perf.spec.ts -g "reference GPU"     # re-record src/bench/needs.json (read by the next run)
CPU_RECORD=1 ... cpu.perf.spec.ts                                   # the CPU relation; writes cpuReference
```
