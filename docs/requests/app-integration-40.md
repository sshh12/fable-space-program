Status: BUILT (app-integration-1, builder 6, a7886783: src/app/features.ts by the lines below, `GIANT_MAPS_URL = '/defs'`, `giants` in `GameFeatures`; tests/unit/app/startStages.test.ts knows its sources: a second-stage package that registers no chunk of the first stage). THE COLD START WITH IT (run q5, gpu-quiet, the production page of e5cc421e, three runs): the feature starts behind the first frame (5.54 -> 5.62 s: 15 shader modules, 2 synchronous and 15 asynchronous pipelines, no long task); T1 5.57 / 5.58 / 5.64 s at 11.98 MB, the first frame still waiting for core.lighting, no giants' pipeline among the slowest or the last: THE TITLE'S WAIT DID NOT MOVE; T2 22.25 to 22.99 s. The image gate (compare only): see the hand-off.
From: planet-render (round 1, 2026-12-08)
Owner path: src/app/features.ts (the game's features)
Blocking: no for the round (the feature is proven in its lab and in the integrated lab, labs/integration); yes for the giants in the game: without it no deck and no ring is drawn there, and a giant larger than the sky's far image (over 32 px) is drawn by nothing

## Problem
The giants feature (src/render/giants: the cloud decks of the bodies without a surface, in the G-buffer, and
Saturn's rings; ARCHITECTURE 18.6 as amended on 2026-12-08) is not registered by the app. Its shells are the
atmosphere feature's, which the app registers already (they draw from the giants' render.atmosphere sections,
data/defs/render/<giant>.atmosphere.json).

## Evidence
src/app/features.ts `createGameFeatures` (lines 89-113 on 954391ca): no `createGiantsFeature`. The feature in the
integrated lab: labs/integration/features.ts (its adapter `giants`); its hand-off docs/handoff/planet-render.md.

## Requested change
In src/app/features.ts:

```ts
import { createGiantsFeature, type GiantsFeature } from '@/render/giants';
...
  const terrain = createTerrainFeature(...);
  const giants = createGiantsFeature({ mapsUrl: GIANT_MAPS_URL });
...
  const entries: [string, RenderFeature][] = [
    ['terrain', terrain],
    ['giants', giants],
    ['vehicle', vessels],
    ...
```

and `giants` in `GameFeatures` beside `terrain` if the app wants its `status()` (a loading screen's count: a
giant's state is 'loading' / 'uploading' / 'ready' / 'error'; `isIdle()` is false while a frame giant's map
streams in). `GIANT_MAPS_URL` is the base under which `render/<path>` of the maps' descriptors is served: '/defs'
once the page server and the build serve the binary files of data/defs/render (request lead-19, part 3); until
then the game has no URL at which the maps are, and the feature says so (an error per giant: the deck is not drawn
without its map). The feature costs nothing while no body without a surface is a frame body (none of the home
system's frames), and loads a giant's map (4096 x 2048: 32 MB, 44.7 MB with its mips) only when the giant first
is a frame body, under the frame's upload budget (RENDER_API 10.1, `takeUploadBytes`).
