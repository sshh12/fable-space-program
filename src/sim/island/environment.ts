/**
 * VesselEnvironment instances of the island and of its host (src/core/contracts/simInternal.ts): the body
 * system supplies gravity, orientation, spin, atmosphere, heating and sunlight; the TerrainProvider
 * supplies the solid surface; the ocean is sea level plus the shared analytic swell.
 *
 * One IslandEnv object is kept per vessel and re-aimed (`aim`) at the start of every step, so stepping
 * allocates nothing. The environment describes the START of the step it is passed to.
 */
import type { BodyDef } from '@/core/contracts/defs';
import type { AtmosphereSample, VesselEnvironment } from '@/core/contracts/simInternal';
import { VACUUM } from '@/core/contracts/simInternal';
import type { SurfaceKind, TerrainProvider } from '@/core/contracts/terrain';
import { oceanSwellHeight } from '@/core/geo/oceanSwell';
import { quat, type Quat } from '@/core/math/quat';
import type { Vec3 } from '@/core/math/vec3';
import { atmosphereFunction } from '../bodies/atmosphere';
import type { BodyInfo, BodySystem } from '../bodies/bodySystem';
import { primeMeridianAngle } from '../bodies/rotation';
import { hasNoSurface } from '../bodies/shape';

/** Altitude above which `surfaceKind` is decided from the band-limited surface instead of the collision surface, m. */
const SURFACE_KIND_COLLISION_CEILING = 3000;

const NO_ATMOSPHERE = (): AtmosphereSample => VACUUM;

/** What a terrain authority offers beyond the contract's `TerrainProvider` (the real provider does; a test surface whose `heightAt` has no cache need not). */
interface StableHeights {
  stableHeightAt(bodyId: string, dir: Vec3, lambdaMin: number): number;
}

/**
 * Where a query goes over from the stable surface to the surface of the terrain regime, as shares of the radar
 * altitude at which the regime begins (`terrain.requestRadarAltitude`): none of the regime's surface above the
 * first (the request of the disc under the vessel, made at the regime's control tick, has been awaited by then:
 * a tenth of the altitude is more than any craft falls in a control tick), all of it under the second.
 */
export const HAND_OVER_FROM = 0.9;
export const HAND_OVER_TO = 0.65;

/**
 * The band-limited height that does not depend on the terrain cache (request island-core-3): the authority's
 * `stableHeightAt` (`heightAt` at no finer than the band its pinned pyramid resolves everywhere). An authority
 * without a cache answers `heightAt`.
 */
export function stableHeight(terrain: TerrainProvider, bodyId: string, dir: Vec3, lambdaMin?: number): number {
  const stable = (terrain as TerrainProvider & Partial<StableHeights>).stableHeightAt;
  return stable !== undefined ? stable.call(terrain, bodyId, dir, lambdaMin ?? 0) : terrain.heightAt(bodyId, dir, lambdaMin);
}

/**
 * The full-detail height where the caller has awaited the surface (`ensureLoaded` under the point: a start on the
 * ground, a member inside the terrain regime): complete data, the same whatever else is resident.
 */
export function finalHeight(terrain: TerrainProvider, bodyId: string, dir: Vec3): number {
  return terrain.heightAt(bodyId, dir);
}

/** Per-body constants shared by every environment on that body. */
export interface BodyEnvBase {
  info: BodyInfo;
  def: BodyDef;
  hasTerrain: boolean;
  /** The body has no solid surface (`surface: 'none'`: a giant): nothing there is ground. */
  noSurface: boolean;
  atmosphereAt: (altitude: number) => AtmosphereSample;
  seaLevel: number;
  surfaceGravity: number;
}

export function bodyEnvBase(info: BodyInfo): BodyEnvBase {
  const def = info.def;
  return {
    info,
    def,
    hasTerrain: def.terrain !== null,
    noSurface: hasNoSurface(def),
    atmosphereAt: def.atmosphere ? atmosphereFunction(def) : NO_ATMOSPHERE,
    seaLevel: def.ocean ? def.ocean.seaLevel : 0,
    surfaceGravity: info.mu / (info.radius * info.radius),
  };
}

export class IslandEnv implements VesselEnvironment {
  /** The island's reference point at `ut` while the vessel's state is an offset from it (frame ISL); absent = BCI. */
  origin?: VesselEnvironment['origin'];
  ut = 0;
  bodyId = '';
  mu = 0;
  radius = 0;
  qFixedToInertial: Quat = { x: 0, y: 0, z: 0, w: 1 };
  spin: Vec3 = { x: 0, y: 0, z: 0 };
  atmosphereAt: (altitude: number) => AtmosphereSample = NO_ATMOSPHERE;
  heating: VesselEnvironment['heating'] = null;
  surfaceFriction = 0.8;
  ocean: VesselEnvironment['ocean'] = null;
  sunDir: Vec3 = { x: 1, y: 0, z: 0 };
  sunVisibility = 1;

  private surfaceOffset = 0;
  /** The air at `altitude` above the mean sphere, on a body whose reference surface stands `surfaceOffset` above that sphere here. */
  private readonly atmosphereAboveSurface = (altitude: number): AtmosphereSample => this.base!.atmosphereAt(altitude - this.surfaceOffset);
  /** Altitude of the vessel this environment is aimed at (selects how surfaceKind is evaluated). */
  private vesselAltitude = 0;
  private base: BodyEnvBase | null = null;
  private readonly oceanImpl: NonNullable<VesselEnvironment['ocean']>;

  constructor(
    private readonly terrain: TerrainProvider,
    handOver: number | null,
  ) {
    this.handOver = handOver;
    this.oceanImpl = {
      density: 0,
      waterHeight: (dirFixed: Vec3): number => {
        const b = this.base!;
        const o = b.def.ocean!;
        return o.seaLevel + oceanSwellHeight(o.swell, b.surfaceGravity, b.info.radius + o.seaLevel, dirFixed, this.ut);
      },
    };
  }

  /**
   * NO QUERY OF A STEP OR OF A READ-OUT DEPENDS ON WHAT THE TERRAIN CACHE HOLDS (docs/handoff/island-core.md 1.5,
   * invariant 12). `handOver` is the radar altitude at which the terrain regime begins for a member of an island
   * (the rules' `terrain.requestRadarAltitude`), null for an environment outside any island (the far set).
   *
   * A band-limited query (the ground clearance of a step, whether a vessel near high ground must be integrated,
   * a radar altitude, the land or water under a vessel) is answered from the vessel's STATE: with h its radar
   * altitude above the STABLE surface (`stableHeight`): above `HAND_OVER_FROM` of the hand-over the stable
   * surface; under `HAND_OVER_TO` of it the surface of the regime (the band-limited query at the band asked
   * for: every crater the lander is about to meet); between, linearly in h from the one to the other. The island
   * puts a member in the terrain regime at h < hand-over, decided on the same stable surface, and requests the
   * disc under it there: when a query first takes anything of the regime's surface, that disc is complete (a
   * host that steps without awaiting it has `incompleteTerrain` in its report). A full-detail query (contact,
   * within metres of the ground) is inside the regime. Outside an island nothing guarantees a finer surface:
   * every query is answered from the stable one, normals are radial, and the sea is where the stable surface
   * is under sea level.
   */
  readonly handOver: number | null;

  readonly terrainHeight = (dirFixed: Vec3, lambdaMin?: number): number => {
    // A body without a surface has NO GROUND, at any depth: every ground query of a step (the clearance of the contact
    // pass, the terrain proximity that forces integration, the ground of the Reduced tier) finds nothing to meet. A
    // height of 0 here was a solid sphere at the giant's MEAN radius, thousands of km above the top of its air at the
    // poles. What ends a vessel there is the floor (`belowFloor`, measured from the spheroid), and nothing else.
    if (this.base!.noSurface) return -Infinity;
    if (!this.base!.hasTerrain) return 0;
    const top = this.handOver;
    if (top === null) return stableHeight(this.terrain, this.bodyId, dirFixed, lambdaMin);
    if (lambdaMin === undefined) return finalHeight(this.terrain, this.bodyId, dirFixed);
    const stable = stableHeight(this.terrain, this.bodyId, dirFixed, lambdaMin);
    const radar = this.vesselAltitude - stable;
    const from = top * HAND_OVER_FROM;
    if (radar >= from) return stable;
    const fine = this.terrain.heightAt(this.bodyId, dirFixed, lambdaMin);
    const to = top * HAND_OVER_TO;
    return radar <= to ? fine : stable + ((from - radar) / (from - to)) * (fine - stable);
  };

  readonly terrainNormal = (dirFixed: Vec3, baseline = 1): Vec3 => {
    if (!this.base!.hasTerrain || this.handOver === null) return { x: dirFixed.x, y: dirFixed.y, z: dirFixed.z };
    return this.terrain.normalAt(this.bodyId, dirFixed, baseline);
  };

  readonly surfaceKind = (dirFixed: Vec3): SurfaceKind => {
    const b = this.base!;
    if (!b.def.ocean) return 'land';
    if (!b.hasTerrain) return 'water';
    // High above the surface the answer only selects which level the altimetry refers to: use the cheap
    // band-limited surface there and the collision surface (what contact sees) near the ground.
    if (this.vesselAltitude > SURFACE_KIND_COLLISION_CEILING) {
      return this.terrainHeight(dirFixed, Math.max(0.3, 0.02 * this.vesselAltitude)) < b.seaLevel ? 'water' : 'land';
    }
    if (this.handOver === null) return this.terrainHeight(dirFixed, 0.3) < b.seaLevel ? 'water' : 'land';
    return this.terrain.surfaceKind(this.bodyId, dirFixed);
  };

  /**
   * Point the environment at body `base` at time `ut` for a vessel at altitude `altitude` above the datum.
   * `surfaceOffset`: the radius of the body's reference surface under the vessel less its mean radius (0 on a
   * body without a shape); the air is sampled at the altitude above that surface.
   */
  aim(base: BodyEnvBase, ut: number, qFixedToInertial: Quat, altitude: number, surfaceOffset = 0): void {
    this.base = base;
    this.ut = ut;
    this.bodyId = base.info.id;
    this.mu = base.info.mu;
    this.radius = base.info.radius;
    this.qFixedToInertial = qFixedToInertial;
    this.spin = base.info.spin;
    this.surfaceOffset = surfaceOffset;
    this.atmosphereAt = surfaceOffset === 0 ? base.atmosphereAt : this.atmosphereAboveSurface;
    this.heating = base.def.atmosphere ? base.def.atmosphere.heating : null;
    this.surfaceFriction = base.def.terrain ? base.def.terrain.surfaceFriction : 0.8;
    this.vesselAltitude = altitude;
    if (base.def.ocean) {
      this.oceanImpl.density = base.def.ocean.density;
      this.ocean = this.oceanImpl;
    } else this.ocean = null;
  }
}

/**
 * Body orientations for the world clock. The world keeps time as a base instant plus an offset (whole
 * physics steps, or a presentation offset): at simulation epochs of 1e9 s a float64 `ut` resolves only
 * 1.2e-7 s, which is 50 micrometres of ground travel at the Earth's equator. Evaluating the prime-meridian
 * angle as W(base) + rate x offset keeps the rotation exactly uniform from step to step and from frame to
 * frame (a landed vessel then moves uniformly at any display rate).
 */
export class OrientationCache {
  private baseUt = NaN;
  private readonly wBase = new Map<string, number>();
  constructor(private readonly system: BodySystem) {}

  /** BCBF -> ROOT orientation of a body at `baseUt + offset`. */
  at(bodyId: string, baseUt: number, offset: number): Quat {
    const m = this.system.body(bodyId).rotation;
    if (m.kind === 'none') return { x: 0, y: 0, z: 0, w: 1 };
    if (baseUt !== this.baseUt) {
      this.wBase.clear();
      this.baseUt = baseUt;
    }
    let w = this.wBase.get(bodyId);
    if (w === undefined) {
      w = primeMeridianAngle(m, baseUt);
      this.wBase.set(bodyId, w);
    }
    const h = 0.5 * (w + m.rate * offset);
    return quat.mul(m.qPole, { x: 0, y: 0, z: Math.sin(h), w: Math.cos(h) });
  }
}
