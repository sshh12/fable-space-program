/**
 * A LAUNCH IN SLICES (request app-integration-17; the lead's rider A of 2026-12-03). In real Chrome the
 * spawn's whole continuation to the seat ran in the launch key's task: 527 ms, the one frame of the menu path
 * over 33 ms. Measured headless per part on the real tiles (Node; out/scratch/session-round3/spawnCost.ts): of
 * 341 ms the collision surface under a cold pad was 246 ms (about 113,600 vertices), the vehicle's analysis
 * 17 to 29 ms at every spawn, the ground's request 29 ms cold, the two placements under 3 ms each, everything
 * else of the seat under 2 ms.
 *
 * THE CURE (`SessionOptions.launchSliceVertices`): the surface is warmed before the commit point, that many
 * vertices A CALL OF `advance`; the analysis is made once per vehicle and launch body and kept, a slice of its
 * own the first time, and not at all when the caller hands its own (`vehicleFacts`). THE BUDGET IS A COUNT OF
 * WORK AND THE TURNS ARE THE CALLER'S: the session reads no clock and sets no timer, so the same calls give the
 * same slices and the same seat everywhere. The surface is a memo, so THE CRAFT IS THE SAME TO THE BIT: this
 * suite holds the sliced launch against the launch in one turn (the default).
 */
import { beforeAll, describe, expect, it } from 'vitest';
import type { DefLibrary } from '@/core/contracts/defs';
import type { SeatResult } from '@/core/contracts/session';
import { createLocalSession, type LocalUniverseSession } from '@/session';
import { analyzeVehicle } from '@/sim/vessel/analyze';
import { active, controls, createRealTerrain, loadLibrary } from './fixtures';
import { inconsistencies, stateBits } from './helpers';

let defs: DefLibrary;
beforeAll(async () => {
  defs = await loadLibrary();
});

const request = (name: string) => {
  const sc = defs.scenarios['lunar-direct']!;
  return { vehicleId: sc.vehicle, site: sc.site, pad: sc.pad!, slot: { kind: 'live' as const }, name, mission: 'lunar-direct' };
};
/** The frame loop of a caller that asked for slices: `advance(dt)` and a snapshot, until the launch is answered. Returns the frames it took and the longest of them, ms. */
async function frames(sim: LocalUniverseSession, pending: Promise<SeatResult>, dt: number): Promise<{ answer: SeatResult; count: number; longest: number }> {
  let answer: SeatResult | null = null;
  void pending.then((r) => (answer = r));
  let count = 0;
  let longest = 0;
  for (; answer === null && count < 100_000; count++) {
    const t = performance.now();
    sim.advance(dt);
    sim.snapshot();
    // (The slice runs when the caller's turn ends: here, before the next frame begins.)
    await new Promise<void>((turn) => setImmediate(turn));
    longest = Math.max(longest, performance.now() - t);
  }
  if (answer === null) throw new Error('the launch was never answered');
  return { answer, count, longest };
}
async function universe(options: { launchSliceVertices?: number; vehicleFacts?: Parameters<typeof createLocalSession>[2]['vehicleFacts'] } = {}): Promise<LocalUniverseSession> {
  const sim = createLocalSession(defs, 'local-universe', { terrain: await createRealTerrain(defs), ...options });
  await sim.ready;
  return sim;
}

describe('a launch in slices (one slice per advance) and a launch in one turn', () => {
  it('seat the same craft at the same tick, to the bit: the island hash, the session hash and the craft, at the seat and after ten seconds of the same flight; the launch in one turn takes no slice, the other more than a hundred', async () => {
    const whole = await universe();
    const t0 = performance.now();
    expect((await whole.universe.spawn(request('Sliced or not'))).ok).toBe(true);
    const oneTurn = performance.now() - t0;
    expect(whole.launchSlices).toBe(0);
    const sliced = await universe({ launchSliceVertices: 1024 });
    // (The frames pass no time, so that both craft are seated at the same tick: a frame loop's own frames move the clock, and the craft is placed at the tick of its seat.)
    const run = await frames(sliced, sliced.universe.spawn(request('Sliced or not')), 0);
    expect(run.answer.ok).toBe(true);
    expect(sliced.launchSlices).toBeGreaterThan(100);
    expect(run.count).toBeGreaterThanOrEqual(sliced.launchSlices);
    expect(sliced.tick).toBe(whole.tick);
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
    console.log(`in one turn: ${oneTurn.toFixed(1)} ms. In slices of 1024 vertices: ${sliced.launchSlices} slices over ${run.count} frames, the longest frame (advance, snapshot and its slice) ${run.longest.toFixed(1)} ms`);
    // The half second is in no frame of the sliced launch (the bound is wide: the suite runs beside other jobs).
    expect(run.longest).toBeLessThan(oneTurn / 3);
    whole.dispose();
    sliced.dispose();
  }, 300_000);

  it('driven by frames of 1/60 s: the same count of slices on every run, the clock runs through them, and the craft is seated at the tick of the advance that finishes them', async () => {
    const sc = defs.scenarios['lunar-direct']!;
    const caps = analyzeVehicle(defs, defs.vehicles[sc.vehicle]!, { rules: defs.rules!['local']!, launchBodyId: defs.sites[sc.site]!.bodyId });
    const fly = async (): Promise<{ sim: LocalUniverseSession; count: number; asked: number }> => {
      const sim = await universe({ launchSliceVertices: 1024, vehicleFacts: () => caps });
      for (let k = 0; k < 30; k++) sim.advance(1 / 60);
      const asked = sim.tick;
      const pending = sim.universe.spawn(request('By the frames'));
      // (The ground's files are read by the terrain authority in its own time: the frames begin when it is in, as a reproducible caller awaits it.)
      for (let waiting = sim.terrainPending(); waiting !== null; waiting = sim.terrainPending()) await waiting;
      for (let k = 0; k < 4; k++) await new Promise<void>((turn) => setImmediate(turn));
      const run = await frames(sim, pending, 1 / 60);
      expect(run.answer.ok).toBe(true);
      return { sim, count: run.count, asked };
    };
    const a = await fly();
    const b = await fly();
    // THE SLICES ARE A COUNT OF WORK: the same number on every run. (How many frames pass before the ground's files
    // are read is the terrain authority's own time, as it is for a launch without slices.)
    expect(a.sim.launchSlices).toBe(b.sim.launchSlices);
    expect(a.sim.launchSlices).toBeGreaterThan(100);
    for (const run of [a, b]) {
      // The clock ran through every frame, and the craft stands where the pad is at the tick of its seat.
      expect(run.sim.tick - run.asked).toBe(run.count * 2);
      expect(run.count).toBeGreaterThanOrEqual(run.sim.launchSlices);
      expect(active(run.sim.peek())).toMatchObject({ situation: 'prelaunch', name: 'By the frames' });
      expect(run.sim.peek().readouts.altitudeRadar).toBeLessThan(200);
      expect(inconsistencies(run.sim)).toEqual([]);
    }
    a.sim.dispose();
    b.sim.dispose();
  }, 300_000);

  it('the analysis a caller already has is taken (vehicleFacts): the launch makes none of its own, two slices fewer, the same craft', async () => {
    const sc = defs.scenarios['lunar-direct']!;
    let asked = 0;
    const caps = analyzeVehicle(defs, defs.vehicles[sc.vehicle]!, { rules: defs.rules!['local']!, launchBodyId: defs.sites[sc.site]!.bodyId });
    const given = await universe({ launchSliceVertices: 1024, vehicleFacts: (vehicle, bodyId) => (asked++, vehicle.id === sc.vehicle && bodyId === defs.sites[sc.site]!.bodyId ? caps : null) });
    expect((await frames(given, given.universe.spawn(request('Sliced or not')), 0)).answer.ok).toBe(true);
    expect(asked).toBe(1);
    const own = await universe({ launchSliceVertices: 1024 });
    expect((await frames(own, own.universe.spawn(request('Sliced or not')), 0)).answer.ok).toBe(true);
    expect(given.launchSlices).toBe(own.launchSlices - 2);
    expect(given.island.hash()).toBe(own.island.hash());
    expect(given.stateHash()).toBe(own.stateHash());
    given.dispose();
    own.dispose();
  }, 300_000);

  it('withdrawn between two slices: the request ends as withdrawn, nothing was placed and nobody is seated; the next launch is seated; without a call of advance a sliced launch stays pending', async () => {
    const sim = await universe({ launchSliceVertices: 1024 });
    let answer: SeatResult | null = null;
    const pending = sim.universe.spawn(request('Withdrawn')).then((r) => (answer = r));
    // No frame passes: the launch waits for its first turn.
    for (let k = 0; k < 20; k++) await new Promise<void>((turn) => setImmediate(turn));
    expect(answer).toBeNull();
    // Frames pass: the analysis has its slices, the ground comes in (the terrain authority reads its files in its own time), the surface its first ones.
    for (let k = 0; k < 4; k++) {
      sim.advance(1 / 60);
      await new Promise<void>((turn) => setImmediate(turn));
    }
    for (let waiting = sim.terrainPending(); waiting !== null; waiting = sim.terrainPending()) await waiting;
    for (let k = 0; k < 12; k++) {
      sim.advance(1 / 60);
      await new Promise<void>((turn) => setImmediate(turn));
    }
    expect(answer).toBeNull();
    expect(sim.launchSlices).toBeGreaterThan(10);
    expect(await sim.universe.cancelSpawn()).toEqual({ ok: true });
    await pending;
    expect(answer).toEqual({ ok: false, reason: 'The launch request was withdrawn by the player', alternative: null });
    expect(sim.peek().vessels).toEqual([]);
    expect(sim.peek().activeVesselId).toBeNull();
    expect(sim.stores.pads.get().every((p) => p.state === 'free')).toBe(true);
    const seat = await frames(sim, sim.universe.spawn(request('Seated')), 1 / 60);
    expect(seat.answer.ok).toBe(true);
    expect(active(sim.peek()).name).toBe('Seated');
    expect(inconsistencies(sim)).toEqual([]);
    sim.dispose();
  }, 300_000);
});
