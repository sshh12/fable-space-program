/**
 * THE REACHABILITY TABLE GATES THE FLEET ON THE SUN-ROOTED LIBRARY (ARCHITECTURE 8.1, 9.1; package
 * bodies-activation).
 *
 * tools/sim/reachability.ts runs fleet-data's reach rule (the Albatross, depot flights, drop tanks, the losses
 * and the moon arrivals as corrected from flights) on the library of 32 bodies. This suite FAILS when a body of
 * that library has no profile with a positive margin: such a body is a blocker to report (OPEN_QUESTIONS Q17, a
 * fleet fix), never a line to relax. It also holds the table to fleet-data's as it stands (docs/handoff/
 * fleet-data.md, REACH ROUND 3: the rows it states, to the metre per second), every profile to six depot
 * flights, and the bodies that are proven only by calculation to exactly the four that need a docked start,
 * marked as such.
 *
 * WHICH LIBRARY (2026-12-02, the lead's word): the activation of the 32 bodies was made at d56ca40f and TAKEN
 * BACK at 8cf3a12e until the presentation is ready for a Sun-rooted library. Until it returns this suite gates
 * THE LIBRARY THE STEP WOULD MAKE LIVE: data/defs with data/staged laid over it through the loader's overlay
 * source (`loadLibraryOver()`), which is the activated library file for file (the activation copies exactly
 * those files; tools/bodies/activate.mjs). IN THE ACTIVATION'S COMMIT it goes back to data/defs by itself
 * (`loadLibrary()`): the one line marked below.
 *
 * About two minutes of one core (the window searches): run under the gate,
 *   node tools/dev/heavy.mjs --class=cpu -- npx vitest run tests/unit/reachability
 */
import { beforeAll, describe, expect, it } from 'vitest';
import type { DefLibrary } from '@/core/contracts/defs';
import { loadLibraryOver } from '../../../tools/sim/realWorld';
import { analyzeVehicle } from '@/sim/vessel/analyze';
import { fleetProfiles, MAX_DEPOT_FLIGHTS, REACH_VEHICLE, reachability, reachabilityMarkdown, TRANSFER_FLIGHTS, type Reachability, type ReachabilityRow } from '../../../tools/sim/reachability';

/**
 * fleet-data's table as it stands (its hand-off, REACH ROUND 3, 2026-12-01): depot flights, of them drop tanks,
 * the margin in m/s. The rows that section states; the others are held by the rules below.
 */
const FLEET_TABLE: Readonly<Record<string, { depots: number; dropTanks: number; margin: number }>> = {
  miranda: { depots: 5, dropTanks: 1, margin: 1039 },
  ariel: { depots: 4, dropTanks: 0, margin: 779 },
  umbriel: { depots: 3, dropTanks: 0, margin: 830 },
  titania: { depots: 3, dropTanks: 0, margin: 1490 },
  oberon: { depots: 3, dropTanks: 0, margin: 1680 },
  europa: { depots: 3, dropTanks: 0, margin: 863 },
  io: { depots: 5, dropTanks: 1, margin: 970 },
  enceladus: { depots: 5, dropTanks: 1, margin: 722 },
  mimas: { depots: 6, dropTanks: 2, margin: 848 },
  callisto: { depots: 2, dropTanks: 0, margin: 1856 },
  phobos: { depots: 0, dropTanks: 0, margin: 939 },
  dione: { depots: 3, dropTanks: 0, margin: 683 },
  mercury: { depots: 3, dropTanks: 0, margin: 1217 },
};
/** The rows that section calls MARGINAL, with their margins (m/s). */
const FLEET_MARGINAL: Readonly<Record<string, number>> = { charon: 130, pluto: 359, tethys: 124 };
/** Proven by calculation only until contact-docking flies one of them from a docked start. */
const BY_CALCULATION = ['enceladus', 'io', 'mimas', 'miranda'];

let defs: DefLibrary;
let table: Reachability;
const row = (id: string): ReachabilityRow => {
  const r = table.rows.find((x) => x.bodyId === id);
  if (!r) throw new Error(`no row for ${id}`);
  return r;
};

beforeAll(async () => {
  // THE ACTIVATION'S COMMIT: `loadLibrary()` (data/defs by itself) in place of the overlay.
  defs = await loadLibraryOver();
  table = reachability(defs);
  if (process.env['SOLAR_SYSTEM_VERBOSE']) console.log(reachabilityMarkdown(table));
}, 900_000);

describe('the reachability table on the library the activation makes live', () => {
  it('is made on the Sun-rooted library of 32 bodies and has a row for every body but the launch body', () => {
    expect(table.root).toBe('sun');
    expect(table.bodies).toBe(32);
    const wanted = Object.values(defs.bodies)
      .filter((b) => b.gravityRole === 'attractor' && b.id !== table.launchBody)
      .map((b) => b.id)
      .sort();
    expect(table.rows.map((r) => r.bodyId).sort()).toEqual(wanted);
    // every body of the library but the launch body is an attractor: nothing is left out of the table
    expect(wanted.length).toBe(31);
    for (const r of table.rows) expect(r.vehicle).toBe(REACH_VEHICLE);
  });

  it('EVERY BODY HAS A PROFILE WITH A POSITIVE MARGIN (a body without one is a blocker: report it, do not relax this)', () => {
    expect(table.blockers.map((b) => `${b.bodyId}: short by ${Math.round(b.shortfall)} m/s`)).toEqual([]);
    for (const r of table.rows) {
      expect(Number.isFinite(r.margin), r.bodyId).toBe(true);
      expect(r.margin, r.bodyId).toBeGreaterThan(0);
      expect(r.available, r.bodyId).toBeGreaterThan(r.required);
    }
  });

  it('every profile is within six depot flights, and drop tanks are counted among them', () => {
    for (const r of table.rows) {
      expect(r.depotFlights, r.bodyId).toBeLessThanOrEqual(MAX_DEPOT_FLIGHTS);
      expect(r.dropTanks, r.bodyId).toBeLessThanOrEqual(r.depotFlights);
    }
    expect(Math.max(...table.rows.map((r) => r.depotFlights))).toBe(6);
  });

  it('a body proven only by calculation is marked so: exactly the four that need a docked start', () => {
    const calc = table.rows.filter((r) => r.proof === 'calculation');
    expect(calc.map((r) => r.bodyId).sort()).toEqual(BY_CALCULATION);
    for (const r of calc) {
      expect(r.dropTanks, r.bodyId).toBeGreaterThan(0);
      expect(r.note, r.bodyId).toMatch(/docked start/);
    }
    // the bodies the transfer pilot has flown are marked as flown, and none of them needs a drop tank
    for (const id of TRANSFER_FLIGHTS) expect(row(id).proof, id).toBe('flight');
    expect(table.rows.filter((r) => r.proof === 'flight').map((r) => r.bodyId).sort()).toEqual([...TRANSFER_FLIGHTS].sort());
  });

  it('the vehicle column over the whole fleet: the cheapest profile of every body lifts no more than the table\'s row, and a vehicle that reaches a body alone has the margin its analysis and the cost function give', () => {
    const profiles = fleetProfiles(defs, table);
    expect(profiles.map((p) => p.bodyId)).toEqual(table.rows.map((r) => r.bodyId));
    for (const p of profiles) {
      expect(p.cheapest.margin, p.bodyId).toBeGreaterThan(0);
      expect(p.cheapest.liftOffMass, p.bodyId).toBeLessThanOrEqual(p.table.liftOffMass);
      expect(p.table.launches, p.bodyId).toBe(1 + row(p.bodyId).depotFlights);
      for (const d of p.direct) {
        const a = analyzeVehicle(defs, defs.vehicles[d.vehicle]!);
        expect(d.liftOffMass, `${p.bodyId} by ${d.vehicle}`).toBe(a.massWet);
        expect(d.margin, `${p.bodyId} by ${d.vehicle}`).toBeCloseTo(a.deltaVInOrbit! - d.required, 9);
        expect(d.margin, `${p.bodyId} by ${d.vehicle}`).toBeGreaterThan(0);
      }
      // lightest first; the cheapest is the lightest direct profile where that is lighter than the table's row
      expect(p.direct.map((d) => d.liftOffMass)).toEqual([...p.direct.map((d) => d.liftOffMass)].sort((x, y) => x - y));
      if (p.cheapest.basis === 'direct') expect(p.cheapest.vehicle, p.bodyId).toBe(p.direct[0]!.vehicle);
    }
    // the Moon is reached by vehicles lighter than the deep-space ship; the bodies that need drop tanks by none alone
    expect(profiles.find((p) => p.bodyId === 'moon')!.cheapest.basis).toBe('direct');
    for (const id of BY_CALCULATION) expect(profiles.find((p) => p.bodyId === id)!.direct, id).toEqual([]);
  });

  it("is fleet-data's table as it stands: the rows its hand-off states, to the metre per second", () => {
    for (const [id, want] of Object.entries(FLEET_TABLE)) {
      const r = row(id);
      expect({ id, depots: r.depotFlights, dropTanks: r.dropTanks }).toEqual({ id, depots: want.depots, dropTanks: want.dropTanks });
      expect(Math.abs(r.margin - want.margin), `${id}: margin ${r.margin.toFixed(1)} m/s, the table says ${want.margin}`).toBeLessThanOrEqual(1);
    }
    for (const [id, margin] of Object.entries(FLEET_MARGINAL)) {
      const r = row(id);
      expect(r.marginal, id).toBe(true);
      expect(Math.abs(r.margin - margin), `${id}: margin ${r.margin.toFixed(1)} m/s, the table says ${margin}`).toBeLessThanOrEqual(1);
    }
    expect(row('mercury').evidence).toBe('FLOWN');
    expect(row('dione').evidence).toBe('FLOWN');
    // an aerobraked capture is at a body with an atmosphere: the row's own, or the planet its moon is reached through
    for (const r of table.rows.filter((x) => x.aerobraking)) {
      const body = defs.bodies[r.bodyId]!;
      const air = body.atmosphere ?? (body.parent ? defs.bodies[body.parent]!.atmosphere : null);
      expect(air, r.bodyId).not.toBeNull();
    }
    expect(table.rows.filter((x) => x.aerobraking).map((x) => x.bodyId).sort()).toEqual(['deimos', 'mars', 'phobos', 'titan', 'venus']);
  });
});
