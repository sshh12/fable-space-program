# bodies-activation-5: the origin suite's `canopy` case is not one picture on every run (to the lead, for the owner of the parachute scene: vfx)

From: bodies-activation (builder 2), 2026-12-03, on the lead's word. To: the lead. State: OPEN. NOT BLOCKING.
A LOAD-DEPENDENT PICTURE, FOR THE LIST OF THEM (lead-13, ocean-15); NOT SHOWN TO BE THE LIBRARY'S: no control on
a three-body commit was flown (the lead's rule for this case: a control only if it repeats; it did not).

## What was seen (the live library of 32 bodies; nothing of the spec or of a page was changed)

`tests/browser/integration/origin.spec.ts:492`, the case `canopy` (page `/labs/integration/?scene=chutes&start=900
&ev=14.5&hud=0&governor=off&deterministic=1&paused=1`, to `moon`, stage 4 cut: canopies cut away and adrift held
across a replacement of the origin).

| Run | Pages | The case | Its lines |
|---|---|---|---|
| half A of the integration suite (`out/scratch/bodies-activation/browser/func-A.log`, 24 tests in one run) | 575bfb7f | FAILED | `OTHER STATE: the first two runs without a replacement differ (8 pixels differ, by up to 1 level(s) ...); a third was taken`, then `no two of three runs WITHOUT a replacement are one picture (8 pixels differ, by up to 1 level(s) (mean |diff| 0.0000, 99.9th percentile 0); rebase-canopy.control.diff.png): no comparison with them means anything`. Its other lines held (eye step 4.87e-8 m and vessel step 5.51e-8 m from a frame that always had the new origin; 3 canopies drawn) |
| by itself, first (`origin-canopy.log`, `-g "canopy: a replacement" --repeat-each=2`) | 5116dc5e | passed (3.0 min) | `picture: 0 pixels differ` against its control |
| by itself, second (the same run) | 5116dc5e | passed (2.6 min) | `picture: 10 pixels differ, by up to 1 level(s)` against its control, inside the case's line |

So on one load of three the test's OWN CONTROL (three runs with no replacement of the origin, the frame with
the same index) was three pictures, a handful of pixels apart by one level, and on another the replaced frame
was ten such pixels from its control. On the three-body library the session switch's reviewer had origin 10 of
10 once (pages of e20c32f2); in the same half A the `sea` case showed `15 pixels differ, by up to 1 level(s)`
with a rebase switched off, inside its line. WHAT THE PIXELS ARE WAS NOT LOOKED AT (the pictures are under
`out/screens`, `rebase-canopy.control.diff.png` among them).

## What is asked

The owner's eye on what in the `chutes` scene is not the same on every run with every feature idle (the
canopies' drift, the sea under them, the sky's probe): either the picture is made one, or the case's control
takes the scene's known states as the image gate does (`OTHER STATE`), so that a run of the integration suite
does not go red on its own control.
