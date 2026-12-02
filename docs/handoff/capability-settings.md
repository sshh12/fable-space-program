# capability-settings (wave 4.1): the capability gate, the calibration, feature-declared quality, the settings model

Status: SECOND FIX ROUND after review 1 (docs/qa/v2/capability-settings.review-1.md), state of 2026-12-02. Section 1 is the findings table; section 12 the acceptance lines; section 16 what is LEFT, with the
commands. In short: lead decisions A and B are built and proven (unit and on the real renderer), request
shell-menu-7 is granted whole, findings 8, 9, 10, 12 and 17 are closed as far as this package's code goes.
Finding 3 is shown with a really hidden tab, and against the lead's recordings under look 3 every reference
image is the same at Ultra (33 of 33) and every budget row is unchanged (run 9). WHAT IS NOT MET, stated:
the predicted-cost line (65 of 72 cells) and one CPU line of the terrain's own perf spec, measured beside
other agents' jobs (section 12).

Machine for every number: RTX 5090, Ryzen 9 9950X3D, 2560 x 1440, Chrome 157 (new headless). Every browser run
went through the one GPU slot; other agents' CPU jobs (vitest, bakes, headless missions) ran beside every one
of them, so EVERY perf number here is provisional under rule 16. The logs: `out/capability-settings/run1.log`
to `run5.log` (first fix round), `run6.log` (2026-12-01, on 5b630bbf: 21 of 22), `run7.log` (the hidden tab
headed: failed, see finding 3), `run8.log` (on a0c3c6b9: 44 of 50, the six failures all one CPU line of the
terrain's own perf spec, section 12), `run9.log` (2026-12-02, on b7b1c8d2, after the re-record under
look 3: 14 of 14: the hidden tab, every reference image at Ultra, the settings spec, the budget table at
Ultra). Each log ends with the harness's list of what other agents saved under
it. One file of this package was saved under run 8: `tests/browser/bench/hidden.perf.spec.ts`, which was not
one of that run's specs.

## 1. The review's findings

| # | Finding | State | What was done, and the evidence |
|---|---|---|---|
| 1 | Unit gate red (code written into the page) | FIXED | index.html holds no code: `<script type="module" src="/src/gate/boot.ts" data-fsp-gate>` and `<meta name="fsp-main">`. `tests/unit/fakes/deprecated.test.ts` 17 of 17 |
| 2 | The gate cannot fail open | FIXED | `requestAdapter` and `requestDevice` each race 8 s into the `deviceFailed` page (Reload, safe mode); a program that does not arrive ends on "the game could not be loaded" with Reload; where no script runs the boot screen reveals a help line by CSS after 12 s. Browser, dev page and built page, again in run 6 (11 of 11): `deviceFailed` 8.7 s after a device request that never settles; the built page's first request after the document is the program's chunk; a blocked phone makes no request for the program |
| 3 | A calibration stored from shots with no frames | FIXED, and shown with a really hidden tab (run 9) | A shot without frames is NaN and no measurement; the controller waits while the tab is hidden and says so, flies again a shot the tab was hidden under, then aborts with `CalibrationAborted` (no profile, nothing stored or sent); the store refuses a result that is not `measuredResult`; the bench lab stores a result as the app will (`storeCalibration`), so "nothing stored" can be seen. WHY THE SPEC STARTS ITS OWN CHROME: a page that Playwright launches is kept "focused and visible" on Playwright's own DevTools session (`Emulation.setFocusEmulationEnabled`), and switching it off on a second session changes nothing: with another tab in front, a tab activated in the same window and the window minimised, `document.visibilityState` stayed 'visible', in headless Chrome (run 6) and in a headed window (run 7). `tests/browser/bench/hidden.perf.spec.ts` therefore starts the installed Chrome itself, as a player's browser (no flag against backgrounding), and attaches with `connectOverCDP(..., { noDefaults: true })`, which Playwright documents as leaving focus emulation off; it tries new-headless first, then a headed window, and FAILS when nothing hides the page (no emulated stand-in). RUN 9, new-headless Chrome without focus emulation, the tab hidden by another tab brought to the front (`document.visibilityState` 'hidden', then 'visible' again): (A) hidden before the start: the calibration's only progress is "paused · bring this tab to the front to go on", 0 frames were drawn in 3 s, nothing is stored; (B) shown, then hidden under the lift-off shot: that shot is flown a second time, the result is Ultra with 150 / 240 / 150 / 150 measured frames and a score (104.2), and it is stored; (C) the store emptied, then the tab hidden under each of the three flights of the pad shot: `CalibrationAborted` ("the tab was not visible during the pad at dawn shot"), nothing stored, so no score to send. `calibration.json`, `hiddenTab` |
| 4 | The settings key drops the player's choices | FIXED | The key is the adapter alone (`adapterKeyOf`); the browser and the display only make a calibration STALE (offered, never forced); the game always starts on the stored profile; the player's choices are kept apart as overrides and applied on top of every new result. Unit: the reviewer's eight window / zoom / browser cases give one key, his five-step store sequence keeps 1.6 MP with clouds and shadows Low |
| 5 | The Intel class table | FIXED from the source; never seen on an Arc | Dawn's `src/dawn/gpu_info.json` at revision `cf74b1adf2d96d8ce833aad3313f1c5356397c26`: `gen-12hp` (Arc A) and `xe-2hpg` (Arc B) discrete, the other nine Intel architectures integrated, an unknown one `unknown`. No class leaves a player on Low: the probe is not skippable. What the first real report must contain: section 2 |
| 6 | The confirmation measures the governor; a pessimistic model is never corrected | FIXED | The confirmation runs with the governor OFF; the pixel exponents are refit from this machine's two measurements and the solver runs once more. Runs 6 and 8 again: the ballast run corrected UP to 1.6 MP with shadows Low, 8.75 and 8.53 ms confirmed |
| 7 | The pixel cap and the floor | FIXED | Section 4 |
| 8 | The cockpit's instruments at Low | FIXED as decided (decision 8) | The interior minimum of 2 MP is built, measured and looked at (section 5), applied by the renderer in interior views and counted by the solver. What was "partly" is not this package's code: the two proper forms are requests capability-settings-4 (the instrument glass at display resolution: cockpit, render core) and -5 (the essential read-outs as HUD in the cockpit view: flight-ui). Known limit: on a GPU that cannot hold 2 MP in the cabin the cabin runs over its frame budget rather than under its legibility (the interior shot is then exempt and named in the result) |
| 9 | The first minute on a slower machine | FIXED in this package; the megabytes are other packages' | The cold probe's seconds are NAMED: 7.7 to 8.3 s straight after the page came up, of which 4.7 to 5.3 s are the terrain building the launch site's tiles (run 6: "0.50 s terrain+cockpit, 0.78 s terrain, 5.25 s idle"), then 1 s to settle and 1 s to measure; with the pad already drawn (what the app has behind its title) it is 3.0 s. The BOUND is `idleWaitS` + settle + measure + 1.5 s = 11.5 s (asserted under 12.5). The player is TOLD: the progress line reads "first look · lift-off · loading the scene" during the wait (`ShotStage`). The slow start (37.7 to 38.2 s on the slow-GPU ballast): every second is under a named step of the line (probe, four shots, two confirmation flights, processor; the reference run's timeline is in `calibration.json`, `reference.progress`). The megabytes: section 6 |
| 10 | The CPU score cannot carry a threshold | STEADIER; the threshold stays unset (decision D) | The frame time is now the LEAST p95 of three consecutive half-second windows (`calibration.cpuWindows`, `cpuMeasureS`; `ShotRun.cpuWindowsP95Ms`), the same on both timing paths; the simulation probe was already the best of the warm ones. Over this round's seven calibrations beside other agents' jobs the score read 98.7, 100, 102.6, 102.8, 103.4, 104.2, 107.3 (it was 94 to 112, before that 75 to 131), and ONE read 73.3: the run without timestamp queries of run 8, while every window and every probe was slowed by another job (frame 6.24 ms against 3.6 to 4.0, probe 55 ms against 44 to 47). The score measures the machine as it is during the run; a best-of cannot remove a load that lasts the whole run. The reference is re-recorded on the new statistic (3.92 ms, 47.0 ms; provisional). What app-integration-1 must run: section 7 |
| 11 | A level changes brightness | FIXED | Section 8 |
| 12 | Rows of the brief missing | MEASURED; none buys the share; one built, measured and taken out | Section 11: the ocean's FFT, the aerial pass, the cloud march, the effect march and the rock field, each with its whole cost on the bench scenes. The stated share is 3 % of the governor's budget (0.33 ms). "Other craft detail" and "texture budget" stay unbuilt until there is something to drive |
| 13 | The LEO row is noise | not this package's (the lead's records agent) | The A/B again in run 8: no profile 2.663 ms, Ultra 2.594 ms (-2.6 %), the two rounds without a profile 0.139 ms apart |
| 14 | A pending `setQuality` is invisible to captures | FIXED | `isIdle()` is false and the busy list names `core.quality` from the call to the end of the fade. The leak test again in run 6: no texture, buffer or pipeline leaked over the level sweep and five preset cycles |
| 15 | The plugin | FIXED | The code goes to `replace` through a function; `gate-csp.json` (section 2) |
| 16 | Block-page copy and the mobile rule | FIXED | Steps per operating system; Linux gets the flags; an insecure page gets "open over https"; `?safe=1` is linked and honoured; a 2-in-1 without its keyboard and a Chromebook in tablet mode pass with a notice. Unit only (no such device here) |
| 17 | Evidence hygiene | FIXED, with one limit said | `quality.json` is 6.2 kB (the paths are `src/bench/needs.json`); `calibration.json` keeps every result of a run on BOTH timing paths (`reference`, `ballast`, `coarse` = without timestamps, `probeFromLow`, the waits and the stored record); a picture of every setting ALONE at Low at the lift-off and the splashdown, and of the terrain at every level in the stony-ground view (`setting-<scene>-<setting>-<level>.png`, sheets `setting-<scene>-low-<n>.png`), taken at a settled exposure in run 8 (`*-settled.png`). The limit: the lift-off runs on while the levels are measured, so its pictures are not one instant and cannot be compared stroke for stroke; the frozen scenes of section 8 are the like-for-like comparison |
| 18 | Robustness | FIXED, except the limits | A host error and a lost device end at the safe preset as `outcome: 'failed'`; a stored record is validated before use. The seven limits above WebGPU's defaults are still seen on the 5090 only (section 13) |

## 2. The gate

- `src/gate` imports nothing. `boot.ts` starts `startGate()`, which reads the page's meta elements `fsp-main`
  (the program), `fsp-status`, `fsp-credits`, and loads the program with a module script element after a pass.
- **Development**: the page is served as written; the gate is a few module requests before the program.
- **Build** (`tools/server/gatePlugin.ts`): the gate is bundled into one classic script compiled for es2017,
  put into the page in place of the script element, and the program is an entry chunk whose address is
  written into `fsp-main`. In-memory production build (`tests/browser/gate/builtPage.ts`, nothing written):
  `index.html` 21.9 kB (gzip 8.6 kB), of which the inline gate 18.5 kB; the program `assets/main-*.js` 2.66 MB.
- **What a Content-Security-Policy must allow for the gate** (for deploy-loadtest). The build emits
  `gate-csp.json`: `{ page, "script-src": [sha256 of the inline gate], "style-src": [sha256 of index.html's
  own style element, sha256 of the style element the gate adds] }`. So: `script-src 'self' '<that hash>'`;
  `style-src '<the two hashes>'`; `img-src data:`; `connect-src 'self'`. The hashes change with every build.
- **The copy-report, and what the first real Intel Arc report must contain** (finding 5's caveat). The
  control on a block page copies the gate's report as JSON: `pass`, `reason`, `vendor`, `architecture`,
  `adapterClass`, `features`, `limits`, `browser`, `displayPx`, `dpr`, `refreshHz`, `fingerprint`. A player
  whom the gate lets through has the same object as `window.__fspGate.report` (the Settings screen should
  offer it as "Copy graphics report"). For a report to settle the class table it must hold, as copied and
  unedited: (1) `vendor` and `architecture` exactly as Chrome gives them (the table expects `intel` with
  `gen-12hp` for an Arc A-series and `xe-2hpg` for a B-series: one real string confirms or corrects the
  spelling rule); (2) `adapterClass` as the gate assigned it (`discrete` is right for an Arc; `integrated`
  or `unknown` there is the fault to fix); (3) `browser` (family and major version). And beside the JSON,
  because the report cannot know them: (4) the card's name as the operating system shows it ("Intel Arc
  A770 16GB") and whether the machine also has processor graphics; (5) the preset the game started on and
  the one the calibration ended on. `adapter.info.device` and `.description` are empty in a stock Chrome and
  are not in the report; if a player's Chrome fills them, `chrome://gpu` has them.

## 3. The calibration, measured

| Run (bench lab, 2560 x 1440) | Wall | Probe (at the seed) | Shots flown at | Result | Confirmation p95, governor off |
|---|---|---|---|---|---|
| Reference (five runs) | 27.7 / 27.9 s (first round); 28.0 s (run 6) and 28.2 s (run 8) with the CPU frame time over 1.5 s and the exposure wait | High: 4.6 to 4.9 ms | Ultra | Ultra, native 2560 x 1440; the raised cap in force three frames after the result is applied | 6.31 to 7.01 ms of 11 (the lift-off shot itself: no second flight) |
| Ballast (7.00 ms at the seed; runs 6 and 8) | 38.2 / 38.0 s | High: 11.9 ms | Ultra | 1.6 MP, shadows Low, the rest Ultra; first solution lower, corrected UP after the refit (fixed exponent 0.88 to 0.90) | 8.75 / 8.53 ms of 11, two confirmation flights. With the governor ON afterwards: quality scale 1, the scale at the cap, 8.4 ms |
| Ballast A, B, C of the first round | 30.3 to 32.8 s | High: 12.6 to 25.7 ms | High / Medium / Ultra | 0.9 MP with shadows Low; Low at 0.9 MP; 0.9 MP all Ultra | 8.99 / 10.76 / 6.61 ms |
| Class forced to integrated (probe only) | 3.0 s with the pad idle; 7.7 to 8.3 s straight after the page came up | Low: 2.9 ms | (would be Ultra) | a skip leaves Ultra | |
| Without timestamp queries (four runs) | 41 to 43 s | High | Ultra | High at 2.4 MP / Medium at 1.6 MP | 8.98 to 10.16 ms by queue latency (pessimistic: the timestamps say Ultra is 6.6 ms) |

- The ballast is a march over every internal pixel, sized with the governor off. In every run the result
  holds the budget with the governor off, and the binding view uses 60 to 98 % of it.
- A shot waits for the scene to be idle AND for the exposure to settle (within a tenth of a stop of the
  meter's target), inside the one bound `idleWaitS`; in the reference run the exposure alone held no flight
  for more than 0.01 s (it has settled by the time the scene is in). What the ignition does to the exposure
  is the lift-off itself and is not waited for. Pictures of a live page are taken at a settled exposure
  (`tests/browser/bench/exposureSettle.ts`); frame-exact captures hold the meter's target and need no wait.

### 3a. The governor and the solver share one rule (lead decision A)

`src/render/core/post/governor.ts`. The governor TRIMS as before when the smoothed GPU frame is over
`pressure` x budget (0.92: quality scale first, then resolution). It RESTORES a step when the frame PREDICTED
after the step is at or under `share` x budget, the solver's share (0.85): the measured time scaled by
pixels ^ `pixelExponent` for a resolution step and by quality scale ^ `qualityExponent` for a quality step.
The recovery line (0.72) is gone. The numbers are data: `data/defs/render/quality.json` `governor { pressure,
pixelExponent, qualityExponent }` beside `solver.budgetShare` (the table refuses a share at or over the
pressure line); a profile of the table carries them (`ResolutionProfile.governor`, validated), and a
calibration stores the frame exponent of its own confirmation shot by the model it ended with
(`frameExponent`: 0.541 on the reference run, 0.726 on the ballast run). A step up that is followed by a trim
within 90 frames has failed: the next waits 300 frames, doubling to 4,800, so a model that is wrong for a
machine costs a trim now and then, never a pumping resolution.

- **Unit** (`tests/unit/render-core/governorRule.test.ts`, 7 tests): a profile solved exactly to the share, a
  60-frame spike of 1.15 to 4 times the load, at four caps and exponents: back at its cap within 84 to 219
  frames (STATED: 300 frames, 5 s at 60 frames a second) and still there afterwards; a property over 400
  random models, loads and starting states: never a step up and a trim in one run, settled, a load between
  the two lines moves nothing from the top and is never restored past the share from below; 4 % of noise
  under the share moves nothing in 3,000 frames; a wrong exponent: 2 to 12 trims in ten minutes against over
  400 without the wait.
- **On the real renderer** (`tests/browser/bench/governor.perf.spec.ts`, run 6, `governor.json`): the
  lift-off at 2.4 MP with the ballast sized until the frame's p95 is 9.15 ms (98 % of the share's 9.35; mean
  8.98; this frame's exponent measured 0.83): at its cap for 100 % of 5 s; a one-second doubled load trims it
  to quality scale 0.50 and scale 0.6875; BACK AT THE CAP 1.85 s after the spike, and at the top for 100 % of
  the next 5 s. In the half second after the spike the smoothed frame sat at 8.0 to 8.3 ms in the trimmed
  state, over the old recovery line of 7.92 ms: under the rule of before it would have stayed trimmed.
- The render core's own governor perf spec (`tests/browser/render-core/governor.perf.spec.ts`) passes on
  the new rule (run 8).
- A margin to know: the solver holds the predicted P95 under the share and the governor judges a smoothed
  time, which sits under the p95 by the frame's spread (2 to 7 % here). That spread is what absorbs a model
  that predicts a few percent too high at the last step.

### 3b. A raised pixel cap takes effect at once (lead decision B)

`Renderer.setQuality` with a higher cap puts the scale on the new cap (`governorRetarget`) and the governor
judges it after its cooldown; a cap that rose by a resize or the cabin's minimum is approached by the rule.
Unit (2 tests of the same file). Browser: 0.9 MP to native draws 2560 x 1440 three frames after `setQuality`
(governor spec), and the reference calibration's result (2.4 MP seed to native) the same.

## 4. Resolution: native on top, a floor relative to the cap (decision 7)

- A `pixelCap` at or above the display's pixel count is NATIVE; the Ultra preset is `NATIVE_PIXEL_CAP`
  ("native" in quality.json). The solver's caps for a display are the table's caps below 97 % of its pixel
  count (0.9, 1.2, 1.6, 2, 2.4, 3, 3.7, 5, 6.2 MP), then native.
- The floor (`resolutionLimits`): `renderScaleMin` is a FRACTION OF THE CAP, 0.6, never under `pixelFloor` =
  0.9 MP. Data: quality.json `resolution.floorOfCap`, `.floorPixels`.

  | Display | Low (0.9 MP) | Medium (1.6 MP) | High (2.4 MP) | Ultra (native) |
  |---|---|---|---|---|
  | 1920 x 1080 | 1265 x 712, no range | 1687 x 949, floor 0.9 MP | native, floor 0.9 MP | native, floor 0.9 MP |
  | 2560 x 1440 | 1265 x 712, no range | 1687 x 949, floor 0.9 MP | 2066 x 1162, floor 0.9 MP | 2560 x 1440, floor 1536 x 864 |
  | 3840 x 2160 | 1265 x 712, no range | 1687 x 949, floor 0.9 MP | 2066 x 1162, floor 0.9 MP | 3840 x 2160, floor 2304 x 1296 |

- AT THE FLOOR (`atFloor`, `CoreRenderer.governorState().atFloor`): the quality scale and the render scale
  both at their minimum AND the smoothed GPU frame over the budget. `FloorMeter` (src/bench/store.ts)
  accumulates a session's share; the prompt is unchanged (three sessions over 30 %).

## 5. The interior minimum (decision 8): 2 MP

`tests/browser/bench/interior.perf.spec.ts` (first round): the commander's seat in low orbit, frozen,
frame-exact captures at every pixel cap with the minimum switched off, against the native capture. The text
blocks are the 3 % of 32 x 32 blocks with the most fine detail (the instrument displays); legibility is their
normalised cross-correlation with the native picture.

| Cap | 0.9 MP | 1.2 | 1.6 | 2 | 2.4 | 3 | native |
|---|---|---|---|---|---|---|---|
| Mean over the text blocks | 0.879 | 0.925 | 0.964 | 0.986 | 0.992 | 0.994 | 1 |
| Worst text block | 0.72 | 0.81 | 0.91 | 0.96 | 0.98 | 0.98 | 1 |
| The cabin with every setting at Low, GPU ms | 1.18 | 1.26 | 1.36 | 1.46 | 1.56 | 1.68 | 1.85 |

- Looked at (`interior-sheet.png`, `interior-0.9.png`, `interior-2.png`): at 0.9 MP the values are smears; at
  1.6 MP the small resource rows are still doubled strokes; at 2 MP every value and label reads. The
  criterion is the WORST text block at 0.95 or more: 2 MP, which is `resolution.interiorPixels`.
- Its cost on the reference GPU: the cabin at the Low preset 1.46 ms instead of 1.18. On a display of 2 MP or
  less the cabin is drawn at the display's own pixels.

## 6. The megabytes: the calibration's needs, and the boot set by owner (decisions 6 and C)

`src/bench/needs.json`, recorded by the calibration spec (`NEEDS_RECORD=1`); sizes on disk.

**The shots' needs** (what `residentFor` waits for): 2,134 to 2,200 files, 143.0 to 147.1 MB by five
recordings: the 150 MB line is MET.

| What | Files | MB | Owner |
|---|---|---|---|
| The launch site's Earth tiles at levels 4 and up (height 40.1, albedo 6.7, the rest 1) | about 2,130 | 43 to 48 | planet-render / terrain-artefacts |
| The vehicle feature's textures (PNG): the pad's and site's surfaces (concrete, asphalt, gravel, deck) 26, the vehicle's materials 69 | 69 | 95.1 | fleet-models-pads |
| The cockpit's textures | 3 | 8.0 | cockpit |
| The orbital shots' tiles | 0 | 0 | (they fly on the coarse globe) |

**The page's boot set** (loaded before anything can run; not a need of the calibration): 3,283 files,
321.6 MB over the wire (321.9 MB on disk).

| Kind | Files | MB | Owner |
|---|---|---|---|
| Sky: the Milky Way's six faces at full resolution | 6 | 134.2 | sky-lighting |
| Moon tiles, levels 0 to 3: height 50.4, albedo 1.3, global albedo 0.4 | 637 | 52.1 | planet-render / terrain-artefacts |
| Earth tiles, levels 0 to 3: height 47.9, albedo 14.3, water mask 2.2, night 1.7, land cover 1.4 | 2,550 | 67.5 | planet-render / terrain-artefacts |
| Earth's global cloud coverage map | 1 | 38.4 | atmosphere-clouds |
| Earth's low-resolution global albedo | 1 | 0.4 | planet-render |
| Terrain materials: lunar regolith 17.1, the volcanic coast 12.1 | 83 | 29.2 | terrain-render |
| Vehicle and pad textures, cockpit | 0 | 0 in the boot set; 95.1 and 8.0 before the first flight (above) | fleet-models-pads, cockpit |
| Audio | 0 | 0 (every sound is synthesised: no audio file is requested) | audio |
| Code: the program chunk 2.66 MB (uncompressed), the page with the inline gate 21.9 kB; definitions 0.6 MB in 173 files | | 3.3 | app-integration, platform-delivery |

So a cold client fetches about 325 MB before anything can run, and the 143 to 147 MB of the table above
before the pad can be drawn with its vehicle: about 470 MB. Four items are 84 % of the boot set: the Milky
Way (134), the two bodies' level 0 to 3 heights (98), the cloud map (38). Request capability-settings-6 names the loaders that could
start coarse.

## 7. The CPU score, and the CPU frame

`cpuScore = 100 x sqrt((frameRef / frame) x (simRef / sim))`.
- `frame`: the LEAST p95 of the 'frame' zone over three consecutive half-second windows of the lift-off at a
  FIXED profile (`cpuFrameProfile`: the minimum preset's cap and live levels, no attribution).
- `sim`: the best of the warm probes of 1,200 steps (the first of four is flown and not counted).
- The reference in quality.json is this machine in the BENCH LAB's frame zone: 3.92 ms and 47.0 ms (run 6,
  other agents' CPU jobs running: provisional).
- **What app-integration-1 must run to record the reference in the app's zone**: (1) implement
  `CalibrationHost` over the app (section 10, item 9) and expose `window.__app.cpuScore()` = `measureCpu(host,
  table, opts, appliedProfile)`; (2) in `tests/browser/bench/cpu.perf.spec.ts` replace the bench-lab half of
  the loop (`openPage(page, '/labs/bench/')` ... `window.__bench!.cpuScore()`) by the app page and
  `window.__app!.cpuScore()`; (3) on a quiet machine: `CPU_RECORD=1 node tools/dev/heavy.mjs --class=gpu --
  npx playwright test tests/browser/bench/cpu.perf.spec.ts --project=perf`, which writes
  `cpuReference` into quality.json; (4) raise `benchVersion` in the same commit (stored scores are relative
  to the reference). Until then no threshold can be set on the score.

The relation under Chrome's CPU throttling (`cpu.perf.spec.ts`, run 6, `cpu.json`):

| Rate | Score | The app's frame zone at lift-off, p50 / p95 ms | Of the 16.7 ms frame period (p95) | Bench frame zone, fixed profile, ms | One prediction step |
|---|---|---|---|---|---|
| 1 | 100 | 6.9 / 10.8 | 65 % | 3.92 | 39.2 us |
| 2 | 33.3 | 16.4 / 26.6 | 160 % | 9.06 | 152.8 us |
| 4 | 14.0 | 74.3 / 95.9 | 575 % | 22.82 | 344.8 us |
| 6 | 7.6 | 138.6 / 155.8 | 935 % | 42.13 | 626.9 us |

The app's frame zone p95 reaches the frame period at a score of 59 (between rates 1 and 2, on logarithms);
the first round read 71 on noisier numbers. `weakClientCpuScore` STAYS UNSET (decision D); 70 was the first
round's provisional proposal and 59 is this round's reading of the same crossing.

### For the lead: the CPU frame

`tests/browser/bench/cpu-frame.perf.spec.ts` (run 6, `cpu-frame.json`): the APP's page, the scripted pilot
lifting off, default settings, governor off, 2560 x 1440; the app's own timing of its frame function over the
four seconds from lift-off (`window.__app.cpu()`), then a trace of the next four seconds for what the frame
function does not see. Nothing was optimised. Milliseconds, median / p95:

| Zone | This machine (rate 1) | Half its CPU speed (rate 2) |
|---|---|---|
| **The frame function** | **6.88 / 10.98** (66 % of a frame at p95) | **21.60 / 33.98** (204 %) |
| The simulation's steps (`sim`) | 1.28 / 1.94 | 5.74 / 10.92 |
| The snapshot's views and presenter (`views`) | 0.05 / 0.08 | 0.16 / 0.22 |
| The HUD's update (`hud`) | 0.13 / 0.38 | 0.38 / 1.14 |
| Audio (`audio`) | 0.17 / 0.26 | 0.40 / 0.62 |
| Input, map, controls | under 0.02 | under 0.02 / 0.12 |
| The render stage, whole | 5.13 / 9.01 | 14.06 / 22.11 |
| render: terrain | 2.42 / 4.44 | 6.83 / 11.75 |
| render: vehicle | 0.58 / 0.87 | 1.48 / 2.39 |
| render: core (the stage less the features) | 0.50 / 2.02 | 1.53 / 3.19 |
| render: vfx | 0.43 / 0.73 | 1.09 / 1.69 |
| render: site | 0.43 / 0.58 | 1.09 / 1.74 |
| render: cockpit (in an exterior view) | 0.27 / 0.52 | 0.71 / 1.37 |
| render: ocean, sky, atmosphere | 0.18, 0.16, 0.12 / 0.28, 0.27, 0.19 | 0.46, 0.39, 0.34 / 0.76, 0.61, 0.52 |
| Outside the frame function, per frame: style, layout, paint and commit for the HUD's elements | 0.41 | 2.07 |
| Outside it: garbage collection | 0.08 a frame (23 pauses in 4 s, the longest 3.5 ms) | 0.30 a frame (14 pauses, the longest 8.5 ms) |
| The main thread's tasks in all, per frame | 7.92 | 31.88 |

THE THREE LARGEST, plainly:
1. **The terrain feature's CPU side**: 2.42 ms median, 35 % of the frame (32 % at half speed). In the slowest
   frame it is `terrain.prepare` alone at 3.8 ms (10.7 ms at half speed): the level-of-detail selection and
   the lists of tiles, rocks and ground cover, made every frame on the main thread.
2. **The simulation's steps**: 1.28 ms, 19 %; at half speed 5.74 ms, 27 %, because a frame that takes longer
   than a tick carries more than one step (146 frames in the four seconds for 240 ticks): the cost that grows
   as the client falls behind.
3. **The vehicle feature's prepare**: 0.58 ms, 8 % (with the site's 0.43 ms beside it: 15 % for the two
   mesh features); the render core's own work is as large at the median (0.50 ms) and the largest in the
   tail (2.02 ms at p95).

What it is NOT: the HUD (0.13 ms and 0.41 ms of browser work), audio (0.17 ms), garbage collection (0.08 ms a
frame). The render stage is three quarters of the frame and the terrain is half of the render stage. The
terrain's own perf spec says the same thing from its side: its main-thread p99 line (1 ms) read 1.21 to
1.49 ms in six tests of run 8 (section 12).

## 8. A level changes detail and noise, not exposure (decision 10)

`tests/browser/bench/levels-exposure.spec.ts` (first round, on the tree with the meter change 7a33550): five
reference checkpoints at their frozen instants; each setting alone at Low, then all at Low, against Ultra;
the mean display level of the picture (0..255). Tolerance stated: 2.

| Scene (Ultra's mean level) | Before: AO at Low / all at Low | After: the largest single setting / all at Low |
|---|---|---|
| splashdown (72.4) | +6.08 / +6.05 | atmosphere -0.07 / -0.03 |
| parachute-descent (83.9) | +2.21 / +2.15 | atmosphere -0.08 / -0.06 |
| pad-sunset (117.2) | +1.19 / +1.31 | ambient occlusion +0.08 / +0.21 |
| ocean-climb-20km (172.2) | 0 / -0.33 | clouds -0.35 / -0.33 |
| pad-noon (100.2) | -0.52 / -0.57 | clouds -0.23 / -0.01 |

The cause was the ambient-occlusion level with ONE slice; every level has two slices now (2 x 4 at Low and
Medium, 2 x 6 at High and Ultra). The setting saves 0.014 to 0.068 ms at Low; it could be retired. The table
was measured under look 2; the display curve changed on 2026-12-01 (look 3: the same at and below sunlit
white), which does not touch the levels; it was not measured again.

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
Renderer.setQuality(profile: ResolutionProfile): Promise<void>     // a raised cap is in force on the next frame
interface ResolutionProfile extends QualityProfile { pixelFloor?: number; interiorPixelMin?: number; governor?: GovernorRule }
interface GovernorRule { pressure: number; share: number; pixelExponent: number; qualityExponent: number }
NATIVE_PIXEL_CAP = 1000
resolutionLimits(profile, displayW, displayH, interior): { scaleMin, scaleMax }
atFloor({ qualityScale, qualityMin, renderScale, renderScaleMin, gpuMs, budgetMs }): boolean
CoreRenderer.governorState(): GovernorReport       // { on, qualityScale, renderScale, renderScaleMin, renderScaleMax, budgetMs, gpuMs, atFloor }
CoreRenderer.isIdle()                              // false while a setQuality is pending
CoreRenderer.exposureInfo()                        // { ev100, targetEv100, ... }: settled when within 0.1 EV
governorStep(state, gpuMs | null, cfg): GovernorState      governorRetarget(state, cfg, capRaised): GovernorState
predictAtScale(ms, scale, up, cfg)   predictAtQuality(ms, q, up, cfg)
DEFAULT_GOVERNOR: GovernorConfig   // { budgetMs, pressure, share, pixelExponent, qualityExponent, qualityMin, renderScaleMin, renderScaleMax,
                                   //   renderScaleStep, qualityCooldown, resolutionCooldown, retryWindow, retryFrames, retryFramesMax }

// src/bench
parseQualityTable(json): QualityTable   // presets, resolution, governor, solver, probe, calibration { minFps, idleWaitS, hiddenRetries,
                                        //   cpuProbes, cpuWindows, cpuMeasureS, nominalSeconds }, shots, confirm, cpuReference, attribution
presetProfile(table, name, settingIds): ResolutionProfile        profileOf(table, pixelCap, levels, targetFps?)
governorRule(table, pixelExponent?): GovernorRule                seedPreset(table, adapterClass, safe): PresetName
runProbe(host, table, opts): Promise<ProbeResult>                // { seed, measurement, preset, profile, predictedMs, start, belowMinimum, wallMs }
runCalibration(host, table, opts): Promise<CalibrationResult>    // opts: { now, cpuReference, seed, probe?, targetFps?, onProgress? }
  // throws CalibrationNotReady | CalibrationAborted('hidden' | 'tooFewFrames'); outcome 'calibrated' | 'belowMinimum' | 'failed'
  // result.profile.governor is this machine's rule; result.model the cost model it ended with; result.wallMs its duration
interface CalibrationProgress { phase: 'waiting'|'probe'|'shot'|'confirm'|'cpu'|'done'; index; of; label; elapsedS }   progressLine(p): string
measureCpu(host, table, opts, applied) / cpuFrameProfile(table, settings, applied)
measuredResult(result, table): boolean
startGraphics(input: GraphicsBootInput): GraphicsBoot            // { profile, preset, stored, calibrationDue: 'none'|'firstRun'|'safe', stale: StaleReason[], floorPrompt }
storeCalibration(input, result, dateMs) / storeProbe(input, probe, dateMs) / storeManual(input, base | null, profile, predictedGpuMs): StoredGraphics
interface StoredGraphics { adapterKey; origin: 'calibration'|'probe'|'failed'|'seed'; benchVersion; context; measuredAt: number | null; shots;
  cpuScore: number | null; base: { profile, preset }; overrides; profile; preset; predictedGpuMs: number | null; floorShares: number[];
  runMs: number | null;        // how long the run took, ms (null: 'failed', 'seed', an older record)
  model: CostModel | null }    // the cost model the calibration ended with (null: none; the declared model is used)
readGraphics(storage, adapterKey) / staleReasons(rec, benchVersion, context) / validRecord(r) / FloorMeter
solve(input): SolveResult        capsFor(table, displayPx)        refitModel(model, from, to, settings)
frameExponent(shot, settings, profile, displayPx, model): number
new GraphicsSettings(table, settings, displayPx, profile, shots?, calibratedWallMs?, model?)
GraphicsSettings.fromRecord(table, settings, displayPx, rec): GraphicsSettings
  .model(): GraphicsModel   .profile()   .setPreset(name)   .setLevel(settingId, level)   .setPixelCap(mp)   .setTargetFps(fps)
  .preview(change: GraphicsChange): GraphicsModel      // { preset } | { settingId, level } | { pixelCap } | { targetFps }; the instance unchanged
  .clone(): GraphicsSettings   .presetOf(profile?)   .contract()   .fixedMs()
loadNeeds(): Promise<BenchNeeds>   residentFor(needs.shots, has)   prefetchNeeds(needs.shots, fetcher, done)
cpuScoreOf(m, ref)   bestProbe(runsMs)
```

`CalibrationHost` (labs/bench/main.ts is the reference implementation): `settings()`, `displayPx()`,
`resident()`, `visible()`, `whenVisible()`, `cpuProbe()`, and
`runShot(shot, profile, { governor, attribution, settleS, measureS, idleWaitS, cpuWindows?, onStage? })` ->
`{ frames, cpuP95Ms, pixels, lost, hidden, cpuWindowsP95Ms? }`. `runShot` applies the profile, places the
scene, calls `onStage('loading')`, waits (at most `idleWaitS`) until the renderer is idle AND the exposure has
settled, ignites where the shot ignites, `onStage('settling')`, waits `settleS`, `onStage('measuring')`,
records `measureS` seconds of frames, and when `cpuWindows` is given returns the 'frame' zone's p95 of that
many equal parts of the measure time.

## 10. What app-integration-1 must do

1. Read `window.__fspGate` (`report.fingerprint` is the adapter key; `report.adapterClass`, `context`,
   `safe`); load `/defs/render/quality.json` and `parseQualityTable`.
2. `startGraphics({ table, adapterKey, adapterClass, context, safe, storage: localStorage, settingIds,
   presetOf })` and `renderer.setQuality(boot.profile)` before the title. Expose `setQuality` on the app's
   renderer handle (the two app reference pages could then take a profile: they are compared at their default
   until then).
3. Behind the title: `loadNeeds()` and `prefetchNeeds(needs.shots, ...)`; `residentFor` gates the pre-flight check.
4. At the first Play when `boot.calibrationDue === 'firstRun'`: `runProbe` (not skippable; one second once
   the pad is drawn: start it when the title's scene is idle, or the wait is the "loading the scene" line),
   then offer the rest: on a skip `storeProbe` and apply `probe.profile`; else `runCalibration({ probe })`,
   `storeCalibration`, and apply the RECORD's `profile`. On `CalibrationAborted` store nothing and say
   "interrupted"; on `CalibrationNotReady` keep streaming.
5. `boot.stale` non-empty: offer "Recalibrate" (loudly for 'notCalibrated', 'benchVersion', 'display'; a
   line on the settings screen for 'browser'); never run it unasked.
6. Send `record.cpuScore` in hello only when it is a number. Record the CPU reference on the app's own host
   (section 7) before any threshold is set.
7. Per session: `FloorMeter.sample(dt, renderer.governorState().atFloor)`, then
   `withFloorShare(record, meter.share())`; `boot.floorPrompt` offers the recalibration.
8. Implement `CalibrationHost` over the app's session and cameras as labs/bench does (section 9, last
   paragraph), `hidden` from `visibilitychange`. The pre-flight screen shows `progressLine(p)`;
   `p.elapsedS` is the time of the EVENT, so a screen that shows seconds ticks them itself.
9. Pass the profile AS STORED to `setQuality`: it carries the governor's rule of this machine
   (`profile.governor`). A profile without one runs on the governor's defaults.
10. The app's frame at lift-off is 10.8 to 11.0 ms p95 on the reference machine, 66 % of a frame, and 26.6 to
    34 ms at half its CPU speed (section 7, "for the lead: the CPU frame").

### 10b. For the menu's Settings screen (request shell-menu-7: granted whole, 5e025c29)

- Build the model from the stored record: `GraphicsSettings.fromRecord(table, settings, displayPx, rec)`
  (it predicts with the record's own cost model: the same milliseconds after a reload as after the run).
- The strip of a row: `row.levels.map((level) => g.preview({ settingId: row.settingId, level }))`; a preset's
  row: `g.preview({ preset })`. No second instance and no constructor arguments are kept by the host.
- "About N s": `rec?.runMs != null ? rec.runMs / 1000 : table.calibration.nominalSeconds` (28).
- A change: `renderer.setQuality(g.setLevel(...))` and `storeManual(input, record, profile,
  g.model().estimate.gpuMs)`. `setPreset` keeps the machine's governor rule and frame rate.
- "Copy graphics report": `window.__fspGate.report` as JSON (section 2).

## 11. The rows of the brief that have no setting: measured (finding 12)

The share a row has to buy to be worth a level: 3 % of the governor's budget, 0.33 ms a frame. Mean GPU ms
of the whole pass at Ultra, 2560 x 1440, attribution mode (`quality-levels.perf.spec.ts`, run 6,
`levels.json`: every pass of every scene is in `presets.ultra.passes`):

| Pass | pad | lift-off | LEO | lunar | splashdown | cockpit | stony ground |
|---|---|---|---|---|---|---|---|
| `ocean.fft` (with `ocean.foam` 0.016) | 0.059 | 0.060 | - | - | 0.058 | - | 0.057 |
| `atmosphere.skyAerial` | 0.128 | 0.129 | 0.090 | - | 0.121 | 0.054 | 0.120 |
| `atmosphere.cloudMarch` | 0.411 | 0.418 | 0.322 | - | 0.186 | 0.008 | 0.436 |
| `vfx.smoke.march` + `vfx.volumes` + combine + denoise | - | 0.533 | - | 0.168 | - | - | - |
| The frame | 5.56 | 6.41 | 2.10 | 2.81 | 4.65 | 1.82 | 5.21 |

| Row of the brief | Measured | Verdict |
|---|---|---|
| Ocean: FFT size and cascades | The WHOLE pass is 0.06 ms, 0.5 % of the budget, in every view that has a sea. A 128-point transform or two cascades fewer could save 0.045 ms at most | NOT WORTH A LEVEL. What the picture would lose (shorter waves or fewer scales of them) was not looked at: nothing was built |
| Atmosphere: aerial-perspective slices | The whole pass is 0.05 to 0.13 ms (1.2 %); half the slices could save 0.065 ms | NOT WORTH A LEVEL |
| Clouds: march resolution | The march is 0.19 to 0.44 ms. It already marches a SIXTEENTH of the internal pixels a frame (the fresh target is a quarter of the height and width of the frame; a half-size cloud buffer is filled over four frames). The brief's row has "quarter" at Low and "half" above: both are MORE than today's, and Ultra must cost what today costs | NOTHING TO BUILD: the row's lowest level is above the feature as it is. A level below today's would need a new temporal resolve and could save 0.33 ms at the very most |
| Effects: plume and smoke march resolution | The passes that follow the volume's resolution are 0.63 ms at the lift-off at Ultra and 0.41 ms at the effects setting's Low (which already takes 0.22 ms of the frame by step counts). A quarter-size volume instead of a half-size one could save 75 % of that at most: 0.31 ms, and less in fact (the combine and the denoise are constant) | NOT WORTH A LEVEL by the bound (2.8 % of the budget), and only at a lift-off |
| Terrain: rock density | BUILT as a factor on the smallest rock drawn (1.6 / 1.35 / 1.15 / 1), MEASURED in the densest rock field near the site at eye height, and TAKEN OUT: the whole rock field (42,841 instances) costs 0.235 ms of a 5.21 ms frame with every cascade drawn (the terrain's own spec: 0.106 ms amortised), 2.1 % of the budget; the Low level still drew 25,725 of them, so it could save 0.09 ms at most. Looked at (`setting-stony-terrain.png`: the four levels): the boulders are the same in all four and the small stones of the middle distance thin out. A rock is a collision body: a level that hides some for 0.09 ms is a bad trade | NOT WORTH A LEVEL; the terrain setting is `pxPerQuad` alone (at Low it took 0.35 ms off that frame with the rock factor in it, so 0.26 ms or more without) |

What the levels that exist buy at the lift-off (the frame's saving at Low / Medium / High): shadows 0.75 /
0.43 / 0.02 ms; terrain 0.42 / 0.30 / 0.07; effects 0.22 / 0.11 / 0; clouds 0.15 / 0.09 / 0.04; atmosphere
0.13 / 0.09 / 0.04; ambient occlusion 0.07 / 0.06 / 0.04. By the same 3 % rule clouds, atmosphere and ambient
occlusion would not have been built; they stay (they are the brief's, and they cost nothing at Ultra), and the
solver's order is unchanged.

**For the next packages** (rows that wait for something to drive):
- **fleet-models-pads**: "other craft detail" (full-detail remote vessels nearby: 2 / 4 / 6 / 10) is a setting
  of the vehicle feature once remote-vessel LOD exists; and the vehicle textures as compressed files with
  mips, only for what is in the scene (95 MB of the first flight's 103).
- **planet-render**: "texture budget" (mip bias -2 / -1 / 0 / 0, rebuild) needs the core's texture manager to
  load reduced levels.

## 12. Acceptance

| Line | State |
|---|---|
| Ultra: every reference image | MET (run 9, against the recordings under look 3, a5ee3037): `tests/browser/bench/ultra-gate.spec.ts`, every checkpoint with the Ultra preset applied through `setQuality`: 33 of 33 the same; all 30 exact ones at 0 pixels, 29 on their first load; the three on a tolerance inside it. The one later load is `sweep-app-pad`, one of the app's two pages, which take no profile yet and are compared at their default: 264 pixels by up to 6 levels on the first load, the reference on the second (the far sea's second state on an unchanged tree, request lead-9). `pad-noon` with no profile, with Ultra, and back from Low: 0 pixels (`out/capability-settings/ultra-gate.json`) |
| Ultra: the budget table within 3 % | MET (run 9, `BUDGET_COMPARE=1 BUDGET_QUALITY=ultra`, the lead's comparison as it now is: the frame's median, `frame.typical`, of one load against the baseline of five loads recorded under look 3, 86dd0a81; the statistic is the one the shared-code maintainer proposed in docs/handoff/core-support.md section 16). The frame's median with the Ultra preset applied against the recorded, ms: pad lift-off 5.09 / 5.09, ascent 2.85 / 2.86, LEO 2.44 / 2.44, LEO cockpit 2.73 / 2.74, lunar descent 2.84 / 2.84, reentry 2.39 / 2.39, splashdown 4.30 / 4.37, stony ground 5.25 / 5.25, among kiawe 4.56 / 4.59, thickets from 120 m 5.58 / 5.57: -1.7 % to +0.3 %, 10 of 10. (The sum of the p99s moved by -4.2 % to +3.2 %, which is why the line is no longer held on it) |
| Ultra: the wave-2 perf lines | RUN (run 8, no profile applied: the renderer as created, which is Ultra): 44 of 50 pass: atmosphere, cockpit, ocean, the render core (its governor spec on the new rule), scrim, sky, vehicle, vfx whole. The terrain's spec fails ONE line in six tests: the terrain feature's main-thread p99 without tile uploads, 1.21 to 1.49 ms against 1 ms (medians 0.49 to 0.94 ms), and in the 60 s descent the selection's p99 1.21 ms; its GPU lines are inside (pad 1.09 of 1.5 ms; stony ground 2.51 ms under the waiver's ceiling of 2.9). Another agent's vitest job held a CPU slot and the lead's audit queued behind: provisional. By reading this package adds two map look-ups a frame to the terrain's hooks (`quality.params`), and the rock code is as it was; whether the line held before this package is not known (the first round never ran it). It needs one run on a quiet machine: `node tools/dev/heavy.mjs --class=gpu -- npx playwright test tests/browser/terrain/terrain.perf.spec.ts --project=perf` |
| The Ultra preset costs what no profile costs | MET (run 8, LEO, one page, alternating): 2.663 ms without, 2.594 ms with (-2.6 %), inside the 0.139 ms between the two rounds without |
| Unit: reasons per feature and limit; mobile and iPadOS; Intel not integrated by default; solver Ultra at 1440p, x3 valid, step-down ends | MET: 657 of 658 tests in 39 files in one run beside the lead's recording, with the governor's, the store's and the menu's (`src/gate`, `src/bench`, `tests/unit/bench`, `tests/unit/render-core`, `tests/unit/terrain-render`, `tests/unit/shell`, deprecation, boundaries); the one is a terrain selection test that timed out at 34 s there and passes alone (15 of 15) |
| Browser: three block pages, no main bundle | MET, on the dev page and on the built page (run 6) |
| Browser: calibration under 30 s, Ultra | MET: 27.7 to 28.2 s over five runs (provisional; 1.8 s of margin) |
| Browser: ballast gives a lower profile that holds | MET with the governor off, and at its cap with the governor on (section 3) |
| Browser: every level, no error, no leak | MET (run 6) |
| Title on the hint preset; refuses until resident | bench lab only, as before |
| Predicted cost within 25 % | NOT MET, stated: 65 of 72 cells in the six scenes of the first round (it was 64), 77 of 86 with the stony-ground view. The misses, predicted / measured ms: LEO clouds at Low 0.426 / 0.164 and Medium 0.497 / 0.226 (the model is 0.26 ms too HIGH: the march from orbit falls much more with the resolution than at the pad); cockpit clouds at Low 0.236 / 0.364 and Medium 0.259 / 0.363 (0.10 to 0.13 ms too low: in the cabin the cloud group is the cloud shadow maps, 0.26 ms, which no level and no resolution moves); shadows at Low in the splashdown 0.030 / 0.050, the lunar scene 0.076 / 0.109 and the stony ground 0.142 / 0.192 (a floor of about 0.03 ms the ratio does not know); LEO terrain at Low 0.044 / 0.067; the stony ground's terrain at Low 0.560 / 0.800 (the exponent fits the lift-off, not a field of rocks and cover at eye height). None is in a view that binds a profile: the largest is 0.27 ms in LEO, whose frame is 2 ms. A constant term (`costModel.constantMs`: 0.25 ms for the clouds' shadow maps, 0.03 ms for the shadows) would mend five of the nine; it was not made in this round because it moves every solver result and needs the calibration specs again |
| The first minute in the app | not this package's (app-integration-1) |

## 13. Known limits

- The required limits: seven of the nine minimums are above WebGPU's defaults and sit on Dawn's limit tiers;
  which adapters reach those tiers was checked on no machine but this one; a visitor below one gets the
  `lowLimits` page naming the limit.
- The Intel names are from Dawn's source at a pinned revision, not from a real adapter report (section 2
  says what a report must hold).
- No 2-in-1, Chromebook, Linux or Mac was seen (finding 16): those are unit tests on signal sets. The hidden
  tab was shown in new-headless Chrome; a minimised or covered window of a headed Chrome was not tried (the
  first way worked).
- The governor's `qualityExponent` (0.14) is derived from the levels' ratios on the reference GPU (at quality
  scale 0.5 the three marches run their Low step counts: 0.57 ms of the lift-off's 6.09), not measured by
  pinning the scale; the failed-step wait covers a machine it is wrong for.
- The contract's comments on `QualityProfile.renderScaleMin`, `.pixelCap` and `CapabilityReport.fingerprint`
  are stale until request capability-settings-3 is made; `governor` is request -7.
- Pictures of this round that were saved but not looked at: `levels-<scene>-<preset>.png` and their
  `-settled` twins except those named here, `bench-*` (the calibration's shots at the chosen profiles), the
  single `setting-*` files behind the sheets. Looked at: `setting-stony-terrain.png`,
  `setting-liftoff-low-1.png` (engines lit; taken before the exposure wait existed: the smoke is burnt out to
  white), `setting-splashdown-low-1-settled.png` (the same scene and brightness with clouds or atmosphere at
  Low; the dark box in the water under the capsule is the ocean's, review finding 11).

## 14. Requests

- `capability-settings-1`: part 1 resolved (the plugin registered); part 2 open.
- `capability-settings-2`: resolved (first round).
- `capability-settings-3` (lead): the contract's words and two optional members of `QualityProfile`.
- `capability-settings-4` (cockpit, render core): the instrument glass at display resolution.
- `capability-settings-5` (flight-ui): the essential read-outs as HUD in the cockpit view.
- `capability-settings-6` (sky, atmosphere, terrain, platform-delivery, fleet-models-pads): coarse-first
  loaders and compressed vehicle textures (section 6 has the megabytes by owner).
- `capability-settings-7` (lead; new): `QualityProfile.governor?: GovernorRule` in the contract.
- `shell-menu-7` (from the menu, against this package): RESOLVED, all three points granted (5e025c29; the
  answer is in the request file).

## 15. How to run and verify

```
node tools/dev/heavy.mjs --class=cpu -- npx vitest run src/gate src/bench tests/unit/bench tests/unit/render-core tests/unit/terrain-render tests/unit/shell tests/unit/fakes/deprecated.test.ts tools/dev/boundaries.test.ts
node tools/dev/heavy.mjs --class=gpu -- npx playwright test tests/browser/gate tests/browser/bench --project=functional --project=perf
  # gate (dev and built page), setQuality and leaks, the calibration (4 tests), the governor, the hidden tab, the CPU frame and
  # relation, the interior minimum, exposure per level, every reference image at Ultra: about 60 minutes
node tools/dev/heavy.mjs --class=gpu -- npx playwright test tests/browser/integration/quality-levels.perf.spec.ts --project=perf
  # the quality steps, the rows without a setting, the predicted cells (RUN_SCENES=a,b narrows; RUN_TAG=x names the output): 12 minutes
NEEDS_RECORD=1 ... calibration.perf.spec.ts -g "reference GPU"     # re-record src/bench/needs.json (read by the next run)
CPU_RECORD=1 ... cpu.perf.spec.ts                                   # the CPU relation; writes cpuReference
```

## 16. What is left, exactly

1. DONE in run 9 (2026-12-02): finding 3 in a browser, every reference image at Ultra, the budget table at
   Ultra. To repeat them: `BUDGET_COMPARE=1 BUDGET_QUALITY=ultra node tools/dev/heavy.mjs --class=gpu -- npx
   playwright test tests/browser/bench/hidden.perf.spec.ts tests/browser/bench/ultra-gate.spec.ts
   tests/browser/bench/settings.spec.ts tests/browser/integration/budget.perf.spec.ts --project=functional
   --project=perf` (29 minutes).
2. The terrain's main-thread line on a quiet machine (section 12): the one acceptance line of this round
   that failed a run and was not run again.
3. The two app pages (`sweep-app-pad`, `sweep-app-cockpit`) are compared at their default until the app
   exposes `setQuality` (app-integration-1, section 10).
4. Not planned in this package: the constant terms of the cost model (section 12, the predicted-cost line);
   the CPU reference in the app's zone (app-integration-1, section 7).
