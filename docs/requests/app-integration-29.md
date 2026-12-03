Status: open
From: app-integration-1 (builder 3)
Owner path: src/shell (the calibration's plate: settingsScreen.ts `calibrateScreen`, shell.ts `runCalibration`; types.ts `GraphicsHost.calibration`)
Blocking: no for the brief's acceptance (the first Play's calibration is flown, stored and read back in flight); yes for two lines of ARCHITECTURE 24 and of docs/handoff/capability-settings.md section 10 that the app cannot offer without a plate of the shell's

## Problem

The game's first Play now flies the calibration through the shell (`Shell.calibrate()`, 65bb70e4: the same
`runCalibration` as Settings' "Run it"; src/app/game.ts `firstCalibration`, src/app/graphics.ts
`calibration.run`). Two things the architecture and capability-settings' list ask of that moment have no place
on the shell's plate as it is, and the lead's word for `Shell.calibrate()` was: one plate, no change of what it
shows.

1. THE CALIBRATION IS NOT SKIPPABLE. ARCHITECTURE 24: "Calibration (at the first Play ...; skippable; re-runnable
   from Settings)". capability-settings 10, item 6: fly `runProbe` (one second, not skippable), "then offer the
   rest: on a skip `storeProbe` and apply the returned record's profile; else `runCalibration({ probe })`". The
   plate (`[data-testid="calibrating"]`) is a label, "About N s" and the status line: it has no control, and
   while it stands `runAction` returns before any key is looked at. So the app flies the whole run (the probe
   inside it) and a player who wants the hub waits about half a minute, once.
2. THE PROBE CHECK HAS NO PLATE. capability-settings 10, item 8: when the record in force was not measured in
   this browser session, fly `runProbe` once at the first Play (two seconds with the pad drawn) and
   `storeProbeCheck`. It replaces the menu's picture with the lift-off for those seconds; without a plate that
   says why, the app does not fly it: a record made on another adapter of the same key is noticed by the floor
   prompt and by Settings' stale line, not at the first Play.

## Evidence

src/shell/settingsScreen.ts:514-521 (`calibrateScreen`: no control); src/shell/shell.ts `runAction`
(`if (calibrating) return true`); src/shell/types.ts `GraphicsHost.calibration.run(onProgress)` (one promise: no
way for the shell to tell the host "the player skipped"). tests/browser/app/calibration.perf.spec.ts flies the
plate as it is (the side state entered, four keys under it reaching nothing, a second call refused).

## Requested change

1. A skip on the plate: `GraphicsHost.calibration.run(onProgress, signal?: { skipped(): boolean } | AbortSignal)`
   (or a `skip()` the host hands back), a control "Skip (keep the starting values)" with its key, shown from the
   moment the host reports the phase after 'probe'; the app then stores the probe (`storeProbe`) and answers
   `{ outcome: 'skipped', preset, notes }`, for which the result card says what was kept and that Settings runs
   the rest.
2. A second, short form of the plate for the probe check ("Checking the graphics card - two seconds"), entered
   by the host as `Shell.calibrate()` is (`Shell.check(run: () => Promise<...>)`), with no result card unless
   the check disagrees.

The app's side of both is small and waits for the shell's: graphics.ts `runCalibrationHere` flies one
`runCalibration` today (the probe is its first step); `runProbe` ahead of it, `storeProbe` on a skip and
`storeProbeCheck` are capability-settings' own functions over the host that exists (src/app/calibration.ts).
