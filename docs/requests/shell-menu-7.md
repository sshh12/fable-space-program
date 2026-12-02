Status: open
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
