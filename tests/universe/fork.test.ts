/**
 * A FORK DURING A BURN (hand-off 1.L; ARCHITECTURE 5.2, 6.1, U15). A pilot who asks for another rate on the live
 * clock forks onto a private clock at the same tick: the vessel leaves its island for an island of the new
 * clock while it is being integrated. It moves BY VALUE and at that very tick: no far set touches it between,
 * it stays integrated, its engines burn on, the pilot keeps the helm and what was latched, and at every tick
 * after the fork it is the vessel of the flight that never forked, to the bit (what is computed at a tick does
 * not depend on the clock's past). Before this was fixed the vessel went through the far set, which put it on
 * its conic, and came out without its pilot's seat: the burn stopped at the fork.
 */
import { describe, expect, it } from 'vitest';
import { v3 } from '@/core/math/vec3';
import { vesselStateHash } from '@/sim/vessel/facade';
import { controls } from '../unit/sim-island/helpers';
import { EPOCH, TPS } from './fixtures';
import { FERRY, hostRig } from './hostRig';

async function burn(forkAfter: number | null): Promise<{ hash: string; speed: number; throttle: number; clockId: string; rate: number; islands: number; integratedAtFork: boolean; modeAtFork: string }> {
  const rg = await hostRig(undefined, { padDuties: false });
  rg.ship('alpha', 'ann', v3.zero(), v3.zero(), FERRY);
  const before = rg.seat('ann', 'alpha').islandId;
  const v0 = v3.len(rg.host.islandOfMember('alpha')!.island.stateOf('alpha')!.v);
  expect(rg.host.input('ann', { kind: 'controls', vesselId: 'alpha', controls: controls({ throttle: 1 }), sasHold: null }).receipt?.accepted).toBe(true);
  const until = EPOCH + 12 * TPS;
  let integratedAtFork = false;
  let modeAtFork = '';
  let islands = 1;
  for (let guard = 0; guard < 400; guard++) {
    const h = rg.host.islandOfMember('alpha')!;
    if (h.island.tick >= until) break;
    if (forkAfter !== null && modeAtFork === '' && h.island.tick >= EPOCH + forkAfter * TPS) {
      // In the middle of the burn: physics warp, which on the live clock is a fork onto a private clock at this tick.
      const tick = h.island.tick;
      expect(h.island.mustIntegrate()).toBe(true);
      expect(rg.u.timeRequest('ann', tick, { kind: 'setRate', warpIndex: 1 })).toMatchObject({ ok: true, rate: 2 });
      rg.host.settle();
      const now = rg.host.islandOfMember('alpha')!;
      expect(now.id).not.toBe(before);
      expect(now.island.tick).toBe(tick);
      expect(rg.host.farObject('alpha')).toBeNull();
      integratedAtFork = now.island.mustIntegrate();
      modeAtFork = now.island.member('alpha')!.mode;
      expect(now.island.member('alpha')!.pilot).toBe('ann');
      expect(now.island.seatOf('ann')!.controls.throttle).toBe(1);
      islands = 2;
    }
    rg.run(0.05);
  }
  const h = rg.host.islandOfMember('alpha')!;
  expect(h.island.tick).toBe(until);
  const clock = rg.u.clocks.get(rg.u.pilots.get('ann')!.clockId!)!;
  return { hash: vesselStateHash(h.island.member('alpha')!.vessel), speed: v3.len(h.island.stateOf('alpha')!.v) - v0, throttle: h.island.seatOf('ann')!.controls.throttle, clockId: clock.id, rate: clock.rate, islands, integratedAtFork, modeAtFork };
}

describe('a vessel that leaves its island for another clock while it is being integrated', () => {
  it('a fork in the middle of a burn: the burn goes on to the tick; the delta-v, the attitude and every state of the vessel are those of the flight that did not fork', async () => {
    const straight = await burn(null);
    const forked = await burn(4);
    expect(straight.clockId).toBe('live');
    expect(forked.clockId).not.toBe('live');
    expect(forked.rate).toBe(2);
    // It never left the integrator: integrated at the fork's tick, not on a conic.
    expect(forked.integratedAtFork).toBe(true);
    expect(forked.modeAtFork).toBe('integrated');
    expect(forked.throttle).toBe(1);
    // Twelve seconds of burn: a real delta-v, and the same one to the bit; and the whole vessel (propellant, engines, attitude, timers).
    expect(straight.speed).toBeGreaterThan(20);
    expect(forked.speed).toBe(straight.speed);
    expect(forked.hash).toBe(straight.hash);
  });
});
