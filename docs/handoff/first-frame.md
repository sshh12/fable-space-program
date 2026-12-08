# first-frame: the first frame waits for its own picture alone - hand-off, kept as a RUNNING STATE

Builder of the round, 2026-12-07 (the machine's clock is UTC). Takes over the uncommitted work of the core round
(docs/handoff/core-round.md) and of the starts round (docs/handoff/starts-round.md), both cut off by the account's
spend limit. The lead's items: (0) the tree typechecks again; (1) the first frame waits for its own picture's
pipelines alone - (a) the core's wait by name, (b) the ocean's near sea begun behind the first frame (request
ocean-21), (c) whether `core.lighting` and `ocean.surface` compile one behind the other; (2) the ocean's start
off the main thread (request ocean-20); (3) fly what is unflown; (4) the map's first frame, `vfx.prepare` on the
pad, the core at warp.

## 0. STATE (read first; the newest line is the truth)

- 2026-12-08, END OF THE FOLLOW-UP: THE LIGHTING'S DEFAULT FORM IS 'loop' FROM 1cd5bacf (the lead's word, on the
  gate below). CHANGES THE BOOT'S TIMELINE: the title's first frame waits for the lighting.
  - GPU job 7 (gpu-quiet, alone on the machine; pages of 517bd7a2; log out/scratch/first-frame/logs/
    j7-quiet-by-form.log, record out/core-round/lightingStart-ff-j7-quiet.json). THE ABSOLUTE NUMBERS, the lighting
    created alone from fresh sources:

    | form | sites of `brdfDirect` | creation alone | pixels moved (image gate) |
    |---|---|---|---|
    | 'sites' (the old default) | 3 | 4,919 / 3,783 ms | - (the references) |
    | 'sun-loop' | 2 | 2,610 / 2,669 ms | not gated |
    | 'loop' (THE DEFAULT) | 1 | 1,886 / 1,911 ms | NONE: 33 of 33 clean (job 6) |
    | 'sites', tables `var<private>` (lab edit) | 3 | 3,222 ms | not gated |
    | 'loop', tables `var<private>` (lab edit) | 1 | 1,819 ms | not gated |

    The far waves' loop made un-unrollable: nothing in any form. The page's own form was 'loop' under
    `VITE_CORE_LIGHTING=loop`: the environment reaches the page's renderer, so job 6's gate ran with 'loop' on.

- 2026-12-08, THE LEAD'S FOLLOW-UP (the lighting's own time; "no pixel moves that the lead has not seen and
  accepted"; NOTHING BECOMES THE DEFAULT: every form behind `RendererOptions.lightingForm` / `corelighting=`).
  - (1) THE 'loop' FORM'S "144 PIXELS" ARE THE LAB'S OWN CAPTION, NOT THE PICTURE. The core round's captures
    (out/screens/core-round/start-<view>-{sites-1,loop-2}.png, 54fc4b81) differ in one box, x 642-681, y 14-25,
    the same in all three views: the page's text line that names the form ("lighting 'sites'" against
    "lighting 'loop'"; crops with the pixels marked: out/screens/first-frame/loop-form/, and
    loop-form-diff.json - 192 pixels by any level, 144 of them by the harness's threshold). Not one rendered pixel
    of the three views differs. WHY: the 'loop' form sums the same products (`brdfDirect(s, l) * e * k`) in the
    same order (sun, ambient, planetshine 0 and 1, local lights) - one call site instead of three, no other
    arithmetic. The image gate is the judge over every view (below).
  - (2) THE SITES: 'sites' calls `brdfDirect` - whose switch holds `brdfWaterDirect` - at THREE sites (the sun;
    the planetshine's loop of two; the local lights' loop); 'loop' at one; the new form 'sun-loop' (fe2f0d91) at
    two: the sun's site and the ambient term token for token as 'sites' (unit case), the other lights at one.
    The water's far-wave sum (`WATER_FAR_A/B`, a loop of a constant bound, two chart passes) is in the code each
    site inlines.
  - GPU job 5 (class gpu; pages of bf187433, which holds fe2f0d91; log out/scratch/first-frame/logs/j5-by-form.log,
    record out/core-round/lightingStart-ff-j5.json). THE MACHINE WAS LOADED (the 'sites' form took 12.2 s here,
    3.7 to 4.6 s on the runs before): ONLY THE RATIOS INSIDE THE RUN COUNT. The lighting created alone from fresh
    sources: 'sites' (3 sites) 12,201 / 12,362 ms; 'sun-loop' (2) 9,985 / 8,943 ms (about 0.77 of 'sites');
    'loop' (1) 5,262 / 5,801 ms (about 0.45; 0.52 on the core round's quiet run, 2.4 of 4.6 s).
  - (3) THE CONSTANT TABLES: `WATER_FAR_A`, `WATER_FAR_B`, `WATER_BODY` as `var<private>` instead of `const` (the
    same values, no arithmetic changed; lab text edits only): 'sites' 10,300 ms (-16 %), 'sun-loop' 7,970 (-15 %),
    'loop' 5,761 (none) - one sample each, inside the +-10 % that two repeats of one source differ by. The far
    waves' loop made un-unrollable (a bound the compiler cannot know): no gain in any form (13,283 / 8,791 / 5,973);
    both edits together: 11,936 / 8,148 / 5,946. VERDICT: the tables are not where the time goes; the number of
    inlined sites is. A binding for the tables (a buffer the ocean would publish and the lighting's layout would
    take: a scene-bindings change of the core and a resource of the ocean) is not worth its change on these numbers.
  - THE FASTEST FORM THAT CAN BE DEFENDED: 'loop' (same products, same order, one site).
  - GPU job 6, THE IMAGE GATE WITH 'loop' ON (gpu-shared, compare only, `VITE_CORE_LIGHTING=loop`; pages of 500f41de;
    log out/scratch/first-frame/logs/j6-gate-loop.log, pictures out/screens/first-frame/baselines-loop): 33 OF 33
    COMPARE CLEAN - 28 exact checkpoints at 0 pixels, the five compared within a tolerance within it
    (`lunar-touchdown` mean 0.0076 of 0.0200; `sweep-hud-leo`, `sweep-map-translunar`, `sweep-lunar-orbit` max 0;
    `sweep-app-pad` max 18 on 0.001 %, as with 'sites'). The gate prints no line that names the form: GPU job 7
    (gpu-quiet, the same environment) holds the lab page's own form to `VITE_CORE_LIGHTING`.

- 2026-12-07, step 4 (this commit). EVERY ITEM OF 0 TO 3 IS BUILT AND FLOWN; ITEM 4 IS READ, NOT BUILT.
  - FLOWN, GPU job 4 (class gpu; pages of 7fb96127; log out/scratch/first-frame/logs/j4-exact-starts.log): 7 PASSED.
    - tests/browser/ocean/exact.spec.ts 4 OF 4 (three captures on each of three loads and another history: every
      asserted pair 0 px - 12 loads in all). The pages with every package, reported and not asserted (request
      ocean-12), are what the ocean's hand-off last recorded: near-sea-stepped capture 1 against 2 13,922 px by up
      to 8 on each load, splashdown-stepped the same 2 px (743,155)/(743,156) by one level.
    - featureStarts.perf.spec.ts STARTS=vfx,map,ocean (records out/cold-start/featureStarts-{vfx,map,ocean}-ff.json;
      "before" = the starts round's of 2026-12-03):
      - THE EFFECTS (09de34da): their start 28 ms, 26 pipelines asynchronous and none synchronous (before: 26
        synchronous); the display no longer stands after the starts (before: 929 ms with the GPU process in
        pipeline creation); its longest stand 244 ms is the lab's own `createLabApp` task (230 ms, before as after);
        idle at 1,099 ms (1,910).
      - THE MAP (f3c7bc31): start 2 ms, 4 pipelines asynchronous (before: synchronous), built from the cache in 0.1
        ms; no task of 50 ms after the starts. NOT A PROOF FOR THE ATLAS: the lab awaits the creations before its
        first frame and the record's window ends at idle, so the first frame's atlas is outside it (item 4).
      - THE OCEAN (ce0be86e): its start 20 ms where it was 624 ms, the 706 ms task gone (the page's longest task now
        the lab's own 103 ms); the one module and asynchronous pipeline in the start's window are the core's
        lighting, begun again when `brdf_water` is registered. BUT THE PAGE IS IDLE LATER: 10,465 ms where it was
        6,671 ms - the near sea's surface (about 8 s to create) now begins behind the first frame. On the menu
        path that moves the title's key unless the host begins the sea with the starts AND waits by name (request
        app-integration-38 has both calls and the trade).

- 2026-12-07, step 3.
  - ITEM 1(c) ANSWERED, GPU job 2 (class gpu; pages of 0e5f87bf; log out/scratch/first-frame/logs/j2-together.log,
    record out/core-round/lightingStart-ff-j2.json): `core.lighting` AND `ocean.surface` COMPILE SIDE BY SIDE, ON
    TWO THREADS OF THE GPU PROCESS (Dawn's `CreatePipelineAsyncEvent::InitializeImpl` of the two overlap; alone,
    one after the other, every creation ran on one thread), NOT ONE BEHIND THE OTHER: EACH IS THAT SLOW ALONE.
    From sources the device has not seen: the lighting alone 3,650 and 4,281 ms (131,976 characters), the
    surface alone 7,851 and 8,120 ms (199,426 characters); begun in the same turn lighting 4,790 + surface 9,669
    ms, and surface 7,866 + lighting 3,818 ms (some contention in one pair of two, none in the other). So the
    order of beginning does not matter; what matters is not to wait for the surface (ce0be86e). THE LIGHTING'S
    OWN TIME IS NOT CUT IN THIS ROUND: the one candidate on hand, the 'loop' form (2.4 s), moves 144 pixels in
    each view; its cost is the water's BRDF inside it (4.6 s with it, 0.41 s without: the core round's job 1).
    A candidate for a later round, judged by the image gate: the deferred lighting split by material into two
    pipelines (they would compile side by side).
  - IMAGE GATE (GPU job 3, gpu-shared, compare only; pages of d37618bc, which holds ce0be86e, 023439b4, 0e5f87bf;
    log out/scratch/first-frame/logs/j3-image-gate.log, pictures out/screens/first-frame/baselines): 28 OF 33 CLEAN
    - 26 exact checkpoints at 0 pixels (every sea view among them), `lunar-touchdown` and `sweep-app-pad` within
    their tolerance. FIVE DIFFER, NONE BY THIS ROUND: `sweep-hud-leo` (1,147 pixels), `sweep-separation-debris`
    (1,137), `sweep-rails-warp` (1,146), and the tolerance views `sweep-map-translunar` and `sweep-lunar-orbit`
    (0.12 % each) - the same on every load, and in every diff picture ONLY THE TWO LINES OF THE HUD'S ORBIT PANEL
    (the apoapsis and periapsis readouts, upper left) moved sideways. Cause: commit 3fd395fb (trailer-upstream B36,
    after ce0be86e) widened that panel's apsis column (`.hud .orbit .apsis .sub` min-width 4.2em -> 6.6em in
    src/ui/hud/hudStyles.ts). The five are the lead's to re-record for that commit; nothing of the render core or
    the ocean is in them.
  - ITEM 4, NOT BUILT IN THIS ROUND (read only):
    - THE MAP'S FIRST FRAME (147 ms, 117 of it `GlyphAtlas`'s `draw`): the atlas is painted lazily by the first
      frame that lays out a label (`MapController` -> `textMetrics` -> `OverlayRenderer.atlasFor(k)`), with Canvas
      2D, twice (fill, then fill and a 3.2 px halo stroke) for 103 characters of Bahnschrift 600 (a system font),
      then read back. Its pixel scale `k * uiScale(css size)` is known only in a frame. Two ways, both needing the
      frame to draw without labels until the atlas is in (the feature busy meanwhile): paint it in a worker's
      OffscreenCanvas (a system font is there too; pixels to be proven equal by the map's checkpoints), or paint it
      in tasks of a few characters into the same canvases. The earlier "after" record of the starts round
      (out/cold-start/featureStarts-map-after.json) shows no task of 50 ms after the map's start, but its window
      ends at idle, which the map reaches before its first drawn frame: it does not show the atlas.
    - `vfx.prepare` 3.8 ms in prelaunch's slowest frame and THE CORE'S PART OF `render` AT WARP (request
      app-integration-28): not begun. The mission record (out/mission/browser-mission-menu-m2.json) has no
      breakdown of those frames; they need a profiled flight.
    - `createShaderLibrary` IS exported from '@/render/core' (c4122663, the core round): nothing to do.

- 2026-12-07, step 2 (the commits after ce0be86e).
  - FLOWN, GPU job 1 (class gpu; pages of 2f7c018d, which holds ce0be86e; log
    out/scratch/first-frame/logs/j1-ocean-ahead-budget.log): 3 PASSED. tests/browser/ocean/ahead.perf.spec.ts
    both: nothing created after the page settled, nothing of the ocean's in a frame, every pipeline of the
    ocean asynchronous first; the longest display interval from the cut on 16.9 ms (ocean lab) and 16.7 ms
    (integration lab), the near field active after the cut (549 / 542 patches). The ocean's GPU budget at
    1440p (ocean.perf.spec.ts): splashdown near pass p50 0.705 ms (ceiling 0.73), its ocean 0.799 (0.9); coast
    near pass 0.892 (0.94), its ocean 0.986 (1.03); LEO 0.000. In the ocean lab the near sea was begun at
    3,024 ms (behind the first frame) and its 13 pipelines built at 8,269 ms.
  - ITEM 1(a), THE CORE'S WAIT BY NAME (committed in step 2; unit-tested, NOT FLOWN): `renderer.warm({ first })`
    and `CoreShaderLibrary.warmedOnly(named)` (the predecessor's, kept and given its three cases in
    tests/unit/render-core/shaderLibrary.test.ts). THE APP MUST MAKE THE CALL: request app-integration-<n>.
  - ITEM 1(c): the lab's `__start.together(names)` and the spec's test "each alone and both begun together"
    (lightingStart.perf.spec.ts) with the GPU process's thread of every creation; the ocean's
    `debug.surfaceProbe()`. NOT RUN YET.
  - FOUND IN THE CORE ROUND'S OWN JOB 1 (it ran on 54fc4b81, after its builder was cut off; log
    out/scratch/core-round/logs/j1-lightingStart.log): the lighting alone from a fresh source 4.6 s, with the
    water's BRDF taken out of it 0.41 s (direct term out: 1.49 s; ambient out: 3.17 s; the land's and the
    regolith's out: 4.59 s); the 'loop' form 2.4 s, BUT IT MOVES 144 PIXELS (largest difference 228 levels) in
    each of three views: not a candidate under "no pixel moves". The compiler is DXC (Chrome 158, D3D12).

- 2026-12-07, step 1 (ce0be86e).
  - ITEM 0: the predecessors' diffs are saved under out/scratch/first-frame/ (`core-uncommitted.diff`,
    `ocean-uncommitted.diff`, the WIP copies `*.wip.ts`, the three new files). The tree typechecks
    (`npx tsc --noEmit -p tsconfig.json`: 0 errors).
  - ITEM 1(b) + ITEM 2, THE OCEAN (this commit; unit-tested, type-checked, NOT FLOWN):
    - `init` builds NO TABLE and begins NO PIPELINE. `brdf_water` is registered in it as before, from two numbers
      that need no table: the roughness field's mean RECORDED in the definition (`roughnessFieldMean` of
      data/defs/render/earth.ocean.json; tests/unit/ocean/tables.test.ts holds it to `fieldMean` to the bit) and
      the long-wave layer's slope variance (`longSlopeVariance`, the layer's own number to the bit). Adding the
      field MOVES THE DEFINITIONS' HASH (`hashLibrary` covers the bodies with their ocean's render file): a
      client and a server must be of commits on the same side of this one.
    - THE NEAR SEA (every pipeline of the package and its tables: the four cascades, the long-wave layer, the foam's
      lace) IS BEGUN in a task after the first frame the feature prepares (outside any frame), or earlier when the
      host asks (`OceanFeature.beginNearSea()`; before `init` it is begun at the end of `init`, and the host's
      `renderer.warm()` then waits for its pipelines as before). THE TABLES ARE BUILT IN A WORKER
      (src/render/ocean/tables.ts, tablesWorker.ts: the same functions, the same arguments, the tables to the bit,
      handed over without a copy); the page uploads them a body a task, the lace's two largest levels a task each.
    - Until the near sea is in, a frame draws the far form (the near field published inactive) and the feature is
      busy (`isIdle()`), as it was while its pipelines were being created.
    - THE BOOT'S TIMELINE CHANGES WITH THIS COMMIT: the ocean's start is no longer a task of 539 to 706 ms and the
      host's `renderer.warm()` no longer waits for `ocean.surface` (nothing of the app changes).
  - ITEM 1(a), THE CORE'S WAIT BY NAME: the predecessor's `warmedOnly` and `renderer.warm({ first })` are IN THE
    WORKING TREE, NOT COMMITTED, under review (src/render/core/renderer.ts, shaders/library.ts).
  - NOT RUN: every browser run of the round.

## 1. API of the round (exact)

- `OceanFeature.beginNearSea(): void`.
- src/render/ocean/tables.ts: `OceanTablesRequest`, `OceanTables`, `OceanTablesAnswer`,
  `buildOceanTables(request): OceanTables`, `tablesTransfer(tables): ArrayBuffer[]`.
- src/render/ocean/cascades.ts: `layerLengths(t): number[]`, `longSlopeVariance(t): number`.
- src/render/ocean/spectrum.ts: `longWaveSlopeVariance(length, params, seed, swellSlopeVariance): number`.
- `OceanTunables.roughnessFieldMean` (the definition's `roughnessFieldMean`, required).
- `OceanFft.setSpectra(cascades)`, `OceanFoamMap.setSpectrum(cascades)` (the constructors no longer take the
  cascades).

## 2. How to run

```
npx tsc --noEmit -p tsconfig.json
node tools/dev/heavy.mjs --class=cpu -- npx vitest run tests/unit/ocean tests/unit/render-core tools/dev/boundaries.test.ts
```
