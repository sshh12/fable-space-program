/**
 * `ready` WHEN THE SEAT IS STILL IN THE ISLAND'S QUEUE (builder 6; the page of labs/net that did not come up in
 * 3 of 10 loads behind latency). A seat taken in a craft that is already in flight is an input of its island,
 * stamped where the universe gave it. On a real clock the shard's slice now and then ends before that stamp
 * (the attach arrived just before the slice), and the island of that slice is the one the session is sent: the
 * seat is in its input queue, not yet among its seats, and nothing on the wire says "seated" afterwards. A
 * session that looked for the seat only in the island as it arrived never became ready; an app awaits `ready`
 * before its first frame, so nobody stepped the replica either.
 *
 * The harness's loop pumps on the control ticks, 33.3 ms apart, and never makes that slice; here one pump is
 * made AT THE INSTANT THE ATTACH REACHED THE UNIVERSE, as a real clock does. Reproduced on real timers in Node
 * (3 of 10 boots at 150 ms, 5 of 10 at 300 ms on dc4cbbe0) before it was made a case.
 */
import { describe, expect, it } from 'vitest';
import type { DefLibrary, ScenarioDef } from '@/core/contracts/defs';
import { stateBodyOf } from '../../net/client/harness/reversalRuns';
import { library, profileOf, World } from '../../net/client/harness/world';

/** The lab's landing: the lander 50 m above the ground of its body, at rest (the ground after eight seconds). */
function falling(defs: DefLibrary): DefLibrary {
  const base = defs.scenarios['qa-powered-descent']!;
  const bodyId = stateBodyOf(base);
  const s: ScenarioDef = { ...base, id: 'ready-fall', milestones: [], start: { kind: 'state', bodyId, r: [0, 0, defs.bodies[bodyId]!.radius + 50], v: [0, 0, 0], attitude: 'radialOut' } };
  return { ...defs, scenarios: { ...defs.scenarios, [s.id]: s } };
}

describe('ready: the seat that is still in the island queue when the island is sent', () => {
  it.each([
    ['the app makes no frame before `ready` (a page: it awaits `ready` first)', false],
    ['the app makes frames meanwhile (the bots of the suites)', true],
  ])('an island sent before its queue came to the seat: the session is ready within a round trip, seated, and one island was entered; %s', async (_what, frames) => {
    const world = await World.create({ scenario: 'ready-fall', defs: falling(await library()) });
    const bot = world.addBot('ann', profileOf('rtt150', 3));
    await world.run(20, () => bot.session.stores.link.get().state === 'online');
    expect(bot.session.stores.link.get().state).toBe('online');
    bot.hidden = !frames;
    // The lab's order: the craft is entered when the session is online, and the seat is asked for at once.
    const craft = await world.server.addScenarioCraft('ready-fall', 'ann', { name: 'Alpha', seated: false });
    let ready = false;
    void bot.session.ready.then(() => (ready = true));
    let seat: { ok: boolean } | null = null;
    void bot.session.universe.attach(craft.vesselId).then((r) => (seat = r));
    // To the instant the attach reaches the universe, a millisecond at a time; THE SLICE OF THAT INSTANT.
    for (let i = 0; i < 2000 && world.server.u.pilots.get('ann')?.vesselId !== craft.vesselId; i++) await world.run(0.001);
    expect(world.server.u.pilots.get('ann')?.vesselId).toBe(craft.vesselId);
    const seatedAt = world.scheduler.now();
    await world.server.pump();
    // (The case is the one meant: the island of that slice does not hold the seat yet.)
    const sent = world.server.host.islandOfMember(craft.vesselId)!.island;
    const queued = sent.seatOf('ann') === null;
    await world.run(3, () => ready);
    const text = `ready ${ready} ${(world.scheduler.now() - seatedAt).toFixed(0)} ms after the seat reached the universe; the island of the slice held the seat in its queue: ${queued}; islands entered ${bot.session.netStats().enters}`;
    console.log(text);
    expect(queued, text).toBe(true);
    expect(ready, text).toBe(true);
    expect(seat, text).toMatchObject({ ok: true });
    // One way of the wire, and the frame that brings the replica to the stamp.
    expect(world.scheduler.now() - seatedAt, text).toBeLessThan(300);
    expect(bot.session.netStats().enters, text).toBe(1);
    expect(bot.session.replica.island!.seatOf('ann')?.vesselId, text).toBe(craft.vesselId);
    // The first picture is of the craft, seated, as an app's first `peek` expects it.
    const first = bot.session.peek();
    expect(first.activeVesselId, text).toBe(craft.vesselId);
    expect(first.vessels.some((v) => v.id === craft.vesselId), text).toBe(true);
    // And the flight goes on as any: frames, the replica the server's island, nothing asked for again.
    bot.hidden = false;
    await world.run(2);
    world.finish();
    expect(bot.stats.resyncsAsked, text).toBe(0);
    expect(bot.stats.reversals, text).toBe(0);
    expect(bot.hashes.compared, text).toBeGreaterThan(20);
    expect(bot.hashes.different, text).toBe(0);
    bot.session.dispose();
  });
});
