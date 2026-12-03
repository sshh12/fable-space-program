Status: open
From: ocean (the regression task of 2026-12-03, hand-off `ocean` section 19)
Owner path: src/render/sky (`probe.ts`: the environment probe; `feature.ts`: `isIdle`, no `resetTemporal`). Not edited by the ocean: `feature.ts` holds a change that waits for the user.
Blocking: yes for `tests/browser/ocean/exact.spec.ts` as it stood (its `splashdown` view: capture 1 against capture 2); not for the image gate, whose rule throws the first capture away (request `core-7`, the lead's note). This request is `core-7`'s carrier measured, on pages that `core-7`'s table had at 0 pixels.

## Problem
The FIRST frame-exact capture of the integration lab's page is metered on another light than its frames end in,
whenever it begins within about two dozen frames of the atmosphere's arrival; on a page under a cloud deck that is
the whole frame, by the exposure (0.5 to 0.7 EV, up to 132 levels). What still moves while every feature reports
idle is the sky's environment probe ('env.probeCube', 'env.sh9') and nothing else that the frame reads:

- The lab adds its packages one after the other while its loop runs; the sky comes before the atmosphere. The probe
  is built in cycles of 12 frames and published as a ramp between its two latest completed probes. The probe on
  show when the atmosphere turns idle was built from faces evaluated BEFORE the atmosphere's tables and clouds
  existed (the probe reads them through its scene bindings and does not count them as its data: `dataGeneration`
  moves with the albedo maps and the Milky Way only).
- The sky reports idle from the first completed cycle with its own data (`probe.isIdle()`), so nothing waits for
  the first probe that was built with the atmosphere, nor for the ramp to it: 13 to 36 frames after the
  atmosphere's last busy frame.
- A capture does not restart the probe (the sky has no `resetTemporal`), so the ramp runs on through the 16
  lead-in frames, in which the exposure is metered, and into the capture's own frames. The second capture finds
  the probe at rest.

WHY IT SHOWS SINCE 2026-12-03 (hand-off `ocean` 19.2: the same trace on pages of 7cc83ccc and of 3ae41f96, six
loads each). The terrain needs 250 to 400 frames of the page's loop to take its tiles in. Until 7cc83ccc the
ocean's pipelines cost the loop two frames of 6 to 8 and 9 to 12 s, the atmosphere arrived around frame 150, and
the terrain kept the page busy for 100 to 250 frames more: the first capture's lead-in began 114 to 251 frames
after the atmosphere's last busy frame (0 px on 6 of 6 loads). From 3ae41f96 on the ocean's pipelines are created
while the loop runs (150 to 250 frames), the terrain spends its frames then, the atmosphere arrives last, and the
first capture begins 9 frames after it (the whole frame on 5 of 6 loads of 3ae41f96 and on 3 of 6 of today's
pages; 0 px where the terrain happened to be busy still). The wait was an accident, not a rule: every package's
first capture of a page "frozen from its first frame" is exposed to the ramp now (the image gate's discarded
lead-in differs on twelve checkpoints on today's HEAD where it differed on four on c7d90fa4, `leo-night` and
`leo-terminator` over the whole frame: hand-off `ocean` 18.5).

## Evidence
`tests/browser/ocean/firstcapture.diag.spec.ts` (it asserts nothing; `OCEAN_FIRST_DIAG=1` runs it, seven minutes of
the GPU slot for its two views and nine loads each): an init script wraps the lab's renderer where
the page publishes it, so every frame of the page is traced from its first one (time, frame index, the exposure and
the meter's histogram, each feature's `isIdle`, the probe's cycle and step); after each capture the sea's inputs as
hashes (`OceanDebug.fingerprint`: the frame, the ocean's own textures and buffers, the G-buffer, the shadow
cascades, the cloud maps, the atmosphere's tables, the probe's cube and SH). Page
`/labs/integration/?scene=chutes&start=120&hud=0&governor=off&deterministic=1&paused=1` (the checkpoint
`splashdown`: an overcast sea, the meter free), 1280 x 720, Chrome 158, pages of 092726bd (HEAD of 19:08Z; the
ocean as at 946bd6c7). Log `out/scratch/ocean/r6/diag1.log`, traces `out/scratch/ocean/r6/head/`.

Nine loads, three captures each. "After" = frames between the atmosphere's last busy frame and the first lead-in
frame of capture 1; the held EV of captures 2 and 3 is 13.4205 on every load.

| Load | What the page did before its first capture | After | Probe cycles completed | Held EV of capture 1 | Capture 1 against 2 |
|---|---|---|---|---|---|
| 1 | nothing (the harness: idle, then capture) | 9 | 5 | 12.7753 | 921,600 px, up to 49 levels |
| 5 | nothing | 9 | 6 | 12.9363 | 921,600 px, up to 132 (captures of one frame) |
| 7 | its loop stood for 8 s (time, no frames) | 9 | 6 | 12.7443 | 921,600 px, up to 53 |
| 2 | nothing; the terrain was still busy, to frame 377 | 18 | 7 | 13.4205 | 0 px |
| 4 | nothing; the terrain still busy, to 362 | 25 | 8 | 13.4205 | 0 px |
| 3 | nothing; the terrain still busy, to 402 | 47 | 10 | 13.4205 | 0 px |
| 9 | the ocean's near field forced off for 120 frames, then on | 129 | 15 | 13.4205 | 0 px |
| 6 | rendered on for 8 s | 491 | 47 | 13.4205 | 0 px |
| 8 | 480 frames in one task (0.7 s) | 492 | 46 | 13.4205 | 0 px |

So it is counted in frames, not in time (loads 7 and 8), and it is not the sea's form (load 9).

Load 1 frame by frame (page frames; the sky was added at frame 213, the atmosphere at 263, the atmosphere's last
busy frame is 268): the probe's cycles complete at frames 272 (the fifth: its faces evaluated at 261 to 266) and
284 (the sixth: faces at 273 to 278); the fifth is ramped in over 273 to 284, the sixth over 285 to 296. The
capture's lead-in is frames 277 to 292. The meter's histogram EV in those sixteen frames:
`- 11.52 11.52 11.65 11.52 11.52 11.65 11.65 11.52 11.65 11.77 11.77 11.77 11.90 12.02 12.15` (flat on the fifth
probe to lead-in frame 9, then the ramp to the sixth, cut off at 12.15); in the lead-in of captures 2 and 3:
`- 12.40 12.40 12.40 12.40 12.40 12.40 12.52 12.52 12.40 12.40 12.40 12.40 12.40 12.40 12.52`. The scene the two
captures END on is the same (mean luminance 1555.09 against 1555.08 cd/m2, and every hashed input equal but the
exposure and the two pre-exposed targets): only the exposure held from the lead-in differs.

Load 5 (captures of ONE frame: the state at the end of a lead-in), inputs whose hash differs between capture 1
and capture 2: the exposure and what is pre-exposed with it ('scene.colorCopy', 'clouds.screen'), 'env.probeCube'
(317 of 384 rows) and 'env.sh9' (27 of 36 words). Equal: the cloud shadow and coverage maps, the atmosphere's four
tables, the G-buffer, the shadow cascades, every texture and buffer of the ocean. Between captures 2 and 3: nothing.

AFTER A STEPPED SIMULATION the same carrier, smaller (`splashdown-stepped` of the ocean's exact.spec.ts:
`scene=chutes&start=20...&without=atmosphere`, 240 steps of 1/60 s with the loop stopped, frozen, then captured at
once; the same log): the probes completed while the scene moved differ from the probe of the frozen scene, and the
ramp to it runs through the first capture.

| Load | Probe at the first capture (cycles, step) | Capture 1 against 2 | Inputs that differ at the lead-in's end (captures of one frame) |
|---|---|---|---|
| 1, 3 | 21, step 9 and 8 | 103 px (the same 103; single pixels of the sea by one level, three whitecaps by up to 6) | - |
| 4 | 21, step 9 | 841 px by one level (one frame) | 'env.sh9' 27 of 36 words, 'env.probeCube' 1 row |
| 2 | 21, step 5 | 0 px | - |
| 5 | 21, step 5 | 0 px (one frame) | 'env.sh9' 5 of 36 words, 'env.probeCube' 2 rows |
| 6 to 9 | after 100 to 480 more frames | 0 px | - |

(After 64 frames the hashed inputs of capture 1 and capture 2 are equal on every load: the probe has arrived, and
the 103 pixels are what the temporal resolve still holds of the frames before it had.)

## Requested change
The sky's to choose; what a frame-exact capture needs is that the light the probe publishes does not change after
every feature reports idle and the sequences have been restarted. Two ways that would do it:

1. A `resetTemporal()` of the sky: the probe starts a cycle anew, the feature reports busy until that cycle is
   complete, and its probe is published at once (previous = current, no ramp from the probe of before). The core's
   lead-in then repeats until the sky is idle (`EXACT_SETTLE_ROUNDS`), and the capture's light is a function of the
   scene at the capture, as every other feature's state is.
2. Or `isIdle()` false until two consecutive completed probes agree and the ramp between them has ended (`core-7`'s
   suggestion), with what the probe reads from the atmosphere counted as its data.

Must not change: the ramp between completed probes in a running game.

Acceptance: `OCEAN_EXACT_NO_PROBE_WAIT=1 npx playwright test tests/browser/ocean/exact.spec.ts --project=functional`
(the ocean's spec WITHOUT the wait it has had to take on, below) is green on three runs; the image gate's
discarded lead-in is 0 pixels again on the pages frozen from their first frame.

## What the ocean does meanwhile
`tests/browser/ocean/exact.spec.ts` lets the page render, before the first capture of a load and after its other
history, until three consecutive completed probes are the same to the bit (`probeAtRest`: `probe()` and
`readProbeSh()` of the sky's handle), and then asserts its three captures as before. With `OCEAN_EXACT_NO_PROBE_WAIT=1`
it is the spec as it was. When this request is done the wait goes.

With the wait (commit 8412955f; hand-off `ocean` 19.4): exact.spec whole three times in a row, 12 of 12, every
asserted pair 0 px; the wait took 5 or 6 probe cycles before `splashdown`'s first capture on every load (the probe
of before the atmosphere, the first built with it, then three the same).

## The lead's answer to the ocean (2026-12-03, about 20:53Z; noted here by the ocean)
Accepted as the sky's request. Its cure touches `src/render/sky/feature.ts` (`isIdle`, or a `resetTemporal`), which
holds the change that waits for the user: the request is taken up when the user has answered, and the lead has it
on that list. The ocean's wait in exact.spec.ts is accepted as a stated stopgap until then, and
`OCEAN_EXACT_NO_PROBE_WAIT=1` stays as this request's acceptance.
