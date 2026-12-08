/**
 * THE ENDS OF A SESSION AND OF A LAUNCH REQUEST, AND WHAT A SESSION REFUSES BEFORE ITS START AND WHILE ITS
 * CLOCK IS HELD (review 1 of session-switch, findings 3, 4 and 8; the reviewer's cases 2b, 2d, 3 and 6 of
 * `out/scratch/review-session-switch/cases`).
 *
 *   `dispose()` (the contract's `FlightSession.dispose`): everything the session holds of the terrain
 *     authority is given back, so that the next session of the same authority is refused nothing for it;
 *     idempotent; every call that needs the session throws "the session was disposed" afterwards.
 *   `cancelSpawn()`: a launch that waits for the ground under its pad is withdrawn: its promise resolves
 *     refused, nothing is placed, the pilot keeps the seat it had.
 *   Before `ready`: `commands.addNode` and the debug mutators throw the contract's sentence, as every other
 *     command does; nothing of them stays.
 *   While the clock is held: the debug mutators are refused (they moved a held clock), and a jump is refused
 *     with the sentence the time strip shows (the terrain authority's refusal when there is one).
 */
import { beforeAll, describe, expect, it } from 'vitest';
import type { DefLibrary, ScenarioDef } from '@/core/contracts/defs';
import type { SeatResult } from '@/core/contracts/session';
import type { TerrainProvider } from '@/core/contracts/terrain';
import { utOfTick } from '@/sim/clock';
import { refusalText } from '@/sim/island';
import { createLocalSession, createSession, type LocalUniverseSession } from '@/session';
import { createFsTileSource } from '@/terrain/fsTileSource';
import { createTerrainProvider, type TerrainAuthority } from '@/terrain/provider';
import { loadLibraryOver, tilesRoot } from '../../../tools/sim/realWorld';
import { orbiter, TICK0 } from '../sim-island/helpers';
import { hasTiles } from '../sim-island/lazyGround';
import { controls, flatTerrain, loadLibrary, orbitScenario } from './fixtures';
import { inconsistencies } from './helpers';

const CAPSULE = 7;
const FIRST = 'mercury';
const SECOND = 'callisto';
/** A site of the library other than the mission's own (four heavy pads): where the launches of the cancel tests are asked. */
const OTHER_SITE = 'madrakah';
const DISPOSED = 'the session was disposed';
const NOT_READY = /await session\.ready before the first step, advance or snapshot/;

let live: DefLibrary;
beforeAll(async () => {
  live = await loadLibrary();
});

/** A flat terrain whose disc loads wait for `open()` from the moment `close()` was called. */
function gatedFlat(defs: DefLibrary): { terrain: TerrainProvider; close(): void; open(): void } {
  const base = flatTerrain(defs, { earth: 21.62, moon: -1900 });
  let gate: Promise<void> = Promise.resolve();
  let release: () => void = () => undefined;
  return {
    terrain: { ...base, loadDisc: (...a: Parameters<TerrainProvider['loadDisc']>) => gate.then(() => base.loadDisc(...a)) },
    close: () => {
      gate = new Promise<void>((r) => (release = r));
    },
    open: () => release(),
  };
}

const heavyPads = (defs: DefLibrary, site: string): string[] => defs.sites[site]!.pads.filter((p) => p.class === 'heavy').map((p) => p.id);

/**
 * SAS, full throttle and the first stage, then the climb until the craft the pilot sits in has CLEARED its pad (the pads
 * store names it on no pad any more): request session-switch-14 - a craft that has not cleared its pad goes back to the
 * hangar when its pilot leaves it, so a case about a craft that is left in flight leaves it past the clearance.
 */
function climbClear(sim: LocalUniverseSession): void {
  const id = sim.peek().activeVesselId!;
  const held = (): boolean => sim.stores.pads.get().some((p) => p.vesselId === id);
  expect(held()).toBe(true);
  sim.commands.setSasEnabled(true);
  sim.setControls(controls({ throttle: 1 }));
  sim.commands.stage();
  for (let k = 0; k < 120 * 90 && held(); k++) sim.step();
  expect(held(), 'clear of its pad').toBe(false);
}

describe('dispose(): a session is ended for good', () => {
  it('every call that needs the session throws the one sentence afterwards; idempotent; the diagnostics and the stores still answer', async () => {
    const sim = createLocalSession(live, 'lunar-direct', { terrain: flatTerrain(live, { earth: 21.62, moon: -1900 }) });
    await sim.ready;
    sim.setControls(controls({ throttle: 1 }));
    sim.commands.stage();
    for (let k = 0; k < 240; k++) sim.step();
    const steps = sim.stats().steps;
    sim.dispose();
    sim.dispose();
    expect(sim.isDisposed).toBe(true);
    for (const call of [
      () => sim.snapshot(),
      () => sim.peek(),
      () => sim.step(),
      () => sim.advance(1 / 60),
      () => sim.advanceRails(sim.ut + 60),
      () => sim.setControls(controls()),
      () => sim.stateHash(),
      () => sim.nextEventUt,
      () => sim.commands.stage(),
      () => sim.commands.setWarpLevel(1),
      () => sim.commands.addNode(sim.ut + 600),
      () => sim.commands.hold!(true),
      () => sim.debug.setUt(sim.ut + 10),
      () => sim.universe.detach(),
      () => sim.universe.cancelSpawn(),
      // (Not of the contract, the class's own scene helpers: a disposed session takes nothing in. Review 2, finding 5.)
      () => sim.addVessel(orbiter(live, 'late', CAPSULE, live.bodies['earth']!.mu, live.bodies['earth']!.radius + 300_000), 'earth'),
      () => sim.form(),
    ]) {
      expect(call).toThrow(DISPOSED);
    }
    // A session that was disposed holds nothing and waits for nothing; what it measured can still be read.
    expect(sim.held).toBe(false);
    expect(sim.terrainPending()).toBeNull();
    expect(sim.terrainRefusal()).toBeNull();
    expect(sim.stats().steps).toBe(steps);
    expect(Array.isArray(sim.debrisLog())).toBe(true);
    expect(sim.stores.launchQueue.get()).toBeNull();
    expect(sim.universeHost.islands.size).toBe(0);
  });

  it('disposed while its start is loading: ready rejects with the sentence and the session never starts', async () => {
    const g = gatedFlat(live);
    g.close();
    const sim = createLocalSession(live, 'lunar-direct', { terrain: g.terrain });
    let said: string | null = null;
    const ready = sim.ready.catch((e: Error) => (said = e.message));
    sim.dispose();
    g.open();
    await ready;
    expect(said).toBe(DISPOSED);
    expect(sim.isStarted).toBe(false);
    expect(sim.universeHost.islands.size).toBe(0);
    expect(sim.directory.vessels.size).toBe(0);
  });

  it('a launch request that waits when the session ends is answered, refused, and places nothing', async () => {
    const g = gatedFlat(live);
    const sim = createLocalSession(live, 'lunar-direct', { terrain: g.terrain });
    await sim.ready;
    const site = sim.scenario.site;
    const pads = heavyPads(live, site);
    g.close();
    const spawned = sim.universe.spawn({ vehicleId: sim.scenario.vehicle, site, pad: pads[pads.length - 1]!, slot: { kind: 'live' }, name: 'Left behind' });
    await Promise.resolve();
    sim.dispose();
    expect(await spawned).toEqual({ ok: false, reason: 'The session ended before the launch was answered', alternative: null });
    g.open();
    await new Promise((r) => setTimeout(r, 20));
    expect(sim.directory.vessels.size).toBe(1);
  });
});

describe('cancelSpawn(): a launch that waits for the ground under its pad is withdrawn', () => {
  it('the pending spawn resolves refused as withdrawn, nothing is placed, the pilot keeps its seat; the next launch is answered', async () => {
    const g = gatedFlat(live);
    const sim = createLocalSession(live, 'lunar-direct', { terrain: g.terrain });
    await sim.ready;
    const first = sim.peek().activeVesselId;
    const site = sim.scenario.site;
    const pads = heavyPads(live, site);
    const pad = pads[pads.length - 1]!;
    // Nothing waits: the cancel says so.
    expect(await sim.universe.cancelSpawn()).toMatchObject({ ok: false, reason: expect.stringMatching(/No launch request is waiting/) as unknown });
    // From here the tiles are slow (a browser's fetch): the pad's disc of the next launch is on its way.
    g.close();
    let answer: unknown = 'pending';
    const spawned = sim.universe.spawn({ vehicleId: sim.scenario.vehicle, site, pad, slot: { kind: 'live' }, name: 'Second thoughts' }).then((r) => (answer = r));
    await new Promise((r) => setTimeout(r, 10));
    expect(answer).toBe('pending');
    expect(sim.stores.launchQueue.get()).toBeNull();
    // A second request while one is in flight is refused; the first stays pending.
    expect(await sim.universe.spawn({ vehicleId: sim.scenario.vehicle, site, pad, slot: { kind: 'live' }, name: 'Too soon' })).toMatchObject({ ok: false, reason: 'A launch request of this session is being answered' });
    expect(await sim.universe.cancelSpawn()).toEqual({ ok: true });
    await spawned;
    expect(answer).toEqual({ ok: false, reason: 'The launch request was withdrawn by the player', alternative: null });
    // The cancel has been carried out: a second one finds nothing.
    expect((await sim.universe.cancelSpawn()).ok).toBe(false);
    // The player has backed out; frames go by; then the tiles arrive. Nobody is seated on the pad, nothing left its seat.
    const rows = sim.directory.vessels.size;
    for (let k = 0; k < 120; k++) sim.advance(1 / 60);
    g.open();
    await new Promise((r) => setTimeout(r, 20));
    for (let k = 0; k < 120; k++) sim.advance(1 / 60);
    const s = sim.snapshot();
    expect(s.activeVesselId).toBe(first);
    expect(sim.directory.pilots.get('local')?.vesselId).toBe(first);
    expect(sim.directory.vessels.size).toBe(rows);
    expect(s.vessels).toHaveLength(1);
    expect(s.events.filter((e) => e.type === 'activeVesselChanged' || e.type === 'padReleased')).toEqual([]);
    expect(sim.stores.launchQueue.get()).toBeNull();
    expect(sim.stores.pads.get().filter((p) => p.padId === pad && p.state !== 'free')).toEqual([]);
    // The session takes the next request: seated on that very pad.
    const again = await sim.universe.spawn({ vehicleId: sim.scenario.vehicle, site, pad, slot: { kind: 'live' }, name: 'After all' });
    expect(again.ok).toBe(true);
    expect(sim.peek().activeVesselId).toBe(again.ok ? again.vesselId : null);
    sim.dispose();
  });

  it('a request withdrawn and asked again at once: the withdrawn one answers nobody, the later one is seated when the ground is in', async () => {
    const g = gatedFlat(live);
    const sim = createLocalSession(live, 'lunar-direct', { terrain: g.terrain });
    await sim.ready;
    const site = sim.scenario.site;
    const pads = heavyPads(live, site);
    g.close();
    const withdrawn = sim.universe.spawn({ vehicleId: sim.scenario.vehicle, site, pad: pads[pads.length - 1]!, slot: { kind: 'live' }, name: 'First' });
    await Promise.resolve();
    expect(await sim.universe.cancelSpawn()).toEqual({ ok: true });
    const kept = sim.universe.spawn({ vehicleId: sim.scenario.vehicle, site, pad: pads[pads.length - 1]!, slot: { kind: 'live' }, name: 'Second' });
    g.open();
    expect((await withdrawn).ok).toBe(false);
    const seated = await kept;
    expect(seated.ok).toBe(true);
    const s = sim.peek();
    // (RESTATED BY REQUEST session-switch-14, ruling (a): the scenario's craft, which had not cleared its pad, went back
    // to the hangar when the later launch was seated from its seat - two vessels until then, one now.)
    expect(s.vessels).toHaveLength(1);
    expect(s.vessels.find((v) => v.id === s.activeVesselId)?.name).toBe('Second');
    sim.dispose();
  });

  it('asked from a craft that was never flown, and withdrawn: the pilot keeps that seat and the craft its pad; the craft goes back to the hangar only when a later launch is seated (review 2, finding 3)', async () => {
    const g = gatedFlat(live);
    const sim = createLocalSession(live, 'lunar-direct', { terrain: g.terrain });
    await sim.ready;
    const first = sim.active!.id;
    const [padA, padB] = heavyPads(live, OTHER_SITE) as [string, string];
    sim.universe.subscribe({ padSites: [sim.scenario.site, OTHER_SITE] });
    const taken = (): string[] => sim.stores.pads.get().filter((p) => p.state !== 'free').map((p) => `${p.siteId}/${p.padId}`);
    const ask = (pad: string, name: string): Promise<SeatResult> => sim.universe.spawn({ vehicleId: sim.scenario.vehicle, site: OTHER_SITE, pad, slot: { kind: 'live' }, name });
    // A second craft, launched and never flown: the pilot sits in it on its pad.
    const second = await ask(padA, 'Never flown');
    expect(second.ok).toBe(true);
    const unflown = second.ok ? second.vesselId : '';
    expect(sim.directory.pilots.get('local')?.vesselId).toBe(unflown);
    expect(taken()).toContain(`${OTHER_SITE}/${padA}`);
    // (RESTATED BY REQUEST session-switch-14, ruling (a): the scenario's craft, which had not cleared its pad, went back
    // to the hangar when this launch was seated from its seat. Until then it stayed, and the lists below began with it.)
    expect(sim.directory.vessels.has(first)).toBe(false);
    sim.snapshot();
    // A third launch is asked while the tiles are slow, frames go by, and the player backs out.
    g.close();
    let answer: unknown = 'pending';
    const spawned = ask(padB, 'Second thoughts').then((r) => (answer = r));
    await new Promise((r) => setTimeout(r, 10));
    expect(answer).toBe('pending');
    for (let k = 0; k < 60; k++) sim.advance(1 / 60);
    // WHILE THE REQUEST WAITS NOTHING HAS CHANGED: the craft that was never flown stands on its pad with the pilot in it.
    expect(sim.directory.pilots.get('local')?.vesselId).toBe(unflown);
    expect(sim.peek().vessels.map((v) => v.id)).toEqual([unflown]);
    expect(await sim.universe.cancelSpawn()).toEqual({ ok: true });
    await spawned;
    expect(answer).toEqual({ ok: false, reason: 'The launch request was withdrawn by the player', alternative: null });
    g.open();
    await new Promise((r) => setTimeout(r, 20));
    for (let k = 0; k < 60; k++) sim.advance(1 / 60);
    const after = sim.snapshot();
    // THE CONTRACT: "the pilot keeps the seat it had".
    expect(sim.directory.pilots.get('local')?.vesselId).toBe(unflown);
    expect(after.activeVesselId).toBe(unflown);
    expect(after.vessels.map((v) => v.id)).toEqual([unflown]);
    expect(sim.directory.vessels.get(unflown)?.status).not.toBe('tombstone');
    expect(after.events.filter((e) => e.type === 'padReleased' || e.type === 'vesselRemoved' || e.type === 'activeVesselChanged')).toEqual([]);
    expect(taken()).toContain(`${OTHER_SITE}/${padA}`);
    // The next launch is seated ON THE PAD OF THE UNFLOWN CRAFT (it counts as free): that is where the craft is rolled back.
    const third = await ask(padA, 'After all');
    expect(third.ok).toBe(true);
    const seated = sim.snapshot();
    expect(seated.activeVesselId).toBe(third.ok ? third.vesselId : null);
    expect(seated.vessels.map((v) => v.id)).toEqual([third.ok ? third.vesselId : '']);
    expect(seated.events.filter((e) => e.type === 'padReleased').map((e) => (e.type === 'padReleased' ? `${e.vesselId}:${e.padId}:${e.reason}` : ''))).toEqual([`${unflown}:${padA}:rolledBack`]);
    expect(seated.events.filter((e) => e.type === 'vesselRemoved').map((e) => e.vesselId)).toEqual([unflown]);
    expect(taken().filter((p) => p.startsWith(OTHER_SITE))).toEqual([`${OTHER_SITE}/${padA}`]);
    for (let k = 0; k < 120; k++) sim.advance(1 / 60);
    expect(sim.peek().vessels).toHaveLength(1);
    sim.dispose();
  });

  it('the craft that stood unflown on the pad is flown while the launch waits: it has not cleared its pad, so the launch from its seat rolls it back when it is seated (request session-switch-14, ruling (a): until then it kept its pad and the launch was refused with another)', async () => {
    const g = gatedFlat(live);
    const sim = createLocalSession(live, 'lunar-direct', { terrain: g.terrain });
    await sim.ready;
    const [padA, padB] = heavyPads(live, OTHER_SITE) as [string, string];
    const ask = (pad: string, name: string): Promise<SeatResult> => sim.universe.spawn({ vehicleId: sim.scenario.vehicle, site: OTHER_SITE, pad, slot: { kind: 'live' }, name });
    sim.universe.subscribe({ padSites: [OTHER_SITE] });
    const first = sim.active!.id;
    const second = await ask(padA, 'On the pad');
    expect(second.ok).toBe(true);
    const id = second.ok ? second.vesselId : '';
    // (This launch was asked from the seat of the scenario's craft, which had not cleared its pad: it went back to the hangar.)
    expect(sim.snapshot().events.flatMap((e) => (e.type === 'padReleased' ? [e.vesselId] : []))).toEqual([first]);
    g.close();
    const waiting = ask(padA, 'Again');
    await new Promise((r) => setTimeout(r, 10));
    // The pilot flies the craft she sits in after all (the first live lever), on its pad still.
    sim.setControls(controls({ throttle: 0.01 }));
    sim.setControls(controls());
    expect(sim.stores.pads.get().find((p) => p.padId === padA && p.siteId === OTHER_SITE)).toMatchObject({ state: 'occupied', vesselId: id });
    g.open();
    const again = await waiting;
    expect(again.ok).toBe(true);
    const s = sim.snapshot();
    expect(s.activeVesselId).toBe(again.ok ? again.vesselId : null);
    expect(sim.directory.vessels.has(id)).toBe(false);
    expect(s.vessels).toHaveLength(1);
    // It stands where the craft it rolled back stood.
    expect(sim.stores.pads.get().find((p) => p.padId === padA && p.siteId === OTHER_SITE)).toMatchObject({ state: 'reserved', vesselId: again.ok ? again.vesselId : '' });
    expect(s.events.filter((e) => e.type === 'padReleased').map((e) => (e.type === 'padReleased' ? `${e.vesselId}:${e.padId}:${e.reason}` : ''))).toEqual([`${id}:${padA}:rolledBack`]);
    // The session takes the next request, on another pad: the one seated now goes back in its turn.
    expect((await ask(padB, 'Third')).ok).toBe(true);
    expect(sim.peek().vessels).toHaveLength(1);
    expect(sim.stores.launchQueue.get()).toBeNull();
    sim.dispose();
  });

  it("a withdrawn launch whose wait ends after a later launch was seated leaves that launch's pad slot alone (review 2, finding 4)", async () => {
    // Every disc load waits for its own release, in the order asked: the withdrawn request's ground can arrive LAST.
    const base = flatTerrain(live, { earth: 21.62, moon: -1900 });
    const gates: (() => void)[] = [];
    let slow = false;
    const terrain: TerrainProvider = { ...base, loadDisc: (...a: Parameters<TerrainProvider['loadDisc']>) => (slow ? new Promise<void>((r) => gates.push(r)).then(() => base.loadDisc(...a)) : base.loadDisc(...a)) };
    const sim = createLocalSession(live, 'lunar-direct', { terrain });
    await sim.ready;
    const [padA, , padC] = heavyPads(live, OTHER_SITE) as [string, string, string];
    const ask = (pad: string, name: string): Promise<SeatResult> => sim.universe.spawn({ vehicleId: sim.scenario.vehicle, site: OTHER_SITE, pad, slot: { kind: 'live' }, name });
    slow = true;
    const withdrawn = ask(padA, 'First');
    await Promise.resolve();
    expect(await sim.universe.cancelSpawn()).toEqual({ ok: true });
    const kept = ask(padC, 'Second');
    await Promise.resolve();
    expect(gates).toHaveLength(2);
    expect((await withdrawn).ok).toBe(false);
    // The later launch's ground arrives first: it is seated, and the session pins its pad's ground.
    gates[1]!();
    const seated = await kept;
    expect(seated.ok).toBe(true);
    expect(sim.policy.stateOf('pad')).toBe('in');
    // Only now the withdrawn launch comes back from its wait.
    gates[0]!();
    await new Promise((r) => setTimeout(r, 20));
    expect(sim.policy.stateOf('pad'), "the later launch's pad slot").toBe('in');
    expect(sim.policy.bodyOf('pad')).toBe(live.sites[OTHER_SITE]!.bodyId);
    const s = sim.peek();
    // (RESTATED BY REQUEST session-switch-14, ruling (a): the scenario's craft, which had not cleared its pad, went back
    // to the hangar when the later launch was seated from its seat.)
    expect(s.vessels).toHaveLength(1);
    expect(s.activeVesselId).toBe(seated.ok ? seated.vesselId : null);
    sim.dispose();
  });
});

describe('between ships: after detach() the snapshot names no active vessel (sim.ts, `activeVesselId`)', () => {
  it('a seat left in a burn in the air: activeVesselId is null, the singleton blocks are neutral, the craft flies on in the snapshot; the seat taken again names it', async () => {
    const sim = createLocalSession(live, 'lunar-direct', { terrain: flatTerrain(live, { earth: 21.62, moon: -1900 }) });
    await sim.ready;
    // (Up past its pad's clearance - it was 10 s of the climb until request session-switch-14: a craft left short of
    // the clearance goes back to the hangar, and this case is about one that flies on.)
    climbClear(sim);
    const up = sim.peek();
    const id = up.activeVesselId!;
    expect(id).toBe(sim.active!.id);
    expect(up.followedVesselId).toBe(id);
    expect(up.appliedControls.throttle).toBe(1);
    expect(up.readouts.altitudeAsl).toBeGreaterThan(50);
    expect(up.staging.stages.length).toBeGreaterThan(0);
    sim.commands.addNode(sim.ut + 600);
    expect(sim.peek().nodes).toHaveLength(1);
    expect(await sim.universe.detach()).toEqual({ ok: true });
    for (const s of [sim.peek(), sim.snapshot()]) {
      expect(s.activeVesselId).toBeNull();
      // WATCHED, NOT SEATED: the view still follows the craft she left, and the snapshot says so.
      expect(s.followedVesselId).toBe(id);
      expect(s.appliedControls).toEqual(controls());
      expect(s.readouts.altitudeAsl).toBe(0);
      expect(s.readouts.target).toBeNull();
      expect(s.staging).toEqual({ nextStage: 0, stages: [], lockout: false });
      expect(s.patches).toEqual({ current: [], planned: [] });
      expect(s.nodes).toEqual([]);
      // The craft is still a vessel of the snapshot, where it is, and the frame is still about it.
      const craft = s.vessels.find((v) => v.id === id)!;
      expect(craft.tier).toBe('full');
      expect(Number.isFinite(s.navball.pitchDeg)).toBe(true);
      expect(s.mission.failed).toBe(false);
    }
    // Nobody is at the helm: the levers do nothing, the seat's commands are refused, a second detach finds no seat.
    sim.setControls(controls({ throttle: 1 }));
    expect(sim.commands.stage()).toMatchObject({ ok: false });
    expect(await sim.universe.detach()).toMatchObject({ ok: false });
    for (let k = 0; k < 240; k++) sim.step();
    expect(sim.peek().activeVesselId).toBeNull();
    // The seat is taken again: the snapshot names the craft and reads it.
    expect((await sim.universe.attach(id)).ok).toBe(true);
    const back = sim.peek();
    expect(back.activeVesselId).toBe(id);
    expect(back.followedVesselId).toBe(id);
    expect(back.readouts.altitudeAsl).toBeGreaterThan(50);
    expect(back.staging.stages.length).toBeGreaterThan(0);
    expect(back.nodes).toEqual([]);
    sim.dispose();
  });

  it('WATCHED IS NOT SEATED for a wreck too: a seated pilot whose only craft is destroyed sits in nothing; the view follows what is left of it', async () => {
    const lib = { ...live, scenarios: { ...live.scenarios, 't-orbit': orbitScenario(live.scenarios['lunar-direct']!, 't-orbit', 'earth', 300_000, 300_000, CAPSULE) } };
    const sim = createLocalSession(lib, 't-orbit', { terrain: flatTerrain(lib, { earth: 21.62, moon: -1900 }) });
    await sim.ready;
    for (let k = 0; k < 120; k++) sim.step();
    const id = sim.active!.id;
    expect(sim.peek()).toMatchObject({ activeVesselId: id, followedVesselId: id });
    sim.setControls(controls({ throttle: 1 }));
    sim.directory.remove(id, 'destroyed', true);
    sim.universeHost.settle();
    // In the step of its end the craft is no vessel of the snapshot any more, and the view is still where it was.
    const gone = sim.peek();
    expect(gone.activeVesselId).toBeNull();
    expect(gone.followedVesselId).toBe(id);
    expect(gone.vessels.some((v) => v.id === id)).toBe(false);
    for (let k = 0; k < 8; k++) sim.step();
    const s = sim.snapshot();
    expect(s.activeVesselId).toBeNull();
    expect(s.followedVesselId).toBe(id);
    expect(s.vessels.find((v) => v.id === id)).toMatchObject({ controllable: false, parts: [] });
    expect(s.appliedControls).toEqual(controls());
    expect(s.readouts.altitudeAsl).toBe(0);
    expect(s.patches).toEqual({ current: [], planned: [] });
    expect(s.mission).toMatchObject({ failed: true });
    expect(sim.commands.stage()).toMatchObject({ ok: false });
    expect(() => {
      for (let k = 0; k < 120; k++) {
        sim.setControls(controls({ throttle: 1 }));
        sim.advance(1 / 60);
        sim.snapshot();
      }
    }).not.toThrow();
    sim.dispose();
  });

  it('the craft that was left is lost and nothing else of hers flies: no vessel is named, and the frames go on', async () => {
    const sim = createLocalSession(live, 'lunar-direct', { terrain: flatTerrain(live, { earth: 21.62, moon: -1900 }) });
    await sim.ready;
    // (Up past its pad's clearance - it was 25 s of the climb until request session-switch-14: a craft left short of
    // the clearance goes back to the hangar, and this case is about one that is left and lost.)
    climbClear(sim);
    const id = sim.active!.id;
    await sim.universe.detach();
    expect(sim.peek().activeVesselId).toBeNull();
    for (let k = 0; k < 120 * 240 && sim.directory.vessels.get(id)?.status !== 'tombstone' && sim.directory.vessels.has(id); k++) sim.step();
    for (let k = 0; k < 8; k++) sim.step();
    const end = sim.snapshot();
    expect(end.mission.failed).toBe(true);
    expect(end.activeVesselId).toBeNull();
    expect(end.followedVesselId).toBe(id);
    expect(sim.directory.pilots.get('local')?.vesselId ?? null).toBeNull();
    expect(() => {
      for (let k = 0; k < 240; k++) {
        sim.setControls(controls());
        sim.advance(1 / 60);
        sim.snapshot();
      }
    }).not.toThrow();
    sim.dispose();
  });

  it('A DETACHED PILOT STAYS BETWEEN SHIPS: the craft she left is lost while another ship of hers is parked in orbit; nobody seats her there, the levers of her frames go nowhere, and she takes the ship herself (review 2, finding 7)', async () => {
    const sim = createLocalSession(live, 'lunar-direct', { terrain: flatTerrain(live, { earth: 21.62, moon: -1900 }) });
    await sim.ready;
    const earth = live.bodies['earth']!;
    const parked = orbiter(live, 'second', CAPSULE, earth.mu, earth.radius + 300_000);
    parked.name = 'Second';
    sim.addVessel(parked, 'earth');
    // (Up past its pad's clearance - it was 25 s of the climb until request session-switch-14: a craft left short of
    // the clearance goes back to the hangar, and this case is about one that is left and lost.)
    climbClear(sim);
    const id = sim.active!.id;
    expect(await sim.universe.detach()).toEqual({ ok: true });
    // Her frame loop still holds the throttle lever at 1, as the app's input does, while the craft she left falls back and is lost.
    const changes: string[] = [];
    const frame = (throttle: number): void => {
      sim.setControls(controls({ throttle }));
      sim.advance(1 / 60);
      for (const e of sim.snapshot().events) if (e.type === 'activeVesselChanged') changes.push(`${e.previousVesselId} -> ${e.vesselId}`);
    };
    const alive = (): boolean => sim.directory.vessels.has(id) && sim.directory.vessels.get(id)!.status !== 'tombstone';
    for (let k = 0; k < 60 * 400 && alive(); k++) frame(1);
    expect(alive()).toBe(false);
    for (let k = 0; k < 120; k++) frame(1);
    const end = sim.peek();
    expect(end.mission.failed).toBe(true);
    // NOBODY SEATED HER: the directory has no seat for her, the snapshot names no vessel, no change of vessel was told.
    expect(sim.directory.pilots.get('local')?.vesselId ?? null).toBeNull();
    expect(end.activeVesselId).toBeNull();
    expect(changes).toEqual([]);
    expect(end.appliedControls.throttle).toBe(0);
    // What is in view is what is left of the craft she left: its wreck, a vessel of the snapshot that nobody can fly.
    expect(end.followedVesselId).toBe(id);
    expect(end.vessels.find((v) => v.id === id)).toMatchObject({ controllable: false, parts: [] });
    // THE PARKED SHIP IS AS IT WAS: a passive row outside every island, on its conic, with no seat and no lever (as built
    // before, it was attended at full throttle from the tick the other craft was lost).
    expect(sim.directory.vessels.get('second')?.status).toBe('passive');
    expect(sim.universeHost.islandOfMember('second') ?? null).toBeNull();
    expect(end.vessels.find((v) => v.id === 'second')).toMatchObject({ tier: 'rails', thrust: 0 });
    expect(inconsistencies(sim)).toEqual([]);
    // No command reaches a craft from between ships, and there is no vessel to cycle from.
    expect(sim.commands.stage().ok).toBe(false);
    expect(sim.commands.cycleActiveVessel(1).ok).toBe(false);
    // She takes the parked ship herself (the map, My Ships): the seat is hers.
    expect(await sim.universe.attach('second')).toMatchObject({ ok: true, vesselId: 'second' });
    for (let k = 0; k < 240; k++) frame(0);
    const back = sim.peek();
    expect(back.activeVesselId).toBe('second');
    expect(back.followedVesselId).toBe('second');
    expect(back.vessels.some((v) => v.id === id)).toBe(false);
    expect(sim.directory.pilots.get('local')?.vesselId).toBe('second');
    expect(back.readouts.altitudeAsl).toBeGreaterThan(250_000);
    expect(changes).toHaveLength(1);
    expect(inconsistencies(sim)).toEqual([]);
    sim.dispose();
  });
});

describe('protocol 7 on a LocalSession: every ship record states liftoffTick; a universe of one makes no rejoin offer', () => {
  it('a pad start: null while the stack stands on its pad, the tick the clamps were released at from lift-off on (where the mission time counts from), kept for good', async () => {
    const sim = createLocalSession(live, 'lunar-direct', { terrain: flatTerrain(live, { earth: 21.62, moon: -1900 }) });
    await sim.ready;
    const id = sim.active!.id;
    const ship = () => sim.stores.ships.get().find((r) => r.vesselId === id)!;
    expect(ship()).toHaveProperty('liftoffTick', null);
    for (let k = 0; k < 60; k++) sim.step();
    expect(ship().liftoffTick).toBeNull();
    sim.commands.setSasEnabled(true);
    sim.setControls(controls({ throttle: 1 }));
    const asked = sim.tick;
    sim.commands.stage();
    for (let k = 0; k < 120 * 8; k++) sim.step();
    const s = sim.peek();
    expect(s.vessels.find((v) => v.id === id)!.situation).not.toBe('prelaunch');
    const said = ship().liftoffTick;
    expect(typeof said).toBe('number');
    expect(said!).toBeGreaterThanOrEqual(asked);
    expect(said!).toBeLessThan(sim.tick);
    // The mission time of the snapshot counts from that tick.
    expect((s.time.myTick - said!) / 120).toBeCloseTo(s.readouts.met, 1);
    for (let k = 0; k < 240; k++) sim.step();
    expect(ship().liftoffTick).toBe(said);
    // A universe of one is never behind a clock it left (U18): it offers no rejoin, and its one offer, after a refused jump, names no other clock.
    expect(sim.peek().time.offers.filter((o) => o.kind === 'rejoin')).toEqual([]);
    sim.dispose();
  });

  it('a craft that never stood on a pad states null, in orbit and after a seat change', async () => {
    const lib = { ...live, scenarios: { ...live.scenarios, 't-orbit': orbitScenario(live.scenarios['lunar-direct']!, 't-orbit', 'earth', 300_000, 300_000, CAPSULE) } };
    const sim = createLocalSession(lib, 't-orbit', { terrain: flatTerrain(lib, { earth: 21.62, moon: -1900 }) });
    await sim.ready;
    for (let k = 0; k < 240; k++) sim.step();
    const records = sim.stores.ships.get();
    expect(records).toHaveLength(1);
    expect(records[0]).toHaveProperty('liftoffTick', null);
    sim.dispose();
  });
});

describe('before ready: the calls that acted', () => {
  it('commands.addNode and the debug mutators throw the sentence of a session that is not started; the session then starts as the one nobody touched', async () => {
    const g = gatedFlat(live);
    g.close();
    const sim = createLocalSession(live, 'lunar-direct', { terrain: g.terrain });
    const tick0 = sim.tick;
    expect(() => sim.commands.addNode(sim.ut + 600)).toThrow(NOT_READY);
    expect(() => sim.debug.setUt(sim.ut + 10)).toThrow(NOT_READY);
    expect(() => sim.debug.setResource('nobody', 'x', 'LOX', 1)).toThrow(NOT_READY);
    expect(() => sim.debug.setVesselState('nobody', 'moon', { x: 2e6, y: 0, z: 0 }, { x: 0, y: 0, z: 0 })).toThrow(NOT_READY);
    expect(() => sim.commands.stage()).toThrow(NOT_READY);
    expect(sim.tick).toBe(tick0);
    expect(sim.cheatCounter).toBe(0);
    g.open();
    await sim.ready;
    const clean = createLocalSession(live, 'lunar-direct', { terrain: flatTerrain(live, { earth: 21.62, moon: -1900 }) });
    await clean.ready;
    expect(sim.tick).toBe(clean.tick);
    expect(sim.peek().nodes).toEqual([]);
    expect(sim.stateHash()).toBe(clean.stateHash());
    sim.dispose();
    clean.dispose();
  });
});

describe.skipIf(!hasTiles(FIRST, SECOND))('on a terrain budget of 1.9 away bodies', () => {
  let defs: DefLibrary;
  let pyramid: number;
  beforeAll(async () => {
    defs = await loadLibraryOver();
    const scout = await createTerrainProvider(defs, createFsTileSource(tilesRoot), { bodies: [FIRST], preload: [] });
    expect(await scout.loadBody(FIRST, 'body:scout')).toEqual({ ok: true });
    pyramid = scout.diagnostics().residency[FIRST]!.bytes;
  });

  function low(bodyId: string): { r: [number, number, number]; v: [number, number, number] } {
    const body = defs.bodies[bodyId]!;
    const radius = body.radius + 30_000;
    return { r: [radius, 0, 0], v: [0, 0.6 * Math.sqrt(body.mu / radius), 0] };
  }

  const scenarioAt = (id: string, bodyId: string): ScenarioDef => ({ ...defs.scenarios['lunar-direct']!, id, name: id, startUt: utOfTick(TICK0), start: { kind: 'state', bodyId, ...low(bodyId) }, stagesAlreadyFired: CAPSULE, target: null, milestones: [] });

  const provider = (): Promise<TerrainAuthority> => createTerrainProvider(defs, createFsTileSource(tilesRoot), { bodies: [FIRST, SECOND], preload: [], cacheBytes: Math.round(1.9 * pyramid) });

  async function settle(sim: LocalUniverseSession): Promise<void> {
    for (let p = sim.terrainPending(), n = 0; p !== null && sim.terrainRefusal() === null && n < 64; p = sim.terrainPending(), n++) await p;
  }

  it('CASE 6: two sessions in sequence at two away bodies: a session that was disposed keeps nothing, and the next one is ready; one that was not keeps its body, and the next is refused for it', async () => {
    const a = scenarioAt('t-first', FIRST);
    const b = scenarioAt('t-second', SECOND);
    const lib = { ...defs, scenarios: { ...defs.scenarios, [a.id]: a, [b.id]: b } };
    // The page's first flight, at the first away body: ready, flown a little, then replaced as the contract says.
    const terrain = await provider();
    const first = createSession(lib, a.id, { terrain });
    await first.ready;
    for (let k = 0; k < 8; k++) {
      await settle(first as LocalUniverseSession);
      first.step();
    }
    expect(terrain.loadedBodies()).toEqual([FIRST]);
    expect(terrain.holdings().length).toBeGreaterThan(0);
    first.dispose();
    expect(terrain.holdings()).toEqual([]);
    expect(terrain.loadedBodies()).toEqual([]);
    const next = createSession(lib, b.id, { terrain });
    let said: string | null = null;
    await next.ready.catch((e: Error) => (said = e.message));
    expect(said, 'a session that was disposed does not keep the next one from starting').toBeNull();
    expect(terrain.loadedBodies()).toEqual([SECOND]);
    for (let k = 0; k < 8; k++) {
      await settle(next as LocalUniverseSession);
      next.step();
    }
    next.dispose();
    expect(terrain.holdings()).toEqual([]);
    // THE CONTROL: without the dispose the first session keeps its body and the next one's ready is refused (the review's evidence).
    const other = await provider();
    const kept = createSession(lib, a.id, { terrain: other });
    await kept.ready;
    const refused = createSession(lib, b.id, { terrain: other });
    let why: string | null = null;
    await refused.ready.catch((e: Error) => (why = e.message));
    expect(why).toMatch(/Terrain memory is full/);
    refused.dispose();
    kept.dispose();
    expect(other.holdings()).toEqual([]);
  }, 300_000);

  it('addVessel() on a disposed session throws the sentence and takes no hold of the terrain authority (review 2, finding 5)', async () => {
    const terrain = await provider();
    const sc = scenarioAt('t-ended', FIRST);
    const sim = createLocalSession({ ...defs, scenarios: { ...defs.scenarios, [sc.id]: sc } }, sc.id, { terrain });
    await sim.ready;
    for (let k = 0; k < 8; k++) {
      await settle(sim);
      sim.step();
    }
    expect(terrain.holdings().length).toBeGreaterThan(0);
    sim.dispose();
    expect(terrain.holdings()).toEqual([]);
    // A craft low over the body: entered into a session that stands, its far set asks for the body at once.
    const body = defs.bodies[FIRST]!;
    const at = low(FIRST);
    const late = orbiter(defs, 'late', CAPSULE, body.mu, body.radius + 30_000);
    late.r = { x: at.r[0], y: at.r[1], z: at.r[2] };
    late.v = { x: at.v[0], y: at.v[1], z: at.v[2] };
    expect(() => sim.addVessel(late, FIRST)).toThrow(DISPOSED);
    expect(() => sim.form()).toThrow(DISPOSED);
    await new Promise((r) => setTimeout(r, 50));
    expect(terrain.holdings()).toEqual([]);
    expect(terrain.loadedBodies()).toEqual([]);
  }, 300_000);

  it('while the clock is held for a refused body: the debug mutators are refused and move nothing; a jump answers with the refusal', async () => {
    const terrain = await provider();
    const sc = scenarioAt('t-held', FIRST);
    const sim = createLocalSession({ ...defs, scenarios: { ...defs.scenarios, [sc.id]: sc } }, sc.id, { terrain });
    await sim.ready;
    const body = defs.bodies[SECOND]!;
    const at = low(SECOND);
    const second = orbiter(defs, 'second', CAPSULE, body.mu, body.radius + 30_000);
    second.r = { x: at.r[0], y: at.r[1], z: at.r[2] };
    second.v = { x: at.v[0], y: at.v[1], z: at.v[2] };
    sim.addVessel(second, SECOND);
    await settle(sim);
    expect(sim.held).toBe(true);
    const refusal = sim.terrainRefusal();
    expect(refusal).not.toBeNull();
    const sentence = refusalText(refusal!);
    const tick = sim.tick;
    const hash = sim.stateHash();
    const id = sim.active!.id;
    expect(() => sim.debug.setUt(sim.ut + 100)).toThrow(`debug.setUt: the clock is held (${sentence})`);
    expect(() => sim.debug.setVesselState(id, FIRST, { x: 4e6, y: 0, z: 0 }, { x: 0, y: 2000, z: 0 })).toThrow(/^debug\.setVesselState: the clock is held/);
    expect(() => sim.debug.setResource(id, 'x', 'LOX', 1)).toThrow(/^debug\.setResource: the clock is held/);
    expect(sim.tick).toBe(tick);
    expect(sim.cheatCounter).toBe(0);
    expect(sim.stateHash()).toBe(hash);
    // The jump's refusal is the sentence of the time strip on the same snapshot.
    expect(sim.commands.jump!({ tick: sim.tick + 1200 })).toEqual({ ok: false, reason: sentence });
    expect(sim.peek().time.limitedBy).toMatchObject({ kind: 'held', text: sentence });
    expect(sim.peek().warp.limitedBy).toBe(sentence);
    sim.dispose();
    expect(terrain.holdings()).toEqual([]);
  }, 300_000);
});
