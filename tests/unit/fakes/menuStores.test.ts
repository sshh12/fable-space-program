/**
 * The menu store fixture against the session contract (session.ts, the visible launch queue): the pads of the
 * site files, a seat after the acknowledgement delay, the queue's place and estimate, `cancelSpawn` of ANY
 * pending request (queued or not yet answered), LIVE stores that change every second (the menu's screens are
 * tested against stores that move), a spawn whose promise rejects, and rename and abandon with their effect.
 * The shell's spawn flow over this fixture: tests/unit/shell/spawnFlow.test.ts.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import type { DefLibrary } from '@/core/contracts/defs';
import { DEFAULT_UNIVERSE_RULES } from '@/core/contracts/net';
import type { SpawnRequest } from '@/core/contracts/session';
import { presentableVehicleIds } from '@/core/access/presentable';
import { padOf, padsOf } from '@/core/defs/sites';
import { createMenuFixture, menuShipsFixture } from '@/core/fakes/menuStores';
import { loadLibrary } from '../../../tools/sim/realWorld';

let defs: DefLibrary;
let request: SpawnRequest;
beforeAll(async () => {
  defs = await loadLibrary();
  const site = Object.values(defs.sites)[0]!;
  request = { vehicleId: Object.keys(defs.vehicles)[0]!, site: site.id, pad: padOf(site).id, slot: { kind: 'live' }, name: 'Test 1' };
});

const flush = (): Promise<void> => new Promise((r) => setTimeout(r, 0));

describe('the menu fixture', () => {
  it('states every pad of every site of the library, from the site files', () => {
    const f = createMenuFixture(defs, { padLoad: 'busy' });
    const pads = f.stores.pads.get();
    const expected = Object.values(defs.sites).reduce((n, s) => n + padsOf(s).length, 0);
    expect(pads).toHaveLength(expected);
    for (const p of pads) expect(padsOf(defs.sites[p.siteId]!).some((d) => d.id === p.padId && d.class === p.class)).toBe(true);
  });

  it('seats a spawn when a pad is free, after the acknowledgement delay', async () => {
    const f = createMenuFixture(defs, { padLoad: 'free', ackDelaySeconds: 5 });
    let result: unknown = null;
    void f.universe.spawn(request).then((r) => (result = r));
    f.advance(4);
    await flush();
    expect(result).toBeNull();
    expect(f.stores.launchQueue.get()).toBeNull();
    f.advance(1);
    await flush();
    expect(result).toMatchObject({ ok: true });
  });

  it('a full class queues: the place moves up, the estimate follows it, the request is seated after place 1', async () => {
    const f = createMenuFixture(defs, { padLoad: 'full', queueStart: 3, queueStepSeconds: 30 });
    let result: unknown = null;
    void f.universe.spawn(request).then((r) => (result = r));
    const first = f.stores.launchQueue.get()!;
    expect(first.position).toBe(3);
    expect(first.etaSeconds).toBe(90);
    expect(first.request).toEqual(request);
    expect(first.padClass).toBe(padOf(defs.sites[request.site]!, request.pad).class);
    f.advance(30);
    expect(f.stores.launchQueue.get()!.position).toBe(2);
    f.advance(60);
    await flush();
    expect(result).toMatchObject({ ok: true });
    expect(f.stores.launchQueue.get()).toBeNull();
  });

  it('cancelSpawn withdraws ANY pending request, queued or not yet answered; with nothing waiting it says so', async () => {
    const full = createMenuFixture(defs, { padLoad: 'full' });
    expect((await full.universe.cancelSpawn()).ok).toBe(false);
    const queued = full.universe.spawn(request);
    expect((await full.universe.cancelSpawn()).ok).toBe(true);
    expect((await queued).ok).toBe(false);
    expect(full.stores.launchQueue.get()).toBeNull();
    // Not queued, only not yet answered (a slow acknowledgement): the same command withdraws it.
    const slow = createMenuFixture(defs, { padLoad: 'free', ackDelaySeconds: 60 });
    const held = slow.universe.spawn(request);
    slow.advance(5);
    expect(slow.stores.launchQueue.get()).toBeNull();
    expect((await slow.universe.cancelSpawn()).ok).toBe(true);
    const answer = await held;
    expect(answer.ok).toBe(false);
    // The withdrawn request never answers a later one: the next spawn is seated on its own.
    const again = slow.universe.spawn({ ...request, name: 'Test 2' });
    slow.advance(61);
    expect(await again).toMatchObject({ ok: true });
    expect((await slow.universe.cancelSpawn()).ok).toBe(false);
  });

  it('a seat nobody flies to is held for the reservation hold of the rules, then rolled back and the session is told once', async () => {
    const hold = (defs.rules?.['default'] ?? DEFAULT_UNIVERSE_RULES).pads.reservationHold;
    const seatOf = async (f: ReturnType<typeof createMenuFixture>): Promise<string> => {
      const p = f.universe.spawn(request);
      f.advance(1);
      const r = await p;
      return r.ok ? r.vesselId : '';
    };
    const f = createMenuFixture(defs, { padLoad: 'free' });
    const told: string[] = [];
    f.onRolledBack((vesselId, name) => told.push(`${vesselId}:${name}`));
    const vessel = await seatOf(f);
    expect(f.heldSeat).toMatchObject({ vesselId: vessel, holdLeft: hold });
    f.advance(hold - 1);
    expect(told).toEqual([]);
    f.advance(2);
    expect(told).toEqual([`${vessel}:${request.name}`]);
    expect(f.heldSeat).toBeNull();
    f.advance(hold * 3);
    expect(told).toHaveLength(1);
    // A session that flew to its craft, and one that gave the seat up, are not rolled back.
    for (const end of ['arrived', 'detach'] as const) {
      const g = createMenuFixture(defs, { padLoad: 'free' });
      let rolled = 0;
      g.onRolledBack(() => rolled++);
      await seatOf(g);
      if (end === 'arrived') g.arrived();
      else await g.universe.detach();
      g.advance(hold * 2);
      expect(rolled, end).toBe(0);
    }
  });

  it('a spawn can fail outright: its promise rejects, and the next one is answered', async () => {
    const f = createMenuFixture(defs, { padLoad: 'free' });
    f.rejectNext('socket closed');
    await expect(f.universe.spawn(request)).rejects.toThrow('socket closed');
    const p = f.universe.spawn(request);
    f.advance(1);
    expect(await p).toMatchObject({ ok: true });
  });

  it('live stores change every second: presence, the link, the pads, the feed; and a queue estimate that grows as well as shrinks', () => {
    const f = createMenuFixture(defs, { padLoad: 'busy', live: true });
    const versions = (): number[] => [f.stores.presence.version, f.stores.link.version, f.stores.pads.version, f.stores.feed.version];
    const v0 = versions();
    const online0 = f.stores.presence.get().summary.online;
    const taken0 = f.stores.pads.get().filter((p) => p.state !== 'free').length;
    let onlineMoved = false;
    let takenMoved = false;
    for (let i = 0; i < 400; i++) {
      f.advance(1);
      if (f.stores.presence.get().summary.online !== online0) onlineMoved = true;
      if (f.stores.pads.get().filter((p) => p.state !== 'free').length !== taken0) takenMoved = true;
    }
    const v1 = versions();
    for (let i = 0; i < v0.length; i++) expect(v1[i]!, `store ${i}`).toBeGreaterThan(v0[i]!);
    expect(onlineMoved).toBe(true);
    expect(takenMoved).toBe(true);
    expect(f.stores.feed.get().length).toBeLessThanOrEqual(20);
    // With nothing live the fixture is at rest: no store moves.
    const rest = createMenuFixture(defs, { padLoad: 'busy' });
    const r0 = rest.stores.presence.version;
    rest.advance(30);
    expect(rest.stores.presence.version).toBe(r0);
    // The estimate of a live queue goes up at times, not only down.
    const q = createMenuFixture(defs, { padLoad: 'full', live: true, queueStart: 6, queueStepSeconds: 60 });
    void q.universe.spawn(request);
    let grew = false;
    let shrank = false;
    let last = q.stores.launchQueue.get()!.etaSeconds;
    for (let i = 0; i < 200 && q.stores.launchQueue.get(); i++) {
      q.advance(1);
      const e = q.stores.launchQueue.get();
      if (!e) break;
      if (e.etaSeconds > last + 0.5) grew = true;
      if (e.etaSeconds < last - 0.5) shrank = true;
      last = e.etaSeconds;
    }
    expect(grew).toBe(true);
    expect(shrank).toBe(true);
  });

  it('ships name a vehicle of the library that can be shown, and carry their expiry', () => {
    const ships = menuShipsFixture(defs, 1_800_000_000_000);
    expect(ships.length).toBeGreaterThan(0);
    const shown = presentableVehicleIds(defs);
    for (const s of ships) {
      // The ship names a vehicle of the library (its id among the library's ids: nothing is looked up).
      expect(Object.keys(defs.vehicles)).toContain(s.vehicleId);
      if (shown.length > 0) expect(shown).toContain(s.vehicleId);
      expect(defs.bodies[s.bodyId]).toBeDefined();
    }
  });

  it('rename and abandon change the ships store, and a refused command says why', async () => {
    const f = createMenuFixture(defs, { ships: menuShipsFixture(defs, 1_800_000_000_000) });
    const first = f.stores.ships.get()[0]!;
    expect(await f.universe.rename(first.craftId, '  Heron 5  ')).toEqual({ ok: true });
    expect(f.stores.ships.get()[0]!.name).toBe('Heron 5');
    expect((await f.universe.rename(first.craftId, '   ')).ok).toBe(false);
    f.failNextCommand('That name is taken.');
    expect(await f.universe.rename(first.craftId, 'Other')).toEqual({ ok: false, reason: 'That name is taken.' });
    expect(f.stores.ships.get()[0]!.name).toBe('Heron 5');
    const n = f.stores.ships.get().length;
    expect(await f.universe.abandon(first.craftId)).toEqual({ ok: true });
    expect(f.stores.ships.get()).toHaveLength(n - 1);
    expect((await f.universe.abandon(first.craftId)).ok).toBe(false);
  });
});
