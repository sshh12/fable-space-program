/**
 * AN ISLAND WITH COMPANY IS NEVER RUN AT A RAILS WARP (F18, the lead's item 3 of 2026-12-08: "at a rails warp of
 * 10,000,000 one pass asks an island to go 40,000,000 ticks ... a multi-member island makes about 33,000 landings per
 * pass": F17's reading, not measured). MEASURED BY COUNTS, on a host of a shared universe, passes of one control tick
 * of up-time (the server's): what the pilot's request becomes, and every island the host runs afterwards.
 *
 *   two ferries   Ann's and Bob's, seated, 600 m apart 40,000 km up (one island of two, on rails); Ann asks 1e7
 *   debris        Ann's capsule with three pieces of debris 40 m ahead in her island, 40,000 km up; Ann asks 1e7
 *   low           the two ferries in the rig's low orbit; Ann asks 1e7
 *
 * WHAT HOLDS THE WARP: (1) the attractor's `warpAltitudeLimits` clamp the request ("Too low for a faster warp": 100
 * in the low orbit, 1,000,000 at 40,000 km); (2) above `time.physicsWarpMax` every attended vessel of the clock is the
 * directory's, cruising on no island (clockPlan `cruise`), and a pilot who warps alone leaves on a clock of her own:
 * her company stays where it was (Bob's island on the live clock, at 1x), and unattended debris is let go passive,
 * on no clock (U12). So the host runs NO island on the warped clock: no landing, no look, no unit of work there, and
 * every island it runs is at a rate of at most the physics warp (at the server's pass, at most 16 ticks a pass).
 */
import { describe, expect, it } from 'vitest';
import { WARP_LEVELS } from '@/core/contracts/defs';
import { CONTROL_TICK_STEPS } from '@/core/contracts/sim';
import { quat } from '@/core/math/quat';
import { v3, type Vec3 } from '@/core/math/vec3';
import { TPS } from '@/universe/records';
import { debrisOf, shedPieces } from '../unit/docking/wreckScenes';
import { setup } from '../unit/sim-island/helpers';
import { CAPSULE, FERRY, hostRig, type HostRig } from './hostRig';

const PASS_MS = (CONTROL_TICK_STEPS * 1000) / TPS;
/** 40,000 km up: a circular orbit, as an offset and a dv from the rig's low orbit point. */
const HIGH = 6_371_000 + 40_000_000;
const high = (rg: HostRig, along: number): [Vec3, Vec3] => [{ x: HIGH - rg.leo, y: along, z: 0 }, { x: 0, y: Math.sqrt(rg.mu / HIGH) - Math.sqrt(rg.mu / rg.leo), z: 0 }];

interface Flown {
  rate: number;
  reason: string | undefined;
  clockId: string;
  /** Over the passes after the request: the islands on the warped clock, the landings and looks of every island. */
  onWarpedClock: number;
  turns: number;
  fastestIsland: number;
  status: Map<string, string>;
}

async function warp(scene: 'ferries' | 'debris' | 'low'): Promise<Flown> {
  const rg = await hostRig(undefined, { padDuties: false, shared: true });
  if (scene === 'debris') {
    rg.ship('alpha', 'ann', ...high(rg, 0), CAPSULE);
    const cover = shedPieces(setup(rg.defs))[0]!;
    for (const [k, along] of [0, -12, 12].entries()) {
      const v = debrisOf(cover, `wreck-0${k}`, v3.zero());
      v.r = { x: HIGH, y: 40 + along, z: 0 };
      v.v = { x: 0, y: Math.sqrt(rg.mu / HIGH), z: 0 };
      v.q = quat.identity();
      rg.host.enter(v, rg.earth, rg.u.liveTick());
    }
    rg.seat('ann', 'alpha');
  } else {
    if (scene === 'ferries') {
      rg.ship('alpha', 'ann', ...high(rg, 0), FERRY);
      rg.ship('beta', 'bob', ...high(rg, 600), FERRY);
    } else {
      rg.parked('alpha', 'ann', 0, undefined, FERRY);
      rg.parked('beta', 'bob', 600, undefined, FERRY);
    }
    rg.seat('ann', 'alpha');
    rg.seat('bob', 'beta');
  }
  await rg.fly(1);
  const before = rg.host.islandOfMember('alpha')!;
  expect(before.island.members.length, 'Ann has company in her island').toBeGreaterThan(1);
  const answer = rg.u.timeRequest('ann', rg.u.liveTick(), { kind: 'setRate', warpIndex: WARP_LEVELS.indexOf(1e7) });
  expect(answer.ok).toBe(true);
  rg.host.settle();
  const out: Flown = { rate: answer.rate!, reason: answer.reason, clockId: answer.clockId!, onWarpedClock: 0, turns: 0, fastestIsland: 0, status: new Map() };
  rg.host.taps.push({ advanced: (id) => void (rg.host.islands.get(id)?.clockId === out.clockId && out.turns++) });
  for (let pass = 0; pass < 30; pass++) {
    rg.time.advance(PASS_MS);
    await rg.host.runAwaited({ upMs: rg.time.upMs() });
    for (const h of rg.host.islands.values()) {
      if (h.clockId === out.clockId) out.onWarpedClock++;
      out.fastestIsland = Math.max(out.fastestIsland, rg.u.clocks.get(h.clockId)!.rate);
    }
  }
  for (const r of rg.u.vessels.values()) out.status.set(r.id.replace(/~.*$/, ''), `${r.status}${r.islandId ? ` ${r.islandId}` : ''}`);
  rg.host.dispose();
  return out;
}

describe('an island with company is never run at a rails warp', () => {
  it('TWO FERRIES 40,000 km UP: 1e7 asked, 1,000,000 given; Ann cruises on a clock of her own, Bob\'s island stays at 1x; no island on the warped clock, no landing there', async () => {
    const f = await warp('ferries');
    expect(f.rate).toBe(1e6);
    expect(f.reason).toBe('Too low for a faster warp');
    expect(f.status.get('alpha')).toBe('cruising');
    expect(f.status.get('beta')).toMatch(/^attended /);
    expect(f.onWarpedClock, 'islands on the warped clock, summed over 30 passes').toBe(0);
    expect(f.turns, 'landings of islands on the warped clock').toBe(0);
    expect(f.fastestIsland).toBe(1);
  }, 120_000);

  it('DEBRIS IN ANN\'S ISLAND 40,000 km UP: her island is gone at the warp, the three pieces passive on no clock (U12); nothing runs', async () => {
    const f = await warp('debris');
    expect(f.rate).toBe(1e6);
    expect(f.status.get('alpha')).toBe('cruising');
    for (const k of [0, 1, 2]) expect(f.status.get(`wreck-0${k}`)).toBe('passive');
    expect(f.onWarpedClock).toBe(0);
    expect(f.turns).toBe(0);
  }, 120_000);

  it('THE LOW ORBIT: 1e7 asked, 100 given (the altitude limit), the same', async () => {
    const f = await warp('low');
    expect(f.rate).toBe(100);
    expect(f.status.get('alpha')).toBe('cruising');
    expect(f.onWarpedClock).toBe(0);
    expect(f.turns).toBe(0);
  }, 120_000);
});
