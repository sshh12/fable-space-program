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
import { refusalText } from '../../../src/sim/island/terrainPolicy';
import { createFsTileSource } from '../../../src/terrain/fsTileSource';
import { createTerrainProvider } from '../../../src/terrain/provider';
import { loadStaged, repoRoot } from './fixtures';
import { costed, cruiserOf, depotOf } from '../fleet/reachTable';
import { arrivalStart, departurePlane, refuelStart, type RefuelStart } from './flightPlane';

const TILES = path.join(repoRoot, 'data', 'tiles');
const GATE = process.env['SOLAR_SYSTEM_FLIGHTS'] ?? '';
/** What the island reports when the terrain authority refuses ground the clock is held for (the type refusalText takes). */
type TerrainRefusal = Parameters<typeof refusalText>[0];
const HAVE_TILES = existsSync(path.join(TILES, 'earth', 'manifest.json'));
const runs = (targetId: string): boolean => HAVE_TILES && (GATE === '1' || GATE.split(',').includes(targetId));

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
  /** How often the clock was held for an away body's ground (the island's `terrainPending`), and the wall time those holds took, s. */
  terrainHolds: number;
  terrainHoldSeconds: number;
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
  // No terrain is loaded by hand: the island holds its away body's ground before a member is within reach of it and
  // holds the clock until it is in (`terrainPending`, which the loop of runHeadless awaits). A refusal (the
  // provider's byte budget) never settles that promise, so the flight asks for it first and ends with its text.
  const session = createSession(defs, sc.id, { terrain });
  const log: string[] = [];
  const wall = (): string => `${((performance.now() - t0) / 1000).toFixed(0)} s`;
  let terrainHolds = 0;
  let terrainHoldSeconds = 0;
  const sim = new Proxy(session, {
    get(target, key): unknown {
      if (key === 'terrainPending')
        return (): Promise<void> | null => {
          // (the session's contract type does not state the member yet; the world and the local session both have it)
          const refused = (target as unknown as { terrainRefusal?: () => TerrainRefusal | null }).terrainRefusal?.() ?? null;
          if (refused) throw new Error(`terrain refused at ut ${target.peek().simUt.toFixed(3)}: ${refusalText(refused)}`);
          const pending = target.terrainPending();
          if (pending === null) return null;
          const from = performance.now();
          const ut = target.peek().simUt;
          return pending.then(() => {
            terrainHolds++;
            terrainHoldSeconds += (performance.now() - from) / 1000;
            // (the loads: tens of milliseconds each; the thousands of holds a planning pass near a moon makes settle in under one)
            if (performance.now() - from > 20) log.push(`${((ut - startUt) / 86400).toFixed(3)} d [${wall()}] terrain: the clock was held for ground for ${(performance.now() - from).toFixed(0)} ms of wall time (bodies loaded: ${terrain.loadedBodies().join(', ')})`);
          });
        };
      const value: unknown = Reflect.get(target, key, target);
      return typeof value === 'function' ? (value as (...args: unknown[]) => unknown).bind(target) : value;
    },
  });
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
  log.push(`end: ${run.reason}, body ${v.bodyId}, e ${s.readouts.eccentricity.toFixed(4)}, flown ${total.toFixed(0)} of ${deltaVStart.toFixed(0)} m/s, ${s.readouts.deltaVTotal.toFixed(0)} m/s left by the read-out, ${(run.simTime / 86400).toFixed(1)} d, ${wallSeconds.toFixed(0)} s wall; terrain holds ${terrainHolds}, ${terrainHoldSeconds.toFixed(2)} s of wall time; loaded at the end: ${terrain.loadedBodies().join(', ')}`);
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
    terrainHolds,
    terrainHoldSeconds,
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

describe.skipIf(!runs('dione'))('a second marginal body by flight: Dione from the high refuel orbit', () => {
  // The cheapest direct arc to Saturn departing in the 400 days from 2030-01-11 (1,718 days). Its asymptote at Saturn
  // lies 18.9 deg out of Dione's plane: a flyby would meet Dione at 8.2 km/s, so the pilot's planner takes the
  // CAPTURE SEQUENCE (hand-off section 6): the approach aimed prograde with its periapsis in Dione's plane, deep,
  // inside the rings' radii; the capture at Saturn as a finite burn into the far ellipse whose period phases with
  // Dione; one burn at the far node (the plane, the periapsis onto Dione's orbit, the timing); the tangent pass; the
  // match on Dione's orbit behind it; the closing and the closed orbit inside Dione's sphere. Three depot flights
  // (171.5 t) and four (full tanks). The flight this replaces (4874538) arrived against Dione's motion and stopped
  // at Saturn with 1,110 m/s left and about 2,200 still needed.
  it.each([3, 4])('the Albatross refuelled by %i depot flights, from the refuel orbit into a closed orbit about Dione', async (depots) => {
    const { defs, system } = await loadStaged();
    const sc0 = defs.scenarios['transfer-albatross-leo-200']!;
    if (sc0.start.kind !== 'orbit') throw new Error('not an orbit start');
    const load = await refuelledLoad('dione', depots);
    const start = await refuelStart('dione', 947581200, 947581200 + 400 * 86400, sc0.start.inclinationDeg, sc0.start.periapsisAltitude);
    expect(start.moonClearance).toBeGreaterThan(1.05);
    const r = await fly('transfer-albatross-leo-200', 'dione', start.startUt, undefined, { orbit: start.orbit, lh2: load.lh2, windowSpan: 40 * 86400 });
    const line = `refuel orbit: ${depots} depot flights, ${(load.lh2 / 1000).toFixed(1)} t LH2, ${load.deltaV.toFixed(0)} m/s; window ${((start.departUt - 947581200) / 86400).toFixed(0)} d after 2030-01-11, ${(start.arc.tof / 86400).toFixed(0)} d of flight; the Moon no nearer than ${start.moonClearance.toFixed(2)} of its sphere; left ${r.deltaVLeft.toFixed(0)} m/s`;
    const flownLine = `flown, m/s: ${Object.entries(r.flown)
      .map(([k, x]) => `${k} ${x.toFixed(1)}`)
      .join(', ')}`;
    if (process.env['SOLAR_SYSTEM_VERBOSE']) console.log([line, flownLine, `arrival: ${JSON.stringify(r.arrival)}`, `capture at the planet: ${JSON.stringify(r.planetCapture)}`].join('\n'));
    expect(r.failure, [line, ...r.log].join(String.fromCharCode(10))).toBeNull();
    const dione = defs.bodies['dione']!;
    const saturn = defs.bodies['saturn']!;
    const sphere = system.body('dione').soiRadius!;
    // a closed orbit about Dione, above its highest ground and inside its sphere
    expect(r.bodyId).toBe('dione');
    expect(r.e).toBeLessThan(1);
    expect(r.periapsisAltitude).toBeGreaterThan(dione.terrain?.maxElevation ?? 0);
    expect(dione.radius + r.apoapsisAltitude).toBeLessThan(sphere);
    expect(Math.abs(r.deltaVStart - load.deltaV)).toBeLessThan(0.01 * load.deltaV);
    // THE ARRIVAL, as planned far out: both ways costed, the capture sequence the cheaper by over 3 km/s, taken by cost
    const a = r.arrival!;
    expect(a, 'the arrival for a moon was planned').not.toBeNull();
    expect(a.choice).toBe('capture');
    expect(a.byCost).toBe(true);
    expect(a.flybyCost! - a.captureCost!).toBeGreaterThan(3000);
    expect(Math.abs((a.declination * 180) / Math.PI)).toBeGreaterThan(15);
    // the aim: a periapsis above the capture floor (the air's top plus a tenth, over the spheroid) and inside the
    // rings' inner radius less the clearance
    expect(a.periapsis).toBeGreaterThanOrEqual(a.periapsisFloor);
    expect(a.periapsis).toBeGreaterThan(a.captureFloor);
    expect(a.periapsis).toBeLessThan(0.98 * saturn.rings![0]!.innerRadius);
    // as flown: the capture orbit PROGRADE (under 90 deg to Dione's plane; the asymptote's 18.9 deg and the deep
    // periapsis make it 70 deg, which the far node turns), its apse line in Dione's plane within 0.5 deg, its
    // periapsis within 1 % of the aim, its apoapsis the phased one within 1 %
    expect((a.flownInclination * 180) / Math.PI).toBeLessThan(90);
    expect(Math.abs(a.flownInclination - a.inclination) * (180 / Math.PI)).toBeLessThan(3);
    expect(Math.abs((a.flownApseLatitude * 180) / Math.PI)).toBeLessThan(0.5);
    expect(Math.abs(a.flownPeriapsis - a.periapsis)).toBeLessThan(0.01 * a.periapsis);
    expect(Math.abs(a.flownApoapsis - a.phasedApoapsis)).toBeLessThan(0.01 * a.phasedApoapsis);
    // the capture at Saturn: a finite burn under the retrograde hold within 1 % of its plan and 3 % of the impulse,
    // above the floor, which is measured from the spheroid under its periapsis (the mean sphere is 2,036 km lower)
    const cap = r.planetCapture!;
    expect(cap, 'the capture at the planet was a finite burn').not.toBeNull();
    expect(Math.abs(cap.flownDeltaV - cap.plannedDeltaV)).toBeLessThan(0.01 * cap.plannedDeltaV);
    expect(cap.plannedDeltaV - cap.impulsive).toBeLessThan(0.03 * cap.impulsive);
    expect(cap.lowestAltitude).toBeGreaterThan(cap.floorAltitude);
    expect(a.captureFloor).toBeGreaterThan(saturn.radius + 1.1 * saturn.atmosphere!.simTop + 1500e3);
    // the pilot reckons the approach periapsis above the spheroid itself (its plan works in radii, on a burn not flown
    // yet); the map's periapsis marker (Marker.altitudeAsl) shows the same altitude within a kilometre
    expect(Math.abs(a.approachAltitudeOwn - a.approachAltitudeAsl)).toBeLessThan(1000);
    expect(Math.abs(a.approachAltitudeOwn - cap.approachAltitude)).toBeLessThan(50e3);
    // THE PHASING is the capture orbit's period, not a burn: the far-node burn's radial part (what the capture left
    // of the timing) is under 15 % of it, and the burn is within 10 % of the plan's impulse at the node
    expect(Math.abs(a.nodeRadial)).toBeLessThan(0.15 * a.nodeBurn);
    expect(Math.abs(a.nodeBurn - a.nodeDeltaV)).toBeLessThan(0.1 * a.nodeDeltaV);
    // the tangent pass: the moon met within 3 % of the speed the plan stated, two spheres behind it on its orbit (within a tenth)
    expect(Math.abs(a.meetingSpeed - a.relativeSpeed)).toBeLessThan(0.03 * a.relativeSpeed);
    expect(Math.abs(a.meetingDistance - 2 * sphere)).toBeLessThan(0.2 * sphere);
    // THE MARGIN by the propellant read-out: over 5 % of the load on three depot flights and on four
    expect(r.deltaVLeft).toBeGreaterThan(0.05 * r.deltaVStart);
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
    // THE ARRIVAL: decided by cost, both costs in the record. Jupiter's approach lies 7.5 deg out of Callisto's plane:
    // the flyby (flown until af918e5: 320 m/s left) meets Callisto at 5.0 km/s, the capture sequence at 2.7 km/s
    const a = r.arrival!;
    expect(a, 'the arrival for a moon was planned').not.toBeNull();
    expect(a.byCost).toBe(true);
    expect(a.flybyCost).not.toBeNull();
    expect(a.captureCost).not.toBeNull();
    expect(a.choice).toBe(a.captureCost! < a.flybyCost! ? 'capture' : 'flyby');
    // the long capture burn (at Jupiter by the capture sequence, at Callisto by the flyby): a finite burn under the
    // retrograde hold, within 1 % of its plan and 3 % of the impulse, above its floor
    const cap = a.choice === 'capture' ? r.planetCapture! : r.capture!;
    expect(cap, 'the capture was flown as a finite burn').not.toBeNull();
    expect(Math.abs(cap.flownDeltaV - cap.plannedDeltaV)).toBeLessThan(0.01 * cap.plannedDeltaV);
    expect(cap.plannedDeltaV - cap.impulsive).toBeLessThan(0.03 * cap.impulsive);
    expect(cap.lowestAltitude).toBeGreaterThan(cap.floorAltitude);
    if (a.choice === 'flyby') expect(Math.abs(r.periapsisAltitude - cap.lowestAltitude)).toBeLessThan(5e3);
    else {
      // the capture orbit prograde, its apse line in Callisto's plane; the far-node burn within 10 % of the plan's
      expect((a.flownInclination * 180) / Math.PI).toBeLessThan(90);
      expect(Math.abs((a.flownApseLatitude * 180) / Math.PI)).toBeLessThan(0.5);
      expect(Math.abs(a.nodeBurn - a.nodeDeltaV)).toBeLessThan(0.1 * a.nodeDeltaV);
    }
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
    ['mars', 'transfer-leo-200', 977493600, 1.5, 'planner'],
    ['venus', 'transfer-leo-200', 991573200, 1.5, 'planner'],
    // Callisto both ways from the same start (a hyperbola set for the flyby): the flyby asked for, and the planner's own choice
    ['callisto', 'transfer-albatross-leo-200', 948790800, 1.006, 'flyby'],
    ['callisto', 'transfer-albatross-leo-200', 948790800, 1.006, 'planner'],
    ['phobos', 'transfer-leo-200', 1119636000, 1, 'planner'],
  ] as const)('%s (%s, window from %i, periapsis share %f, arrival by %s)', async (targetId, scenarioId, windowFrom, share, way) => {
    const start = await arrivalStart(targetId, windowFrom, PARK, share, targetId !== 'phobos');
    const r = await fly(scenarioId, targetId, start.startUt, start, undefined, way === 'planner' ? {} : { arrival: way });
    if (process.env['SOLAR_SYSTEM_VERBOSE'] && r.arrival) console.log(`arrival: ${JSON.stringify(r.arrival)}`);
    if (way !== 'planner') {
      expect(r.arrival!.choice).toBe(way);
      expect(r.arrival!.byCost).toBe(false);
    }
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
