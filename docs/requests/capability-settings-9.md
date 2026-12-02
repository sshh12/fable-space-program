Status: open
From: capability-settings (third fix round, review 2: findings 1, 4, 5 and 7)
Owner path: src/shell (types.ts, settingsScreen.ts, settingsView.ts), labs/shell/settingsHost.ts, tests/unit/shell (shell-menu)
Blocking: no. Nothing of the menu's is broken by the round: `staleReasons` keeps its four reasons and its
type, `labs/shell` and `tests/unit/shell` typecheck and pass as they are (663 unit tests with the menu's).

## Problem
Review 2 of capability-settings changed what a stored graphics record carries and what can happen to a
calibration. The Settings screen is built on that model (request shell-menu-7), so four things of the screen
and of its host are now behind the model:

1. **Two more reasons a calibration is stale.** `StaleReason` is now `'notCalibrated' | 'benchVersion' |
   'browser' | 'display' | 'canvas' | 'adapter'`. `GraphicsHost.stale()` is typed with the first four
   (`src/shell/types.ts:154`) and the lab's host calls `staleReasons(record, table.benchVersion, context)`,
   which still returns those four. The two new ones come from `staleNow(record, table.benchVersion, context,
   traits)` (and are in `startGraphics(...).stale`):
   - 'canvas': the record was made in a smaller window and its shots could not say what holds on this one
     (the profile in force is the highest they answer for). Words for the screen: "Made for a smaller
     window: run the check again for this one."
   - 'adapter': the record was made on another graphics adapter of the same family (the adapter's traits
     differ, or a one-second probe disagreed with the record's own). Words: "Made on another graphics
     adapter: run the check again."
   Both are offered as loudly as 'display'.
2. **The canvas a result was solved for.** "Native" in a record means native of the canvas it was solved
   for. `GraphicsModel.resolution.solvedForPx: [number, number] | null` and `.solvedBy: 'measured' |
   'resolved' | 'beyond' | null` say which and how; the screen should show the pixels beside the resolution
   row ("checked for 2560 x 1440"; 'resolved': "worked out for this window from the last check").
3. **`storeManual` returns the record to keep.** It now puts the player's change on the record that is IN
   THE STORAGE (a newer calibration made in another tab is kept, with the change on top) and returns it. The
   host must apply the RETURNED record's `profile` and keep that record, not the profile it handed in
   (`labs/shell/settingsHost.ts`: `store()` and the `setQuality(gs.profile())` after it).
4. **A re-run can be refused, and aborted for two more reasons.** `runCalibration` takes `exclusive: {
   locks: navigator.locks, storage: localStorage }` and can reject with `CalibrationBusy` (`where:
   'otherPage' | 'otherPageDrawing' | 'running'`; `busyLine(e)` is the line to show) and with
   `CalibrationAborted` reasons 'resized' and 'changed' beside 'hidden' and 'tooFewFrames'. While a re-run
   is in flight nothing but the run may call `setQuality` (a change from outside aborts it as 'changed'), so
   the screen's rows must not apply a change until the run has ended.

## Evidence
docs/handoff/capability-settings.md, sections 0.1, 0.3, 0.4, 0.5, 9a and 10b; `tests/unit/bench/review2.test.ts`
(the two-tabs sequence of finding 7, the stale reasons of findings 1 and 5); `labs/shell/settingsHost.ts:133`.

## Requested change
- `GraphicsHost.stale(): readonly StaleReason[]` (import the type from `@/bench`), with words for 'canvas'
  and 'adapter'; the lab's host: `staleNow(record, table.benchVersion, context, traits)` with
  `traits = window.__fspGate?.traits || null`.
- The resolution row shows `model.resolution.solvedForPx` and what `solvedBy` means.
- The host builds its `GraphicsBootInput` with `adapterTraits` and `canvas: { settings, displayPx }`, and
  after `storeManual` applies and keeps the returned record.
- "Run the calibration again": `exclusive` in the options; `CalibrationBusy` shown with `busyLine(e)`; the
  two new abort reasons shown as an interrupted run with `e.message`; no `setQuality` from the rows while it runs.
What must NOT change: the screen's layout and the model's use as request shell-menu-7 settled it.
