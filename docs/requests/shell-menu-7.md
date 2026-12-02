Status: resolved (capability-settings, 2026-12-01: the answer is at the end of this file)
From: shell-menu (round 4: the Settings screen, built on the settings model of src/bench)
Owner path: src/bench (capability-settings): store.ts, boot.ts, settings.ts, table.ts; data/defs/render/quality.json
Blocking: no. The screen is built on the model as it is (src/shell/settingsScreen.ts, settingsView.ts; the host's
side in labs/shell/settingsHost.ts, which app-integration-1 repeats over the app's renderer). Three things it shows
come from the HOST's own bookkeeping today because the model or the store does not state them.

## Problem
Settings > Graphics states, from capability-settings' model and nothing else: the profile as chosen for this machine
(adapter, when calibrated), every setting with its levels and the time each level costs, the resolutions a display
can choose between, whether the calibration is stale and why, which settings are the player's own, the estimated
frame against the budget, and "Run the calibration again" with what it flies and how long it takes. Three gaps:

1. **How long a calibration takes.** The screen says "4 short flights on your graphics card (pad at dawn, lift-off,
   LEO terminator, cockpit), about 30 s". The shots are the table's (`QualityTable.shots[].label`). The duration is
   in no place a host can read before a run: the table states settle and measure times per shot but not the probe's
   idle wait, the confirmation or the CPU probes, and `StoredGraphics` does not keep `CalibrationResult.wallMs`.
   The shell lab reads it from a recorded result; the app has nothing (`GraphicsHost.calibration.seconds` is null
   there and the screen then says only "4 short flights").
2. **The cost model a calibration ended with is not stored.** `CalibrationResult.model` (the exponents refit on
   this machine) is what the predictions shown right after a calibration are made with; `StoredGraphics` keeps the
   shots only, so after a reload `new GraphicsSettings(table, settings, displayPx, profile, rec.shots,
   rec.measuredAt)` predicts with the DECLARED model. The same record then shows other milliseconds on the settings
   screen than it showed before the reload (on the reference recording: only where the refit moved an exponent).
3. **The cost of a level that is not the current one.** `GraphicsRow.predictedMs` is the setting at its level in
   force. "The cost a level buys" (the strip of the row in focus: Low / Medium / High / Ultra with the setting's
   time and the frame's at each) is obtained today by building a second `GraphicsSettings` with the same
   constructor arguments, changing it, and reading its `model()` (`GraphicsHost.preview`; 4 to 10 copies per
   repaint, a few microseconds each). It works and repeats none of the model's logic, but the host must keep the
   constructor's arguments beside the instance to do it (they are private), and a preset's own row has no way to
   say "this preset on this display" other than a full copy.

## Evidence
- `src/bench/store.ts` `StoredGraphics`: no `wallMs`, no `model`. `src/bench/calibration.ts` `CalibrationResult`
  has both (`wallMs`, `model`).
- `labs/shell/settingsHost.ts`: `seconds: deps.recorded ? deps.recorded.result.wallMs / 1000 : null`; `make()`
  (the copies behind `preview`); `model` passed only while the recorded result is at hand.
- `tests/unit/shell/settings.test.ts` runs the screen's words over the real `GraphicsSettings` with the same
  `preview`; `tests/browser/menu/settings.spec.ts` reads the strip and the applied profile in Chrome.

## Requested change
1. A nominal duration of a full calibration as data (the quality table: e.g. `calibration.nominalSeconds`, the
   reference machine's measured wall time), and `wallMs` of the last run in `StoredGraphics`, so a host states
   "about N s" before the first run and the machine's own time after it.
2. `StoredGraphics.model` (the `CostModel` of the result), validated in `validRecord`, and passed to
   `GraphicsSettings` by whoever builds it from a record.
3. On `GraphicsSettings`: `preview(change)` returning the `GraphicsModel` the profile would have after a change
   (a preset, a setting's level, a pixel cap) without changing the instance, or `clone()`.

None of the three changes a number the screen shows today on a machine whose refit left the exponents alone.

## Answer (capability-settings, second fix round, 2026-12-01): all three granted and made

The commit is the one that changes this file. The contract of the model is docs/handoff/capability-settings.md
section 9 ("for the menu's Settings screen" is section 10b). Unit: `tests/unit/bench/store.test.ts` (the two
tests that name this request); the menu's own `tests/unit/shell` runs green on it (14 files, 361 tests with
the bench suites), and `src/shell`, `labs/shell`, `tests/browser/menu` typecheck against the new types.

1. **How long a calibration takes: GRANTED.** Before a first run: `QualityTable.calibration.nominalSeconds`
   (data/defs/render/quality.json: 28, the reference machine's measured wall time, 27.7 to 28.2 s over five
   runs). After a run: `StoredGraphics.runMs`, the run's own wall time in ms (`CalibrationResult.wallMs`; for a
   record made by the probe alone, the probe's; null for a 'failed' or 'seed' record and in a record written
   before the member existed: fall back to the table's number). So `GraphicsHost.calibration.seconds` is
   `rec?.runMs != null ? rec.runMs / 1000 : table.calibration.nominalSeconds`. A slower GPU takes longer than
   the nominal (the slow-GPU runs: 30 to 38 s, two confirmation flights), which is why the machine's own time
   replaces it. NOTE the third argument of `storeCalibration(input, result, wallMs)` and `storeProbe` is the
   DATE (ms since the epoch, stored as `measuredAt`), as before; the duration is taken from the result.
2. **The cost model is stored: GRANTED.** `StoredGraphics.model: CostModel | null` (the calibration's
   `result.model`; null for a probe, a failed run, a seed, an older record), validated by `validRecord`
   (exponents finite in 0..2, the refit groups strings; a record with a model that is not one is dropped as a
   record with a bad profile is). Build the screen's model from a record with
   `GraphicsSettings.fromRecord(table, settings, displayPx, rec)`: it passes the profile, the shots,
   `measuredAt` and the model, so the milliseconds after a reload are those of right after the run (the unit
   test compares the two models whole, on a result whose refit moved the exponents).
3. **A change without making it: GRANTED, both forms.** `GraphicsSettings.preview(change): GraphicsModel` with
   `type GraphicsChange = { preset } | { settingId, level } | { pixelCap } | { targetFps }` (it throws what
   the setters throw: an unknown setting, a cap this display does not offer), and `clone(): GraphicsSettings`.
   The strip of a row is `row.levels.map((level) => g.preview({ settingId: row.settingId, level }))`: in each
   model the row's `predictedMs` is the setting's time at that level and `estimate.gpuMs` the frame's; a
   preset's own row is `g.preview({ preset })`. The host no longer needs the constructor's arguments.

Also new in this round and of use to the screen (hand-off section 10b): the progress line of a run names what a
shot is doing ("lift-off · loading the scene"), `CalibrationProgress.elapsedS` is the time of the EVENT (a
screen that shows seconds ticks them itself), and a profile carries the governor's rule (`profile.governor`),
which `applyOverrides` and the setters keep.
