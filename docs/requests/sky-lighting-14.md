Status: open
From: app-integration-1 (builder 5; the lead's item 1 of 2026-12-07, the cold start re-flown in gpu-quiet)
Owner path: src/render/sky (flare.ts: the flare's profile normalisation, run by the feature's `prepare`; feature.ts and flare.ts are HELD for the user: the cure in the working tree is the user's to land)
Blocking: yes for "the page never stalls from the title" (one display interval of 480 to 543 ms at the title's first frame, every cold start); T1 is met with it (the first frame would be about 0.47 s earlier without it)

## Problem

THE TITLE'S FIRST FRAME SPENDS 465 TO 483 ms IN `sky.prepare`, in every cold start on the production page
(tests/browser/app/coldstart.spec.ts, `slowestOfTheFirstFrames`; run c17, class gpu-quiet, "THE PAGE: the build of
commit bccb9237169a", the candidate boot pack, 50 Mbit/s; six runs; log
out/scratch/app-integration-1/logs/b5-c17-coldstart-quiet.log, records
out/app-integration-1/coldstart-packcache-1-*-c17*.json):

| Run | Frame 0's function | `sky.prepare` | `terrain.prepare` | `atmosphere.prepare` |
|---|---|---|---|---|
| c17a1 | 499.0 ms | 482.6 | 5.4 | 1.0 |
| c17b1 | 482.1 ms | 465.2 | 5.7 | 1.2 |
| c17a2 | 489.2 ms | 470.4 | 5.9 | 1.2 |
| c17b2 | 486.7 ms | 471.6 | 4.8 | 1.0 |
| c17a3 | 496.1 ms | 477.6 | 6.2 | 1.3 |

(Frame 1 is 7 to 15 ms; run c16 on the page of 517bd7a2 the same: a task of 467 to 517 ms between the end of the
pipelines' wait and the first frame's stamp.) The display's interval at the first frame is 504 to 543 ms.

Read with HEAD's src/render/sky/flare.ts: the flare's profiles are normalised by numeric integrals over the sphere
outside the solar disc (6,000 terms each), at once, in the frame that first knows the sun's apparent radius - the
first frame - and again whenever it drifts by more than 0.1 % (B06 of docs/qa/v2/trailer-platform-feedback.md: "617
ms at the Moon's arrival", request app-integration-20). The working tree holds the cure, uncommitted and held for
the user: the same terms in slices (`FlareNormalisationJob`, tests/unit/sky/flareNormaliser.test.ts,
tests/browser/sky/flareNormaliser.spec.ts).

ALSO, NOT YET PROVEN TO BE THE SKY'S: an interval of 416 to 487 ms about 1.3 s after Play in every one of the 12
quiet cold starts of runs c16 and c17 (the terrain's legs run r2 had it at 1.25 s after the title's key: "nothing of
the page"). A traced run of the legs (LEGS_TRACE=1) is the app's next step; this request is amended with its answer.

## Requested change

The normalisation off the first frame: the held cure landed (the user's word), or the first frame drawn with the
flare's normalisation of the previous radius / none until the job has run. The app re-flies the cold start in
gpu-quiet and reads `slowestOfTheFirstFrames`.

## Amended 2026-12-08 by app-integration-1 (builder 6): B24 IS THIS SAME NORMALISATION, AT THE FIRST EXTERIOR VIEW TOO

THE COLD START ON 2ae6d958 (run b6c1, gpu-quiet, three runs; log out/scratch/app-integration-1/logs/
b6-c1-coldstart-quiet.log): frame 0's function 473.7 / 457.8 / 459.9 ms, `sky.prepare` 459.5 / 443.3 / 444.6 ms -
unchanged in kind.

B24 OF THE TRAILER EFFORT ("first-use hitches of 450 to 550 ms at the first exterior view or the first Sun in frame",
request app-integration-37), FLOWN: tests/browser/app/firstViews.perf.spec.ts, the direct path begun in the cabin
(`?scenario=lunar-direct&view=cockpit`), the session's first switch to the chase view, traced (run f1, class gpu, the
dev server, PAGES OF 681f6ba4; log b6-f1-firstviews-traced.log; trace out/scratch/app-integration-1/traces/
firstviews-f1-1.json): ONE INTERVAL OF 483.3 ms 0.74 s after the switch, behind a frame function of 494.6 ms of which
`sky.prepare` 486.5 ms (the trace: one FireAnimationFrame of 494.8 ms on the renderer's main thread, the GPU process
idle beside it). HEAD's src/render/sky/feature.ts `prepareFlare` returns at once for `camera.kind === 'interior'`:
a flight begun in the cabin never normalises the flare until its FIRST EXTERIOR FRAME WITH THE SUN NEAR ENOUGH TO
LIGHT THE LENS (`hoodTransmission > 0`) - which is the trailer's "first exterior view" and its "first Sun in frame"
alike. The map and the way back from it: 0 intervals of 33 ms. On the menu path the title's frame 0 has already paid
it (above), and the production page's first switches - chase to cabin, back, the map - had none (runs l3 and l3t).

SO THE HELD CURE (the normalisation in slices, `FlareNormalisationJob`) IS B24'S CURE AS WELL; nothing else stands at
a first switch of view. Whatever form lands, it must hold for a first normalisation that falls in flight (the first
exterior frame after a cabin start), not only at the title.
