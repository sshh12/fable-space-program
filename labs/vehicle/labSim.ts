/**
 * Lab simulation for the vehicle package: a FakeSim (bodies, time, readouts) whose vessel list is replaced
 * by vessels assembled with the frozen vessel facade (src/sim/vessel/public.ts). It places the stack on the
 * launch mount, on a ground slab or in space, lets the lab drive module states, and fires stages with
 * `splitForStage`: the separated vessels drift apart kinematically on their separation velocities, so
 * debris is drawn as full models. It is a stand for looking at models, not physics.
 */
import type { PlayerCommands } from '@/core/contracts/controls';
import type { DefLibrary, DockingPortModuleDef, ScenarioDef } from '@/core/contracts/defs';
import { padLocationOf, padOf } from '@/core/defs/sites';
import type { LocalSession, SessionDebug } from '@/core/contracts/session';
import type { CraftSnapshot, ModuleState, PartSnapshot, SimEvent, SimSnapshot, VesselSnapshot } from '@/core/contracts/sim';
import { createFakeSim, type FakeScene } from '@/core/fakes/fakeSim';
import { latLonToDir } from '@/core/geo/cubeSphere';
import { DEG, quat, v3, type Quat, type Vec3 } from '@/core/math';
import { enuAt } from '@/render/core/lab';
import { legPose } from '@/render/vehicle';
import { fairingPanelOf } from '@/render/vehicle/vesselFeature';
import { assembleVessel, setModuleStateForLab, splitForStage, vesselPartSnapshots, type Vessel } from '@/sim/vessel/public';
import { portFrame } from '@/sim/contact/capture';

export type LabPlace =
  /** Standing on the launch mount of a pad of a site (absent: its first pad): lowest point at pad elevation + clamp height. */
  | { kind: 'pad'; siteId: string; padId?: string; padElevation: number }
  /** Lowest point at `height` above the reference radius of a body. */
  | { kind: 'ground'; bodyId: string; latDeg: number; lonDeg: number; height: number; headingDeg: number }
  /** Where the FakeSim scene puts its vessel; attitude: nose across the sun line, dorsal side to the zenith. */
  | { kind: 'space' };

export interface LabSimOptions {
  scene: FakeScene;
  vehicleId: string;
  stagesFired: number;
  place: LabPlace;
  /** Keep only these part instance ids (to look at one part or one stage alone). */
  onlyParts?: string[];
  ut?: number;
}

interface LabVessel {
  vessel: Vessel;
  parts: PartSnapshot[];
  /** Lab time at which this vessel appeared (separation), for the kinematic drift. */
  t0: number;
}

export type SunSpec =
  /** Compass azimuth / elevation at the placement point, degrees. */
  | { kind: 'local'; azDeg: number; elDeg: number }
  /** Direction in the vessel frame (VES axes). */
  | { kind: 'vessel'; dir: [number, number, number]; focus?: string };

/**
 * The craft blocks of an assembled vessel as a session states them (`VesselSnapshot.crafts`): the identity
 * and the lineage of every craft, which is what the vessel feature files a part's wear under across a
 * separation. The lab fires no stage stack of its own and shows no cabin, so a craft lists no stage figures
 * and states no cockpit (null).
 */
function craftBlocks(defs: DefLibrary, vessel: Vessel, parts: readonly PartSnapshot[]): CraftSnapshot[] {
  return vessel.crafts.map((c) => ({
    id: c.craftId,
    parent: c.parent,
    vehicleId: c.vehicleId,
    name: c.name,
    ownerId: c.ownerId,
    ownerCallsign: null,
    commandPart: parts.find((p) => p.craftId === c.craftId && defs.parts[p.def]?.modules.some((m) => m.type === 'command'))?.instanceId ?? null,
    cockpit: null,
    staging: { nextStage: c.nextStage, stages: [], lockout: false },
    chase: { ...c.vehicle.cameras.chase },
    policy: c.policy,
  }));
}

/**
 * Whether a vessel is the one a focus text of the lab names (`focus=`, `setSolo`, a sun given in a vessel's
 * frame). `panel<k>` is petal k of a jettisoned fairing, found as the presentation finds it: by the sector
 * the snapshot states of the part (`PartSnapshot.panel`, `fairingPanelOf`), never by the petal's instance id.
 * Any other text is a piece of the vessel's id or of the instance id of one of its parts; a petal answers to
 * the instance id of the fairing it came from (`panel.of`).
 */
export function matchesFocus(text: string, vesselId: string, parts: readonly PartSnapshot[]): boolean {
  const petal = /^panel(\d+)$/.exec(text);
  if (petal) {
    const index = Number(petal[1]);
    return parts.some((p) => fairingPanelOf(p) === index);
  }
  return vesselId.includes(text) || parts.some((p) => (p.panel ? p.panel.of : p.instanceId).includes(text));
}

/** Stable number in [0, 1) from a vessel id (which way a piece on the axis drifts off it). */
function hash01(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return ((h >>> 0) % 100000) / 100000;
}

export class VehicleLabSim implements LocalSession {
  readonly defs: DefLibrary;
  private readonly fake: LocalSession;
  private readonly vehicleId: string;
  private place: LabPlace;
  private list: LabVessel[] = [];
  private stage: number;
  private t = 0;
  private drift = true;
  private solo: string | null = null;
  private sun: SunSpec | null = null;
  private pendingEvents: SimEvent[] = [];
  private removed = new Set<string>();
  readonly mainId: string;

  constructor(defs: DefLibrary, opts: LabSimOptions) {
    this.defs = defs;
    this.fake = createFakeSim(defs, { scene: opts.scene, ...(opts.ut !== undefined ? { ut: opts.ut } : {}) });
    this.vehicleId = opts.vehicleId;
    this.place = opts.place;
    this.stage = opts.stagesFired;
    const vessel = assembleVessel(defs, opts.vehicleId, { stagesAlreadyFired: opts.stagesFired });
    vessel.id = opts.vehicleId;
    this.mainId = vessel.id;
    let parts = vesselPartSnapshots(vessel);
    if (opts.onlyParts) parts = parts.filter((p) => opts.onlyParts!.includes(p.instanceId));
    this.list.push({ vessel, parts, t0: 0 });
  }

  // ------------------------------------------------------------------------------------------ lab API

  get nextStage(): number {
    return this.stage;
  }

  /** Labels of the vehicle's stage stack, in firing order. */
  get stageLabels(): string[] {
    return this.defs.vehicles[this.vehicleId]!.stages.map((s) => s.label);
  }

  get placement(): LabPlace {
    return this.place;
  }

  get vesselIds(): string[] {
    return this.list.map((v) => v.vessel.id);
  }

  partsOf(vesselId: string): PartSnapshot[] {
    const v = this.list.find((x) => x.vessel.id === vesselId);
    if (!v) throw new Error(`lab sim: no vessel "${vesselId}"`);
    return v.parts;
  }

  /** Merge a patch into one module state (any vessel that holds the part). */
  setModule(instanceId: string, moduleIndex: number, patch: Record<string, unknown>): void {
    for (const v of this.list) {
      if (v.parts.some((p) => p.instanceId === instanceId)) {
        setModuleStateForLab(v.parts, instanceId, moduleIndex, patch);
        return;
      }
    }
    throw new Error(`lab sim: no part "${instanceId}"`);
  }

  /** Patch every module of a type on every vessel; returns how many were changed. */
  setAll(type: ModuleState['type'], patch: Record<string, unknown>, filter?: (part: PartSnapshot) => boolean): number {
    let n = 0;
    for (const v of this.list) {
      for (const p of v.parts) {
        if (filter && !filter(p)) continue;
        p.modules.forEach((m, i) => {
          if (m.type === type) {
            setModuleStateForLab(v.parts, p.instanceId, i, patch);
            n++;
          }
        });
      }
    }
    return n;
  }

  /** Run engines at a throttle (thrust follows the definition's vacuum thrust). */
  setEngines(throttle: number, filter?: (part: PartSnapshot) => boolean, gimbal: [number, number] = [0, 0]): number {
    let n = 0;
    for (const v of this.list) {
      for (const p of v.parts) {
        if (filter && !filter(p)) continue;
        const def = this.defs.parts[p.def]!;
        p.modules.forEach((m, i) => {
          const md = def.modules[i]!;
          if (m.type !== 'engine' || md.type !== 'engine') return;
          setModuleStateForLab(v.parts, p.instanceId, i, { active: throttle > 0, throttleActual: throttle, thrust: md.thrustVac * throttle, gimbal });
          n++;
        });
      }
    }
    return n;
  }

  setSkinTemperature(instanceId: string, kelvin: number): void {
    for (const v of this.list) for (const p of v.parts) if (p.instanceId === instanceId) p.tempSkin = kelvin;
  }

  /** Fire the next stage of the main vessel structurally; the separated vessels start drifting. */
  fireStage(): { stage: number; spawned: string[] } {
    const main = this.list[0]!;
    const index = this.stage;
    const res = splitForStage(this.defs, main.vessel, index);
    // Module states the lab changed on the old vessel are carried over by instance id.
    const carry = new Map<string, PartSnapshot>();
    for (const v of this.list) for (const p of v.parts) carry.set(p.instanceId, p);
    const adopt = (vessel: Vessel): PartSnapshot[] =>
      vesselPartSnapshots(vessel).map((p) => {
        const old = carry.get(p.instanceId);
        if (old) p.tempSkin = old.tempSkin;
        return p;
      });
    // Positions are kept continuous: the continuing vessel inherits the drift it had so far.
    const dtMain = this.drift ? this.t - main.t0 : 0;
    const base = v3.addScaled(main.vessel.r, main.vessel.v, dtMain);
    const shift = v3.sub(base, main.vessel.r);
    res.vessel.r = v3.add(res.vessel.r, shift);
    this.list[0] = { vessel: res.vessel, parts: adopt(res.vessel), t0: this.t };
    const centreOf = (vessel: Vessel, parts: PartSnapshot[]): Vec3 => {
      let c = v3.zero();
      for (const p of parts) c = v3.add(c, p.localPos);
      return v3.add(vessel.r, v3.scale(c, 1 / Math.max(1, parts.length)));
    };
    const mainCentre = centreOf(res.vessel, this.list[0].parts);
    for (const s of res.spawned) {
      s.r = v3.add(s.r, shift);
      const parts = adopt(s);
      // The lab's stack does not accelerate, so what it drops would hang beside it and be run through by the
      // next stage. A piece that leaves therefore gets the relative motion it has in flight: jettisoned
      // hardware ahead of the stack (escape tower, fairing petals) is thrown forward and aside, spent
      // hardware behind it falls back and drifts off the axis.
      const c = v3.sub(centreOf(s, parts), mainCentre);
      const side = Math.hypot(c.x, c.z);
      const az = hash01(s.id) * 2 * Math.PI;
      const out = side > 0.3 ? v3.new(c.x / side, 0, c.z / side) : v3.new(Math.sin(az), 0, Math.cos(az));
      const ahead = c.y > 0;
      s.v = v3.add(s.v, v3.add(v3.scale(out, ahead ? 4.5 : 2), v3.new(0, ahead ? 6 : -5, 0)));
      this.list.push({ vessel: s, parts, t0: this.t });
    }
    this.stage = index + 1;
    return { stage: index, spawned: res.spawned.map((s) => s.id) };
  }

  /**
   * A DOCKED SCENE: a craft of `vehicleId` after `stagesFired` stages, its docking port `otherPort` (a part instance
   * id, or a piece of one) mated to the main vessel's port `basePort` - faces together, axes opposed, the roll at
   * `rollIndex` steps of the pair's roll step - in THE ISLAND'S DOCKED POSE: the port frames of the simulation
   * (src/sim/contact/capture.ts `portFrame`) and the pose its hard dock gives the absorbed craft in the base's frame
   * (src/sim/island/docking.ts `matedPose`, not exported: its arithmetic, line for line, below). Both craft
   * stand still; the second drifts with nothing. Returns the vessel's id, the face points of the two ports in the
   * lab's assembly frame and their distance (0 by construction, to rounding).
   */
  dock(vehicleId: string, stagesFired: number, otherPort: string, basePort: string, rollIndex = 0): { id: string; faceBase: Vec3; faceOther: Vec3; gap: number } {
    const main = this.list[0]!;
    const portOf = (vessel: Vessel, text: string): { part: Vessel['parts'][number]; module: DockingPortModuleDef } => {
      const part = vessel.parts.find((p) => p.instanceId === text) ?? vessel.parts.find((p) => p.instanceId.includes(text) && p.def.modules.some((m) => m.type === 'dockingPort'));
      const module = part?.def.modules.find((m): m is DockingPortModuleDef => m.type === 'dockingPort');
      if (!part || !module) throw new Error(`lab sim: no docking port "${text}" on "${vessel.id}" (ports: ${vessel.parts.filter((p) => p.def.modules.some((m) => m.type === 'dockingPort')).map((p) => p.instanceId).join(', ')})`);
      return { part, module };
    };
    const other = assembleVessel(this.defs, vehicleId, { stagesAlreadyFired: stagesFired });
    other.id = `${vehicleId}-docked`;
    const a = portOf(main.vessel, basePort);
    const b = portOf(other, otherPort);
    const fa = portFrame(a.part, a.module);
    const fb = portFrame(b.part, b.module);
    const step = (a.module.capture.rollStepDeg ?? 0) * DEG;
    // matedPose(base, fa, other, fb, roll) of src/sim/island/docking.ts, with the other craft's attitude in the base's frame as assembled.
    const measured = quat.normalize(quat.mul(quat.conj(main.vessel.q), other.q));
    const now = quat.rotate(measured, fb.n);
    let rot = quat.normalize(quat.mul(quat.fromTo(now, v3.neg(fa.n)), measured));
    if (step > 0) {
      const roll = rollIndex * step;
      const want = v3.add(v3.scale(fa.u, Math.cos(roll)), v3.scale(v3.cross(fa.n, fa.u), Math.sin(roll)));
      const have = v3.normalize(v3.reject(quat.rotate(rot, fb.u), fa.n));
      const turn = Math.atan2(v3.dot(v3.cross(have, want), fa.n), v3.dot(have, want));
      rot = quat.normalize(quat.mul(quat.fromAxisAngle(fa.n, turn), rot));
    }
    const pos = v3.sub(fa.pos, quat.rotate(rot, fb.pos));
    // In the lab's assembly frame: the base's VES placed by its r and q.
    other.r = v3.add(main.vessel.r, quat.rotate(main.vessel.q, pos));
    other.q = quat.normalize(quat.mul(main.vessel.q, rot));
    other.v = v3.clone(main.vessel.v);
    other.w = v3.zero();
    this.list.push({ vessel: other, parts: vesselPartSnapshots(other), t0: this.t });
    const faceBase = v3.add(main.vessel.r, quat.rotate(main.vessel.q, fa.pos));
    const faceOther = v3.add(other.r, quat.rotate(other.q, fb.pos));
    return { id: other.id, faceBase, faceOther, gap: v3.dist(faceBase, faceOther) };
  }

  /** Remove a vessel as the simulation would expire small debris (the feature fades it out). */
  expire(vesselId: string): void {
    const i = this.list.findIndex((v) => v.vessel.id === vesselId);
    if (i <= 0) throw new Error(`lab sim: cannot expire "${vesselId}"`);
    this.list.splice(i, 1);
    this.removed.add(vesselId);
    this.pendingEvents.push({ type: 'vesselRemoved', ut: 0, vesselId, reason: 'expired' });
  }

  /**
   * Show one vessel alone: every vessel the text does not name (`matchesFocus`) is parked 200 km away
   * (null = everything where it is). For pictures of one separated piece with nothing of the rest of the
   * stack in the frame or between it and the sun.
   */
  setSolo(text: string | null): void {
    this.solo = text;
  }

  /** Freeze or resume the kinematic drift of separated vessels. */
  setDrift(on: boolean): void {
    this.drift = on;
  }

  setSun(sun: SunSpec | null): void {
    this.sun = sun;
  }

  setPlace(place: LabPlace): void {
    this.place = place;
  }

  // ------------------------------------------------------------------------------------------ placing

  /** Lowest point of a vessel along its Y axis (upright parts). */
  private baseY(parts: PartSnapshot[]): number {
    let y = Infinity;
    for (const p of parts) {
      const def = this.defs.parts[p.def]!;
      const legs = p.modules.find((m) => m.type === 'legs');
      let low = def.bounds.yMin;
      if (legs && legs.type === 'legs') {
        // A vessel on legs stands on its foot pads: the contact point of every leg for its deployment and
        // stroke, one contact radius below the foot joint (where the pad's underside is drawn).
        const legsDef = def.modules.find((m) => m.type === 'legs');
        if (legs.deploy < 0.5 || !legsDef || legsDef.type !== 'legs') low = 0;
        else {
          low = Infinity;
          legsDef.legs.forEach((leg, i) => {
            const contact = def.contactPoints?.[i]?.radius ?? def.contactPoints?.[0]?.radius ?? 0;
            low = Math.min(low, legPose(leg, legs.deploy, legs.compression[i] ?? 0).foot[1] - contact);
          });
        }
      }
      y = Math.min(y, p.localPos.y + low);
    }
    return Number.isFinite(y) ? y : 0;
  }

  /** Pose of the assembly frame (the main vessel's VES at separation time) in ROOT, and the local ENU there. */
  private anchor(snap: SimSnapshot): { origin: Vec3; q: Quat; east: Vec3; north: Vec3; up: Vec3; bodyId: string } {
    const place = this.place;
    const fakeVessel = snap.vessels[0]!;
    if (place.kind === 'space') {
      const body = snap.bodies.find((b) => b.id === fakeVessel.bodyId)!;
      const up = v3.normalize(v3.sub(fakeVessel.rRoot, body.rRoot));
      const star = snap.bodies.find((b) => b.id === snap.starId)!;
      const toSun = v3.normalize(v3.sub(star.rRoot, fakeVessel.rRoot));
      let y = v3.cross(toSun, up);
      y = v3.lenSq(y) < 1e-8 ? v3.anyOrthogonal(up) : v3.normalize(y);
      const z = up;
      const x = v3.cross(y, z);
      return { origin: fakeVessel.rRoot, q: quat.fromBasis(x, y, z), east: x, north: y, up, bodyId: body.id };
    }
    const bodyId = place.kind === 'pad' ? this.defs.sites[place.siteId]!.bodyId : place.bodyId;
    const site = place.kind === 'pad' ? this.defs.sites[place.siteId]! : null;
    const padId = place.kind === 'pad' ? place.padId : undefined;
    const at = site ? padLocationOf(site, padId) : null;
    const lat = at ? at.latDeg : (place as { latDeg: number }).latDeg;
    const lon = at ? at.lonDeg : (place as { lonDeg: number }).lonDeg;
    const body = snap.bodies.find((b) => b.id === bodyId)!;
    const { east, north, up } = enuAt(body.qFixedToRoot, latLonToDir(lat * DEG, lon * DEG));
    const radius = this.defs.bodies[bodyId]!.radius;
    const baseHeight = place.kind === 'pad' ? place.padElevation + padOf(site!, padId).mountHeight : place.height;
    const az = (place.kind === 'pad' ? padOf(site!, padId).azimuthDeg : place.headingDeg) * DEG;
    // Ventral side (-Z) faces the pad azimuth; +Y up.
    const z = v3.neg(v3.add(v3.scale(east, Math.sin(az)), v3.scale(north, Math.cos(az))));
    const x = v3.cross(up, z);
    const origin = v3.addScaled(body.rRoot, up, radius + baseHeight - this.baseY(this.list[0]!.parts));
    return { origin, q: quat.fromBasis(x, up, z), east, north, up, bodyId };
  }

  private decorate(snap: SimSnapshot, drain: boolean): SimSnapshot {
    const template = snap.vessels[0]!;
    // Sun override: move the star so that every consumer (lighting, shadows, exposure) agrees.
    const a0 = this.anchor(snap);
    if (this.sun) {
      let dir: Vec3;
      if (this.sun.kind === 'local') {
        const az = this.sun.azDeg * DEG;
        const el = this.sun.elDeg * DEG;
        dir = v3.add(v3.scale(v3.add(v3.scale(a0.east, Math.sin(az)), v3.scale(a0.north, Math.cos(az))), Math.cos(el)), v3.scale(a0.up, Math.sin(el)));
      } else {
        // In the frame of the main vessel, or of the separated vessel named by `focus` (which may be tumbling).
        const text = this.sun.focus;
        const lv = text ? this.list.find((x) => matchesFocus(text, x.vessel.id, x.parts)) : undefined;
        const q = lv ? quat.normalize(quat.mul(a0.q, quat.normalize(quat.mul(lv.vessel.q, quat.fromRotVec(v3.scale(lv.vessel.w, this.drift ? this.t - lv.t0 : 0)))))) : a0.q;
        dir = quat.rotate(q, v3.normalize(v3.fromTuple(this.sun.dir)));
      }
      const star = snap.bodies.find((b) => b.id === snap.starId)!;
      const centre = snap.bodies.find((b) => b.id === a0.bodyId)!;
      star.rRoot = v3.addScaled(centre.rRoot, dir, 1.495978707e11);
      for (const b of snap.bodies) {
        if (b.id === star.id) continue;
        const d = v3.sub(star.rRoot, b.rRoot);
        b.sunDir = v3.normalize(d);
        b.sunDistance = v3.len(d);
      }
    }
    // The anchor is taken before the override, so a sun given in the vessel frame stays where it was put.
    const a = a0;
    const body = snap.bodies.find((b) => b.id === a.bodyId)!;
    const surface = this.place.kind !== 'space';
    const spin = body.spinRoot;
    const vessels: VesselSnapshot[] = this.list.map((lv, index) => {
      const v = lv.vessel;
      const dt = this.drift ? this.t - lv.t0 : 0;
      const solo = this.solo;
      const parked = solo !== null && !matchesFocus(solo, v.id, lv.parts);
      const rA = v3.add(v3.addScaled(v.r, v.v, dt), v3.new(0, parked ? 2e5 : 0, 0));
      const qA = quat.normalize(quat.mul(v.q, quat.fromRotVec(v3.scale(v.w, dt))));
      const rRoot = v3.add(a.origin, quat.rotate(a.q, rA));
      const anchorVel = surface ? v3.add(body.vRoot, v3.cross(spin, v3.sub(a.origin, body.rRoot))) : template.vRoot;
      const vRoot = v3.add(anchorVel, quat.rotate(a.q, v.v));
      let radius = 1;
      for (const p of lv.parts) {
        const d = this.defs.parts[p.def]!;
        radius = Math.max(radius, v3.len(p.localPos) + Math.hypot(d.bounds.radius, Math.max(Math.abs(d.bounds.yMin), Math.abs(d.bounds.yMax))));
      }
      return {
        ...template,
        id: v.id,
        name: v.name,
        vehicleId: this.vehicleId,
        controllable: index === 0,
        bodyId: a.bodyId,
        situation: surface && index === 0 && this.stage === 0 ? 'prelaunch' : surface && this.place.kind === 'ground' && index === 0 ? 'landed' : template.situation === 'prelaunch' ? 'flying' : template.situation,
        r: v3.sub(rRoot, body.rRoot),
        v: v3.sub(vRoot, body.vRoot),
        rRoot,
        vRoot,
        q: quat.normalize(quat.mul(a.q, qA)),
        w: v.w,
        mass: v.mp.mass,
        comLocal: v.mp.com,
        boundingRadius: radius,
        parts: lv.parts,
        crafts: craftBlocks(this.defs, v, lv.parts),
        links: [],
        thrust: 0,
        age: this.t - lv.t0,
      };
    });
    const events = drain ? this.pendingEvents.map((e) => ({ ...e, ut: snap.ut })) : [];
    if (drain) this.pendingEvents = [];
    return { ...snap, vessels, activeVesselId: this.mainId, followedVesselId: this.mainId, events: [...snap.events, ...events] };
  }

  // -------------------------------------------------------------------------------------------- Sim

  get scenario(): ScenarioDef {
    return this.fake.scenario;
  }
  get ready(): Promise<void> {
    return this.fake.ready;
  }
  terrainPending(): Promise<void> | null {
    return null;
  }
  /** The terrain of this session is all in memory: the clock is never held for ground, and nothing is refused (session.ts, the terrain protocol). */
  get held(): boolean {
    return false;
  }
  terrainRefusal(): null {
    return null;
  }
  advance(realDt: number, onControlTick?: () => void): void {
    this.fake.advance(realDt, onControlTick);
    this.t += Math.max(0, Math.min(0.1, realDt));
  }
  step(): void {
    this.fake.step();
    this.t += 1 / 120;
  }
  advanceRails(targetUt: number): number {
    return this.fake.advanceRails(targetUt);
  }
  get needsIntegration(): boolean {
    return true;
  }
  get nextEventUt(): number {
    return Infinity;
  }
  setControls(inputs: Parameters<LocalSession['setControls']>[0]): void {
    this.fake.setControls(inputs);
  }
  get commands(): PlayerCommands {
    return this.fake.commands;
  }
  snapshot(): SimSnapshot {
    return this.decorate(this.fake.snapshot(), true);
  }
  peek(): SimSnapshot {
    return this.decorate(this.fake.peek(), false);
  }
  get cheatCounter(): number {
    return this.fake.cheatCounter;
  }
  stateHash(): string {
    return `${this.fake.stateHash()}|${this.stage}|${this.list.length}`;
  }
  dispose(): void {
    this.fake.dispose();
  }
  get debug(): SessionDebug {
    return this.fake.debug;
  }
}
