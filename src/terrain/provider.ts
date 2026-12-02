/**
 * createTerrainProvider: THE height authority (src/core/contracts/terrain.ts TerrainProvider) plus the
 * RockField and the TerrainBaker the renderer's workers use. Headless and deterministic; the same code runs
 * on the main thread, in workers and in Node.
 *
 * LAZY PER-BODY RESIDENCY (ARCHITECTURE 10.2, 10.5; MIGRATION_V2 4.1c; the contract's interface comment). A served
 * body is either PRELOADED (its manifest read and its resident pyramid pinned at creation and held for the
 * provider's life: v1's behaviour) or LAZY: nothing of it is read at creation; it is loaded (manifest, resident
 * pyramid, sampled flatten discs) by the first `loadBody`, `loadDisc` or `prepareTile` that names it, and RELEASED
 * (every tile of it dropped, its collision memo with it) when no slot holds it any more. A slot holds the body its
 * latest successful request named: a request of the same slot for another body, or `release(slot)`, lets go of it.
 *
 * AN UNLOADED BODY HAS NO HEIGHTS, ONLY BOUNDS (review 1, finding 1). Synchronous queries never start a load (a
 * load whose completion no step awaits would make the simulation depend on I/O timing), and on a body that is not
 * loaded every one of them that describes the surface THROWS a `TerrainNotLoadedError`: heightAt, stableHeightAt,
 * stableSurfaceBound, pinnedBand, normalAt, surfaceKind, prewarmCollision, rocksNear, heightParts and the bakes.
 * `diagnostics().unloadedQueries` counts the refusals. `elevationRange` (the definition's) and `bodyLoaded` always
 * answer; `residency` reports nothing resident.
 *
 * Which bodies are preloaded is `TerrainProviderOptions.preload`: 'all' (the default, v1's behaviour for every
 * caller that exists), 'launchSystems' (the planet systems of the library's launch sites: Earth and the Moon in
 * the Sun-rooted library; every served body when the library has no site), or a list of body ids.
 *
 * HOME AND AWAY, AND WHAT A BODY COSTS (finding 3). The HOME bodies are those of the launch sites' planet systems
 * (every body when the library has no site): a function of the library, not of `preload`. A home body keeps the
 * resident level of its manifest and definition (level 3: 510 height tiles, 65.4 MiB decoded) and a collision memo
 * of 1,024 max-level tiles (20.6 MiB once a disc was requested). Every other body is AWAY: its resident pyramid is
 * capped at AWAY_RESIDENT_LEVEL (level 2: 126 tiles, 16.2 MiB; its pinned band, and with it the stable surface,
 * is twice as coarse: `stableSurfaceBound` is what that costs per body, proven; docs/handoff/
 * solar-system-sim.md has the table) and its memo holds AWAY_COLLISION_TILES tiles (10.3 MiB). The level is part
 * of what the stable surface IS, so every host of one universe uses the same `awayResidentLevel`.
 *
 * THE BUDGET. `cacheBytes` bounds the decoded tiles (resident and in flight) AND the collision memo of every lazy
 * body (charged with the body's first disc, given back at its release); the memos of preloaded bodies are a fixed
 * cost outside it, as in v1. A request that does not fit beside what is pinned is refused with nothing changed:
 * `loadBody` and `loadDisc` resolve to the contract's over-budget result, the v1 forms (`ensureLoaded`,
 * `prepareTile`) reject with the store's `TileBudgetError`.
 */
import type { DefLibrary } from '../core/contracts/defs';
import { TerrainNotLoadedError } from '../core/contracts/terrain';
import type { RockField, RockInstance, SurfaceKind, TerrainHolding, TerrainLoadResult, TerrainProvider, TerrainResidency, TileSource } from '../core/contracts/terrain';
import type { TileKey } from '../core/geo/cubeSphere';
import type { Vec3 } from '../core/math/vec3';
import { TileBaker, type GeometryBake, type NormalMaterialBake } from './baker';
import { BodyTerrain } from './body';
import { CollisionSurface } from './collision';
import { tangentBasis } from './discTiles';
import { PROVEN_SURFACES } from './provenSurfaces';
import { toInstance } from './rocks';
import type { SharedTileStore } from './sharedStore';
import { amplificationBound, collisionQuadReach, stableBoundFromProof, type SurfaceProof } from './surfaceBounds';
import { TileBudgetError, TileStore, type LayerRef, type TileRequest } from './tileStore';

export interface TerrainProviderOptions {
  /**
   * Byte budget of the decoded-tile cache (resident pyramids + pins + LRU) and of the collision memos of lazy
   * bodies, default 384 MiB (the module comment: THE BUDGET).
   */
  cacheBytes?: number;
  /** Capacity of the collision-vertex memo in max-level tiles (21 KB each), default 1024 for a home body and AWAY_COLLISION_TILES for another. */
  collisionCacheTiles?: number;
  /** Bodies to serve (default: every body with a terrain definition). */
  bodies?: readonly string[];
  /**
   * Pyramid levels 0..residentLevel of every layer are loaded at creation and pinned forever (default:
   * manifest.residentHeightLevel, capped by the definition's level and, for an away body, by `awayResidentLevel`).
   * Workers may pass a lower level to save memory; a provider that serves the simulation leaves it out (the level
   * decides the stable surface).
   */
  residentLevel?: number;
  /** The cap of an away body's resident level (the module comment: HOME AND AWAY), default AWAY_RESIDENT_LEVEL. */
  awayResidentLevel?: number;
  /**
   * Bodies loaded at creation and held for the provider's life; every other served body is lazy (the module
   * comment). Default 'all'.
   */
  preload?: 'all' | 'launchSystems' | readonly string[];
  /**
   * The shard-wide decoded-tile store to take every tile from instead of decoding from the tile source
   * (src/terrain/sharedStore.ts; ARCHITECTURE 10.5). Manifests still come from the tile source.
   */
  sharedStore?: SharedTileStore;
}

/** Products and preparation for the renderer's tile workers. */
export interface TerrainBaker {
  /**
   * Load (and pin under `slot`, default "bake", replacing that slot's previous pin) every data tile that
   * bakeGeometry / bakeNormalMaterial / bakeTile / tileBounds read for render tile `key`.
   */
  prepareTile(bodyId: string, key: TileKey, slot?: string): Promise<void>;
  /** 65 x 65 vertex heights at band limit tileSize/32; at maxRenderLevel exactly the collision vertices. */
  bakeGeometry(bodyId: string, key: TileKey): GeometryBake;
  /** 256 x 256 normal/material map at band limit tileSize/128 (see baker.ts for the channel encoding). */
  bakeNormalMaterial(bodyId: string, key: TileKey): NormalMaterialBake;
  /** Both, sharing the coarse evaluation (cheaper than calling the two separately). */
  bakeTile(bodyId: string, key: TileKey): { geometry: GeometryBake; normalMaterial: NormalMaterialBake };
  /** Conservative height range of render tile `key` from resident data, without baking it. */
  tileBounds(bodyId: string, key: TileKey): { hMin: number; hMax: number };
}

export interface TerrainDiagnostics {
  /** Collision vertices evaluated so far, per body. */
  vertexEvaluations: Record<string, number>;
  /** Collision memo tiles held, per body. */
  collisionTiles: Record<string, number>;
  /** Bytes of the collision memo slab, per body (0 until ensureLoaded, prewarmCollision or a query allocates it). */
  collisionMemoBytes: Record<string, number>;
  /** prewarmCollision bookkeeping work units so far (vertex slots scanned/sorted, tiles visited), per body. */
  prewarmWork: Record<string, number>;
  /** Current prewarm job per body: its radius (m) and whether the request was clamped to the memo capacity. */
  prewarm: Record<string, { radius: number; clamped: boolean } | null>;
  /** Shared height samples rewritten by seam reconciliation (tiles quantised with different scales), per body. */
  seamWrites: Record<string, number>;
  /** `bytes`: decoded tiles, resident and in flight; `charged`: the collision memos of lazy bodies; the two together stay within `budget`. */
  cache: { tiles: number; resident: number; pending: number; bytes: number; budget: number; charged: number };
  /**
   * Per served body: 'preloaded', 'loaded' (lazy, held), 'loading' or 'unloaded', the slots holding a lazy one and
   * the bytes of the budget it takes (its tiles and, for a lazy body, its charged collision memo).
   */
  residency: Record<string, { state: 'preloaded' | 'loaded' | 'loading' | 'unloaded'; holders: string[]; bytes: number }>;
  /** Synchronous queries REFUSED (a `TerrainNotLoadedError`) because their body was not loaded, per body. */
  unloadedQueries: Record<string, number>;
}

export interface HeightParts {
  /** Data height D at the band limit, amplification (before modifiers) and the final height. */
  data: number;
  amplification: number;
  height: number;
  /** True when every tile the evaluation read was resident. */
  complete: boolean;
}

export type TerrainAuthority = TerrainProvider &
  RockField &
  TerrainBaker & {
    /** Counters and cache state (instrumentation for tests and the HUD). */
    diagnostics(): TerrainDiagnostics;
    /** Sorted list of cached tiles ("tileset/layer/face/level/x/y", '*' = in flight) for determinism checks. */
    cachedTiles(): string[];
    /** Analytic height split into its parts (tests, tools). */
    heightParts(bodyId: string, dir: Vec3, lambdaMin: number): HeightParts;
    /**
     * The finest wavelength the PINNED pyramid resolves everywhere on a body, m: the data wavelength of its resident
     * level R, lambda0 2^-R (request island-core-3). A band-limited query at or above it reads levels 0..R only
     * (the data chain's weight of level R + 1 is zero there, and the amplification's data scale is capped at R),
     * so its answer does not depend on which finer tiles other requests left in the cache: the contract's
     * `stableHeightAt` is `heightAt` at no finer than this band. Throws `TerrainNotLoadedError` on a body that is
     * not loaded (the level comes from its manifest).
     */
    pinnedBand(bodyId: string): number;
    /** Ids of the bodies served. */
    readonly bodyIds: readonly string[];
    /** Ids of the bodies preloaded at creation (held for the provider's life). */
    readonly preloadedIds: readonly string[];
    /** Ids of the served bodies loaded now (preloaded, and lazy ones some slot holds), sorted. */
    loadedBodies(): string[];
    /** The lazy bodies in memory now with the bytes of the budget each takes and its slots, largest first. */
    holdings(): TerrainHolding[];
  };

const DEFAULT_CACHE_BYTES = 384 * 1024 * 1024;
const DEFAULT_COLLISION_TILES = 1024;
/**
 * The cap of an away body's resident level (the module comment: HOME AND AWAY). Level 2 against the manifests'
 * 3: a quarter of the memory (16.2 MiB for 65.4), a pinned band twice as wide. What the coarser stable surface
 * costs is PROVEN per body (`stableSurfaceBound`; tools/bodies/terrain-bounds.ts, an exhaustive pass over every
 * baked tile; docs/handoff/solar-system-sim.md has the table): the real ground stands up to 4,404 m above the
 * level-2 stable surface on Venus, 3,500 m on Mars and 2,399 m on Pluto (found; proven at most 4,956, 3,661 and
 * 2,730 m of data), and level 3 does not bring those three under 2 km either (3,336, 2,914 and 2,640 m found). So
 * the level is a choice of memory, and the trigger of the island's terrain regime must come from the bound, not
 * from a fixed 2 km. (The sampled 1,420 m on Mars and 1,582 m on Pluto this comment used to state were lattice
 * misses of tools/bodies/stable-surface.ts.)
 */
export const AWAY_RESIDENT_LEVEL = 2;
/**
 * Collision memo capacity of an away body, max-level tiles (10.3 MiB): the 40 m disc the island warms before a
 * touchdown covers at most 155 of them at the finest tile of the staged bodies (7.1 m), within the half of the
 * capacity a warm-up may take.
 */
export const AWAY_COLLISION_TILES = 512;

interface BodyRuntime {
  terrain: BodyTerrain;
  collision: CollisionSurface;
  baker: TileBaker;
  /** A lazy body whose collision memo is not charged against the budget yet (the first collision query or disc charges it). */
  memoUncharged: boolean;
  /**
   * What is proven about the body's data (the proof of its tile set by content hash, surfaceBounds.ts) with what the
   * amplification can raise and the reach of a collision quad, m; null when the tile set has no proof.
   */
  proven: { proof: SurfaceProof; rise: number; quad: number; pinnedDrop: number } | null;
}

/**
 * The planet systems of the library's launch sites: every body whose system (the highest ancestor that is not
 * the star and whose parent is the star or nothing) is that of a site's body. Null when the library has no site.
 */
function launchSystemBodies(defs: DefLibrary): Set<string> | null {
  const siteBodies = Object.values(defs.sites).map((s) => s.bodyId);
  if (!siteBodies.length) return null;
  const isStar = (id: string): boolean => (defs.bodies[id]?.emission ?? null) !== null;
  const systemOf = (id: string): string => {
    let cur = id;
    for (;;) {
      const p = defs.bodies[cur]?.parent ?? null;
      if (p === null || isStar(p)) return cur;
      cur = p;
    }
  };
  const systems = new Set(siteBodies.map(systemOf));
  return new Set(Object.keys(defs.bodies).filter((id) => !isStar(id) && systems.has(systemOf(id))));
}

/** How the load of a lazy body ended: in memory, overtaken by a release, or refused by the budget (nothing of it kept). */
type BodyLoad = 'loaded' | 'superseded' | TileBudgetError;

interface LazyBody {
  /** Bumped at every release, so a load that a release overtook does not install its runtime. */
  generation: number;
  loading: Promise<BodyLoad> | null;
  /** The slots that hold the body, and those whose request for it is still running. */
  holders: Set<string>;
  refs: LayerRef[];
}

const LOADED: TerrainLoadResult = { ok: true };
const NOTHING_RESIDENT: TerrainResidency = { residentLevel: -1, availableLevel: -1, effectiveLevel: 0, complete: false };
const memoOwner = (bodyId: string): string => `memo:${bodyId}`;

export async function createTerrainProvider(defs: DefLibrary, tileSource: TileSource, opts: TerrainProviderOptions = {}): Promise<TerrainAuthority> {
  const store = new TileStore(tileSource, opts.cacheBytes ?? DEFAULT_CACHE_BYTES, opts.sharedStore ?? null);
  const sites = Object.values(defs.sites);
  const ids = (opts.bodies ?? Object.keys(defs.bodies).filter((id) => defs.bodies[id]!.terrain !== null)).slice().sort();
  for (const id of ids) {
    const def = defs.bodies[id];
    if (!def) throw new Error(`createTerrainProvider: unknown body "${id}"`);
    if (!def.terrain) throw new Error(`createTerrainProvider: body "${id}" has no terrain definition`);
  }
  const pre = opts.preload ?? 'all';
  /** The home bodies (the module comment), null when every body is one. */
  const home = launchSystemBodies(defs);
  const launch = pre === 'launchSystems' ? home : null;
  if (typeof pre !== 'string') for (const id of pre) if (!ids.includes(id)) throw new Error(`createTerrainProvider: preload names "${id}", which this provider does not serve (served: ${ids.join(', ')})`);
  const preloaded = ids.filter((id) => (pre === 'all' ? true : pre === 'launchSystems' ? launch === null || launch.has(id) : pre.includes(id)));
  const bodies = new Map<string, BodyRuntime>();
  const makeRuntime = (id: string, manifest: Awaited<ReturnType<TileSource['manifest']>>, isLazy: boolean): BodyRuntime => {
    const def = defs.bodies[id]!;
    const isHome = home === null || home.has(id);
    const level = opts.residentLevel ?? (isHome ? undefined : Math.min(manifest.residentHeightLevel, def.terrain!.residentLevel ?? Infinity, opts.awayResidentLevel ?? AWAY_RESIDENT_LEVEL));
    const terrain = new BodyTerrain(def, manifest, store, sites, level);
    const capacity = opts.collisionCacheTiles ?? (isHome ? DEFAULT_COLLISION_TILES : AWAY_COLLISION_TILES);
    // a proof is of a tile set without sparse levels and of a body without flatten discs (surfaceBounds.ts)
    const proof = terrain.heightCov.maxLevel === terrain.g && terrain.discs.length === 0 ? (PROVEN_SURFACES[manifest.contentHash] ?? null) : null;
    const proven = proof
      ? {
          proof,
          rise: amplificationBound(def, terrain.g, terrain.model).rise,
          quad: collisionQuadReach(def.radius, terrain.maxRenderLevel),
          pinnedDrop: amplificationBound(def, terrain.g, terrain.model, terrain.log2Lambda0 - terrain.residentLevel).drop,
        }
      : null;
    return { terrain, collision: new CollisionSurface(terrain, capacity), baker: new TileBaker(terrain), memoUncharged: isLazy, proven };
  };
  /** Resolve the 'sample' flatten-disc elevations of a body from final data at the disc centres. */
  const sampleDiscs = async (b: BodyRuntime, slot: string): Promise<void> => {
    const t = b.terrain;
    for (const disc of t.discs) {
      if (!disc.sample) continue;
      const centre = { x: disc.cx, y: disc.cy, z: disc.cz };
      await store.ensure(t.discRequests(centre, 1), slot);
      t.main.setDir(centre.x, centre.y, centre.z);
      t.main.incomplete = false;
      const h = t.main.naturalDataHeight();
      if (t.main.incomplete) throw new Error(`${disc.source}: data at the disc centre did not load`);
      disc.elevation = h;
    }
    await store.ensure([], slot);
  };
  // The preloaded bodies: v1's sequence exactly (every manifest, then every pyramid pinned forever, then the discs).
  for (const id of preloaded) bodies.set(id, makeRuntime(id, await tileSource.manifest(defs.bodies[id]!.terrain!.tileset), false));
  for (const id of preloaded) {
    const b = bodies.get(id)!;
    await store.ensure(b.terrain.pyramidRequests(b.terrain.residentLevel), null, true);
  }
  for (const id of preloaded) await sampleDiscs(bodies.get(id)!, '__disc-elevation');

  // Lazy bodies (the module comment).
  const lazy = new Map<string, LazyBody>();
  for (const id of ids) if (!preloaded.includes(id)) lazy.set(id, { generation: 0, loading: null, holders: new Set(), refs: [] });
  /** The body each slot holds (its latest successful request named it). */
  const slotBody = new Map<string, string>();
  /** The body a slot's running request named, while the slot does not hold it yet. */
  const pendingHold = new Map<string, string>();
  /** The serial of each slot's latest request: a request that completes under another serial was overtaken or released. */
  const slotSerial = new Map<string, number>();
  let serials = 0;
  const unloadedQueries: Record<string, number> = {};
  const notServed = (bodyId: string): Error => new Error(`terrain: body "${bodyId}" is not served by this provider (served: ${ids.join(', ')})`);

  /** Drop everything of a lazy body: its tiles, its collision memo and charge, and a load in flight. */
  const releaseBody = (id: string): void => {
    const l = lazy.get(id)!;
    l.generation++;
    l.loading = null;
    if (bodies.has(id)) {
      store.releaseSlot(`__resident:${id}`);
      store.releaseSlot(`__disc-elevation:${id}`);
      store.dropLayers(l.refs);
      store.uncharge(memoOwner(id));
      bodies.delete(id);
    }
  };
  /** `slot` lets go of `bodyId`: a lazy body nothing else holds is released. */
  const unhold = (bodyId: string, slot: string): void => {
    const l = lazy.get(bodyId);
    if (!l || !l.holders.delete(slot)) return;
    if (l.holders.size === 0) releaseBody(bodyId);
  };
  /** A request of `slot` for `bodyId` begins: the body is kept from release while it runs; the slot still holds what it held. */
  const begin = (slot: string, bodyId: string): number => {
    const waiting = pendingHold.get(slot);
    if (waiting !== undefined && waiting !== bodyId && slotBody.get(slot) !== waiting) unhold(waiting, slot);
    pendingHold.set(slot, bodyId);
    lazy.get(bodyId)?.holders.add(slot);
    const serial = ++serials;
    slotSerial.set(slot, serial);
    return serial;
  };
  /** The request succeeded: the slot holds `bodyId` and lets go of the body it held before. */
  const commit = (slot: string, bodyId: string): void => {
    if (pendingHold.get(slot) === bodyId) pendingHold.delete(slot);
    const prev = slotBody.get(slot);
    slotBody.set(slot, bodyId);
    if (prev !== undefined && prev !== bodyId) unhold(prev, slot);
  };
  /** The request was refused: the slot holds what it held before it. */
  const abandon = (slot: string, bodyId: string): void => {
    if (pendingHold.get(slot) === bodyId) pendingHold.delete(slot);
    if (slotBody.get(slot) !== bodyId) unhold(bodyId, slot);
  };
  const isLoaded = (bodyId: string): boolean => bodies.has(bodyId) && (lazy.get(bodyId)?.loading ?? null) === null;

  /** Load a lazy body that is not loaded: one load per body at a time, shared by every request that waits for it. */
  const load = (id: string): Promise<BodyLoad> => {
    const l = lazy.get(id)!;
    if (l.loading) return l.loading;
    const gen = l.generation;
    const job = (async (): Promise<BodyLoad> => {
      const manifest = await tileSource.manifest(defs.bodies[id]!.terrain!.tileset);
      if (l.generation !== gen) return 'superseded';
      const b = makeRuntime(id, manifest, true);
      l.refs = b.terrain.lcRef ? [b.terrain.heightRef, b.terrain.lcRef] : [b.terrain.heightRef];
      bodies.set(id, b);
      const pyramid = store.tryEnsure(b.terrain.pyramidRequests(b.terrain.residentLevel), `__resident:${id}`);
      if (pyramid instanceof TileBudgetError) return pyramid;
      await pyramid;
      if (l.generation !== gen) return 'superseded';
      await sampleDiscs(b, `__disc-elevation:${id}`);
      return l.generation === gen ? 'loaded' : 'superseded';
    })();
    const settled = job.then(
      (r): BodyLoad => {
        if (l.generation === gen) {
          if (r === 'loaded') l.loading = null;
          else releaseBody(id);
        }
        return r;
      },
      (e: unknown): BodyLoad => {
        // refused by the budget, or an I/O error: nothing of the body stays, and a later request starts again
        if (l.generation === gen) releaseBody(id);
        if (e instanceof TileBudgetError) return e;
        throw e;
      },
    );
    l.loading = settled;
    return settled;
  };

  const holdings = (): TerrainHolding[] => {
    const out: TerrainHolding[] = [];
    for (const [id, l] of lazy) if (bodies.has(id)) out.push({ bodyId: id, bytes: store.bytesOf(l.refs) + store.chargeOf(memoOwner(id)), slots: [...l.holders].sort() });
    return out.sort((a, b) => b.bytes - a.bytes || (a.bodyId < b.bodyId ? -1 : 1));
  };
  const overBudget = (bodyId: string, slot: string, e: TileBudgetError): TerrainLoadResult => ({
    ok: false,
    reason: 'overBudget',
    bodyId,
    slot,
    neededBytes: e.neededBytes,
    budgetBytes: e.budgetBytes,
    usedBytes: e.usedBytes,
    evictableBytes: e.evictableBytes,
    held: holdings(),
  });

  /**
   * The one path of every request: hold `bodyId` under `slot` (loading it first when it is lazy and not loaded)
   * and pin the tiles `pin` names (none: the slot holds the body alone). `memo`: the request is a disc, so the
   * collision memo is allocated here (async context) rather than inside the first contact query; a lazy body's
   * is charged against the budget with the disc. On a loaded body the pins and every eviction they cause are
   * decided synchronously, inside this call.
   */
  const request = (bodyId: string, slot: string, pin: ((b: BodyRuntime) => TileRequest[]) | null, memo: boolean): Promise<TerrainLoadResult> => {
    if (!ids.includes(bodyId)) throw notServed(bodyId);
    const serial = begin(slot, bodyId);
    const overtaken = (): TerrainLoadResult => ({ ok: false, reason: 'released', bodyId, slot });
    const finish = (): Promise<TerrainLoadResult> => {
      const b = bodies.get(bodyId)!;
      if (pin === null) {
        store.releaseSlot(slot);
        commit(slot, bodyId);
        return Promise.resolve(LOADED);
      }
      const isLazy = lazy.has(bodyId);
      if (memo && !isLazy) b.collision.allocate();
      const tiles = store.tryEnsure(pin(b), slot, false, memo && b.memoUncharged ? { owner: memoOwner(bodyId), bytes: b.collision.slabBytes } : null);
      if (tiles instanceof TileBudgetError) {
        abandon(slot, bodyId);
        return Promise.resolve(overBudget(bodyId, slot, tiles));
      }
      if (memo && isLazy) {
        b.memoUncharged = false;
        b.collision.allocate();
      }
      commit(slot, bodyId);
      return tiles.then(() => (slotSerial.get(slot) === serial ? LOADED : overtaken()));
    };
    if (isLoaded(bodyId)) return finish();
    return load(bodyId).then((r) => {
      if (r instanceof TileBudgetError) {
        abandon(slot, bodyId);
        return overBudget(bodyId, slot, r);
      }
      if (slotSerial.get(slot) !== serial) return overtaken();
      if (r === 'superseded') {
        abandon(slot, bodyId);
        return overtaken();
      }
      return finish();
    });
  };
  /** The v1 forms resolve to nothing and reject where the budget refuses. */
  const orReject = (r: TerrainLoadResult): void => {
    if (!r.ok && r.reason === 'overBudget') throw new TileBudgetError(r.neededBytes, r.budgetBytes, r.usedBytes, r.evictableBytes);
  };

  /** The runtime of a served body that is loaded; on a lazy body that is not, the refusal (counted). */
  const loaded = (bodyId: string, query: string): BodyRuntime => {
    const b = bodies.get(bodyId);
    const l = lazy.get(bodyId);
    if (b && (!l || l.loading === null)) return b;
    if (!b && !l) throw notServed(bodyId);
    unloadedQueries[bodyId] = (unloadedQueries[bodyId] ?? 0) + 1;
    throw new TerrainNotLoadedError(bodyId, query);
  };
  /** The collision surface of a loaded body; a lazy body's memo, allocated by its first query when no disc was requested, is charged without a test. */
  const collisionOf = (bodyId: string, b: BodyRuntime): CollisionSurface => {
    if (b.memoUncharged) {
      b.memoUncharged = false;
      store.chargeNow(memoOwner(bodyId), b.collision.slabBytes);
    }
    return b.collision;
  };
  const unit = (d: Vec3): Vec3 => {
    const l2 = d.x * d.x + d.y * d.y + d.z * d.z;
    if (Math.abs(l2 - 1) <= 1e-12) return d;
    const l = Math.sqrt(l2);
    return { x: d.x / l, y: d.y / l, z: d.z / l };
  };
  const log2Band = (lambdaMin: number): number => {
    if (Number.isNaN(lambdaMin)) throw new TypeError('terrain: lambdaMin is NaN');
    return lambdaMin > 0 ? Math.log2(lambdaMin) : -Infinity;
  };

  const heightAt = (bodyId: string, dir: Vec3, lambdaMin?: number): number => {
    store.tick++;
    const b = loaded(bodyId, 'heightAt');
    const d = unit(dir);
    if (lambdaMin === undefined) return collisionOf(bodyId, b).heightAt(d);
    const ev = b.terrain.main;
    ev.setDir(d.x, d.y, d.z);
    ev.incomplete = false;
    return ev.height(log2Band(lambdaMin));
  };

  const bandOf = (b: BodyRuntime): number => 2 ** (b.terrain.log2Lambda0 - b.terrain.residentLevel);
  const pinnedBand = (bodyId: string): number => bandOf(loaded(bodyId, 'pinnedBand'));

  const authority: TerrainAuthority = {
    pinnedBand,
    stableHeightAt(bodyId: string, dir: Vec3, lambdaMin: number): number {
      return heightAt(bodyId, dir, Math.max(lambdaMin, bandOf(loaded(bodyId, 'stableHeightAt'))));
    },
    bodyIds: ids,
    preloadedIds: preloaded,

    loadedBodies(): string[] {
      return [...bodies.keys()].filter((id) => lazy.get(id)?.loading == null).sort();
    },

    holdings,

    bodyLoaded(bodyId: string): boolean {
      if (!ids.includes(bodyId)) throw notServed(bodyId);
      return isLoaded(bodyId);
    },

    loadBody(bodyId: string, slot: string): Promise<TerrainLoadResult> {
      return request(bodyId, slot, null, false);
    },

    loadDisc(bodyId: string, dir: Vec3, radius: number, slot: string): Promise<TerrainLoadResult> {
      store.tick++;
      const d = unit(dir);
      const r = Math.max(0, radius);
      return request(bodyId, slot, (b) => b.terrain.discRequests(d, r), true);
    },

    release(slot: string): void {
      store.releaseSlot(slot);
      slotSerial.delete(slot);
      const waiting = pendingHold.get(slot);
      const held = slotBody.get(slot);
      pendingHold.delete(slot);
      slotBody.delete(slot);
      if (waiting !== undefined && waiting !== held) unhold(waiting, slot);
      if (held !== undefined) unhold(held, slot);
    },

    heightAt,

    normalAt(bodyId: string, dir: Vec3, baseline: number): Vec3 {
      store.tick++;
      const b = loaded(bodyId, 'normalAt');
      const d = unit(dir);
      const collision = collisionOf(bodyId, b);
      const R = b.terrain.radius;
      const half = Math.max(1e-3, baseline) / 2;
      const { ex, ey } = tangentBasis(d);
      const pt = (sx: number, sy: number): Vec3 => {
        const x = d.x + (ex.x * sx + ey.x * sy) / R;
        const y = d.y + (ex.y * sx + ey.y * sy) / R;
        const z = d.z + (ex.z * sx + ey.z * sy) / R;
        const l = Math.sqrt(x * x + y * y + z * z);
        const u = { x: x / l, y: y / l, z: z / l };
        const r = R + collision.heightAt(u);
        return { x: u.x * r, y: u.y * r, z: u.z * r };
      };
      const a1 = pt(half, 0);
      const a0 = pt(-half, 0);
      const b1 = pt(0, half);
      const b0 = pt(0, -half);
      const tx = { x: a1.x - a0.x, y: a1.y - a0.y, z: a1.z - a0.z };
      const ty = { x: b1.x - b0.x, y: b1.y - b0.y, z: b1.z - b0.z };
      let nx = tx.y * ty.z - tx.z * ty.y;
      let ny = tx.z * ty.x - tx.x * ty.z;
      let nz = tx.x * ty.y - tx.y * ty.x;
      if (nx * d.x + ny * d.y + nz * d.z < 0) {
        nx = -nx;
        ny = -ny;
        nz = -nz;
      }
      const l = Math.sqrt(nx * nx + ny * ny + nz * nz);
      return l > 0 ? { x: nx / l, y: ny / l, z: nz / l } : d;
    },

    surfaceKind(bodyId: string, dir: Vec3): SurfaceKind {
      store.tick++;
      const b = loaded(bodyId, 'surfaceKind');
      const ocean = defs.bodies[bodyId]!.ocean;
      if (!ocean) return 'land';
      return collisionOf(bodyId, b).heightAt(unit(dir)) < ocean.seaLevel ? 'water' : 'land';
    },

    ensureLoaded(bodyId: string, dir: Vec3, radius: number, slot?: string): Promise<void> {
      return authority.loadDisc(bodyId, dir, radius, slot ?? 'default').then(orReject);
    },

    prewarmCollision(bodyId: string, dir: Vec3, radius: number, maxVertices: number): number {
      store.tick++;
      return collisionOf(bodyId, loaded(bodyId, 'prewarmCollision')).prewarm(unit(dir), Math.max(0, radius), maxVertices);
    },

    residency(bodyId: string, dir: Vec3): TerrainResidency {
      store.tick++;
      if (!isLoaded(bodyId)) {
        if (!ids.includes(bodyId)) throw notServed(bodyId);
        return { ...NOTHING_RESIDENT };
      }
      const b = bodies.get(bodyId)!;
      const d = unit(dir);
      const ev = b.terrain.main;
      ev.setDir(d.x, d.y, d.z);
      return {
        residentLevel: ev.residentLevel(),
        availableLevel: ev.availableLevel(),
        effectiveLevel: ev.effectiveLevel(),
        complete: ev.heightComplete() && ev.landcoverComplete(),
      };
    },

    elevationRange(bodyId: string): { min: number; max: number } {
      if (!ids.includes(bodyId)) throw notServed(bodyId);
      const t = defs.bodies[bodyId]!.terrain!;
      return { min: t.minElevation, max: t.maxElevation };
    },

    stableSurfaceBound(bodyId: string, lambdaMin: number): number | null {
      const b = loaded(bodyId, 'stableSurfaceBound');
      if (Number.isNaN(lambdaMin)) throw new TypeError('terrain: lambdaMin is NaN');
      if (!b.proven) return null;
      const t = b.terrain;
      // at or below the pinned band the stable surface is the resident level itself (no rounding of the band's logarithm)
      const pinned = lambdaMin <= bandOf(b);
      const level = pinned ? t.residentLevel : t.log2Lambda0 - Math.log2(lambdaMin);
      // what the amplification can lower the stable surface itself by: nothing at a band above its longest component
      const stableDrop = pinned ? b.proven.pinnedDrop : amplificationBound(defs.bodies[bodyId]!, t.g, t.model, Math.log2(lambdaMin)).drop;
      return stableBoundFromProof(b.proven.proof, t.residentLevel, level, b.proven.rise, b.proven.quad, stableDrop);
    },

    rocksNear(bodyId: string, dir: Vec3, radius: number, minRadius: number): RockInstance[] {
      store.tick++;
      const b = loaded(bodyId, 'rocksNear');
      const model = b.terrain.model;
      if (!model.rocks) return [];
      const d = unit(dir);
      const r = Math.max(0, radius);
      const list = model.rocks.rocksIn(d, r, Math.max(0, minRadius), model.rockAbundance, model.rockAbundanceBound);
      const ev = b.terrain.main;
      return list.map((c) => {
        const inst = toInstance(c, 0);
        ev.setDir(inst.dir.x, inst.dir.y, inst.dir.z);
        inst.baseHeight = ev.height(b.terrain.collisionLog2Lambda, false);
        return inst;
      });
    },

    prepareTile(bodyId: string, key: TileKey, slot?: string): Promise<void> {
      store.tick++;
      return request(bodyId, slot ?? 'bake', (b) => b.terrain.tileRequests(key.face, key.level, key.x, key.y), false).then(orReject);
    },

    bakeGeometry(bodyId: string, key: TileKey): GeometryBake {
      store.tick++;
      return loaded(bodyId, 'bakeGeometry').baker.bakeGeometry(key);
    },

    bakeNormalMaterial(bodyId: string, key: TileKey): NormalMaterialBake {
      store.tick++;
      return loaded(bodyId, 'bakeNormalMaterial').baker.bakeNormalMaterial(key);
    },

    bakeTile(bodyId: string, key: TileKey): { geometry: GeometryBake; normalMaterial: NormalMaterialBake } {
      store.tick++;
      return loaded(bodyId, 'bakeTile').baker.bakeTile(key);
    },

    tileBounds(bodyId: string, key: TileKey): { hMin: number; hMax: number } {
      store.tick++;
      return loaded(bodyId, 'tileBounds').baker.tileBounds(key);
    },

    diagnostics(): TerrainDiagnostics {
      const vertexEvaluations: Record<string, number> = {};
      const collisionTiles: Record<string, number> = {};
      const collisionMemoBytes: Record<string, number> = {};
      const prewarmWork: Record<string, number> = {};
      const prewarm: Record<string, { radius: number; clamped: boolean } | null> = {};
      const seamWrites: Record<string, number> = {};
      for (const [id, b] of bodies) {
        vertexEvaluations[id] = b.collision.vertexEvaluations;
        collisionTiles[id] = b.collision.tileCount;
        collisionMemoBytes[id] = b.collision.memoBytes;
        prewarmWork[id] = b.collision.prewarmWork;
        prewarm[id] = b.collision.prewarmState;
        seamWrites[id] = b.terrain.seams.writes;
      }
      const residency: TerrainDiagnostics['residency'] = {};
      for (const id of ids) {
        const l = lazy.get(id);
        const b = bodies.get(id);
        const bytes = b ? store.bytesOf(b.terrain.lcRef ? [b.terrain.heightRef, b.terrain.lcRef] : [b.terrain.heightRef]) + store.chargeOf(memoOwner(id)) : 0;
        residency[id] = !l
          ? { state: 'preloaded', holders: [], bytes }
          : { state: l.loading !== null ? 'loading' : b ? 'loaded' : 'unloaded', holders: [...l.holders].sort(), bytes };
      }
      return { vertexEvaluations, collisionTiles, collisionMemoBytes, prewarmWork, prewarm, seamWrites, cache: store.stats(), residency, unloadedQueries: { ...unloadedQueries } };
    },

    cachedTiles(): string[] {
      return store.residentKeys();
    },

    heightParts(bodyId: string, dir: Vec3, lambdaMin: number): HeightParts {
      store.tick++;
      const b = loaded(bodyId, 'heightParts');
      const d = unit(dir);
      const ev = b.terrain.main;
      ev.setDir(d.x, d.y, d.z);
      ev.incomplete = false;
      const lam = new Float64Array([log2Band(lambdaMin)]);
      const out = new Float64Array(1);
      const data = new Float64Array(1);
      const amp = new Float64Array(1);
      ev.heights(lam, 1, out, Infinity, data, amp);
      return { data: data[0]!, amplification: amp[0]!, height: out[0]!, complete: !ev.incomplete };
    },
  };
  return authority;
}
