/**
 * What the terrain feature's start computes on the main thread besides its GPU calls, timed headless: the noise
 * volume, the two grid meshes, the rock meshes and the ground cover's meshes (the lead's item of 2026-12-03: one
 * task of 1,136 ms in the start; which of the start's own computations are long enough to be a task of 50 ms).
 * Each is timed three times in a fresh order; the first run of a function includes its compilation, as in a page.
 *
 *   node tools/dev/heavy.mjs --class=cpu -- npx tsx tools/terrain/start-cost.ts
 */
import { buildCoverMesh, COVER_LODS, COVER_SHAPES, COVER_VARIANTS } from '../../src/render/terrain/coverMesh';
import { buildGridMesh } from '../../src/render/terrain/gridMesh';
import { GRID_QUADS } from '../../src/render/terrain/lod';
import { buildNoiseVolume } from '../../src/render/terrain/materials';
import { buildRockMesh, ROCK_LODS, ROCK_VARIANTS } from '../../src/render/terrain/rockMesh';

const time = (f: () => number): { ms: number; n: number } => {
  const t0 = performance.now();
  const n = f();
  return { ms: performance.now() - t0, n };
};

const parts: [string, () => number][] = [
  ['noise volume (buildNoiseVolume)', () => buildNoiseVolume(0x51ed270b).length],
  ['grid meshes (64 and 32 quads)', () => buildGridMesh(GRID_QUADS).vertices.length + buildGridMesh(GRID_QUADS / 2).vertices.length],
  [
    `rock meshes (${ROCK_VARIANTS} variants x ${ROCK_LODS} levels)`,
    () => {
      let n = 0;
      for (let v = 0; v < ROCK_VARIANTS; v++) for (let l = 0; l < ROCK_LODS; l++) n += buildRockMesh(v, l).indices.length;
      return n;
    },
  ],
  ...COVER_SHAPES.map(
    (shape): [string, () => number] => [
      `cover meshes: ${shape} (${COVER_VARIANTS} variants x ${COVER_LODS} levels)`,
      () => {
        let n = 0;
        for (let v = 0; v < COVER_VARIANTS; v++) for (let l = 0; l < COVER_LODS; l++) n += buildCoverMesh(shape, v, l).indices.length;
        return n;
      },
    ],
  ),
];

for (let round = 0; round < 3; round++) {
  let total = 0;
  const lines: string[] = [];
  for (const [name, f] of parts) {
    const r = time(f);
    total += r.ms;
    lines.push(`${name}: ${r.ms.toFixed(1)} ms (${r.n} values)`);
  }
  console.log(`run ${round + 1}${round === 0 ? ' (the first run of each function, as a page has it)' : ''}: ${total.toFixed(0)} ms in all\n  ${lines.join('\n  ')}`);
}
