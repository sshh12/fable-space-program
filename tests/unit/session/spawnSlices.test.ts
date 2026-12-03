/**
 * A LAUNCH IS ANSWERED IN SLICES (request app-integration-17; the lead's rider A of 2026-12-03). In real
 * Chrome the spawn's whole continuation to the seat ran in the launch key's task: 527 ms, the one frame of the
 * menu path over 33 ms. Measured headless per part on the real tiles (out/scratch/session-round3/spawnCost.ts):
 * the collision surface under a cold pad 246 ms of 341 (about 113,600 vertices), the vehicle's analysis 17 to
 * 29 ms at every spawn, the ground's request 29 ms cold, the two placements under 3 ms each, everything else
 * of the seat under 2 ms.
 *
 * THE CURE: the analysis is made once per vehicle and launch body and kept; the collision surface is warmed
 * before the commit point, `LocalUniverseSession.spawnWarmVertices` vertices a task, with a turn of the event
 * loop between tasks. The surface is a memo, so THE CRAFT IS THE SAME TO THE BIT: this suite holds the sliced
 * launch against the launch in one task (`spawnWarmVertices = Infinity`, as it was built before).
 */
import { beforeAll, describe, expect, it } from 'vitest';
import type { DefLibrary } from '@/core/contracts/defs';
import { createLocalSession, type LocalUniverseSession } from '@/session';
import { active, controls, createRealTerrain, loadLibrary } from './fixtures';
import { inconsistencies, stateBits } from './helpers';

let defs: DefLibrary;
beforeAll(async () => {
  defs = await loadLibrary();
});

async function launched(vertices: number, pad: string): Promise<LocalUniverseSession> {
  const sim = createLocalSession(defs, 'local-universe', { terrain: await createRealTerrain(defs) });
  await sim.ready;
  sim.spawnWarmVertices = vertices;
  const sc = defs.scenarios['lunar-direct']!;
  const seat = await sim.universe.spawn({ vehicleId: sc.vehicle, site: sc.site, pad, slot: { kind: 'live' }, name: 'Sliced or not', mission: 'lunar-direct' });
  if (!seat.ok) throw new Error(seat.reason);
  return sim;
}
const largest = (tasks: readonly number[]): number => tasks.reduce((m, x) => Math.max(m, x), 0);

describe('a launch in slices and a launch in one task', () => {
  it('seat the same craft, to the bit: the island hash, the session hash and the craft at the seat, and after ten seconds of the same flight; the sliced launch is many small tasks, the other one', async () => {
    const pad = defs.scenarios['lunar-direct']!.pad!;
    const whole = await launched(Infinity, pad);
    const sliced = await launched(1024, pad);
    expect(whole.spawnTasks).toHaveLength(1);
    expect(sliced.spawnTasks.length).toBeGreaterThan(50);
    expect(sliced.island.hash()).toBe(whole.island.hash());
    expect(sliced.stateHash()).toBe(whole.stateHash());
    expect(stateBits(active(sliced.peek()))).toBe(stateBits(active(whole.peek())));
    for (const sim of [whole, sliced]) {
      sim.setControls(controls({ throttle: 1 }));
      expect(sim.commands.stage()).toEqual({ ok: true });
      for (let k = 0; k < 1200; k++) sim.step();
      expect(sim.peek().terrain.incompleteQueries).toBe(0);
      expect(inconsistencies(sim)).toEqual([]);
    }
    expect(sliced.island.hash()).toBe(whole.island.hash());
    expect(sliced.stateHash()).toBe(whole.stateHash());
    const first = sliced.spawnTasks.length;
    const sorted = sliced.spawnTasks.map((ms, i) => ({ ms, i })).sort((a, b) => b.ms - a.ms);
    console.log(`one task: ${whole.spawnTasks[0]!.toFixed(1)} ms. In slices of 1024 vertices: ${first} tasks, ${sliced.spawnTasks.reduce((s, x) => s + x, 0).toFixed(1)} ms in all, the largest ${sorted.slice(0, 5).map((x) => `${x.ms.toFixed(1)} (task ${x.i})`).join(', ')} ms, the median ${sorted[sorted.length >> 1]!.ms.toFixed(2)} ms`);
    // The half second is gone from every task of the sliced launch (the bound is wide: the suite runs beside other jobs).
    expect(largest(sliced.spawnTasks)).toBeLessThan(whole.spawnTasks[0]! / 3);
    // A SECOND LAUNCH OF THE SAME VEHICLE FROM THE SAME PAD finds the analysis kept and most of the surface in the memo: fewer tasks.
    const again = await sliced.universe.spawn({ vehicleId: defs.scenarios['lunar-direct']!.vehicle, site: defs.scenarios['lunar-direct']!.site, pad, slot: { kind: 'live' }, name: 'Again' });
    expect(again.ok).toBe(true);
    expect(sliced.spawnTasks.length).toBeLessThan(first);
    console.log(`the second launch from the warm pad: ${sliced.spawnTasks.length} tasks, the largest ${largest(sliced.spawnTasks).toFixed(1)} ms`);
    whole.dispose();
    sliced.dispose();
  }, 300_000);

  it('the analysis a caller already has is taken (SessionOptions.vehicleFacts): the launch makes none of its own, and seats the same craft', async () => {
    const sc = defs.scenarios['lunar-direct']!;
    const { analyzeVehicle } = await import('@/sim/vessel/analyze');
    let asked = 0;
    const caps = analyzeVehicle(defs, defs.vehicles[sc.vehicle]!, { rules: defs.rules!['local']!, launchBodyId: defs.sites[sc.site]!.bodyId });
    const given = createLocalSession(defs, 'local-universe', {
      terrain: await createRealTerrain(defs),
      vehicleFacts: (vehicle, bodyId) => (asked++, vehicle.id === sc.vehicle && bodyId === defs.sites[sc.site]!.bodyId ? caps : null),
    });
    await given.ready;
    const request = { vehicleId: sc.vehicle, site: sc.site, pad: sc.pad!, slot: { kind: 'live' as const }, name: 'Sliced or not', mission: 'lunar-direct' };
    expect((await given.universe.spawn(request)).ok).toBe(true);
    expect(asked).toBe(1);
    const own = await launched(1024, sc.pad!);
    expect(given.island.hash()).toBe(own.island.hash());
    expect(given.stateHash()).toBe(own.stateHash());
    // (Two tasks fewer: the analysis and the turn before it.)
    expect(given.spawnTasks.length).toBe(own.spawnTasks.length - 2);
    given.dispose();
    own.dispose();
  }, 300_000);

  it('withdrawn between two slices: the request ends as withdrawn, nothing was placed and nobody is seated; the next launch is seated', async () => {
    const sim = createLocalSession(defs, 'local-universe', { terrain: await createRealTerrain(defs) });
    await sim.ready;
    const sc = defs.scenarios['lunar-direct']!;
    const request = { vehicleId: sc.vehicle, site: sc.site, pad: sc.pad!, slot: { kind: 'live' as const }, name: 'Withdrawn' };
    const pending = sim.universe.spawn(request);
    // A few turns of the event loop: the request is among its slices.
    for (let k = 0; k < 12; k++) await new Promise((turn) => setTimeout(turn, 0));
    expect(await sim.universe.cancelSpawn()).toEqual({ ok: true });
    expect(await pending).toEqual({ ok: false, reason: 'The launch request was withdrawn by the player', alternative: null });
    expect(sim.peek().vessels).toEqual([]);
    expect(sim.peek().activeVesselId).toBeNull();
    expect(sim.stores.pads.get().every((p) => p.state === 'free')).toBe(true);
    const seat = await sim.universe.spawn({ ...request, name: 'Seated' });
    expect(seat.ok).toBe(true);
    expect(active(sim.peek()).name).toBe('Seated');
    expect(inconsistencies(sim)).toEqual([]);
    sim.dispose();
  }, 300_000);
});
