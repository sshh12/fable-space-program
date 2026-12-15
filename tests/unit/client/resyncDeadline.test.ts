/**
 * A NEED OF THE ISLAND IS ASKED UNTIL IT IS ANSWERED (review 2 of netcode-client, finding 3; the lead's ruling 2 of request
 * netcode-client-17). The reviewer's probe (out/scratch/netcode-client-review-2/probes/resyncDrop.test.ts), taken into the
 * suite: one pilot coasting in `qa-leo` behind 50 ms, on the harness's server or the product's shard rig (`NET_SERVER=rig`).
 *
 * WHAT WENT WRONG (e8d0ce16, and the probe on 1e1813f6): the gateway admits a `resync` through the account's SEAT window (two a
 * second, src/net/session/server.ts) and answers a dropped one with a `rateLimited` that names no request; the session marked
 * itself waiting when it asked and let the mark go ONLY when an island entered. The third need inside one second was dropped
 * by the window, no island came, and from then on every need was dropped uncounted - the hidden tab's too: the session was
 * deaf to its own replica for good, the link 'online'.
 *
 * WHAT IS HELD: THREE NEEDS INSIDE ONE SECOND, then three more apart, then A PAGE STALL OF 5 s (the session's own hidden-tab
 * need), then A NEED WHILE THE LINK IS DOWN: every need is answered by an island that enters after it; the requests stay
 * inside the window's rate (at most two in any second of the run); nothing stands at the end; the replica is the server's
 * (`Bot.hashes.different` 0).
 */
import { describe, expect, it } from 'vitest';
import type { InProcessServer } from '../../net/client/harness/server';
import { makeShardRig } from '../../net/client/harness/shard';
import { library, profileOf, World, type WorldServer } from '../../net/client/harness/world';

const ON_RIG = process.env['NET_SERVER'] === 'rig';

describe(`a need of the island is asked until it is answered (${ON_RIG ? 'the shard rig' : 'the harness'}, ${process.env['NET_CONTACT'] ?? 'the default stream'})`, () => {
  it('three needs inside a second, three more, a page stall of 5 s and a need while the link is down: every one answered by an island that enters after it, the requests within the seat window, nothing left standing, the replica the server\'s', async () => {
    const defs = await library();
    let world: World<WorldServer & Pick<InProcessServer, 'addScenarioCraft'>>;
    if (ON_RIG) {
      const rig = await World.on({ scenario: 'qa-leo', defs }, makeShardRig);
      await rig.server.start();
      world = rig as unknown as typeof world;
    } else world = (await World.create({ scenario: 'qa-leo', defs })) as unknown as typeof world;
    const craft = await world.server.addScenarioCraft('qa-leo', 'ann', { seated: false });
    const bot = world.addBot('ann', profileOf('rtt50', 11));
    await world.seat(bot, craft.vesselId);
    await world.run(3);
    const s = bot.session;
    // THE REQUESTS THE SESSION SENT, by the scheduler's time (what the seat window counts).
    const sent: number[] = [];
    {
      const driver = s.driver as unknown as { enter(f: (x: { resync(...a: unknown[]): unknown }) => unknown): unknown };
      const enter = driver.enter.bind(driver);
      driver.enter = (f) =>
        enter((x) => {
          const resync = x.resync.bind(x);
          x.resync = (...a: unknown[]) => {
            sent.push(world.scheduler.now());
            return resync(...a);
          };
          try {
            return f(x);
          } finally {
            x.resync = resync;
          }
        });
    }
    // THE ISLANDS THAT ENTERED, by the scheduler's time (each answers every need raised before it).
    const entered: number[] = [];
    {
      const replica = s.replica;
      const enter = replica.enter.bind(replica);
      replica.enter = (message, bytes) => {
        entered.push(world.scheduler.now());
        return enter(message, bytes);
      };
    }
    const lines: string[] = [];
    const needs: { label: string; atMs: number; entersBefore: number; answeredMs: number | null }[] = [];
    const raise = async (label: string, wait: number, until: 'entered' | 'time' = 'entered'): Promise<void> => {
      const n = { label, atMs: world.scheduler.now(), entersBefore: bot.stats.enters, answeredMs: null as number | null };
      needs.push(n);
      s.replica.needsResync = `raised by the case (${label})`;
      await world.run(wait, () => until === 'entered' && bot.stats.enters > n.entersBefore);
    };
    const t0 = world.scheduler.now();
    // THREE INSIDE ONE SECOND: each as soon as the island of the one before has entered (the third falls in the window's second).
    for (let i = 1; i <= 3; i++) await raise(`need ${i}`, 0.3);
    lines.push(`three needs from +0 to +${(world.scheduler.now() - t0).toFixed(0)} ms`);
    await world.run(4);
    // THREE MORE, two of them inside a second.
    await raise('need 4', 1.5);
    await raise('need 5', 0.2, 'time');
    await raise('need 6', 0.2, 'time');
    await world.run(4);
    // A PAGE STALL OF 5 s: the session's own need (no frame for longer than the ring).
    bot.hidden = true;
    const stallAt = world.scheduler.now();
    await world.run(5);
    bot.hidden = false;
    needs.push({ label: 'the page stall', atMs: world.scheduler.now(), entersBefore: bot.stats.enters, answeredMs: null });
    await world.run(4);
    // A NEED WHILE THE LINK IS DOWN (kept, asked when it is up; the resume's island may answer it first).
    bot.socket.disconnect();
    await world.run(0.05);
    const downAs = s.stores.link.get().state;
    await raise('need while the link is down', 0.05, 'time');
    lines.push(`the link ${downAs} when the last need was raised`);
    await world.run(8);
    world.finish();
    // EVERY NEED ANSWERED: the first island that entered after it, and how long after (a request sent again past its deadline
    // answers in a second or two; a need folded into one that stood is answered by that one's island).
    const st = bot.stats;
    for (const n of needs) {
      const at = entered.find((t) => t > n.atMs);
      n.answeredMs = at === undefined ? null : at - n.atMs;
    }
    // (In any second of the run, how many requests the session sent.)
    let most = 0;
    for (const t of sent) most = Math.max(most, sent.filter((u) => u >= t && u < t + 1000).length);
    const line = `[resyncDeadline] ${lines.join('; ')}; the needs ${JSON.stringify(needs.map((n) => ({ label: n.label, at: Math.round(n.atMs - t0), answeredAfterMs: n.answeredMs === null ? 'NEVER' : Math.round(n.answeredMs) })))}; islands entered at ${JSON.stringify(entered.map((t) => Math.round(t - t0)))}; requests sent at ${JSON.stringify(sent.map((t) => Math.round(t - t0)))} (at most ${most} in a second); the page stall from +${Math.round(stallAt - t0)} ms; stats: asked ${st.resyncsAsked} ${JSON.stringify(st.resyncReasons.map((x) => x.slice(0, 90)))}, ${JSON.stringify(st.resync)}, islands entered ${st.enters}, rateLimited heard ${st.messages['rateLimited'] ?? 0}, link ${s.stores.link.get().state}; harness: compared ${bot.hashes.compared}, unexplained ${bot.hashes.different} ${JSON.stringify(bot.hashes.first)}`;
    console.log(line);
    // (Within the back-off's reach: a request and up to two more, 1 + 2 s and the round trips.)
    for (const n of needs) {
      expect(n.answeredMs, `${n.label}: ${line}`).not.toBeNull();
      expect(n.answeredMs!, `${n.label}: ${line}`).toBeLessThan(4000);
    }
    expect(st.resync.standing, line).toBe(false);
    expect(most, line).toBeLessThanOrEqual(2);
    expect(s.stores.link.get().state, line).toBe('online');
    expect(bot.hashes.compared, line).toBeGreaterThan(50);
    expect(bot.hashes.different, line).toBe(0);
    s.dispose();
  }, 600_000);
});
