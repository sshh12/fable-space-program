# bodies-activation-2: the terrain guard's recorder cannot add the 25 new bodies without re-making the Earth's heights (to the lead)

From: bodies-activation, 2026-12-03. To: the lead (the guard and its recorder are the lead's). State: OPEN.
NOTHING OF THE GUARD WAS CHANGED OR RECORDED: the recorder was run in a scratch copy of HEAD with the activation
applied (`node tools/dev/heavy.mjs --class=bake -- node tools/bodies/gate.mjs --record-guard`), by the lead's
word of 2026-12-02, "provided the Earth's and the Moon's recorded lines are unchanged to the byte".

## What the recorder wrote in the copy (a copy of 20b2d364 with the activation applied, 2026-12-03 04:47 UTC)

| File | Mode | Time | The Earth | The Moon | Added |
|---|---|---|---|---|---|
| `tests/unit/terrain-core/terrain-guard.tiles.json` | `--tiles` (every file of 27 tile sets read) | 435 s | unchanged to the byte | unchanged to the byte | 25 tile sets |
| `tests/unit/terrain-core/terrain-guard.heights.json` | `--new-heights` | 36 s | **CHANGED** | unchanged to the byte | 25 bodies (250 lines before, 460 after) |

THE EARTH'S HEIGHTS ARE RE-MADE, NOT KEPT. Recorded groups: `uniform:1200 site:ka-lae-lc1:800 site:madrakah:800
pads:ka-lae:504 pads:madrakah:896` (4,200 points). What `--new-heights` writes today: `uniform:1200
site:ka-lae:800 site:madrakah:800` (2,800 points): the two pad groups that `--add-pads` appended (1,400 points)
are gone and the first site group is under another key. That is what its header says it does ("This REPLACES
every direction; it is for a body's first recording only"), and the recorder has no mode that records ONLY the
bodies that were never recorded. So the condition is NOT met for the heights file and it was not carried.

## What is asked: one of two

(a) THE LEAD'S WORD ON THE CANDIDATE the gate makes (`out/scratch/bodies-activation/gate/last/
terrain-guard.heights.json` and `terrain-guard.tiles.json` after a `--record-guard` run): the recording as it
is, with the entries the recorder wrote for the 25 never-recorded bodies appended, in the recorder's own form
of each file (`JSON.stringify(h, null, 1)` for the heights, `JSON.stringify(tiles)` for the tiles; the gate
refuses to make a candidate when the recording does not round-trip through that form). In the heights file
every recorded line stays but ONE, the Moon's closing brace, which gains its comma; the gate prints how many of
the recording's lines are the candidate's first lines to the byte, and runs the suites of the copy on the
candidate (the guard's two tests among them). The recorder's own outputs are kept beside it as
`*.recorder.json`.

(b) A MODE OF THE RECORDER that does the same in the lead's file, tests/unit/terrain-core/terrain-guard.record.ts,
after the `--new-heights` branch (the loop body is that branch's, for the bodies not yet in the file):

```ts
} else if (argv.includes('--new-bodies')) {
  const terrain = await openTerrain(defs);
  const heights = readHeights();
  for (const { bodyId, tileset } of bakedTerrainBodies(defs)) {
    if (heights.bodies[bodyId]) continue;
    const radius = defs.bodies[bodyId]!.radius;
    const groups: GuardGroup[] = [{ key: 'uniform', count: UNIFORM_POINTS }, ...namedPlaces(defs, bodyId)];
    const dirs = groups.flatMap((g) => groupDirections(bodyId, g, radius));
    const sampled = await sampleHeights(terrain, bodyId, dirs);
    heights.bodies[bodyId] = { tilesetContentHash: contentHash(tileset), radius, groups, directions: directionsHex(dirs), ...sampled };
  }
  writeHeights(heights);
```

With (b) `gate.mjs --record-guard` runs `--new-bodies` and `--tiles` and needs no candidate of its own. Either
way the two files go into the activation's commit and into no commit before it: on the three-body library the
guard walks two bodies and is green as it stands.
