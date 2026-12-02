/**
 * REVIEW 1 OF THE PACKAGE (docs/qa/v2/universe-directory.review-1.md), THE TIME FINDINGS, each as the reviewer's
 * scenario through `Universe` (finding 6 through `UniverseHost` on real islands), failing on the code the review
 * read, with its mutation twin:
 *
 *   5  a jump onto another pilot's clock is screened against the vessels of that clock (U8);
 *   6  U11 looks at every solid vessel of the clock within reach in 30 s, not only at the leaver's island;
 *   7  `follow` needs a mutual link; a guest's situation never caps the host; who cannot come along forks (5.2, 26).
 */
import { describe, expect } from 'vitest';
import { WARP_LEVELS } from '@/core/contracts/defs';
import { TPS, circular, coast, crossing, fly, pick, rig, ship } from './fixtures';
import { CAPSULE, hostRig } from './hostRig';
import { rule } from './mutation';

const HOUR = 3600 * TPS;

describe('review 1, finding 5: a jump onto another clock is screened against the vessels of that clock', () => {
  rule('U8.clockArrival', 'the victim attended on a private clock an hour ahead, the attacker on the live clock on a coast that meets the victim\'s ten seconds after the victim\'s present tick: the jump is refused, coasting victim or burning', async () => {
    for (const burning of [false, true]) {
      const rg = await rig();
      const s = circular(rg.mu, 30_000_000);
      const t0 = rg.u.liveTick();
      ship(rg, 'victim', 'vic', s, t0, {}, 5);
      fly(rg, 'vic', 'victim');
      expect(rg.u.timeRequest('vic', t0, { kind: 'jumpToTick', tick: t0 + HOUR })).toMatchObject({ ok: true });
      const theirs = rg.u.clocks.get(rg.u.pilots.get('vic')!.clockId!)!;
      expect(theirs.kind).toBe('private');
      if (burning) {
        const island = rg.u.islandOf('victim')!;
        const v = rg.u.vessel('victim')!;
        expect(rg.u.report(island.id, island.epoch, island.tick, [{ vesselId: 'victim', bodyId: rg.earth, landed: false, r: { x: v.x, y: v.y, z: v.z }, v: { x: v.vx, y: v.vy, z: v.vz }, integrated: true, inContact: false, softCapture: false, replan: false }])).toBe(true);
      }
      // The attacker's coast crosses the victim's at 150 m/s ten seconds after the victim's present tick.
      const meet = rg.u.tickOf(theirs) + 10 * TPS;
      const speed = Math.sqrt(rg.mu / 30_000_000);
      ship(rg, 'attacker', 'att', crossing(rg, s, t0, meet, 0, 150 / speed), t0, {}, 5);
      fly(rg, 'att', 'attacker');
      // The arrival: about 1,500 m away (outside the join distance of 1 km + 2 s x 150 m/s), ten seconds from contact.
      const arrival = rg.u.tickOf(theirs);
      const there = rg.u.separation(rg.u.vessel('attacker')!, rg.u.vessel('victim')!, arrival)!;
      expect(there.distance).toBeGreaterThan(1300 + 10);
      expect(there.distance).toBeLessThan(1700);
      expect(there.closingSpeed).toBeGreaterThan(140);
      const answer = rg.u.timeRequest('att', rg.u.liveTick(), { kind: 'jumpToClock', clockId: theirs.id });
      expect(answer).toMatchObject({ ok: false });
      expect(answer.reason).toMatch(/pass victim too closely/);
      expect(rg.u.pilots.get('att')!.clockId).toBe('live');
      // A coast that passes 5 km clear arrives.
      ship(rg, 'visitor', 'vis', crossing(rg, s, t0, meet, 5000, 150 / speed), t0, {}, 5);
      fly(rg, 'vis', 'visitor');
      expect(rg.u.timeRequest('vis', rg.u.liveTick(), { kind: 'jumpToClock', clockId: theirs.id })).toMatchObject({ ok: true, clockId: theirs.id });
    }
  });
});

describe('review 1, finding 6: U11 looks at every solid vessel of the clock, not only at the leaver\'s island', () => {
  rule('U11.clock', 'ON REAL ISLANDS: two piloted craft of the live clock, head-on at 100 m/s, 2,557 m apart, in two islands: a rate request that would leave the clock is refused before the two merge; with 40 s to contact it is granted', async () => {
    /** alpha on the low orbit and beta on a coast that meets alpha's `seconds` from now at 100 m/s (a true collision course, by Kepler). */
    const headOn = async (seconds: number) => {
      const rig2 = await hostRig(undefined, { padDuties: false });
      const tick = rig2.u.liveTick();
      const alpha = rig2.ship('alpha', 'ann').rec;
      const s = { r: { x: alpha.x, y: alpha.y, z: alpha.z }, v: { x: alpha.vx, y: alpha.vy, z: alpha.vz } };
      const speed = Math.hypot(s.v.x, s.v.y, s.v.z);
      const beta = crossing(rig2, s, tick, tick + Math.round(seconds * TPS), 0, 100 / speed);
      rig2.ship('beta', 'bob', { x: beta.r.x - s.r.x, y: beta.r.y - s.r.y, z: beta.r.z - s.r.z }, { x: beta.v.x - s.v.x, y: beta.v.y - s.v.y, z: beta.v.z - s.v.z }, CAPSULE);
      return rig2;
    };
    const rg = await headOn(25.6);
    const now = rg.u.liveTick();
    const a = rg.seat('ann', 'alpha');
    const b = rg.seat('bob', 'beta');
    // Two islands: the join distance at 100 m/s is 1,200 m.
    expect(a.islandId).not.toBe(b.islandId);
    const closing = rg.u.separation(rg.u.vessel('alpha')!, rg.u.vessel('beta')!, now)!;
    expect(closing.closingSpeed).toBeGreaterThan(99);
    expect(closing.distance / closing.closingSpeed).toBeLessThan(26);
    const answer = rg.u.timeRequest('bob', rg.u.liveTick(), { kind: 'setRate', warpIndex: WARP_LEVELS.indexOf(2) });
    expect(answer).toMatchObject({ ok: false });
    expect(answer.reason).toMatch(/Cannot leave: contact with alpha predicted within 30 s/);
    expect(rg.u.pilots.get('bob')!.clockId).toBe('live');
    expect(rg.u.vessel('beta')!.islandId).toBe(b.islandId);
    // The same pair with 40 s to contact: nothing is predicted within 30 s, and the departure is not delayed.
    const far = await headOn(40);
    far.seat('ann', 'alpha');
    far.seat('bob', 'beta');
    expect(far.u.timeRequest('bob', far.u.liveTick(), { kind: 'setRate', warpIndex: WARP_LEVELS.indexOf(2) })).toMatchObject({ ok: true, rate: 2 });
  }, 120_000);

  rule('U11.clock', 'a passive ship that is solid for the clock and not admitted yet (it closes at 100 m/s from 2.5 km: outside the join distance) blocks the departure too', async () => {
    const rg = await rig();
    const s = circular(rg.mu, 30_000_000);
    const t0 = rg.u.liveTick();
    ship(rg, 'mine', 'me', s, t0, {}, 5);
    const speed = Math.sqrt(rg.mu / 30_000_000);
    ship(rg, 'parked', 'pat', crossing(rg, s, t0, t0 + 25 * TPS, 0, 100 / speed), t0, {}, 5);
    fly(rg, 'me', 'mine');
    expect(rg.u.islandOf('mine')!.copies.size).toBe(0);
    const answer = rg.u.timeRequest('me', rg.u.liveTick(), { kind: 'setRate', warpIndex: WARP_LEVELS.indexOf(2) });
    expect(answer).toMatchObject({ ok: false });
    expect(answer.reason).toMatch(/contact with parked predicted within 30 s/);
  });
});

describe('review 1, finding 7: only who is bound holds a rate', () => {
  /** hal on a private clock 2,497 s ahead at 30,000 km; gus, a stranger, in low orbit on the live clock. */
  async function halAndGus() {
    const rg = await rig();
    const t0 = rg.u.liveTick();
    ship(rg, 'high', 'hal', circular(rg.mu, 36_400_000), t0, {}, 5);
    ship(rg, 'low', 'gus', circular(rg.mu, 6_800_000, 0.3, 1, 2), t0, {}, 5);
    fly(rg, 'hal', 'high');
    fly(rg, 'gus', 'low');
    expect(rg.u.timeRequest('hal', t0, { kind: 'jumpToTick', tick: t0 + 2497 * TPS })).toMatchObject({ ok: true });
    const clock = rg.u.clocks.get(rg.u.pilots.get('hal')!.clockId!)!;
    return { rg, clock, top: WARP_LEVELS.length - 1 };
  }

  rule('U6.followLinked', 'a stranger cannot follow: `follow` needs a mutual link, and ends with it', async () => {
    const { rg } = await halAndGus();
    const refused = rg.u.timeRequest('gus', rg.u.liveTick(), { kind: 'follow', accountId: 'hal' });
    expect(refused).toMatchObject({ ok: false });
    expect(refused.reason).toMatch(/linked/);
    expect(rg.u.accounts.get('gus')!.follow).toBeNull();
    // Linked on purpose (hal answers the prompt): now gus may follow; unlinking ends it.
    const ask = rg.u.timeRequest('gus', rg.u.liveTick(), { kind: 'link', accountId: 'hal' });
    expect(rg.u.timeRequest('hal', 0, { kind: 'reply', proposalId: ask.proposalId!, accept: true })).toMatchObject({ ok: true });
    expect(rg.u.timeRequest('gus', rg.u.liveTick(), { kind: 'follow', accountId: 'hal' })).toMatchObject({ ok: true });
    expect(rg.u.accounts.get('gus')!.follow).toBe('hal');
    rg.u.timeRequest('hal', 0, { kind: 'unlink', accountId: 'gus' });
    expect(rg.u.accounts.get('gus')!.follow).toBeNull();
  });

  rule('U6.followLinked', 'the reviewer\'s scenario: the stranger in low orbit sends `follow` (refused) and jumps onto the warping pilot\'s clock: the pilot\'s top rate is his own situation\'s, no limit names the stranger\'s vehicle, and the stranger is on a clock of his own', async () => {
    const { rg, clock, top } = await halAndGus();
    expect(rg.u.timeRequest('gus', rg.u.liveTick(), { kind: 'follow', accountId: 'hal' })).toMatchObject({ ok: false });
    // What hal's own situation allows, before anybody joined.
    const alone = rg.u.timeRequest('hal', rg.u.tickOf(clock), { kind: 'setRate', warpIndex: top });
    expect(alone.ok).toBe(true);
    expect(alone.rate).toBeGreaterThan(50);
    expect(rg.u.timeRequest('hal', rg.u.tickOf(clock), { kind: 'setRate', warpIndex: 0 })).toMatchObject({ ok: true, rate: 1 });
    // gus joins as a guest (one join, inside the cooldown rule). His own situation in low orbit is 50x at most.
    expect(rg.u.timeRequest('gus', rg.u.liveTick(), { kind: 'jumpToClock', clockId: clock.id })).toMatchObject({ ok: true, clockId: clock.id });
    expect(clock.members.has('gus')).toBe(true);
    rg.effects();
    const again = rg.u.timeRequest('hal', rg.u.tickOf(clock), { kind: 'setRate', warpIndex: top });
    expect(again).toMatchObject({ ok: true, rate: alone.rate });
    expect(clock.limitedBy?.vesselIds ?? []).not.toContain('low');
    expect(rg.u.pilots.get('gus')!.clockId).not.toBe(clock.id);
    expect(clock.members.has('gus')).toBe(false);
  });

  rule(['clock.guestSituation', 'clock.shedUnable'], 'a stranger who joins a clock that is ALREADY warping does not slow it: his situation is not read, and since it does not allow the rate he is on a clock of his own at once, at a rate his situation allows', async () => {
    const { rg, clock } = await halAndGus();
    const fast = rg.u.timeRequest('hal', rg.u.tickOf(clock), { kind: 'setRate', warpIndex: WARP_LEVELS.indexOf(1000) });
    expect(fast).toMatchObject({ ok: true, rate: 1000 });
    rg.wait(0.5);
    rg.effects();
    const joined = rg.u.timeRequest('gus', rg.u.liveTick(), { kind: 'jumpToClock', clockId: clock.id });
    expect(joined.ok).toBe(true);
    // hal is where he was: 1000x, no limit, nobody on his clock but him.
    expect(clock.rate).toBe(1000);
    expect(clock.limitedBy).toBeNull();
    expect([...clock.members.keys()]).toEqual(['hal']);
    // gus was carried to hal's tick and is on a private clock of his own there, no faster than low orbit allows.
    const own = rg.u.clocks.get(rg.u.pilots.get('gus')!.clockId!)!;
    expect(own.id).not.toBe(clock.id);
    expect(own.hostAccountId).toBe('gus');
    expect(own.rate).toBeLessThanOrEqual(100);
    expect(own.limitedBy === null || own.limitedBy.kind === 'altitude').toBe(true);
    expect(rg.u.vessel('low')!.status === 'attended' || rg.u.vessel('low')!.status === 'cruising').toBe(true);
    expect(pick(rg.effects(), 'seat').filter((e) => e.accountId === 'gus').at(-1)).toMatchObject({ vesselId: 'low', clockId: own.id });
  });
});
