/**
 * ABOVE THE PHYSICS WARP THE SESSION GIVES NO INPUT (docs/ARCHITECTURE.md 6.1: "only an attended vessel above 4x
 * is held by the directory; its island is materialised when the rate request drops to 4x or below, before any
 * control input is accepted"; U7). Found by the entry over the wire (tests/net/client/flights.test.ts): the
 * server answers a seat command there "Not aboard a vessel in flight" and drops a lever sample without a word,
 * and a replica that had applied both was not the craft the cruise ended with.
 *
 * What is held here: a seat command is refused by the session itself, with the reason; no lever sample leaves;
 * a LIVE lever ends the warp as a `LocalSession`'s does and goes out when the craft is in an island again; the
 * island the cruise ends with is where the craft was drawn (no correction beyond tolerance, no lever lost).
 * And the failing case of request universe-directory-17, item 1: a command given in the control tick of the
 * warp request is answered "applied" and is not in the craft the cruise ends with.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { NEUTRAL_CONTROLS } from '@/core/contracts/controls';
import { MAX_PHYSICS_WARP_INDEX, WARP_LEVELS, type DefLibrary, type ScenarioDef } from '@/core/contracts/defs';
import type { CommandResult } from '@/core/contracts/controls';
import { TOLERANCE } from '@/client/net/replica';
import { library, profileOf, World, type Bot } from '../../net/client/harness/world';

let defs: DefLibrary;
const PHYSICS = WARP_LEVELS[MAX_PHYSICS_WARP_INDEX]!;

beforeAll(async () => {
  const base = await library();
  const scenario: ScenarioDef = { ...base.scenarios['qa-leo']!, id: 'net-leo', milestones: [] };
  defs = { ...base, scenarios: { ...base.scenarios, [scenario.id]: scenario } };
});

async function inOrbit(): Promise<{ world: World; bot: Bot; vesselId: string }> {
  const world = await World.create({ scenario: 'net-leo', defs });
  const craft = await world.server.addScenarioCraft('net-leo', 'ann', { seated: false });
  const bot = world.addBot('ann', profileOf('rtt150', 5));
  await world.seat(bot, craft.vesselId);
  await world.run(1);
  return { world, bot, vesselId: craft.vesselId };
}

/** The craft as the server holds it in an island (null while it cruises on the directory's rails). */
function serverVessel(world: World, vesselId: string) {
  return world.server.host.islandOfMember(vesselId)?.island.member(vesselId)?.vessel ?? null;
}

describe('a cruise above the physics warp at 150 ms', () => {
  it('no input is given while the craft is no island\'s: a command is refused here, no lever leaves, a live lever ends the warp and goes out in the island, and the island of the cruise\'s end is where the craft was drawn', async () => {
    const { world, bot, vesselId } = await inOrbit();
    const s = bot.session;
    expect(s.commands.setWarpLevel(MAX_PHYSICS_WARP_INDEX + 2)).toMatchObject({ ok: true, pending: true });
    // From the request on: its answer is a round trip away, and the server stops taking inputs when it applies it.
    const early = s.commands.setSasEnabled(true) as CommandResult;
    expect(early.ok).toBe(false);
    expect(early.ok ? '' : early.reason).toContain(`${PHYSICS}x`);
    await world.run(1);
    expect(s.peek().time!.rate).toBeGreaterThan(PHYSICS);
    expect(serverVessel(world, vesselId)).toBeNull();
    const applied = world.server.inputsApplied;
    const requests = world.server.timeRequests;
    for (const refused of [s.commands.stage(), s.commands.toggleLegs(), s.commands.setRcsEnabled(true), s.commands.setSasMode('prograde')]) expect(refused.ok).toBe(false);
    // A lever that is not live changes nothing; a live one asks for 1x, once.
    s.setControls({ ...NEUTRAL_CONTROLS, translate: { ...NEUTRAL_CONTROLS.translate } });
    await world.run(0.2);
    expect(world.server.timeRequests).toBe(requests);
    s.setControls({ ...NEUTRAL_CONTROLS, roll: 1, translate: { ...NEUTRAL_CONTROLS.translate } });
    await world.run(1.5);
    expect(world.server.timeRequests).toBe(requests + 1);
    expect(s.peek().time!.rate).toBe(1);
    // The lever went out when the craft was in an island again, and the server holds it.
    const island = world.server.host.islandOfMember(vesselId)!.island;
    expect(island.seatOf('ann')!.controls.roll).toBe(1);
    expect(world.server.inputsApplied).toBe(applied + 1);
    // The command is taken again, and what the session shows is what the server holds.
    expect(s.commands.setSasEnabled(true).ok).toBe(true);
    await world.run(1);
    expect(serverVessel(world, vesselId)!.sas.enabled).toBe(true);
    expect(s.peek().readouts.sasEnabled).toBe(true);
    world.finish();
    const stats = bot.stats;
    expect(stats.inputsLost).toBe(0);
    expect(stats.reversals).toBe(0);
    expect(stats.resyncsAsked).toBe(0);
    expect(s.correctionLog.filter((c) => c.size > TOLERANCE.position)).toEqual([]);
    // (The stop: the island was entered at the tick the display was held at, or after it.)
    expect(stats.enters).toBe(2);
    s.stop();
  }, 120_000);

  it('what the session shows of a command given in the control tick of the warp request is what the craft of the cruise\'s end has', async () => {
    const { world, bot, vesselId } = await inOrbit();
    const s = bot.session;
    expect(serverVessel(world, vesselId)!.sas.enabled).toBe(false);
    expect(s.commands.setSasEnabled(true).ok).toBe(true);
    s.commands.setWarpLevel(MAX_PHYSICS_WARP_INDEX + 2);
    await world.run(1.5);
    expect(s.peek().time!.rate).toBeGreaterThan(PHYSICS);
    const shown = s.peek().readouts.sasEnabled;
    s.commands.setWarpLevel(0);
    await world.run(1.5);
    expect(s.peek().time!.rate).toBe(1);
    expect(shown).toBe(serverVessel(world, vesselId)!.sas.enabled);
    expect(s.peek().readouts.sasEnabled).toBe(shown);
    expect(s.correctionLog.filter((c) => c.size > TOLERANCE.position)).toEqual([]);
    s.stop();
  }, 120_000);

  it.fails('REQUEST universe-directory-17, item 1 (red today): a command the server answered "applied" is in the craft the cruise ends with', async () => {
    const { world, bot, vesselId } = await inOrbit();
    const s = bot.session;
    const results: { ok: boolean; appliedTick: number | null }[] = [];
    bot.onFrame = (snapshot) => {
      for (const e of snapshot.events) if (e.type === 'commandResult') results.push({ ok: e.ok, appliedTick: e.appliedTick });
    };
    s.commands.setSasEnabled(true);
    s.commands.setWarpLevel(MAX_PHYSICS_WARP_INDEX + 2);
    await world.run(1.5);
    // (Both were answered: the command "ok, applied at its stamp", then the rate.)
    expect(results.filter((r) => r.ok).length).toBeGreaterThanOrEqual(2);
    s.commands.setWarpLevel(0);
    await world.run(1.5);
    expect(serverVessel(world, vesselId)!.sas.enabled).toBe(true);
    s.stop();
  }, 120_000);
});
