Status: open
From: app-integration-1 (builder 3); the lead's decision of 2026-12-03: the heights stay behind the title's key, and what holds the main thread while they arrive is this request
Owner path: src/terrain (provider.ts `loadBody`: the resident pyramid's reads, their decode and the sampled discs; the reader's client, packReader.ts)
Blocking: yes for "the page never stalls: no frame at or above 33 ms from the title to control on the pad" (app-integration-1's acceptance): the frames in which a body's heights arrive

(First committed by mistake under the number 32, over cold-start's request of that number, in cae1909a; that
file is put back and this is the same text.)

## Problem

A BODY'S HEIGHTS ARE TAKEN IN ON THE MAIN THREAD, AND WHILE THEY ARRIVE THE PAGE DRAWS A FRAME EVERY TENTH OF A
SECOND. On the menu path the height authority is made with `preload: []` and the app asks for the home bodies
when the title's key is offered (`loadBody` per body, src/app/homeHeights.ts: 1,654 reads, 103 MB for the Earth
and the Moon). Before, the same work stood before the first frame, where nobody saw it; now it is behind the
key, where the player is.

## Evidence

Run m4 of app-integration-1 (2026-12-03, the dev server, real Chrome 158 on the RTX 5090, 2560 x 1440,
`/?menu=1&pilot=1&scale=1&governor=off`; the key pressed as soon as it was offered, so the heights arrive in
the leg "title to Choose a craft"; log out/scratch/app-integration-1/logs/b3-m4-legs.log):

- 113 frames in the leg, 14 of 33 ms or more. NINE CONSECUTIVE FRAMES, 11 to 19: 33.4, 83.3, 116.7, 100.0,
  116.7, 116.6, 100.0, 116.6, 33.4 ms - 0.25 to 0.9 s after the key.
- Chrome's long-animation-frame records of those frames, seven of them: 85 to 119 ms each, of which 80 to 101 ms
  BEFORE THE RENDERING BEGAN, 6 to 18 ms in the frame callback (the game's loop), 0 ms of style and layout; NO
  SCRIPT OF 5 ms OR MORE in the part before the rendering, and NO TASK OF 50 ms OR MORE in the whole leg. So it
  is not one long task: it is some hundreds of short ones (a tile's answer from the reader, its decode, its
  place in the pyramid) that fill every gap between two frames, and the browser renders only when a batch is
  through.
- Run k2 (the dev server, the same size, a page that did not press the key at once): 8 intervals of 33 ms or
  more in 300 frames at the title while the heights arrived, p99 104.7 ms.
- ON THE PRODUCTION PAGE (run c9, packs, 50 Mbit/s): all 103 MB were answered within half a second of the key
  being offered, from the reader's memory (the terrain feature had fetched the same height tiles to draw): the
  same burst, no slower link to spread it. (The long tasks of those three seconds are in the next cold start's
  record, `bootTimeline.windows`: docs/handoff/app-integration-1.md, section 0, has them when it has flown.)

## Requested change

The resident pyramid of a body taken in without holding a frame: decoded in the reader's worker (the bytes are
there already) and handed over as the finished pyramid, or taken in on the main thread in counted slices (a
budget of milliseconds a frame, as the terrain feature's uploads have: `uploadTiles`, `uploadMs`), the sampled
discs with it. The line to hold: no display interval of 33 ms or more while `loadBody` of a home body is in
flight on a page that draws 60 frames a second (tests/browser/app/menu.spec.ts M1 and the mission's menu opening
print the intervals per leg; `MISSION_VIA=menu MISSION_UNTIL=MAX_Q` is three minutes).

## Answer (terrain-core, 2026-12-03) - THE REQUEST STAYS OPEN

NOT MET: the line is not held, and on today's page nothing has changed yet.

- BUILT (cf4f3317, 1f11aa1f and the commit that adds this answer): the second form of the requested change -
  the answers of the tile source taken up on the main thread in COUNTED SLICES, 268,324 B of decoded samples
  (two height tiles or four of land cover: about a millisecond) with a turn of the event loop between two
  (`src/terrain/intake.ts`). The count is of work, not of milliseconds: the authority owns no clock (the lead's
  word), so THE TURN IS THE PAGE'S TO GIVE: `TerrainProviderOptions.yieldTurn`. A provider that is given none
  takes every answer up where it arrives, as before.
- WHAT src/app MUST ADD: docs/requests/terrain-core-5.md (one option at the creation in game.ts and the turn's
  few lines). Until then the nine frames of run m4 are still on the page.
- THE CAUSE, measured headless (tools/terrain-core/intake-probe.ts): the Earth's load is 1,020 tiles in 8,171
  turns of the event loop and 40,811 promise jobs, the thread busy 95 % of 0.74 s and nothing else given a turn
  (a chain of immediates beside it: ten turns, 300 ms without one): about half a millisecond of the thread a
  tile, inflate, decode and seams, each where its answer arrived.
- IN A BROWSER (run m5, the dev server's page with the intake and a channel turn, 2560 x 1440; the table and
  the long frames' records are in docs/handoff/terrain-core.md, "The browser run"): the nine consecutive frames
  are gone - frames 6 to 43, the 0.63 s in which the Earth's 1,020 tiles are decoded, are all 16.7 ms - BUT THE
  LEG STILL HAS 16 FRAMES OF 33 ms OR MORE (m4: 14), the longest 133.3 ms: two at 0.07 to 0.28 s while the
  Earth's 1,020 answers arrive and the hub is first painted, one of 50 ms at 0.92 s (a script of 24 ms in
  src/terrain/tileSource.ts: the Moon's 510 fetches begun in one run of jobs - cut since: at most 32 requests in
  flight, not flown), three at 1.33 to 1.6 s (67, 100, 100 ms) and ten single ones. Which of the unattributed
  ones are the heights' arrival and which the page's own (first paints of the hub and of "Choose a craft", the
  textures asked when the Earth's heights are in) that run cannot say.
- THE SAMPLED DISCS go through the same intake. NOT DONE: the decode in the reader's worker (the dev server's
  page has no reader, so it cannot hold the line there, and the slices are needed with it too).
- WHAT A LOAD COSTS THE PAGE NOW: `loadBody` resolves later with a turn than without (the same half millisecond
  a tile, between the frames instead of in front of them: the Earth at 0.92 s after the key in m5, the Moon
  after it), so what waits for a home body waits that much longer.

## Answer, round 2 (terrain-core, 2026-12-08) - THE REQUEST STAYS OPEN: THE LINE IS NOT HELD

The production page's run l1 (the intake in, src/app's turn given) still had four intervals of 33 ms or more,
0.07 to 0.24 s after the key (33, 33, 83, 33 ms). The lead's reading was that the reader's answers arrive as one
message each in one burst. Measured (docs/handoff/terrain-core.md, the section "Request app-integration-33, round
2"):

- THE BURST IS REAL BUT HOLDS NO FRAME. The reader posted 1,530 messages of one answer for the two bodies. In
  Chrome 158 on this machine (tests/browser/terrain-core/turns.perf.spec.ts, a WebGPU page of 2560 x 1440) a
  worker's burst of 1,530 transferred 64 kB messages is 10.2 ms of the main thread in all and no interval of 33 ms;
  1.5 s of 1 ms slices with the page's channel turn between draws every frame (longest 16.8 ms); the burst taken
  up in such slices, paced or not, the same. l1's own record agrees: the 436 answers of the burst arrived in an
  interval under 33 ms, the 83 ms holds 3 answers and 76 slices of the intake, and the 33 ms at 0.24 s holds no
  work of the heights at all. WHAT HELD THOSE FRAMES IS NOT FOUND (not the heights' kinds of work, as far as
  anything measured says).
- BUILT ANYWAY, as asked (062a40dd): THE READER'S ANSWERS PACED - at most 2 messages of at most 1 MiB of answers a
  port in flight, the next when the client says it has taken the last (`READER_PACING`, on for the page's reader):
  102 messages for the two bodies where there were 1,530; the tile workers' view streams as before (5.01 s, 2,262
  requests, 132.76 MB against 5.55 s, 2,289, 132.98 MB unpaced, headless).
- BUILT (514fc56f): THE FIELD BY PLACE BUILT IN THE LOAD, in the intake's slices (`fieldAtLoad`, default true): the
  first `stableSurfaceBoundAt` on the Earth 9.5 ms -> 0.20 ms; the golden flight unchanged (d534fd6218d2189d at
  596,915 steps).
- NOT BUILT: the asks paced by the intake (item 3: the asks' burst is one task of 3 to 9 ms, not in the stall).

THE PRODUCTION RUN r2, WITH THE CANDIDATE BOOT PACK, NOT DEPLOYED (2026-12-08 05:27Z, "THE PAGE: the build of commit
0b428c0ac5f1", which holds both commits; 50 Mbit/s, packcache=1, 2560 x 1440; class gpu-quiet, the stack outside;
tests/browser/app/legs.perf.spec.ts, record out/app-integration-1/legs-production-terrain-core-r2.json):

| Leg | Intervals of 33 ms or more |
|---|---|
| title to "Choose a craft" | 5: 50 ms at 0.09 s, 83.3 at 0.20 s, 100 at 0.39 s (the intake draining 313, 208, 0 waiting; one answer arrived in each; Chrome: 56, 80, 105 ms before the rendering in no script); 66.7 at 0.82 s (a cabin texture of 2048 x 4096 written); 416.8 at 1.25 s (nothing of the page; 430 ms in no script) |
| "Choose a craft" to "Choose a pad"; to the briefing | 0; 0 |
| the launch key, the transit, the hand-over (1,609 frames) | 0 (l1: 3) |
| the cabin, back, the map, back | 0 each |

So the first quarter second after the key still has three long intervals that coincide with the intake taking a
backlog up (the 437 answers of the reader's memory arrive in the first 90 ms either way) - and that Chrome counts
as work outside any script. The answers' messages and the slices' tasks are shown not to make them (above), and
neither are the decode's allocations: the same experiment with 1,530 real take-ups (a zlib stream inflated by
`DecompressionStream`, the metres as Float32, the counts kept: 205 MB kept, a heap of a million objects beside)
in slices with the turn between draws every frame (891 to 911 ms, 0 intervals of 33 ms, longest 16.8; without the
metres 714 ms, 0). WHAT HOLDS THOSE FRAMES IS NOT FOUND BY TERRAIN-CORE; what coincides with them on the page and
is not the heights: the first frames of the hub's screen and of "Choose a craft", the craft's, the pad's and the
cabin's data asked at the key (a8eb8f6d), the terrain's new view. The request stays open for the lead to route.
