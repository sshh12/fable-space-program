Status: open
From: session-switch (fix round 1, 2026-12-03, by the lead's word; the evidence is the independent reviewer's: docs/qa/v2/session-switch.review-1.md, section F, half B)
Owner path: src/render/core (lighting/deferred.ts, frame/bodies.ts, renderer.ts), with src/render/sky/probe.ts and feature.ts behind it (the sky probe's albedo maps on first need, home-by-role's 16eaf735); the test is tests/browser/integration/shadows.spec.ts
Blocking: NO for the session (the page makes no session of src/session); it is a red line of the integration suite on HEAD, on two loads of three

## `shadows.spec.ts` (c) at 20,000 km has two states by page load: on two loads of three, 11.8 % of the lit pixels are BRIGHTER with the terrain's shadows than without them

`tests/browser/integration/shadows.spec.ts:50`, "(c) the lunar terminator from 20000 km shows crater shadows",
line 124, "shadows only darken". The page is labs/integration with `features=terrain,sky&scene=lunarOrbit` and
no `sim=real`: the fake session; nothing of src/session is in it. The 5,000 km twin of the same test is green.

What the reviewer measured (logs under `out/scratch/review-session-switch/`, git-ignored):

| Run | Pages served | Result |
|---|---|---|
| The switch's builders, run 1 (`out/scratch/session-switch-2/run1.gate.log:278`) | 151dbfbb | green: 405 of 104,011 pixels shadowed, 0 brighter |
| `gpu-3-functional-B.log`, 2026-12-03 06:23 to 06:49 UTC | ff0e8247 | RED: 12,257 of 103,919 lit pixels (11.8 %) brighter with the terrain's shadows than without (allowed 0.2 %) |
| `gpu-4-shadows-rerun.log`, the one test with `--repeat-each=3`, 58 s | 6435ea21 | red, GREEN, red. The green load has the builders' numbers to the pixel (405 of 104,011 shadowed, 0 brighter); the two red loads have the batch's to the pixel (393 of 103,919 shadowed, 12,257 brighter) |

So the page has TWO STATES BY LOAD, each reproducible to the pixel. Whether it had two states before 2026-12-03
is not known (the builders' run was one load, green).

What changed in what that page loads between the green commit and the red one
(`git diff --stat 151dbfbb ff0e8247 -- src/render/core src/render/sky labs/integration src/core/fakes`):
home-by-role's commits of 2026-12-03: src/render/sky/probe.ts (179 lines: the sky probe's albedo maps on first
need, 16eaf735) and feature.ts; src/render/core/frame/bodies.ts and math.ts, lighting/deferred.ts, renderer.ts;
labs/integration/main.ts; the fake session. The test's own comment (lines 97 to 102) tells of the night side lit
by the environment probe "by whether the probe had finished its first cycle" on 2026-11-12: the same organ.

The two pictures the reviewer looked at (`shadows-terminator-20000km.png`, `...-no-terrain-shadows.png` under
out/screens): the half Moon with its crater shadows along the terminator in both; to the eye one picture. The
difference the test measures is in the scene's luminance and is not visible at that size.

NOT FOUND: the cause. It is placed by the diff and by the test's own history, not shown. Nothing was changed.

## Asked for

The owner of the organ that has two states (by the diff: the render core's lighting with the sky probe's first
cycle, or the probe's albedo maps arriving after the comparison's first frame) finds which state is the right
picture, makes the page have that one on every load, and says so here. The reproduction is one minute:

`node tools/dev/heavy.mjs --class=gpu -- npx playwright test tests/browser/integration/shadows.spec.ts -g "20000 km" --repeat-each=3 --project=functional`

(from a committed state: a run serves the latest commit, PACKAGE_RULES 14a).
