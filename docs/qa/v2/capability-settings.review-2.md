# Review 2 of `capability-settings` (second pass, the package as handed off at af0932f4)

The fix rounds closed what the first review found: of its 18 findings 12 are gone, 3 are partly gone (6, 9, 18), and 3 were closed by a decision or a measurement (the CPU score's threshold stays unset, the rows without a setting were measured and declined, the LEO row is settled by the line on the median). The claims hold on re-measurement: every reference image at Ultra, the budget table on the frame's median, the calibration in 28 s. What is new is in what the fix rounds built: two majors in the calibration (the result is solved for whatever canvas the page had at that moment, and the confirmation accepts profiles the governor will not hold) and eight minors.

**May app-integration-1 wire it in as it stands? Yes for the gate, the stored settings, `setQuality` and the governor; the calibration flow too, provided new findings 1 and 2 are closed first or in the same step, and the wiring holds a lock around a run (finding 4).**

## What I ran

- **Unit and static:** the package's unit paths with the deprecation test and the boundaries test: 524 of 524. Typecheck of its paths clean; placeholder scan clean.
- **My own probes, rebuilt** (the gate, the store, the calibration, the solver and the governor on fakes and on the recorded shots; Dawn's GPU list fetched at the pinned revision; the production build made in memory, nothing written).
- **Browser batch A** (the builders' specs, 36 of 36, 41.7 min): gate on the dev page and the built page, every reference image at Ultra, settings, exposure per level, the hidden tab, the four calibration tests, the governor, the CPU frame, the budget table at Ultra.
- **Browser batch B** (my scratch spec, 14 of 15, 18.5 min): the cockpit at every preset, exposure at every level in five scenes, twenty preset cycles, the cold probe under CPU throttling, the CPU score's spread, two pages calibrating at once, a calibration interrupted five ways, the CPU frame two ways, the built page under the stated policy. The one failure was the page itself not loading at half CPU speed (28 vehicle textures "Failed to fetch"); I did not repeat it.
- A third, short batch (the window-size finding and the probe stall on the real renderer) was written and withdrawn from the queue so that the shared slot could go to the others; those two findings rest on the fake host and on reading, and say so.

Every performance number here was taken beside other agents' jobs and is provisional under rule 16. Commits by others landed under both frozen page servers; none touched `src/gate`, `src/bench`, the plugin, the bench lab or the specs (the render core's files have moved under its maintainer since the hand-off). I edited nothing but this file, restored the builders' files under `out/` that their specs overwrite, and deleted my scratch directory.

## The first review's findings

| # | Finding | State | My evidence |
|---|---|---|---|
| 1 | Unit gate red | gone | The deprecation test passes. `index.html:140` is a script element with a `src`; the page holds no code, handler or style attribute. The plugin is registered (`vite.config.ts:25`). Built page in memory: 21.9 kB, the gate inline (18.5 kB), nothing that asks for the program. In Chrome the first request after the document is the program's chunk; pass in 128 ms |
| 2 | The gate cannot fail open | gone | Fake: a never-settling adapter and a never-settling device both end as `deviceFailed` at the timeout (8,000 ms asked by default). Chrome: 8.6 s on the dev page (device), 8.7 s (adapter) and 8.6 s (device) on the built page, each with Reload, Start in safe mode and Copy report. A program chunk that fails ends on "could not be loaded" on both pages. One case left: finding 9d |
| 3 | A calibration stored from no frames | gone, one hole | Fake: hidden from the start waits; hidden under three flights aborts; no frames aborts. Their own-Chrome spec re-run: 0 frames in 3 s hidden, the shot flown twice, the abort stores nothing. The proof is honest: Playwright's own pages cannot be hidden, and this one reads `document.visibilityState` 'hidden' in a Chrome started without the anti-backgrounding flags. A minimised or covered window was not tried, but the code reads the same one signal. A visible page that draws only 2 frames a second passes every guard and is stored (the GPU times are per frame, so it is noisier, not fooled). The hole is finding 3 |
| 4 | The key drops the player's choices | gone | My eight window, zoom and browser cases give one key. The five-step sequence keeps 1.6 MP with clouds and shadows Low under Chrome 143, another display and bench version 3, each only marked stale. Garbage in storage gives "nothing stored". New: findings 5, 6, 7 |
| 5 | The Intel class table | gone | I fetched Dawn's `gpu_info.json` and its generator at cf74b1ad: my reading equals the package's fixture, name for name. All eleven Intel names class right (`gen-12hp` and `xe-2hpg` discrete, nine integrated); an unknown Intel name is `unknown` (Medium seed); the gate and `acquireGpu` agree on every name. The probe from a Low seed puts this GPU on Ultra. Still never seen on a real Arc |
| 6 | The confirmation measures the governor | partly | The confirmation runs with the governor off. The real ballast run: first solution lower, corrected up once to 1.6 MP with shadows Low, 8.48 ms confirmed in two flights; with the governor on it sits at its cap at 8.47 ms. The most flights in one calibration over 198 fake machines: 8. Left: findings 2 and 8 |
| 7 | The pixel cap and the floor | gone as decided | Ultra is native on every display; the floor is 0.6 of the cap, never under 0.9 MP; `atFloor` is as defined. On the real renderer 0.9 MP to native draws 2560 x 1440 three frames later. New: finding 1 |
| 8 | The cockpit at Low | gone as decided | Looked at, 1440p, the systems display: at 0.9 MP (the minimum switched off) the values and the clock are smears; at 2 MP (what Low and Medium now draw in the cabin) every label and value reads, the small percentages softly; High (2.4 MP) and Ultra are crisp. Cost on this GPU: the cabin at Low 1.56 ms against 1.27 ms without the minimum |
| 9 | The first minute | partly | The probe comes first and is not skippable. Cold probe: 8.7 s here (6.6 s of it the wait for the terrain). At a quarter of this CPU the wait hit its 8 s bound with the terrain still building; the probe still drew 40 frames and gave Ultra, and the whole calibration took 60 s (Ultra, score 15.7). The boot set's breakdown is right (321.9 MB on disk, the five kinds as stated). The rest is finding 10 and the table below |
| 10 | The CPU score | steadier | Ten runs alone: 99.2 to 109.0. Beside one busy core 102 to 109; beside eight 93 to 99; beside 28 busy threads 91 to 95. Four calibrations in batch A: 103.1 to 106.9. Nothing reads `weakClientCpuScore` (null in the rules, carried by the codec only) |
| 11 | A level changes brightness | gone | Their five scenes at Low: within 0.46 of 255. Mine, five scenes at Low, Medium and High with every setting at that level: within 0.73 (the ascent over a cloud deck at Medium); the splashdown that read +13.2 reads -0.03. Their tolerance is 2 |
| 12 | Rows of the brief | accepted as measured | Not re-measured |
| 13 | The LEO row | settled by the new line | On the frame's median all ten rows are inside (below) |
| 14 | A pending `setQuality` | gone | `isIdle()` is false at the call for a rebuild and for a live change. Twenty preset cycles: 238 textures, 4,896 buffers (224.9 MB), 207 pipelines, 158 shader modules, 13 samplers, 99 layouts, all constant; bind groups are created (about 238 a cycle) and not kept (the heap stays at 510 to 546 MB) |
| 15 | The plugin | gone for `$&` | The code goes through a function. What is left is finding 9 |
| 16 | Block-page copy, the mobile rule | gone | By reading and on signal sets; the device page shows the safe-mode link |
| 17 | Evidence hygiene | gone | `quality.json` is 6.2 kB; the paths are `src/bench/needs.json` |
| 18 | Robustness | partly | A host error and a lost device end as 'failed' at the safe preset (fake; and `device.destroy()` 8 s into a real run: 'failed' after 8.8 s, Low stored). The record's validation has gaps: finding 7 |

## The claims, re-measured

| Claim | Mine |
|---|---|
| Reference images at Ultra: 33 of 33, 30 exact at 0 pixels | 33 of 33. All 30 exact ones at 0 pixels on their first load; the three on a tolerance inside it. The two app pages still take no profile and are compared at their default (0 pixels) |
| Budget table at Ultra on the frame's median | 10 of 10, from -0.7 % to +0.6 % of the recorded medians |
| Calibration 28 s, Ultra | 28.1 s, Ultra at native, probe 4.70 ms at High, confirmation 6.35 ms (the lift-off shot itself), score 106.9 |
| Ballast | 1.6 MP with shadows Low, 8.48 ms, corrected up once, 38.1 s |
| Without timestamp queries | Medium at 1.6 MP on this GPU, 8.67 ms by queue latency, 44.8 s (pessimistic, as stated) |
| Governor on the real renderer | A profile solved to the share (p95 9.14 ms, exponent 0.82) sits at its cap for 100 % of 5 s; a one-second doubled load trims it to quality 0.50 and scale 0.6875; back at the cap 1.86 s after the spike |
| The CPU frame at lift-off | Median 6.92 ms, p95 11.94 ms; the terrain feature 2.53 / 4.62, the simulation 1.32 / 1.93. At half CPU speed 15.63 / 22.21, not the hand-off's 21.60 / 33.98 |

## The lead's decisions A and B

Against the real `governorStep` and a simple model of the frame (appendix C), I could not make the resolution pump.

- **A cost model wrong by 30 % and more, either way** (the rule's exponent from 0.2 to 1.4 against a true 0.8): no difference. Steps are only made where the prediction is well inside the lines; a failed step waits 300 frames, doubling.
- **A load that steps:** it follows a 10-second square wave between 80 % and 110 % of the budget (at the top 41 % of the time) and stays down under a 2-second one (at the top 1 %, 17 changes a minute). That is the failed-step wait doing its work.
- **A quality change in the middle of a recovery:** a raised cap is at the cap at once and stays; a lowered cap clamps; a level raised mid-recovery settles where the new load allows.
- **It sticks, by the rule's own design.** The band between the solver's share (85 %) and the pressure line (92 %) is one-way: nothing restores through it. With 4 % of frame noise a steady load is already trimmed from about 89 %: at 93 % of the budget the quality scale ends at 0.70, at 96 % at 0.55, and stays. After one spike, loads of 86, 88, 90 and 91.5 % settle at quality 0.95, 0.80, 0.70 and 0.60 for good; loads up to 84 % return to the top. The quality scale buys little (exponent 0.14: a 0.05 step is 0.7 % of the frame), so a small excess costs many steps.

That last point is what makes finding 2 matter.

## New findings

1. **Major: the result is solved for the canvas of the moment, and "native" carries it to any canvas.** `src/bench/calibration.ts:187` (the display is read once), `src/bench/solver.ts:61-64`, `src/bench/boot.ts:57`, `src/bench/store.ts:171-180`.
   - Problem: a calibration made in a window that is not yet full size stores `pixelCap: native`. When the window is maximised, made full screen or moved to a larger monitor, the same record is applied to several times the pixels. The stale reasons know the screen and the browser, not the canvas, so nothing is offered.
   - Evidence (fake host, a GPU twice as slow as the reference): calibrated in a 1600 x 900 canvas it gets Ultra at native, 7.5 ms. On a 3840 x 2160 canvas that record costs 19.2 ms at its cap; the governor settles at its floor (scale 0.60, quality 0.5) at 9.8 ms. `atFloor` is false there, so the prompt never comes. A calibration made at that size gives 2.4 MP with shadows Medium and the full quality scale.
   - Evidence (real, a resize from 1280 x 720 to 2560 x 1440 eight seconds into a run): the result is stored as a calibration with no note. On the fake, a resize after the second flight mixes shots of 0.92 and 3.69 MP and stores "native, predicted 7.21 ms" beside a confirmation of 14.49 ms.
   - Fix: store the canvas pixels a result was solved for; when the canvas is more than one cap step above them, re-solve from the stored shots and model (`solve` needs no new flight) or mark it stale and offer. In a run, compare `host.displayPx()` after every flight and fly the shots again when it changed. Tell app-integration-1 to reach the final canvas size before the probe starts.

2. **Major: the confirmation accepts what the governor will not hold.** `src/bench/calibration.ts:402, 405, 419, 461`.
   - Problem: a profile is "held" when its confirmation p95 is at or under the whole budget (11 ms). The governor trims above 92 % of it and restores only where the next step is predicted at or under 85 %. A profile confirmed between those lines is not the fixed point decision A promises.
   - Evidence (fake): a GPU 2.5 times slower whose cost follows the pixels less than the model says ends "held" at 10.99 ms after one flight. Over 378 fake machines, 309 results are "held"; 83 of them are truly over 85 % of the budget, 58 over 89 %, 46 over 92 %.
   - Evidence (governor against such a profile): confirmed at 10.6 ms it runs at quality scale 0.80 from the first seconds; at 10.9 ms at 0.65; at 10.2 ms at the top until the first spike, then at 0.85 for good.
   - Consequence: the player's stored profile says Ultra clouds, and the marches run at half to four fifths of their steps permanently. The solver would have chosen one level lower at the full quality scale.
   - Fix: hold a profile only at or under the solver's share plus a stated tolerance (a few percent, the frame's spread); above it, re-solve with the refit model or step down, as is already done above the budget.

3. **Minor: a stall in the probe's one second reads as "below the minimum".** `src/bench/calibration.ts:226, 248-253`.
   - Problem: the probe accepts any frame count; fewer than three frames in its second is taken as a frame time of 1000 ms divided by the frames, and the calibration ends there. The retry that every other flight gets is skipped.
   - Evidence (fake, the reference GPU with 3 ms frames, two frames drawn in the probe's second): outcome `belowMinimum`, the note "about 500 ms of GPU time per frame", Low stored, the shots never flown. A slow processor does not trigger it (40 frames at a quarter of this CPU); a main-thread stall of about 0.7 s in that second does.
   - Fix: few frames with a small GPU time per frame is not a slow GPU: fly the probe again once, then abort as 'tooFewFrames'. Say "below the minimum" only when the GPU time says so, and correct the note's wording.

4. **Minor: nothing owns the renderer while a calibration runs.** `runCalibration` has no guard; the hand-off's list for app-integration-1 does not ask for one.
   - A setting changed from outside ten seconds into a real run: the run ends "Ultra, corrected up" after two extra flights, with a cost model refit from a contaminated pair of measurements, and stores it. The Settings screen then predicts with that model.
   - `calibrate()` started twice 0.3 s apart: the second returns 'failed' after 0.41 s and stores and applies Low until the first finishes. Had it finished last, the player would be left on Low.
   - Two visible pages calibrating at once: the lift-off p95 reads 6.90 and 6.89 ms against 4.52 ms for the same page alone (+53 %); one page drew half the frames; both stored. On this GPU both still say Ultra; near a boundary it is a step or two lower, silently.
   - Fix: a run in progress returns its own promise; after each flight the host checks that the profile in force is the one it applied; a cross-tab lock (Web Locks) and a note when another page of the game was drawing.

5. **Minor: one key for two adapters.** `src/gate/report.ts:233-235`. In a stock Chrome the key is vendor and architecture. A laptop with an RX 7600M XT and a Radeon 780M reports `amd` / `rdna-3` for both (Dawn's device ids 0x7480 and 0x15B0), so the comment "a laptop that switches GPUs keeps both" is not true there; nor after a card is swapped inside one family. A record from the fast adapter is applied on the slow one with no stale reason (at a quarter of the speed its lift-off is predicted at 25.7 ms). Fix: when the governor's frame at the stored profile stays far over the record's own prediction for some seconds, mark it stale and offer.

6. **Minor: page zoom moves the "display" of the stale check.** `src/gate/checks.ts:68`. The display is `screen` size times `devicePixelRatio`. In Chrome the screen size does not shrink under page zoom while the ratio grows, so zoom at 125 % or 90 % on a 1440p screen lands in another bucket and the player is told the display changed. The unit test models zoom as a shrinking screen (`tests/unit/bench/gate.test.ts:264-265`), which is Firefox's behaviour. I could not set page zoom over the test protocol: this is from Chromium's implementation, and one look by hand settles it. Fix: finding 1's canvas comparison replaces the display bucket.

7. **Minor: the store trusts what it is handed.** `src/bench/boot.ts:102, 112`; `src/bench/store.ts:108-130`.
   - `storeManual` writes the caller's `base`: a Settings screen holding an older record overwrites a newer calibration with the old one's shots and date.
   - `storeProbe` replaces a full calibration when the player skips a re-run after its probe.
   - `validRecord` checks only that `shots` is an array: a record with malformed shots is accepted and `GraphicsSettings.fromRecord(...).model()` throws. It also accepts a pixel cap of 1e-9 MP (42 x 24 pixels on a 1440p display by `resolutionLimits`), a floor of 1e-6, a score of 1e9 and a governor rule of share 0.999.
   - Fix: re-read the record in `storeManual`; keep a calibration of the same bench version on a skip; validate shots with `validMeasurement` and bound the numbers by the table.

8. **Minor: the snap to a named preset can block the one step up.** `src/bench/solver.ts:148-158`, `src/bench/calibration.ts:415`. On the fake ballast machine the result stays at 2 MP with shadows Medium at 72 % of the budget. The re-solve returns the High preset (2.4 MP, every setting High), whose score is 74 against 75, so no step is made; 2.4 MP with the same levels holds at 9.12 ms (83 %). Fix: compare with the solver's unsnapped best, or snap only when the score does not fall.

9. **Minor: the built page.** `tools/server/gatePlugin.ts:55-60, 82-89`; `src/gate/index.ts:95-103`.
   - a. The two escapes are textual. Code such as `a<!--b`, `x</script/.test(s)` or a unicode regular expression with `<!--` comes out as a syntax error; the gate then never runs. Today's bundle holds neither sequence. Fix: fail the build when it does, or parse the escaped text at build.
   - b. The hashes of `gate-csp.json` are taken over the text as built. A page with CRLF line ends gives a script hash the browser will not compute (it normalises to LF). No file has a CR today. Fix: refuse a CR or normalise.
   - c. The stated policy is right for the gate and its pages: in Chrome, under exactly that policy, the phone's block page and the load-failed page render styled with no violation. It is not enough for the game: the program starts and its own styles are refused (3 inline style elements and 12 style attributes in 12 s), and with hashes listed `'unsafe-inline'` is ignored for elements. deploy-loadtest needs that sentence.
   - d. A program that arrives and throws as it starts leaves the boot screen with "Still loading. If nothing happens, reload the page" after 12 s. Fix: until the program reports ready, an uncaught error shows the load-failed page.

10. **Minor: numbers the hand-off states that I read differently.**
    - The shots' needs are 150.9 MB on disk (2,200 files) and 145.6 MB over the wire in this run: at the 150 MB line, not under it with margin.
    - The wait for the terrain is at its bound on the fastest machine: 8.29 s before the first shot in the reference run (bound 8 s), inside the 28.1 s. The 30 s line has 1.9 s of margin.
    - The CPU frame at half speed: 15.6 / 22.2 ms here; the hand-off has 16.4 / 26.6 in one table and 21.60 / 33.98 in another.
    - Section 10, item 9 says a profile without a governor rule runs on the defaults; `src/render/core/renderer.ts:644` keeps the previous profile's rule.

## The first minute by GPU speed

From the calibration on the fake host (the recorded shots times a factor, the declared model as the truth), at 2560 x 1440. Frame rate assumes a frame of 11 ms of GPU time is 60 a second. The waits for the scenes come on top (about 8 s on the reference machine).

| GPU cost | Probe second (High, 2.4 MP) | The two pad shots | Confirmation | Result | A skip leaves |
|---|---|---|---|---|---|
| x2 | 9.4 ms, 60 fps | native: 11.3 and 12.0 ms, 58 and 55 fps | 2.4 MP: 9.1 ms | 2.4 MP, shadows Medium | Medium |
| x3 | 14.1 ms, 47 fps | native: 17.0 and 18.1 ms, 39 and 37 fps | 0.9 MP: 9.1 ms | 0.9 MP, every setting Ultra | Low |
| x4 | 18.7 ms, 35 fps | High: 17.6 and 18.7 ms, 38 and 35 fps | 0.9 MP: 9.3 ms | 0.9 MP, most settings Low | Low |

The orbit and cockpit shots run at 60 a second in all three. At x5 the result is Low over the budget (11.6 ms); at x13 Low at 30.2 ms, still above the minimum; at x20 the probe ends it as below the minimum after 5 s. The slowest moment anyone sees is the probe's second at the High seed: 19 fps at x8, 12 fps at x13.

## The CPU frame at lift-off: is the breakdown sound, and is the terrain the largest?

Yes to both.

- **Nothing is unaccounted in the frame function.** From the app's own per-frame trace over 240 frames, the frame less its render, simulation, HUD and audio stages is 0.07 ms a frame (p95 0.10 ms). Inside the render stage "core" is the remainder by construction, and the features' means sum to the stage (5.75 ms). The "about 2 ms" is the seven smaller zones the status line leaves out: site, vfx, core, cockpit, ocean, sky and atmosphere sum to 2.1 ms.
- **The terrain is the largest by two methods.** The app's timers: 2.57 ms of a 7.11 ms median frame (36 %), and 4.34 ms of the slowest tenth of the frames (11.28 ms). A sampling profile of the next four seconds: the terrain's code is 485 ms of the 1,553 ms that can be attributed (31 %), ahead of the simulation (222 ms) and the WebGPU calls themselves (220 ms).
- **"Terrain prepare 2.42" in the status is the whole terrain feature.** By the profile, `prepare` is 84 % of it and the shadow draw 13 %. Within `prepare`, the two distance functions of the level-of-detail selection are 150 of 409 ms.
- **Outside the frame function** the trace gives 0.37 ms a frame of style, layout and paint, 0.08 ms of garbage collection, and about 0.7 ms of other tasks; the sampler cannot attribute a further 486 ms of native time over the four seconds.
- **The doubling:** at half CPU speed the frame grew 2.26 times at the median here (the terrain 2.07 times, the simulation 2.96 times, because a late frame carries more steps). The hand-off's 3.1 times did not reproduce.

## Acceptance

| Line | State |
|---|---|
| Ultra: every reference image | proven (33 of 33; the two app pages at their default) |
| Ultra: the budget table | proven on the new line (10 of 10 on the median) |
| Ultra: the wave-2 perf lines | claimed (run 8: one terrain CPU line over; not re-run by me) |
| Unit: reasons, mobile, Intel, solver, step-down | proven |
| Browser: block pages, no main bundle | proven, dev page and built page |
| Browser: calibration under 30 s, Ultra | proven (28.1 s; 1.9 s of margin) |
| Browser: ballast gives a lower profile that holds | proven, governor off and on |
| Browser: every level, no error, no leak | proven (textures, buffers, pipelines, modules, samplers, layouts) |
| A hidden tab stores nothing | proven for a tab behind another |
| Title on the hint preset; refuses until resident | claimed (bench lab only) |
| Predicted cost within 25 % | not met, stated (65 of 72); not re-measured |
| The needs under 150 MB | at the line (145.6 MB on the wire, 150.9 MB on disk) |
| The key, the overrides, stale offers | proven on fakes; findings 5 to 7 |
| The governor's rule (A), a raised cap (B) | proven as decided; finding 2 is the calibration's side of it |
| The interior minimum | proven by eye and by cost |
| cpuScore and the threshold | steadier; the threshold unset and unread |
| The first minute in the app | not done (app-integration-1) |

---

## Appendix: what a fix-round builder needs

My scratch files are deleted; the inputs are here. Every fake calls the package's own functions; the fake host is the package's (`tests/unit/bench/fixtures/fakeHost.ts`: `fakeHost(k, options)`, a GPU `k` times the recorded 5090 shots, with a `truth` cost model, `ballastMs`, `displayPx`, `frames(call, shot)`, `hiddenAt`, `lostAt`).

### A. Runs

| Run | Page server frozen at | What |
|---|---|---|
| Unit | HEAD cfea69f4 | `npx vitest run src/gate src/bench tests/unit/bench tests/unit/render-core tests/unit/fakes/deprecated.test.ts tools/dev/boundaries.test.ts`: 24 files, 524 tests |
| Batch A | 18be2f9 (5 commits by others under it) | `BUDGET_COMPARE=1 BUDGET_QUALITY=ultra npx playwright test tests/browser/gate tests/browser/bench/{ultra-gate,settings,levels-exposure}.spec.ts tests/browser/bench/{hidden,calibration,governor,cpu-frame}.perf.spec.ts tests/browser/integration/budget.perf.spec.ts --project=functional --project=perf` |
| Batch B | 3063051 (1 commit under it) | a scratch spec over `tests/browser/harness.ts` and `tests/browser/gate/builtPage.ts` |

Budget rows, the frame's median against the recorded, ms: pad lift-off 5.07 / 5.09, ascent 2.84 / 2.86, LEO 2.43 / 2.44, LEO cockpit 2.73 / 2.74, lunar descent 2.84 / 2.84, reentry 2.40 / 2.39, splashdown 4.35 / 4.37, stony ground 5.26 / 5.25, among kiawe 4.58 / 4.59, thickets 5.60 / 5.57.

### B. Finding 1 (the canvas)

`runCalibration(fakeHost(k, { displayPx: window }), table, { now, cpuReference, seed: 'high' })`, then the true lift-off cost of the result on the large canvas: `fakeHost(k, { displayPx: full }).trueMs('liftoff', profile)`, and at the governor's floor with `resolutionLimits(profile, w, h, false).scaleMin` and the quality scale at 0.5 (times 0.5^0.14).

| GPU | Calibrated in | Result there | On the large canvas, at the cap | At the governor's floor | A calibration made there |
|---|---|---|---|---|---|
| x2 | 1600 x 900 | Ultra, native, 7.5 ms | 3840 x 2160: 19.2 ms | 9.8 ms | 2.4 MP, shadows Medium |
| x1.5 | 1920 x 1080 | Ultra, native, 6.7 ms | 3840 x 2160: 14.4 ms | 7.3 ms | 3.7 MP, every setting Ultra |
| x1 | 1280 x 720 | Ultra, native, 3.1 ms | 3840 x 2160: 9.6 ms | 4.9 ms | native, shadows Medium |
| x3 | 1600 x 900 | 0.9 MP, all Ultra | no change (the cap is absolute) | | the same |

The resize inside a run: a host whose `displayPx()` returns 1280 x 720 for the first two flights and 2560 x 1440 after, on a x2.5 GPU.

### C. Finding 2 and the governor

The acceptance band: `fakeHost(k, { truth })` with every declared exponent multiplied by a factor f (fixed exponent 0.5 f).

| Machine | Result | Confirmation | Flights of the confirmation |
|---|---|---|---|
| k 2.5, f 0.6 | 1.6 MP, shadows Medium | 10.99 ms, "held" | 1 |
| k 3.5, f 0.8 | 0.9 MP, mixed levels | 10.11 ms, "held" | 1 |
| k 2, f 0.7 | 2.4 MP, shadows Medium | 9.75 ms, "held" | 1 |
| k 3, f 0.5 | Low at 0.9 MP | 9.70 ms, "held" | 2, one step down |

The sweep: displays 1080p, 1440p and 4K; k from 1.3 to 4; f from 0.4 to 1.5; ballast 0, 5 and 15 ms: 378 calibrated, 69 not held, 309 held.

The governor's plant: `ms = load x ((scale / cap)^2)^e x quality^0.14`, the GPU time arriving three frames late, uniform noise; `governorStep` with `DEFAULT_GOVERNOR`, budget 11 ms, floor 0.6 of the cap.

| Steady load at the cap (4 % noise, 60 s) | Ends at |
|---|---|
| 70 to 88 % of the budget | the top |
| 90 % | quality 0.90 |
| 91.5 % | quality 0.80 |
| 93 % | quality 0.70 |
| 96 % | quality 0.55 |
| 100 % | quality 0.50, scale 0.938 |

| Load, then a one-second doubling, then 60 s (2 % noise) | Ends at |
|---|---|
| 70, 80, 84 % | the top (94 to 96 % of the time after the spike) |
| 86 % | quality 0.95 |
| 88 % | quality 0.80 |
| 90 % | quality 0.70 |
| 91.5 % | quality 0.60 |

### D. Findings 3 and 4

- The stall: `fakeHost(1, { frames: (call) => (call === 0 ? 2 : 60) })`: `belowMinimum { frameMs: 500 }`, two flights in all. With one frame: 1000 ms.
- The outside change (real): `window.__bench.calibrate()` not awaited; 10 s later `window.__lab.renderer.setQuality(Low preset)`. Result: Ultra, `confirm.runs` 2, `resolved` 'up', the refit note; the lift-off of record has 180 frames (a confirmation flight).
- Twice (real): two `calibrate()` calls 0.3 s apart. Results: 'calibrated' Ultra after 27.9 s; 'failed' after 0.41 s with no shots.
- Two pages (real, 1920 x 1080 each, one browser context, both `visibilityState` 'visible'): frames 75 / 120 / 75 / 75 in one page and 150 / 239 / 150 / 150 in the other; scores 92.5 and 100.3; alone 104.3.
- The other interruptions (real): a reload 12 s in stores nothing and the next start is due again; `device.destroy()` 8 s in gives 'failed' with the note "The graphics device was lost in the lift-off shot: the low preset is used".

### E. Findings 5 to 7

- Keys: `adapterKeyOf({ vendor: 'amd', architecture: 'rdna-3' })` is `1f5e3e29be5b90ab` for both adapters. Dawn's RDNA 3 device ids (mask 0xFFF0): 0x7440, 0x7470, 0x7480, 0x1500, 0x15B0, 0x15C0, 0x7450, 0x1900, 0x1580, 0x1110.
- Zoom: `contextOf` with the screen at 2560 x 1440 and the ratio at 1.1, 1.25, 1.5, 0.9, 0.75 gives buckets 44, 45, 46, 43, 42.
- Two tabs: `a = storeCalibration(...)`; `old = readGraphics(...)`; `storeCalibration(..., slower, 5)`; `storeManual(input, old, { ...old.profile, levels: { ...effects: 'high' } }, 6)`: the record's `measuredAt` is 1 again.
- Records that pass `validRecord`: `shots: [null, 7, "x"]`; `profile.pixelCap: 1e-9`; `renderScaleMin: 1e-6` with `pixelFloor: 0`; `cpuScore: 1e9`; `governor: { pressure: 1, share: 0.999, pixelExponent: 0, qualityExponent: 0 }`. Records it refuses, rightly: a negative cap, an unknown level, a frame rate of 5, a share over the pressure, a broken base profile, the first round's format.

### F. Finding 9

- Hostile gate code through `inlineGate(page, code)`, then the text up to the first `</script`: broken for `var r=/<!--/u`, `window.__ok=a<!--b`, `window.__ok=x</script/.test(s)`; the value changed for a string holding `</SCRIPT >`; unchanged for strings with `</script>`, `$&`, quotes, `<!--<script`, a template literal.
- The policy served with the built page: `default-src 'none'; script-src 'self' '<the script hash>'; style-src '<the two hashes>'; img-src data:; connect-src 'self'`. Violations of the program in 12 s: `style-src-elem` inline 3, `style-src-attr` inline 12; none for scripts, workers, connections or images (Practice only: no API host was asked).

### G. Other numbers

- The cockpit, GPU p50 on this machine: Ultra 2560 x 1440 2.06 ms; High 2066 x 1162 1.73; Medium and Low 1886 x 1061 1.58 and 1.56; with the minimum off, Medium 1687 x 949 1.47 and Low 1265 x 712 1.27.
- Exposure against Ultra (mean display level of 255; High, Medium, Low): splashdown +0.04, +0.07, -0.03; LEO by day +0.01, +0.02, +0.14; reentry +0.03, +0.15, +0.19; ascent over a cloud deck -0.30, -0.73, -0.64; the lunar cockpit 0, 0, 0.
- The cold probe: page up in 27.0 s, the needs in 1.6 s, the probe 8.7 s at this CPU; 44.9 s, 12.2 s and 10.1 s at a quarter of it.
- The CPU score, ten runs alone: 101.8, 99.2, 105.9, 106.3, 106.5, 105.2, 104.1, 107.6, 109.0, 107.7 (frame 3.65 to 4.27 ms, simulation 42.4 to 46.2 ms).
- The CPU frame, the app's trace of 240 frames, mean / median / p95 ms: frame 7.49 / 7.11 / 10.57; terrain 2.75 / 2.57 / 4.40; simulation 1.33 / 1.30; core 0.67 / 0.52 / 1.54; vehicle 0.62 / 0.59 / 0.88; vfx 0.47; site 0.44; cockpit 0.30; ocean 0.19; sky 0.18; HUD 0.16; audio 0.17; atmosphere 0.13. The profile (Chrome's sampler at 200 microseconds, 4.26 s, by source directory, self time in ms): idle 2,225; unattributed native 486; render/terrain 391; sim 222; WebGPU calls 220; render/core 195; terrain 94; vfx 77; cockpit 53; vehicle 52; math 50; garbage collection 30.
