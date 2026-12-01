/**
 * Reach by refuelling (fleet-data scope E): every body of the staged 32-body library closes with the Albatross and
 * a stated number of Pelican Heavy depot flights (reachTable.ts: deltaVToOrbit's legs at their best window over
 * six years, broken-plane arcs, no aerobraking, a finite-burn loss per leg with its source). Each row's margin is
 * the margin of ITS depot count (request solar-system-sim-5, section 1). The MARGINAL rows are named here exactly,
 * so a change in either direction is seen; none is flown (hand-off). And one answer: `analyzeVehicle`'s ladder,
 * given the same reach function, states the table's full-tank margins.
 */
import { beforeAll, describe, expect, it, vi } from 'vitest';
import type { DefLibrary } from '@/core/contracts/defs';
import { analyzeVehicle } from '@/sim/vessel/analyze';
import { DOCKED_START_PENDING, portRateOf, reachCostFor, reachTable, stagedLibrary, type ReachTable } from './reachTable';

/** MARGINAL rows: under 5 % of their cost at their stated depot count, and Mercury held (closed on paper, not flown). */
const MARGINAL = ['charon', 'dione', 'mercury', 'pluto', 'tethys'];
/** The rows that close only with depots kept docked as drop tanks: no scenario can start them today. */
const DOCKED_START = ['enceladus', 'io', 'mimas'];

// The reach function searches six years of windows for every body: these tests take tens of seconds.
vi.setConfig({ testTimeout: 300_000 });

let defs: DefLibrary;
let table: ReachTable;
beforeAll(async () => {
  defs = await stagedLibrary();
  table = reachTable(defs);
}, 120_000);

describe('reach by refuelling: the Albatross and the Pelican Heavy depots', () => {
  it('covers every attractor of the staged library but the launch body', () => {
    const attractors = Object.values(defs.bodies).filter((b) => b.gravityRole === 'attractor' && b.id !== 'earth').map((b) => b.id);
    expect(table.rows.map((r) => r.bodyId).sort()).toEqual(attractors.sort());
    expect(attractors.length).toBeGreaterThanOrEqual(31);
  });

  it('every body closes with a stated number of depot flights (at most two of them as drop tanks)', () => {
    for (const r of table.rows) {
      expect(r.margin, `${r.bodyId}: margin ${r.margin.toFixed(0)} with ${r.depots} depot flights`).toBeGreaterThan(0);
      expect(r.depots).toBeLessThanOrEqual(6);
      if (r.dropTank) expect(r.dropTanks!).toBeLessThanOrEqual(2);
    }
    expect(table.rows.filter((r) => r.marginal).map((r) => r.bodyId).sort()).toEqual(MARGINAL);
    expect(table.rows.filter((r) => r.dropTank).map((r) => r.bodyId).sort()).toEqual(DOCKED_START);
    for (const r of table.rows) expect(r.pending, r.bodyId).toBe(r.dropTank ? DOCKED_START_PENDING : undefined);
    console.log(`reach: every body closes; depot flights ${table.rows.map((r) => `${r.bodyId} ${r.depots}`).join(', ')}`);
  });

  it('the margin of a row is the margin its own depot count delivers', () => {
    const c = table.cruiser;
    const dv = (prop: number): number => c.ve * Math.log((c.dry + prop) / c.dry);
    const ascent = c.dry + c.afterAscent;
    for (const r of table.rows) {
      if (r.depots === 0) {
        expect(r.propellant, r.bodyId).toBeCloseTo(c.afterAscent, 3);
        continue;
      }
      const atRefuel = ascent * Math.exp(-r.before / c.ve) - c.dry;
      const prop = r.dropTank ? c.capacity + r.dropTanks! * table.depot.load : Math.min(c.capacity, atRefuel + r.depots * table.depot.load);
      expect(r.propellant, r.bodyId).toBeCloseTo(prop, 0);
      if (!r.dropTank) {
        expect(r.deltaVWith, r.bodyId).toBeCloseTo(dv(prop), 3);
        expect(r.margin, r.bodyId).toBeCloseTo(Math.min(dv(c.afterAscent) - r.before, r.deltaVWith - r.after), 3);
      }
      // A fewer count stated beside it closes too, MARGINAL; full tanks are never stated with less margin than the count.
      if (r.closesWith) expect(r.closesWith.depots).toBeLessThan(r.depots);
      if (r.fullTanks) expect(r.fullTanks.margin, r.bodyId).toBeGreaterThanOrEqual(r.margin - 1e-6);
    }
  });

  it('the drop-tank rows are flyable by the operating rule: no depot feeds an engine; transfers in coasts, into room, at the port rate; empty depots dropped', () => {
    const c = table.cruiser;
    const rate = portRateOf(defs);
    expect(rate).toBe(40);
    for (const r of table.rows.filter((x) => x.dropTank)) {
      const s = r.schedule!;
      expect(s.feasible, `${r.bodyId}: ${s.reason}`).toBe(true);
      expect(r.depots, r.bodyId).toBeLessThanOrEqual(6);
      // Nothing moves before the departure: the cruiser leaves the refuel orbit full, the depots carried.
      expect(s.steps[0]!.moved.every((x) => x === 0), r.bodyId).toBe(true);
      expect(s.steps[0]!.massBefore, r.bodyId).toBeCloseTo(c.dry + c.capacity + r.dropTanks! * (table.depot.dry + table.depot.load), 0);
      const moved = new Array<number>(r.dropTanks!).fill(0);
      let docked = r.dropTanks!;
      for (const st of s.steps) {
        // Every burn from the cruiser's own tanks, which never hold more than their capacity.
        expect(st.burnt, `${r.bodyId}: ${st.leg.name}`).toBeLessThanOrEqual(st.ownBefore);
        expect(st.ownBefore).toBeLessThanOrEqual(c.capacity + 1e-6);
        st.moved.forEach((x, i) => (moved[i] = (moved[i] ?? 0) + x));
        docked -= st.dropped;
        // The mass carried counts every depot still docked, with its dry mass.
        expect(st.massBefore).toBeGreaterThanOrEqual(c.dry + st.ownBefore + docked * table.depot.dry - 1e-6);
      }
      expect(moved.every((x) => x <= table.depot.load + 1e-6)).toBe(true);
      // A depot's 45 t cross the port in about 19 minutes: a coast of the cruise holds it many times over.
      expect(s.transferSeconds).toBeCloseTo(table.depot.load / rate, 0);
      expect(s.transferSeconds).toBeLessThan(0.001 * s.arcSeconds);
      expect(r.margin, r.bodyId).toBeCloseTo(Math.min(c.ve * Math.log((c.dry + c.afterAscent) / c.dry) - r.before, s.margin), 3);
    }
    // One drop tank does not carry Mimas under the rule (the capture lacks propellant); Enceladus needs two for a margin over 5 %.
    const mimas = table.rows.find((x) => x.bodyId === 'mimas')!;
    expect(mimas.dropTanks).toBe(2);
    expect(mimas.closesWith).toBeUndefined();
  });

  it('every loss states its source: the departure from the refuel orbit as the pilot plans it, the rest modelled, none flown', () => {
    for (const r of table.rows) {
      for (const l of r.legs) {
        expect(l.source, `${r.bodyId}: ${l.name}`).toBe(/departure from the high/i.test(l.name) && !/corrections/.test(l.name) ? 'planned' : 'modelled');
        expect(l.loss, `${r.bodyId}: ${l.name}`).toBeGreaterThanOrEqual(0);
      }
    }
  });

  it("analyzeVehicle's ladder, given the same reach function, states the table's margins (one answer)", () => {
    const albatross = defs.vehicles['meridian-albatross']!;
    const caps = analyzeVehicle(defs, albatross, { reachCost: reachCostFor(defs, table.cruiser), depotPropellants: table.depot.propellants });
    for (const r of table.rows) {
      const entry = caps.reach.find((e) => e.bodyId === r.bodyId && e.kind === 'orbit')!;
      expect(entry, r.bodyId).toBeDefined();
      if (r.depots === 0) {
        expect(entry.needsRefuel, r.bodyId).toBe(false);
        expect(entry.margin, r.bodyId).toBeCloseTo(r.directMargin, 0);
      } else if (r.singleRefuelMargin >= 0) {
        expect(entry.needsRefuel, r.bodyId).toBe(true);
        expect(entry.margin, r.bodyId).toBeCloseTo(r.singleRefuelMargin, 0);
      } else expect(entry.margin, `${r.bodyId}: a drop tank is the table's, not the ladder's`).toBeLessThan(0);
    }
  });

  it('the ladder offers a refuel only to a craft that reaches the refuel orbit and whose propellants a depot carries', () => {
    const cost = reachCostFor(defs, table.cruiser);
    const atoll = analyzeVehicle(defs, defs.vehicles['solstice-atoll']!, { reachCost: cost, depotPropellants: table.depot.propellants });
    expect(atoll.reach.some((e) => e.needsRefuel)).toBe(false);
    const albatross = analyzeVehicle(defs, defs.vehicles['meridian-albatross']!, { reachCost: cost, depotPropellants: table.depot.propellants });
    expect(albatross.reach.some((e) => e.needsRefuel)).toBe(true);
    // Without a reach function the ladder is empty: the costs come from src/sim/nav, which src/sim/vessel may not import.
    expect(analyzeVehicle(defs, defs.vehicles['meridian-albatross']!).reach).toEqual([]);
  });
});
