/**
 * A SESSION THAT ENDS LETS GO OF WHAT IT HELD (`NetSession.dispose`, the contract's `FlightSession.dispose`; the
 * independent review of the session switch: "a replaced session keeps its terrain holds and the next one's
 * `ready` is refused").
 *
 * Two `NetSession`s in sequence over ONE terrain provider whose budget is ONE lazily served body. The first
 * stands on the ground of one body and holds it; the second starts on the ground of another. Without the
 * first's `dispose` the second's ground is refused and its clock stands held; with it, every slot of the
 * first is released, the second is ready and flies. And what a disposed session answers.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { NEUTRAL_CONTROLS } from '@/core/contracts/controls';
import type { DefLibrary, ScenarioDef } from '@/core/contracts/defs';
import type { TerrainLoadResult, TerrainProvider } from '@/core/contracts/terrain';
import { flatTerrain } from '../session/fixtures';
import { library, profileOf, World, type Bot } from '../../net/client/harness/world';

let defs: DefLibrary;
/** Two start situations on the ground of two different bodies (taken from the scenarios: no body is named here). */
let first = '';
let second = '';

beforeAll(async () => {
  const base = await library();
  // (A craft landed away, and a craft on a pad: `flight` holds that the two stand on different bodies.)
  const a = Object.values(base.scenarios).find((s) => s.start.kind === 'landed')!;
  const b = Object.values(base.scenarios).find((s) => s.start.kind === 'pad')!;
  const strip = (s: ScenarioDef, id: string): ScenarioDef => ({ ...s, id, milestones: [] });
  first = 'dispose-first';
  second = 'dispose-second';
  defs = { ...base, scenarios: { ...base.scenarios, [first]: strip(a, first), [second]: strip(b, second) } };
});

/** The suites' flat ground behind an authority that holds at most ONE body at a time, by slot. */
function oneBodyBudget(library: DefLibrary): TerrainProvider & { slots: Map<string, string>; refusals: number } {
  const slots = new Map<string, string>();
  const state = { refusals: 0 };
  const load = (bodyId: string, slot: string): Promise<TerrainLoadResult> => {
    const others = new Set<string>();
    for (const [name, body] of slots) if (name !== slot) others.add(body);
    if (!others.has(bodyId) && others.size >= 1) {
      state.refusals++;
      const held = [...others].map((id) => ({ bodyId: id, bytes: 1, slots: [...slots].filter(([, body]) => body === id).map(([name]) => name).sort() }));
      return Promise.resolve({ ok: false, reason: 'overBudget', bodyId, slot, neededBytes: 1, budgetBytes: 1, usedBytes: 1, evictableBytes: 0, held });
    }
    slots.set(slot, bodyId);
    return Promise.resolve({ ok: true });
  };
  return {
    ...flatTerrain(library),
    slots,
    get refusals() {
      return state.refusals;
    },
    bodyLoaded: (bodyId: string): boolean => [...slots.values()].includes(bodyId),
    loadBody: (bodyId, slot) => load(bodyId, slot),
    loadDisc: (bodyId, _dir, _radius, slot) => load(bodyId, slot),
    release: (slot: string): void => void slots.delete(slot),
  };
}

async function flight(disposeFirst: boolean): Promise<{ terrain: ReturnType<typeof oneBodyBudget>; one: Bot; two: Bot; heldByFirst: number; afterFirst: number }> {
  const world = await World.create({ scenario: first, defs });
  const terrain = oneBodyBudget(defs);
  world.clientTerrain = () => terrain;
  const a = await world.server.addScenarioCraft(first, 'ann');
  const b = await world.server.addScenarioCraft(second, 'bob');
  expect(a.bodyId).not.toBe(b.bodyId);
  const one = world.addBot('ann', profileOf('rtt50', 3));
  await world.seat(one, a.vesselId);
  await world.run(1);
  const heldByFirst = terrain.slots.size;
  // (Disposed; or only replaced, as an app that forgot it would: nobody runs its frames any more.)
  if (disposeFirst) one.session.dispose();
  world.bots.splice(world.bots.indexOf(one), 1);
  const afterFirst = terrain.slots.size;
  const two = world.addBot('bob', profileOf('rtt50', 4));
  await world.seat(two, b.vesselId);
  await world.run(1);
  return { terrain, one, two, heldByFirst, afterFirst };
}

describe('NetSession.dispose', () => {
  it('lets go of every terrain hold: the next session over the same provider, with a budget of one body, is ready and not held', async () => {
    const f = await flight(true);
    expect(f.heldByFirst).toBeGreaterThan(0);
    expect(f.afterFirst).toBe(0);
    expect(f.terrain.refusals).toBe(0);
    expect(f.two.session.held).toBe(false);
    expect(f.two.session.terrainRefusal()).toBeNull();
    expect(f.two.session.peek().time!.rate).toBe(1);
    expect(f.two.frames).toBeGreaterThan(30);
    f.two.session.dispose();
    expect(f.terrain.slots.size).toBe(0);
  }, 120_000);

  it('the case it is for: a session that was replaced and not disposed keeps its holds, and the next one is refused its ground and stands held', async () => {
    const f = await flight(false);
    expect(f.afterFirst).toBeGreaterThan(0);
    expect(f.terrain.refusals).toBeGreaterThan(0);
    expect(f.two.session.held).toBe(true);
    expect(f.two.session.terrainRefusal()).not.toBeNull();
    f.one.session.dispose();
    f.two.session.dispose();
    expect(f.terrain.slots.size).toBe(0);
  }, 120_000);

  it('is idempotent, and afterwards every call throws the one sentence while the measurements can still be read', async () => {
    const f = await flight(true);
    const s = f.one.session;
    s.dispose();
    const sentence = 'the session was disposed';
    expect(() => s.snapshot()).toThrow(sentence);
    expect(() => s.peek()).toThrow(sentence);
    expect(() => s.advance(1 / 60)).toThrow(sentence);
    expect(() => s.setControls({ ...NEUTRAL_CONTROLS, translate: { ...NEUTRAL_CONTROLS.translate } })).toThrow(sentence);
    expect(() => s.commands.stage()).toThrow(sentence);
    expect(() => s.commands.setWarpLevel(1)).toThrow(sentence);
    expect(() => s.commands.setSasEnabled(true)).toThrow(sentence);
    expect(() => s.universe.detach()).toThrow(sentence);
    expect(() => s.universe.attach('x')).toThrow(sentence);
    expect(s.netStats().enters).toBe(1);
    expect(s.stores.link.get().state).not.toBe('online');
    f.two.session.dispose();
  }, 120_000);

  it('answers whoever waits for a seat that the session ended', async () => {
    const world = await World.create({ scenario: first, defs });
    const bot = world.addBot('ann', profileOf('rtt50', 3));
    await world.run(1);
    let answer: { ok: boolean; reason?: string } | null = null;
    void bot.session.universe.attach('no-such-vessel').then((r) => (answer = r.ok ? { ok: true } : { ok: false, reason: r.reason }));
    bot.session.dispose();
    await Promise.resolve();
    expect(answer).toEqual({ ok: false, reason: 'The session was disposed' });
  }, 120_000);
});
