# Hand-off: terrain-artefacts

Two artefacts in the baked terrain of the Earth and the Moon, found by the exhaustive pass of
`tools/bodies/terrain-bounds-home.ts` (docs/handoff/solar-system-sim.md R2.9): their cause, the fix in the bake
tools, the affected tiles re-baked from the sources the project already uses, and what was left alone.

**State (2026-12-02): STEP ONE IS DONE AND COMMITTED** (the Earth's levels 4 to 7, the Moon's 4 to 6, what derives
from them, the content hashes, the guard, the local packs, the bounds) by the first builder. **STEP TWO (the
resident levels 0 to 3, ordered by the lead on 2026-12-02) IS DONE AND COMMITTED by a second builder** (section
12): 233 resident files patched locally, the original mission's state hash unchanged (`d534fd6218d2189d`), so
the correction stands; content hashes earth `2344143b520fd3c4`, moon `76a83c421fcae8c9`. Three things wait for
someone who may do them (the commands and final hashes are in section 9.0):
- the BUCKET is behind the local packs: `npx tsx tools/pack/cli.ts upload --sets=earth,moon
  --boot=bfcb7fec5ce7cf783a578ac9bc63908a` has NOT been run;
- `tests/mission/golden.json` still names the old tile hashes, so the mission suite is 38 of 39 with the flight's
  state hash unchanged; re-recording its two `tiles` lines needs the user's consent and was not attempted;
- the 33 reference checkpoints record the old tile hashes (the lead's records agent; sections 10, 12.6).
And one finding for the lead: the Earth's proven bound did not fall (5,875 m), for a reason that is not the
rings (section 12.3, 4 and 12.7).

Sections: 1 causes, 2 rules, 3 tools, 4 the Earth's numbers, 5 the Moon's numbers, 6 the proofs of step one,
7 the resident levels (what is wrong in them, not written), 8 scan, bounds, tests, mission, 9 packs and the
deploy step, 10 what is not fixed, 11 reference checkpoints, 12 step two (the second builder's), 13 the first
builder's notes for step two. (Sections 5 and 7 were written before 4, and 12 before 8: they stand in that order
below.)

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

**What is NOT touched in step one**: every tile of levels 0 to 3 of every layer, every regional tile, and the unit
records of the Earth bake that the dependent steps read (`data/cache/earth/state`). **The manifests DO get their
new contentHash in the same step that changes a tile** (the lead, 2026-12-02: content hashes are truth; the first
runs of this job had kept them, because the mission's golden test asserts them, and were stamped afterwards with
`coastfix-manifest` and `heights_polar.py stamp`): section 6.

## 5. The Moon: what was run, and the numbers

`heights_polar.py fetch` (1.51 GB in 52 s), `check`, `bake`, `resident` on 2026-12-02 (UTC); record
`tools/bake/moon/polar-rebake.json` (per tile: key, vertices changed, largest change with its place, old and new
SHA-256 and bytes).

**check (the cause, proven).** 234 polar tiles of levels 0 to 6; all 14,159,602 stored vertices poleward of 77
degrees compared with the first bake's rule evaluated on the fetched rows: **0 differ** (levels 0 to 6: 5,498,
23,416, 90,680, 356,920, 1,340,184, 3,211,032, 9,131,872 vertices). The encoder keeps the heights of all 234
files (178 byte for byte; the other 56 differ in the offset field only, which the first bake chose from the
unrounded extremes).

**bake (written).** Every tile with a vertex poleward of 82.82 degrees, levels 4 to 6: **208 tiles**
(17,229,444 -> 17,389,806 bytes), none elsewhere:

| Level | Tiles (north + south) | Vertices changed | Largest change, north | Largest change, south | The pole itself, north / south |
|---|---|---|---|---|---|
| 4 | 12 + 12 (x 6..9, y 6..9 without the corners, faces 4 and 5) | 361,569 | 1,033 m at 89.86 N | 2,470 m at 89.92 S 135 W (-1,062.5 -> 1,407.5) | -785 -> -10.5 / -552 -> 1,239.5 |
| 5 | 24 + 24 | 1,277,242 | 1,013 m at 89.88 N | 2,461 m at 89.96 S | -752 -> -8.5 / -458.5 -> 1,241.5 |
| 6 | 68 + 68 | 4,161,506 | 985 m at 89.95 N | 2,447.5 m at 89.98 S | -772 -> -8.5 / -206.5 -> 1,240 |

The south pole stands on the rim of Shackleton at 1,240 m in all three levels (the first bake had it at -206 to
-552 m, a different value in every level); the north pole at -8.5 m.

**Against the source on a dense grid** (`out/scratch/terrain-artefacts/moon_verify.py`: 795,000 points per pole,
every 400 m out to 8.5 degrees; the stored level's Catmull-Rom surface minus the bilinear of the raw 118 m cells;
RMS / largest, metres, by polar distance; the last column is the control beyond the cap, never touched):

| | 0-0.2 deg | 0.2-0.5 | 0.5-1 | 1-2 | 2-3 | 4-5 | 6-7.18 | 7.18-7.6 (control) |
|---|---|---|---|---|---|---|---|---|
| south L6 before | 566 / 2,347 | 159 / 772 | 38 / 285 | 12 / 221 | 6.1 / 105 | 3.3 / 175 | 2.8 / 199 | 2.4 / 89 |
| south L6 after | 6.4 / 88 | 3.7 / 32 | 3.2 / 34 | 2.9 / 113 | 2.8 / 98 | 2.8 / 171 | 2.8 / 200 | 2.4 / 89 |
| north L6 before | 335 / 990 | 105 / 415 | 39 / 386 | 16 / 155 | 7.8 / 113 | 3.9 / 125 | 3.1 / 211 | 2.9 / 177 |
| north L6 after | 3.2 / 21 | 3.1 / 39 | 2.9 / 39 | 2.9 / 82 | 3.2 / 98 | 3.2 / 111 | 3.0 / 208 | 2.9 / 177 |
| south L5 before / after | 649 / 2,515 -> 7.3 / 63 | 297 -> 5.5 | 99 -> 5.6 | 34 -> 5.0 | 16.5 -> 5.3 | 7.2 -> 5.1 | 5.3 -> 5.2 | 5.0 |
| south L4 before / after | 980 / 2,512 -> 14.6 / 80 | 642 -> 12.9 | 217 -> 13.4 | 87 -> 12.7 | 42 -> 13.6 | 19 -> 12.5 | 13.7 -> 13.2 | 13.3 |
| north L5 before / after | 529 / 1,016 -> 5.9 / 30 | 175 -> 6.2 | 81 -> 6.5 | 40 -> 6.5 | 22 -> 6.6 | 9.8 -> 6.7 | 6.5 -> 6.4 | 6.1 |
| north L4 before / after | 691 / 1,038 -> 15.4 / 95 | 299 -> 18.9 | 154 -> 18.2 | 87 -> 18.8 | 53 -> 18.6 | 26 -> 17.5 | 16.8 -> 16.2 | 15.7 |

After, every ring of every level sits at the control's RMS (the footprint's own smoothing: 2.5-3 m at level 6, 5-7
m at level 5, 13-19 m at level 4; the largest values are crater walls and are the same in the control). No step
at the old cap edge: the rings either side of 7.18 degrees read 2.8 and 2.4 m (south L6), 3.0 and 2.9 m (north).

**resident (a report: NOTHING WRITTEN).** See section 7.

**Not rebuilt for the Moon, because nothing derives from these heights**: the albedo (its de-shading reads the
LOLA source directly and fades out by 69 degrees), the manifest (coverage and scales unchanged). The declared
elevation range (-9,130 .. 10,790 m) is not from the poles: the re-baked tiles span -5,030 .. 6,122 m within 3.6
degrees of the south pole.

## 7. THE RESIDENT LEVELS: the artefacts are in them too. NOT TOUCHED: the lead's decision

(AS IT STOOD AT THE END OF STEP ONE. Step two, section 12, has since written exactly what this section reports,
tile for tile and to the half metre.)

Both artefacts reach levels 0 to 3 (the resident pyramid: the stable surface of the simulation, the boot pack, the
far views). Nothing of them was written. What follows is what the tools WOULD write, computed and thrown away
(`heights_polar.py resident`, `bake.py coastfix-resident`; per tile in the two records under `resident`).

### 7.1 The Moon: 26 resident tiles, up to 2,500 m off within 7.18 degrees of the poles

| Level | Tiles (face 4 = north, 5 = south) | Vertices that would change | Largest change, north | Largest change, south | The pole, north / south |
|---|---|---|---|---|---|
| 0 | 4/0/0/0, 5/0/0/0 | 803 + 804 | 855.5 m at 87.28 N | 2,263.5 m at 88.10 S (-1,749 -> -4,012.5) | -716.5 -> -240 / -745.5 -> 176 |
| 1 | x 0..1, y 0..1 on both faces (8) | 3,551 + 3,567 | 1,366.5 m at 87.94 N | 2,211.5 m at 89.37 S | -765.5 -> -13.5 / -306 -> 626.5 |
| 2 | x 1..2, y 1..2 (8) | 13,166 + 13,238 | 1,620.5 m at 89.10 N | 2,392 m at 89.60 S | -793.5 -> -1.5 / -476 -> 1,029 |
| 3 | x 3..4, y 3..4 (8) | 49,416 + 49,016 | 1,305 m at 89.12 N (-1,455.5 -> -2,760.5) | 2,499.5 m at 89.84 S (-1,221 -> 1,278.5) | -858 -> -13.5 / -481.5 -> 1,202.5 |

RMS of the change over the cap's vertices of a level-3 tile: 74 m (north), 127 m (south); nothing equatorward of
82.82 degrees would move.

**What this costs NOW (levels 4 to 6 right, level 3 not).** On a 300 m grid inside the caps
(`moon_resident_effect.py`; sampled, the proof is the bounds tool's), ground minus stable surface:

| | South, largest | North, largest |
|---|---|---|
| level 6 as first baked - level 3 as stored | +2,411 m (R2.9 proved 2,423) | +1,004 m (R2.9: 1,007) |
| level 6 re-baked - level 3 as stored (the tree now) | **+2,643 m** at 89.81 S | **+1,319 m** at 89.38 N |
| level 6 re-baked - level 3 corrected (not done) | **+243 m** | **+262 m** |

So the Moon's proven bound does NOT fall with this job: it RISES by about 220 m at the south pole, because the
ground there is now the real one (Shackleton's rim at 1,240 m, its floor below -2,800 m) and the stable surface is
still the smear. With the 26 resident tiles corrected the caps would sit near 250 m and the Moon's bound would be
the 797 m of 67.11 N.

**What a corrected resident tile would change**: the stable surface under any flight within 218 km of a lunar pole
(by up to 2.5 km: altitude above the stable surface, the terrain regime's trigger, impact prediction on rails,
the map's ground); the bytes of 26 tiles of the boot pack (it holds the Moon's height levels 0 to 3) and so the
boot pack and `deploy/boot-manifest.json`; the Moon's contentHash once the manifest states the new bake, hence
`tests/mission/golden.json` (its tile hashes; the mission flies near the lunar equator and should keep its state
hash, to be flown to know), the terrain guard's two files, and the reference checkpoints that show the whole Moon
(`translunar-moon`, `lunar-terminator-20000km`, `lunar-terminator-5000km`: a few pixels at the polar limb). To do
it: set `heights_global.EXACT_POLAR_MIN_LEVEL = 0` and run `heights_polar.py fetch`, `bake` (it then writes the
caps of levels 0 to 6; levels 4 to 6 come out as they are).

## 4. The Earth: what was run, and the numbers

`bake.py coastfix-plan`, `coastfix-apply`, `coastfix-resident`, `coastfix-albedo` on 2026-12-02 (UTC); record
`tools/bake/earth/coastfix.json` (every group; per tile: key, samples or texels changed, largest change with its
place, old and new SHA-256 and bytes).

**plan (the cause, proven).** The memmap of the first bake built again from the 288 source tiles (4.8 GB fetched
again, 169 s to copy). On it, `heights.l7_tile` gives all 67 level-7 candidate tiles, and `hpyramid.downsample_tile`
on the stored children all 182, 223 and 208 candidates of levels 6, 5 and 4, **byte for byte** (0 differ). The
rule finds **65 overshoot groups, 9,006 source cells** among 10,217,855 whole-metre cells above sea level in
640,672 groups.

**The 65 groups** (the record has all; highest cell, m): Alor strait 8.25 S 124.51 E 5,264; Trindade 5,193;
Martin Vaz 3,846; Fernando de Noronha 3,677 / 3,370 / 1,802; Gough 3,600; St Helena 3,478; Mangareva (Gambier)
2,893 / 2,802 / 1,524 / 1,367 / 1,305; Penrhyn 2,683 / 2,422; Kosrae 2,090; Taongi 1,998 (by the lagoon clause);
Mangaia 1,996 / 1,677; Alejandro Selkirk 1,985; Robinson Crusoe 1,905; La Gomera 1,817 / 1,697 / 1,354 / 1,292 /
1,150 / 1,048; Moheli 1,710; Guadalupe 1,672; Christmas Island 1,633 / 1,313; La Palma 1,563; the north coast of
Cuba at 21.2 N 76.5 W 1,541 / 1,178 / 663; Porto Santo 1,533; Aldabra 1,489 / 965; San Ambrosio 1,365; Bering
Island 1,289; Pohnpei 1,281; the Desertas 1,192; Bonaire 1,065; Faraulep 956; Santa Luzia (Cape Verde) 944;
Oroluk 875; Chuuk 847; Eleuthera and Cat Island (Bahamas) 763 / 740 / 726; Mayotte 750; the Tuamotus (Hao and
three at 21.7 S 140.6 W) 691 / 725 / 662 / 552; Rongelap 703; Howland 614; Jaluit 613; 8.44 N 145.13 E (a bank)
603; the south coast of New Britain 593; Manuae 553; Mangole (Sula) 550; Nukufetau 519; Onotoa 511; the Yucatan
coast at 19.27 N 87.66 W 508.

**apply (written).** Heights, levels 7 to 4: **61 + 52 + 50 + 40 = 203 tiles** (faces 0 to 4; 15,116,437 ->
15,100,107 bytes); 41,880 samples of level 7 changed (11,705 / 3,721 / 1,487 in levels 6 / 5 / 4). The largest
change: 5,711.5 m at 8.25 S 124.51 E (5,704 -> -7.5 m) in 2/7/107/52; in levels 6, 5, 4 the same place: 5,085,
3,505.5, 2,239.5 m. The highest sample of the changed level-7 tiles falls from 5,704 m to 3,589 m (Teide, in a
tile that also holds a ring of La Gomera).

**The named islands** (`earth_verify.py`: the level-7 surface on a 100 m grid; published figures are a yardstick
only, from general references):

| Island | Published summit / area | Before: highest, land area | After: highest, land area | L6 / L5 / L4 highest, before -> after |
|---|---|---|---|---|
| Trindade | 620 m / 10.1 km2 | 5,160 m, 33.1 km2 | 474 m, 11.3 km2 | 3,354 / 2,341 / 965 -> 395 / 259 / 67 |
| St Helena | 818 m / 122 km2 | 3,502 m, 182.8 km2 | 720 m, 132.5 km2 | 2,655 / 2,054 / 848 -> 670 / 615 / 520 |
| Fernando de Noronha | 323 m / 18.4 km2 (26 with the islets) | 3,501 m, 49.0 km2 | 329 m, 21.2 km2 | 2,568 / 1,521 / 820 -> 105 / 66 / 24 |
| Gough | 910 m / 65 km2 | 3,614 m, 106.7 km2 | 851 m, 69.4 km2 | 2,534 / 1,721 / 831 -> 810 / 732 / 635 |
| Kosrae | 634 m / 110 km2 | 1,836 m, 150.9 km2 | 481 m, 135.6 km2 | 834 / 392 / 191 -> 391 / 263 / 190 |
| Mangareva (Gambier) | 441 m / about 30 km2 | 3,167 m, 195.6 km2 | 319 m, 119.1 km2 | 2,775 / 2,341 / 1,646 -> 277 / 220 / 95 |
| Penrhyn (atoll) | 5 m / 9.8 km2 | 2,688 m, 158.3 km2 | 101 m, 19.4 km2 | 2,294 / 1,786 / 761 -> 89 / 56 / -0.5 |
| Alor strait, 8.25 S 124.51 E | (the mountains of Alor beside it) | 5,554 m | 1,240 m (Alor itself, 8.34 S 124.60 E) | 4,624 / 3,314 / 2,082 -> 1,213 / 1,154 / 1,067 |
| Martin Vaz | 175 m / 0.3 km2 | 3,657 m, 10.3 km2 | -1.8 m, no land | 2,830 / 1,706 / 566 -> under the sea |
| Ascension (control: no ring) | 859 m / 88 km2 | 714 m, 106.8 km2 | 714 m, 106.8 km2 (unchanged) | 658 / 497 / 368, unchanged |

Tolerance: a level-7 sample is the Catmull-Rom of 463 m cell MEANS, so a sharp summit reads low, never high:
0 to 28 % under the published height here (Fernando de Noronha +2 %, Gough -7 %, St Helena -12 %, Trindade and
Kosrae -24 %, Mangareva -28 %); Ascension, which never had a ring, reads -17 %. Coastline: after the repair the
land is the footprint of the land model, 9 to 23 % over the published areas (a 300 m sample spacing and reef flats).
Three things to know: MARTIN VAZ no longer breaks the surface (the land model holds it as two cells of at most
14.5 m; what stood there was the ring); PENRHYN keeps a 101 m hill and MANGAREVA 119 km2 of land where the
published land is 30: whole-metre groups UNDER the 500 m threshold of the rule, which stay (section 10).

Pictures (looked at): `out/screens/terrain-artefacts/earth-trindade.png`, `earth-st-helena.png` (shaded level 7
and a west-east profile, before and after: a wall of 5.2 km and 3.5 km round the island, then the island alone),
`moon-poles-before.png`, `moon-poles-after.png` (levels 6, 5, 4, 3 at both poles: the starburst gone from 6, 5, 4,
Shackleton a crisp crater; level 3 keeps it), `moon-poles-profile.png` (level 6 against the raw source through
both poles: a 2.3 km notch at the south pole before, the line of the source after).

### 7.2 The Earth: 71 resident tiles would change, up to 1,118 m in level 3

`bake.py coastfix-resident` derives levels 3 to 0 from the repaired level 4 with the same code as the bake and
compares with the stored tiles (nothing written):

| Level | Tiles that would change (over 100 m / over 10 m) | The largest |
|---|---|---|
| 3 | 29 (23 / 28) | 1,118.5 m at Mangareva in 1/3/7/1 (1,135.5 -> 17 m); 964.5 m in 3/3/0/1 (the same island across the face edge); 933.5 m at the Alor strait in 2/3/6/3; St Helena 525 m (0/3/3/2: 111 -> -414); Penrhyn 425.5 m (1/3/5/3); Trindade 419 m (0/3/1/2: -138 -> -557); Gough 397.5 m (0/3/3/0); F. de Noronha 379 m (0/3/1/3); 8.44 N 145.13 E 322 m; Moheli 310 m; Guadalupe 201.5 m; Robinson Crusoe 184.5 m |
| 2 | 23 (7 / 21) | 321.5 m at Mangareva (1/2/3/0 and 3/2/0/0); 313 m at the Alor strait (2/2/3/1); 213 m at Penrhyn |
| 1 | 14 (2 / 11) | 165 m at Mangareva (1/1/1/0, 3/1/0/0); 95.5 m at the Alor strait |
| 0 | 5 (0 / 4) | 46.5 m at Mangareva (1/0/0/0, 3/0/0/0); 21 m at Trindade (0/0/0/0) |

**What this costs now**: where a ring stood, the stable surface (level 3) still carries its share of it: over
Mangareva it stands 1,118 m too high, over St Helena 525 m, over Trindade 419 m. The ground (levels 4 to 7) is
right; the stable surface there is a hill of a few level-3 samples (5 km each) that does not exist.
**What a corrected resident tile would change**: the stable surface within about 10 km of each of the 65 places,
by the amounts above; the bytes of the boot pack (Earth heights of levels 0 to 3) and its manifest; the guard and
the golden tile hashes again; the far views of the Earth in the reference set at the pixel level. The original
mission flies over none of the 65 places below the stable regime, so its state hash should hold; to be flown to
know. To do it: the same derivation with the write (the `resident_report` loop is the write minus the write),
then the water mask, albedo and land cover of levels 3 to 0 for the same tiles.
(The lead, 2026-12-02: the resident level stays byte-equal; the stable surface 280 to 380 m under the sea within
1 km of the Ka Lae pad is the smoothing of an island by the coarse level, not this artefact.)

## 6. Step one: the proofs that nothing else moved

**(b) Only the affected tiles changed.** A SHA-256 of every file of both tile sets was taken before the first
write and after the last of step one (`out/scratch/terrain-artefacts/hash_tiles.py`; the two inventories and the
table of changed files with old and new checksum and bytes are `out/scratch/terrain-artefacts/evidence/
tiles-before.tsv`, `tiles-after-step1.tsv`, `changed-step1.tsv`): **915,366 files before and after, 0 added, 0
removed, 958 changed, 914,408 byte-equal.** The 958:

| Body | Layer | Level 7 | Level 6 | Level 5 | Level 4 | Total |
|---|---|---|---|---|---|---|
| earth | height | 61 | 52 | 50 | 40 | 203 |
| earth | watermask | 58 | 48 | 46 | 39 | 191 |
| earth | albedo | 57 | 48 | 45 | 38 | 188 |
| earth | landcover | 57 | 48 | 39 | 21 | 165 |
| moon | height | - | 136 | 48 | 24 | 208 |

and `earth/manifest.json`, `moon/manifest.json`, `moon/regions.json` (the content hashes, below). Level, address,
old and new checksum of every tile: the two records (`coastfix.json`, `polar-rebake.json`) and `changed-step1.tsv`.
The affected set was FOUND, not assumed: on the Earth by the rule over every whole-metre cell of the source and a
superset of candidate tiles re-baked and compared byte for byte (6 of the 67 level-7 candidates and 126 / 99 / 86
of the candidates of levels 6 / 5 / 4 came out identical and were not written); on the Moon every tile with a
vertex the old rule touched.

**(a) The resident pyramid and the regions the mission flies.** No file of levels 0 to 3 of any layer of either
body is among the 958, and none of a regional level (Earth 8 to 12: Ka Lae and Madrakah; Moon 7 to 12:
Tranquillitatis): all byte-equal by the inventory. (Step two, section 12, is where resident tiles change.)

**What derives from the heights was rebuilt for the same tiles** (the Earth; nothing derives from heights on the
Moon's tile set):
- water mask: a texel whose height-sign fraction changed gets that fraction (the default rule of the mask:
  coastlines follow the height sign), every other texel keeps its stored value; levels 6 to 4 are the mean of
  the four stored children on the texels over a changed child. 16,994 / 6,432 / 2,472 / 947 texels in levels
  7 / 6 / 5 / 4. NOT evaluated again for the changed texels: the two MODIS rules of the mask (inland water above
  sea level, dry ground below it that is no part of the ocean): MODIS was not fetched for this;
- albedo: the bake's own de-shaded sample of the SAME imagery (the eight Blue Marble quadrants, fetched again)
  with the normals of the repaired heights: a ring's texels had been de-shaded with the slopes of a 5 km wall and
  as land. 199 neighbour tiles whose heights did not change were sampled as a control and came out byte for byte.
  16,836 / 4,754 / 1,407 / 473 texels;
- land cover: the classifier on the stored albedo, night lights, water mask and height of each changed tile
  (rings had been classed as rock and snow by their height), then the majority of the children: 11,880 / 2,339 /
  247 / 40 texels;
- night lights do not read heights; `globals/albedoLowRes.png` and the cloud map were left (0.35 degree pixels);
- normals, skirts, the coarse shading: nothing of these is stored in the tile sets; the renderer derives them at
  run time from the height tiles. The FRT1 header of each re-baked height tile carries its new range;
- the declared elevation ranges of the two bodies (`data/defs/bodies`: Earth -10,930 .. 8,850 m, Moon -9,130 ..
  10,790 m) did not come from an artefact (the rings stood under Everest; the lunar extremes are not polar).

**Content hashes** (the lead, 2026-12-02: a tile whose bytes change gets its new content hash in the same step;
`apply`, `albedo` and the Moon's `bake` now end with it): Earth `f5e6ef420bda7cea` -> **`3b11def6e1f052f5`**
(only the four `build` fields of height, watermask, albedo, landcover differ in the manifest); Moon
`597c5d666b132450` -> **`11fa952b2634d123`** (only `layers.height.build`). The Earth's records are named so that
they enter each layer's build hash but neither the global scope's nor a region's: `bake.py landcover` still finds
its 384 global units done (checked with EARTH_UNIT_MODE=dry).

**The terrain guard**, re-pinned with the lead's recorder (the lead's decision; old files kept in
`out/scratch/terrain-artefacts/evidence/terrain-guard.*.before.json`):
- heights (`--resample`; groups and directions unchanged, 7 lines of the file differ): MOON, group `uniform`:
  11 of 1,200 points changed on the collision query, 11 on the 25 m band, 14 on the 1,000 m band (indices 80,
  201, 480, 503, 504, 639, 750, 757, 1074, 1098, 1184 on all three; 238, 699, 907 on the 1,000 m band only); 0 of
  the 800 points of `landing:0.661471,23.435999`. The largest: #504 at 87.19 S 5.61 E, collision -2,638.69 ->
  -2,648.63 m; band 1,000 m -2,568.62 -> -2,627.33 m; #1184 at 87.39 S: 149.54 -> 187.51 m on the 1,000 m band.
  EARTH, group `uniform`: ONE of 1,200 points, #1116 at 33.75 S 80.62 W (the sea beside Alejandro Selkirk, whose
  ring was repaired), on the two band queries only and by less than a centimetre (-1,510.45 and -1,517.88 m to
  two decimals before and after); 0 on collision; 0 of the 3,000 points of the two sites and two pad fields.
  (Three of these points, Moon #238 and #907 and the Earth's #1116, lie outside what was re-sampled: the stored
  samples around them are the same; a re-written tile of level 4 or 5 holds them and the band query's arithmetic
  is not bit-stable against its new header. Earlier I told the lead "0 of the Earth's 4,200": it is 1, at the bit
  level.)
- tiles (`--tiles-replaced --footprint` with the 634 directories of the 955 changed tiles, `--changed earth/.
  --changed moon/.`): Earth 9,220 directories, 8,625 byte-identical, 594 of the footprint's 594 replaced, the root
  as named, 0 added, 0 violations; Moon 2,344 directories, 2,303 byte-identical, 40 of 40 replaced, 0 violations.
  The audit: `out/scratch/terrain-artefacts/evidence/guard-replaced-step1.json`.

## 9. Packs, and what the deploy step must do. THE BUCKET IS BEHIND THE LOCAL PACKS

### 9.0 THE FINAL STATE AFTER STEP TWO, and the two commands (2026-12-02; this supersedes the hashes below)

Step two (section 12) changed 233 resident files and stamped both manifests again; the packs and the boot pack
were rebuilt the same way (`tools/pack/cli.ts tiles`, `check`, `prune`, `boot`; 5 old packs dropped, 5 written):

| Set | contentHash: bucket -> step one -> **now** | Index: bucket -> **now** | Packs | To upload |
|---|---|---|---|---|
| earth | `f5e6ef420bda7cea` -> `3b11def6e1f052f5` -> **`2344143b520fd3c4`** | `a98a3b8296b684fa1e21397ecf6ff6ae` -> **`88e889011897d47c73d761beadcd06fb`** (4,971,666 B) | 72 -> 71; 33 in both | 38 packs + the index, 6.567 GB |
| moon | `597c5d666b132450` -> `11fa952b2634d123` -> **`76a83c421fcae8c9`** | `d0bf71642a10307c08252b60b8ef2ad9` -> **`7e45812555bfb214c789c430d9478977`** (1,658,921 B) | 27 -> 27; 18 in both | 9 packs + the index, 1.246 GB |
| boot | built from earth `2344143b520fd3c4`, moon `76a83c421fcae8c9`, client build `27b6d15117275575` | `5b7c3d4fe9256522a06c637853572595` -> **`bfcb7fec5ce7cf783a578ac9bc63908a`** (19,976,602 B) | | 1 object, 0.020 GB |

`cli.ts check` after the re-pack: moon 164,874 tiles, earth 750,486 tiles (10.72 GB) through the pack source
against the plain files, **0 mismatches**; `data/packs` 17.12 GB. Step one's boot pack `05306b43...` named tile
sets that no manifest states any more and was deleted locally (it was never uploaded); the tracked one
(`5b7c3d4f...`, what the bucket holds) is still local. The list of pack objects the bucket lacks:
`out/scratch/terrain-artefacts-2/evidence/changed-pack-objects-step2.json`.

**NOTHING WAS UPLOADED, no cloud resource was touched, `deploy/pack-sets.json` and `deploy/boot-manifest.json`
are as they were** (they state what is in the bucket and change only with the upload). Two commands are left,
neither run by this job:

1. **The user's, once they consent to re-recording the golden record's tile identity** (the flight is the same
   one: state hash `d534fd6218d2189d`, 596,915 steps):
   `MISSION_UPDATE_GOLDEN=1 node tools/dev/heavy.mjs --class=cpu -- npm run test:mission`
   The expected diff of `tests/mission/golden.json` is EXACTLY the two lines under `"tiles"`:
   `"earth": "f5e6ef420bda7cea"` -> `"earth": "2344143b520fd3c4"` and `"moon": "597c5d666b132450"` ->
   `"moon": "76a83c421fcae8c9"`; `hash`, `steps` and `node` must not move (if `hash` moves, do not commit it:
   something else changed). Until then the suite is 38 of 39 on that one assertion (`full-mission.test.ts:522`).
2. **The deploy step's, one upload for the bucket** (7.833 GB: 6.567 + 1.246 + 0.020; it also rewrites the two
   tracked deploy files, which are committed with it):
   `npx tsx tools/pack/cli.ts upload --sets=earth,moon --boot=bfcb7fec5ce7cf783a578ac9bc63908a`
   Until it runs a deploy serves the OLD tiles under the OLD manifests: consistent, with both artefacts.

### 9.1 After step one (the first builder's; the hashes of this part are superseded by 9.0)

Local packs rebuilt for the changed tiles only (the 47 old packs that held a changed tile were found through the
old index and deleted first, so `data/packs` stayed at 17.12 GB, under its 20 GB cap; `tools/pack/cli.ts tiles`,
`check`, `prune`):

| Set | contentHash, bucket -> local | Index, bucket -> local | Packs | To upload |
|---|---|---|---|---|
| earth | `f5e6ef420bda7cea` -> `3b11def6e1f052f5` | `a98a3b8296b684fa1e21397ecf6ff6ae` (4,971,726 B) -> `3c325891d246a2aa607db20569983649` (4,971,666 B) | 72 -> 71; 33 in both | 38 packs + the index, 6.567 GB |
| moon | `597c5d666b132450` -> `11fa952b2634d123` | `d0bf71642a10307c08252b60b8ef2ad9` (1,658,921 B) -> `e447b71d07f0907d45da3ef486d7b412` (1,658,921 B) | 27 -> 27; 19 in both | 8 packs + the index, 1.169 GB |
| boot | built from earth `ab20fdfc579d4015`, moon `597c5d666b132450` -> earth `3b11def6e1f052f5`, moon `11fa952b2634d123` | `5b7c3d4fe9256522a06c637853572595` (19,969,602 B) -> `05306b43e522bcdb53821910d92ad23f` (19,976,619 B) | client build 7bc21a26da2aba3d -> 27b6d15117275575 (the newest local one) | 1 object |

`cli.ts check` after the re-pack: every tile through the pack source against the plain files, **0 mismatches**
(moon 164,874 tiles; earth 750,486 tiles, 10.72 GB). The list of every changed pack object (path
`data/packs/<set>/<hash>.pack`, hash = the first 32 hex digits of its SHA-256, bytes; the 47 the bucket holds
that no local index names any more; the 46 new ones) is `out/scratch/terrain-artefacts/evidence/
changed-pack-objects-step1.json`, made by `pack_objects.py` from `deploy/pack-sets.json` and the local pointers.

**NOTHING WAS UPLOADED and no cloud resource was touched.** Until the deploy step runs
`npx tsx tools/pack/cli.ts upload --sets=earth,moon --boot=05306b43e522bcdb53821910d92ad23f` (7.74 GB; it also
rewrites the two tracked files below), a deploy serves the OLD tiles under the OLD manifests: consistent, with
the artefacts.

**`deploy/pack-sets.json` and `deploy/boot-manifest.json` are NOT updated** (the lead asked for it; the session's
permission system refused the write, and it was not worked round). They state what is IN THE BUCKET and the
deployed roles read them (`deploy/main.ts`: the pack-list service; `deploy/roles/shell.ts`: the boot manifest), so
as they stand a deploy keeps working on the old objects. The local stack reads `data/packs/*/current.json`
(`packSetsFromDir`), which is current; for the boot pack its launcher serves the tracked one WHILE THAT PACK IS
STILL LOCAL (`data/packs/boot/5b7c3d4f...pack`, which holds the old manifests: the Earth's of 2026-11-10, before
Madrakah, and the Moon's old one), so a client of the local stack that takes its manifests from the boot pack
finds no compiled bounds field for them (the provider answers null). Either the upload above, or deleting the
old local boot pack so that the launcher takes the newest, settles it: the lead's call.

## 10. What is NOT fixed (plainly)

- (DONE in step two, section 12: the resident levels 0 to 3 of both bodies carried both artefacts; they are
  corrected, and the Moon's bound of the stable surface fell from 3,125 m to 1,228 m. What step two itself
  leaves is section 12.7; the Earth's bound did not fall, for another reason.)
- **Whole-metre groups the rule leaves** (all in the record's `notTaken`): rule 3, no land-model cell near and
  no sea enclosed: the Gardner Pinnacles 861 m (24.99 N 168.01 W; really two rocks of 52 m), Funafuti 873 m
  (8.46 S 179.07 E; an atoll), Oroluk's second group 806 m (7.57 N 155.31 E; an atoll), 4.06 S 175.73 E 550 m
  (no island there that I know of); and two real islands held in whole metres, which is why the rule cannot
  take the four: Visokoi 1,181 m (published 1,005 m) and Silhouette 618 m (published 740 m). Rule 5: two groups
  on the Antarctic Peninsula's islands (real). Rule 4: 19 land masses and lake surfaces.
- **Rings under 500 m**: among the groups that touch the sea the survey counted 83 with an excess of 300 to 500
  m, 220 with 200 to 300 m and 694 with 100 to 200 m over the land model near them. Some are overshoot of the
  same kind at a smaller scale (Penrhyn keeps a hill of 101 m, Taongi 123 m, Mangareva 119 km2 of "land", the
  two specks either side of Trindade 134 m and 54 m), some are real coast in whole metres; the rule does not
  tell them apart and leaves them all. The known 20 to 50 m specks of bake-earth section 9 are of this family.
- **Martin Vaz** (0.3 km2) is under the sea at level 7: the land model holds it as two cells of 14.5 m at most.
- **The water mask of the changed texels is the height sign alone** (section 6); the mask's reference file of
  inland classes (`data/cache/earth/verify/watermask-inland`) was not rewritten.
- **Atoll lagoons are deep**: a repaired group far from land-model cells is filled from the sea around it (Onotoa
  down to -185 m, the bank at 8.44 N 145.13 E to -1,422 m): under water, as it should be, but not surveyed depths.
- **The same polar blur is in the 25 away bodies and in the Moon's albedo** (section 1.2): not touched.
- **`bake.py landcover` on a cleaned cache** finds its units done and then fails in `_top_levels` (the level-3
  intermediates are deleted by cleanup): as before this job, seen while checking; nothing is written by it.
- **The image gate**: `tests/browser/baselines.manifest.json` records the old tile hashes for all 33 checkpoints
  (the lead's records agent re-records them); until then the gate's custody check names the tile snapshot as
  changed (earth and moon) on every checkpoint.

## 11. Which reference checkpoints could show a changed tile

Changed tiles are levels 4 to 7 (Earth: within a few kilometres of the 65 places of section 4, all oceanic
islands and a few coasts; Moon: poleward of 82.82 degrees). A view shows them only where it draws those levels
there: from low altitude with one of the places, or a lunar pole, inside the horizon.
- CAN: the low-Earth-orbit views if their ground point is within about 1,600 km (200 km altitude) of one of the
  65 places: `leo-day`, `leo-terminator`, `leo-night` (FakeSim low orbit at the site's latitude, 19 degrees:
  the nearest repaired places to Hawaii are Howland, 3,000 km, and the Marshalls and Tuamotus beyond; the orbit
  crosses the tropics all round the globe, so it depends on the longitude the scene stands at), and the three on
  the real simulation in the parking orbit `sweep-hud-leo`, `sweep-cockpit-leo`, `sweep-separation-debris`
  (qa-leo's state vector: the same band of latitudes). At 200 to 300 km a ring of 2 km is a few pixels at most.
- CANNOT by geometry: `leo-nadir-day` / `leo-nadir-night` (30.2 N 31.3 E, Egypt, straight down); `shoreline`,
  `pad-*`, `ascent-*`, `sweep-app-*` (Hawaii: no repaired place within 3,000 km); `ocean-climb-*` (8 N 140 W
  looking east-south-east: open ocean to the horizon; the Marquesas are south); `parachute-descent`, `splashdown`,
  `reentry-peak-heating` (open Pacific); `translunar-earth`, `translunar-moon`, `lunar-terminator-20000km`,
  `lunar-terminator-5000km` (whole discs from far: they draw levels 0 to 3, which did not change in step one);
  `lunar-orbit-low-sun`, `sweep-lunar-orbit`, `lunar-touchdown`, `lunar-surface-cockpit` (near the lunar equator:
  from 100 km the horizon is 19.5 degrees away, the caps start 82.8 degrees from the equator).
- After step two (resident tiles) the whole-disc views of the Moon and the Earth could move by a few pixels at
  the polar limb and at the islands.

## 12. STEP TWO: the resident tiles (levels 0 to 3), by a second builder (2026-12-02)

The lead's order, in this order: (a) say what it amounts to before a tile is written; (b) a local correction,
proven per tile; (c) the original mission decides (state hash `d534fd6218d2189d`); (d) the commands for the user
and the deploy step; (e) look. Each part below is filled in as it is run; a part that says "not yet run" has not
been.

### 12.1 (a) What the artefact amounts to in the resident tiles (written BEFORE any resident tile)

From the two reports of step one (`coastfix-resident`, `heights_polar.py resident`: the fixed pipeline's value
minus the stored one, per tile in the records under `resident`; no tile written). The spacing of a level's samples
at a face centre: level 3 4.9 km (Earth) / 1.33 km (Moon), level 2 9.8 / 2.7, level 1 19.5 / 5.3, level 0 39 / 10.7.

**Earth: 71 height tiles; DERIVED FROM THE FINER LEVEL.** Every level below 7 is the full weighting of the stored
level above (`hpyramid.downsample_tile`: (1, 2, 1) / 4 in both directions over the bilinear surface of level L +
1), so the source of a corrected level-3 tile is the repaired level 4 on disk, of level 2 the corrected level 3,
and so on. The error is the ring's share of the average: it halves to quarters with each level.

| Level | Tiles | Samples off | The largest error, where | Next places |
|---|---|---|---|---|
| 3 | 29 | 728 (4 to 58 a tile) | **1,118.5 m** too high at Mangareva, 23.15 S 135.03 W (1/3/7/1: 1,135.5 m stored, 17 m right); 964.5 m at the same island across the face edge (3/3/0/1) | Alor strait 933.5 (2/3/6/3), St Helena 525 (0/3/3/2), Penrhyn 425.5 (1/3/5/3), Trindade 419 (0/3/1/2), Gough 397.5 (0/3/3/0), F. de Noronha 379 (0/3/1/3), 8.44 N 145.13 E 322 (1/3/1/4), Moheli 310 (0/3/7/2) |
| 2 | 23 | 406 (2 to 40) | **321.5 m** at Mangareva (1/2/3/0 and 3/2/0/0: 287.5 -> -34) | Alor strait 313 (2/2/3/1), Penrhyn 213 (1/2/2/1), St Helena 206.5 (0/2/1/1) |
| 1 | 14 | 271 (1 to 47) | **165 m** at Mangareva (1/1/1/0 and 3/1/0/0: -35 -> -200) | Alor strait 95.5 (2/1/1/0), Trindade 67.5 (0/1/0/0) |
| 0 | 5 | 179 (3 to 68) | **46.5 m** at Mangareva (1/0/0/0 and 3/0/0/0: -1,520.5 -> -1,567) | Trindade 21 (0/0/0/0), Alor strait 12 (2/0/0/0) |

Every error is the stored value TOO HIGH (a ring removed lowers the average), on faces 0 to 4 (none on the
south polar face). The other 6 x (64 + 16 + 4 + 1) - 71 = 439 resident height tiles of the Earth carry nothing.

**Moon: 26 height tiles; BAKED INDEPENDENTLY FROM THE SOURCE.** Every level is the LOLA mosaic filtered at the
level's own spacing (`heights_global.global_height`); no level reads another. So a resident level is corrected by
the fixed sampler (`exact_polar`) on its own cap vertices (poleward of 82.82 degrees), not from levels 4 to 6.
The error does NOT shrink with the level: it is the meridian blur of the old rule, the same at every level.

| Level | Tiles | Vertices off (north + south) | The largest error, north | The largest error, south |
|---|---|---|---|---|
| 0 | 4/0/0/0, 5/0/0/0 | 803 + 804 | 855.5 m at 87.28 N 9.46 E (-431.5 stored, 424 right) | **2,263.5 m** at 88.10 S 45.0 E, the floor of Shoemaker (-1,749 stored, -4,012.5 right) |
| 1 | 4 + 4 | 3,551 + 3,567 | 1,366.5 m at 87.94 N 49.40 W | **2,211.5 m** at 89.37 S 135 W (-754.5 -> 1,457) |
| 2 | 4 + 4 | 13,166 + 13,238 | 1,620.5 m at 89.10 N 119.74 E | **2,392 m** at 89.60 S 123.69 E (-313.5 -> -2,705.5) |
| 3 | 4 + 4 | 49,416 + 49,016 | 1,305 m at 89.12 N 124.70 E | **2,499.5 m** at 89.84 S 45 E, the rim of Shackleton (-1,221 -> 1,278.5) |

Both signs (rims stored too low, floors too high); RMS over a level-3 tile's cap 74 m (north), 127 m (south). The
other 6 x 85 - 26 = 484 resident height tiles of the Moon have no vertex in a cap.

**How the correction is written (the lead's rule of locality).** A corrected tile is the OLD tile's decoded
payload with the affected samples replaced: the header's scale and offset are kept, so every other sample is the
same 16-bit count as before and decodes through the same arithmetic; only the header's range (hMin, hMax) follows
the new samples. A bake from scratch would choose the offset from the new extremes and so could shift every count
of a tile whose extreme was in the artefact (the same heights, other bytes): that is why the tiles are PATCHED and
not re-encoded (step one's re-encoded tiles of levels 4 and 5 moved three guard points outside the re-sampled
area at the bit level, section 6).

### 12.2 (b) The correction, and the proof that it is local

**The tools** (each through the gate, `--class=bake`):
- `tools/bake/common/hpatch.py`: `patch(file, heights, mask)` writes samples into a stored height tile against its
  OWN scale and offset; it refuses a tile whose bytes are not this encoder's stream of its own counts (so "the
  same encoding" is checked on every tile it touches, not assumed). Test: `tools/bake/common/test_hpatch.py` (3).
- Moon: `data\cache\moon\venv\Scripts\python.exe -I tools/bake/moon/heights_polar.py bake-resident` (after
  `fetch`: the same two polar bands of the same LOLA file, 1.5 GB, deleted again by `cleanup`). The cap vertices
  of levels 0 to 3 from the exact sampler, patched in. `restore-resident` puts the first bake's tiles back.
- Earth: `data\cache\earth\venv\Scripts\python.exe -I tools/bake/earth/bake.py coastfix-resident-apply`. Level 3
  from the repaired level 4 on disk, 2 from the new 3, and so on, each candidate tile derived WHOLE by the bake's
  own `hpyramid.downsample_tile`, compared count by count with the first bake's tile and written as its patch;
  then the water mask, albedo and land cover of the same levels: a texel over a changed texel of the level above
  gets the bake's pyramid rule on its four stored children (the mean; the mean in linear light; the majority),
  every other texel its stored value. `coastfix-resident-restore` puts the first bake's tiles back. Neither step
  stamps the manifest (`coastfix-manifest`, `heights_polar.py stamp`: after the mission, 12.3).
- Records, per tile (address, samples changed, largest change and where, the farthest change, old and new SHA-256):
  `tools/bake/earth/coastfix.json` (`heights`, `watermask`, `albedo`, `landcover` under `3` to `0`,
  `residentProof`), `tools/bake/moon/polar-rebake.json` (`residentBaked`). The first bake's 233 resident files are
  kept beside step one's under `data/cache/earth/work/coastfix-backup/` and `data/cache/moon/work/polar-backup/`.

**Moon: 26 height tiles, nothing outside the caps.** "Outside" is measured on the two files as decoded: stored
counts that differ, and the largest change of height, over every vertex that is not in a cap.

| Level | Tiles | Vertices changed / all | Changed outside the cap | Largest change outside the cap | No change equatorward of |
|---|---|---|---|---|---|
| 0 | 2 | 1,607 / 134,162 | **0** | **0 m** | 82.8201 deg |
| 1 | 8 | 7,118 / 536,648 | **0** | **0 m** | 82.8201 deg |
| 2 | 8 | 26,404 / 536,648 | **0** | **0 m** | 82.8201 deg |
| 3 | 8 | 98,432 / 536,648 | **0** | **0 m** | 82.8199 deg |

133,561 of 1,744,106 vertices in all; the largest changes are those of 12.1 to the half metre (2,263.5 / 2,211.5 /
2,392 / 2,499.5 m). Scale and offset kept in all 26; encoded anew, 14 of the 26 would have got another offset.

**Earth: 71 height tiles, nothing beyond the pyramid's reach of a repaired ring.** The radius is measured from the
RING itself (the 41,880 level-7 samples that step one changed; the point the record names for a group can lie 40
km from the far end of a ring along a coast) and is the reach of the pyramid from level 7 down to the level
(1.42 x the sum of the sample spacings from level 6 to it). The tool refuses to write a level otherwise.

| Level | Candidates derived | Byte for byte as stored | Patched | Samples changed (of 67,081 a tile) | Stated radius | Farthest change from a ring | Changed beyond the radius | Largest change beyond it |
|---|---|---|---|---|---|---|---|---|
| 3 | 88 | 59 | **29** | 728 (4 to 58 a tile) | 15 km | 6.6 km | **0** | **0 m** |
| 2 | 53 | 30 | **23** | 406 | 30 km | 14.3 km | **0** | **0 m** |
| 1 | 23 | 9 | **14** | 271 | 55 km | 27.9 km | **0** | **0 m** |
| 0 | 6 | 1 | **5** | 179 | 110 km | 57.4 km | **0** | **0 m** |

The tiles, samples and largest changes are those of 12.1 exactly. The 99 candidates without a changed count are
the stored file under the bake's own encoder, byte for byte: the derivation reproduces the first bake bit for bit,
so a changed count is the artefact and nothing else. Scale and offset kept in all 71; encoded anew, 14 of the 71
(9 of level 3, 5 of level 2) would have got another offset and every count of them would have moved.

**What derives from the heights, same levels** (Earth; nothing derives from the heights in the Moon's set): water
mask 29 + 22 + 14 + 5 tiles (375 / 170 / 92 / 67 texels of 65,536 a tile), albedo 27 + 17 + 9 + 3 (145 / 44 / 20 /
8 texels), land cover 8 + 2 + 0 + 0 (10 / 2 texels); the encoder gives the stored file of every one of these 136
tiles from its stored texels, so only the listed texels differ. Night lights do not read heights.

**Against the inventory taken before the first write of this job** (`out/scratch/terrain-artefacts/evidence/
tiles-before.tsv`; `out/scratch/terrain-artefacts-2/inv.py resident`): of the 3,570 files of levels 0 to 3 of both
bodies (5 layers x 510 on the Earth, 2 x 510 on the Moon), **233 changed and 3,337 are byte-equal**: earth height
29 / 23 / 14 / 5, watermask 29 / 22 / 14 / 5, albedo 27 / 17 / 9 / 3, landcover 8 / 2 (levels 3 / 2 / 1 / 0), moon
height 8 / 8 / 8 / 2; no file added or removed. Just before the first write the same check gave 0 changed. The list
with old and new checksum and bytes: `out/scratch/terrain-artefacts-2/changed-resident.tsv`. (The inventory of
all 915,366 files after the last step: 12.3.)

### 12.3 (c) The original mission decided: THE CORRECTION STANDS

**The flight on the corrected resident tiles** (`node tools/dev/heavy.mjs --class=cpu -- npm run test:mission`,
135 s, the manifests not yet stamped so that nothing but the tiles differed from step one): the flight log the
run writes, `out/mission/nominal.json`, has **`hash: d534fd6218d2189d`**, 596,915 steps. 38 of 39; the one
failure is the tile-identity line of the golden (`full-mission.test.ts:522`), as before step two. `golden.json`
was not touched and `MISSION_UPDATE_GOLDEN` was not used (9.0, command 1, is the user's).
**Read-outs: none moved.** The flight log against step one's (`evidence/mission-nominal-step1.json`), field by
field: of 1,696 leaf fields, 5 differ and all 5 are wall-clock timings (`wallSeconds`, `stats.stepMs`,
`stats.maxStepMs`, the two gates that quote milliseconds); every milestone's data (radar altitudes among them),
every observation, separation, debris and pilot-log entry is equal. (Whether the ground track passes over a
corrected sample BETWEEN two recorded read-outs was not examined: the state hash and the record say that
nothing the flight keeps depends on one.)

**So, in the lead's order:**
1. Content hashes (`heights_polar.py stamp`, `bake.py coastfix-manifest`): earth `3b11def6e1f052f5` ->
   **`2344143b520fd3c4`** (the four `build` fields of height, watermask, albedo, landcover and nothing else in
   the manifest), moon `11fa952b2634d123` -> **`76a83c421fcae8c9`** (`layers.height.build`; the registry entry
   `global-polar-caps` now names 234 tiles). `heights_global.EXACT_POLAR_MIN_LEVEL` is 0: the Moon's full bake
   uses the exact rule at every level.
2. Packs and the boot pack: section 9.0.
3. The terrain guard, with the lead's recorder (old files: `out/scratch/terrain-artefacts-2/evidence/
   terrain-guard.*.before-step2.json`):
   - heights (`--resample`, after an audit of every stored direction, `evidence/guard-heights-step2.json`):
     **0 of the Earth's 4,200 and 0 of the Moon's 2,000 points moved**, on the collision query and on both bands:
     uniform 0 of 1,200 + 0 of 1,200; `site:ka-lae-lc1` 0 of 800, `site:madrakah` 0 of 800, `pads:ka-lae` 0 of
     504, `pads:madrakah` 0 of 896, `landing:0.661471,23.435999` 0 of 800. The file's only change is its two
     `tilesetContentHash` lines (old -> new as in 1). That 2,400 uniform points, some of them inside the lunar
     caps (step one moved 14 of them), do not move at all is consistent with the guard's three queries reading
     levels 4 and finer only (its widest band, 1,000 m, is finer than level 3's spacing on both bodies; not
     checked in the guard's code): the resident pyramid is held by the tests of the bound instead (below);
   - tiles (`--tiles-replaced --footprint` with the 152 directories of the 233 files, `--changed earth/.
     --changed moon/.`): Earth 9,220 directories, **9,081 byte-identical, 138 of the footprint's 138 replaced**
     (707 files in them), the root as named, 0 added, 0 violations; Moon 2,344 directories, **2,329
     byte-identical, 14 of 14 replaced**, 0 violations (`evidence/guard-replaced-step2.json`). This reads every
     file of both sets against the recording made after step one.
4. The bounds pass, LAST (`node tools/dev/heavy.mjs --class=bake -- npx tsx tools/bodies/terrain-bounds-home.ts`,
   the tool not edited, 19 minutes; its record and the compiled field `src/terrain/provenFieldsHome.ts` committed):

   | Body | Data bound, before -> after | By level 4 / 5 / 6 (/ 7) | Bound | Field | The worst place now |
   |---|---|---|---|---|---|
   | moon (`76a83c421fcae8c9`) | 2,694 -> **797 m** | 2,693 / 2,667 / 2,656 -> **375 / 559 / 797** | 3,125 -> **1,228 m** | unit 16 -> 4 m, 35,328 -> 34,008 B | 66.76 N 2.29 W (6/4/45/31), the first place off the poles, as section 7.1 predicted; then 757 m at 80.91 N, 692 m at 11.61 S: no polar place among the ten |
   | earth (`2344143b520fd3c4`) | 5,077 -> **5,077 m** | 1,451 / 3,257 / 4,360 / 5,077, all as before | 5,875 m, as before | unit 16 m, 209,948 B, as before | 0.09 S 164.62 W (7/1/81/63), as before |

   The mission's regions keep their data bounds (pad 499 m, 30 km about it 836 m; landing 77 / 227 / 359 m);
   with the Moon's finer unit the envelope at the landing site reads 635 m (645) and its bound 507 m (508).

   **THE EARTH'S BOUND DID NOT FALL, AND THE RINGS ARE NOT WHY** (the lead: "if it does not, find out why").
   None of the ten worst places lies within 60 km of one of the 65 repaired groups, and step one had already
   taken the eight ring places out of the list; correcting level 3 at the rings changes the bound only there.
   All ten are STEEP SEAMOUNTS whose top is at or near the sea surface, counted whole over a stable surface 4
   to 5 km down since R2.10's sea rule (a cell whose ground can stand above the sea, the amplification's 796 m
   included, counts its whole height over the stable surface): ground 199, 563, -408, 525, -122, -388, -560,
   505, -106, -354 m. The leader was looked at in the source (`ETOPO_2022_v1_15s_N00W165`, fetched again and
   deleted): three cells of -65 m on a summit whose flanks fall to -5,400 m within four cells (1.9 km); NO cell
   above the sea. The baked level 7 has ONE sample at +164 m there: **the Catmull-Rom of the level-7 bake
   overshoots a needle** ((9 x -65 x 2 + 1,225 + 1,863) / 16 = +120 m in one dimension). So this is a third
   thing, of another kind than the two artefacts of this job, NOT touched: a phantom rock of 164 m in the open
   ocean at 0.09 S 164.62 W (and 442 m at 12.16 N 112.94 E, 206 m at 16.32 N 119.17 E, which were not looked at
   in the source), and a bound that these needles hold at 5,077 m. Under R2.9's definition (the smaller of the
   height over the stable surface and over the sea) the first place would be K2 at 2,266 m.
5. `node tools/dev/heavy.mjs --class=cpu -- npx vitest run tests/unit/terrain-core tests/unit/sim-island` after
   the bounds pass: **37 files, 293 of 293** (the guard on its new pins; the dominance tests: every stored sample
   of the finest tiles under the provider's stable surface plus the field, on both bodies).
   `tools/bake/common/test_hpatch.py` 3 of 3 (in both bake environments).
6. **The mission again, on the FINAL state** (the new content hashes and the new field: the Moon's field now
   rounds to 4 m, so the trigger of the terrain regime at the landing site is not the same number as before):
   `out/mission/nominal.json` has **`hash: d534fd6218d2189d`**, 596,915 steps, tiles earth `2344143b520fd3c4`,
   moon `76a83c421fcae8c9`; 38 of 39 (the same one assertion). Against step one's flight log: 7 of 1,696 fields
   differ, the 5 wall-clock ones and the two tile hashes; no read-out moved. Copies:
   `out/scratch/terrain-artefacts-2/evidence/mission-nominal-final.json`, `mission-run-final.log` (and
   `-tiles-only` for the first flight).
7. **The inventory of every tile file after the last step** (`hash_tiles.py`, the first builder's;
   `out/scratch/terrain-artefacts-2/evidence/tiles-after-step2.tsv`, against `tiles-after-step1.tsv`; the table
   of changed files with old and new checksum and bytes is `evidence/changed-step2.tsv`): **915,366 files before
   and after, 0 added, 0 removed, 236 changed, 915,130 byte-equal.** The 236 are the 233 resident files of 12.2
   (earth height 29 / 23 / 14 / 5, watermask 29 / 22 / 14 / 5, albedo 27 / 17 / 9 / 3, landcover 8 / 2; moon
   height 8 / 8 / 8 / 2) and `earth/manifest.json`, `moon/manifest.json`, `moon/regions.json` (the content
   hashes). No tile of level 4 or finer and no regional tile moved in step two.

### 12.4 (d) For the user and the deploy step

Section 9.0: the final hashes, the command that re-records the golden record's two tile-identity lines (the
user's consent; not run, `golden.json` byte-equal to HEAD), and the one upload command with its size (not run;
`deploy/pack-sets.json` and `deploy/boot-manifest.json` untouched).

### 12.7 What step two leaves (plainly)

- **The Earth's proven bound is still 5,875 m (data 5,077 m)**: steep seamounts under R2.10's sea rule, and at
  least one of them lifted 229 m above its source by the level-7 bake's Catmull-Rom, to a rock of 164 m in the
  open ocean (12.3, 4). A third defect, the lead's to order: a monotone (overshoot-free) sampler at level 7 near
  such needles, or a look at whether the sea rule should count a top that the source holds under the sea.
- **The 33 reference checkpoints and `golden.json` name the old content hashes** (9.0; 12.6): the records agent
  and the user.
- **The bucket is two steps behind** (9.0).
- **What section 10 lists stays as it is**: rings under 500 m, Martin Vaz, the water mask of changed texels by
  the height sign alone (the resident levels too: their texels are means of their children), the polar blur in
  the 25 away bodies and in the Moon's albedo.
- **A bake from scratch** gives the same resident HEIGHTS sample for sample but, for 14 of the Earth's 71 and
  up to 14 of the Moon's 26 corrected tiles, another offset field (so other bytes and another file hash): the
  live tiles are patches on purpose (12.1). Whoever bakes from scratch must expect the guard's tile pins and
  the content hash to move for that reason alone.
- **Kept for a restore**: the first bake's 233 resident files beside step one's 955 under
  `data/cache/earth/work/coastfix-backup/` and `data/cache/moon/work/polar-backup/` (47 MB);
  `bake.py coastfix-resident-restore` and `heights_polar.py restore-resident` put them back (then stamp, re-pack,
  re-pin and run the bounds pass again). Deleted: the fetched polar bands (1.5 GB), the one ETOPO tile fetched
  for the look at the source, step one's superseded boot pack.

### 12.6 Which of the 33 reference checkpoints could show a corrected resident tile

Resident tiles are what a view draws of ground that is FAR: a whole disc, or the ground toward the horizon from
orbit. What changed: on the Moon everything within 7.18 degrees (218 km) of a pole, by up to 2.5 km, in all four
levels (a starburst becomes craters: under the grazing sun of a pole that is a different pattern of light and
shadow, not a shift of a pixel); on the Earth 4 to 68 samples a tile at the 65 places (at most 1.1 km at level
3, 46.5 m at level 0) and 8 to 375 texels a level of colour and water mask.
- CAN, the Moon's caps: `translunar-moon`, `lunar-terminator-20000km`, `lunar-terminator-5000km` (the whole
  disc or most of it: each cap is 436 km of the 3,474 km disc, foreshortened at the limb; where the terminator
  or the limb crosses a cap the relief there is new).
- CAN, the Earth's islands, at the pixel level at most: `translunar-earth` (the whole disc: single samples and
  texels of levels 0 to 2 at the 65 places, where they are on the lit side); and the views from low orbit that
  section 11 already names for step one, if one of the 65 places lies inside their horizon, since the ground
  toward the horizon is drawn from the resident levels: `leo-day`, `leo-terminator`, `leo-night`,
  `sweep-hud-leo`, `sweep-cockpit-leo`, `sweep-separation-debris`.
- CANNOT by geometry: `leo-nadir-day` / `leo-nadir-night` (Egypt, straight down), `shoreline`, `pad-*`,
  `ascent-*`, `sweep-app-*` (Hawaii: no corrected place within 3,000 km), `ocean-climb-*`, `parachute-descent`,
  `splashdown`, `reentry-peak-heating` (open Pacific, no corrected place inside the horizon),
  `lunar-orbit-low-sun`, `sweep-lunar-orbit`, `lunar-touchdown`, `lunar-surface-cockpit` (near the lunar
  equator: the horizon from 100 km is 19.5 degrees away, the caps begin 82.8 degrees from the equator; the Earth
  in the lunar sky is a few pixels).
- All 33 record the tile sets' content hashes in `tests/browser/baselines.manifest.json` and so name both sets
  as changed until the lead's records agent re-records them (as after step one).

### 12.5 (e) Looked at: two islands and both poles, resident level and level 5, before and after

`out/scratch/terrain-artefacts-2/look.py` (bilinear samples of the stored tiles on a 300 x 300 grid, shaded; a
west-east profile of 1,200 points through the place; "before" is the first bake's tiles kept by the tools).
Pictures, all four Read: `out/screens/terrain-artefacts/resident-earth-mangareva.png`, `resident-earth-trindade.png`
(300 km across), `resident-moon-south.png`, `resident-moon-north.png` (460 km across, the pole in the middle).

| Place | Level 3 before | Level 3 after | Level 5 before -> after | Level 3 - level 4 (where a resident tile meets its children), largest on the profile |
|---|---|---|---|---|
| Mangareva | a block of land 25 km wide, 576 m on the profile (1,135 m at its top) | sea with a speck at the surface (14 m) | a ring of peaks to 1,043 m -> 137 m | 554 -> 234 m (rms 90 -> 36) |
| Trindade | an islet of 129 m with a wall on its west side | under the sea (-254 m: the island is smaller than a level-3 sample, as its neighbour seamount is) | a spike of 1,791 m -> the island, 191 m | 224 -> 404 m (below) |
| Moon, south pole | the starburst, 150 km wide; Shackleton absent (the pole at -480 m) | craters; the pole on Shackleton's rim (1,240 m) | the same starburst, smaller -> the same craters | 1,682 -> 136 m (rms 277 -> 28) |
| Moon, north pole | the starburst | craters | as the south | 934 -> 170 m (rms 155 -> 30) |

No spike and no square is left at level 3 or 5, and no step at the edge of a cap or of a patch: outside the
changed samples every profile is the old one to the last digit, and the largest change of level 3 on a whole view
is the artefact's own (1,017 m at Mangareva, 393 m at Trindade, 2,313 m and 1,240 m at the poles). What remains
between level 3 and its children is the smoothing of a coarser level, the size it has everywhere else on the
profile. ONE THING TO KNOW: at Trindade the corrected level 3 lies FURTHER below level 4 than the wrong one did
(404 m against 224 m): the phantom hill happened to stand where the real island is, and without it a 10 km2
island is averaged under the sea by 4.9 km samples, like the 280 to 380 m at the Ka Lae pad the lead already
ruled on. The stable surface there is now the bake's own average of the right level 4; the island's height
above it is in the bound (below).

## 8. The scan for outliers, the bounds, the tests, the mission (end of step one)

**Scan of every baked global height tile of the Earth, levels 4 to 7** (`out/scratch/terrain-artefacts/
scan_baked.py`, 130,560 tiles; "before" reads the first bake's tiles from the tools' backups). Criterion: a stored
vertex ABOVE SEA LEVEL that stands T or more above the mean of its two neighbours along a grid axis.

| | Level 7 | Level 6 | Level 5 | Level 4 |
|---|---|---|---|---|
| T = 1,000 m, before | 201 in 35 tiles | 43 in 13 | 29 in 10 | 15 in 4 |
| T = 1,000 m, after | 130 in 26 tiles | 5 in 4 | 1 in 1 | 13 in 3 |
| T = 500 m, before | 1,707 in 183 tiles | 481 in 83 | 1,317 in 144 | 3,968 in 176 |
| T = 500 m, after | 1,231 in 159 tiles | 196 in 59 | 1,172 in 124 | 3,932 in 167 |

The rings are gone (71 + 38 + 28 + 2 vertices at T = 1,000 m), but the count is NOT zero, and what is left is of
ANOTHER kind, found by this scan and not touched: **the same overshoot of the source goes DOWNWARD too**. The
tiles that still count hold a land vertex beside a pit of the sea floor kilometres deep (the vertex is right, its
neighbour is the hole): the Antarctic ice front and coast (73 of the 130: 74.0 S 25.8 W, 69.8 S 1.5 W, 69.7 S
20 E, 72.7 S 19.1 W), Norfolk Island (19; a sample of -5,704 m beside the island), Suruga Bay in Japan (-7,900
m), 9.95 S 150.2 W, 5.86 N 162.45 W. They are under the sea: nothing collides with them and the water hides
them; they do enter the bounds tool's sea-floor terms. The rest of the 130 are a few whole-metre features under
the 500 m threshold of the rule (the South China Sea reefs at 82 to 563 m, Howland and Baker, Kiritimati,
section 10) and real steep coasts (Cedros, Cape Verde). (Levels 4 and 5 at T = 500 m are mountains: at 2.4 and
1.2 km spacing a ridge stands 500 m over its neighbours.) The scan over all vertices, sea floor included
(|second difference| of 1,000 m or more): level 7 22,764 -> 21,937, level 6 8,857 -> 8,426: the sea floor's own
pits and trenches dominate it. For the Moon the check is the dense grid against the source (section 5).

**Bounds** (`node tools/dev/heavy.mjs --class=bake -- npx tsx tools/bodies/terrain-bounds-home.ts`, the tool as
its builder left it at d5b21401, not edited; run after the last bake of step one; the record and the compiled
field `src/terrain/provenFieldsHome.ts` committed as the lead ordered):

| Body | Bound before -> after | Data bound | By level (data) | The worst place now |
|---|---|---|---|---|
| earth (`3b11def6e1f052f5`) | 6,580 -> **5,875 m** | 5,782 -> **5,077 m** | L4 1,452, L5 3,257, L6 4,360 (as before), L7 5,782 -> 5,077 | 0.09 S 164.62 W, 7/1/81/63: ground 199 m over a stable surface near -4,880 m |
| moon (`11fa952b2634d123`) | 2,853 -> **3,125 m** | 2,423 -> **2,694 m** | L4 2,694, L5 2,667, L6 2,657 | 89.80 S 50.7 E, 4/5/8/7: ground 1,436 m; then 1,326 m at 89.38 N; the first place off the poles is 797 m at 66.76 N |

The Earth's bound did not fall to the mountains' 2,266 m, for a reason outside this job: since 2026-12-01 the
tool counts a place's whole height over the stable surface WHERE IT IS, under the sea included (R2.10), no
longer the smaller of that and the height over the sea. Under it every islet and seamount that rises from deep
sea which level 3 does not resolve counts the depth of the sea: the list is now 0.09 S 164.62 W (ground 199 m),
12.16 N 112.94 E (563 m), a seamount at 7.03 N 142.06 W (-408 m), 16.32 N 119.17 E (525 m), ... The eight ring
places of R2.9 (Trindade 5,782, the Alor strait 4,870, St Helena 4,010, Fernando de Noronha 3,871, Gough 3,856,
Penrhyn 2,984, Mangareva 2,739, Kosrae 2,179) are no longer in it; under R2.9's own definition the first place
left of that table is K2 at 2,266 m. Some of the new leaders are whole-metre features under the 500 m threshold
(section 10). The Moon's bound ROSE, as section 7.1 predicts: it falls only with step two.

**Tests after the bounds pass**: `npx vitest run tests/unit/terrain-core tests/unit/sim-island`: 37 files, 293
of 293 passed (the guard on its new pins, the dominance tests of the field over the new tiles).
`tools/bake/moon/test_sampling_polar.py` 4 of 4, `tools/bake/earth/test_coastfix.py` 4 of 4.

**The mission** (`npm run test:mission`, 136 s, on the tree of step one): **38 of 39, and the flight's state
hash is `d534fd6218d2189d`, unchanged** (the flight log the run writes, `out/mission/nominal.json`: `hash`; a
copy with the run's output in `out/scratch/terrain-artefacts/evidence/`). The one failure is the tile-identity
line of the golden (`full-mission.test.ts:522`, in the determinism test, before its hash assertion): golden.json
names the tile sets `f5e6ef420bda7cea` and `597c5d666b132450`, the manifests now state `3b11def6e1f052f5` and
`11fa952b2634d123`. The lead granted the re-recording of those two lines with the suite's own switch; **the
session's permission system refused `MISSION_UPDATE_GOLDEN=1 npm run test:mission`** (a golden record is the
user's to re-record) and it was not worked round: `tests/mission/golden.json` is byte-equal to HEAD. TO DO, by
whoever may: `MISSION_UPDATE_GOLDEN=1 node tools/dev/heavy.mjs --class=cpu -- npm run test:mission`, and check
that the diff of golden.json is exactly the two lines under `tiles`. Until then the suite is 38 of 39.

**Intermediates deleted at the end**: the Earth's source memmap (7.5 GB) with its records, the Blue Marble
quadrants, the MODIS tiles fetched for the rule that was dropped, the Moon's polar bands (1.5 GB). Kept: the
first bake's 955 tiles under `data/cache/earth/work/coastfix-backup/` and `data/cache/moon/work/polar-backup/`
(36 MB; the restore, and the "before" of every check above), the evidence under
`out/scratch/terrain-artefacts/evidence/`.

## 13. Step two: the FIRST builder's notes (it did not start step two; section 12 is the second builder's)

The lead's order: after step one is committed, consistent and green, correct the resident tiles too (26 on the
Moon, 71 on the Earth), as a second step with its own proof; keep it only if the mission's state hash stays
`d534fd6218d2189d`, otherwise restore byte for byte and file it under `docs/qa/v2/held/terrain-resident-tiles/`.
The first builder stopped at the end of step one (its context budget). What it saw step two to need, in order:

**(a) What the artefact amounts to at each resident level, and how the tiles are made** (measured in step one,
section 7): Moon, largest error by level 0 / 1 / 2 / 3: 2,263.5 / 2,211.5 / 2,392 / 2,499.5 m (south), 855.5 /
1,366.5 / 1,620.5 / 1,305 m (north); every level of the Moon is baked INDEPENDENTLY from the source (the LOLA
pyramid filtered at the level's own spacing), so each resident level is corrected by re-sampling its own cap
vertices. Earth, largest error by level 3 / 2 / 1 / 0: 1,118.5 / 321.5 / 165 / 46.5 m (Mangareva); every level
below 7 is DERIVED from the stored level above (full weighting, `hpyramid.downsample_tile`), so level 3 is
corrected by deriving it from the repaired level 4, level 2 from the new 3, and so on.

**(b) Locality, to be proven per tile.** Moon: only the vertices with `polar_taps > 8` are re-sampled, every
other stored value is copied: the count of changed vertices per tile is in the record (`resident`), and the
largest change outside the cap is zero by construction (the tile's other samples are the stored ones; compare
the decoded tiles to state it as a measured zero). Earth: derive each candidate tile whole and compare with the
stored one: a sample changes only where its stencil reaches a changed sample of the level above; state per tile
the count of changed samples and the largest change beyond a radius of each of the 65 places (level 3: 3 samples
of 4.9 km; the report already lists the changed-sample counts: 14 to 54 per level-3 tile).

**(c) The commands.**
- Moon: set `heights_global.EXACT_POLAR_MIN_LEVEL = 0`; `heights_polar.py fetch` (the bands were deleted in the
  cleanup of step one; 52 s), `check` (must again report 0 of 14,159,602... the levels 4 to 6 are now the exact
  rule's, so `check` as written compares the FIRST rule and will report those as differing: run it for levels 0
  to 3 only, or skip it: its proof was made in step one and is recorded), `bake` (it writes the caps of levels 0
  to 3; levels 4 to 6 come out as they are and are not written), `cleanup`.
- Earth: a write mode beside `coastfix.resident_report` (the same loop, `_replace("height", ...)` instead of the
  comparison), then for the changed tiles of levels 3 to 0 the water mask (`apply_watermask` continued below
  level 4 by its parents rule), albedo and land cover (`apply_albedo` / `apply_landcover` parents rules), then
  `stamp_manifest`. The memmap is not needed (level 3 derives from the stored level 4).
- Then, as in step one: the inventory diff against `tiles-after-step1.tsv` (only tiles of levels 0 to 3 at the
  listed places may differ); the guard re-pinned with the footprint; the packs and the boot pack (the boot pack
  holds height levels 0 and 1 of both bodies); `tools/bodies/terrain-bounds-home.ts`; `tests/unit/terrain-core`
  and `tests/unit/sim-island`; `npm run test:mission` and the decision the lead gave.
- The first bake's tiles of step one are kept for a restore under `data/cache/earth/work/coastfix-backup/` and
  `data/cache/moon/work/polar-backup/` (955 files; delete them when step one is accepted for good).
