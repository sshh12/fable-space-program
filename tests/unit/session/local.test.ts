/**
 * LocalSession over the in-process universe (`createLocalSession`) against the single-clock host
 * (`createSession`): the same scripted flight on the real tiles, compared to the bit. The whole mission
 * against the trajectory guard is tests/unit/session/mission.test.ts (minutes); these are its first stretches.
 */
import { describe, expect, it } from 'vitest';
import type { SimSnapshot } from '@/core/contracts/sim';
import { createLocalSession, createSession, LocalUniverseSession } from '@/session';
import { activeOf, flyOn, stateBits } from './helpers';

/** The attended craft's state at every `every`-th control tick, and the vessel count there. */
function recorder(every: number): { onTick: (s: SimSnapshot, k: number) => void; rows: string[] } {
  const rows: string[] = [];
  return { rows, onTick: (s, k) => void (k % every === 0 && rows.push(`${k} ${Math.round(s.simUt * 120)} ${s.vessels.length} ${s.warp.index} ${stateBits(activeOf(s))}`)) };
}

describe('createLocalSession beside createSession', () => {
  it('the ascent to the first stage separation: the same control ticks, steps, vessels and events, the attended craft equal to the bit at every 25th control tick, the same session hash', async () => {
    const a = recorder(25);
    const b = recorder(25);
    const world = await flyOn(createSession, 'lunar-direct', 'STAGE_SEP_1', a.onTick);
    const local = await flyOn(createLocalSession, 'lunar-direct', 'STAGE_SEP_1', b.onTick);
    expect(local.sim).toBeInstanceOf(LocalUniverseSession);
    expect(local.run.reason).toBe('until');
    expect(local.run.stats.ticks).toBe(world.run.stats.ticks);
    expect(local.run.stats.steps).toBe(world.run.stats.steps);
    expect(local.run.stats.railsAdvances).toBe(world.run.stats.railsAdvances);
    expect(b.rows.length).toBe(a.rows.length);
    const first = a.rows.findIndex((row, i) => row !== b.rows[i]);
    expect(first === -1 ? null : { world: a.rows[first], local: b.rows[first] }).toBeNull();
    expect(local.run.last.milestones.map((m) => [m.id, m.ut])).toEqual(world.run.last.milestones.map((m) => [m.id, m.ut]));
    expect(local.run.last.vessels.map((v) => [v.id, v.name, v.situation])).toEqual(world.run.last.vessels.map((v) => [v.id, v.name, v.situation]));
    expect(local.debris).toEqual(world.debris);
    expect(local.hash).toBe(world.hash);
    // The universe behind it: one pilot on the live clock, which reads the island's tick; every vessel a row.
    const s = local.sim as LocalUniverseSession;
    const u = s.directory;
    expect(u.pilots.get('local')).toMatchObject({ clockId: 'live', vesselId: local.run.last.activeVesselId });
    expect(u.liveTick()).toBe(Math.round(local.run.finalUt * 120));
    for (const v of local.run.last.vessels) expect(u.vessels.has(v.id)).toBe(true);
  }, 300_000);
});
