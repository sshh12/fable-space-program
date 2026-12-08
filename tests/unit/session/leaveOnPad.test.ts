/**
 * REQUEST session-switch-14 (the lead's decision of 2026-12-08): ONE RULE IN EVERY UNIVERSE - A CRAFT THAT STANDS ON
 * ITS PAD WHEN ITS PILOT LEAVES IT GOES BACK TO THE HANGAR AND THE PAD IS RELEASED, flown or not. "Flown" matters once
 * the craft has LEFT its pad, and THE LINE IS THE CLAMPS' RELEASE (src/session/local.ts, `onPad`): the tick its ship
 * row states as `liftoffTick`. Leaving is leaving however it is done: `detach`, `attach` to another vessel,
 * `cycleActiveVessel`. tests/unit/session/leaveNeverFlown.test.ts holds the throttle and the stage in the clamps.
 *
 * Here: the line itself (one tick before the release the craft is rolled back, at the release it is kept); a craft
 * that lifted off and came down on its pad again is a ship that flew and is kept; cycling and attaching away from a
 * craft on its pad roll it back in the same turn; the scenario's own craft, flown from its start, likewise.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import type { DefLibrary } from '@/core/contracts/defs';
import type { SimEvent } from '@/core/contracts/sim';
import { createLocalSession, type LocalUniverseSession } from '@/session';
import { controls, flatTerrain, loadLibrary } from './fixtures';
import { inconsistencies } from './helpers';

let defs: DefLibrary;
beforeAll(async () => {
  defs = await loadLibrary();
});

const SCENARIO = 'lunar-direct';
const TERRAIN = { earth: 21.62, moon: -1900 };
const heavyPads = (): string[] => {
  const sc = defs.scenarios[SCENARIO]!;
  return defs.sites[sc.site]!.pads.filter((p) => p.class === 'heavy').map((p) => p.id);
};
const siteId = (): string => defs.scenarios[SCENARIO]!.site;
const request = (pad: string, name: string) => {
  const sc = defs.scenarios[SCENARIO]!;
  return { vehicleId: sc.vehicle, site: sc.site, pad, slot: { kind: 'live' as const }, name };
};

async function universe(): Promise<LocalUniverseSession> {
  const sim = createLocalSession(defs, 'local-universe', { terrain: flatTerrain(defs, TERRAIN) });
  await sim.ready;
  return sim;
}
async function launch(sim: LocalUniverseSession, pad: string, name: string): Promise<string> {
  const r = await sim.universe.spawn(request(pad, name));
  if (!r.ok) throw new Error(r.reason);
  return r.vesselId;
}
function rest(sim: LocalUniverseSession, frames: number): SimEvent[] {
  const events: SimEvent[] = [];
  for (let k = 0; k < frames; k++) {
    sim.setControls(controls());
    sim.advance(1 / 60);
    events.push(...sim.snapshot().events);
  }
  return events;
}
/** A lever off rest for one frame and back: the craft is flown (`onPad`), and goes nowhere. */
function touch(sim: LocalUniverseSession): void {
  sim.setControls(controls({ throttle: 0.05 }));
  sim.advance(1 / 60);
  rest(sim, 2);
}
const padOf = (sim: LocalUniverseSession, pad: string) => sim.stores.pads.get().find((p) => p.siteId === siteId() && p.padId === pad);
const shipOf = (sim: LocalUniverseSession, vesselId: string) => sim.stores.ships.get().find((s) => s.vesselId === vesselId);
const situationOf = (sim: LocalUniverseSession, vesselId: string) => sim.peek().vessels.find((v) => v.id === vesselId)?.situation;
const rolledBack = (events: readonly SimEvent[], vesselId: string): number => events.filter((e) => e.type === 'padReleased' && e.vesselId === vesselId && e.reason === 'rolledBack').length;

describe('THE LINE IS THE CLAMPS\' RELEASE: the tick the ship row states as its lift-off', () => {
  /** Full throttle, the first stage (its engines, and the clamps released when they carry the craft), then one physics step at a time until the clamps are released. */
  async function toTheRelease(): Promise<{ sim: LocalUniverseSession; id: string; pad: string; steps: number }> {
    const sim = await universe();
    const pad = heavyPads()[0]!;
    const id = await launch(sim, pad, 'At the line');
    rest(sim, 10);
    sim.setControls(controls({ throttle: 1 }));
    expect(sim.commands.stage()).toEqual({ ok: true });
    let steps = 0;
    for (; steps < 120 * 30 && shipOf(sim, id)!.liftoffTick === null; steps++) sim.step();
    expect(shipOf(sim, id)!.liftoffTick, 'the clamps were released').not.toBeNull();
    return { sim, id, pad, steps };
  }

  it('one physics step before the release - full thrust, the clamps still closed - the craft left goes back to the hangar; at the release it has left its pad and is kept', async () => {
    const at = await toTheRelease();
    expect(at.steps).toBeGreaterThan(1);
    expect(situationOf(at.sim, at.id)).not.toBe('prelaunch');

    // The same flight to the step before (the session is deterministic): the clamps closed, the engines at full thrust.
    const sim = await universe();
    const id = await launch(sim, at.pad, 'At the line');
    expect(id).toBe(at.id);
    rest(sim, 10);
    sim.setControls(controls({ throttle: 1 }));
    expect(sim.commands.stage()).toEqual({ ok: true });
    for (let k = 0; k < at.steps - 1; k++) sim.step();
    expect(shipOf(sim, id)!.liftoffTick).toBeNull();
    expect(situationOf(sim, id)).toBe('prelaunch');
    expect(sim.peek().readouts.thrust).toBeGreaterThan(0);
    expect(await sim.universe.detach()).toEqual({ ok: true });
    expect(sim.directory.vessels.has(id), 'before the line: rolled back').toBe(false);
    expect(padOf(sim, at.pad)).toMatchObject({ state: 'free', vesselId: null });
    expect(rolledBack(sim.snapshot().events, id)).toBe(1);
    expect(inconsistencies(sim)).toEqual([]);
    sim.dispose();

    // At the release: a ship that has left its pad, kept by the rules (U16: the throttle closed, it flies on unattended).
    expect(await at.sim.universe.detach()).toEqual({ ok: true });
    expect(at.sim.directory.vessels.has(at.id), 'at the line: kept').toBe(true);
    expect(shipOf(at.sim, at.id)).toBeDefined();
    expect(rolledBack([...at.sim.snapshot().events, ...rest(at.sim, 30)], at.id)).toBe(0);
    expect(at.sim.directory.vessels.has(at.id)).toBe(true);
    expect(inconsistencies(at.sim)).toEqual([]);
    at.sim.dispose();
  });

  it('a craft that lifted off and came down on its pad again is a ship that flew: left there, it is kept', async () => {
    const sim = await universe();
    const pad = heavyPads()[0]!;
    const id = await launch(sim, pad, 'Hopper');
    rest(sim, 10);
    sim.commands.setSasEnabled(true);
    sim.setControls(controls({ throttle: 1 }));
    expect(sim.commands.stage()).toEqual({ ok: true });
    // Up some metres, then down at walking pace onto the pad it left: the thrust follows the vertical speed (an engine's
    // thrust is a share of its full thrust from its least share up, src/sim/vessel/modules/engine.ts; the craft's
    // thrust-to-weight at full thrust is read on the way up). Heights are the radar's over the craft's place on its pad.
    const start = sim.peek().readouts;
    const h0 = start.altitudeRadar;
    let top = 0;
    let full = 0;
    let descending = false;
    let lever = 1;
    let steps = 0;
    for (; steps < 120 * 120; steps++) {
      const s = sim.peek();
      const r = s.readouts;
      const h = r.altitudeRadar - h0;
      top = Math.max(top, h);
      if (!descending) full = Math.max(full, r.twr);
      if (!descending && h > 6) descending = true;
      // Down: in contact with the ground again.
      if (descending && s.vessels.find((v) => v.id === id)?.situation === 'landed') break;
      if (descending) {
        const wanted = h > 3 ? -1.2 : -0.4;
        // The share of full thrust that gives the wanted acceleration, and the lever that asks for it (least share 0.5).
        const share = (1 + (wanted - r.verticalSpeed) / 9.81) / full;
        lever = share >= 0.5 ? Math.min(1, 2 * share - 1 + 1e-3) : share > 0.3 ? 1e-3 : 0;
      }
      sim.setControls(controls({ throttle: lever }));
      sim.step();
    }
    expect(descending, 'it climbed').toBe(true);
    expect(top).toBeGreaterThan(6);
    // Down on its pad again where it stood (on what its clamps left there, a metre or two over its place in them): the
    // engines shut down, ten seconds on the ground.
    sim.setControls(controls());
    for (let k = 0; k < 120 * 10; k++) sim.step();
    const now = sim.peek();
    const back = now.vessels.find((v) => v.id === id)!;
    expect(back, 'it came down whole').toBeDefined();
    const radius = defs.bodies[back.bodyId]!.radius;
    const away = radius * Math.hypot(now.readouts.latitude - start.latitude, Math.cos(start.latitude) * (now.readouts.longitude - start.longitude));
    expect(away, 'metres from where it stood').toBeLessThan(5);
    expect(now.readouts.altitudeRadar - h0, 'metres over where it stood').toBeLessThan(3);
    expect(Math.abs(now.readouts.verticalSpeed)).toBeLessThan(0.5);
    const row = shipOf(sim, id)!;
    expect(row.liftoffTick, 'it left its pad').not.toBeNull();
    console.log(`hopper: ${steps} steps up and down, ${top.toFixed(1)} m up; down ${away.toFixed(2)} m from where it stood, ${(now.readouts.altitudeRadar - h0).toFixed(2)} m over it, ${back.situation}; the pad board: ${JSON.stringify(padOf(sim, pad))}`);
    expect(await sim.universe.detach()).toEqual({ ok: true });
    expect(sim.directory.vessels.has(id), 'a ship that flew is kept').toBe(true);
    expect(shipOf(sim, id)).toBeDefined();
    expect(rolledBack([...sim.snapshot().events, ...rest(sim, 30)], id)).toBe(0);
    expect(inconsistencies(sim)).toEqual([]);
    sim.dispose();
  });
});

describe('leaving is leaving however it is done: a craft on its pad that the pilot switches away from goes back to the hangar in the same turn', () => {
  it('cycleActiveVessel away from a flown craft on its pad: rolled back, its pad free when the command answers; attach away from one: the same; and the last, left, the same', async () => {
    const sim = await universe();
    const [padA, padB] = heavyPads() as [string, string];
    const a = await launch(sim, padA, 'Alpha');
    rest(sim, 10);
    touch(sim);
    // A spawn keeps a flown craft on its pad (the launch path is not this request's): Alpha stands on its pad, flown, unseated.
    const b = await launch(sim, padB, 'Bravo');
    rest(sim, 10);
    touch(sim);
    expect([padOf(sim, padA), padOf(sim, padB)]).toMatchObject([
      { state: 'occupied', vesselId: a },
      { state: 'occupied', vesselId: b },
    ]);
    expect(sim.snapshot().activeVesselId).toBe(b);

    // CYCLED AWAY FROM BRAVO: it goes back to the hangar in the command's turn; the pilot sits in Alpha.
    let told = 0;
    const stop = sim.stores.pads.subscribe(() => told++);
    expect(sim.commands.cycleActiveVessel(1)).toEqual({ ok: true });
    expect(padOf(sim, padB), 'the board, read in the turn of the cycle').toMatchObject({ state: 'free', vesselId: null });
    expect(told).toBeGreaterThan(0);
    stop();
    expect(sim.directory.vessels.has(b)).toBe(false);
    let s = sim.snapshot();
    expect(s.activeVesselId).toBe(a);
    expect(rolledBack(s.events, b)).toBe(1);
    expect(s.events.filter((e) => e.type === 'activeVesselChanged').map((e) => e.type === 'activeVesselChanged' && [e.vesselId, e.previousVesselId])).toEqual([[a, b]]);
    expect(s.vessels.map((v) => v.id)).not.toContain(b);
    expect(sim.stores.ships.get().map((r) => r.vesselId)).toEqual([a]);
    // Nothing else to cycle to: Bravo is gone.
    expect(sim.commands.cycleActiveVessel(1)).toEqual({ ok: false, reason: 'No other controllable vessel in range' });

    // ATTACHED AWAY FROM CHARLIE: launched beside Alpha (which the launch keeps, flown, on its pad), then Alpha taken.
    const c = await launch(sim, padB, 'Charlie');
    rest(sim, 10);
    expect(padOf(sim, padB)).toMatchObject({ state: 'reserved', vesselId: c });
    expect(await sim.universe.attach(a)).toMatchObject({ ok: true, vesselId: a });
    expect(padOf(sim, padB), 'the board when attach has answered').toMatchObject({ state: 'free', vesselId: null });
    expect(sim.directory.vessels.has(c)).toBe(false);
    s = sim.snapshot();
    expect(s.activeVesselId).toBe(a);
    expect(rolledBack(s.events, c)).toBe(1);

    // AND ALPHA, FLOWN AND ON ITS PAD, LEFT: the same.
    expect(padOf(sim, padA)).toMatchObject({ state: 'occupied', vesselId: a });
    expect(await sim.universe.detach()).toEqual({ ok: true });
    expect([padOf(sim, padA)?.state, padOf(sim, padB)?.state]).toEqual(['free', 'free']);
    expect(sim.stores.ships.get()).toEqual([]);
    expect(rest(sim, 60).filter((e) => e.type === 'missionFailed')).toEqual([]);
    expect(inconsistencies(sim)).toEqual([]);
    sim.dispose();
  });

  it("the scenario's own craft, flown from its start, left on its pad: rolled back, the pad free, nothing in view and nothing failed", async () => {
    const sim = createLocalSession(defs, SCENARIO, { terrain: flatTerrain(defs, TERRAIN) });
    await sim.ready;
    const id = sim.peek().activeVesselId!;
    const pad = sim.stores.pads.get().find((p) => p.vesselId === id)!;
    expect(pad).toMatchObject({ siteId: siteId(), state: 'occupied' });
    rest(sim, 10);
    expect(await sim.universe.detach()).toEqual({ ok: true });
    expect(padOf(sim, pad.padId)).toMatchObject({ state: 'free', vesselId: null });
    expect(sim.directory.vessels.has(id)).toBe(false);
    const s = sim.snapshot();
    expect([s.activeVesselId, s.followedVesselId]).toEqual([null, null]);
    expect(rolledBack(s.events, id)).toBe(1);
    expect(rest(sim, 120).filter((e) => e.type === 'missionFailed')).toEqual([]);
    expect(inconsistencies(sim)).toEqual([]);
    sim.dispose();
  });
});
