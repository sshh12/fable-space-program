/**
 * Transfer flights (solar-system-sim acceptance; tests, not mission proofs): the generic transfer pilot
 * (src/pilot/generic/transfer.ts) on createSession with the staged Sun-rooted library flies a craft from a 200 km
 * Earth parking orbit into a bound orbit about its target (e < 1 after the capture burn) under real physics,
 * through the player's commands only: the 6.5 km/s stack of data/defs/scenarios/transfer-leo-200.json to Mars
 * from three start dates (one day before the pilot's own Lambert windows of 2030-12, 2033 and 2035).
 *
 * Minutes of CPU per flight, so gated: run on demand (and by session-switch on LocalSession) with
 *   SOLAR_SYSTEM_FLIGHTS=1 node tools/dev/heavy.mjs --class=cpu -- npx vitest run tests/unit/solar-system/transferFlight.test.ts
 * (SOLAR_SYSTEM_FLIGHTS=<target id> flies only that target's flights; SOLAR_SYSTEM_VERBOSE=1 prints the log.)
 */
import { existsSync } from 'node:fs';
import path from 'node:path';
import { performance } from 'node:perf_hooks';
import { describe, expect, it } from 'vitest';
import type { DefLibrary, ScenarioDef } from '../../../src/core/contracts/defs';
import type { Vec3 } from '../../../src/core/math/vec3';
import { createTransferPilot, type ArrivalRecord, type CaptureRecord, type EscapeRecord, type TransferPilotOptions } from '../../../src/pilot/generic/transfer';
import { runHeadless } from '../../../src/pilot/runner';
import { createSession } from '../../../src/session';
import { createFsTileSource } from '../../../src/terrain/fsTileSource';
import { createTerrainProvider } from '../../../src/terrain/provider';
import { loadStaged, repoRoot } from './fixtures';
import { costed, cruiserOf, depotOf } from '../fleet/reachTable';
import { arrivalStart, departurePlane, refuelStart, type RefuelStart } from './flightPlane';

const TILES = path.join(repoRoot, 'data', 'tiles');
const GATE = process.env['SOLAR_SYSTEM_FLIGHTS'] ?? '';
const HAVE_TILES = existsSync(path.join(TILES, 'earth', 'manifest.json'));
const runs = (targetId: string): boolean => HAVE_TILES && (GATE === '1' || GATE.split(',').includes(targetId));
/** A flight that is flown only when it is named (an open acceptance item: not part of SOLAR_SYSTEM_FLIGHTS=1). */
const runsNamed = (targetId: string): boolean => HAVE_TILES && GATE.split(',').includes(targetId);

export interface FlightResult {
  bodyId: string;
  e: number;
  periapsisAltitude: number;
  apoapsisAltitude: number;
  failure: string | null;
  log: string[];
  flown: Record<string, number>;
  /** Delta-v flown in all by the pilot's record (planned less what each burn left), m/s; what the craft had at the start and has at the end by the read-out, m/s. */
  total: number;
  deltaVStart: number;
  deltaVLeft: number;
  simDays: number;
  wallSeconds: number;
  /** The escape as planned and flown, when the departure was a finite burn under the prograde hold (null: a node burn). */
  escape: EscapeRecord | null;
  /** The capture at the target as planned and flown, when it was a finite burn under the retrograde hold (null: a node burn). */
  capture: CaptureRecord | null;
  /** The arrival for a moon: both ways costed, the one taken, the capture sequence as planned and flown (null: a planet target). */
  arrival: ArrivalRecord | null;
  /** The capture at the planet of a capture sequence (null: none). */
  planetCapture: CaptureRecord | null;
}

/**
 * Fly scenario `scenarioId` to `targetId`: from `startUt` in the departure plane of its window, or (with `arrival`)
 * from a state at the planet's sphere on the window's arrival hyperbola; the end state and the pilot's record.
 */
export async function fly(
  scenarioId: string,
  targetId: string,
  startUt: number,
  arrival?: { startUt: number; bodyId: string; r: Vec3; v: Vec3 },
  refuel?: { orbit: RefuelStart['orbit']; lh2: number; windowSpan: number },
  pilotOptions: Partial<TransferPilotOptions> = {},
  maxSimYears = 8,
): Promise<FlightResult> {
  const t0 = performance.now();
  const { defs: base } = await loadStaged();
  const sc0 = base.scenarios[scenarioId]!;
  if (sc0.start.kind !== 'orbit') throw new Error(`${scenarioId}: not an orbit start`);
  let sc: ScenarioDef;
  if (arrival) {
    const tuple = (x: Vec3): [number, number, number] => [x.x, x.y, x.z];
    sc = { ...sc0, startUt: arrival.startUt, start: { kind: 'state', bodyId: arrival.bodyId, r: tuple(arrival.r), v: tuple(arrival.v), attitude: 'retrograde' } };
  } else if (refuel) {
    // the refuelled cruiser in the high orbit: the scenario's vehicle, its tanks filled in order to the load stated
    sc = { ...sc0, startUt, start: { ...sc0.start, ...refuel.orbit }, resources: tankLoads(base, sc0.vehicle, refuel.lh2) };
  } else {
    const plane = await departurePlane(targetId, startUt, sc0.start.inclinationDeg, base.bodies['earth']!.radius + sc0.start.periapsisAltitude);
    sc = { ...sc0, startUt, start: { ...sc0.start, ...plane } };
  }
  startUt = sc.startUt;
  const defs: DefLibrary = { ...base, scenarios: { ...base.scenarios, [sc.id]: sc } };
  const terrain = await createTerrainProvider(defs, createFsTileSource(TILES), { preload: 'launchSystems' });
  // An unloaded body has no heights (the provider refuses the query), and neither the island nor the predictor yet
  // holds a body before a path can come under the top of its elevation range: the flight loads the terrain of its
  // target and of the other moons of the target's planet itself (a planned path about the planet that crosses a
  // sibling's sphere makes the predictor ask for that moon's ground: Rhea, on the way in to Dione). These lines can
  // go once the island and the predictor hold their bodies (island-core; the hand-off, section 6).
  const planetOf = base.bodies[targetId]!.parent !== null && base.bodies[base.bodies[targetId]!.parent!]!.parent !== null ? base.bodies[targetId]!.parent! : targetId;
  for (const b of Object.values(defs.bodies)) {
    if (!b.terrain || (b.id !== targetId && b.id !== planetOf && b.parent !== planetOf)) continue;
    const held = await terrain.loadBody(b.id, `transfer-flight-${b.id}`);
    if (!held.ok) throw new Error(`fly: the terrain of ${b.id} could not be held (${held.reason})`);
  }
  const sim = createSession(defs, sc.id, { terrain });
  const log: string[] = [];
  const wall = (): string => `${((performance.now() - t0) / 1000).toFixed(0)} s`;
  const pilot = createTransferPilot(defs, sim.scenario!, { targetId, ...(refuel ? { windowSpan: refuel.windowSpan } : {}), ...pilotOptions, onLog: (e) => log.push(`${((e.ut - startUt) / 86400).toFixed(3)} d [${wall()}] ${e.phase}: ${e.note}`) });
  await sim.ready;
  const deltaVStart = sim.peek().readouts.deltaVTotal;
  let run: Awaited<ReturnType<typeof runHeadless>>;
  try {
    run = await runHeadless(sim, pilot, { maxSimTime: maxSimYears * 365.25 * 86400, record: false });
  } catch (e) {
    console.log(log.join('\n'));
    throw e;
  }
  const s = sim.snapshot();
  const v = s.vessels.find((x) => x.id === s.activeVesselId)!;
  const flown = { ...pilot.flown };
  const total = Object.values(flown).reduce((a, b) => a + b, 0);
  const wallSeconds = (performance.now() - t0) / 1000;
  log.unshift(sc.start.kind === 'orbit' ? `parking orbit: ${sc.start.inclinationDeg.toFixed(2)} deg, node ${sc.start.lanDeg.toFixed(2)} deg` : `arrival start in the sphere of ${sc.start.kind === 'state' ? sc.start.bodyId : '?'} at ${sc.startUt}`);
  log.push(`end: ${run.reason}, body ${v.bodyId}, e ${s.readouts.eccentricity.toFixed(4)}, flown ${total.toFixed(0)} of ${deltaVStart.toFixed(0)} m/s, ${s.readouts.deltaVTotal.toFixed(0)} m/s left by the read-out, ${(run.simTime / 86400).toFixed(1)} d, ${wallSeconds.toFixed(0)} s wall`);
  if (process.env['SOLAR_SYSTEM_VERBOSE']) console.log(log.join('\n'));
  return {
    bodyId: v.bodyId,
    e: s.readouts.eccentricity,
    periapsisAltitude: s.readouts.periapsisAltitude,
    apoapsisAltitude: s.readouts.apoapsisAltitude,
    failure: pilot.failure ?? (run.reason === 'done' ? null : `${run.reason}: ${run.failure ?? ''}`),
    log,
    flown,
    total,
    deltaVStart,
    deltaVLeft: s.readouts.deltaVTotal,
    simDays: run.simTime / 86400,
    wallSeconds,
    escape: pilot.escape ? { ...pilot.escape } : null,
    capture: pilot.capture ? { ...pilot.capture } : null,
    arrival: pilot.arrival ? { ...pilot.arrival } : null,
    planetCapture: pilot.planetCapture ? { ...pilot.planetCapture } : null,
  };
}

/** The LH2 load `lh2` (kg) in the cruiser's own tanks (the parts `sc-...` that hold LH2), filled in the order of their ids. */
function tankLoads(defs: DefLibrary, vehicleId: string, lh2: number): Record<string, Record<string, number>> {
  const out: Record<string, Record<string, number>> = {};
  let left = lh2;
  for (const p of [...defs.vehicles[vehicleId]!.parts].filter((x) => x.id.startsWith('sc-')).sort((x, y) => (x.id < y.id ? -1 : 1))) {
    const capacity = defs.parts[p.def]!.resources?.find((r) => r.resource === 'LH2')?.capacity;
    if (!capacity) continue;
    const load = Math.min(capacity, left);
    out[p.id] = { LH2: load };
    left -= load;
  }
  if (left > 1) throw new Error(`tankLoads: ${lh2} kg is more than the tanks of ${vehicleId} hold`);
  return out;
}

/**
 * The LH2 the cruiser holds in the refuel orbit after `depots` depot flights, by fleet-data's own numbers
 * (tests/unit/fleet/reachTable.ts): what its ascent left, less the raise to the refuel orbit with its loss, plus
 * what each depot brings, up to its tanks' capacity. Never a hand-set level.
 */
async function refuelledLoad(bodyId: string, depots: number): Promise<{ lh2: number; atRefuel: number; deltaV: number }> {
  const { defs } = await loadStaged();
  const c = cruiserOf(defs);
  const ascent = c.dry + c.afterAscent;
  const before = costed(defs, bodyId, true, c, ascent, c.dry + c.capacity)!.before;
  const atRefuel = ascent * Math.exp(-before / c.ve) - c.dry;
  const lh2 = Math.min(c.capacity, atRefuel + depots * depotOf(defs).load);
  return { lh2, atRefuel, deltaV: c.ve * Math.log((c.dry + lh2) / c.dry) };
}

describe.skipIf(!runs('mercury'))('a marginal body by flight: Mercury from the high refuel orbit', () => {
  // the direct arc of the pilot's own porkchop that departs about 850 days after 2030-01-11 (95 days of flight; the
  // cheapest of six years: 8,575 m/s impulsive from the refuel orbit)
  const FROM = 947581200 + 835 * 86400;
  it.each([3, 4])('the Albatross refuelled by %i depot flights, from the refuel orbit into a bound orbit about Mercury', async (depots) => {
    const { defs } = await loadStaged();
    const sc0 = defs.scenarios['transfer-albatross-leo-200']!;
    if (sc0.start.kind !== 'orbit') throw new Error('not an orbit start');
    const load = await refuelledLoad('mercury', depots);
    const start = await refuelStart('mercury', FROM, FROM + 30 * 86400, sc0.start.inclinationDeg, sc0.start.periapsisAltitude);
    expect(start.moonClearance).toBeGreaterThan(1.05);
    const r = await fly('transfer-albatross-leo-200', 'mercury', start.startUt, undefined, { orbit: start.orbit, lh2: load.lh2, windowSpan: 30 * 86400 });
    const line = `refuel orbit: ${depots} depot flights, ${(load.lh2 / 1000).toFixed(1)} t LH2 (${(load.atRefuel / 1000).toFixed(1)} t after the raise), ${load.deltaV.toFixed(0)} m/s; argument of perigee ${start.orbit.argPeDeg.toFixed(2)} deg, period ${(start.period / 86400).toFixed(2)} d, the Moon no nearer than ${start.moonClearance.toFixed(2)} of its sphere; left ${r.deltaVLeft.toFixed(0)} m/s`;
    if (process.env['SOLAR_SYSTEM_VERBOSE']) console.log(line);
    expect(r.failure, [line, ...r.log].join(String.fromCharCode(10))).toBeNull();
    expect(r.bodyId).toBe('mercury');
    expect(r.e).toBeLessThan(1);
    expect(r.periapsisAltitude).toBeGreaterThan(0);
    expect(Math.abs(r.deltaVStart - load.deltaV)).toBeLessThan(0.01 * load.deltaV);
    // the two long burns were finite burns under holds: the escape within 5 % of the perigee impulse, the capture
    // within 3 % of the node's impulse (the reach table's loss model charges the capture its cap of 25 %)
    expect(r.escape).not.toBeNull();
    expect(r.escape!.plannedDeltaV - r.escape!.impulsive).toBeLessThan(0.05 * r.escape!.impulsive);
    expect((r.escape!.flownAngle * 180) / Math.PI).toBeLessThan(0.5);
    expect(r.capture).not.toBeNull();
    expect(r.capture!.plannedDeltaV - r.capture!.impulsive).toBeLessThan(0.03 * r.capture!.impulsive);
    expect(Math.abs(r.capture!.flownDeltaV - r.capture!.plannedDeltaV)).toBeLessThan(0.01 * r.capture!.plannedDeltaV);
    expect(r.capture!.lowestAltitude).toBeGreaterThan(r.capture!.floorAltitude);
    // THE MARGIN, by the propellant read-out: Mercury closes on three depot flights with more than 8 % of the load to spare
    expect(r.deltaVLeft).toBeGreaterThan(0.08 * r.deltaVStart);
  }, 3_600_000);
});

describe.skipIf(!runsNamed('dione'))('OPEN, not met: a marginal body by flight, Dione from the high refuel orbit', () => {
  // the cheapest direct arc to Saturn departing in the 400 days from 2030-01-11; four depot flights fill the tanks;
  // Dione is met by the rendezvous after a capture at Saturn (a tangent flyby crosses its sphere in minutes).
  // AS FLOWN (hand-off section 6): the departure and the cruise fly (escape 4,522 m/s, 1,610 days), the rendezvous
  // at Saturn does not close: the craft arrives against Dione's motion (a 570 m/s reversal), the phasing trim costs
  // 434 m/s, and with 1,110 m/s left the match with Dione (about 2,200 m/s) is out of reach. The ideal budget
  // (the arrival prograde, the capture straight into the phasing orbit) closes by under 250 m/s: the rendezvous
  // path must be rebuilt to that before this flight can pass. Run only by name: SOLAR_SYSTEM_FLIGHTS=dione
  it('the Albatross refuelled by 4 depot flights, from the refuel orbit into a closed orbit about Dione', async () => {
    const { defs } = await loadStaged();
    const sc0 = defs.scenarios['transfer-albatross-leo-200']!;
    if (sc0.start.kind !== 'orbit') throw new Error('not an orbit start');
    const load = await refuelledLoad('dione', 4);
    const start = await refuelStart('dione', 947581200, 947581200 + 400 * 86400, sc0.start.inclinationDeg, sc0.start.periapsisAltitude);
    expect(start.moonClearance).toBeGreaterThan(1.05);
    const r = await fly('transfer-albatross-leo-200', 'dione', start.startUt, undefined, { orbit: start.orbit, lh2: load.lh2, windowSpan: 40 * 86400 });
    const line = `refuel orbit: 4 depot flights, ${(load.lh2 / 1000).toFixed(1)} t LH2, ${load.deltaV.toFixed(0)} m/s; window ${((start.departUt - 947581200) / 86400).toFixed(0)} d after 2030-01-11, ${(start.arc.tof / 86400).toFixed(0)} d of flight; the Moon no nearer than ${start.moonClearance.toFixed(2)} of its sphere; left ${r.deltaVLeft.toFixed(0)} m/s`;
    if (process.env['SOLAR_SYSTEM_VERBOSE']) console.log(line);
    expect(r.failure, [line, ...r.log].join(String.fromCharCode(10))).toBeNull();
    expect(r.bodyId).toBe('dione');
    expect(r.e).toBeLessThan(1);
    expect(r.periapsisAltitude).toBeGreaterThan(defs.bodies['dione']!.terrain?.maxElevation ?? 0);
    expect(r.deltaVLeft).toBeGreaterThan(0);
  }, 3_600_000);
});

describe.skipIf(!runs('mars'))('transfer flights to Mars on the staged library', () => {
  // one day before the pilot's Lambert windows of 2030-12-24, 2033-04-16 and 2035-06-26 (whole hours: on the tick grid)
  it.each([977493600, 1050422400, 1119636000])('the 6.5 km/s stack from a 200 km Earth orbit into a bound orbit about Mars (start %i)', async (startUt) => {
    const r = await fly('transfer-leo-200', 'mars', startUt);
    expect(r.failure, r.log.join('\n')).toBeNull();
    expect(r.bodyId).toBe('mars');
    expect(r.e).toBeLessThan(1);
    expect(r.periapsisAltitude).toBeGreaterThan(0);
    expect(r.total).toBeLessThan(r.deltaVStart);
  }, 3_600_000);
});

describe.skipIf(!runs('venus'))('a transfer flight to an inner planet: Venus', () => {
  // one day before the pilot's Lambert window of 2031-06-05
  it('the 6.5 km/s stack from a 200 km Earth orbit into a bound orbit about Venus', async () => {
    const r = await fly('transfer-leo-200', 'venus', 991573200);
    expect(r.failure, r.log.join('\n')).toBeNull();
    expect(r.bodyId).toBe('venus');
    expect(r.e).toBeLessThan(1);
    expect(r.periapsisAltitude).toBeGreaterThan(0);
    expect(r.total).toBeLessThan(r.deltaVStart);
  }, 3_600_000);
});

describe.skipIf(!runs('callisto'))('a transfer flight to a moon of a giant: Callisto', () => {
  // fourteen days before the pilot's Lambert window of 2030-01-25 (a 910-day arc to Jupiter, the flyby tangent to
  // Callisto's orbit): the cruiser's 27-minute departure is flown as two perigee kicks, a plane trim at the apoapsis
  // of the six-day kick orbit and the escape about its perigee, all under SAS holds (the kicks start six days early)
  it('the Albatross cruiser (10.2 km/s) from a 200 km Earth orbit into a bound orbit about Callisto', async () => {
    const r = await fly('transfer-albatross-leo-200', 'callisto', 947581200);
    expect(r.failure, r.log.join('\n')).toBeNull();
    expect(r.bodyId).toBe('callisto');
    expect(r.e).toBeLessThan(1);
    expect(r.periapsisAltitude).toBeGreaterThan(0);
    expect(r.total).toBeLessThan(r.deltaVStart);
    // the escape: a finite burn about the perigee (the fault of 2098fa6 put its node 12.7 hours before it), which
    // leaves on the asymptote the transfer wants within 0.5 deg and 20 m/s and never comes near the air
    const esc = r.escape!;
    expect(esc, 'the escape was flown as a finite burn').not.toBeNull();
    expect(esc.ignitionUt).toBeLessThan(esc.centreUt);
    expect(esc.cutoffUt).toBeGreaterThan(esc.centreUt);
    expect(esc.cutoffUt - esc.ignitionUt).toBeLessThan(900);
    expect(esc.flown).not.toBeNull();
    expect((esc.flownAngle * 180) / Math.PI).toBeLessThan(0.5);
    const len = (x: Vec3): number => Math.hypot(x.x, x.y, x.z);
    expect(Math.abs(len(esc.flown!) - len(esc.wanted))).toBeLessThan(20);
    expect(Math.abs(esc.flownDeltaV - esc.plannedDeltaV)).toBeLessThan(0.01 * esc.plannedDeltaV);
    expect(esc.plannedDeltaV - esc.impulsive).toBeLessThan(0.03 * esc.impulsive);
    expect(esc.lowestAltitude).toBeGreaterThan(154e3);
    // the whole departure (kicks, trim, escape) against the one impulse from the parking orbit to the same excess speed
    const { defs } = await loadStaged();
    const earth = defs.bodies['earth']!;
    const rPark = earth.radius + 200e3;
    const departure = Object.entries(r.flown).reduce((a, [k, x]) => (k.startsWith('kick') || k === 'plane-trim' || k === 'departure' ? a + x : a), 0);
    const impulse = Math.sqrt(len(esc.wanted) ** 2 + (2 * earth.mu) / rPark) - Math.sqrt(earth.mu / rPark);
    expect(departure).toBeGreaterThan(impulse);
    expect(departure - impulse).toBeLessThan(0.03 * impulse);
    // the capture: a finite burn under the retrograde hold, within 1 % of its plan, above its floor, into the orbit planned
    const cap = r.capture!;
    expect(cap, 'the capture was flown as a finite burn').not.toBeNull();
    expect(Math.abs(cap.flownDeltaV - cap.plannedDeltaV)).toBeLessThan(0.01 * cap.plannedDeltaV);
    expect(cap.plannedDeltaV - cap.impulsive).toBeLessThan(0.03 * cap.impulsive);
    expect(cap.lowestAltitude).toBeGreaterThan(cap.floorAltitude);
    expect(Math.abs(r.periapsisAltitude - cap.lowestAltitude)).toBeLessThan(5e3);
    // and it leaves a margin by the read-out (the propellant, not the pilot's record of its burns)
    expect(r.deltaVLeft).toBeGreaterThan(100);
  }, 3_600_000);
});

/**
 * The arrival legs (until request solar-system-sim-4 lets a craft cross the Sun's sphere on this World): each
 * target's flight from the planet's sphere on its window's arrival hyperbola, the periapsis off the aim by
 * `share`, with the stack the departure would leave. Gated with the flights (SOLAR_SYSTEM_FLIGHTS=arrival or 1).
 */
describe.skipIf(!runs('arrival'))('the arrival legs: from the planet sphere on the window hyperbola into a bound orbit', () => {
  const PARK = 6371000 + 200000;
  it.each([
    ['mars', 'transfer-leo-200', 977493600, 1.5],
    ['venus', 'transfer-leo-200', 991573200, 1.5],
    ['callisto', 'transfer-albatross-leo-200', 948790800, 1.006],
    ['phobos', 'transfer-leo-200', 1119636000, 1],
  ] as const)('%s (%s, window from %i)', async (targetId, scenarioId, windowFrom, share) => {
    const start = await arrivalStart(targetId, windowFrom, PARK, share, targetId !== 'phobos');
    const r = await fly(scenarioId, targetId, start.startUt, start);
    expect(r.failure, r.log.join('\n')).toBeNull();
    expect(r.bodyId).toBe(targetId);
    expect(r.e).toBeLessThan(1);
    expect(r.periapsisAltitude).toBeGreaterThan(0);
  }, 3_600_000);
});

describe.skipIf(!runs('phobos'))('a transfer flight to a tiny moon: Phobos (SOI 16.6 km)', () => {
  // one day before the pilot's Lambert window of 2035-06-26 to Mars; the rendezvous after the capture at Mars
  it('the 6.5 km/s stack from a 200 km Earth orbit into a closed orbit about Phobos, between its highest ground and its sphere', async () => {
    const r = await fly('transfer-leo-200', 'phobos', 1119636000);
    expect(r.failure, r.log.join('\n')).toBeNull();
    expect(r.bodyId).toBe('phobos');
    expect(r.e).toBeLessThan(1);
    const { defs } = await loadStaged();
    const ph = defs.bodies['phobos']!;
    // periapsis above the highest ground, apoapsis inside the sphere (16.6 km): altitudes above the reference radius
    expect(r.periapsisAltitude).toBeGreaterThan(ph.terrain!.maxElevation);
    expect(ph.radius + r.apoapsisAltitude).toBeLessThan(16.6e3);
    expect(r.total).toBeLessThan(r.deltaVStart);
  }, 3_600_000);
});
