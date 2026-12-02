# Hand-off: terrain-artefacts

Two artefacts in the baked terrain of the Earth and the Moon, found by the exhaustive pass of
`tools/bodies/terrain-bounds-home.ts` (docs/handoff/solar-system-sim.md R2.9): their cause, the fix in the bake
tools, the affected tiles re-baked from the sources the project already uses, and what was left alone.

**State of this note: IN PROGRESS (2026-12-01).** Sections 1 to 3 (causes, rules, tools) are final. The numbers of
sections 4 onward are filled in as each step is run; a section that says "not yet run" has not been.

## 1. The causes

### 1.1 The Earth: the SOURCE holds the rings (not a sign error in the bake)

ETOPO 2022 15 arc-second (the global height source, `tools/bake/earth/etopo.py`) merges a land model, whose cells
are fractional metres, with bathymetry, whose cells are whole metres. Around many oceanic islands the cells
between the land model's coast and the sound sea floor are WHOLE NUMBERS ABOVE SEA LEVEL THAT CLIMB TOWARD THE
ISLAND: a ring one to three cells (0.5 to 1.4 km) wide and kilometres high, the sea floor's slope continued upward
where it should have met the shore. The bake sampled it faithfully (Catmull-Rom at level 7, area averages below).

Evidence:
- The source tile `ETOPO_2022_v1_15s_S15W030_surface.tif`, fetched again on 2026-12-01 (file date 2022-09-29),
  around Trindade (20.49 S 29.34 W), one row of cells west to east through the maximum, metres:
  `-443 -334 158 1873 3729 5193 | 168 221 36 | 1337 1039 713 292 -100`. The three cells between the bars are the
  land model (fractional values; 49 such cells, 9.85 km2: the island's published 10.1 km2, top 478 m); every cell
  of the ring is a whole number. Outside the ring the sea floor is smooth and falls at about 140 m a cell.
- The first bake's own record of each source tile's maximum (`data/cache/earth/state/etopo_copied`, written when
  the tiles were copied on 2026-11-10; a copy is kept in `out/scratch/terrain-artefacts/evidence/`): 35 of the 288
  tiles had a whole-number positive maximum, among them S15W030 5,193 m (Trindade and Martin Vaz are the only land
  in it), S15W015 3,478 m (St Helena), N00W045 3,677 m (Fernando de Noronha), N00E120 5,264 m (Alor / Pantar),
  S30W015 3,600 m (Gough), N00W165 2,683 m (Penrhyn), S15W135 2,893 m (Mangareva), N15E150 2,090 m (Kosrae).
- `bake.py coastfix-plan` (section 3) builds the memmap of the first bake again and gives every stored tile that
  reads a ring cell byte for byte (section 4): the tools reproduce the artefact from the source as published.

### 1.2 The Moon: the sampler's rule toward the poles (not a seam of a polar product)

The Moon's global levels come from ONE product, the equirectangular LOLA 118 m mosaic; no polar product is in the
bake. `tools/bake/moon/sampling.py` (`EquirectPyramid.sample`) averages a sample's ground footprint with up to 8
taps in longitude, and where the footprint is wider than 8 source pixels (poleward of 82.82 degrees: 1 / cos lat >
8) it moved to a COARSER MIP until 8 taps covered the width. A mip is coarser in latitude too, so every level was
blurred ALONG THE MERIDIAN by 1 / (8 cos lat): 1.4 x at 85 degrees, 5.6 x at 88.7 degrees, 36 x at 89.8 degrees,
and at the pole itself the top mip (block means over 60 km). The result is a starburst of radial streaks around
each pole and craters smeared flat (Shackleton, on the south pole), in EVERY level including the resident ones. It
is not a square: R2.9's four places at 88.73 degrees and longitudes +-45 and +-135 are the centres of the four
level-6 tiles that meet at the pole, where the difference to level 3 (blurred four times more) peaks.

Evidence: `heights_polar.py check` (section 3) runs the first bake's rule on the polar rows of the same file,
fetched again by range, and gets every stored value of every polar tile of every level (section 5);
`tools/bake/moon/test_sampling_polar.py` shows the two rules on a synthetic body; the pictures of section 8.

**The same sampler bakes the 25 away bodies** (`tools/bake/planet/source.py` builds an `EquirectPyramid`) and the
Moon's albedo (`albedo.svs_pyramid`): their polar caps carry the same blur. Not touched here (not this job's
bodies or layers); `exact_polar=True` is the switch.

## 2. The rules

### 2.1 Earth: `tools/bake/earth/coastfix.py` (CFG v1)

W = the source cells that are a whole number of metres above 0. A GROUP is an 8-connected set of W (longitude
wraps). A group is an OVERSHOOT when
1. it touches the sea (a neighbour at or below 0 m);
2. its highest cell stands at least 500 m above the highest land-model cell (positive, not in W) within 3 cells of
   the group, or above sea level where there is none;
3. it has a shore: land-model cells within 3 cells, or a sea cell that it encloses (a lagoon);
4. it is a ring, not a land mass: at most 5,000 cells;
5. it lies equatorward of the polar prefilter (61.31 degrees).

Every cell of an overshoot group becomes SEA FLOOR: the harmonic interpolation (each cell the mean of its four
neighbours, to a fixed point) between the sound sea cells around the group and sea level at the land cells around
it, at most -1 m. Land-model cells and sea cells are never changed.

Why rules 3 to 5: a survey of every source tile with a positive cell (249 tiles) found 10.2 million W cells in
641,515 groups. Whole metres are also what ETOPO holds for REAL land in places: the Caucasus is one group of
822,975 cells that touches the Caspian (below sea level) and passes rules 1 and 2; Lake Victoria's surface is a
group of 287,373 cells at 1,134 m; Visokoi (South Sandwich) and Silhouette (Seychelles) are whole islands without a
land-model cell; the islands off the Antarctic Peninsula likewise. The water mask's own source (MODIS MOD44W) was
tried as the judge of land and is NOT used: it holds no land at Visokoi and twice St Helena's area as land.

### 2.2 Moon: `EquirectPyramid(exact_polar=True)`

The mip stays the footprint's own and the number of longitude taps grows with the width (the whole row at the
pole). Bit-identical to the first rule wherever the footprint is at most 8 pixels wide, so nothing equatorward of
82.82 degrees can change; `heights_polar.py` re-samples exactly the vertices poleward of it.

## 3. The tools, and how to run them

Every step through the gate (`node tools/dev/heavy.mjs --class=bake -- <command>`).

**Earth** (`python -I tools/bake/earth/bake.py <step>`; runs in the bake venv):
- `coastfix-plan`: deletes the stale copy records, downloads the 288 source tiles again (4.8 GB, the bake's own
  downloader) and builds the 7.5 GB memmap exactly as the first bake had it; finds the overshoot groups; lists the
  level-7 tiles whose samples can read a repaired cell; PROVES that `heights.l7_tile` on this memmap and
  `hpyramid.downsample_tile` on the stored children give every candidate tile of levels 7 to 4 byte for byte.
  Writes nothing to the tile set (`data/cache/earth/work/coastfix-plan.json`).
- `coastfix-apply`: writes the repaired cells into the memmap, re-bakes the candidates of level 7 and then of
  levels 6, 5, 4 (each from the stored level below, the bake's own code), writes the tiles that differ; then the
  water mask of the same tiles. The first bake's tiles are kept under `data/cache/earth/work/coastfix-backup/`.
- `coastfix-albedo`: fetches the Blue Marble quadrants again, re-samples the albedo of the changed level-7 tiles
  with the normals of the repaired heights (unchanged neighbours are sampled as a control and must come out byte
  for byte), then the land cover of the same tiles.
- `coastfix-resident`: what the repair would change in the resident levels 0 to 3. A REPORT: no tile is written.
- Record: `tools/bake/earth/coastfix.json` (groups, tiles with old and new checksums, the resident report).
- A bake FROM SCRATCH repairs the source in `etopo.build_memmap` before the polar prefilter, so every level
  derives from the repaired source, the resident levels included (section 7).
- Also fixed: `etopo.delete_memmap` left the copy and prefilter records behind, so a later `build_memmap` found
  every tile "already copied", created an empty memmap and marked it ready. It now deletes them, and
  `build_memmap` refuses copy records without a memmap.

**Moon** (`data\cache\moon\venv\Scripts\python.exe -I tools/bake/moon/heights_polar.py <step>`):
- `fetch`: the two polar bands of the same file (4,096 rows each, 1.5 GB) by HTTP range at the cached strip offsets.
- `check`: the first bake's rule on those rows against every stored vertex poleward of 77 degrees of every polar
  tile of levels 0 to 6, and the encoder against every file.
- `bake`: re-samples the cap vertices of levels 4 to 6 (`heights_global.EXACT_POLAR_MIN_LEVEL`); the first
  bake's tiles are kept under `data/cache/moon/work/polar-backup/`.
- `resident`: what the exact rule would change in levels 0 to 3. A REPORT: no tile is written.
- `cleanup`: deletes the fetched bands. Record: `tools/bake/moon/polar-rebake.json`.
- `heights_global.py` (the full bake) uses the exact rule from level 4 up and the first rule below, so it
  reproduces the tile set as it now is.

**What is NOT touched, on purpose**: the manifests (`data/tiles/earth/manifest.json`, `data/tiles/moon/manifest.json`)
and with them the contentHash of both tile sets; the unit records of the Earth bake (`data/cache/earth/state`:
`manifest.build_hash` reads them); every tile of levels 0 to 3 of every layer. The mission's golden test asserts
the contentHash of both sets (`tests/mission/full-mission.test.ts`), 33 reference checkpoints record it, the boot
pack holds both manifests and the level 0-3 tiles. SO TWO TILE SETS NOW CARRY THE SAME contentHash: the one before
this job and the one after, which differ in the tiles listed in sections 4 and 5. The pack INDEX hash tells them
apart (section 9). The contentHash should move when the lead moves the resident levels (section 7).
