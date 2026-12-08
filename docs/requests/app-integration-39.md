Status: BUILT, NOT FLOWN BY app-integration-1 (builder 6, 2026-12-08; the commit whose subject begins "app-integration-1: (builder 6) request app-integration-39"): src/app/game.ts publishes `window.__features` (declared in src/app/testHooks.ts as `Readonly<Record<string, RenderFeature>>`, frozen) right after `createGameFeatures`, ONLY when the page's address has `coredebug=1`: the objects of `features.list` by `f.id`, the same objects passed to `timedFeature` (the core still holds the wrappers; registration order, timings and every feature's behaviour unchanged; without the switch nothing is published). `__features['sky'].parts.probe = false` is then the sky's own switch. The measure's next flight is its proof.
From: picture-stability (round 2, the render core's measure of single-frame blinks; docs/handoff/picture-stability.md)
Owner path: src/app/game.ts (the registration of the render features: `renderer.addFeature(timedFeature(f, ...))`)
Blocking: no for the game; yes for the measure's experiments on the sky (request core-12, B10: the probe and the far bodies' images)

## Problem

The measure of single-frame blinks (tests/browser/render-core/pictureStability.spec.ts, the game's page with
`coredebug=1`) switches the frame's stages off one at a time to find which one makes a blink: the bloom, the
resolve's history, the bloom's history, the jitter (the core's handle `globalThis.__core`). The sky's own switches
cannot be reached from the game's page: the sky feature has them (`SkyFeature.parts`: `stars`, `milkyWay`, `sun`,
`impostors`, `probe`, `flare`, src/render/sky/feature.ts; the labs flip them for their A/B readbacks), but the app
registers every feature wrapped for its timings (src/app/featureTiming.ts `timedFeature`), and the wrapper carries
the contract's members only (`MEMBERS`: the hooks, `id`, `order`, `quality`, `requires`, `init`, `isIdle`,
`dispose`, `resetTemporal`). Nothing the page can reach holds the feature object itself. Round 1 needed exactly this
for B10 (the crescent Moon's glow ball on 2 of 8 jitter phases): the probe's 12-frame cycle and the far bodies'
images could not be switched off, and the jitter-frozen run had to stand in for the probe's experiment.

## Evidence

- src/app/game.ts:725 `await renderer.addFeature(timedFeature(f, timings.hook, { order: rankedOrder(f.order, features.list.indexOf(f)) }))`:
  the core holds the wrapper; `__app.features()` gives ids and packages only.
- src/app/featureTiming.ts `MEMBERS`: `parts` (and every other member that is not the contract's) is absent from
  the wrapper by design (it stands in for the contract, request core-5).
- docs/handoff/picture-stability.md, ROUND 1 step 3: "The sky's probe and far-body images have no switch a page
  reaches (the app wraps its features for its timings, src/app/featureTiming.ts): the jitter-frozen run settles
  the probe."

## Requested change

A debug handle behind `coredebug=1` (the page's address, as the core's own `__core`): the app publishes the
FEATURE OBJECTS IT REGISTERED, unwrapped, by id, e.g.

    globalThis.__features: Readonly<Record<string, RenderFeature>>   // the objects of features.list, keyed by f.id

set where game.ts registers them (the same objects it passes to `timedFeature`, not the wrappers), only when the
page's address has `coredebug=1`. With it the measure does `__features['sky'].parts.probe = false` (and the far
bodies' images, the flare) between two captures on one page.

What must NOT change: nothing without `coredebug=1` (no global, no object kept alive, no cost); the wrapper, the
timings and the registration order stay as they are (the core still holds the wrappers); no feature's behaviour
changes by being published. The game never reads the handle.
