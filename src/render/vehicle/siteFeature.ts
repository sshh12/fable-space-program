/**
 * createSiteFeature: the launch complexes of the definition library. Every structure of every pad of a site
 * (`padsOf`: the pad list, or the single pad as a list of one) is generated once (generator registry in
 * ./site) and placed in ITS PAD's east / north / up frame on that pad's surface. A pad is a complex of its
 * own: its frame stands at the pad's resolved coordinates, and its arms follow the vessel on that pad.
 *
 *  - Structures are BODY-FIXED shadow casters (drawn into every cascade of their body). An articulated arm
 *    is submitted as a MOVING caster while it swings, so a staggered cascade never holds a stale arm.
 *    Long, low structures (pipe runs) cast only into the cascades that can resolve their shadow; lattice
 *    members cast only into the fine cascades, and a solid stand-in of each lattice casts into the coarse
 *    ones, so the shadow of a mast is a lattice near the camera and a continuous band beyond.
 *  - A structure drawn at LOD 0 casts its shadow from LOD 1 (a shadow map cannot show bolts, treads and
 *    handles, and the every-frame cascades are re-rendered with every caster of the site in them): the
 *    camera's copy casts nothing and a caster copy goes into a shadow-only batch.
 *  - Swing arms and the tail service mast retract when a vessel standing on the pad lights its engines (or
 *    when no vessel stands there); the crew access arm follows the same rule.
 *  - At night the lamp lenses glow and the nearest lamps are registered as local lights.
 */
import type { DefLibrary, LaunchSiteDef, PadDef } from '@/core/contracts/defs';
import type { FrameContext, RenderContext, RenderFeature, ShadowCascadeView } from '@/core/contracts/render';
import type { SimSnapshot } from '@/core/contracts/sim';
import { padLocationOf, padsOf } from '@/core/defs/sites';
import { latLonToDir } from '@/core/geo/cubeSphere';
import { DEG, quat, v3, type Quat, type Vec3 } from '@/core/math';
import { coreOf, type MeshBatch, type MeshInstance, type ModelHandle, type TemporalFeature } from '@/render/core';
import { DEFAULT_LOD_PIXELS, LodSelector, newLodState, type LodState } from './lod';
import { registerCoarseTextures } from './materials';
import './site';
import { LEVEL_GROUND } from './site/survey';
import { FINE_SHADOW_TEXEL, NEAR_SHADOW_TEXEL, generateStructure, type SiteState, type SiteVisual } from './site/types';

export interface SiteFeatureOptions {
  /**
   * Surface height of a pad above the reference radius (default: the pad's resolved `padElevation` when it
   * is a number; a pad whose elevation is 'terrain' needs this resolver, e.g. from the terrain provider).
   */
  padElevation?: (site: LaunchSiteDef, pad: PadDef) => number;
  /**
   * Ground height above the reference radius at a point `east`, `north` metres from the centre of the pad
   * `pad` (e.g. from the terrain provider). With it every structure stands at the height of the ground under
   * its own origin; without it all stand on the pad plane, which is right wherever the terrain is flattened
   * to the pad's elevation across the complex (`PadDef.flatRadius`).
   */
  groundHeight?: (site: LaunchSiteDef, east: number, north: number, pad: PadDef) => number;
  /**
   * Build the earthworks on level ground instead of the site's ground survey (default false): for a caller
   * that draws the site on a level stand-in surface (the vehicle lab's reference sphere), where the real
   * relief the survey describes does not exist.
   */
  levelGround?: boolean;
  /** Most local lights registered per frame (default 12 of the core's 16; the vessel feature takes up to 4). */
  maxLights?: number;
  /** Camera distance beyond which a site is not drawn, m (default 80 km). */
  drawDistance?: number;
}

export interface SiteStats {
  /** Sites with at least one pad drawn in the last frame, and the pads drawn. */
  sites: number;
  pads: number;
  instances: number;
  triangles: number;
  shadowTriangles: number;
  /** Items drawn with partial (dithered) coverage in the last frame (LOD cross-fades in progress). */
  fading: number;
  /** Instances submitted as moving casters in the last frame (arms in motion). */
  movingInstances: number;
  lights: number;
  updateMs: number;
}

export interface SiteFeature extends RenderFeature, TemporalFeature {
  readonly stats: SiteStats;
  /** Ids of the sites of the definition library this feature draws (empty before init). */
  siteIds(): string[];
  /** Ids of the pads of a site, first pad first (empty for an unknown site and before init). */
  padIds(siteId: string): string[];
  /** Presentation state of a pad of a site (night, arm positions); `padId` absent = the site's first pad. */
  state(siteId: string, padId?: string): SiteState | undefined;
  /** Pin parts of the state of a pad (labs and tests), `padId` absent = of every pad of the site; null releases it to the automatic rules. */
  override(siteId: string, patch: Partial<SiteState> | null, padId?: string): void;
  /**
   * Ask AHEAD for the textures of the structures of a site's pads (`padId` absent = of every pad of the site;
   * no argument = of every site). Without it a pad's textures are asked for when the pad is first within the
   * draw distance of the camera or of a vessel of the snapshot (a craft on the pad is in the scene, and so is
   * the pad, while the camera is still far). The page is not idle until what was asked for is in.
   */
  askTextures(siteId?: string, padId?: string): void;
}

/** The models of one structure visual: every LOD as a single-LOD model, and the switch sizes. */
interface StructureModels {
  visual: SiteVisual;
  lods: Record<string, ModelHandle[]>;
  lodPixels: Record<string, readonly number[]>;
}

interface Placed {
  visual: SiteVisual;
  models: StructureModels;
  /** LOD state of each item the pose emits, in emit order. */
  lodStates: LodState[];
  /** Origin and orientation in the body-fixed frame. */
  origin: Vec3;
  q: Quat;
}

/** One pad of a site: its frame on the body, its structures and its own arm state. */
interface SiteRuntime {
  site: LaunchSiteDef;
  pad: PadDef;
  centre: Vec3;
  up: Vec3;
  east: Vec3;
  north: Vec3;
  placed: Placed[];
  state: SiteState;
  target: { arms: number; crewArm: number };
  seen: boolean;
  override: Partial<SiteState> | null;
  /** The textures of the pad's structures have been asked for (the pad is in the scene). */
  texturesAsked: boolean;
}

export function createSiteFeature(options: SiteFeatureOptions = {}): SiteFeature {
  const maxLights = options.maxLights ?? 12;
  const drawDistance = options.drawDistance ?? 80_000;
  let ctx: RenderContext;
  let defs: DefLibrary;
  let batch: MeshBatch;
  /** Shadow casters of the structures in `batch` (never drawn into the G-buffer). */
  let casterBatch: MeshBatch;
  /** Items whose shadow is drawn in the near cascades only. */
  let nearBatch: MeshBatch;
  /** Items whose shadow is drawn in the fine cascades only, and the stand-ins that cast into the coarse ones. */
  let fineBatch: MeshBatch;
  let proxyBatch: MeshBatch;
  /** Stand-ins of low, thin structures: cast only into the coarse cascades that can still resolve them. */
  let proxyNearBatch: MeshBatch;
  /** Simplified casters of dense lattices for the fine cascades (never drawn into the G-buffer). */
  let fineCasterBatch: MeshBatch;
  const sites: SiteRuntime[] = [];
  let lastUt = Number.NaN;
  const lodSelector = new LodSelector();
  const stats: SiteStats = { sites: 0, pads: 0, instances: 0, triangles: 0, shadowTriangles: 0, fading: 0, movingInstances: 0, lights: 0, updateMs: 0 };

  const elevationOf = (site: LaunchSiteDef, pad: PadDef): number => {
    if (options.padElevation) return options.padElevation(site, pad);
    const stated = padLocationOf(site, pad.id).padElevation;
    if (typeof stated === 'number') return stated;
    throw new Error(`site "${site.id}", pad "${pad.id}": padElevation is 'terrain'; pass SiteFeatureOptions.padElevation to resolve it`);
  };

  const buildPad = (site: LaunchSiteDef, pad: PadDef): SiteRuntime => {
    const body = defs.bodies[site.bodyId];
    if (!body) throw new Error(`site "${site.id}": unknown body "${site.bodyId}"`);
    const at = padLocationOf(site, pad.id);
    const up = latLonToDir(at.latDeg * DEG, at.lonDeg * DEG);
    let east = v3.cross({ x: 0, y: 0, z: 1 }, up);
    east = v3.lenSq(east) < 1e-12 ? { x: 0, y: 1, z: 0 } : v3.normalize(east);
    const north = v3.cross(up, east);
    const padHeight = elevationOf(site, pad);
    const centre = v3.scale(up, body.radius + padHeight);
    const meshes = coreOf(ctx).meshes;
    const cache = new Map<string, StructureModels>();
    const placed: Placed[] = pad.structures.map((s) => {
      // (A structure is built on the ground where it stands: the placement is part of what it is.)
      const key = `${s.model}|${JSON.stringify(s.params ?? {})}|${s.offsetEnu.join(',')}|${s.headingDeg}`;
      let entry = cache.get(key);
      if (!entry) {
        const visual = generateStructure(defs, site, s.model, s.params ?? {}, s, options.levelGround ? LEVEL_GROUND : undefined, pad);
        const lods: Record<string, ModelHandle[]> = {};
        const lodPixels: Record<string, readonly number[]> = {};
        for (const [name, model] of Object.entries(visual.models)) {
          lods[name] = model.lods.map((mesh, i) => meshes.createModel({ name: `${model.name}.lod${i}`, lods: [mesh], materials: model.materials }));
          lodPixels[name] = model.lodPixels ?? DEFAULT_LOD_PIXELS;
        }
        entry = { visual, lods, lodPixels };
        cache.set(key, entry);
      }
      const h = s.headingDeg * DEG;
      // Model +X = east turned clockwise by the heading, +Y = up, +Z = -(the heading direction).
      const x = v3.sub(v3.scale(east, Math.cos(h)), v3.scale(north, Math.sin(h)));
      const z = v3.neg(v3.add(v3.scale(east, Math.sin(h)), v3.scale(north, Math.cos(h))));
      // On the ground under its own origin (structures on the pad's hardstand share the pad plane).
      const lift = options.groundHeight ? options.groundHeight(site, s.offsetEnu[0], s.offsetEnu[1], pad) - padHeight : 0;
      const origin = v3.add(v3.add(v3.add(centre, v3.scale(east, s.offsetEnu[0])), v3.scale(north, s.offsetEnu[1])), v3.scale(up, s.offsetEnu[2] + lift));
      return { visual: entry.visual, models: entry, lodStates: [], origin, q: quat.fromBasis(x, up, z) };
    });
    return { site, pad, centre, up, east, north, placed, state: { night: 0, arms: 1, crewArm: 1 }, target: { arms: 1, crewArm: 1 }, seen: false, override: null, texturesAsked: false };
  };

  /**
   * The pad is in the scene: the textures of every model of its structures are asked for, also of the models
   * that only another state draws. The structures are generated at the feature's start; their textures are
   * not (request vehicle-pad-14: from the menu's orbit no pad is in the scene, and none is asked for).
   */
  const askTextures = (rt: SiteRuntime): void => {
    if (rt.texturesAsked) return;
    rt.texturesAsked = true;
    for (const pl of rt.placed) for (const list of Object.values(pl.models.lods)) for (const h of list) h.requestTextures();
  };

  /**
   * Is a vessel of the snapshot within the draw distance of this pad? (Its craft will be looked at from close
   * by.) `fixed` holds the vessels' body-fixed positions of this frame by body, filled on the first question.
   */
  const vesselNear = (rt: SiteRuntime, snapshot: SimSnapshot, fixed: Map<string, Vec3[]>): boolean => {
    let at = fixed.get(rt.site.bodyId);
    if (!at) {
      at = [];
      const body = snapshot.bodies.find((b) => b.id === rt.site.bodyId);
      if (body) for (const v of snapshot.vessels) if (v.bodyId === rt.site.bodyId) at.push(quat.rotateInv(body.qFixedToRoot, v3.sub(v.rRoot, body.rRoot)));
      fixed.set(rt.site.bodyId, at);
    }
    for (const p of at) if (v3.dist(p, rt.centre) <= drawDistance) return true;
    return false;
  };

  /** Is a vessel standing on this pad, and is it firing? */
  const padActivity = (rt: SiteRuntime, snapshot: SimSnapshot): { occupied: boolean; firing: boolean } => {
    const body = snapshot.bodies.find((b) => b.id === rt.site.bodyId);
    if (!body) return { occupied: false, firing: false };
    let occupied = false;
    let firing = false;
    for (const v of snapshot.vessels) {
      if (v.bodyId !== rt.site.bodyId || v.situation !== 'prelaunch') continue;
      const rel = quat.rotateInv(body.qFixedToRoot, v3.sub(v.rRoot, body.rRoot));
      const d = v3.sub(rel, rt.centre);
      const height = v3.dot(d, rt.up);
      if (v3.len(v3.addScaled(d, rt.up, -height)) > rt.pad.flatRadius * 0.25) continue;
      occupied = true;
      for (const p of v.parts) for (const m of p.modules) if (m.type === 'engine' && (m.thrust > 0 || (m.active && m.throttleActual > 0.01))) firing = true;
    }
    return { occupied, firing };
  };

  const feature: SiteFeature = {
    id: 'site',
    order: 0,
    stats,
    siteIds: () => [...new Set(sites.map((s) => s.site.id))],
    padIds: (id) => sites.filter((s) => s.site.id === id).map((s) => s.pad.id),
    state: (id, padId) => sites.find((s) => s.site.id === id && (padId === undefined || s.pad.id === padId))?.state,
    override(id, patch, padId) {
      const pads = sites.filter((s) => s.site.id === id && (padId === undefined || s.pad.id === padId));
      if (pads.length === 0) throw new Error(padId === undefined ? `site feature: unknown site "${id}"` : `site feature: unknown pad "${padId}" of site "${id}"`);
      for (const rt of pads) rt.override = patch;
    },
    askTextures(id, padId) {
      for (const rt of sites) if ((id === undefined || rt.site.id === id) && (padId === undefined || rt.pad.id === padId)) askTextures(rt);
    },

    init(c) {
      ctx = c;
      defs = c.defs;
      batch = coreOf(c).meshes.createBatch('site');
      casterBatch = coreOf(c).meshes.createBatch('site-casters');
      nearBatch = coreOf(c).meshes.createBatch('site-near');
      fineBatch = coreOf(c).meshes.createBatch('site-fine');
      proxyBatch = coreOf(c).meshes.createBatch('site-shadow-proxies');
      proxyNearBatch = coreOf(c).meshes.createBatch('site-shadow-proxies-near');
      fineCasterBatch = coreOf(c).meshes.createBatch('site-casters-fine');
      registerCoarseTextures(coreOf(c).meshes);
      // (The structures of every pad are generated here; no texture is asked for: `askTextures`.)
      for (const site of Object.values(defs.sites)) for (const pad of padsOf(site)) sites.push(buildPad(site, pad));
    },

    prepare(frame: FrameContext) {
      const t0 = performance.now();
      ctx.perf.cpuBegin('site.instances');
      const snapshot = frame.snapshot;
      const dt = Number.isFinite(lastUt) ? Math.max(0, Math.min(60, snapshot.ut - lastUt)) : 0;
      lastUt = snapshot.ut;
      lodSelector.begin(frame);
      batch.begin(frame);
      casterBatch.begin(frame);
      nearBatch.begin(frame);
      fineBatch.begin(frame);
      proxyBatch.begin(frame);
      proxyNearBatch.begin(frame);
      fineCasterBatch.begin(frame);
      stats.sites = 0;
      stats.pads = 0;
      stats.instances = 0;
      // (The pads of one site follow each other in the list.)
      let lastSite: LaunchSiteDef | null = null;
      stats.fading = 0;
      stats.movingInstances = 0;
      const lamps: { pos: Vec3; end: Vec3 | null; dir: Vec3 | null; cone: [number, number] | null; radius: number; castShadow: boolean; intensity: [number, number, number]; range: number; d: number }[] = [];
      const vesselsFixed = new Map<string, Vec3[]>();
      for (const rt of sites) {
        const pose = frame.bodies.find((b) => b.id === rt.site.bodyId);
        if (!pose) continue;
        const drawn = v3.dist(pose.cameraFixed, rt.centre) <= drawDistance;
        // In the scene: in the camera's reach, or a vessel is at it while the camera is still on its way.
        if (!rt.texturesAsked && (drawn || vesselNear(rt, snapshot, vesselsFixed))) askTextures(rt);
        if (!drawn) continue;
        stats.pads++;
        if (rt.site !== lastSite) stats.sites++;
        lastSite = rt.site;
        // ---- state
        const sunEl = Math.asin(Math.max(-1, Math.min(1, v3.dot(quat.rotate(pose.qFixedToRoot, rt.up), pose.sunDir)))) / DEG;
        const act = padActivity(rt, snapshot);
        const st = rt.state;
        st.night = Math.max(0, Math.min(1, (3 - sunEl) / 4));
        rt.target.arms = !act.occupied || act.firing ? 1 : 0;
        rt.target.crewArm = rt.target.arms;
        if (!rt.seen) {
          st.arms = rt.target.arms;
          st.crewArm = rt.target.crewArm;
          rt.seen = true;
        }
        const ease = (cur: number, target: number, seconds: number): number => (target > cur ? Math.min(target, cur + dt / seconds) : Math.max(target, cur - dt / seconds));
        st.arms = ease(st.arms, rt.target.arms, 3.5);
        st.crewArm = ease(st.crewArm, rt.target.crewArm, 6);
        if (rt.override) Object.assign(st, rt.override);
        const moving = { arms: rt.override?.arms === undefined && st.arms !== rt.target.arms, crewArm: rt.override?.crewArm === undefined && st.crewArm !== rt.target.crewArm };
        // ---- instances
        const parent = { originRelCam: pose.centerRelCam, q: pose.qFixedToRoot, prevOriginRelCam: pose.prevCenterRelCam, prevQ: pose.prevQFixedToRoot };
        for (const pl of rt.placed) {
          let item = 0;
          pl.visual.pose(
            st,
            (model, pos, rot, opts) => {
              const state = (pl.lodStates[item++] ??= newLodState());
              const lods = pl.models.lods[model];
              if (!lods) throw new Error(`site: structure posed an unknown model "${model}"`);
              const p = pos ? v3.add(pl.origin, quat.rotate(pl.q, { x: pos[0], y: pos[1], z: pos[2] })) : pl.origin;
              const q = rot ? quat.mul(pl.q, { x: rot[0], y: rot[1], z: rot[2], w: rot[3] }) : pl.q;
              const inst: MeshInstance = {
                originRelCam: v3.add(parent.originRelCam, quat.rotate(parent.q, p)),
                q: quat.mul(parent.q, q),
                prevOriginRelCam: v3.add(parent.prevOriginRelCam, quat.rotate(parent.prevQ, p)),
                prevQ: quat.mul(parent.prevQ, q),
                bodyFixed: !opts?.moving,
              };
              if (opts?.castShadow === false) inst.castShadow = false;
              if (opts?.emissive !== undefined) inst.emissiveScale = opts.emissive;
              if (opts?.grime) inst.soot = opts.grime;
              const target = opts?.shadowProxy ? (opts.fineShadowOnly ? fineCasterBatch : opts.nearShadowOnly ? proxyNearBatch : proxyBatch) : opts?.fineShadowOnly ? fineBatch : opts?.nearShadowOnly ? nearBatch : batch;
              const h0 = lods[0]!;
              const draw = lodSelector.pick(state, lodSelector.sizePx(inst.originRelCam, inst.q, h0.boundsCenter, h0.boundsRadius), pl.models.lodPixels[model]!, lods.length);
              // An ordinary structure casts from a coarser copy; the thin-structure classes cast what is drawn.
              const proxied = target === batch && inst.castShadow !== false;
              if (proxied) inst.castShadow = false;
              target.add(lods[draw.solid]!, inst);
              if (proxied) {
                inst.castShadow = true;
                casterBatch.add(lods[Math.min(Math.max(draw.solid, 1), lods.length - 1)]!, inst);
              }
              if (draw.fading >= 0) stats.fading++;
              if (draw.fading >= 0 && draw.fade > 0.01) {
                // The LOD that dithers in or out casts nothing: the solid one carries the shadow.
                inst.fade = draw.fade;
                inst.castShadow = false;
                target.add(lods[draw.fading]!, inst);
              }
              stats.instances++;
              if (opts?.moving) stats.movingInstances++;
            },
            moving,
          );
          if (st.night > 0.05 && pl.visual.lights) {
            for (const l of pl.visual.lights) {
              const toCam = (p: readonly [number, number, number]): Vec3 => v3.add(parent.originRelCam, quat.rotate(parent.q, v3.add(pl.origin, quat.rotate(pl.q, v3.fromTuple(p)))));
              const rel = toCam(l.pos);
              const end = l.end ? toCam(l.end) : null;
              const dir = l.dir ? v3.normalize(quat.rotate(parent.q, quat.rotate(pl.q, v3.fromTuple(l.dir)))) : null;
              lamps.push({ pos: rel, end, dir, cone: l.cone ?? null, radius: l.radius ?? 0, castShadow: !!l.castShadow, intensity: [l.intensity[0] * st.night, l.intensity[1] * st.night, l.intensity[2] * st.night], range: l.range, d: Math.min(v3.len(rel), end ? v3.len(end) : Infinity) - l.range });
            }
          }
        }
      }
      batch.finish();
      casterBatch.finish();
      nearBatch.finish();
      fineBatch.finish();
      proxyBatch.finish();
      proxyNearBatch.finish();
      fineCasterBatch.finish();
      // The lamps nearest to the camera's reach become local lights.
      lamps.sort((a, b) => a.d - b.d);
      stats.lights = 0;
      for (const l of lamps) {
        if (stats.lights >= maxLights || frame.lights.length >= 16) break;
        if (l.end) frame.lights.push({ kind: 'capsule', posRelCam: l.pos, endRelCam: l.end, intensity: l.intensity, range: l.range, radius: l.radius });
        else if (l.dir) frame.lights.push({ kind: 'spot', posRelCam: l.pos, dirRelCam: l.dir, cone: l.cone ?? [0, Math.PI / 4], intensity: l.intensity, range: l.range, radius: l.radius, ...(l.castShadow ? { castShadow: true } : {}) });
        else frame.lights.push({ kind: 'point', posRelCam: l.pos, intensity: l.intensity, range: l.range, radius: l.radius });
        stats.lights++;
      }
      ctx.perf.cpuEnd('site.instances');
      stats.updateMs = performance.now() - t0;
    },

    drawGBuffer(_frame, pass) {
      // (The shadow stand-ins are never drawn here.)
      batch.drawGBuffer(pass);
      nearBatch.drawGBuffer(pass);
      fineBatch.drawGBuffer(pass);
      stats.triangles = batch.stats.triangles + nearBatch.stats.triangles + fineBatch.stats.triangles;
    },

    drawShadow(_frame, pass, cascade: ShadowCascadeView) {
      // The batch draws body-fixed instances into every cascade and the moving ones only where
      // `cascade.everyFrame` is true.
      casterBatch.drawShadow(pass, cascade);
      if (cascade.texelSize <= NEAR_SHADOW_TEXEL) nearBatch.drawShadow(pass, cascade);
      if (cascade.texelSize <= FINE_SHADOW_TEXEL) {
        fineBatch.drawShadow(pass, cascade);
        fineCasterBatch.drawShadow(pass, cascade);
      } else {
        proxyBatch.drawShadow(pass, cascade);
        if (cascade.texelSize <= NEAR_SHADOW_TEXEL) proxyNearBatch.drawShadow(pass, cascade);
      }
      stats.shadowTriangles = casterBatch.stats.shadowTriangles + nearBatch.stats.shadowTriangles + fineBatch.stats.shadowTriangles + fineCasterBatch.stats.shadowTriangles + proxyBatch.stats.shadowTriangles + proxyNearBatch.stats.shadowTriangles;
    },

    isIdle: () => coreOf(ctx).meshes.isIdle(),

    /**
     * Frame-exact capture (RENDER_API 13): every LOD is chosen afresh from where the camera stands (no
     * hysteresis, no cross-fade in progress), and arms that were easing stand at their targets.
     */
    resetTemporal() {
      for (const rt of sites) {
        for (const pl of rt.placed) pl.lodStates.length = 0;
        rt.state.arms = rt.target.arms;
        rt.state.crewArm = rt.target.crewArm;
      }
    },

    dispose() {
      batch.destroy();
      casterBatch.destroy();
      nearBatch.destroy();
      fineBatch.destroy();
      proxyBatch.destroy();
      proxyNearBatch.destroy();
      fineCasterBatch.destroy();
      const done = new Set<StructureModels>();
      for (const rt of sites) {
        for (const pl of rt.placed) {
          if (done.has(pl.models)) continue;
          done.add(pl.models);
          for (const list of Object.values(pl.models.lods)) for (const h of list) h.destroy();
        }
      }
      sites.length = 0;
    },
  };
  return feature;
}
