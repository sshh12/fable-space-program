/**
 * A SEAT TAKEN WHILE THE CRAFT'S NEW ISLAND WAITS FOR ITS GROUND (review 1 of session-switch, finding 1; the
 * reviewer's case 12, `out/scratch/review-session-switch/cases/seat-on-held-island.test.ts`).
 *
 * One craft within reach of the ground of an away body: its island holds the body's terrain. The pilot leaves
 * the seat (the craft goes passive, its island is dissolved and lets go of the body, the far set asks for the
 * body again) and takes the seat again before that load is in. The directory gives the seat and opens an
 * island for it; the far set does not give the craft up while its body is out (src/sim/island/far.ts,
 * `FarSet.take`), so the island is empty.
 *
 * THE SESSION'S HALF (this package): no call of a frame throws; the clock is HELD and says why (`held`,
 * `time.limitedBy` of kind 'held' with a sentence that names the craft); the levers given meanwhile are
 * dropped; `attach` answers what is true (the seat is the pilot's); and once the craft is in its island the
 * pilot has it, with the levers of the next frame.
 * THE HOST'S HALF (src/universe, request universe-directory-18): the craft enters the island when its ground
 * is in. Until that is built the craft stays outside for good and the session stays held, saying so: the tests
 * that need the craft to ARRIVE carry the request's name and `it.fails`. They are the session's own
 * completion (`LocalUniverseSession.awaitCraft`), which gives the host its turn (`UniverseHost.settle`) at
 * every look at `held`: on the day the host moves the craft in there, the markers go.
 * Skipped without the baked tiles of the away body.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import type { DefLibrary, ScenarioDef } from '@/core/contracts/defs';
import type { TileSource } from '@/core/contracts/terrain';
import { utOfTick } from '@/sim/clock';
import { createLocalSession, type LocalUniverseSession } from '@/session';
import { createFsTileSource } from '@/terrain/fsTileSource';
import { createTerrainProvider, type TerrainAuthority } from '@/terrain/provider';
import { loadLibraryOver, tilesRoot } from '../../../tools/sim/realWorld';
import { TICK0 } from '../sim-island/helpers';
import { hasTiles } from '../sim-island/lazyGround';
import { controls } from './fixtures';
import { inconsistencies } from './helpers';

const CAPSULE = 7;
const BODY = 'mercury';
const PILOT = 'local';

describe.skipIf(!hasTiles(BODY))('the seat taken again on a craft whose island waits for the ground of an away body', () => {
  let defs: DefLibrary;
  beforeAll(async () => {
    defs = await loadLibraryOver();
  });

  /** The craft 30 km above the away body at 0.6 of the circular speed (its conic meets the ground: its island needs the body), sixteen steps into its flight. */
  async function scene(terrain: TerrainAuthority): Promise<LocalUniverseSession> {
    const body = defs.bodies[BODY]!;
    const radius = body.radius + 30_000;
    const sc: ScenarioDef = { ...defs.scenarios['lunar-direct']!, id: 't-low', name: 't-low', startUt: utOfTick(TICK0), start: { kind: 'state', bodyId: BODY, r: [radius, 0, 0], v: [0, 0.6 * Math.sqrt(body.mu / radius), 0] }, stagesAlreadyFired: CAPSULE, target: null, milestones: [] };
    const sim = createLocalSession({ ...defs, scenarios: { ...defs.scenarios, [sc.id]: sc } }, sc.id, { terrain });
    await sim.ready;
    for (let k = 0; k < 16; k++) {
      await settle(sim);
      sim.step();
    }
    return sim;
  }

  const settle = async (sim: LocalUniverseSession): Promise<void> => {
    for (let p = sim.terrainPending(), n = 0; p !== null && sim.terrainRefusal() === null && n < 64; p = sim.terrainPending(), n++) await p;
  };

  /** One frame of the app's loop with the given levers; what it threw, as sentences (empty = nothing). */
  function frame(sim: LocalUniverseSession, throttle = 0): string[] {
    const out: string[] = [];
    for (const [name, fn] of [
      ['setControls', () => sim.setControls(controls({ throttle }))],
      ['advance', () => sim.advance(1 / 60)],
      ['snapshot', () => sim.snapshot()],
    ] as const) {
      try {
        fn();
      } catch (e) {
        out.push(`${name} THROWS ${(e as Error).constructor.name}: ${(e as Error).message}`);
      }
    }
    return out;
  }

  /** Tiles that wait for `open()` from the moment `close()` was called. */
  function gatedSource(): { source: TileSource; close(): void; open(): void } {
    const fsSource = createFsTileSource(tilesRoot);
    let gate: Promise<void> = Promise.resolve();
    let release: () => void = () => undefined;
    return {
      source: {
        manifest: (tileset: string) => fsSource.manifest(tileset),
        tile: async (tileset: string, layer: string, key: Parameters<TileSource['tile']>[2]) => {
          await gate;
          return fsSource.tile(tileset, layer, key);
        },
        file: async (tileset: string, rel: string) => {
          await gate;
          return fsSource.file(tileset, rel);
        },
      },
      close: () => {
        gate = new Promise<void>((r) => (release = r));
      },
      open: () => release(),
    };
  }

  it('while the body is out: no frame throws, the clock is held and names the craft, the levers are dropped, attach says the seat is taken', async () => {
    const tiles = gatedSource();
    const terrain = await createTerrainProvider(defs, tiles.source, { bodies: [BODY], preload: [] });
    const sim = await scene(terrain);
    const id = sim.active.id;
    const name = sim.active.name;
    tiles.close();
    expect(await sim.universe.detach()).toEqual({ ok: true });
    // (Without a seat the snapshot names no vessel and the levers do nothing; the craft is where it was.)
    expect(frame(sim, 1)).toEqual([]);
    const attached = await sim.universe.attach(id);
    expect(attached).toEqual({ ok: true, vesselId: id, clockId: sim.directory.live.id });
    expect(sim.directory.pilots.get(PILOT)?.vesselId).toBe(id);
    const tick = sim.tick;
    const hash = sim.stateHash();
    const thrown: string[] = [];
    for (let k = 0; k < 30; k++) thrown.push(...frame(sim, 1));
    expect(thrown).toEqual([]);
    // The clock stands, and says why, in the snapshot's time strip and to a headless caller.
    expect(sim.held).toBe(true);
    expect(sim.tick).toBe(tick);
    expect(sim.stateHash()).toBe(hash);
    const s = sim.peek();
    expect(s.activeVesselId).toBe(id);
    expect(s.time.limitedBy?.kind).toBe('held');
    expect(s.time.limitedBy?.text).toBe(`${name} is waiting for the ground of ${defs.bodies[BODY]!.name}: its seat is taken, and it can be flown when the ground is in`);
    expect(s.warp.maxIndex).toBe(0);
    expect(s.vessels.find((v) => v.id === id)).toBeDefined();
    // The commands of the seat are refused, a jump with the clock's own sentence; nothing is latched anywhere.
    expect(sim.commands.stage().ok).toBe(false);
    expect(sim.commands.setSasEnabled(true).ok).toBe(false);
    expect(sim.commands.jump!({ tick: sim.tick + 1200 })).toEqual({ ok: false, reason: s.time.limitedBy!.text });
    expect(sim.island.seatOf(PILOT)).toBeNull();
    expect(sim.stateHash()).toBe(hash);
    // The pilot may leave the seat that waits, and is then where a pilot without a seat is.
    expect(await sim.universe.detach()).toEqual({ ok: true });
    expect(frame(sim, 1)).toEqual([]);
    expect(sim.peek().time.limitedBy?.text ?? '').not.toContain('its seat is taken');
    tiles.open();
    await settle(sim);
    expect(sim.held).toBe(false);
    // With the ground in memory the seat is a seat at once (the reviewer's case ii): the levers reach the craft.
    expect((await sim.universe.attach(id)).ok).toBe(true);
    const after: string[] = [];
    for (let k = 0; k < 60; k++) {
      after.push(...frame(sim, 1));
      await settle(sim);
    }
    expect(after).toEqual([]);
    expect(sim.island.seatOf(PILOT)?.controls.throttle).toBe(1);
    expect(sim.tick).toBeGreaterThan(tick);
    expect(inconsistencies(sim)).toEqual([]);
    sim.dispose();
  }, 240_000);

  it('after the body is in, while the craft is still outside its island: no frame throws and the session does not pretend to fly it', async () => {
    const terrain = await createTerrainProvider(defs, createFsTileSource(tilesRoot), { bodies: [BODY], preload: [] });
    const sim = await scene(terrain);
    const id = sim.active.id;
    await sim.universe.detach();
    expect((await sim.universe.attach(id)).ok).toBe(true);
    const thrown: string[] = [];
    for (let k = 0; k < 3; k++) thrown.push(...frame(sim, 1));
    await settle(sim);
    for (let k = 0; k < 120; k++) {
      thrown.push(...frame(sim, 1));
      if (k % 30 === 0) await settle(sim);
    }
    expect(thrown).toEqual([]);
    // Either the craft is in its island and flown with the levers given, or the clock is held and says that it waits: never a seat nobody sits in on a clock that runs.
    const seat = sim.island.seatOf(PILOT);
    if (seat === null) {
      expect(sim.held).toBe(true);
      expect(sim.peek().time.limitedBy).toMatchObject({ kind: 'held' });
      expect(sim.peek().time.limitedBy!.text).toContain('is waiting for the ground of');
    } else {
      expect(sim.held).toBe(false);
      expect(seat.controls.throttle).toBe(1);
    }
    sim.dispose();
  }, 240_000);

  // REQUEST universe-directory-18: the host moves the craft into the island of its seat once its ground is in
  // (`UniverseHost.moveIn` returns when the far set will not give the vessel up, and nothing moves it in
  // later). The session's side is built and waits for it; when the host's commit is in, this test passes and
  // the marker goes.
  it.fails('REQUEST universe-directory-18: when the ground is in, the craft enters its island and the pilot has it (the levers of the next frame, the directory and the host consistent)', async () => {
    const tiles = gatedSource();
    const terrain = await createTerrainProvider(defs, tiles.source, { bodies: [BODY], preload: [] });
    const sim = await scene(terrain);
    const id = sim.active.id;
    tiles.close();
    await sim.universe.detach();
    expect((await sim.universe.attach(id)).ok).toBe(true);
    for (let k = 0; k < 30; k++) expect(frame(sim, 1)).toEqual([]);
    expect(sim.held).toBe(true);
    const tick = sim.tick;
    tiles.open();
    await settle(sim);
    for (let k = 0; k < 120; k++) {
      expect(frame(sim, 1)).toEqual([]);
      if (k % 30 === 0) await settle(sim);
    }
    try {
      expect(sim.held).toBe(false);
      expect(sim.island.member(id)).toBeTruthy();
      expect(sim.island.seatOf(PILOT)?.controls.throttle).toBe(1);
      expect(sim.tick).toBeGreaterThan(tick);
      expect(sim.peek().vessels.find((v) => v.id === id)?.tier).toBe('full');
      expect(inconsistencies(sim)).toEqual([]);
    } finally {
      sim.dispose();
    }
  }, 240_000);
});
