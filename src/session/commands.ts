/**
 * The pilot's discrete commands (`PlayerCommands`). A command on the vessel is an input of the pilot's seat,
 * applied by the island at the clock's tick; planning commands are the view's; the warp level is the
 * session's ladder. (The session's debug interface is its own: `makeDebug` of local.ts.)
 */
import { SAS_MODES, SAS_TARGET_MODES, type CommandResult, type NavballMode, type NodeEdit, type PlayerCommands, type SasMode } from '@/core/contracts/controls';
import { MAX_PHYSICS_WARP_INDEX, WARP_LEVELS } from '@/core/contracts/defs';
import type { TargetRef } from '@/core/contracts/net';
import { v3 } from '@/core/math/vec3';
import { dockFace, findPartByKey, type Vessel } from '@/sim/vessel';
import type { DefLibrary } from '@/core/contracts/defs';
import type { UniverseRules } from '@/core/contracts/net';
import type { AdvanceReport, FarSet, Island, IslandCommand } from '@/sim/island';
import type { Planning } from '@/sim/view/planning';
import type { Presenter } from '@/sim/view/presenter';
import type { PilotSeat } from '@/sim/view/seat';

const ok: CommandResult = { ok: true };
const refuse = (reason: string): CommandResult => ({ ok: false, reason });

/** What the pilot's commands read and call of their session. */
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

