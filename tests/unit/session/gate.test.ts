/**
 * A FIRST PASS OVER session-switch's GATE, BEFORE THE SWITCH (MIGRATION_V2 step 4.3): fleet-data's flights,
 * each flown twice with the fleet's own pilots and its own `fly` (tests/unit/fleet), once on the single-clock
 * host and once on the session over the universe (`sessionsOverTheUniverse`), and compared: FLIES EQUAL means
 * the same control ticks, steps and rails advances, the same end tick, the same vessels in view at the end, the
 * attended craft equal to the bit, and the same milestones at the same instants.
 *
 * The seven ascents (each vehicle to orbit from its fleet-<vehicle>.json scenario), the Kestrel's entry and
 * splashdown, the Egret's lunar landing and return, the Albatross's departure burn at 4x. solar-system-sim's
 * transfer flights are flown with the same switch by `tests/unit/session/onLocalSession.config.ts` (minutes).
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Pilot } from '@/core/contracts/controls';
import type { DefLibrary } from '@/core/contracts/defs';
import type { SimSnapshot } from '@/core/contracts/sim';
import { fsDefSource } from '@/core/defs/fsSource';
import { loadDefs } from '@/core/defs/loader';
import { createAscentPilot } from '@/pilot/generic/ascent';
import { sessionsOverTheUniverse } from '@/session';
import { analyzeVehicle } from '@/sim/vessel/analyze';
import { fly, type FlightRecord } from '../fleet/flights';
import { DeparturePilot, EntryPilot, LanderPilot } from '../fleet/pilots';
import { stateBits } from './helpers';

let defs: DefLibrary;
beforeAll(async () => {
  defs = await loadDefs(fsDefSource());
});
afterAll(() => sessionsOverTheUniverse(false));

/** What two flights are compared by. */
function summary(rec: FlightRecord): Record<string, unknown> {
  const s: SimSnapshot = rec.final;
  return {
    reason: rec.result.reason,
    failure: rec.result.failure,
    ticks: rec.result.stats.ticks,
    steps: rec.result.stats.steps,
    railsAdvances: rec.result.stats.railsAdvances,
    endTick: Math.round(rec.result.finalUt * 120),
    vessels: s.vessels.map((v) => `${v.id} ${v.situation} ${v.tier}`),
    attended: rec.active ? stateBits(rec.active) : null,
    milestones: s.milestones.map((m) => `${m.id}@${m.ut}`),
    separations: rec.separations.length,
    damage: rec.damage.map((d) => `${d.type}@${d.ut}`),
    mission: s.mission,
  };
}

/** The flight on the single-clock host, then on the session over the universe. */
async function both(scenarioId: string, pilot: () => Pilot, maxSimTime: number): Promise<{ world: FlightRecord; local: FlightRecord }> {
  sessionsOverTheUniverse(false);
  const world = await fly(defs, scenarioId, pilot(), { maxSimTime });
  sessionsOverTheUniverse(true);
  try {
    return { world, local: await fly(defs, scenarioId, pilot(), { maxSimTime }) };
  } finally {
    sessionsOverTheUniverse(false);
  }
}

describe("fleet-data's flights on LocalSession against the single-clock host", () => {
  for (const id of ['azimuth-pathfinder', 'solstice-kestrel', 'solstice-atoll', 'solstice-pelican', 'meridian-egret', 'meridian-albatross', 'meridian-pelican-heavy']) {
    it(`${id} to orbit from its scenario: flies equal`, async () => {
      const { world, local } = await both(`fleet-${id}`, () => createAscentPilot(analyzeVehicle(defs, defs.vehicles[id]!), { separateInOrbit: true }), 2400);
      expect(world.result.reason).toBe('done');
      expect(summary(local)).toEqual(summary(world));
    }, 300_000);
  }

  it('the Kestrel LF entry and splashdown: flies equal', async () => {
    const { world, local } = await both('fleet-kestrel-entry', () => new EntryPilot(analyzeVehicle(defs, defs.vehicles['solstice-kestrel']!)), 7200);
    expect(world.active?.situation).toBe('splashed');
    expect(summary(local)).toEqual(summary(world));
  }, 300_000);

  it('the Egret lunar landing and return to orbit: flies equal', async () => {
    const { world, local } = await both('fleet-egret-lunar', () => new LanderPilot(analyzeVehicle(defs, defs.vehicles['meridian-egret']!), { targetAltitude: 30000, cutoffPeriapsis: 18000, maxG: 3 }), 7200);
    expect(world.result.reason).toBe('done');
    expect(summary(local)).toEqual(summary(world));
  }, 300_000);

  it('the Albatross departure burn at 4x: flies equal', async () => {
    const { world, local } = await both('fleet-albatross-departure', () => new DeparturePilot(analyzeVehicle(defs, defs.vehicles['meridian-albatross']!)), 3600);
    expect(world.result.failure).toBeNull();
    expect(summary(local)).toEqual(summary(world));
  }, 300_000);
});
