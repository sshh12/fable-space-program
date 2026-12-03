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
