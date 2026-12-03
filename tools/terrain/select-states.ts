/**
 * THE SETTLED CAMERA SELECTION OF ONE VIEW, LOADED MANY TIMES (request ocean-15), on the REAL tiles and without
 * a GPU: the quadtree of src/render/terrain with the height range of every tile taken from the bake a tile
 * worker would make of it (terrain-core's `bakeGeometry` over the fs tile source), a stand-in for the streamer
 * that lets the wanted tiles arrive in an order of its own, and a history before the view (other cameras the
 * loader looked from, eager descents, tiles that happen to be resident). It prints, per load, what the
 * terrain's statistics print in the browser (items selected, visible, with a sea sheet) and a hash of the
 * selected set, and says where two loads differ.
 *
 *   npx tsx tools/terrain/select-states.ts [loads] [view] [seed]
 *
 * Views: `shoreline` (the reference checkpoint: 350 m above the datum over LC-1, heading 120, pitched 18
 * degrees down, 1280 x 720), `pad` (eye height beside the pad), `climb` (2 km over the sea off Ka Lae).
 */
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { fsDefSource } from '../../src/core/defs/fsSource';
import { loadDefs } from '../../src/core/defs/loader';
import { latLonToDir } from '../../src/core/geo/cubeSphere';
import { DEG, v3, type Vec3 } from '../../src/core/math';
import { GRID_VERTS, lodK, morphWindow } from '../../src/render/terrain/lod';
import { BodyQuadtree, quadrantRanges, TILE_READY, type DrawItem, type SelectParams, type TileNode, type ViewFrustum } from '../../src/render/terrain/quadtree';
import { createTerrainProvider } from '../../src/terrain';
import { createFsTileSource } from '../../src/terrain/fsTileSource';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');

interface View {
  latDeg: number;
  lonDeg: number;
  /** Above the reference radius, m. */
  alt: number;
  headingDeg: number;
  pitchDeg: number;
  size: [number, number];
}

const VIEWS: Record<string, View> = {
  shoreline: { latDeg: 18.987556, lonDeg: -155.603239, alt: 350, headingDeg: 120, pitchDeg: -18, size: [1280, 720] },
  pad: { latDeg: 18.9871, lonDeg: -155.6038, alt: 24, headingDeg: 40, pitchDeg: -4, size: [1280, 720] },
  climb: { latDeg: 18.85, lonDeg: -155.55, alt: 2000, headingDeg: 300, pitchDeg: -25, size: [1280, 720] },
};

/** Deterministic random numbers (mulberry32). */
function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

async function main(): Promise<void> {
  const loads = Number(process.argv[2] ?? 13);
  const viewName = process.argv[3] ?? 'shoreline';
  const seed = Number(process.argv[4] ?? 1);
  const view = VIEWS[viewName];
  if (!view) throw new Error(`unknown view "${viewName}" (${Object.keys(VIEWS).join(', ')})`);
  const bodyId = 'earth';
  const defs = await loadDefs(fsDefSource(path.join(repoRoot, 'data', 'defs')));
  const def = defs.bodies[bodyId]!;
  const terrain = def.terrain!;
  const provider = await createTerrainProvider(defs, createFsTileSource(path.join(repoRoot, 'data', 'tiles')), { bodies: [bodyId], residentLevel: 0, cacheBytes: 256 * 1024 * 1024 });
  const sea = def.ocean ? def.ocean.seaLevel : null;

  // The height range of a tile as its bake reports it: once per tile, whatever load asks.
  const ranges = new Map<number, { hMin: number; hMax: number; quads: Float32Array }>();
  let bakes = 0;
  const rangeOf = async (n: TileNode): Promise<{ hMin: number; hMax: number; quads: Float32Array }> => {
    let r = ranges.get(n.id);
    if (!r) {
      await provider.prepareTile(bodyId, n.key, 'render');
      const g = provider.bakeGeometry(bodyId, n.key);
      r = { hMin: g.hMin, hMax: g.hMax, quads: quadrantRanges(g.heights, GRID_VERTS) };
      ranges.set(n.id, r);
      bakes++;
    }
    return r;
  };
  // (A tile may arrive before its parent: the tree derives its bounds again when the parent's bake is in.)
  const makeReady = async (tree: BodyQuadtree, n: TileNode): Promise<void> => {
    if (n.state === TILE_READY) return;
    const r = await rangeOf(n);
    tree.applyBake(n, r.hMin, r.hMax, r.quads);
    n.state = TILE_READY;
  };

  const cameraOf = (v: View): { pos: Vec3; dir: Vec3; r: number; frustum: ViewFrustum; K: number } => {
    const dir = latLonToDir(v.latDeg * DEG, v.lonDeg * DEG);
    const east = v3.normalize(v3.cross({ x: 0, y: 0, z: 1 }, dir));
    const north = v3.cross(dir, east);
    const r = def.radius + v.alt;
    const pos = v3.scale(dir, r);
    const h = v.headingDeg * DEG;
    const p = v.pitchDeg * DEG;
    const horizontal = v3.add(v3.scale(east, Math.sin(h)), v3.scale(north, Math.cos(h)));
    const f = v3.normalize(v3.add(v3.scale(horizontal, Math.cos(p)), v3.scale(dir, Math.sin(p))));
    const right = v3.normalize(v3.cross(f, dir));
    const up = v3.cross(right, f);
    const fovY = 60 * DEG;
    const tanY = Math.tan(fovY / 2);
    const tanX = (tanY * v.size[0]) / v.size[1];
    const plane = (a: Vec3, t: number, sign: number): Vec3 => v3.normalize(v3.addScaled(v3.scale(f, t), a, sign));
    return { pos, dir, r, frustum: { eye: pos, planes: [plane(right, tanX, -1), plane(right, tanX, 1), plane(up, tanY, -1), plane(up, tanY, 1)] }, K: lodK(v.size[1], fovY, 8) };
  };

  const paramsOf = (v: View, frameIndex: number, extra: Partial<SelectParams> = {}): SelectParams => {
    const c = cameraOf(v);
    return {
      frameIndex,
      time: frameIndex,
      observers: [{ pos: c.pos, r: c.r, dir: c.dir, bias: 0, vessel: false }],
      K: c.K,
      window: morphWindow(c.K),
      cap: terrain.maxRenderLevel + 1,
      maxLevel: terrain.maxRenderLevel,
      frustum: c.frustum,
      occluderRadius: sea !== null ? def.radius + sea - 100 : def.radius + terrain.minElevation,
      fadeSeconds: 0,
      prefetch: 0,
      relief: { level: 3, range: 16 * def.radius },
      ...extra,
    };
  };

  const signature = (items: readonly DrawItem[]): string[] => items.map((it) => `${it.node.key.face}/${it.node.key.level}/${it.node.key.x}/${it.node.key.y}${it.quadrant >= 0 ? `:q${it.quadrant}` : ''}${it.visible ? ' V' : ''}`).sort();
  const hash = (lines: readonly string[]): string => {
    let h = 0x811c9dc5;
    for (const l of lines) for (let i = 0; i < l.length; i++) h = Math.imul(h ^ l.charCodeAt(i), 0x01000193);
    return (h >>> 0).toString(16).padStart(8, '0');
  };

  /** One load: a history (decided by the load's random numbers), then the view until nothing more is wanted. */
  const load = async (index: number): Promise<{ lines: string[]; selected: number; visible: number; water: number; ready: number; nodes: number; history: string }> => {
    const random = rng(seed * 7919 + index);
    const tree = new BodyQuadtree(def.radius, terrain.minElevation, terrain.maxElevation, sea);
    let frame = 1;
    for (const root of tree.roots) await makeReady(tree, root);
    const notes: string[] = [];
    // Levels 0..2 are always resident, level 3 is loaded ahead near the body: in a random order.
    const coarse: TileNode[] = [];
    const visit = (n: TileNode): void => {
      coarse.push(n);
      if (n.level < 3) for (const c of tree.childrenOf(n)) visit(c);
    };
    for (const root of tree.roots) visit(root);
    // Where the wanted tiles arrive from: all of a frame at once, or a few of them, in an order of the load's own.
    const arrive = async (share: number): Promise<number> => {
      const wanted = tree.wanted.slice();
      tree.wanted.length = 0;
      for (let i = wanted.length - 1; i > 0; i--) {
        const j = Math.floor(random() * (i + 1));
        [wanted[i], wanted[j]] = [wanted[j]!, wanted[i]!];
      }
      const count = Math.max(1, Math.ceil(wanted.length * share));
      for (const n of wanted.slice(0, count)) await makeReady(tree, n);
      return wanted.length;
    };
    // The first load is the plain one: the coarse levels in, then the view, everything arriving at once.
    if (index > 0) {
      // A share of the coarse levels arrives only after the view has begun.
      const early = random();
      for (const n of coarse) if (random() < early) await makeReady(tree, n);
      notes.push(`coarse first ${(early * 100).toFixed(0)} %`);
      // Other cameras before the view (the loader's earlier frames, a prefetch 2 s ahead): eager or not.
      const looks = Math.floor(random() * 4);
      for (let k = 0; k < looks; k++) {
        const other: View = { ...view, latDeg: view.latDeg + (random() - 0.5) * 0.3, lonDeg: view.lonDeg + (random() - 0.5) * 0.3, alt: view.alt * (0.3 + 3 * random()), headingDeg: random() * 360, pitchDeg: -5 - 60 * random() };
        const eager = random() < 0.5;
        const passes = 1 + Math.floor(random() * 6);
        for (let p = 0; p < passes; p++) {
          tree.select(paramsOf(other, frame++, eager ? { eager: true } : {}));
          await arrive(0.3 + 0.7 * random());
        }
        notes.push(`look ${k + 1}: ${eager ? 'eager, ' : ''}${passes} passes`);
      }
      for (const n of coarse) await makeReady(tree, n);
    } else {
      for (const n of coarse) await makeReady(tree, n);
      notes.push('plain');
    }
    // The view itself: eager at first (a cut), then until one selection wants nothing.
    const share = index === 0 ? 1 : 0.2 + 0.8 * random();
    let eager = true;
    for (let pass = 0; pass < 4000; pass++) {
      tree.select(paramsOf(view, frame++, eager ? { eager: true } : {}));
      const wanted = await arrive(share);
      if (wanted === 0) {
        if (!eager) break;
        eager = false;
      }
    }
    tree.select(paramsOf(view, frame++));
    if (tree.wanted.length > 0) throw new Error(`load ${index}: the selection did not settle`);
    const items = tree.items;
    let ready = 0;
    for (const n of tree.allNodes()) if (n.state === TILE_READY) ready++;
    return {
      lines: signature(items),
      selected: items.length,
      visible: items.filter((it) => it.visible).length,
      water: items.filter((it) => it.visible && sea !== null && it.node.hMin < sea).length,
      ready,
      nodes: tree.nodeCount,
      history: notes.join('; '),
    };
  };

  const t0 = performance.now();
  const results = [];
  for (let i = 0; i < loads; i++) results.push(await load(i));
  const first = results[0]!;
  const states = new Map<string, number[]>();
  results.forEach((r, i) => {
    const h = hash(r.lines);
    states.set(h, [...(states.get(h) ?? []), i + 1]);
    console.log(`load ${String(i + 1).padStart(2)}: selected ${r.selected}, visible ${r.visible}, with a sea sheet ${r.water}, ready ${r.ready}, nodes ${r.nodes}, set ${h}   (${r.history})`);
  });
  console.log(`${viewName}: ${loads} loads, ${states.size} state(s) of the settled selection: ${[...states].map(([h, l]) => `${h} in loads ${l.join(', ')}`).join('; ')}; ${bakes} tiles baked in ${((performance.now() - t0) / 1000).toFixed(1)} s`);
  for (const [h, l] of states) {
    if (h === hash(first.lines)) continue;
    const other = results[l[0]! - 1]!;
    const a = new Set(first.lines);
    const b = new Set(other.lines);
    console.log(`  state ${h} against load 1: only in load 1: ${first.lines.filter((x) => !b.has(x)).join(', ') || '-'}; only in load ${l[0]}: ${other.lines.filter((x) => !a.has(x)).join(', ') || '-'}`);
  }
}

main().catch((e: unknown) => {
  console.error(e);
  process.exit(1);
});
