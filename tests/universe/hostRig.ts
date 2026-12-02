/**
 * The rig of the suites that drive REAL ISLANDS: a universe, its host (`UniverseHost`), a terrain authority
 * without tiles, and real vessels of the definition library on orbits about the root body. The tests move
 * up-time and let the host's executor bring every island to its plan, as a shard does.
 */
import { DEFAULT_UNIVERSE_RULES, type UniverseRules } from '@/core/contracts/net';
import type { SimEvent } from '@/core/contracts/sim';
import type { JournalRow } from '@/core/contracts/universe';
import { v3, type Vec3 } from '@/core/math/vec3';
import type { Island } from '@/sim/island';
import type { Vessel } from '@/sim/vessel';
import { UniverseHost, type HostFate, type HostOptions } from '@/universe/host';
import type { Effect, VesselRec } from '@/universe/records';
import { orbiter } from '../unit/sim-island/helpers';
import { flatTerrain } from '../unit/sim-world/helpers';
import { EPOCH, rig, TPS, type Rig } from './fixtures';

/** Stages of the test vehicle that are gone: a capsule alone, and a ferry with an engine and propellant. */
export const CAPSULE = 7;
export const FERRY = 4;

export interface HostRig extends Rig {
  host: UniverseHost;
  /** Radius of the low orbit the fixtures stand on, m. */
  leo: number;
  /** Events, fates and effects the host handed out, in order. */
  events: SimEvent[];
  fates: HostFate[];
  seen: Effect[];
  acks: { accountId: string; islandId: string; seq: number; stampTick: number; appliedTick: number }[];
  /** A real vessel of `owner` on the low orbit, `offset` metres from its reference point with `dv` added, entered as a passive row. */
  ship(id: string, owner: string | null, offset?: Vec3, dv?: Vec3, stagesFired?: number): { rec: VesselRec; vessel: Vessel };
  /**
   * A real vessel of `owner` ON the low orbit itself, `ahead` metres ahead of the orbit's reference point along
   * it, entered as a passive row with its head at `tick`: two such vessels keep their distance at every tick,
   * whatever their heads (the scenarios that meet days ahead stand on it). `along` adds speed along the orbit.
   */
  parked(id: string, owner: string | null, ahead: number, tick?: number, stagesFired?: number, along?: number): { rec: VesselRec; vessel: Vessel };
  /** Connect a pilot and seat it in its ship; returns the island the directory opened. */
  seat(accountId: string, vesselId: string, clockId?: string | null): { islandId: string; island: Island; clockId: string };
  /** Move up-time by `seconds` and let the executor bring every island to its plan. */
  run(seconds: number, options?: { maxSteps?: number }): void;
  /** The same with the await protocol of the terrain (7.6): for islands near the ground. `each` is called after every slice of a tenth of a second. */
  fly(seconds: number, each?: () => void): Promise<void>;
  island(vesselId: string): Island | null;
  journal(islandId: string): JournalRow[];
}

export async function hostRig(rules: UniverseRules = DEFAULT_UNIVERSE_RULES, options: Partial<Omit<HostOptions, 'universe'>> = {}): Promise<HostRig> {
  const base = await rig(rules);
  const host = new UniverseHost({ universe: base.u, terrain: flatTerrain(base.defs), ...options });
  const leo = base.system.body(base.earth).radius + 400_000;
  const out: HostRig = {
    ...base,
    host,
    leo,
    events: [],
    fates: [],
    seen: [],
    acks: [],
    ship(id, owner, offset = v3.zero(), dv = v3.zero(), stagesFired = CAPSULE) {
      const vessel = orbiter(base.defs, id, stagesFired, base.mu, leo, offset, dv);
      for (const c of vessel.crafts) c.ownerId = owner;
      // An owned craft has an account behind it (the expiry sweep, which the host runs when it is due, counts from its last session).
      if (owner !== null) base.u.account(owner);
      const rec = host.enter(vessel, base.earth, base.u.liveTick());
      return { rec, vessel };
    },
    parked(id, owner, ahead, tick = base.u.liveTick(), stagesFired = CAPSULE, along = 0) {
      const vessel = orbiter(base.defs, id, stagesFired, base.mu, leo);
      for (const c of vessel.crafts) c.ownerId = owner;
      if (owner !== null) base.u.account(owner);
      // The reference point is at angle 0 at the lobby epoch and goes round at the orbit's mean motion.
      const speed = Math.sqrt(base.mu / leo);
      const angle = (speed / leo) * ((tick - EPOCH) / TPS) + ahead / leo;
      vessel.r = { x: leo * Math.cos(angle), y: leo * Math.sin(angle), z: 0 };
      // (`along`: metres a second more along the orbit: it closes on what is ahead of it, for the minutes a test looks at.)
      vessel.v = { x: -(speed + along) * Math.sin(angle), y: (speed + along) * Math.cos(angle), z: 0 };
      const rec = host.enter(vessel, base.earth, tick);
      return { rec, vessel };
    },
    seat(accountId, vesselId, clockId = null) {
      base.u.connect(accountId, accountId.toUpperCase());
      const seat = base.u.attach(accountId, vesselId, clockId);
      if (!seat.ok) throw new Error(`host rig: ${accountId} could not be seated in ${vesselId}: ${seat.reason}`);
      host.settle();
      const islandId = base.u.vessel(vesselId)!.islandId;
      const hosted = islandId !== null ? host.islands.get(islandId) : null;
      if (!hosted) throw new Error(`host rig: no island was opened for ${vesselId}`);
      return { islandId: hosted.id, island: hosted.island, clockId: seat.clockId };
    },
    run(seconds, options = {}) {
      // In slices of a tenth of a second (a whole number of milliseconds and of ticks), so that islands of one
      // clock keep step with each other as on a shard.
      const total = Math.round(seconds * 1000);
      for (let done = 0; done < total; ) {
        const slice = Math.min(100, total - done);
        base.time.advance(slice);
        done += slice;
        host.run({ upMs: base.time.upMs() }, options);
      }
    },
    async fly(seconds, each) {
      const total = Math.round(seconds * 1000);
      for (let done = 0; done < total; ) {
        const slice = Math.min(100, total - done);
        base.time.advance(slice);
        done += slice;
        await host.runAwaited({ upMs: base.time.upMs() });
        each?.();
      }
    },
    island(vesselId) {
      return host.islandOfMember(vesselId)?.island ?? null;
    },
    journal(islandId) {
      return host.journalOf(islandId);
    },
    wait(seconds: number): void {
      base.time.advance(Math.round(seconds * 1000));
      host.settle();
    },
  };
  host.listener = {
    events: (_source, events) => void out.events.push(...events),
    gone: (fate) => void out.fates.push(fate),
    effect: (e) => void out.seen.push(e),
    inputApplied: (accountId, islandId, seq, stampTick, appliedTick) => void out.acks.push({ accountId, islandId, seq, stampTick, appliedTick }),
  };
  return out;
}
