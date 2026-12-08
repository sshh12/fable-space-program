# Hand-off: terrain-core

The single height authority of the engine (`src/terrain`): tile sources, a deterministic decoded-tile cache,
the coverage-blended data height, procedural amplification (Earth land cover, lunar regolith with craters and
rocks), launch-pad flattening, the lazy collision surface, rocks, and the tile baker for the renderer's
workers. Headless, deterministic, worker-safe; `npx vitest run tools/dev/boundaries.test.ts` is green.

Status at hand-off (after the review round and the 2026-11-10 crash recovery): all 85 tests pass (12 files), including the
real-data suites on the baked Moon and Earth tile sets (with the bakes' new `sourceCoverage` and Earth
`landcover` layers). **Not met: the tile-bake budget of 12 ms at render levels 13 and deeper** (section 5:
on a quiet machine 6.4-9.0 ms at levels 6-10, 13.3-19.3 ms at 13-20; the reviewed version took 31-76 ms under
load). The texture change at coverage margins is fixed: the effective level now keys on the manifest's
`sourceCoverage` (section 1, request terrain-core-1), measured texture in every margin 0.99-1.05 of the parent
level's. Where a level's source is coarser than its posting (Moon level 9 SLDEM, Earth's regional sea floor)
the surface inside the source area is smoother than outside: a data-description issue, request terrain-core-4.

## 1. Public API

Import from `src/terrain` (index.ts). The Node-only tile source is imported by path:
`import { createFsTileSource } from '<repo>/src/terrain/fsTileSource'` (never from browser code).

```ts
createTerrainProvider(defs: DefLibrary, tileSource: TileSource, opts?: TerrainProviderOptions): Promise<TerrainAuthority>

interface TerrainProviderOptions {
  cacheBytes?: number;            // decoded-tile cache budget (resident pyramid + pins + LRU), default 384 MiB
  collisionCacheTiles?: number;   // collision memo capacity in max-level tiles (21 KB each), default 1024
  bodies?: readonly string[];     // default: every body with a terrain definition
  residentLevel?: number;         // pyramid levels 0..n loaded at creation and pinned forever; default manifest.residentHeightLevel
}

type TerrainAuthority = TerrainProvider & RockField & TerrainBaker & {
  diagnostics(): TerrainDiagnostics;
  cachedTiles(): string[];                // sorted "tileset/layer/face/level/x/y" ('*' = in flight): determinism checks
  heightParts(bodyId: string, dir: Vec3, lambdaMin: number): HeightParts;  // { data, amplification, height, complete }
  readonly bodyIds: readonly string[];
};

interface TerrainDiagnostics {
  vertexEvaluations: Record<string, number>;   // collision vertices evaluated so far
  collisionTiles: Record<string, number>;      // collision memo tiles held
  collisionMemoBytes: Record<string, number>;  // memo slab bytes (0 until ensureLoaded / prewarmCollision / a query)
  prewarmWork: Record<string, number>;         // prewarm bookkeeping units (vertex slots scanned or sorted, tiles visited)
  prewarm: Record<string, { radius: number; clamped: boolean } | null>;  // current prewarm job
  seamWrites: Record<string, number>;          // shared height samples rewritten by seam reconciliation
  cache: { tiles; resident; pending; bytes; budget };
}

interface TerrainBaker {
  prepareTile(bodyId: string, key: TileKey, slot?: string): Promise<void>;   // pins under `slot` (default "bake"), replacing that slot's pin
  bakeGeometry(bodyId: string, key: TileKey): GeometryBake;                  // { heights: Float32Array(65*65), hMin, hMax, complete }
  bakeNormalMaterial(bodyId: string, key: TileKey): NormalMaterialBake;      // { rgba: Uint8Array(256*256*4), slopeScale, complete }
  bakeTile(bodyId: string, key: TileKey): { geometry: GeometryBake; normalMaterial: NormalMaterialBake };  // both; bit-identical to the two calls
  tileBounds(bodyId: string, key: TileKey): { hMin: number; hMax: number };  // conservative, from resident data, without baking
}

createFetchTileSource(baseUrl: string): TileSource      // "/tiles": {baseUrl}/{tileset}/manifest.json, .../{layer}/{face}/{level}/{x}/{y}.{ext}?v={contentHash}
createFsTileSource(rootDir: string): TileSource         // node only (src/terrain/fsTileSource.ts), rootDir = <repo>/data/tiles;
                                                        // at most MAX_OPEN_READS (64) files open at once (FIFO queue; no EMFILE)
```

Also exported: `GEOMETRY_GRID` (65), `GEOMETRY_QUADS` (64), `GEOMETRY_BAND_DIVISOR` (32), `NORMAL_BAND_DIVISOR`
(128), `NORMAL_MAP_SIZE` (256), `AO_GAIN`, `vertexFaceCoord(x, i, level)` (face coordinate of vertex i of tile
column x: the exact vertex positions the collision surface uses), `rockBump(rho2, r2, hR)`,
`golombekArea/golombekDensity/golombekQ`, `registerAmplificationModel(name, factory)`, `amplificationModelNames()`,
and the model plug-in types (`AmplificationModel`, `ModelContext`, `BodyServices`, `PointInfo`, `BandRasterJob`).

### Semantics the consumers rely on

- **TerrainProvider** exactly as `src/core/contracts/terrain.ts`. `heightAt(body, dir)` without lambdaMin is
  the collision surface: bilinear interpolation (in tile u, v) of the 65 x 65 vertices of the body's
  maxRenderLevel tile containing dir, vertices = H at band limit tileSize/32 (tileSize = mean tile size of the
  level, `(pi R / 2) / 2^level`, identical for every tile of a level so shared edges coincide). Vertices are
  memoised as Float32 (the baked mesh format); vertex positions are `faceStDir(face, vertexFaceCoord(x, i, L),
  vertexFaceCoord(y, j, L))`. A query evaluates at most the 4 vertices of its quad. The memo slab is allocated
  by `ensureLoaded` / `prewarmCollision` for the body (async context), so the first contact query does not pay
  for it (first query on a fresh provider after ensureLoaded: 205 us in the test suite with 6 vitest workers
  running in parallel; review probe: 0.09 ms for the first Earth query, was 5.9 ms).
- `heightAt(body, dir, lambdaMin)` is analytic. **Band limiting applies to the data term too** (my reading of
  "cost falls as lambdaMin grows"): data level L contributes with weight beta_L = smootherstep(L_lambda - L + 1),
  L_lambda = log2(lambda0 / lambdaMin), lambda0 = pi R / 256 (two texels of level 0), multiplied by the coverage
  weight w_L. Without a band limit every beta is 1 and the recursion is exactly COVERAGE_BLEND_TILES; with one,
  coarse queries and coarse render tiles never need fine tiles, the function is C2 in lambdaMin, and between
  consecutive render levels the data changes by one level's detail band. lambdaMin <= 0 = finest; NaN throws.
- **Modulators' data scale is capped at the query's band level**: the amplitude modulators (data slope,
  data height, land cover at the data scale) are read at level E_m = min(E, log2(lambda0 / lambdaMin)), and in a
  bake at min(E, render level). Every data-modulated component (noise octave, ripple, dune) is non-zero only
  where E < that level, where E_m = E, so H is unchanged; E itself (craters, octave placement) stays uncapped and
  manifest-only. Effect: a render tile reads data only up to its own level.
- **Collision = render**: at maxRenderLevel `bakeGeometry` returns exactly the collision vertices; measured max
  |heightAt - bake| 8.6e-11 m at vertices, 5.7e-11 m between them.
- `normalAt` = central differences of the collision surface over `baseline` along an orthonormal tangent pair.
  `surfaceKind` = 'water' where the body has an ocean and the collision height < sea level.
- `ensureLoaded(body, dir, radius, slot?)` loads every tile of every level 0..max of the height layer (and land
  cover when the model uses it) that the height function can read for ANY band limit within `radius` plus the
  layer's reach at that level (`BodyTerrain.heightReach / landcoverReach`): the data-scale slope probes
  (lambda0 2^-max(g, L-1) / 8: 41.6 m on the Moon and 76 m on Earth at the global levels), the seam neighbours
  (6 samples of the level), 4 m for the collision quad and normalAt baselines; land cover adds the rock-abundance
  lattice reach and a texel. Pins under `slot` (default "default"; a new call for the same slot replaces its
  pin) and resolves when resident. Rejects when the pinned sets plus the resident pyramid cannot fit `cacheBytes`.
  After it resolves, `residency().complete` is true and H does not change when more data is loaded (tested at
  every edge of a level-g tile with radius 0).
- `prepareTile(body, key, slot?)` loads levels 0..min(render level, max) of each layer over the tile widened by
  the bake's own extent (2 vertices) plus the layer's reach, converted with the tile's shortest edge and a 1.5
  safety factor (all land-cover levels when rocks reach the normal band). After it resolves, every bake of the
  tile is `complete` and does not change when more data is loaded (tested next to level-g borders and for render
  tiles coarser than their data).
- `prewarmCollision(body, dir, radius, maxVertices)`: a job is a disc (centre, radius); vertices are evaluated
  nearest first (distance buckets of a quarter quad, then index; tiles opened lazily in order of their nearest
  bucket) and the call returns the count of vertices of the job's disc not yet evaluated on final data (exact,
  maintained incrementally; recounted only for memo tiles changed by queries, eviction or new data). A caller
  that keeps its centre gets exactly its disc. A moving centre (the predicted touchdown point) gets a job with
  slack max(4 quads, 0.1 radius), reused while the requested disc stays inside it, so the returned count refers
  to a disc that contains the requested one. Opening a tile is charged against the budget (1 unit per 256
  vertices), so the work per call follows maxVertices (measured with the centre moving 5 cm per call: 453 work
  units per call at maxVertices 1, 1741 at 50, 5727 at 200). A radius whose tiles exceed half the memo is
  clamped to the largest disc that fits (`diagnostics().prewarm[body].clamped`), never throws.
- `residency()`: `residentLevel` = deepest resident height level at the point, `availableLevel` = deepest
  level the manifest has there, `effectiveLevel` = E (manifest only, see the next point), `complete` = every
  tile the full-detail function reads at the point is resident and final: each contributing level with its
  seam bands, the data-scale chain at the point and at its two slope probes, and land cover.
- **Effective level and `sourceCoverage`** (request terrain-core-1; the bakes write the field, the contract
  type does not have it yet, so it is read as an additive manifest field): when the height layer carries
  `sourceCoverage` (per sparse level, the rectangles where the data is genuinely finer than its parent; must lie
  inside `coverage`, else createTerrainProvider rejects), E keys on it:
  `E_L = E_(L-1) + s_L (L - E_(L-1))`, s_L = smootherstep(min(1, d / SOURCE_BLEND_TILES)), d = distance (tiles)
  to the nearest level-L tile NOT in the source rectangles, `SOURCE_BLEND_TILES` = 1 (`coverage.ts`; source
  rectangles are tile-granular, the real detail begins anywhere in the outermost tile: measured on the Moon,
  section 6). The data blend D keeps the contract's `coverage` weights exactly, so the parent identity on
  coverage boundaries and everything about D are unchanged. Consequences: in the margin the bakes add around
  their source data (parent-identical data) E stays at the parent level, so the parent's procedural detail
  continues there (it used to be switched off); `effectiveLevel` there is below `availableLevel` by design;
  regions of interest must lie at least one tile inside their source rectangles for E to reach the level (the
  landing target and the pad do). Without the field E is the contract's recursion on `coverage`.
- **Seams** (`seams.ts`): neighbouring height tiles share samples (edge row/column, 1-sample borders); the
  contract lets tiles use coarser power-of-two scales, and then the copies differ by up to half a coarse count.
  Every shared lattice position gets the value of its coarsest-scale storing tile (ties: lowest tile number),
  written into all storing tiles once they are resident together (same face, across cube edges and corners).
  The value is a pure function of the files, so results never depend on load order. A point whose bicubic
  stencil touches a band not yet reconciled is incomplete (like a missing tile) until the neighbours are resident.
- **Incomplete data**: a missing level is skipped (missing base -> deepest resident ancestor) and the query is
  flagged; collision vertices evaluated on incomplete data are provisional and recomputed after the body's
  resident data changes. After `ensureLoaded` resolves, results are bit-identical whatever loaded first.
- **Cache determinism**: use order is a call counter (each public call advances it; queries mark the tiles they
  read, also while in flight; fallback probes do not mark). Eviction decisions are taken synchronously in the
  call that needs room, counting in-flight tiles, so they depend only on the call sequence (tested with
  jittered I/O). The same holds in a worker.
- **RockField.rocksNear(body, dir, radius, minRadius)**: accepted rocks with radius >= minRadius whose centre is
  within `radius` m, deterministic and stable for overlapping queries. `radius` = horizontal radius D/2;
  `baseHeight` = H at the collision band limit without rock bumps; `variant` in [0, 6); `seed` = u32.
  Rocks with **D >= rockCollisionMinDiameterM (0.5 m, Moon and Earth)** are bumps in H: ellipsoidal cap
  `bump(rho) = hR sqrt(1 - (rho / (D/2))^2)`, hR = heightRatio * D/2, heightRatio in [0.35, 0.8] (Moon) /
  [0.35, 0.75] (Earth). The 16 cm (Moon) / 15 cm (Earth) collision grid carries those caps within 1.7 cm
  (measured over 344 isolated rocks; 0.3-0.5 m rocks would miss by up to 6.3 cm, hence the threshold). For the
  renderer: a collidable rock's cap height is `heightAt(body, rock.dir, tileSize(maxRenderLevel) / 32) -
  rock.baseHeight` (isolated rocks); rocks below 0.5 m are visual only (not in H, not in normal maps).
- **Normal/material map** (`bakeNormalMaterial`): 256 x 256 cell-registered (texel centre u = (i + 0.5)/256,
  row = v). r, g = `0.5 + 0.5 tanh(s / slopeScale)` of the directional derivatives of H (m/m) along the unit
  tangents tU = normalize(dP/du), tV = normalize(dP/dv). They are not orthogonal on the gnomonic face
  (tU . tV = -s t / sqrt((1 + s^2)(1 + t^2))); the exact gradient is
  g = ((sU - c sV) tU + (sV - c sU) tV) / (1 - c^2), c = tU . tV. b = AO = 1 - min(1, AO_GAIN * concavity)
  (two scales: 1 texel and 4 texels). a = material weight: Moon = crater freshness (fresh interiors and
  ejecta; also 1 on collidable rocks), Earth = rockiness (land-cover blend + slope above `steepRockSlope`).
  `slopeScale` = clamp(2 x RMS slope of the tile, 0.01, 8). Band limit tileSize/128. Encoded slopes match finite
  differences of H within 0.6-7.1 % RMS (tested < 8 %), also on both sides of a shared tile edge.
- **Worker use**: one provider per worker with `residentLevel: 2` (17 MB of pyramid per body instead of 68 MB)
  and a smaller `cacheBytes`; per job `await prepareTile(body, key)` then `bakeTile(body, key)` (or
  `bakeGeometry` then `bakeNormalMaterial` of the same tile: the second reuses the first's coarse grid while the
  body's resident data is unchanged). `complete` false means data was missing (prepare first). Everything is
  synchronous after `prepareTile`. Workers never touch the collision memo (no slab allocated).

## 2. How it works (where to look)

| File | Role |
|---|---|
| `tileSource.ts`, `fsTileSource.ts` | fetch / fs TileSource, manifest cache, never requests unpromised tiles (null), rejects on a promised-but-missing tile |
| `tileStore.ts` | byte-budgeted LRU (resident + in-flight), permanent pins, slot pins, call-order eviction, on-resident hook |
| `seams.ts` | canonical values of shared samples of neighbouring height tiles (8 bands per tile, reconciliation on load) |
| `coverage.ts` | `LayerCoverage`: layerHasTile, memoised 8-neighbour missing masks (cube-edge neighbours via dirToTile), w_L exactly as COVERAGE_BLEND_TILES; the same for `sourceCoverage` with SOURCE_BLEND_TILES |
| `bicubic.ts` | Catmull-Rom on the bordered 259 x 259 tile |
| `evaluator.ts` | point evaluation: level indices, coverage (memoised per tile), E, band-limited data chain, data scale (capped), land-cover chain, modulators, model, modifiers, seam checks |
| `body.ts` | per-body state, services for models, load sets for ensureLoaded / prepareTile with per-level reach |
| `collision.ts` | collision memo (slab, O(1) LRU, provisional vertices), prewarm jobs |
| `baker.ts` | coarse grid (shared by geometry and normal maps), normal/material maps, tileBounds |
| `noise.ts` | integer-hash gradient noise (corner hash = `hash4(iz, iy, ix, seed)`, WGSL-reproducible), measured statistics |
| `craters.ts`, `rocks.ts`, `shellCells.ts`, `smoothField.ts` | shell-in-cell hash grids (a point query visits 2 x 2 x 2 cells per class; typed record decoding for splats), crater profile, Golombek-Rapp rocks, lattice-interpolated rock abundance |
| `amplification/` | interface, registry (`none`, `lunar-regolith`, `earth-landcover`), shared helpers |
| `modifiers.ts` | flatten discs: body modifiers + one per LaunchSiteDef pad |

Key definitions:
- Effective level E (manifest only: `sourceCoverage` when present, else `coverage`; section 1) and the
  data-scale band limit lambda_s = lambda0 2^-E_m. Models get the data
  height and **data slope at lambda_s**; the slope is a forward difference of D over lambda_s/8 along a
  face-independent tangent pair (per-face bicubic derivatives are only approximately C1 across cube edges and
  made the multifractal amplitude jump by metres there).
- Every component (octave 2^j m, crater class D, rock 2D, ripple/dune wavelength) has weight
  smootherstep(log2(len / lambdaMin)) (C2, at most one octave changes between consecutive render levels) and an
  E weight (octaves below the data wavelength, craters below `craterMaxDiameterInPostings` postings, fading over
  one octave).
- Pads: H = mix(H_natural, elevation, w), w = 1 inside flatRadius, smoothstep to 0 at blendRadius (great-circle
  distance). 'terrain'/'sample' elevation = natural DATA height at the centre from final data, resolved in
  createTerrainProvider. Rocks are thinned by (1 - w).
- Bakes: a 69 x 69 coarse grid (4-texel spacing, full point evaluations at the geometry band and at tileSize/8)
  carries components of 32 texels and more (>= 8 samples per wavelength) and the data chain through level L-4;
  data levels L-3..L continue per texel (scanline Catmull-Rom); amplification components between 2 and 64 texels
  per texel (noise) or splatted per tile (craters, collidable rocks). Slope bytes come from an exact threshold
  table (no tanh per texel). The lunar rock splat bounds the rock abundance per tile from the source craters
  near it (same survivors as the per-cell lattice bound, checked bit for bit over 28 real tiles).

### Amplification parameters (`data/defs/terrain/*.amplification.json`, every key required)

**lunar-regolith** (calibrated against the real NAC DTM, section 4.1): regolith fBm `regolithSlope1m` 0.0186
(RMS slope of an octave at 1 m), `hurstMaria` 0.95 / `hurstHighlands` 0.65 blended by data roughness
(`hurstRoughnessRange`), `regolithInnerScaleM` 1 (fBm rolls off below 1 m: dust; craters and rocks carry the
sub-metre relief), multifractal factor `1 + (max-1)(1 - e^(-gain ramp(ratio-1)))` with `multifractalGain` 0.8,
`multifractalMax` 3; craters: `craterEquilibriumFraction` 0.0125 (of geometric saturation 1.54 D^-2 per m^2, D in
m), half-octave classes from `craterMinDiameterM` 0.6 to `craterMaxDiameterInPostings` 4 postings of E,
`freshDepthToDiameter` 0.196, `degradedDepthToDiameter` 0.02, `rimHeightToDiameter` 0.036,
`degradedRimFraction` 0.15, freshness = u^`craterFreshnessExponent` (5), ejecta to `craterEjectaExtentRadii`
2.5 radii (r^-3), rim rounding 0.08 (fresh) .. 0.9 (degraded) of (depth + rim); rocks: Golombek-Rapp k from
`rockAreaFractionMare` 0.02 to `rockAreaFractionFreshEjecta` 0.25 on fresh ejecta of craters >=
`rockSourceMinCraterDiameterM` 20 m (lattice `rockAbundanceGridM` 10 m), diameters 0.1-4 m, collidable >= 0.5 m.
Also the calibration record `calibrationTargetRmsSlope{2,4,8}m`, `calibrationLambdaM`.

**earth-landcover**: per LANDCOVER_CLASS `slope1m.*`, `ridged.*` (ridged 1 - 2|n| share: lava), `ripple.*`,
`dune.*`, `rockiness.*`, `rockK.*`; `hurstLand` 0.8, `hurstSeabed` 0.9, `seabedSlope1m`, `seabedDepthRampM`,
multifractal as on the Moon, `steepRockSlope` 0.6, aeolian ripples 0.12 m / 1 cm and dunes 30 m / 1.2 m aligned per
20 km wind cell, rocks 0.15-3 m, collidable >= 0.5 m. These are reasoned values, not calibrated (section 7).
The Earth tile set now has its `landcover` layer (levels 0-7 classifier, 8-12 WorldCover) and the model reads
it (without the layer every point would use the 'unknown' row). Measured on the real tiles within 25 km of the
pad (1,135 land points, class of the level-12 texel; RMS slope over 1 m of the amplification, band 0.25 m,
with land cover vs the same points as 'unknown'): bare rock (lava) 0.259 vs 0.166, sand 0.037 vs 0.075, built-up
0.148 vs 0.308, grass 0.167 vs 0.177, trees 0.199 vs 0.200 (on grass and trees the multifractal factor and
rock flanks dominate the 1 m slope).

## 3. How to run and verify

Everything except the typecheck is a heavy command: run it through the load gate (PACKAGE_RULES 13a),
`node tools/dev/heavy.mjs --class=cpu -- <command>`.

```
npm run typecheck:paths -- src/terrain tests/unit/terrain-core tools/terrain-core
npx vitest run src/terrain tests/unit/terrain-core tools/dev/boundaries.test.ts      (~50 s with real tiles, quiet machine)
TERRAIN_PERF=1 npx vitest run tests/unit/terrain-core/collision.test.ts               (asserts the 0.2 ms query budgets: quiet machine only)
npx tsx tools/terrain-core/bench.ts [--real]           timings vs budgets (fixture / data/tiles), prints the machine's CPU busy share
npx tsx tools/terrain-core/render-hillshade.ts         hillshades into out/terrain-core/*.png (rendered in 64-pixel blocks)
npx tsx tools/terrain-core/calibrate-regolith.ts [--write]   NAC calibration (needs data/tiles/moon)
npx tsx tools/terrain-core/measure-noise.ts            noise normalisation constants
```

Synthetic fixtures (`tools/terrain-core/fixtures.ts`, version 4): analytic heights encoded with tileCodec into
`%TEMP%/fable-terrain-core-fixtures-v4` (generated once). `fixture-moon`: global levels 0-2, sparse 3-5 in
region A (face 0) and 3-4 in region B straddling the face 0 / face 2 edge; regional levels add their own detail
and +10 m per level (max disagreement with the global level 40-60 m). `fixture-earth`: heights + land cover,
sparse 3-5 around the fixture pad. In both, a third of the height tiles use twice their level's preferred scale
(`fixtureScaleFactor`), so seams with mismatched quantisation exist at every level, across cube edges and at
corners. `sourceCoverage.test.ts` adds source rectangles to `fixture-moon` through a wrapping TileSource
(region A: source = coverage; region B, across the cube edge: a one-tile margin of parent-level data at levels
3-4). `realData.test.ts` runs automatically when `data/tiles/{moon,earth}/manifest.json` exists.

## 4. Measured against the acceptance criteria

| Criterion | Result |
|---|---|
| Tile sources, manifest caching, layerHasTile | met: tileSource.test.ts (incl. 4,000 concurrent reads with at most 64 files open; the unbounded fan-out failed with EMFILE once the Earth set gained land cover) |
| Cache: budget, slot pins, sync lookup, deterministic eviction | met: determinism.test.ts (identical cache contents after every call of a 12-call sequence under two different I/O jitter seeds; bytes <= budget always; oversize request refused; slot re-pin frees the old set) |
| ensureLoaded / prepareTile load what H and the bakers read | met: loading.test.ts (complete after `ensureLoaded(P, 0)` next to every edge of a level-g tile, H, collision and normals unchanged after loading 20 km more; bakes complete after prepareTile next to level-g borders and for render tiles coarser than their data, unchanged after loading more). Real data: the reviewer's probes now give complete = true and unchanged heights |
| Real benchmarks | Moon: Tranquility pixel mean -1923.9 m (ldem_64 -1925), Apollo 17 -2628.7 (-2624.5), Aitken -6953.5 (-6948), Tycho floor -1383.5 (-1295.5, see section 7), Tranquility point at full resolution -1927.4 m (<5 m); landing target data height = region file value (0.5 m), complete after ensureLoaded at level 12. Earth: pad flat within **8.4e-7 m** over flatRadius (450 m), elevation 21.62 m |
| Continuity across tile and cube-face borders, every level | met: synthetic levels 0-5 incl. 116 tile edges whose tiles use different scales (10 across cube edges, corners included): worst jump over 2 um 2.2e-6 m; real data, every regional level of both bodies (all mixed-scale pairs from the tile headers + 12 random pairs per level): worst 1.6e-6 m data only, 2.6e-6 m amplified. The current bakes have no mixed-scale neighbour pairs left (the reviewed Earth bake had 52 at L12 and 32 at L11, where the raw data stepped by up to 0.148 m; the reviewer's point now steps 2.8e-7 m); seam reconciliation stays covered by the synthetic set |
| C1 in lambdaMin | met: second differences of H(log2 lambda) shrink to < 0.35 x when the step halves (C2 -> 0.25) |
| Coverage edges (1,000 points per level) | met on the synthetic set (L3-5, also with `sourceCoverage`) and on every regional level of the real Moon (L7-12) and Earth (L8-12): on the boundary H equals the parent-level function exactly (0 m); E continuous: step detector (|E(+1 mm) - E(-1 mm)| minus the neighbouring one-sided 2 mm change) <= 4e-13 (the raw 2 mm change reaches 1.9e-6 where a coverage boundary lies inside another level's one-tile source ring, a slope, not a step); data only: discontinuity detector (jump minus the local 2 mm change) <= 3.3e-9 m, slope change <= 2.2e-5. The raw `|H(+1 mm) - H(-1 mm)| < 1 mm` reads 0.16-0.21 mm synthetic, <= 0.93 mm Moon, but 1.06 mm on Earth L9/L11 data only: that is the honest 2 mm change on slopes > 0.5 (no continuous surface can meet the literal number there), so the detector is asserted. With amplification the edge's own contribution (H - H_parent) jumps 0 m and its slope changes <= 6e-10; raw amplified jumps up to 3.8 mm at 2-21 of 1,000 points come from features sharp everywhere (fresh crater rims, rock flanks) |
| Texture across coverage edges (self-verify) | **met at every coverage edge** (realData.test.ts, "texture of every coverage margin equals the parent level's"): band-pass RMS slope of H over that of the parent-level surface at the same points, 0.12 / 0.4 / 0.8 tile inside the coverage boundary, 1 and 4 postings: Moon 0.99-1.02, Earth 0.99-1.05 (with E keyed on `coverage`: 0.35-0.77). Where real detail begins (the `sourceCoverage` boundary) the texture does not step (0.83-1.03 at 0.1 tile); further in it is the real data's texture, smoother than the model where a level's source is coarser than its posting (section 6, request terrain-core-4) |
| Collision = render | met: < 1e-10 m at vertices and anywhere (bilinear of the bake) |
| Lazy collision | met: first query in a fresh area <= 4 vertex evaluations (instrumented counter); first query on a fresh provider after ensureLoaded does not allocate (memo allocated by ensureLoaded); single-query time: section 5 |
| prewarmCollision deterministic, reaches 0, cost by budget | met (identical remaining sequences across instances; strictly decreasing to 0 with a fixed centre; queries afterwards evaluate nothing; nearest first; work per call follows maxVertices with a moving centre; oversize radius clamped) |
| Determinism (instances, load order, I/O timing) | met: bit-identical heights/normals/rocks/bakes across instances; identical results whether coarse tiles of another area were loaded first; seam values independent of load order |
| Bounded morph | met: max \|A(level) - A(level+1)\| / one-octave amplitude = 0.06 (Moon), 0.26 (Earth) over 400 points x levels 8-19 |
| Crater statistics (1 km^2) | met: N(>1/2/4/8/16 m) within 4-6 % of the law |
| RMS slope (NAC) | met: model 0.0572/0.0577/0.0561 vs NAC target 0.0582/0.0563/0.0565 at 2/4/8 m (section 4.1) |
| Rocks | met: same instances for overlapping queries; collidable rocks (D >= 0.5 m) raise H by 0.35-0.8 of their radius and the collision surface carries their caps within 1.7 cm (tested < 3 cm for every isolated collidable rock); smaller rocks do not change H; none on the pad |
| Normal maps match H | met: encoded-slope RMS error 0.6-7.1 % (tested < 8 %), both tiles at a shared edge within 1.5-6.9 % of H and 1.4-5.5 % of each other |
| Memory bounded | met: tile cache <= cacheBytes (tested); collision memo = capacity x 21 KB, allocated once on first need |
| Timings | analytic and cached collision met; single fresh query met on a quiet machine (max 203 us Moon / 119 us Earth over random km-apart points, p99 36 / 26 us); **bake budget met at levels 6-10, not at 13 and deeper** (section 5) |
| Self-verify hillshades | rendered and reviewed (section 6) |

### 4.1 Regolith calibration (tools/terrain-core/calibrate-regolith.ts, real NAC data)

Target = what the regional data adds above the global level: R = D(full) - D(band limit = data wavelength of
level 6), sampled at 3,000 random points in the 1.4 km disc around the recommended target (100 % NAC DTM, level
12, 2.6 m posting), RMS directional slope at 2/4/8 m: **0.0582 / 0.0563 / 0.0565** (full data: 0.0597 / 0.0579 /
0.0582, i.e. ~3.4 deg). Model = amplification alone at E = 6, unit multifractal factor, band limit 5.2 m (two NAC
postings). Grid over crater equilibrium fraction f and Hurst, bisection on the fBm amplitude, with the prior that
the fBm keeps >= 15 % of the slope variance. Result: f = 0.0125, H = 0.95, S1 = 0.0186 (craters + rocks alone
0.047/0.048/0.047). The literature f = 0.03 of the research doc gives 0.092 with craters alone (too rough for
Tranquility); 0.0125 lies inside the 1-5 % equilibrium range. Crater freshness: the 36 NAC craters >= 20 m the
Moon bake lists around the target have mean d/D 0.07 and 2/36 deeper than 0.15; the model (exponent 5,
degraded d/D 0.02) gives mean 0.086 for craters with d/D >= 0.03 (the detector's sensitivity) and 6 % deeper
than 0.15. Raising the collidable rock size from 0.3 to 0.5 m left these RMS slopes unchanged to 4 digits.

## 5. Timings

AMD Ryzen 9 9950X3D, Node 24.16, single thread, `node tools/dev/heavy.mjs --class=cpu -- npx tsx
tools/terrain-core/bench.ts --real`, medians of 9, **machine CPU busy 10 % during the run** (all cores; only the
Earth albedo bake held the bake slot), 2026-11-10 after the crash recovery:

| Measure | Budget | Real Moon (Tranquility) | Real Earth (Ka Lae) |
|---|---|---|---|
| analytic heightAt, lambdaMin 100 m | 3 us | **0.42 us** | **0.30 us** |
| cached collision query | 0.5 us | **0.055 us** | **0.050 us** |
| first collision query, fresh area (random km-apart points) | 0.2 ms each | median 13 us, p99 36 us, max 203 us | median 10 us, p99 26 us, max 119 us |
| bakeGeometry + bakeNormalMaterial, levels 6/10/13/16/max (18 / 20) | 12 ms | **6.4 / 9.0** / 14.9 / 17.2 / 14.0 ms | **8.8** / 10.4 / 13.3 / 19.3 / 18.4 ms |
| bakeTile, same levels | 12 ms | **6.4 / 8.9** / 14.9 / 17.1 / 13.9 ms | **8.9 / 10.3** / 13.1 / 19.3 / 18.3 ms |

- Earth bakes now include the land-cover layer (modulators and rock abundance read it).
- The fresh-query maximum of the Moon (203 us) is at the 0.2 ms budget; the vitest assertion of the budget runs
  only with `TERRAIN_PERF=1` (vitest runs 6 workers in parallel: the same test measured max 451 us there).
- **Bake budget: met at levels 6-10, missed by 1.1-1.6x at 13 and deeper.** History: reviewed version 31-76 ms
  under 77-90 % load; the first fix round 1.6-2.9x faster in an interleaved A/B run (modulators capped at the render
  level, coarse grid shared by geometry and normal map, per-level coverage memo and power table, exact table
  encoding instead of tanh, fused per-texel passes, no pow per texel, typed crater/rock splats, a per-tile rock
  abundance bound on the Moon).
- Profile of a Moon L16 bake (60 repetitions, ~19 ms each): per-texel band raster ~8.3 ms (gradient noise of 4
  octaves at 66,564 texels ~3.2 ms, the octave loop ~3 ms, crater and rock splats ~2 ms), the coarse grid's 4,761
  full point evaluations ~7.7 ms (amplification 3.5, data chains 2, modulators 1.7), interpolation and encoding
  passes ~2.6 ms. No single hot spot is left; micro-optimisation (e.g. a cell cache in the noise: hashing is ~8
  integer ops per hash) would gain ~5 %.
- What would close the gap (not done in this round): (1) assemble the geometry band from the per-texel raster
  (a second accumulator for components between 8 and 32 texels) so the coarse grid evaluates only the low band:
  estimated -2.5 to -3 ms; (2) WASM/SIMD for the per-texel octave loop and splats; (3) the high band on the GPU in
  terrain-render (noise and crater/rock hashes are `HASH_WGSL`-compatible by construction). With 8 workers the
  measured cost is ~400-1,200 tiles/s.

## 6. Visual review (out/terrain-core, `render-hillshade.ts`; sun azimuth 100 deg, elevation 12 deg)

Looked at after this round's changes:
- Landing region (real NAC data) at 20 km / 2 km / 200 m / 20 m and a global-only mare area at 2 km / 200 m:
  read as lunar terrain - craters of all sizes in a continuum of degradation (mostly soft ghost craters, few
  crisp ones), smooth undulating regolith at metre scale, scattered rocks. Earlier versions were reviewed and
  rejected: f = 0.03 gave pock-marked fields of crisp bowls; without the 1 m inner scale the fBm made an "orange
  peel" texture at 20-200 m.
- **Coverage edges, real Moon L7-12 and Earth L8-12** (`{moon,earth}-edge-L*.png`, 1.5 tiles wide, boundary =
  vertical centre line with red ticks): no line, no wall and no change of texture any more (moon-edge-L12.png:
  small craters and micro-relief continue at the same density on both sides; before this round the right half
  was visibly smoother). Measured: section 4, texture row.
- **Source edges** (`{moon,earth}-source-L*.png`, 3 tiles wide, E rises over the tile right of the line): no line
  or wall. On the Moon the texture continues; streaks crossing the line unchanged are data (NAC/SLDEM stripes,
  terrain-core-2). On Earth the deep sea floor right of the line (earth-source-L11.png, 4.5 km deep) turns smooth:
  the regional sea floor is ETOPO 15" posted at 9.5-150 m, so E rises without real detail to replace the
  procedural relief (request terrain-core-4). The same smoothness existed before this round, starting at the
  coverage edge instead.
- How E's source ring was chosen, measured on the real Moon: level-L data detail (D at band lambda_L minus D at
  band 2 lambda_L) against the distance from the source boundary, as a fraction of its value 1.5 tiles in, at
  L7 / L8 / L10: 0.03-0.08 outside, 0.13-0.35 at 0.2 tile, 0.25-0.76 at 0.5 tile, 0.58-0.81 at 1 tile. Texture
  of H over the parent-level surface 0.25 tile in: 0.85-1.01 at every level with the one-tile ring; relative to
  the texture outside, the quarter-tile ring dipped to 0.38 (L10, 0.12 tile in), the one-tile ring to 0.74.
- Pad (real Ka Lae): flat disc, smooth blend into the surroundings; the coast ~800 m east carries 5-6 m data drops
  within 10 m (data, not amplification).
- Coverage edges and the cube-edge region of the synthetic set (mixed-scale tiles): no line, no wall, no seam.

## 7. Known limits

- Bake budget at render levels 13 and deeper (section 5).
- Where a level's source is coarser than its posting, the inside of the source area is smoother than the
  procedural terrain outside it (Moon L9 from SLDEM, texture 0.63-0.91 of the parent level's 0.5-1 tile in; Earth
  boundary points, mostly regional sea floor: down to 0.31): the manifest does not say so (request
  terrain-core-4). Real data deeper inside also differs from the model statistically (NAC at L10: up to 1.76x
  the parent level's texture one tile in).
- Tycho floor benchmark: level-6 data -1383.5 m vs ldem_64 -1295.5 m. The Moon bake's own reader gives the same
  -1383.5 m; ldem_64 is offset 1-2 pixels against the 256 ppd product and the pixel sits on the central peak
  (relief 342 m inside it): request bake-moon-sky-1. The test accepts max(60 m, 0.3 x relief inside the pixel).
- Earth amplification is reasoned, not calibrated: the brief asks for an NAC-style calibration only on the Moon,
  no regional reference DTM finer than the 9.5 m regional data is in the data tree, and terrain-core has no
  download budget; calibrating `slope1m.*` against a 1 m lidar DTM (e.g. USGS 3DEP on Hawaii) is a follow-up for
  whoever owns the Earth data. The land cover itself is now read (section 2).
- Normal maps: encoded slopes within 7.1 % RMS of H on Earth (interpolated modulators: land cover and data slope
  at 4-texel spacing), within 4.3 % on the Moon.
- Rocks below 0.5 m exist only in rocksNear (meshes), not in H or normal maps: a leg passes through them.
- `prewarmCollision` with a moving centre warms a disc up to 10 % larger than requested and reports its count; a
  call's time follows maxVertices at up to ~5 us per unit (opening a tile is charged 1 unit per 256 vertices but
  sorts and scans them: measured 2.3 us per unit while evaluating, 4.7 us on the call that opens the tiles).
- Seam reconciliation makes a point within ~3 samples of a data-tile edge depend on the neighbour tile(s); load
  sets include them (6 samples of each level), so this only matters for callers that query outside what they loaded.

## 8. Requests and contract notes

- `docs/requests/terrain-core-1.md` (contract + bakes): `TileLayerManifest.sourceCoverage`. Both bakes write it
  and terrain-core uses it (section 1); open only for the contract text (the field, the E recursion with
  SOURCE_BLEND_TILES = 1, the `TerrainResidency.effectiveLevel` comment). Blocking: no.
- `docs/requests/terrain-core-2.md` (bake-moon-sky data): NAC stripes in levels 10-12. Open.
- `docs/requests/terrain-core-3.md` (bake-earth data): terraced bathymetry / stair-stepped coast near Ka Lae.
  Resolved by bake-earth (a6dc2b7); the renders confirm the smooth sea floor.
- `docs/requests/terrain-core-4.md` (bake-moon-sky, bake-earth): list in `sourceCoverage` only tiles whose source
  is finer than the parent level (Moon L9 SLDEM, Earth sea-only tiles), and use the non-zero-weight area on
  Earth as on the Moon. Blocking: no.
- No open requests against terrain-core paths existed at hand-off.
- Contract notes for the lead: `TerrainBaker` and `TerrainAuthority` live in `src/terrain/provider.ts`
  (terrain-render may import src/terrain); `TileLayerManifest.coverage` is treated as present-or-empty; the data
  term is band-limited by lambdaMin (section 1) - if the lead prefers the literal reading (data never band
  limited), coarse render tiles would need every fine tile under them. `prewarmCollision`'s returned count refers
  to the job's disc (equal to the requested disc for a fixed centre, up to 10 % larger for a moving one). E keys on
  `sourceCoverage` when the manifest has it (request terrain-core-1), which the contract text does not say yet.
- Crash recovery (2026-11-10): the interrupted fix round had committed c5f5c34 and d455940; its uncommitted
  work (bench CPU-busy report, the measured-defect tests, the request evidence, this note) was checked and
  carried over. Nothing under `src/terrain`, `tests/unit/terrain-core` or `tools/terrain-core` was truncated;
  the review probes and the full suite were re-run on the re-baked tile sets.

## Changes by the lead between the waves (2026-11-10)

- `terrain-core-1` resolved: `TileLayerManifest.sourceCoverage` and `SOURCE_BLEND_TILES` (= 1) are in
  `src/core/contracts/terrain.ts` with the E recursion on source rectangles and the relaxed
  `TerrainResidency.effectiveLevel` comment; `src/terrain/coverage.ts` re-exports the constant and
  `src/terrain/body.ts` reads the contract field (the local `HeightLayerWithSource` type is gone).
- `terrain-core-4` resolved by both bakes (Moon 4f89577: level 9 lists no source tiles; Earth 93e67ae: land
  tiles only, exact rectangle covers). `tests/unit/terrain-core/realData.test.ts` "texture ..." was
  corrected for both: a level without source tiles has no source ring (it produced NaN), and the ring-start
  assertion now compares against the same surface without that level's ring (new helper
  `sourceHeldSource` in `edgeChecks.ts`), because with land-only source tiles the rings of levels 8-12 share
  the coast and the old ratio against the parent surface measured real coast against the model there
  (Earth level 9: 0.80). The ratios against the parent are still printed.
- Effective level on the final manifests: 12.00 at the pad and within 500 m of it (11.67 at the shoreline
  1 km east); 12.00 within 1 km of the lunar landing target (11.79 at 1.5 km west, 8.0 at 3 km east/west,
  outside the NAC strip).

Full list: `docs/handoff/lead-baseline.md`.

## Changes in wave 2 (core-support)

- **Bakes of prepared tiles are complete from level 14 on** (request `terrain-render-1`). Rock candidates of
  the rare, large size classes sit in cells kilometres wide; `splatRocks` read their abundance (land cover at
  the rock) before dropping the ones that cannot touch the tile, up to 7 km outside the load set of
  `prepareTile`, which flagged `normalMaterial.complete = false`. `BandRasterJob.reaches(x, y, z, reach)` (new,
  implemented by the baker) is asked first. Bakes are bit-identical; real-data test "bakes of prepared render
  tiles are complete" covers levels 12-20 near the pad.
- **Bake budget re-measured on the quiet machine** (2026-11-10 17:09, CPU busy 6 %): Moon L6 / 10 / 13 / 16 /
  18 = 6.0 / 9.9 / 15.4 / 16.7 / 13.4 ms; Earth L6 / 10 / 13 / 16 / 20 = 8.7 / 12.3 / 13.7 / 20.3 / 18.8 ms.
  Still over 12 ms from level 13; not closed in wave 2 (reasons in `docs/handoff/core-support.md`).
- **Shaped launch sites** (request `terrain-render-6`, visual close-out): `LaunchSiteDef.pad.shape?:
  SitePadShapeDef` (`src/core/contracts/defs.ts`). Without it a site is one disc as before (bit-identical).
  With it the height authority levels the site EXACTLY only inside `coreRadius` and on the `areas` (turned
  rectangles in the pad's east/north frame), keeps `reliefShare` of the natural relief elsewhere inside
  `flatRadius`, is natural from `blendRadius` on, and every blend (core, areas, disc) has a ragged far end
  (band-limited noise, `edgeNoise.amplitude` x the blend width, `edgeNoise.wavelength` m; deterministic
  hash noise in the site's tangent plane). The weight never reaches beyond `blendRadius`, so the bakers'
  proximity tests are unchanged; collision = render as before (`applyDiscs` / `flattenWeight` /
  `discWeight` in `src/terrain/modifiers.ts`). **Lead-owned data changed**: `data/defs/sites/ka-lae-lc1.json`
  `pad.shape` (core 115 m + 40 m blend, a quarter of the relief kept, five areas: water tower, both tank
  farms, crawlerway, the building west of the pad; edges ragged by 60 % over 60 m). Tests:
  `tests/unit/terrain-core/pad.test.ts` (exactly flat core and turned area, the relief share, natural beyond
  the blend, ragged disc edge, the repository's shape valid).

## Request app-integration-33: a body's load never holds the thread (2026-12-03) - A RUNNING STATE

(SUPERSEDED WHERE THEY DIFFER by the last section, "Request app-integration-33, round 2": src/app gives the turn
since request terrain-core-5 was answered (game.ts `yieldTurn: turn`, taskTurn.ts), and the production page was
measured with it in run l1 of the app.)

THE STATE (these lines are true at every commit of this section; the newest commit is the truth):

- NOT MET, FIRST (1): THE PAGE STILL STALLS. The cure is in the authority, but THE TURN IS GIVEN, NEVER TAKEN
  (the lead's word of 2026-12-03: the authority owns no clock), and src/app does not give one yet: request
  docs/requests/terrain-core-5.md (one option at the one creation in src/app/game.ts, with the turn's few
  lines). Until that line is in, a provider on the page has no intake and takes every answer up where it
  arrives, as before; request app-integration-33 stays `open`.
- NOT MET (2): WITH A TURN THE LINE IS STILL NOT HELD. The one browser run (m5, below: the page with the intake
  and a channel turn) has NO frame of 33 ms in the 0.63 s in which the Earth's 1,020 tiles are decoded (frames 6
  to 43: the nine consecutive frames of run m4 are gone), but the leg "title to Choose a craft" has 16 frames of
  33 ms or more (m4: 14), the longest 133.3 ms (m4: 116.7): two at 0.07 to 0.28 s (83 and 133 ms), one of 50 ms
  at 0.92 s, three at 1.33 to 1.6 s (67, 100, 100 ms) and ten single ones. ONE OF THEM IS SHOWN TO BE THIS
  PACKAGE'S (0.92 s: a script of 24 ms in src/terrain/tileSource.ts, the Moon's 510 fetches begun in one run of
  jobs) and is cut in the fetch source (`MAX_FETCHES_IN_FLIGHT` = 32; unit-proven, NOT FLOWN in a browser). THE
  OTHERS ARE NOT ATTRIBUTED by that run: see "The browser run".
- BUILT: the intake (`src/terrain/intake.ts`, used by `src/terrain/tileStore.ts` ONLY WHEN A TURN WAS GIVEN:
  `TerrainProviderOptions.yieldTurn`, with `intakeSliceBytes` and `diagnostics().intake`), its unit proof in
  counts (`tests/unit/terrain-core/intake.test.ts`, 8 tests) and the measuring tool
  (`tools/terrain-core/intake-probe.ts`).
- TWO SHAPES WERE COMMITTED, AND THE FIRST IS GONE: from cf4f3317 (21:30:43Z) to the injection's commit the
  authority YIELDED BY DEFAULT EVERYWHERE (a turn of its own: a message posted to a channel; slices of two height
  tiles on a page and in workers, of sixteen in Node), and from 21:05Z to 21:53Z the same stood uncommitted in
  the working tree (until 21:20Z with an immediate as the turn, which made tools/dev/boundaries.test.ts red on
  the working tree for that time). Every run of anybody on the working tree in that hour, and every run through
  at-head on HEAD from cf4f3317 until the injection, had a turn that no headless host has again. The mission and
  the suites were green with it (below); they are flown again without it.
- WITH THE DEFAULT TURN (cf4f3317, superseded): the golden flight on the working tree 38 of 39 at
  d534fd6218d2189d and 596,915 steps (log out/scratch/terrain-core/mission-worktree-1.log); through at-head
  tests/unit/terrain-core, tests/unit/session, tests/universe 125 files passed and 1 skipped, 1,209 tests passed
  and 3 skipped (log at-head-cf4f3317.log).
- WITH THE INJECTION, ON THE WORKING TREE BEFORE ITS COMMIT: `npx vitest run tests/unit/terrain-core
  tools/dev/boundaries.test.ts src/terrain` 23 files, 310 tests (the terrain guard among them, not re-recorded;
  log worktree-injection-suites.log); typecheck:paths OK for src/terrain, tools/terrain-core,
  tests/unit/terrain-core. THE GOLDEN FLIGHT DID NOT MOVE (the working tree; the mission does not start
  through at-head; other builders' uncommitted files were in that tree): `node tools/dev/heavy.mjs --class=cpu
  -- npm run test:mission` 38 of 39, the step count 596,915 and the state hash d534fd6218d2189d green on their
  own lines, "every terrain query on final data" and the replay on late tile I/O green; the one red is the two
  tile-identity lines that wait for the user. Never run with MISSION_UPDATE_GOLDEN; tests/mission/golden.json
  untouched (log mission-worktree-2.log).
- THE ONE BROWSER RUN FLEW THE FIRST SHAPE, on the lead's word: queued at 21:31Z, it took its snapshot at
  22:05:55Z of commit aca0f892, which holds cf4f3317 - the page there has the intake with the authority's own
  channel turn, the code path a page has once src/app passes a channel turn (request terrain-core-5). The
  injection (1f11aa1f) was committed 44 s after that snapshot. `MISSION_VIA=menu MISSION_UNTIL=MAX_Q node
  tools/dev/heavy.mjs --class=gpu -- npx playwright test --project=mission` (the app's run m4 again; log
  out/scratch/terrain-core/browser-m5-legs.log). No second run was queued (a page has no turn until src/app
  gives one).
- THROUGH AT-HEAD ON THE INJECTION (1f11aa1f): tests/unit/terrain-core, tests/unit/session, tests/universe 124
  files passed, 1 skipped, ONE RED - tests/universe/weld-rows.test.ts "a wreck above the island's vessel
  budget", first failing line `AssertionError: alpha~vela-2v~2 leads to undefined: expected false to be true`
  (weld-rows.test.ts:67) - 1,208 tests passed, 3 skipped (log at-head-1f11aa1f.log). NOT THIS PACKAGE'S: the
  same file alone through at-head is GREEN ON d8b9b23d AND RED ON ITS CHILD 3a66d9f1, contact-docking's commit
  of 21:39:00Z (the island's bytes and stream, src/sim/island), and red on every commit after it (fedf0aa1,
  1f11aa1f); it was green in the at-head run of cf4f3317 at 21:31Z, before that commit; log
  weld-rows-attribution.log has the five runs.
- AFTER THE FETCH SOURCE'S BOUND (27856ccd), THROUGH AT-HEAD ON IT: `node tools/dev/heavy.mjs --class=cpu --
  node tools/dev/at-head.mjs --commit=27856ccd -- npx vitest run tests/unit/terrain-core src/terrain
  tests/unit/session tests/universe tools/dev/boundaries.test.ts` 129 files passed and 1 skipped, 1,362 tests
  passed and 3 skipped, NO RED (weld-rows.test.ts is green again there: somebody's commit after 1f11aa1f; log
  at-head-27856ccd.log). NOT RUN AFTER IT: the mission (a headless flight reads files, not a fetch source: the
  bound is not in its path; its last flight is the one on the injection's working tree, above).

### The measurement (headless, Node 24, this machine beside other builders' runs; `npx tsx tools/terrain-core/intake-probe.ts`)

A provider over data/tiles made with `preload: []`, a tile source that holds every file in memory and answers
every ask at once, `loadBody('earth')` then `loadBody('moon')`, an async hook counting the turns of the event loop
and the promise jobs. BEFORE the intake (logs out/scratch/terrain-core/probe-before-*.log):

- the Earth is 1,020 tiles (510 heights, 510 land cover), the Moon 510: 99,664,245 B of files, 170,317,560 B
  inflated. (The app's 1,654 reads and 103 MB are these and the pad's disc of the flight.)
- THE EARTH'S LOAD: 8,171 turns of the event loop (eight ZLIB callbacks a tile) and 40,811 promise jobs (40 a
  tile); the Moon's 5,111 turns and 25,511 jobs (ten and 50 a tile). The thread was busy 705 of 742 ms (95 %).
- NO TURN IS LONG, AND NOTHING ELSE GETS ONE: the turns' median 0.02 ms, p99 0.7 ms; the one long turn is the call
  itself when every answer is there at once (63 to 88 ms: 6,121 promise jobs that begin 1,020 decompression
  streams in one run of jobs). A chain of immediates beside the load (what a frame or a timer would get) had TEN
  turns in the whole load, waited 300 to 328 ms for one, and saw up to 510 tiles become resident between two.
  With one answer a task (`--arrival=task`) the same: 11 turns, 319 ms, 509 tiles.
- THE WORK BY ITS PARTS, each alone over the same files, a tile: inflate 0.31 to 0.41 ms (Node does it on its
  thread pool; a browser's `DecompressionStream` on the thread that asks), the delta decode to metres 0.07 to
  0.09 ms, the quantisation back to counts 0.065 to 0.08 ms, the seams 0.12 to 0.17 ms of a height tile. About
  half a millisecond of the thread a tile: 0.75 s for the two bodies, which is the stall the browser showed (nine
  frames, 0.65 s).
- NOT IN THE LOAD, AND NOT CURED BY THE INTAKE (a loaded body's FIRST USES, each one synchronous call, timed
  whole by the probe): the first `stableSurfaceBoundAt` on the Earth takes 10.2 to 11.3 ms (the field by place,
  level 8, is decoded there; the Moon's 2.2 ms; 0.02 ms ever after), in whichever frame asks first; the call of
  the first `loadDisc` 0.6 to 3.7 ms (the collision memo's 21,632,000 B are allocated in it; `loadBody`
  allocates none). Nobody asked for these; the lead decides whether the field's decode moves into the load.

So the cause is as the request says: not one long task but thousands of short ones, each answer decoded where it
arrived, queued ahead of every frame.

### The cure: (a), slices of a stated size with a real task boundary between them

- (with a turn given) AN ANSWER ONLY WAITS (`TileIntake.enter`): nothing is decoded in the task it arrived in.
  A SLICE admits the arrivals that wait, in their order, up to `sliceBytes` of decoded samples (one at least);
  they are inflated, decoded and placed (seams) together; when the last has left, the host's turn is awaited
  and the next slice begins in it. Every ask of a request still leaves in the call (a reader of packs merges
  the ranges of one turn). `loadBody`'s promise resolves when every tile is resident, as before;
  `cache.pending`, `residency[..].state` and `bodyLoaded` mean what they meant.
- THE SIZE: `INTAKE_SLICE_BYTES` = 268,324 B of decoded samples = two height tiles or four of land cover (about
  a millisecond of the thread); `intakeSliceBytes` beside `yieldTurn` states another (alone it is refused).
- THE TURN IS GIVEN, NEVER TAKEN (the lead's word, after another builder's run saw boundaries.test.ts red through
  this builder's uncommitted immediate). The authority is deterministic and headless in the golden flight and on
  the server and owns no clock, no timer and no channel: `TerrainProviderOptions.yieldTurn` is a function of the
  HOST that resolves in a later task (on a page: a message posted to a channel of its own, or a scheduler's
  turn, made in src/app or on the render's side); the intake awaits it between two slices. WITHOUT IT THE STORE
  HOLDS NO INTAKE: an answer is taken up where it arrives, the continuation is what it always was (no added
  await), and `diagnostics().intake` is null. So the mission, the server and every headless suite run the code
  they ran before the request.
- WHY NO HOST IN NODE WOULD WANT ONE (`intake-probe.ts --creation`, the creation of the default provider over
  the files, the median of five in turn, beside other builders' runs): Node inflates on its thread pool and a
  slice's width is how many tiles inflate at once - 776 ms with no turn given, 1,012 ms at two height tiles a
  turn, 839 ms at four, 688 ms at sixteen, 737 ms at sixty-four.
- WITH A TURN (the same probe, `--slice=page`: the tool's turn, an immediate, and the stated slice; logs
  out/scratch/terrain-core/probe-after-*.log and probe-final-*.log): the chain of immediates beside the Earth's
  load has 7,791 to 9,597 turns (ten without a turn), sees AT MOST 4 TILES become resident between two (510
  without) and waits 4.4 to 12.1 ms at the longest (275 to 328 ms without): that longest wait is the call
  itself, the 1,020 asks of the pyramid made in one turn (3.4 to 8.9 ms with the hook), which is left as it is.
  383 slices for the Earth, 255 for the Moon.
- (b) THE DECODE IN THE READER'S WORKER IS NOT BUILT AND NOT ASKED FOR: the dev server's page has no reader (its
  source fetches plain files on the main thread), so (b) cannot hold the line there, and (a) is needed with (b)
  too (the seams are this thread's). What (b) would still buy on the production page: the thread's work for
  the two bodies from about 0.75 s to about 0.13 s (the seams alone). No request to cold-start is written.
- (c) FEWER, LARGER HAND-OVERS: not needed for the cause found (an arrival now costs a push to a queue).

### The proof in counts (tests/unit/terrain-core/intake.test.ts; no line is a time)

Every turn in the suite is the test's own (an immediate, or one the test holds back), handed in as `yieldTurn`.

- WITHOUT A TURN THERE IS NO INTAKE: `diagnostics().intake` is null; a slice size alone is refused; a provider
  that was given a turn caches the same tiles and its intake counted every one of them;
- the intake alone: nothing is admitted before the turn it asked for was given, however many turns pass; slices
  of 100+100, 100, 250 (alone: larger than the bound), 50 x 4, 50+10 at a bound of 200; no turn is asked for
  while one arrival of the slice is open;
- a load over a source that answers every ask at once, A RECORDING TURN: every ask of the pyramid (252 on the
  fixture's Earth, 126 on its Moon) left before the first turn and nothing was resident then; THE LONGEST RUN
  BETWEEN TWO TURNS IS 268,324 B of decoded samples (two height tiles; four tiles of land cover), seen at the
  turns themselves and from a chain of immediates beside the load; THE NUMBER OF TURNS IS WHAT THE LOAD'S SIZE
  SAYS (126 height tiles: 63; with 126 of land cover: 95, then the pad's disc in its own); with no turn given
  back 126 answers wait, 0 are resident and the body is `loading`; one turn admits exactly two height tiles;
- THE SAME BITS AS WITHOUT AN INTAKE: every sample, scale, offset, range and seam state of every resident tile
  (sha-256 over the store) is the same with no intake and with one at a tile a turn, the stated slice, sixteen
  tiles and everything at once, with the answers as asked, reversed and at once - on the fixture (mixed scales:
  the seams write) and on THE BAKED EARTH AND MOON (1,020 and 510 tiles: the stated slice with the answers
  reversed, 383 and 255 turns, against no intake); a provider's heights at four bands, its collision heights and
  normals, bounds and cached tiles are the same with a turn as without;
- a body released while 126 answers wait leaves nothing and loads again; a file that is no tile fails its
  request and the intake stays open.

### The browser run (m5: 2026-12-03 22:06Z, the dev server's page of commit aca0f892, real Chrome, 2560 x 1440, alone on the GPU)

The page of that commit has the intake with a channel turn of the authority's own and slices of two height
tiles (the first shape; a page of today has it only when src/app gives the turn). The same spec and command as
the app's run m4 (`/?menu=1&pilot=1&scale=1&governor=off`, the key pressed as soon as it is offered). The app
changed between the two runs (in m4 69 model textures were loading at the title; in m5 none: they are asked when
the Earth's heights are in), so the two legs are not the same page but for the heights.

| Leg | m4 (before: every answer where it arrives) | m5 (the intake, a channel turn) |
|---|---|---|
| title to "Choose a craft" | 113 frames, 14 of 33 ms or more, the longest 116.7 | 131 frames, 16 of 33 ms or more, the longest 133.3 |
| its frames of 33 ms or more | 3: 50.0; 11 to 19: 33.4, 83.3, 116.7, 100.0, 116.7, 116.6, 100.0, 116.6, 33.4; 78, 79, 83, 85: 33.3 | 3: 83.3; 5: 133.3; 44: 50.0; 46, 48, 50: 33.3; 64 to 66: 66.7, 100.0, 100.0; 69, 72, 83, 91: 33.3; 95 to 97: 50.1, 33.3, 33.4 |
| "Choose a craft" to "Choose a pad" | 138 frames, 1 (frame 3: 50.0) | 138 frames, 2 (frame 1: 33.3; frame 3: 66.7) |
| "Choose a pad" to the briefing | 158 frames, none | 145 frames, none |
| the launch key, the transit, the hand-over | 381 frames, none (the longest 16.8) | 382 frames, 1 (frame 381: 33.3) |

Chrome's long-animation-frame records of m5's first leg: 66 ms at 0.07 s (61 ms before the rendering, no
script of 5 ms); 148 ms at 0.15 s (142 ms before the rendering, no script); 50 ms at 0.92 s (43 ms before the
rendering, of which 24 ms `resolve-promise Response.json.then (src/terrain/tileSource.ts)`); 65 ms at 1.33 s
(54 ms before the rendering, no script); 106 ms at 1.40 s (99 ms, no script); 92 ms at 1.50 s (80 ms, no
script). No task of 50 ms in any leg.

WHAT THE RUN SHOWS:

- THE DECODE NO LONGER HOLDS A FRAME: from 0.28 s to 0.92 s (frames 6 to 43, 38 frames) every interval is
  16.7 ms. That is where the Earth's 1,020 tiles are taken up (its load ends at 0.92 s: the Moon's manifest is
  answered then). In m4 the nine frames of 33 to 117 ms stood there.
- THE 50 ms FRAME AT 0.92 s IS THIS PACKAGE'S, and is cut: the Moon's manifest is answered and the 510 tiles of
  its pyramid are asked of the fetch source in the same run of promise jobs - 510 calls of `fetch`, 24 ms of
  script. `createFetchTileSource` now begins at most `MAX_FETCHES_IN_FLIGHT` = 32 requests and each further one
  when an answer has come (src/terrain/tileSource.test.ts: 32 begun in the asking turn of 126, never more than
  32 in flight, the order asked, the same bytes). NOT FLOWN in a browser. (The Earth's 1,020 were asked before
  the key in this run: their asking is not in the leg.)
- NOT ATTRIBUTED: the two frames at 0.07 to 0.28 s (83 and 133 ms) and the three at 1.33 to 1.6 s (67, 100,
  100 ms). Both groups have the mark of m4's nine (about 100 ms before each rendering, nothing attributed, no
  task of 50 ms: many short tasks ahead of the frame). What stands at those times: at 0.07 to 0.28 s THE EARTH'S
  1,020 ANSWERS ARRIVE from the dev server (each answer of a fetch is several tasks of the browser and the read
  of its body, before the intake sees it) and the hub is first painted (m4's frame 3 of 50 ms, the shell's);
  at 1.33 to 1.6 s the Moon's last tiles are taken up, the textures asked when the Earth's heights were in
  arrive (69, of which 37 still loading when the camera had arrived) and "Choose a craft" is first painted (96
  ms in the app's run a2). THIS RUN CANNOT SAY which. It does say that the intake's own slices are not it by
  themselves: 0.63 s of them ran with every frame drawn.
- WHAT WOULD SAY IT: the same run with `terrain.diagnostics().intake` (waiting, slices) and the delivery's
  `heights` (asked, answered) read at every frame of 33 ms or more. If the answers' arrival is the cause, THE
  NEXT CUT IS HERE AND IS NOT BUILT: the store asks its source for no more than a stated number of tiles beyond
  what the intake has taken up (the asks paced by the slices, in batches, so that a reader of packs still
  merges the ranges of a batch) - it changes how many asks reach the reader in one turn, which is cold-start's
  to weigh, so it waits for the lead's word.

## Request app-integration-33, round 2 (2026-12-08): the reader's answers paced; the field built in the load - A RUNNING STATE

THE STATE (true at every commit of this section; the newest commit is the truth):

- NOT MET, FIRST: THE LINE IS NOT HELD ON THE PRODUCTION PAGE. Run r2 (below; WITH THE CANDIDATE BOOT PACK, NOT
  DEPLOYED; "THE PAGE: the build of commit 0b428c0ac5f1", which holds 062a40dd and 514fc56f; class gpu-quiet, the
  stack outside: no other job beside it): the leg "title to Choose a craft" has 5 intervals of 33 ms or more -
  50 ms at 0.09 s, 83.3 at 0.20 s, 100 at 0.39 s (the intake draining: 313, 208, 0 waiting; 1 answer arrived in
  each; Chrome's record: 56, 80, 105 ms before the rendering "in no script"), 66.7 at 0.82 s (a texture of the cabin,
  2048 x 4096, 8.4 megapixels written) and 416.8 ms at 1.25 s (nothing of the page; 430 ms in no script). EVERY
  OTHER LEG HAS NONE, the transit's 1,609 frames included (l1 had 3 there). Record
  out/app-integration-1/legs-production-terrain-core-r2.json, log out/scratch/terrain-core/legs-production-r2.log.
  (History of the queueing: QUEUED at 05:37Z (the machine's clock; a first queueing in class gpu
  at 05:05Z was stopped at 05:36Z, still waiting for the stack slot and nothing of it run, on the lead's word that
  this line's run is flown in class gpu-quiet): `STACK_NAME=fsp-terrain-core
  STACK_BOOT_PACK=d5568d26a82417ffeb20846be8e907ec LEGS_LINK_MBIT=50 LEGS_QUERY=packcache=1 LEGS_RUN=terrain-core-r2
  npm run stack -- --page=build --shape=split -- node tools/dev/heavy.mjs --class=gpu-quiet -- npx playwright test
  tests/browser/app/legs.perf.spec.ts --project=perf` (the page: the build of HEAD when the stack comes up, from
  73cc5fc6 on); log out/scratch/terrain-core/legs-production-r2.log, record
  out/app-integration-1/legs-production-terrain-core-r2.json; the stack came up at 05:27Z.)
- THROUGH AT-HEAD ON 514fc56f (both items): tests/unit/terrain-core, tests/unit/session, tests/universe,
  tests/unit/platform, src/terrain, tools/dev/boundaries.test.ts - 142 files passed, 3 skipped; 1,471 tests passed,
  16 skipped; NO RED (log out/scratch/terrain-core/at-head-514fc56f.log). The terrain guard green, not re-recorded.
- THE 83 ms OF RUN l1 IS NOT SHOWN TO BE THE HEIGHTS' - NEITHER THE READER'S BURST NOR THE INTAKE'S SLICES HOLD A
  FRAME IN THIS CHROME (measured below: "What the 83 ms is"). The lead's reading ("the reader's answers arrive as
  one message each in one burst") is true of the protocol (1,530 messages for the two bodies) but the burst costs
  the main thread 10 ms in all and holds no frame. What held the four frames of l1 0.07 to 0.24 s after the key
  is NOT FOUND by this builder.
- BUILT, ITEM 1 (the reader's answers paced): `ReaderPacing` / `READER_PACING` in src/terrain/packReader.ts, on for
  the page's reader (sharedReader.ts hands it to packReaderWorker.ts): at most 2 messages of at most 1 MiB of
  answers a port in flight, the next when the client says `taken`. Unit proof in counts:
  tests/unit/terrain-core/readerPacing.test.ts. The view's streaming kept (below). Probe:
  tools/terrain-core/reader-probe.ts. Browser experiment: tests/browser/terrain-core/turns.perf.spec.ts.
- ITEM 3 (the asks paced by the intake): NOT BUILT - the measurement does not show the asks' burst (one task of
  3 to 9 ms, before the leg's long frames) as part of the stall.
- BUILT, ITEM 2 (the field by place built in the load): `TerrainProviderOptions.fieldAtLoad`, DEFAULT TRUE -
  `buildSurfaceField` (surfaceField.ts) builds a body's field in steps (the text in pieces of 65,536 characters,
  the cells in pieces of 65,536, a face of nodes a step, the edges; the Earth 16 steps, the Moon 8); the provider
  runs them when the body is loaded (at the creation for a preloaded body, before `loadBody` resolves for a lazy
  one), EACH STEP A SLICE OF ITS OWN OF THE INTAKE when the host gave a turn (`TileIntake.enterStep`,
  `IntakeStats.steps`), all at once without one (no added await). `diagnostics().fieldsBuilt` names the bodies
  whose field is built. Unit proof: tests/unit/terrain-core/fieldAtLoad.test.ts. THE GOLDEN FLIGHT ON b2b260cf + THIS
  CHANGE ALONE (dangling commit dce2baf8, the same files as the commit 514fc56f, through at-head, `MISSION=1 npx vitest run`: the
  mission's runner does not start in an export): 38 of 39, d534fd6218d2189d at 596,915 steps; the one red the
  tile-identity line (log out/scratch/terrain-core/mission-at-dce2baf8.log). NOT MOVED: the collision memo's
  21,632,000 B, still allocated by the first `loadDisc` of a body (0.6 to 2.3 ms of that call): it is charged
  against the budget with the first disc by contract, and allocating it in the load would hold it for every
  loaded body that is never flown over.

### Item 2: the field's decode, before and after

| Where | Before (the field built by the first question) | After (built in the load) |
|---|---|---|
| the first `stableSurfaceBoundAt` on the Earth (intake-probe.ts --slice=page, the stated slice and a turn; logs probe-field-before.log / probe-field-after.log) | 9.5 ms (one call) | 0.20 ms |
| the same on the Moon | 2.4 ms | 0.18 ms |
| the load's slices (the Earth, then the Moon) | 383 / 650 slices, `steps` 0 | 399 / 673 slices, `steps` 16 / 24 (each a slice of its own; no slice above 268,324 B) |
| tools/sim/stepCost.ts --spawn, the page's own session "ready" (where that tool's session asks its first bound by place) | 13.1 ms (HEAD b2b260cf, through at-head) | 1.5 ms (HEAD + this change only, dangling commit dce2baf8, through at-head) |
| stepCost --spawn, the spawn's 116 slices: the largest | 12.3 ms (slice 116), 10.2 ms (slice 5) | 12.7 ms (slice 116), 11.2 ms (slice 5): NOT the field - unchanged |
| stepCost's own flight (the tool's, not the golden one) | 604,579 steps, state hash 823534330f4082c9 | THE SAME: 604,579, 823534330f4082c9 |

THE SPAWN'S SLICE "THE BOUND BY PLACE" (the lead's 9.6 ms) is not among the spawn's slices of this tool on today's
code: its first bound by place is asked in the session's ready (13.1 -> 1.5 ms). The two slices of 10 to 12 ms
(5 and 116) are the same with and without the change; what they hold is src/sim's to say.

(On the working tree, with other builders' uncommitted src/sim/contact/pass.ts and src/sim/island/island.ts
beside this change, the tool's flight was 596,138 steps / 412169ccf6e75b62, twice, and the golden flight 595,767
steps with 61 pair substeps where the guard has 0; HEAD + this change alone gives the tool HEAD's flight to the
bit, above. The golden flight on HEAD + this change alone: the state above.)

### What the 83 ms is (the record of run l1, the probe, and a browser experiment)

THE RECORD (out/app-integration-1/legs-production-l1.json, the four intervals, with what the page said at each):

| Interval ending at | ms | Answers arrived in it | The intake in it |
|---|---|---|---|
| 0.07 s (frame 864) | 33.3 | 0 (436 had arrived before frame 863, whose interval was under 33 ms) | 265 waiting at its end |
| 0.11 s (frame 865) | 33.3 | 1 | 13 slices, 26 tiles (about 9 ms of work in 33 ms) |
| 0.19 s (frame 866) | 83.4 | 3 | 76 slices, 243 tiles (about 80 ms of work: the thread full) |
| 0.24 s (frame 868) | 33.3 | 0 | NOTHING (167 slices before and after) |

So the burst of the reader's answers (436 in the first 40 ms) came in an interval UNDER 33 ms; in the 83 ms the
main thread was taking tiles up, slice after slice with the page's channel turn between; the 33 ms at 0.24 s has
no work of the heights at all. The same window (the first quarter second after the key) has long frames in every
run of the app's: m4 and m5 (the dev server), legs-dev-l1 (0.05 to 0.42 s, while fetch answers arrived) - and on
the dev server in l1 THE INTAKE DRAINED A BACKLOG OF 328 TO 0 FROM 0.42 TO 1.57 s WITH EVERY FRAME 16.7 ms.

HEADLESS (tools/terrain-core/reader-probe.ts heights: the reader in a worker thread over data/packs, its memory
holding both bodies, a provider given a turn asking the Earth and the Moon AT ONCE; logs
out/scratch/terrain-core/reader-probe-heights-*.log):

| | Messages of answers | Answers a message | Bytes a message | Their tasks on the asking thread | Most in flight |
|---|---|---|---|---|---|
| unpaced (the reader as it was) | 1,530 | 1 | median 92,318, largest 116,351 | 1,530; 4.4 ms in all, median 0.002, max 0.17 ms | (unbounded) |
| `READER_PACING` | 102 | median 10, p99 89, largest 352 (land cover over the sea: tiles of 1 to 3 kB) | median 1,002,902, largest 1,047,495 | 102; 3.3 ms in all, median 0.022, max 0.46 ms | 2 |

Both: 1,530 tiles resident, the intake 638 slices; 960 / 990 ms from the call (Node inflates on its pool).

IN CHROME 158 (tests/browser/terrain-core/turns.perf.spec.ts: an https page of its own, a WebGPU canvas of 2560 x
1440 cleared every frame, the GPU slot alone; out/terrain-core/turns.json, and turns-2d-canvas.json for the same
on a 2D canvas):

| Arm | ms | Frames | Of 33 ms or more | Longest |
|---|---|---|---|---|
| idle | 1,509 | 96 | 0 | 16.8 |
| 1 ms of work, the page's channel turn, again, for 1.5 s | 1,501 | 95 | 0 | 16.8 |
| a worker posts 1,530 transferred buffers of 64 kB at once (their tasks only) | 10.2 | 7 | 0 | 16.8 |
| the same burst, each arrival 0.33 ms taken up in slices of 1 ms with the turn between | 526 | 37 | 0 | 16.8 |
| the same answers paced (16 a message, 2 in flight, the next on `taken`), taken up the same | 523 | 36 | 0 | 16.8 |

AND WITH THE DECODE'S ALLOCATIONS (the second test of the same spec, after run r2 showed the long frames "in no
script"; out/terrain-core/turns-decode.json, 06:03Z, class gpu): a page holding a heap of a million objects, 1,530
take-ups three a slice with the page's turn between, each a zlib stream of 103,296 B inflated by
`DecompressionStream`, the metres in a new Float32Array of 259 x 259 and the counts in a new Int16Array KEPT (205
MB kept): 911 and 892 ms, 72 and 70 frames, 0 of 33 ms, longest 16.8; without the metres 714 ms, 0 of 33 ms.

THE READING: the kinds of work a body's arrival gives the page - hundreds of messages at once, and a thread full of
1 ms slices with a posted-message turn between, and the decode's allocations - do not hold a frame of a page that
draws with WebGPU in this Chrome. The four intervals of l1 (and the three of r2 at 0.09 to 0.39 s) coincide with the intake's work (it fills a thread that has nothing else to do)
but are not made by it as far as anything measured says; what makes them is not found (candidates outside this
package: the GPU's side of the first frames after the key - the hub's first paint, the terrain's new view - which
the legs spec's record does not time; the frame function itself was 1.5 to 2.5 ms).

### The view's streaming, before and after (the renderer's tile workers read through the same reader)

`reader-probe.ts view`: the eight workers as eight ports of one reader (as the streamer hands them), the bucket
stand-in over data/packs with 20 ms a request, the menu's 868 jobs as out/scratch/cold-start/workerPattern.ts lists
them (cold-start's figure for one source: 2,204 requests, 132.9 MB):

| | The view's jobs | Requests (with the start) | MB received (with the start) | A job's wait median / p99 | Messages of answers |
|---|---|---|---|---|---|
| unpaced | 5.55 s | 2,289 | 132.98 | 44.5 / 141.7 ms | 16,927 (one answer each) |
| `READER_PACING` | 5.01 s | 2,262 | 132.76 | 41.0 / 102.6 ms | 6,230 (at most 31 answers, 1,020,440 B; at most 2 in flight a port) |

(The request counts move by 1 % with the timing of the asks, as the merge of a turn's ranges does; the bytes
asked are 120.08 MB in both.)

### The proof in counts (tests/unit/terrain-core/readerPacing.test.ts)

- without a pacing every answer is a message of its own, posted the moment the source has it, nothing said back;
- paced (three pacings, a channel whose deliveries the test holds): never more than `inFlight` messages the client
  has not taken; the first `inFlight` answers leave alone, the rest in messages of at most `batchBytes` (one answer
  at least: a bound below the largest tile sends every answer alone), exactly the messages the sizes say in the
  order asked; one `taken` back per message and one message out per `taken`; the same bytes for the same asks;
- an answer leaves at once and alone while fewer are in flight; a source's error and the reader's stats go through
  the pace; a pacing that cannot pass is refused;
- a further port (a tile worker's) is paced on its own; over real channels every answer arrives, in fewer
  messages than answers;
- THE SAME BITS: the fixture's Earth and Moon pyramids made resident over a paced reader (with an intake, as on the
  page) and over an unpaced one hash (sha-256 of every resident tile) to what the source itself gives.
  The existing cases (intake.test.ts, the guard) are unchanged and green.
