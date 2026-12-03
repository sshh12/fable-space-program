/**
 * A LOCAL UNIVERSE WITH NOBODY IN IT (session-switch round 3; the lead's decision of 2026-12-03): a scenario
 * whose start is of kind 'none' enters no craft. `createSession(defs, 'local-universe', ...)` is ready as any
 * session, nobody is seated, `activeVesselId` and `followedVesselId` are null, every pad is free, the clock
 * runs, every read is safe and every command that needs a seat answers as it does for a pilot between ships.
 * It is what the app's menu holds for its life; a craft comes into it by `universe.spawn`.
 */
import fs from 'node:fs';
import path from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import type { DefLibrary, ScenarioDef } from '@/core/contracts/defs';
import type { SimSnapshot } from '@/core/contracts/sim';
import { homeBodyId } from '@/core/defs/home';
import { validateLibrary } from '@/core/defs/loader';
import { createLocalSession, type LocalUniverseSession } from '@/session';
import { repoRoot } from '../../../tools/sim/realWorld';
import { orbiter } from '../sim-island/helpers';
import { active, controls, flatTerrain, loadLibrary, withScenario } from './fixtures';
import { inconsistencies, stateBits } from './helpers';

const EMPTY = 'local-universe';
const MISSION = 'lunar-direct';
const NO_VESSEL = { ok: false, reason: 'No vessel' };

let defs: DefLibrary;
beforeAll(async () => {
  defs = await loadLibrary();
});

const flat = () => flatTerrain(defs, { earth: 21.62, moon: -1900 });
async function empty(): Promise<LocalUniverseSession> {
  const sim = createLocalSession(defs, EMPTY, { terrain: flat() });
  await sim.ready;
  return sim;
}
/** Every number of a value is finite (a snapshot is drawn from: a NaN in it is a black frame). */
function nonFinite(value: unknown, at = ''): string[] {
  if (typeof value === 'number') return Number.isFinite(value) ? [] : [`${at} = ${value}`];
  if (Array.isArray(value)) return value.flatMap((x, i) => nonFinite(x, `${at}[${i}]`));
  if (value !== null && typeof value === 'object') return Object.entries(value).flatMap(([k, x]) => nonFinite(x, `${at}.${k}`));
  return [];
}

describe('the scenario local-universe: a start that enters no craft', () => {
  it("is in the library: start kind 'none', the instant of the default mission (tools/sim/start-time.json, not a new number), the home site; the first scenario of kind 'none' in id order", () => {
    const sc = defs.scenarios[EMPTY]!;
    expect(sc.start).toEqual({ kind: 'none' });
    const st = JSON.parse(fs.readFileSync(path.join(repoRoot, 'tools', 'sim', 'start-time.json'), 'utf8')) as { startUt: number };
    expect(sc.startUt).toBe(st.startUt);
    expect(sc.startUt).toBe(defs.scenarios[MISSION]!.startUt);
    // The home site: the first site of the library in id order, whose body is the home body.
    expect(sc.site).toBe(Object.keys(defs.sites).sort()[0]);
    expect(defs.sites[sc.site]!.bodyId).toBe(homeBodyId(defs));
    expect([sc.stagesAlreadyFired, sc.milestones, sc.resources, sc.target, sc.suggestedLanding]).toEqual([0, [], undefined, null, null]);
    // What the app's `menuScenario(defs)` takes: the first scenario in id order whose start is of kind 'none'.
    expect(Object.keys(defs.scenarios).sort().find((id) => defs.scenarios[id]!.start.kind === 'none')).toBe(EMPTY);
  });

  it("the loader's validation: a start of kind 'none' with a stage fired, with resources or with objectives is refused by name, and so is a start kind the contract does not have", () => {
    const base = defs.scenarios[EMPTY]!;
    const bad = (change: Partial<ScenarioDef> | { start: unknown }): (() => void) => () => validateLibrary(withScenario(defs, { ...base, id: 'x-empty', ...change } as ScenarioDef));
    expect(() => validateLibrary(withScenario(defs, { ...base, id: 'x-empty' }))).not.toThrow();
    expect(bad({ stagesAlreadyFired: 1 })).toThrow(/scenarios\/x-empty\.json.*enters no craft: "stagesAlreadyFired" must be 0/);
    expect(bad({ resources: {} })).toThrow(/enters no craft: "resources" must be absent/);
    expect(bad({ milestones: defs.scenarios[MISSION]!.milestones })).toThrow(/enters no craft: "milestones" must be empty/);
    expect(bad({ start: { kind: 'nowhere' } })).toThrow(/"start\.kind" must be one of pad, orbit, landed, state, none; got "nowhere"/);
  });
});

describe('createSession(defs, "local-universe"): nobody is in it', () => {
  it('ready as any session; nobody seated, nothing in view, every pad of both sites free, the neutral blocks, the scenario named with its start kind, no objectives', async () => {
    const sim = await empty();
    expect(sim.isStarted).toBe(true);
    expect(sim.active).toBeNull();
    expect(sim.mission).toBeNull();
    expect(sim.scenario.id).toBe(EMPTY);
    const s = sim.peek();
    expect(s.activeVesselId).toBeNull();
    expect(s.followedVesselId).toBeNull();
    expect(s.vessels).toEqual([]);
    expect(s.scenario).toEqual({ id: EMPTY, startKind: 'none', stagesAlreadyFired: 0 });
    expect(s.milestones).toEqual([]);
    expect(s.mission).toEqual({ failed: false, failureReason: null, crewAlive: true });
    expect(s.cheatCounter).toBe(0);
    expect(s.simUt).toBe(defs.scenarios[EMPTY]!.startUt);
    // The neutral singleton blocks, a navball that is one, and the frame at the body of the scenario's site.
    expect(s.staging).toEqual({ nextStage: 0, stages: [], lockout: false });
    expect(s.patches).toEqual({ current: [], planned: [] });
    expect(s.nodes).toEqual([]);
    expect(s.appliedControls.throttle).toBe(0);
    expect(s.readouts).toMatchObject({ met: 0, altitudeAsl: 0, mass: 0, target: null, launchWindow: null });
    expect(s.frame.origin).toEqual({ kind: 'body', bodyId: homeBodyId(defs) });
    expect(s.bodies.length).toBe(Object.keys(defs.bodies).length);
    expect(nonFinite(s)).toEqual([]);
    expect(s.terrain).toEqual({ complete: true, pending: false, incompleteQueries: 0 });
    // The named places are the scenario's own: its launch site, and no landing target.
    expect(s.surfaceTargets.some((t) => t.kind === 'landing')).toBe(false);
    // The clock runs at 1x and the strip says why it goes no faster than the physics levels.
    expect(s.time).toMatchObject({ rate: 1, relation: 'live', limitedBy: { kind: 'physics', text: 'No vessel' } });
    expect(s.warp).toMatchObject({ index: 0, factor: 1, onRails: false });
    // The stores: every pad of every site free, no ship, nobody flying, nothing queued, the link local.
    sim.universe.subscribe({ padSites: Object.keys(defs.sites) });
    const pads = sim.stores.pads.get();
    expect(pads.length).toBe(Object.values(defs.sites).reduce((n, site) => n + site.pads.length, 0));
    for (const p of pads) expect(p, `${p.siteId} ${p.padId}`).toMatchObject({ state: 'free', vesselId: null, accountId: null });
    expect(sim.stores.ships.get()).toEqual([]);
    expect(sim.stores.census.get().size).toBe(0);
    expect(sim.stores.presence.get().summary).toMatchObject({ online: 1, flying: 0, byBody: {} });
    expect(sim.stores.launchQueue.get()).toBeNull();
    expect(sim.stores.assembly.get()).toBeNull();
    expect(sim.stores.link.get().state).toBe('local');
    // The terrain protocol: nothing is asked for (there is no craft for ground to be under), nothing held, nothing refused.
    expect(sim.terrainPending()).toBeNull();
    expect(sim.held).toBe(false);
    expect(sim.terrainRefusal()).toBeNull();
    expect(sim.needsIntegration).toBe(false);
    expect(sim.nextEventUt).toBe(Infinity);
    expect(sim.debrisLog()).toEqual([]);
    expect(sim.stats().steps).toBe(0);
    expect(typeof sim.stateHash()).toBe('string');
    expect(inconsistencies(sim)).toEqual([]);
    sim.dispose();
  });

  it('600 frames of setControls, advance and snapshot with the throttle lever at 1: nothing throws, the clock runs 10 s at 1x, no event, no vessel; two sessions end in the same state hash', async () => {
    const fly = async (): Promise<{ sim: LocalUniverseSession; last: SimSnapshot; events: number }> => {
      const sim = await empty();
      let last = sim.snapshot();
      let events = 0;
      for (let k = 0; k < 600; k++) {
        sim.setControls(controls({ throttle: 1, pitch: 0.5 }));
        sim.advance(1 / 60, () => sim.peek());
        last = sim.snapshot();
        events += last.events.length;
        if (nonFinite(last).length > 0) throw new Error(`frame ${k}: ${nonFinite(last).join(', ')}`);
      }
      return { sim, last, events };
    };
    const a = await fly();
    expect(a.sim.tick - Math.round(defs.scenarios[EMPTY]!.startUt * 120)).toBe(1200);
    expect(a.last.simUt - defs.scenarios[EMPTY]!.startUt).toBeCloseTo(10, 6);
    expect(a.events).toBe(0);
    expect(a.last.vessels).toEqual([]);
    expect(a.last.activeVesselId).toBeNull();
    expect(a.last.followedVesselId).toBeNull();
    expect(a.sim.stats().steps).toBe(1200);
    expect(inconsistencies(a.sim)).toEqual([]);
    // The headless harness's calls are safe too, and the clock goes on from where they leave it.
    a.sim.step();
    const reached = a.sim.advanceRails(a.sim.ut + 3600);
    expect(reached).toBeGreaterThanOrEqual(a.last.simUt + 3600);
    expect(inconsistencies(a.sim)).toEqual([]);
    const b = await fly();
    expect(b.sim.stateHash()).toBe((await fly()).sim.stateHash());
    a.sim.dispose();
    b.sim.dispose();
  });

  it('every command that needs a seat answers as it does for a pilot whose craft is gone: refused, with a reason, and nothing changes', async () => {
    const sim = await empty();
    const before = sim.stateHash();
    const c = sim.commands;
    for (const answer of [c.stage(), c.abort(), c.setSasEnabled(true), c.setSasMode('prograde'), c.setRcsEnabled(true), c.toggleLegs(), c.toggleLights(), c.setFineControl(true), c.setTarget({ kind: 'body', id: 'moon' })]) expect(answer).toEqual(NO_VESSEL);
    expect(c.cycleActiveVessel(1)).toEqual({ ok: false, reason: 'No other controllable vessel in range' });
    expect(c.removeNode('nope')).toEqual({ ok: false, reason: 'No such node' });
    // The clock is the session's: the physics levels are there, the rails levels are not, and the hold is refused by nothing.
    expect(c.setWarpLevel(2)).toEqual({ ok: true });
    expect(c.setWarpLevel(8)).toMatchObject({ ok: false, reason: 'No vessel' });
    expect(c.setWarpLevel(0)).toEqual({ ok: true });
    expect(c.jump!({ tick: sim.tick + 1200 })).toEqual({ ok: true });
    expect(await sim.universe.detach()).toEqual({ ok: false, reason: 'The session has no seat' });
    expect(await sim.universe.attach('nobody')).toMatchObject({ ok: false, reason: 'No such vessel of this account' });
    expect(await sim.universe.cancelSpawn()).toMatchObject({ ok: false });
    expect(await sim.universe.abandon('nobody')).toMatchObject({ ok: false });
    expect(sim.peek().activeVesselId).toBeNull();
    expect(sim.peek().events.filter((e) => e.type !== 'warpChanged')).toEqual([]);
    expect(inconsistencies(sim)).toEqual([]);
    // (The jump moved the clock: everything else left the state as it was.)
    expect(sim.tick - Math.round(defs.scenarios[EMPTY]!.startUt * 120)).toBe(1200);
    expect(before).not.toBe('');
    sim.dispose();
  });

  it('a craft spawned into it at its instant on the home pad is the very craft the mission scenario starts with, to the bit; the first seat is told with no vessel before it', async () => {
    const sim = await empty();
    const direct = createLocalSession(defs, MISSION, { terrain: flat() });
    await direct.ready;
    const sc = defs.scenarios[MISSION]!;
    const seat = await sim.universe.spawn({ vehicleId: sc.vehicle, site: sc.site, pad: sc.pad!, slot: { kind: 'live' }, name: 'First in' });
    expect(seat).toMatchObject({ ok: true, clockId: 'live' });
    const s = sim.snapshot();
    expect(s.activeVesselId).toBe(direct.peek().activeVesselId);
    expect(s.followedVesselId).toBe(s.activeVesselId);
    expect(s.events.filter((e) => e.type === 'activeVesselChanged')).toEqual([expect.objectContaining({ vesselId: s.activeVesselId, previousVesselId: '' })]);
    expect(active(s)).toMatchObject({ name: 'First in', situation: 'prelaunch', vehicleId: sc.vehicle });
    expect(stateBits(active(s))).toBe(stateBits(active(direct.peek())));
    expect(active(s).parts.length).toBe(active(direct.peek()).parts.length);
    // It stands on the pad that was asked, held for a seat not yet flown to; the scenario is still the universe's.
    expect(sim.stores.pads.get().find((p) => p.vesselId === s.activeVesselId)).toMatchObject({ siteId: sc.site, padId: sc.pad, state: 'reserved' });
    expect(s.scenario).toEqual({ id: EMPTY, startKind: 'none', stagesAlreadyFired: 0 });
    expect(inconsistencies(sim)).toEqual([]);
    // And it flies: ignition, the clamps let go, it climbs.
    sim.setControls(controls({ throttle: 1 }));
    expect(sim.commands.stage()).toEqual({ ok: true });
    for (let k = 0; k < 120 * 30 && sim.peek().readouts.altitudeRadar < 150; k++) sim.step();
    expect(sim.peek().readouts.altitudeRadar).toBeGreaterThan(100);
    expect(sim.peek().readouts.met).toBeGreaterThan(0);
    expect(inconsistencies(sim)).toEqual([]);
    sim.dispose();
    direct.dispose();
  });

  it('a ship parked in it by value is in the snapshot with nobody aboard, and the pilot takes it herself (attach): seated, in view, flown', async () => {
    const sim = await empty();
    const earth = defs.bodies['earth']!;
    const parked = orbiter(defs, 'parked', 7, earth.mu, earth.radius + 300_000);
    parked.name = 'Parked';
    sim.addVessel(parked, 'earth');
    for (let k = 0; k < 120; k++) {
      sim.advance(1 / 60);
      sim.snapshot();
    }
    const before = sim.peek();
    expect(before.activeVesselId).toBeNull();
    expect(before.followedVesselId).toBeNull();
    expect(before.vessels.map((v) => [v.id, v.tier])).toEqual([['parked', 'rails']]);
    expect(nonFinite(before)).toEqual([]);
    expect(await sim.universe.attach('parked')).toMatchObject({ ok: true, vesselId: 'parked' });
    for (let k = 0; k < 120; k++) {
      sim.advance(1 / 60);
      sim.snapshot();
    }
    const after = sim.peek();
    expect(after.activeVesselId).toBe('parked');
    expect(after.followedVesselId).toBe('parked');
    expect(after.readouts.altitudeAsl).toBeGreaterThan(250_000);
    expect(sim.commands.setSasEnabled(true).ok).toBe(true);
    expect(inconsistencies(sim)).toEqual([]);
    sim.dispose();
  });
});
