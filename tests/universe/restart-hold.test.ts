/**
 * AFTER A RESTART A FLIGHT IN PROGRESS IS HELD FOR ITS PILOT (ARCHITECTURE 15.4, "Flights in progress"; requests
 * universe-directory-14 and universe-directory-12 item 3, the lead's decision of 2026-12-02):
 *
 *   a non-quiescent island starts HELD ON ITS OWN CLOCK until every pilot attached before the outage has resumed
 *   or the reconnect grace has ended, then steps at 1x from the recovered tick; if that is after the resume
 *   window it is `behind` and rejoins by the one-key jump when quiescent; U16's timers start at the pilot's
 *   resume or at the end of the grace. No burn is flown without its pilot.
 *
 * Before: nothing held an island for its pilots (`heldFor: 'pilots'` was a type and no line added it). The island
 * stood with the live clock for the resume window and then stepped on with its pilot's socket gone; the solo
 * latch of U16 ran from the restart's up-time and closed the throttle ten seconds after it, at the held tick.
 *
 * Three pilots: one who resumes 12 s after the restart, one at 45 s, one never.
 */
import { describe, expect, it } from 'vitest';
import { v3 } from '@/core/math/vec3';
import { pick } from './fixtures';
import { FERRY, hostRig, type HostRig } from './hostRig';
import { rule } from './mutation';
import { wireExact } from './replica';

const THROTTLE = wireExact({ throttle: 0.2 }).throttle;

/** ann burns in her ferry; the process dies and comes up `down` ms later. Returns the rig and where the island stood. */
async function restartedInABurn(down = 20_000): Promise<{ rg: HostRig; islandId: string; tick: number; speed: number }> {
  const rg = await hostRig(undefined, { padDuties: false });
  rg.ship('alpha', 'ann', v3.zero(), v3.zero(), FERRY);
  const { islandId } = rg.seat('ann', 'alpha');
  rg.host.input('ann', { kind: 'controls', vesselId: 'alpha', controls: wireExact({ throttle: 0.2 }), sasHold: null });
  await rg.fly(5);
  expect(rg.u.vessel('alpha')!.integrated).toBe(true);
  await rg.restore();
  rg.time.down(down);
  expect(rg.u.restarted(false)).toBe(down);
  rg.host.settle();
  const island = rg.host.islands.get(islandId)!.island;
  return { rg, islandId, tick: island.tick, speed: v3.len(island.stateOf('alpha')!.v) };
}

const throttleOf = (rg: HostRig): number | null => rg.host.islandOfMember('alpha')?.island.seatOf('ann')?.controls.throttle ?? null;

describe('after a restart a flight in progress is held for its pilot (15.4; requests universe-directory-14 and -12 item 3)', () => {
  rule('restart.latch', 'a pilot who resumes 12 s after the restart, inside the resume window: the island has not moved, the throttle is where it was left, and the flight goes on with the live clock', async () => {
    const { rg, islandId, tick } = await restartedInABurn();
    const rec = rg.u.islands.get(islandId)!;
    expect([...rec.heldFor]).toEqual(['pilots']);
    expect(rg.u.pilot('ann')).toMatchObject({ connected: false, vesselId: 'alpha', clockId: 'live' });
    // Twelve seconds: past the solo latch of U16 (10 s), had it run from the restart.
    await rg.fly(12);
    expect(rg.u.rules.disconnect.soloLatchTime).toBeLessThan(12);
    expect(rg.host.islands.get(islandId)!.island.tick).toBe(tick);
    expect(throttleOf(rg)).toBe(THROTTLE);
    expect(rg.fates).toEqual([]);
    rg.u.socketBack('ann');
    rg.host.settle();
    expect([...rec.heldFor]).toEqual([]);
    expect(throttleOf(rg)).toBe(THROTTLE);
    // The resume window still holds the live clock (30 s): the island stands with it, on it, and is not behind.
    await rg.fly(10);
    expect(rg.host.islands.get(islandId)!.island.tick).toBe(tick);
    expect(rg.u.pilot('ann')).toMatchObject({ connected: true, clockId: 'live' });
    expect(rg.u.live.behind ?? false).toBe(false);
    // The window ends: the burn goes on from the recovered tick, with the live clock, its pilot at the helm.
    await rg.fly(12);
    const island = rg.host.islands.get(islandId)!.island;
    expect(island.tick).toBe(rg.u.liveTick());
    expect(island.tick).toBeGreaterThan(tick + 3 * 120);
    expect(throttleOf(rg)).toBe(THROTTLE);
    expect(rg.u.pilot('ann')).toMatchObject({ clockId: 'live' });
    rg.host.dispose();
  }, 300_000);

  rule('restart.pilotHold', 'a pilot who resumes 45 s after the restart, past the resume window: the island stood for all of it, the throttle is where it was left, and it steps at 1x from the recovered tick on its own clock, behind, with the one key to rejoin when it is quiescent', async () => {
    const { rg, islandId, tick, speed } = await restartedInABurn();
    const rec = rg.u.islands.get(islandId)!;
    await rg.fly(45);
    // NOT A TICK WITHOUT ITS PILOT: past the resume window (30 s) the live clock has run on and the island has not.
    expect(rg.u.liveTick()).toBeGreaterThan(tick + 10 * 120);
    const held = rg.host.islands.get(islandId)!.island;
    expect(held.tick).toBe(tick);
    expect(v3.len(held.stateOf('alpha')!.v)).toBe(speed);
    expect([...rec.heldFor]).toEqual(['pilots']);
    expect(throttleOf(rg)).toBe(THROTTLE);
    expect(rg.fates).toEqual([]);
    // Held on a clock of its own from the window's end, behind the live clock (U18).
    const own = rg.u.clocks.get(rec.clockId)!;
    expect(own).toMatchObject({ kind: 'private', behind: true, behindOf: 'live', behindRate: 0 });
    expect(pick(rg.seen, 'notice').filter((n) => n.notice === 'behind').map((n) => n.text)).toEqual(['Behind: held for its pilots']);
    rg.u.socketBack('ann');
    rg.host.settle();
    expect([...rec.heldFor]).toEqual([]);
    expect(throttleOf(rg)).toBe(THROTTLE);
    // AT 1x FROM THE RECOVERED TICK, the burn with its pilot at the helm.
    await rg.fly(5);
    const island = rg.host.islands.get(islandId)!.island;
    expect(Math.abs(island.tick - (tick + 5 * 120))).toBeLessThanOrEqual(12);
    expect(v3.len(island.stateOf('alpha')!.v)).not.toBe(speed);
    expect(rg.u.pilot('ann')).toMatchObject({ connected: true, clockId: own.id });
    expect(rg.u.clocks.get(own.id)).toMatchObject({ behind: true, behindOf: 'live', behindRate: null });
    // Under thrust there is no rejoin; with the engine shut and the craft coasting, the one key is offered.
    expect(rg.u.rejoinOffer('ann')).toBeNull();
    rg.host.input('ann', { kind: 'controls', vesselId: 'alpha', controls: wireExact({ throttle: 0 }), sasHold: null });
    await rg.fly(3);
    expect(rg.u.rejoinOffer('ann')).toMatchObject({ kind: 'rejoin' });
    rg.host.dispose();
  }, 300_000);

  rule('restart.pilotHold', 'a pilot who never resumes: the island stands until the reconnect grace has ended, then the seat ends there, the throttle is closed at the recovered tick and the craft is flown on by the unattended rules', async () => {
    const { rg, islandId, tick, speed } = await restartedInABurn();
    const grace = rg.u.rules.disconnect.reconnectGrace;
    await rg.fly(grace - 1);
    const held = rg.host.islands.get(islandId)!.island;
    expect(held.tick).toBe(tick);
    expect(v3.len(held.stateOf('alpha')!.v)).toBe(speed);
    expect(throttleOf(rg)).toBe(THROTTLE);
    expect(rg.u.pilot('ann')).toMatchObject({ connected: false, vesselId: 'alpha' });
    // THE GRACE ENDS: the session is gone with its seat, the engine is shut where the island stood.
    await rg.fly(3);
    expect(rg.u.pilots.has('ann')).toBe(false);
    const rec = rg.u.vessel('alpha')!;
    expect(['unattended', 'passive', 'reduced']).toContain(rec.status);
    expect(rg.u.islands.get(islandId)?.heldFor.has('pilots') ?? false).toBe(false);
    const after = rg.host.vesselOf('alpha');
    expect(after).not.toBeNull();
    expect(after!.vessel.thrust).toBe(0);
    // No burn was flown without its pilot: the craft has the speed it had when the process died (it coasts).
    const now = rg.host.islandOfMember('alpha')?.island.stateOf('alpha') ?? null;
    if (now) expect(Math.abs(v3.len(now.v) - speed)).toBeLessThan(0.5);
    expect(rg.fates).toEqual([]);
    rg.host.dispose();
  }, 300_000);

  it('a quiescent island is not held: it goes on with the live clock when the resume window ends, and its pilot\'s latch of U16 runs from the restart as after any lost socket', async () => {
    const rg = await hostRig(undefined, { padDuties: false });
    rg.ship('alpha', 'ann', v3.zero(), v3.zero(), FERRY);
    const { islandId } = rg.seat('ann', 'alpha');
    await rg.fly(3);
    expect(rg.u.vessel('alpha')!.integrated).toBe(false);
    await rg.restore();
    rg.time.down(20_000);
    rg.u.restarted(false);
    rg.host.settle();
    expect([...rg.u.islands.get(islandId)!.heldFor]).toEqual([]);
    await rg.fly(rg.u.rules.disconnect.soloLatchTime + 1);
    const timers = rg.journal(islandId).filter((row) => row.kind === 'input').map((row) => row.input as { kind: string; timer?: string }).filter((input) => input.kind === 'timer').map((input) => input.timer);
    expect(timers).toContain('latchEnd');
    rg.host.dispose();
  }, 300_000);
});
