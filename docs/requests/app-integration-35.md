Status: open
From: cold-start (builder 3)
Owner path: src/app/game.ts (`whileLoading`, behind the title's key: where `site.askTextures` and `vessels.askTextures` are called), src/app/features.ts
Blocking: no for the cold start's targets (the cockpit is not in the title's picture); yes for "a cabin is there when its craft is" - without the call a cabin first appears about a second after the first frame that has its craft in the scene

## Problem

The cockpit no longer builds its cabins at its start (the lead's item of 2026-12-03: the start was one task of
742 ms, the interior's 330 thousand vertices built on the main thread, and 22 pipelines created synchronously).
A layout's cabin is now built in a worker, written to the GPU and baked a step a frame, WHEN A CABIN OF THAT
LAYOUT IS FIRST IN THE SCENE - or when it is asked for ahead. The app asks nowhere, so on the app's page the
cabin's geometry is asked for by the first frame with a craft in it: until it is in (the worker's 0.7 to 1.2 s,
then six frames) nothing of the cabin is drawn (a capsule seen from outside shows no interior through its
windows; a view from the couch shows no cabin) and the cockpit feature is busy (`isIdle()` false; the page's
`busyFeatures()` names it).

## Evidence

docs/handoff/cold-start.md section 16; src/render/cockpit/feature.ts (`askCabin`, `stats().cabin`);
tests/browser/cold-start/cockpitStart.spec.ts (the frames of the cockpit lab from its start: 'building', then
'uploading', then 'ready'; no cabin drawn before 'ready').

## Requested change

Behind the title's key, beside the two `askTextures` calls (game.ts `whileLoading`), ask for the cabins the
flight will show:

```ts
// CockpitFeature.askCabin(layoutId: string): Promise<CockpitModel>   (resolves when the geometry is in; it is
// drawn once stats().cabin is 'ready'; rejects, after one report, when the cabin cannot be built)
for (const id of Object.keys(cockpitLayouts(defs))) void features.cockpit.askCabin(id).catch(() => undefined);
```

(`cockpitLayouts` is exported by '@/render/cockpit'; the library has one layout today. Asking twice costs
nothing.) The transit's gate needs no new word: the cockpit is busy while a cabin that was asked for is on its
way, as it is while its detail maps load. What must not change: nothing asks for a cabin before the title's
first frame (the worker would take a core from the terrain's tiles for a second).

## Beside it, for the app's hand-off: `askTextures` now brings the GEOMETRY (no change of the app is needed)

The vessel and the site features generate nothing at their starts any more (cold-start 96b7325e, 51bd3e31;
docs/handoff/cold-start.md section 18): a part's and a pad's geometry is built in a worker when a craft or a
pad is first in the scene, OR AHEAD BY THE CALLS THE APP ALREADY MAKES behind the title's key -
`features.vessels.askTextures(id)` and `features.site.askTextures(site, pad)` now ask for the geometry and the
maps. A craft is drawn when every part of it is in and a pad when every structure is, never half; both
features are busy (`isIdle()` false) meanwhile, so `gates().models` and the loading row wait as they do for
textures. WHAT A FIRST VIEW WAITS FOR IF THE APP DID NOT ASK (the vehicle lab's pad scene, the stack on its pad,
tests/browser/cold-start/vehicleStart.spec.ts): the craft is whole 693 ms and the pad 323 ms after the first
frame that had them in the scene. The Hangar's turntable is the same case: asked behind the key, its craft is
there; reached sooner than the worker (0.8 s for every presentable vehicle's parts and the home pad, headless),
it turns empty until the craft is whole.
