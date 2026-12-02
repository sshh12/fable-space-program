/**
 * What a coarser resident pyramid costs the STABLE surface of a body (review 1 of solar-system-sim, finding 3;
 * docs/handoff/solar-system-sim.md, the terrain section). The stable surface (`stableHeightAt`) is the height
 * function at no finer than the band the resident pyramid resolves everywhere, lambda0 2^-R; the island decides
 * the terrain regime on it (docs/handoff/island-core.md, invariant 12: the regime begins 2 km above it, and
 * ground that stands 0.9 x 2 km above it would be met before the regime). This tool measures, per body of the
 * staged library and per resident level R, how far the real ground (the height function at a band of
 * FINE_BAND metres, every data level resident) stands above the stable surface, and what the pyramid costs.
 *
 *   node tools/dev/heavy.mjs --class=cpu -- npx tsx tools/bodies/stable-surface.ts [--bodies mars,iapetus] [--samples 400000] [--levels 3,2,1]
 *
 * Method: a Fibonacci lattice of `samples` directions; then, from the 64 worst lattice points of each level, a
 * local search (shrinking random steps) for the local maximum of fine - stable. A sampled bound, not a proof,
 * AND IT MISSES: its lattice stands 19 km apart on Mars, and it reported 1,420 m there and 1,582 m on Pluto where
 * the ground really stands 3,500 m and 2,399 m above the level-2 stable surface. THE BOUND IS
 * tools/bodies/terrain-bounds.ts (exhaustive, proven; `TerrainProvider.stableSurfaceBound`); this tool is kept
 * for what that one does not print: the 99.9th percentile and the largest stable - fine.
 * Prints one line per body and level: the pinned band, the largest fine - stable found, the 99.9th percentile
 * over the lattice, the largest stable - fine, and the bytes of the pyramid. The real ground is taken from the
 * global data levels up to MEASURED_LEVEL (a whole pyramid of level 5 is 1.1 GB decoded; the two bodies with
 * deeper global levels are the launch system's, whose resident level this choice does not touch).
 */
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { fsDefSource } from '../../src/core/defs/fsSource';
import { loadDefs, overlayDefSource } from '../../src/core/defs/loader';
import { HEIGHT_TILE_STORED } from '../../src/core/geo/tileCodec';
import { createFsTileSource } from '../../src/terrain/fsTileSource';
import { createTerrainProvider } from '../../src/terrain/provider';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const arg = (name: string): string | undefined => {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? process.argv[i + 1] : undefined;
};

/** The band of the "real ground" of this measurement, m (craters and relief down to this wavelength). */
const FINE_BAND = 8;
/** The deepest global data level made resident for the measurement. */
const MEASURED_LEVEL = 5;
const WORST_KEPT = 64;
const SEARCH_STEPS = 400;

/** mulberry32: the search's own generator (a tool, but reproducible all the same). */
function generator(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

interface Dir {
  x: number;
  y: number;
  z: number;
}

async function main(): Promise<void> {
  const defs = await loadDefs(overlayDefSource(fsDefSource(path.join(repoRoot, 'data', 'defs')), fsDefSource(path.join(repoRoot, 'data', 'staged'))));
  const tiles = createFsTileSource(path.join(repoRoot, 'data', 'tiles'));
  const wanted = arg('bodies')?.split(',');
  const samples = Number(arg('samples') ?? 400000);
  const levels = (arg('levels') ?? '3,2,1').split(',').map(Number);
  const ids = Object.keys(defs.bodies)
    .filter((id) => defs.bodies[id]!.terrain !== null && (!wanted || wanted.includes(id)))
    .sort();
  const tileBytes = HEIGHT_TILE_STORED * HEIGHT_TILE_STORED * 2;
  console.log(`fine band ${FINE_BAND} m, ${samples} lattice directions per body; heights in metres`);
  console.log('body        R  band(m)  max(fine-stable)  p99.9  max(stable-fine)  pyramid tiles  MiB   | data levels, top of range');
  for (const id of ids) {
    const manifest = await tiles.manifest(defs.bodies[id]!.terrain!.tileset);
    const g = manifest.layers['height']!.globalMaxLevel;
    const measured = Math.min(g, MEASURED_LEVEL);
    const tp = await createTerrainProvider(defs, tiles, { bodies: [id], residentLevel: measured, cacheBytes: 3 * 1024 ** 3 });
    const lambda0 = (Math.PI * defs.bodies[id]!.radius) / 256;
    const range = tp.elevationRange(id);
    const golden = Math.PI * (3 - Math.sqrt(5));
    const dirOf = (i: number): Dir => {
      const z = 1 - (2 * (i + 0.5)) / samples;
      const r = Math.sqrt(1 - z * z);
      return { x: r * Math.cos(golden * i), y: r * Math.sin(golden * i), z };
    };
    const fine = new Float32Array(samples);
    for (let i = 0; i < samples; i++) fine[i] = tp.heightAt(id, dirOf(i), FINE_BAND);
    // the highest ground found against the top of the declared range: the same search, on the height itself
    {
      const order = Array.from({ length: samples }, (_, i) => i).sort((a, b) => fine[b]! - fine[a]!);
      const rand = generator(0x70b);
      let top = fine[order[0]!]!;
      for (let k = 0; k < WORST_KEPT; k++) {
        let p = dirOf(order[k]!);
        let best = fine[order[k]!]!;
        let step = Math.sqrt((4 * Math.PI) / samples);
        for (let s = 0; s < SEARCH_STEPS; s++) {
          const q = { x: p.x + (rand() - 0.5) * step, y: p.y + (rand() - 0.5) * step, z: p.z + (rand() - 0.5) * step };
          const l = Math.hypot(q.x, q.y, q.z);
          q.x /= l;
          q.y /= l;
          q.z /= l;
          const h = tp.heightAt(id, q, FINE_BAND);
          if (h > best) {
            best = h;
            p = q;
          } else step *= 0.985;
        }
        if (best > top) top = best;
      }
      console.log(`${id.padEnd(10)} highest ground found ${top.toFixed(0)} m, declared top ${range.max} m: ${top <= range.max ? `${(range.max - top).toFixed(0)} m under it` : `${(top - range.max).toFixed(0)} m ABOVE it`}`);
    }
    for (const R of levels) {
      if (R > g) continue;
      const band = lambda0 * 2 ** -R;
      const diff = new Float32Array(samples);
      let low = 0;
      for (let i = 0; i < samples; i++) {
        const d = fine[i]! - tp.heightAt(id, dirOf(i), band);
        diff[i] = d;
        if (-d > low) low = -d;
      }
      const order = Array.from({ length: samples }, (_, i) => i).sort((a, b) => diff[b]! - diff[a]!);
      const p999 = diff[order[Math.floor(samples * 0.001)]!]!;
      // local search from the worst lattice points
      const rand = generator(0x51ab1e + R);
      let worst = diff[order[0]!]!;
      const spacing = Math.sqrt((4 * Math.PI) / samples);
      for (let k = 0; k < WORST_KEPT; k++) {
        let p = dirOf(order[k]!);
        let best = diff[order[k]!]!;
        let step = spacing;
        for (let s = 0; s < SEARCH_STEPS; s++) {
          const q = { x: p.x + (rand() - 0.5) * step, y: p.y + (rand() - 0.5) * step, z: p.z + (rand() - 0.5) * step };
          const l = Math.hypot(q.x, q.y, q.z);
          q.x /= l;
          q.y /= l;
          q.z /= l;
          const d = tp.heightAt(id, q, FINE_BAND) - tp.heightAt(id, q, band);
          if (d > best) {
            best = d;
            p = q;
          } else step *= 0.985;
        }
        if (best > worst) worst = best;
      }
      const n = 6 * ((4 ** (R + 1) - 1) / 3);
      console.log(
        `${id.padEnd(10)} ${R}  ${band.toFixed(0).padStart(6)}  ${worst.toFixed(0).padStart(8)}  ${p999.toFixed(0).padStart(12)}  ${low.toFixed(0).padStart(8)}  ${String(n).padStart(12)}  ${((n * (tileBytes + 256)) / 1048576).toFixed(1).padStart(6)}  | 0..${g}${measured < g ? ` (measured to ${measured})` : ''}, ${range.max}`,
      );
    }
  }
}

main().catch((e: unknown) => {
  console.error(e);
  process.exit(1);
});
