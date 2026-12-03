/**
 * What creating the height authority costs at 3 bodies and at 32 (package bodies-activation, scope 4): the
 * library of before the activation (tools/bodies/reference/v1: the Earth, the Moon, the Sun) against the live
 * library of data/defs, in the two forms the code creates a provider in:
 *
 *   whole    `createTerrainProvider(defs, source)` with no options: the main thread's call (src/app/game.ts and
 *            the labs) and, as `createRealTerrain(defs)`, the headless sessions' (tools/sim/realWorld.ts). Since
 *            the activation its default is the launch systems, the rest lazy.
 *   worker   `createTerrainProvider(defs, source, { bodies: <the bodies with a render surface>, residentLevel: 2 })`:
 *            the tile worker's call (src/render/terrain/tileWorker.ts; the streamer gives it the bodies it draws).
 *
 * Every measurement is a process of its own (creation time, the cache's bytes, the process's resident set and
 * its heap with array buffers, after the creation), five a cell, alternating between the libraries; the table
 * states the median and the range. THIS IS NODE, with the file tile source: the same provider code a browser
 * runs, not a browser (its fetch source, its decode threads and its allocator are not measured here).
 *
 *   node tools/dev/heavy.mjs --class=cpu -- npx tsx tools/bodies/provider-cost.ts [--runs 5]
 *   npx tsx tools/bodies/provider-cost.ts --arm <v1|live>:<whole|worker>          (one measurement, one JSON line)
 */
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { fsDefSource } from '../../src/core/defs/fsSource';
import { loadDefs } from '../../src/core/defs/loader';
import { createFsTileSource } from '../../src/terrain/fsTileSource';
import { createTerrainProvider } from '../../src/terrain/provider';
import { v1LibrarySource } from './lib/v1Library';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const TILES = path.join(repoRoot, 'data', 'tiles');
const LIBRARIES = ['v1', 'live'] as const;
const FORMS = ['whole', 'worker'] as const;
/** The resident level a tile worker asks for (src/render/terrain/tileWorker.ts). */
const WORKER_RESIDENT_LEVEL = 2;

interface Measurement {
  bodies: number;
  terrainBodies: number;
  served: number;
  loaded: string[];
  ms: number;
  cacheBytes: number;
  rss: number;
  heap: number;
}

const arg = (name: string): string | undefined => {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? process.argv[i + 1] : undefined;
};

async function measure(library: string, form: string): Promise<Measurement> {
  const defs = await loadDefs(library === 'v1' ? v1LibrarySource() : fsDefSource(path.join(repoRoot, 'data', 'defs')));
  const drawn = Object.values(defs.bodies)
    .filter((b) => b.terrain !== null && b.render.surface !== null)
    .map((b) => b.id);
  const t0 = performance.now();
  const tp = await createTerrainProvider(defs, createFsTileSource(TILES), form === 'worker' ? { bodies: drawn, residentLevel: WORKER_RESIDENT_LEVEL } : {});
  const ms = performance.now() - t0;
  const m = process.memoryUsage();
  return {
    bodies: Object.keys(defs.bodies).length,
    terrainBodies: Object.values(defs.bodies).filter((b) => b.terrain !== null).length,
    served: tp.bodyIds.length,
    loaded: tp.loadedBodies(),
    ms,
    cacheBytes: tp.diagnostics().cache.bytes,
    rss: m.rss,
    heap: m.heapUsed + m.arrayBuffers,
  };
}

const arm = arg('arm');
if (arm) {
  const [library, form] = arm.split(':');
  if (!LIBRARIES.includes(library as (typeof LIBRARIES)[number]) || !FORMS.includes(form as (typeof FORMS)[number])) throw new Error(`--arm <${LIBRARIES.join('|')}>:<${FORMS.join('|')}>`);
  console.log(`PROVIDER-COST ${JSON.stringify(await measure(library!, form!))}`);
} else {
  const runs = Number(arg('runs') ?? 5);
  const tsx = path.join(repoRoot, 'node_modules', 'tsx', 'dist', 'cli.mjs');
  const self = fileURLToPath(import.meta.url);
  const cells = new Map<string, Measurement[]>();
  for (const form of FORMS) {
    for (let i = 0; i < runs; i++) {
      for (const library of LIBRARIES) {
        const r = spawnSync(process.execPath, [tsx, self, '--arm', `${library}:${form}`], { cwd: repoRoot, encoding: 'utf8' });
        const line = (r.stdout ?? '').split('\n').find((l) => l.startsWith('PROVIDER-COST '));
        if (!line) throw new Error(`${library}:${form}: no measurement\n${r.stdout}\n${r.stderr}`);
        const key = `${form}:${library}`;
        cells.set(key, [...(cells.get(key) ?? []), JSON.parse(line.slice('PROVIDER-COST '.length)) as Measurement]);
      }
    }
  }
  const median = (xs: number[]): number => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)]!;
  const mib = (x: number): string => (x / 1048576).toFixed(1);
  const stat = (ms: Measurement[], f: (m: Measurement) => number, show: (x: number) => string): string => {
    const xs = ms.map(f);
    return `${show(median(xs))} (${show(Math.min(...xs))} to ${show(Math.max(...xs))})`;
  };
  console.log(`creation of the height authority, Node, the file tile source, ${runs} processes a cell (median, range)`);
  console.log('');
  console.log('| Form | Library | Bodies (with terrain) | Served | Loaded at creation | Time, ms | Cache, MiB | Resident set, MiB | Heap + buffers, MiB |');
  console.log('|---|---|---|---|---|---|---|---|---|');
  const summary: Record<string, { ms: number; cacheBytes: number; rss: number }> = {};
  for (const form of FORMS) {
    for (const library of LIBRARIES) {
      const ms = cells.get(`${form}:${library}`)!;
      const one = ms[0]!;
      summary[`${form}:${library}`] = { ms: median(ms.map((m) => m.ms)), cacheBytes: median(ms.map((m) => m.cacheBytes)), rss: median(ms.map((m) => m.rss)) };
      console.log(
        `| ${form} | ${library} | ${one.bodies} (${one.terrainBodies}) | ${one.served} | ${one.loaded.join(', ')} | ${stat(ms, (m) => m.ms, (x) => x.toFixed(0))} | ${stat(ms, (m) => m.cacheBytes, mib)} | ${stat(ms, (m) => m.rss, mib)} | ${stat(ms, (m) => m.heap, mib)} |`,
      );
    }
  }
  console.log('');
  for (const form of FORMS) {
    const a = summary[`${form}:v1`]!;
    const b = summary[`${form}:live`]!;
    const pct = (x: number, y: number): string => `${(((y - x) / x) * 100).toFixed(1)} %`;
    console.log(`${form}: 32 bodies against 3: time ${pct(a.ms, b.ms)}, cache ${pct(a.cacheBytes, b.cacheBytes)}, resident set ${pct(a.rss, b.rss)}`);
  }
  console.log(`PROVIDER-COST-TABLE ${JSON.stringify(summary)}`);
}
