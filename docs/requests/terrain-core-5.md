Status: open
From: terrain-core (the cure of request app-integration-33; the lead's word of 2026-12-03: THE YIELD IS INJECTED - the height authority owns no clock, a host that draws frames hands its turn in)
Owner path: src/app/game.ts (the one creation of the height authority, `createTerrainProvider(defs, deps.delivery.source, ...)`, line 325 at this writing)
Blocking: yes for app-integration-33's line ("no display interval of 33 ms or more while `loadBody` of a home body is in flight"): until the page passes a turn, the authority takes every answer up where it arrives, exactly as before, and the nine frames of run m4 are still there

## Problem

The cure of app-integration-33 is in the height authority (`src/terrain/intake.ts`): what the tile source answers
is taken up in slices of 268,324 B of decoded samples (two height tiles or four of land cover: about a millisecond
of the thread) with a turn of the event loop between two slices. The turn is not the authority's to take: it runs
headless and deterministic in the golden flight and on the server and owns no clock, no timer and no channel
(tools/dev/boundaries.test.ts). So the turn is an OPTION, `TerrainProviderOptions.yieldTurn`, and a provider that
is given none has no intake at all. The page gives none today.

## Requested change

ONE OPTION AT THE ONE CREATION, and the turn it names (a few lines beside it or in src/app/delivery.ts, where the
page's clocks live):

```ts
/**
 * A turn of the page's event loop for the height authority's intake: a message posted to a channel of its own.
 * A task of the posted-message queue, which the browser runs in the order of posting with everything else (a
 * frame that was due when a slice ended is drawn first); no clamp to 4 ms as a nested timer has, no pause in a
 * hidden page.
 */
function taskTurn(): () => Promise<void> {
  const { port1, port2 } = new MessageChannel();
  const due: (() => void)[] = [];
  port1.onmessage = () => due.shift()?.();
  return () =>
    new Promise<void>((resolve) => {
      due.push(resolve);
      port2.postMessage(0);
    });
}

const terrainMade = createTerrainProvider(defs, deps.delivery.source, { ...(deps.menu ? { preload: [] } : {}), yieldTurn: taskTurn() })
```

(`scheduler.postTask` or another real task boundary serves as well. NOT a promise job - `Promise.resolve()`,
`queueMicrotask` - and not `scheduler.yield()` alone if its continuation outranks the frame: a burst of
continuations never lets a frame through, which is the fault being cured. The contract is in the option's
comment: it resolves in a LATER TASK.) The slice's size is the authority's default; `intakeSliceBytes` beside
`yieldTurn` changes it, should a measured page want another.

Both paths of the page (the menu and `?scenario=`) may pass it: on the URL's path the home bodies load behind the
loading screen, where the turn costs nothing that shows. The tile workers (src/render/terrain/tileWorker.ts) draw
no frames and need none.

WHAT THE PAGE CAN READ: `terrain.diagnostics().intake` (null without a turn): the slices so far, the tiles and
bytes taken up, the most one slice took (never above 268,324 B), and what waits now. `loadBody`'s promise still
resolves when the body answers; with the turn it resolves LATER than before (the same work of the thread, about
half a millisecond a tile, now between the frames instead of in front of them), so what waits for a home body
(the turntable's display craft, `releaseHeld` of the Milky Way's faces) waits that much longer.

## Evidence

- Headless, before the cut (tools/terrain-core/intake-probe.ts over data/tiles, a source that answers at once):
  `loadBody('earth')` is 1,020 tiles in 8,171 turns of the event loop and 40,811 promise jobs, the thread busy 705
  of 742 ms, and a chain of immediates beside the load got ten turns (the longest wait 300 to 328 ms, 510 tiles
  resident between two). With a turn given and the stated slice the chain has 8,375 to 9,597 turns, sees at
  most 4 tiles between two and waits 4.4 to 8.5 ms at the longest (the call's own 1,020 asks).
- The unit proof in counts: tests/unit/terrain-core/intake.test.ts (a recording turn: at most 268,324 B between
  two turns, the number of turns what the load's size says, the same bits as without an intake on the baked
  Earth and Moon).
- In a browser: docs/handoff/terrain-core.md, the section of request app-integration-33, has the run and what it
  was flown on.

## Acceptance

`MISSION_VIA=menu MISSION_UNTIL=MAX_Q node tools/dev/heavy.mjs --class=gpu -- npx playwright test
--project=mission` (run m4 again): the leg "title to Choose a craft" has no run of consecutive frames of 33 ms or
more 0.25 to 0.9 s after the key, and `window.__app` (or the page's report) shows `diagnostics().intake` not
null with `longestSliceBytes` at most 268,324.
