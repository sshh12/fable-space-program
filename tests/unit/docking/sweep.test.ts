/**
 * NOTHING TUNNELS (ARCHITECTURE 7.4; the acceptance line of contact-docking): a ferry closing on a station at
 * 0.1, 10, 300, 7,800 and 15,600 m/s, at 64 phases of the step (where in a tick its nose reaches the wall)
 * and 16 lateral offsets along the station: the two never pass through each other, and the regime and what
 * is destroyed are the rule tables'. 5,120 flights.
 *
 * Resumable: with CONTACT_SWEEP_DIR set, the counts of each speed are written there when it is done, and a
 * speed whose file is there is not flown again (CONTACT_SWEEP_DIR=out/scratch/contact-docking/sweep).
 * CONTACT_SWEEP_PHASES and CONTACT_SWEEP_OFFSETS shorten it for a look (the test then asserts on what it flew).
 */
import fs from 'node:fs';
import path from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import type { DefLibrary } from '@/core/contracts/defs';
import { PHYSICS_DT } from '@/core/contracts/defs';
import type { SimEvent } from '@/core/contracts/sim';
import { vesselDistance } from '@/sim/vessel/collide/vessels';
import { partMass } from '@/sim/vessel/massProps';
import { loadLibrary, setup, type Setup } from '../sim-island/helpers';
import { approach } from './scenes';

let defs: DefLibrary;
let s: Setup;
beforeAll(async () => {
  defs = await loadLibrary();
  s = setup(defs);
});

const PHASES = Number(process.env.CONTACT_SWEEP_PHASES ?? 64);
const OFFSETS = Number(process.env.CONTACT_SWEEP_OFFSETS ?? 16);
const DIR = process.env.CONTACT_SWEEP_DIR;

interface Counts {
  speed: number;
  flights: number;
  /** Flights in which a contact or a collision was made before the nose could have crossed the wall. */
  met: number;
  /** Deepest overlap of anything of the ferry's with anything of the station's at any tick of any flight, m (negative = overlap). */
  deepest: number;
  /** Flights by what happened. */
  rested: number;
  crashed: number;
  impactorDestroyed: number;
  bothDestroyed: number;
  /** Flights whose outcome is not the rule tables'. */
  wrong: number;
  /** Latest tick after the geometric crossing at which the collision was made, over the flights. */
  latest: number;
}

function fly(speed: number): Counts {
  const c: Counts = { speed, flights: 0, met: 0, deepest: Infinity, rested: 0, crashed: 0, impactorDestroyed: 0, bothDestroyed: 0, wrong: 0, latest: -Infinity };
  for (let phase = 0; phase < PHASES; phase++) {
    for (let offset = 0; offset < OFFSETS; offset++) {
      // The nose reaches the wall (2 + phase / 64) ticks after the start, plus the 5 cm it starts clear by.
      const travel = speed * PHYSICS_DT;
      const gap = 0.05 + travel * (2 + phase / PHASES);
      const along = 0.6 + offset * 0.55;
      const { island, station, ferry } = approach(s, speed, gap, along);
      const ferryMass = ferry.mp.mass;
      const stationMass0 = station.parts.reduce((sum, p) => sum + partMass(p), 0);
      const crossing = Math.floor(gap / travel);
      const after = speed < 1 ? 360 : speed < 100 ? 120 : 3;
      const events: SimEvent[] = [];
      let metAt = -1;
      let tick = 0;
      for (; tick <= crossing + after && island.members.length > 0; tick++) {
        const sub0 = island.counters.pairSubsteps;
        for (const e of island.step().events) events.push(e);
        if (metAt < 0 && (island.counters.pairSubsteps > sub0 || events.some((e) => e.type === 'collision'))) metAt = tick;
        // Anything of the ferry's against anything of the station's.
        for (const a of island.members) {
          if (a.vessel.crafts[0]!.craftId !== 'station' && a.vessel.crafts[0]!.parent !== 'station') continue;
          for (const b of island.members) {
            if (b.vessel.crafts[0]!.craftId === 'station' || b.vessel.crafts[0]!.parent === 'station') continue;
            const d = vesselDistance(a.vessel, b.vessel, 0);
            if (d && d.distance < c.deepest) c.deepest = d.distance;
          }
        }
      }
      c.flights++;
      // The sub-stepped path (or the collision itself) no later than the tick in which the nose reaches the wall.
      if (metAt >= 0 && metAt <= crossing) c.met++;
      c.latest = Math.max(c.latest, metAt - crossing);
      const hits = events.filter((e): e is Extract<SimEvent, { type: 'collision' }> => e.type === 'collision');
      const destroyed = events.filter((e) => e.type === 'partDestroyed').length;
      const ferryLeft = island.member('ferry');
      const stationLeft = island.members.filter((m) => m.vessel.crafts[0]!.craftId === 'station' || m.vessel.crafts[0]!.parent === 'station');
      const stationMass = stationLeft.reduce((sum, m) => sum + m.vessel.parts.reduce((x, p) => x + partMass(p), 0), 0);
      let ok = true;
      if (speed <= s.deps.rules.contact.restitutionMinSpeed) {
        // CONTACT: no event, nothing destroyed, the ferry rests against the wall.
        c.rested++;
        ok = hits.length === 0 && destroyed === 0 && ferryLeft !== null && ferryLeft.vessel.parts.length === 10;
      } else if (speed <= s.deps.rules.contact.hypervelocitySpeed || (hits.length > 0 && hits[0]!.partsDestroyed.filter((k) => k.startsWith('ferry/')).length < 10)) {
        // CRASH: the ferry's part that strikes first (its port; its capsule's rim where the station's aft port stands in
        // the way) takes half of the lost energy, far beyond what it bears (1.1 kJ the port, 39.5 kJ the capsule); both
        // parties are told the same. (The regime goes by the NORMAL closing speed at the first contact: at 300 m/s a
        // first touch on the aft port, which stands at 45 degrees to the approach, closes at 212 m/s along its normal.)
        c.crashed++;
        ok = hits.length >= 2 && (hits[0]!.partsDestroyed.includes('ferry/sc-port') || hits[0]!.partsDestroyed.includes('ferry/sc-capsule')) && hits[1]!.partsDestroyed.join() === hits[0]!.partsDestroyed.join() && Math.abs(hits[0]!.relSpeed - speed) < 0.01 * speed;
      } else {
        const specific = (0.5 * ferryMass * speed * speed) / stationMass0;
        const both = specific > s.deps.rules.contact.hypervelocitySpecificEnergy;
        if (both) {
          c.bothDestroyed++;
          ok = hits.length === 2 && hits[0]!.partsDestroyed.length === 23 && island.members.length === 0;
        } else {
          c.impactorDestroyed++;
          const lost = ferryMass * (speed / 1000) ** 2;
          ok = hits.length === 2 && ferryLeft === null && hits[0]!.partsDestroyed.filter((k) => k.startsWith('ferry/')).length === 10 && stationMass0 - stationMass >= lost && stationLeft.length > 0;
        }
      }
      if (!ok) c.wrong++;
    }
  }
  return c;
}

describe('two craft closing never pass through each other', () => {
  for (const speed of [0.1, 10, 300, 7800, 15600]) {
    it(`${speed} m/s, ${PHASES} phases of the step, ${OFFSETS} lateral offsets`, () => {
      const file = DIR ? path.join(DIR, `sweep-${speed}.json`) : null;
      let c: Counts;
      if (file && fs.existsSync(file)) c = JSON.parse(fs.readFileSync(file, 'utf8')) as Counts;
      else {
        c = fly(speed);
        if (file) {
          fs.mkdirSync(DIR!, { recursive: true });
          fs.writeFileSync(file, JSON.stringify(c));
        }
      }
      console.log(`sweep ${speed} m/s: ${c.flights} flights, met in time ${c.met}, deepest overlap ${c.deepest === null || !Number.isFinite(c.deepest) ? 'none' : `${(c.deepest * 1000).toFixed(2)} mm`}, rested ${c.rested}, crashed ${c.crashed}, impactor destroyed ${c.impactorDestroyed}, both destroyed ${c.bothDestroyed}, wrong ${c.wrong}`);
      expect(c.flights).toBe(PHASES * OFFSETS);
      expect(c.met).toBe(c.flights);
      expect(c.wrong).toBe(0);
      // Never inside each other by more than the slop of a resting contact (5 mm), or, in a crash, by more than the
      // travel of ONE sub-step (a second pair of pieces that meets in the sub-step of the first impact is met at the next).
      if (Number.isFinite(c.deepest)) expect(c.deepest).toBeGreaterThan(-Math.max(0.006, speed / 480));
      if (speed <= s.deps.rules.contact.hypervelocitySpeed) expect(c.crashed + c.rested).toBe(c.flights);
      if (speed > 1000) expect(c.bothDestroyed).toBe(c.flights);
    }, 900_000);
  }
});
