/**
 * A CRAFT THAT FALLS HARD BREAKS (contact-docking builder 18; the lead's question after c4a1810e). THE LAW: A PART THAT MEETS
 * THE GROUND FASTER THAN ITS CRASH TOLERANCE IS DESTROYED OR BREAKS OFF, WHATEVER HAPPENED TO THE LEGS BEFORE IT; a collapsed
 * leg carries load, it does not shield what is above it from the speed it arrives at. And the sinking stays cured: no part of
 * any piece deeper than `BOUND` in the ground at any tick, and every flight ends with each member asleep on the ground or gone.
 *
 * THE FLIGHTS (hardFall.ts, a bare island, flat ground): the lander of qa-powered-descent as its scenario starts it, the same
 * lander at touchdown mass, and the capsule, dropped upright at rest onto the Moon from 3, 10, 30, 100, 225 and 1,000 m (the
 * craft's lowest point), and set down on the Earth at the same impact speeds; and the client's case's own start (the craft's
 * origin 30, 225 and 1,000 m up). The table of the run is written to the file `HARD_FALL_TABLE` names.
 */
import { writeFileSync } from 'node:fs';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { DefLibrary } from '@/core/contracts/defs';
import { loadLibrary } from '../sim-island/helpers';
import { fall, HEIGHTS, tableOf, type CraftKind, type Drop, type FallResult } from './hardFall';

/**
 * The contact's own tolerance (crushedGear.test.ts): a sub-step of travel before the first touch is judged, and the give of a
 * probe that holds - about v x 0.0475 s when one probe carries the craft alone (the vessel-scaled stiffness). 0.25 m for the
 * lander's parts; the capsule's heat shield holds up to its tolerance of 9 m/s on the one probe at its apex: 0.43 m.
 */
const BOUND = 0.25;
const BOUND_HEAT_SHIELD = 9 * 0.0475;

let defs: DefLibrary;
beforeAll(async () => {
  defs = await loadLibrary();
});

const tables = new Map<string, string>();
afterAll(() => {
  // `HARD_FALL_TABLE=<file>`: the table of every flight of the run, written there.
  const file = process.env['HARD_FALL_TABLE'];
  if (file) writeFileSync(file, `THE TABLE\n${[...tables.values()].join('\n')}\n`);
});

function flown(d: Drop): FallResult {
  const r = fall(defs, d);
  tables.set(r.label, tableOf(r));
  return r;
}

function lawHolds(r: FallResult): void {
  const line = tableOf(r);
  expect(r.touchdown, line).not.toBeNull();
  // Every part that met the ground faster than its tolerance is destroyed or broke off.
  expect(r.faults, line).toEqual([]);
  // The sinking stays cured.
  expect(r.deepest, line).toBeGreaterThan(-(r.deepestPart === 'capsule' ? BOUND_HEAT_SHIELD : BOUND));
  for (const e of r.end) expect(e.hold, `${e.id} neither asleep on the ground nor gone: ${line}`).toBe('asleep');
}

const CRAFTS: readonly CraftKind[] = ['scenario lander', 'touchdown lander', 'capsule'];

for (const body of ['moon', 'earth'] as const) {
  describe(`a craft that falls hard on the ${body === 'moon' ? "Moon's flat ground" : "Earth's flat ground at the Moon's impact speeds"}`, () => {
    for (const craft of CRAFTS) {
      for (const height of HEIGHTS) {
        it(`${craft}, ${height} m: every part that meets the ground over its tolerance is destroyed or breaks off; none sinks`, () => {
          lawHolds(flown({ body, craft, height }));
        });
      }
    }
  });
}

describe("the client's case (tests/unit/client/slots.test.ts: the scenario lander's origin at 30 m, at rest, 14 s)", () => {
  for (const height of [30, 225, 1000]) {
    it(`origin ${height} m`, () => {
      lawHolds(flown({ body: 'moon', craft: 'scenario lander', height, clientStart: true }));
    });
  }
});
