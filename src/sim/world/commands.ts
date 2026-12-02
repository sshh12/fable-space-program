/**
 * The pilot's discrete commands and the debug interface of the single-clock host (`PlayerCommands`,
 * `SessionDebug`). A command on the vessel is an input of the pilot's seat, applied by the island at the
 * clock's tick; planning commands are the view's; the warp level is the host's ladder.
 */
import { SAS_MODES, SAS_TARGET_MODES, type CommandResult, type ControlInputs, type NavballMode, type NodeEdit, type PlayerCommands, type SasMode } from '@/core/contracts/controls';
import { MAX_PHYSICS_WARP_INDEX, WARP_LEVELS } from '@/core/contracts/defs';
import type { TargetRef } from '@/core/contracts/net';
import type { SessionDebug } from '@/core/contracts/session';
import { v3, type Vec3 } from '@/core/math/vec3';
import { nearestTick, utOfTick } from '../clock';
import { orbitOf, railsEventOf, type AddOptions, type IslandCommand, type IslandMember } from '../island';
import { propagate } from '../orbit/kepler';
import { dockFace, findPartByKey, rideBody, type Vessel } from '../vessel';
import type { DefLibrary } from '@/core/contracts/defs';
import type { UniverseRules } from '@/core/contracts/net';
import type { AdvanceReport, FarSet, Island } from '../island';
import type { Planning } from '../view/planning';
import type { Presenter } from '../view/presenter';
import type { PilotSeat } from '../view/seat';
import { PILOT_ACCOUNT } from './api';
import type { World } from './sim';

const ok: CommandResult = { ok: true };
const refuse = (reason: string): CommandResult => ({ ok: false, reason });

/** What the pilot's commands read and call of their host (the single-clock host is one). */
export interface CommandHost {
  readonly defs: DefLibrary;
  readonly rules: UniverseRules;
  readonly view: Pick<Presenter, 'present' | 'target' | 'targetHold' | 'entry'>;
  readonly seat: Pick<PilotSeat, 'input' | 'sendReference' | 'dropNode' | 'setTarget'>;
  readonly plan: Planning;
  readonly ladder: { readonly index: number; readonly max: number; readonly limitedBy: string | null };
  /** The pilot's island and the objects of the clock outside it. */
  readonly island: Pick<Island, 'stateOf' | 'member' | 'bodyId'>;
  readonly far: Pick<FarSet, 'find' | 'sync' | 'stateAt'>;
  /** The pilot's vessel, and every vessel of the session. */
  readonly active: Vessel;
  readonly roster: readonly Vessel[];
  readonly ut: number;
  readonly tick: number;
  /** Set to -1 when the warp limits must be looked at again. */
  warpStamp: number;
  touch(): void;
  /** What an input of the seat that was applied at once did. */
  absorb(report: AdvanceReport, ut0: number): void;
  setWarpIndex(index: number, reason: string | null): void;
  ensurePatches(): void;
  refreshWarp(): void;
  controllable(v: Vessel): boolean;
  takeVessel(next: Vessel): void;
}

export function makeCommands(w: CommandHost): PlayerCommands {
  /** A command of the seat on the active vessel: applied by the island now. */
  const seat = (command: IslandCommand, fallback: string): CommandResult => {
    if (!w.view.present) return refuse('No vessel');
    const receipt = w.seat.input({ kind: 'command', vesselId: w.active.id, command });
    const outcome = receipt.outcome;
    if (!outcome || !outcome.ok) return refuse(outcome?.reason ?? receipt.reason ?? fallback);
    if (receipt.report) w.absorb(receipt.report, w.ut);
    w.touch();
    return ok;
  };
  const structural = (kind: 'stage' | 'abort', why: string, fallback: string): CommandResult => {
    if (!w.view.present) return refuse('No vessel');
    if (w.ladder.index > MAX_PHYSICS_WARP_INDEX) w.setWarpIndex(0, why);
    const r = seat({ kind }, fallback);
    if (!r.ok) return r;
    w.plan.stageInfoDirty = true;
    w.plan.patchesDirty = true;
    w.warpStamp = -1;
    return ok;
  };
  return {
    stage: (): CommandResult => structural('stage', 'Staging', 'Staging refused'),
    abort: (): CommandResult => structural('abort', 'Abort', 'Abort refused'),
    setSasEnabled: (on: boolean): CommandResult => seat({ kind: 'sas', on }, 'No SAS on this vessel'),
    setSasMode: (mode: SasMode): CommandResult => {
      if (!w.view.present) return refuse('No vessel');
      // The three target modes hold on the selected vessel or port ('portAlign': on a port, with a port as the control part).
      if ((SAS_TARGET_MODES as readonly SasMode[]).includes(mode)) {
        if (w.view.target() === null) return refuse('No vessel or port target');
        if (w.view.targetHold(mode) === null) return refuse(mode === 'portAlign' ? 'No docking port to align' : 'No direction to the target');
        return seat({ kind: 'sasMode', mode }, 'Unknown SAS mode');
      }
      if (!SAS_MODES.includes(mode)) return refuse('Unknown SAS mode');
      if (mode === 'maneuver' && w.plan.nodes.length === 0) return refuse('No maneuver node');
      return seat({ kind: 'sasMode', mode }, 'Unknown SAS mode');
    },
    setRcsEnabled: (on: boolean): CommandResult => seat({ kind: 'rcs', on }, 'No RCS'),
    toggleLegs: (): CommandResult => seat({ kind: 'legs' }, 'No landing legs'),
    toggleLights: (): CommandResult => seat({ kind: 'lights' }, 'No lights'),
    setFineControl: (on: boolean): CommandResult => seat({ kind: 'fineControl', on }, 'No fine control'),
    setNavballMode: (mode: NavballMode): CommandResult => {
      // 'target' shows the velocity relative to the selected vessel or port.
      if (mode === 'target' && w.view.target() === null) return refuse('No vessel or port target');
      if (mode !== 'surface' && mode !== 'orbit' && mode !== 'target') return refuse('Unknown navball mode');
      w.plan.navballMode = mode;
      w.seat.sendReference();
      w.touch();
      return ok;
    },
    setWarpLevel: (index: number): CommandResult => {
      if (!Number.isFinite(index)) return refuse('Invalid warp level');
      const want = Math.max(0, Math.min(WARP_LEVELS.length - 1, Math.round(index)));
      if (want <= w.ladder.index) {
        w.setWarpIndex(want, null);
        return ok;
      }
      w.ensurePatches();
      w.warpStamp = -1;
      w.refreshWarp();
      const allowed = Math.min(want, w.ladder.max);
      const reason = allowed < want ? (w.ladder.limitedBy ?? 'Warp limited') : null;
      w.setWarpIndex(Math.max(allowed, w.ladder.index), reason);
      w.warpStamp = -1;
      if (allowed < want) return { ok: allowed > MAX_PHYSICS_WARP_INDEX || want <= MAX_PHYSICS_WARP_INDEX, reason: reason ?? undefined } as CommandResult;
      return ok;
    },
    addNode: (ut: number): string => {
      const id = w.plan.addNode(ut, w.ut);
      w.warpStamp = -1;
      w.touch();
      return id;
    },
    setNode: (id: string, edit: NodeEdit): CommandResult => {
      const why = w.plan.setNode(id, edit);
      if (why !== null) return refuse(why);
      w.warpStamp = -1;
      w.touch();
      return ok;
    },
    removeNode: (id: string): CommandResult => {
      if (!w.plan.nodes.some((n) => n.id === id)) return refuse('No such node');
      w.seat.dropNode(id, false);
      return ok;
    },
    setTarget: (ref: TargetRef | null): CommandResult => {
      // A body, a vessel of this clock, or a docking port of one. A refused target leaves the one that was selected.
      if (ref !== null && ref.kind === 'body' && !w.defs.bodies[ref.id]) return refuse('Unknown body');
      if (ref !== null && ref.kind !== 'body') {
        const id = ref.kind === 'vessel' ? ref.id : ref.vesselId;
        const vessel = w.roster.find((x) => x.id === id && w.view.entry(x) !== null);
        if (!vessel) return refuse('Unknown vessel');
        if (vessel === w.active) return refuse('A vessel cannot target itself');
        if (ref.kind === 'port') {
          const part = vessel.parts[findPartByKey(vessel, ref.portId)];
          if (!part || dockFace(part) === null) return refuse('Unknown docking port');
        }
      }
      w.seat.setTarget(ref);
      return ok;
    },
    cycleActiveVessel: (direction: 1 | -1): CommandResult => {
      // The vessels the pilot may take: commanded, about the same body, within the rules' seat reach of the pilot's
      // own, in the island or outside it (the island forms about the one that is taken).
      const reach = w.rules.claim.seatReach;
      const own = w.island.stateOf(w.active.id);
      const list = w.roster.filter((v) => {
        if (v === w.active) return true;
        if (!w.controllable(v) || !own) return false;
        if (w.island.member(v.id)?.vessel === v) return v3.dist(w.island.stateOf(v.id)!.r, own.r) <= reach;
        const o = w.far.find(v.id);
        if (!o || o.bodyId !== w.island.bodyId) return false;
        w.far.sync(o, w.tick);
        return !o.removed && v3.dist(w.far.stateAt(o, w.tick).r, own.r) <= reach;
      });
      const i = list.indexOf(w.active);
      if (list.length < 2 || i < 0) return refuse('No other controllable vessel in range');
      w.takeVessel(list[(i + (direction === -1 ? list.length - 1 : 1)) % list.length]!);
      return ok;
    },
  };
}

/** A member as it left the island: its vessel with its state about the body, and what the island kept of it. */
interface Left {
  vessel: Vessel;
  bornTick: number;
  revision: number;
  orbit: IslandMember['orbit'];
  railsEvent: IslandMember['railsEvent'];
}

export function makeDebug(w: World): SessionDebug {
  /**
   * Empty the island (the teleport and the time jump build a new one). EVERY MEMBER LEAVES THROUGH THE ISLAND'S
   * OWN `remove`, which hands the vessel out with its state about the body: in the star's sphere a member's own
   * `r`, `v` are offsets from the island's reference orbit, and a vessel carried over as it stood would be put
   * down metres from the star's centre. The anchor goes last (no reference orbit is made for the ones that stay
   * a moment longer). The pilot's seat is read first: it goes with the active vessel.
   */
  const leave = (): { members: Left[]; seat: { controls: ControlInputs; sasHold: Vec3 | null } | null } => {
    const held = w.island.seatOf(PILOT_ACCOUNT);
    const seat = held ? { controls: held.controls, sasHold: held.sasHold } : null;
    const anchor = w.island.anchorId;
    const members: Left[] = w.island.members.map((m) => ({ vessel: m.vessel, bornTick: m.bornTick, revision: m.revision, orbit: m.orbit, railsEvent: m.railsEvent }));
    for (const m of members) if (m.vessel.id !== anchor) w.island.remove(m.vessel.id, 'removed');
    if (anchor !== null) w.island.remove(anchor, 'removed');
    return { members, seat };
  };
  const again = (m: Left): { vessel: Vessel; options: AddOptions } => ({ vessel: m.vessel, options: { bornTick: m.bornTick, revision: m.revision, conic: m.orbit ? { orbit: m.orbit, event: m.railsEvent } : undefined } });
  /**
   * A new island at `tick` about `bodyId` with the given members, their states about that body (the teleport and
   * the time jump: nothing in a flight does this). The pilot's seat goes with the active vessel.
   */
  const reseat = (tick: number, bodyId: string, members: { vessel: Vessel; options: AddOptions }[], seat: { controls: ControlInputs; sasHold: Vec3 | null } | null): void => {
    w.island = w.newIsland(tick, bodyId);
    for (const m of members) w.island.add(m.vessel, m.options);
    if (!w.view.present || !w.island.member(w.active.id)) return;
    w.seat.input({ kind: 'seat', vesselId: w.active.id, aboard: true });
    if (seat) w.seat.input({ kind: 'controls', vesselId: w.active.id, controls: seat.controls, sasHold: seat.sasHold });
    w.seat.sendReference();
    if (w.view.follow()) w.touch();
  };
  return {
    setVesselState: (vesselId: string, bodyId: string, r: Vec3, v: Vec3): void => {
      const vessel = w.roster.find((x) => x.id === vesselId && w.view.entry(x) !== null);
      if (!vessel || !w.defs.bodies[bodyId] || !v3.isFinite(r) || !v3.isFinite(v)) throw new Error('debug.setVesselState: unknown vessel or body, or a state that is not finite');
      const outside = w.island.member(vessel.id) ? null : w.far.take(vessel.id, w.tick);
      if (!w.island.member(vessel.id) && !outside) throw new Error('debug.setVesselState: unknown vessel or body, or a state that is not finite');
      w.cheatCounter++;
      // Everything else stays where it is; the vessel is put down at the given state, free unless it is clamped or fixed.
      const here = w.island.bodyId;
      const left = leave();
      const was = left.members.find((m) => m.vessel === vessel) ?? outside!;
      const others = left.members.filter((m) => m.vessel !== vessel);
      vessel.r = v3.clone(r);
      vessel.v = v3.clone(v);
      if (vessel.hold !== 'clamps' && vessel.hold !== 'ground') {
        vessel.hold = null;
        vessel.surface = 'none';
      }
      vessel.anchor = null;
      const moved = { vessel, options: { bornTick: was.bornTick, revision: was.revision + 1 } };
      if (vessel === w.active || bodyId === here) {
        if (bodyId !== here) for (const m of others) w.far.add(m.vessel, here, w.tick, { bornTick: m.bornTick, revision: m.revision, orbit: m.orbit, railsEvent: m.railsEvent, order: w.orderOf(m.vessel) });
        reseat(w.tick, bodyId, [...(bodyId === here ? others.map(again) : []), moved], left.seat);
      } else {
        reseat(w.tick, here, others.map(again), left.seat);
        w.far.add(vessel, bodyId, w.tick, { bornTick: was.bornTick, revision: was.revision + 1, orbit: null, railsEvent: null, order: w.orderOf(vessel) });
      }
      w.plan.patchesDirty = true;
      w.warpStamp = -1;
      w.touch();
    },
    setResource: (vesselId: string, partInstanceId: string, resource: string, kg: number): void => {
      const vessel = w.roster.find((x) => x.id === vesselId && w.view.entry(x) !== null);
      const part = vessel?.parts.find((p) => p.instanceId === partInstanceId);
      const k = part ? (part.def.resources ?? []).findIndex((x) => x.resource === resource) : -1;
      if (!vessel || !part || k < 0 || !Number.isFinite(kg) || kg < 0) throw new Error('debug.setResource: unknown vessel, part or resource');
      w.cheatCounter++;
      part.resources[k] = kg;
      w.plan.stageInfoDirty = true;
      w.touch();
    },
    setUt: (ut: number): void => {
      if (!Number.isFinite(ut)) throw new Error('debug.setUt: invalid time');
      w.cheatCounter++;
      // The clock stays on the tick grid: the time is set to the whole tick nearest to the request.
      const tick = nearestTick(ut);
      const to = utOfTick(tick);
      const from = w.ut;
      const shiftTicks = tick - w.tick;
      const bodyId = w.island.bodyId;
      // Every member leaves with its state about the body and every conic is re-made at the new instant from where
      // the vessel is on it now; ages and plans move with the clock.
      const left = leave();
      const members = left.members.map((m) => {
        const orbit = m.orbit ? orbitOf(w.frames, bodyId, propagate(m.orbit, from), to) : null;
        return { vessel: m.vessel, options: { bornTick: m.bornTick + shiftTicks, revision: m.revision, conic: orbit ? { orbit, event: m.railsEvent ? railsEventOf(w.frames, bodyId, orbit, to, false, true) : null } : undefined } };
      });
      w.far.shiftClock(shiftTicks, from, to);
      for (const n of w.plan.nodes) n.ut += to - from;
      reseat(tick, bodyId, members, left.seat);
      for (const m of w.island.members) if (m.vessel.hold !== null) rideBody(m.vessel, w.island.environmentOf(m.vessel.id)!, 0);
      for (const o of w.far.objects) w.far.sync(o, tick);
      w.plan.patchesDirty = true;
      w.warpStamp = -1;
      w.touch();
    },
  };
}
