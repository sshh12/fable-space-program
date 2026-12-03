/**
 * THE SETTLED CAMERA SELECTION OF THE REFERENCE VIEW `pad-noon` (and `pad-sunset`: the same camera), HEADLESS, with
 * where every drawn tile and quadrant lies on the screen - and the same under ANOTHER VERSION of the selection
 * (the lead's question of 2026-12-03: the pads' reference images differ by 200 and 127 pixels on the lightning
 * masts' wires from commit 1d1906cc on, "the settled selection is a function of the camera and the body").
 *
 * The view is built as the page builds it (tests/browser/baselines.manifest.json: `/labs/integration/?scene=pad
 * &vehicle=meridian-lunar`): the FakeSim's pad scene with the real stack on the launch mount at the terrain's
 * height, the lab's orbit of the active vessel at three bounding radii (yaw 30, pitch 15), the camera as the one
 * LOD observer (as the lab's page has it), 1280 x 720, a field of 60 degrees. The quadtree runs on the REAL tiles (the height range of every
 * tile from the bake a worker makes of it), from the plain start: the coarse levels, then the view until nothing
 * more is wanted.
 *
 *   npx tsx tools/terrain/view-select.ts select <out.json>
 *       the selection of the working tree's quadtree.ts; `SELECT_QUADTREE=<path of another quadtree.ts>` runs
 *       that one instead (a copy of an earlier commit's quadtree.ts, lod.ts and tileMath.ts in one directory)
 *   npx tsx tools/terrain/view-select.ts compare <before.json> <after.json> [x0,y0,x1,y1]
 *       what differs between two selections, where it lies on the screen, and what each draws in the rectangle
 *   npx tsx tools/terrain/view-select.ts cover <before.json> <after.json> x0,y0,x1,y1 [near field, m]
 *       what the depth buffer holds in the rectangle under each: every drawn tile and quadrant rasterised
 *       there (ground and sea sheet), the nearest surface a pixel; in how many pixels the two differ, and how.
 *       With the ocean's near field (`nearFieldFadeStartM` of data/defs/render/earth.ocean.json: 15000) the
 *       sea sheet is left out nearer than that, as the terrain's shader leaves it out: THE OPAQUE BUFFER.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import type { PartSnapshot } from '../../src/core/contracts/sim';
import { fsDefSource } from '../../src/core/defs/fsSource';
import { loadDefs } from '../../src/core/defs/loader';
import { padOf } from '../../src/core/defs/sites';
import { createFakeSim } from '../../src/core/fakes/fakeSim';
import { latLonToDir } from '../../src/core/geo/cubeSphere';
import { DEG, quat, v3, type Vec3 } from '../../src/core/math';
import { LabCamera } from '../../src/render/core/lab/camera';
import { GRID_VERTS, lodK, morphWindow } from '../../src/render/terrain/lod';
import type { BodyQuadtree, DrawItem, LodObserverFixed, SelectParams, TileNode, ViewFrustum } from '../../src/render/terrain/quadtree';
import { quadrantRanges, TILE_READY } from '../../src/render/terrain/quadtree';
import { frameDir } from '../../src/render/terrain/tileMath';
import { assembleVessel, vesselPartSnapshots } from '../../src/sim/vessel/public';
import { createTerrainProvider } from '../../src/terrain';
import { createFsTileSource } from '../../src/terrain/fsTileSource';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const SIZE: [number, number] = [1280, 720];
const VEHICLE = 'meridian-lunar';
const BODY = 'earth';

interface Item {
  /** face/level/x/y, and the quadrant (x + 2 y) of a tile drawn by quadrants. */
  key: string;
  level: number;
  quadrant: number;
  visible: boolean;
  /** The tile holds ground below the sea level: its sea sheet is drawn as well. */
  sea: boolean;
  /** Smallest distance from the eye to the sampled surface, m. */
  distance: number;
  /** Bounding box of the sampled surface (the bake's range of the tile or quadrant, and the sea sheet) on the screen, pixels; null = nothing of it in front of the eye and inside the frame. */
  box: [number, number, number, number] | null;
}

interface Selection {
  quadtree: string;
  camera: { fixed: Vec3; altitude: number; distanceToVessel: number; fovYDeg: number; K: number };
  /** The camera's basis in the body's frame (forward, right, up) and the tangents of its half fields: what `cover` projects with. */
  view: { forward: Vec3; right: Vec3; up: Vec3; tanX: number; tanY: number };
  observers: { bias: number; vessel: boolean; distanceToCamera: number }[];
  selected: number;
  visible: number;
  withSeaSheet: number;
  deepestLevel: number;
  ready: number;
  nodes: number;
  items: Item[];
}

/** Lowest point of a stack of upright parts along +Y, m from the vessel origin (the integration lab's `stackExtent`, legs stowed). */
function stackLow(defs: Awaited<ReturnType<typeof loadDefs>>, parts: readonly PartSnapshot[]): number {
  let yMin = Infinity;
  for (const p of parts) {
    const def = defs.parts[p.def];
    if (!def) continue;
    const legs = p.modules.find((m) => m.type === 'legs');
    yMin = Math.min(yMin, p.localPos.y + (legs ? 0 : def.bounds.yMin));
  }
  if (!Number.isFinite(yMin)) throw new Error('the stack has no part with bounds');
  return yMin;
}

async function select(outFile: string): Promise<void> {
  const quadtreePath = process.env.SELECT_QUADTREE ? path.resolve(process.env.SELECT_QUADTREE) : path.join(repoRoot, 'src', 'render', 'terrain', 'quadtree.ts');
  const mod = (await import(pathToFileURL(quadtreePath).href)) as { BodyQuadtree: typeof BodyQuadtree };
  const defs = await loadDefs(fsDefSource(path.join(repoRoot, 'data', 'defs')));
  const def = defs.bodies[BODY]!;
  const terrain = def.terrain!;
  const sea = def.ocean ? def.ocean.seaLevel : null;
  const provider = await createTerrainProvider(defs, createFsTileSource(path.join(repoRoot, 'data', 'tiles')), { bodies: [BODY], residentLevel: 0, cacheBytes: 256 * 1024 * 1024 });

  // The scene, as the integration lab makes it for `scene=pad&vehicle=meridian-lunar`.
  const vehicle = defs.vehicles[VEHICLE]!;
  const parts = vesselPartSnapshots(assembleVessel(defs, VEHICLE, { stagesAlreadyFired: 0 }));
  const site = Object.values(defs.sites)[0]!;
  const siteDir = latLonToDir(site.location.latDeg * DEG, site.location.lonDeg * DEG);
  await provider.ensureLoaded(BODY, siteDir, 50, 'view-select');
  const height = Math.max(provider.heightAt(BODY, siteDir), sea ?? -Infinity);
  const sim = createFakeSim(defs, {
    scene: 'pad',
    legsDeployed: false,
    vesselName: vehicle.name,
    parts,
    stageLabels: vehicle.stages.map((s) => s.label),
    vehicleId: VEHICLE,
    location: { latDeg: site.location.latDeg, lonDeg: site.location.lonDeg },
    ground: { height, originHeight: -stackLow(defs, parts), clearance: padOf(site).mountHeight },
  });
  const snapshot = sim.snapshot();
  const active = snapshot.vessels.find((v) => v.id === snapshot.followedVesselId)!;
  const camera = new LabCamera({ type: 'orbit', target: { vesselId: 'active' }, yaw: 30 * DEG, pitch: 15 * DEG, distance: 3 * active.boundingRadius }, {}, defs).state(snapshot);
  const pose = snapshot.bodies.find((b) => b.id === BODY)!;
  const toFixed = (root: Vec3): Vec3 => quat.rotateInv(pose.qFixedToRoot, root);
  const eye = toFixed(v3.sub(camera.positionRoot, pose.rRoot));
  const eyeR = v3.len(eye);

  // The frustum and the observers, as feature.ts makes them (frustumOf, selectBody).
  const f = quat.rotate(camera.qViewToRoot, { x: 0, y: 0, z: -1 });
  const r = quat.rotate(camera.qViewToRoot, { x: 1, y: 0, z: 0 });
  const u = quat.rotate(camera.qViewToRoot, { x: 0, y: 1, z: 0 });
  const tanY = Math.tan(camera.fovY / 2);
  const tanX = (tanY * SIZE[0]) / SIZE[1];
  const plane = (a: Vec3, t: number, sign: number): Vec3 => toFixed(v3.normalize(v3.addScaled(v3.scale(f, t), a, sign)));
  const frustum: ViewFrustum = { eye, planes: [plane(r, tanX, -1), plane(r, tanX, 1), plane(u, tanY, -1), plane(u, tanY, 1)] };
  const cap = terrain.maxRenderLevel + 1;
  // (The lab's page hands the renderer the camera as its one LOD observer: src/render/core/lab/labApp.ts. The
  // app adds the craft near a surface, src/camera/listener.ts; the reference views are the lab's.)
  const observers: LodObserverFixed[] = [{ pos: eye, r: eyeR, dir: v3.scale(eye, 1 / eyeR), bias: 0, vessel: false, cap }];
  const K = lodK(SIZE[1], camera.fovY, 8);

  // The height range of a tile as its bake reports it, whole and by quadrant.
  const ranges = new Map<number, { hMin: number; hMax: number; quads: Float32Array }>();
  const makeReady = async (tree: BodyQuadtree, n: TileNode): Promise<void> => {
    if (n.state === TILE_READY) return;
    await provider.prepareTile(BODY, n.key, 'render');
    const g = provider.bakeGeometry(BODY, n.key);
    const range = { hMin: g.hMin, hMax: g.hMax, quads: quadrantRanges(g.heights, GRID_VERTS) };
    ranges.set(n.id, range);
    // (An earlier quadtree takes the first three arguments.)
    tree.applyBake(n, range.hMin, range.hMax, range.quads);
    n.state = TILE_READY;
  };
  const paramsOf = (frameIndex: number, extra: Partial<SelectParams> = {}): SelectParams => ({
    frameIndex,
    time: frameIndex,
    observers,
    K,
    window: morphWindow(K),
    cap,
    maxLevel: terrain.maxRenderLevel,
    frustum,
    occluderRadius: sea !== null ? def.radius + sea - 100 : def.radius + terrain.minElevation,
    fadeSeconds: 0,
    prefetch: 0,
    relief: { level: 3, range: 16 * def.radius },
    ...extra,
  });

  // The plain start: the coarse levels in, then the view (eager first, as after a cut) until nothing is wanted.
  const tree = new mod.BodyQuadtree(def.radius, terrain.minElevation, terrain.maxElevation, sea);
  for (const root of tree.roots) await makeReady(tree, root);
  const coarse = async (n: TileNode): Promise<void> => {
    await makeReady(tree, n);
    if (n.level < 3) for (const c of tree.childrenOf(n)) await coarse(c);
  };
  for (const root of tree.roots) await coarse(root);
  let frame = 1;
  let eager = true;
  for (let pass = 0; pass < 4000; pass++) {
    tree.select(paramsOf(frame++, eager ? { eager: true } : {}));
    const wanted = tree.wanted.slice();
    tree.wanted.length = 0;
    for (const n of wanted) await makeReady(tree, n);
    if (wanted.length === 0) {
      if (!eager) break;
      eager = false;
    }
  }
  tree.select(paramsOf(frame++));
  if (tree.wanted.length > 0) throw new Error('the selection did not settle');

  // Where each drawn tile or quadrant lies on the screen: its surface sampled 9 x 9 at the bottom and the top
  // of its bake's range (and at the sea level where it holds ground below it), projected as the camera does.
  const fF = toFixed(f);
  const rF = toFixed(r);
  const uF = toFixed(u);
  const itemOf = (it: DrawItem): Item => {
    const n = it.node;
    const range = ranges.get(n.id)!;
    const q = it.quadrant;
    const lo = q >= 0 ? range.quads[2 * q]! : range.hMin;
    const hi = q >= 0 ? range.quads[2 * q + 1]! : range.hMax;
    const u0 = q >= 0 ? (q & 1) * 0.5 : 0;
    const v0 = q >= 0 ? (q >> 1) * 0.5 : 0;
    const span = q >= 0 ? 0.5 : 1;
    // (As the feature lists a tile's sea sheet: by the bounds the tree holds for it.)
    const hasSea = sea !== null && n.hMin < sea;
    const heights = hasSea ? [lo, hi, sea] : [lo, hi];
    let box: [number, number, number, number] | null = null;
    let distance = Infinity;
    for (let j = 0; j <= 8; j++) {
      for (let i = 0; i <= 8; i++) {
        const dir = frameDir(n.frame, u0 + (span * i) / 8, v0 + (span * j) / 8);
        for (const h of heights) {
          const d = v3.sub(v3.scale(dir, def.radius + h), eye);
          distance = Math.min(distance, v3.len(d));
          const z = v3.dot(d, fF);
          if (z <= 0.05) continue;
          const x = (v3.dot(d, rF) / (z * tanX)) * 0.5 + 0.5;
          const y = 0.5 - (v3.dot(d, uF) / (z * tanY)) * 0.5;
          const px = x * SIZE[0];
          const py = y * SIZE[1];
          box = box ? [Math.min(box[0], px), Math.min(box[1], py), Math.max(box[2], px), Math.max(box[3], py)] : [px, py, px, py];
        }
      }
    }
    if (box && (box[2] < 0 || box[0] > SIZE[0] || box[3] < 0 || box[1] > SIZE[1])) box = null;
    return { key: `${n.key.face}/${n.key.level}/${n.key.x}/${n.key.y}`, level: n.level, quadrant: q, visible: it.visible, sea: hasSea, distance, box: box ? (box.map((x) => Math.round(x)) as [number, number, number, number]) : null };
  };
  const items = tree.items.map(itemOf);
  let ready = 0;
  for (const n of tree.allNodes()) if (n.state === TILE_READY) ready++;
  const out: Selection = {
    quadtree: path.relative(repoRoot, quadtreePath).replaceAll('\\', '/'),
    camera: { fixed: eye, altitude: eyeR - def.radius, distanceToVessel: v3.dist(camera.positionRoot, active.rRoot), fovYDeg: camera.fovY / DEG, K },
    view: { forward: fF, right: rF, up: uF, tanX, tanY },
    observers: observers.map((o) => ({ bias: o.bias, vessel: o.vessel, distanceToCamera: v3.dist(o.pos, eye) })),
    selected: items.length,
    visible: items.filter((x) => x.visible).length,
    withSeaSheet: items.filter((x) => x.visible && x.sea).length,
    deepestLevel: items.reduce((m, x) => Math.max(m, x.level), 0),
    ready,
    nodes: tree.nodeCount,
    items,
  };
  fs.mkdirSync(path.dirname(path.resolve(outFile)), { recursive: true });
  fs.writeFileSync(outFile, JSON.stringify(out, null, 1));
  console.log(
    `${out.quadtree}: selected ${out.selected}, visible ${out.visible}, with a sea sheet ${out.withSeaSheet}, deepest level ${out.deepestLevel}, ${out.ready} tiles ready, ${out.nodes} nodes; ` +
      `the camera ${out.camera.altitude.toFixed(1)} m over the datum, ${out.camera.distanceToVessel.toFixed(1)} m from the vessel's origin, K ${K}; observers: ${out.observers.map((o) => `${o.vessel ? 'vessel' : 'camera'} (bias ${o.bias.toFixed(2)} m, ${o.distanceToCamera.toFixed(1)} m from the camera)`).join(', ')}`,
  );
}

const nameOf = (x: Item): string => `${x.key}${x.quadrant >= 0 ? `:q${x.quadrant}` : ''}`;
const describe = (x: Item): string =>
  `${nameOf(x)} (level ${x.level}, ${x.visible ? 'IN VIEW' : 'not in view'}${x.sea ? ', with a sea sheet' : ''}, ${(x.distance / 1000).toFixed(2)} km, on screen ${x.box ? `x ${x.box[0]}..${x.box[2]}, y ${x.box[1]}..${x.box[3]}` : 'nowhere'})`;

function compare(beforeFile: string, afterFile: string, rect: [number, number, number, number] | null): void {
  const a = JSON.parse(fs.readFileSync(beforeFile, 'utf8')) as Selection;
  const b = JSON.parse(fs.readFileSync(afterFile, 'utf8')) as Selection;
  const inA = new Map(a.items.map((x) => [nameOf(x), x]));
  const inB = new Map(b.items.map((x) => [nameOf(x), x]));
  console.log(`BEFORE ${a.quadtree}: selected ${a.selected}, visible ${a.visible}, with a sea sheet ${a.withSeaSheet}, deepest level ${a.deepestLevel}`);
  console.log(`AFTER  ${b.quadtree}: selected ${b.selected}, visible ${b.visible}, with a sea sheet ${b.withSeaSheet}, deepest level ${b.deepestLevel}`);
  const onlyA = a.items.filter((x) => !inB.has(nameOf(x)));
  const onlyB = b.items.filter((x) => !inA.has(nameOf(x)));
  const flag = a.items.filter((x) => inB.has(nameOf(x)) && inB.get(nameOf(x))!.visible !== x.visible);
  console.log(`drawn only BEFORE (${onlyA.length}):${onlyA.map((x) => `\n  ${describe(x)}`).join('')}`);
  console.log(`drawn only AFTER (${onlyB.length}):${onlyB.map((x) => `\n  ${describe(x)}`).join('')}`);
  console.log(`the same tile or quadrant with another visibility flag (${flag.length}):${flag.map((x) => `\n  ${describe(x)} BEFORE -> ${inB.get(nameOf(x))!.visible ? 'IN VIEW' : 'not in view'} AFTER`).join('')}`);
  if (rect) {
    const over = (x: Item): boolean => x.box !== null && x.box[0] <= rect[2] && x.box[2] >= rect[0] && x.box[1] <= rect[3] && x.box[3] >= rect[1];
    const differs = [...onlyA, ...onlyB, ...flag];
    console.log(`of what differs, over the rectangle x ${rect[0]}..${rect[2]}, y ${rect[1]}..${rect[3]}: ${differs.filter(over).map(nameOf).join(', ') || 'NOTHING'}`);
    for (const [name, s] of [['BEFORE', a], ['AFTER', b]] as const) {
      const drawn = s.items.filter((x) => x.visible && over(x)).sort((p, q) => p.distance - q.distance);
      console.log(`${name}, drawn (in view) over the rectangle (${drawn.length}):${drawn.map((x) => `\n  ${describe(x)}`).join('')}`);
    }
  }
}

/**
 * WHAT THE DEPTH BUFFER HOLDS IN A RECTANGLE OF THE SCREEN under each of two selections: every tile and
 * quadrant that is drawn (in view) is rasterised there as the renderer draws it - its 65 x 65 vertices from
 * the bake (its own heights: the morph towards the parent is left out), and its sea sheet at the sea level
 * where the tile holds ground below it - and the nearest surface of each pixel is kept with the tile, the
 * layer (ground or sea sheet) and the distance. Printed: in how many pixels the two selections show another
 * tile, another layer or another distance, and for those pixels what each shows.
 */
async function cover(beforeFile: string, afterFile: string, rect: [number, number, number, number], nearField: number): Promise<void> {
  const defs = await loadDefs(fsDefSource(path.join(repoRoot, 'data', 'defs')));
  const def = defs.bodies[BODY]!;
  const sea = def.ocean ? def.ocean.seaLevel : null;
  console.log(
    nearField > 0
      ? `THE OPAQUE BUFFER AS THE TERRAIN WRITES IT UNDER THE OCEAN'S NEAR FIELD: a sea sheet's fragment nearer than ${nearField} m is discarded (the ocean draws that water later, over whatever the opaque buffer holds).`
      : 'Every sea sheet drawn whole (no near field of the ocean).',
  );
  const provider = await createTerrainProvider(defs, createFsTileSource(path.join(repoRoot, 'data', 'tiles')), { bodies: [BODY], residentLevel: 0, cacheBytes: 256 * 1024 * 1024 });
  const { tileFrame } = await import('../../src/render/terrain/tileMath');
  const [x0, y0, x1, y1] = rect;
  const w = x1 - x0 + 1;
  const h = y1 - y0 + 1;
  const heightsOf = new Map<string, Float32Array>();
  const raster = async (s: Selection): Promise<{ who: Int32Array; z: Float64Array; names: string[] }> => {
    const who = new Int32Array(w * h).fill(-1);
    const z = new Float64Array(w * h).fill(Infinity);
    const names: string[] = [];
    const { forward, right, up, tanX, tanY } = s.view;
    const eye = s.camera.fixed;
    for (const it of s.items) {
      // (The box is of 9 x 9 samples of the surface: eight pixels of margin for what lies between them.)
      if (!it.visible || !it.box || it.box[0] > x1 + 8 || it.box[2] < x0 - 8 || it.box[1] > y1 + 8 || it.box[3] < y0 - 8) continue;
      const [face, level, tx, ty] = it.key.split('/').map(Number) as [number, number, number, number];
      const key = { face: face as 0 | 1 | 2 | 3 | 4 | 5, level, x: tx, y: ty };
      let heights = heightsOf.get(it.key);
      if (!heights) {
        await provider.prepareTile(BODY, key, 'render');
        heights = Float32Array.from(provider.bakeGeometry(BODY, key).heights);
        heightsOf.set(it.key, heights);
      }
      const frame = tileFrame(key);
      const half = (GRID_VERTS - 1) >> 1;
      const i0 = it.quadrant >= 0 ? (it.quadrant & 1) * half : 0;
      const j0 = it.quadrant >= 0 ? (it.quadrant >> 1) * half : 0;
      const n = it.quadrant >= 0 ? half : GRID_VERTS - 1;
      for (const layer of it.sea && sea !== null ? (['ground', 'sea'] as const) : (['ground'] as const)) {
        const id = names.length;
        names.push(`${nameOf(it)} ${layer}`);
        // The layer's vertices on the screen (x, y in pixels; the depth along the view axis, m).
        const px = new Float64Array((n + 1) * (n + 1));
        const py = new Float64Array((n + 1) * (n + 1));
        const pz = new Float64Array((n + 1) * (n + 1));
        for (let j = 0; j <= n; j++) {
          for (let i = 0; i <= n; i++) {
            const dir = frameDir(frame, (i0 + i) / (GRID_VERTS - 1), (j0 + j) / (GRID_VERTS - 1));
            const height = layer === 'sea' ? sea! : heights[(j0 + j) * GRID_VERTS + (i0 + i)]!;
            const d = v3.sub(v3.scale(dir, def.radius + height), eye);
            const depth = v3.dot(d, forward);
            const k = j * (n + 1) + i;
            pz[k] = depth;
            px[k] = ((v3.dot(d, right) / (depth * tanX)) * 0.5 + 0.5) * SIZE[0];
            py[k] = (0.5 - (v3.dot(d, up) / (depth * tanY)) * 0.5) * SIZE[1];
          }
        }
        const tri = (a: number, b: number, c: number): void => {
          if (pz[a]! <= 0.05 || pz[b]! <= 0.05 || pz[c]! <= 0.05) return;
          const minX = Math.max(x0, Math.floor(Math.min(px[a]!, px[b]!, px[c]!)));
          const maxX = Math.min(x1, Math.ceil(Math.max(px[a]!, px[b]!, px[c]!)));
          const minY = Math.max(y0, Math.floor(Math.min(py[a]!, py[b]!, py[c]!)));
          const maxY = Math.min(y1, Math.ceil(Math.max(py[a]!, py[b]!, py[c]!)));
          if (minX > maxX || minY > maxY) return;
          const area = (px[b]! - px[a]!) * (py[c]! - py[a]!) - (px[c]! - px[a]!) * (py[b]! - py[a]!);
          if (Math.abs(area) < 1e-12) return;
          for (let y = minY; y <= maxY; y++) {
            for (let x = minX; x <= maxX; x++) {
              const sx = x + 0.5;
              const sy = y + 0.5;
              const wa = ((px[b]! - sx) * (py[c]! - sy) - (px[c]! - sx) * (py[b]! - sy)) / area;
              const wb = ((px[c]! - sx) * (py[a]! - sy) - (px[a]! - sx) * (py[c]! - sy)) / area;
              const wc = 1 - wa - wb;
              if (wa < 0 || wb < 0 || wc < 0) continue;
              // (Perspective-correct: the reciprocal of the depth is linear on the screen.)
              const depth = 1 / (wa / pz[a]! + wb / pz[b]! + wc / pz[c]!);
              if (layer === 'sea' && nearField > 0) {
                // The terrain's own rule (shaders/surface.ts): inside the ocean's near field the sheet is not drawn.
                const rx = ((sx / SIZE[0]) * 2 - 1) * tanX;
                const ry = (1 - (sy / SIZE[1]) * 2) * tanY;
                if (depth * Math.sqrt(1 + rx * rx + ry * ry) < nearField) continue;
              }
              const at = (y - y0) * w + (x - x0);
              if (depth < z[at]!) {
                z[at] = depth;
                who[at] = id;
              }
            }
          }
        };
        for (let j = 0; j < n; j++) {
          for (let i = 0; i < n; i++) {
            const a = j * (n + 1) + i;
            tri(a, a + 1, a + n + 1);
            tri(a + 1, a + n + 2, a + n + 1);
          }
        }
      }
    }
    return { who, z, names };
  };
  const a = JSON.parse(fs.readFileSync(beforeFile, 'utf8')) as Selection;
  const b = JSON.parse(fs.readFileSync(afterFile, 'utf8')) as Selection;
  const ra = await raster(a);
  const rb = await raster(b);
  let covered = 0;
  let sky = 0;
  let otherTile = 0;
  let otherDepth = 0;
  const pairs = new Map<string, { pixels: number; box: [number, number, number, number]; zA: number; zB: number }>();
  const count = (m: Map<string, number>, k: string): void => void m.set(k, (m.get(k) ?? 0) + 1);
  const drawsA = new Map<string, number>();
  const drawsB = new Map<string, number>();
  for (let at = 0; at < w * h; at++) {
    const na = ra.who[at]! >= 0 ? ra.names[ra.who[at]!]! : 'nothing (the sky)';
    const nb = rb.who[at]! >= 0 ? rb.names[rb.who[at]!]! : 'nothing (the sky)';
    count(drawsA, na);
    count(drawsB, nb);
    if (ra.who[at]! < 0 && rb.who[at]! < 0) {
      sky++;
      continue;
    }
    covered++;
    if (na !== nb) {
      otherTile++;
      const x = x0 + (at % w);
      const y = y0 + Math.floor(at / w);
      const k = `${na}  ->  ${nb}`;
      const p = pairs.get(k) ?? { pixels: 0, box: [x, y, x, y] as [number, number, number, number], zA: ra.z[at]!, zB: rb.z[at]! };
      p.pixels++;
      p.box = [Math.min(p.box[0], x), Math.min(p.box[1], y), Math.max(p.box[2], x), Math.max(p.box[3], y)];
      pairs.set(k, p);
    } else if (Math.abs(ra.z[at]! - rb.z[at]!) > 1e-6 * ra.z[at]!) otherDepth++;
  }
  console.log(`rectangle x ${x0}..${x1}, y ${y0}..${y1}: ${w * h} pixels, ${sky} of them sky under both selections, ${covered} with a surface.`);
  console.log(`THE NEAREST SURFACE IS ANOTHER TILE, QUADRANT OR LAYER IN ${otherTile} PIXELS; the same tile at another distance in ${otherDepth}.`);
  for (const [k, p] of [...pairs].sort((p, q) => q[1].pixels - p[1].pixels)) console.log(`  ${p.pixels} px at x ${p.box[0]}..${p.box[2]}, y ${p.box[1]}..${p.box[3]}: ${k}   (first such pixel: ${(p.zA / 1000).toFixed(2)} km -> ${(p.zB / 1000).toFixed(2)} km along the view axis)`);
  const list = (m: Map<string, number>): string => [...m].sort((p, q) => q[1] - p[1]).map(([k, n]) => `${k}: ${n}`).join('; ');
  console.log(`BEFORE, nearest surface by pixels: ${list(drawsA)}`);
  console.log(`AFTER,  nearest surface by pixels: ${list(drawsB)}`);
}

async function main(): Promise<void> {
  const [mode, p1, p2, p3, p4] = process.argv.slice(2);
  const rectOf = (s: string | undefined): [number, number, number, number] | null => {
    const r = s ? s.split(',').map(Number) : null;
    return r && r.length === 4 && r.every(Number.isFinite) ? (r as [number, number, number, number]) : null;
  };
  if (mode === 'select' && p1) await select(p1);
  else if (mode === 'compare' && p1 && p2) compare(p1, p2, rectOf(p3));
  else if (mode === 'cover' && p1 && p2 && rectOf(p3)) await cover(p1, p2, rectOf(p3)!, Number(p4 ?? 0) || 0);
  else throw new Error('usage: view-select.ts select <out.json> | compare <before.json> <after.json> [x0,y0,x1,y1] | cover <before.json> <after.json> x0,y0,x1,y1 [near field of the ocean, m]');
}

main().catch((e: unknown) => {
  console.error(e);
  process.exit(1);
});
