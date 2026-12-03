/**
 * A LEVER THE GATEWAY DROPPED (the hand-off's point 10; requests `docs/requests/server-persistence-3.md` and
 * `docs/requests/universe-directory-15.md`, of which the last two tests here are the failing cases).
 *
 * The gateway drops a lever sample it cannot place (a stamp beyond clock(up) + the round-trip allowance) and
 * says nothing. The pilot's throttle went up here and nowhere else; the stage command a second later is
 * applied by both. The client's engines light (its replica holds the throttle open), the server's do not; the
 * server holds the craft at rest on its pad, AND A KEY STATES STEPPED MEMBERS ONLY: nothing the server sends
 * says that what the client draws is not there.
 *
 * WHAT THE CLIENT DOES MEANWHILE, and what a player sees: for two seconds and a round trip after the lever
 * was sent the client flies alone. On this stack the clamps hold through that time, so the craft is not drawn
 * away from the server's; the nine engines are drawn lit, and shown as ignitions that the server never makes:
 * NINE REVERSALS, the only way known to make one (the zero-reversal line's flights do not lose a sample).
 * Then the sample is taken for lost, the replica is the server's island again (engines dark), and the levers
 * are stated again and applied.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import type { ControlInputs } from '@/core/contracts/controls';
import { v3 } from '@/core/math/vec3';
import { profileOf, World, type Bot } from '../../net/client/harness/world';

const levers = (throttle: number): ControlInputs => ({ pitch: 0, yaw: 0, roll: 0, translate: { x: 0, y: 0, z: 0 }, throttle });

let world: World;
let bot: Bot;
let vesselId = '';
/** Per frame: the scheduler's time, how far above the server's craft the client drew its own, m, and the thrust of the two, N. */
const frames: { atMs: number; above: number; thrust: number; serverThrust: number }[] = [];
let sentAtMs = 0;
let stagedAtMs = 0;
let lostAtMs: number | null = null;
let keysOfTheCraftWhileAlone = 0;
let keysWhileAlone = 0;
let ignitionsShown = 0;
let summary = '';

beforeAll(async () => {
  world = await World.create({ scenario: 'lunar-direct' });
  const craft = await world.server.addScenarioCraft('lunar-direct', 'ann');
  vesselId = craft.vesselId;
  bot = world.addBot('ann', profileOf('rtt150', 7));
  await world.seat(bot, vesselId);
  // The throttle goes up at the first control tick (THAT SAMPLE IS DROPPED), the stage command a second later.
  world.server.dropLevers = 1;
  let k = 0;
  bot.pilot = (_s, commands) => {
    k++;
    if (k === 1) sentAtMs = world.scheduler.now();
    if (k === 30) {
      commands.stage();
      stagedAtMs = world.scheduler.now();
    }
    return levers(1);
  };
  let keyCursor = world.server.keysSent.length;
  bot.onFrame = (snap, session) => {
    const mine = session.replica.island?.member(vesselId);
    const theirs = world.server.host.islandOfMember(vesselId)?.island;
    const a = mine ? session.replica.island!.stateOf(vesselId) : null;
    const b = theirs?.stateOf(vesselId);
    if (mine && theirs && a && b) frames.push({ atMs: world.scheduler.now(), above: v3.len(a.r) - v3.len(b.r), thrust: mine.vessel.thrust, serverThrust: theirs.member(vesselId)!.vessel.thrust });
    for (const e of snap.events) if (e.type === 'engineIgnition') ignitionsShown++;
    if (lostAtMs === null && session.netStats().inputsLost > 0) lostAtMs = world.scheduler.now();
    // The keys the server sent while the client flew alone.
    if (stagedAtMs > 0 && lostAtMs === null) {
      for (; keyCursor < world.server.keysSent.length; keyCursor++) {
        keysWhileAlone++;
        if (world.server.keysSent[keyCursor]!.vesselIds.includes(vesselId)) keysOfTheCraftWhileAlone++;
      }
    } else keyCursor = world.server.keysSent.length;
  };
  await world.run(12);
  world.finish();
  const stats = bot.stats;
  const alone = frames.filter((f) => f.atMs >= stagedAtMs && (lostAtMs === null || f.atMs < lostAtMs));
  const last = frames[frames.length - 1]!;
  summary = `the sample ${world.server.leversDropped.join(', ')} was dropped; sent at ${sentAtMs.toFixed(0)} ms, the stage command at ${stagedAtMs.toFixed(0)} ms, taken for lost at ${lostAtMs?.toFixed(0)} ms (${lostAtMs === null ? 'never' : `${((lostAtMs - sentAtMs) / 1000).toFixed(2)} s after it was sent`}); meanwhile the client drew its engines at up to ${(Math.max(0, ...alone.map((f) => f.thrust)) / 1e6).toFixed(1)} MN (the server's: ${(Math.max(0, ...alone.map((f) => f.serverThrust)) / 1e6).toFixed(1)} MN) and its craft at most ${Math.max(0, ...alone.map((f) => Math.abs(f.above))).toFixed(3)} m from the server's; ${ignitionsShown} ignitions shown; the server sent ${keysWhileAlone} keys in that time, ${keysOfTheCraftWhileAlone} stated the craft; ${stats.inputsLost} lever taken for lost, ${stats.corrections.count} corrections (max ${stats.corrections.maxSize.toFixed(3)} m), ${stats.resyncsAsked} resyncs; at the end: client thrust ${(last.thrust / 1e6).toFixed(1)} MN, server ${(last.serverThrust / 1e6).toFixed(1)} MN, the craft drawn ${Math.abs(last.above).toExponential(1)} m from the server's, the server's seat at throttle ${world.server.host.islandOfMember(vesselId)!.island.seatOf('ann')!.controls.throttle}; reversals ${stats.reversals}`;
  console.log(summary);
}, 120_000);

describe('a lever sample the gateway dropped without a word', () => {
  it('for two seconds and a round trip the client flies on a lever the server does not hold: its engines are lit, the server\'s are not', () => {
    expect(world.server.leversDropped.length, summary).toBe(1);
    expect(lostAtMs, summary).not.toBeNull();
    expect(lostAtMs! - sentAtMs, summary).toBeGreaterThan(2100);
    expect(lostAtMs! - sentAtMs, summary).toBeLessThan(2400);
    const alone = frames.filter((f) => f.atMs >= stagedAtMs + 500 && f.atMs < lostAtMs!);
    expect(alone.length, summary).toBeGreaterThan(30);
    expect(Math.max(...alone.map((f) => f.thrust)), summary).toBeGreaterThan(1e6);
    expect(Math.max(...alone.map((f) => f.serverThrust)), summary).toBe(0);
  });

  it('then the sample is taken for lost: the replica is the server island again, and the levers are stated again and applied', () => {
    const stats = bot.stats;
    expect(stats.inputsLost, summary).toBe(1);
    expect(stats.resyncsAsked, summary).toBe(0);
    const last = frames[frames.length - 1]!;
    expect(last.thrust, summary).toBe(last.serverThrust);
    expect(Math.abs(last.above), summary).toBeLessThan(1e-6);
    // The server holds the throttle the pilot holds.
    expect(world.server.host.islandOfMember(vesselId)!.island.seatOf('ann')!.controls.throttle, summary).toBe(1);
    // The control ticks of the last five seconds are the server's to the bit (those of the time alone were not).
    expect(bot.hashes.compared, summary).toBeGreaterThan(100);
    expect(bot.hashes.different, summary).toBeLessThan(bot.hashes.compared / 2);
  });

  it.fails('REQUEST server-persistence-3 (red today): the gateway says what it dropped, and nothing is shown that the server never made', () => {
    // Today: the ignitions of the client's own engines were shown and never confirmed.
    expect(bot.stats.reversals, summary).toBe(0);
  });

  it.fails('REQUEST universe-directory-15 (red today): a key states the craft the server holds at rest under its pilot', () => {
    expect(keysWhileAlone, summary).toBeGreaterThan(0);
    expect(keysOfTheCraftWhileAlone, summary).toBeGreaterThan(0);
  });
});
