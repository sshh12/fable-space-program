/**
 * Flights for the session suites: the scripted mission pilot on a session made by a given factory, on the
 * real tiles, with what the comparison between `createSession` (the single-clock host) and
 * `createLocalSession` (the in-process universe) needs of it.
 */
import type { DefLibrary } from '@/core/contracts/defs';
import type { LocalSession } from '@/core/contracts/session';
import type { SimSnapshot, VesselSnapshot } from '@/core/contracts/sim';
import type { TerrainProvider } from '@/core/contracts/terrain';
import { createMissionPilot, runHeadless, type RunResult } from '@/pilot';
import { diagnosticsOf, type DebrisFate } from '@/session';
import { createRealTerrain, loadLibrary } from '../sim-world/helpers';

export type SessionFactory = (defs: DefLibrary, scenarioId: string, options: { terrain: TerrainProvider }) => LocalSession;

export interface Flown {
  sim: LocalSession;
  run: RunResult;
  hash: string;
  debris: readonly DebrisFate[];
  /** Called at every control tick of the flight, in order. */
  ticks: number;
}

const scratch = new DataView(new ArrayBuffer(8));
/** The float64 bit pattern of a number, 16 hex digits. */
export function bits(x: number): string {
  scratch.setFloat64(0, x);
  return scratch.getUint32(0).toString(16).padStart(8, '0') + scratch.getUint32(4).toString(16).padStart(8, '0');
}

/** Body, position, velocity, attitude and mass of a vessel as bit patterns. */
export const stateBits = (v: VesselSnapshot): string => [v.bodyId, v.r.x, v.r.y, v.r.z, v.v.x, v.v.y, v.v.z, v.q.x, v.q.y, v.q.z, v.q.w, v.mass].map((x) => (typeof x === 'number' ? bits(x) : x)).join(' ');

export const activeOf = (s: SimSnapshot): VesselSnapshot => s.vessels.find((v) => v.id === s.activeVesselId)!;

/** Fly `scenarioId` with the mission pilot until `untilMilestone` is on record (or the pilot is done). */
export async function flyOn(make: SessionFactory, scenarioId: string, untilMilestone: string | null, onTick?: (s: SimSnapshot, controlTick: number) => void): Promise<Flown> {
  const defs = await loadLibrary();
  const terrain = await createRealTerrain(defs);
  const sim = make(defs, scenarioId, { terrain });
  const pilot = createMissionPilot(defs, sim.scenario, {});
  let ticks = 0;
  const run = await runHeadless(sim, pilot, {
    maxSimTime: 14 * 86400,
    onTick: (s) => onTick?.(s, ticks++),
    ...(untilMilestone !== null ? { until: (s: SimSnapshot) => s.milestones.some((m) => m.id === untilMilestone) } : {}),
  });
  return { sim, run, hash: sim.stateHash(), debris: diagnosticsOf(sim).debrisLog(), ticks };
}
