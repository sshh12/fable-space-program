/**
 * THE REACHABILITY TABLE OF THE FLEET ON THE LIVE LIBRARY (ARCHITECTURE 8.1, 9.1; package bodies-activation).
 *
 * For every body of data/defs other than the launch body: the cheapest profile of the fleet that reaches a bound
 * orbit about it, the delta-v it requires, the delta-v the ship has with that profile, and the margin. The rule
 * is fleet-data's reach table as corrected from flights (tests/unit/fleet/reachTable.ts, docs/handoff/
 * fleet-data.md, REACH ROUND 3): the deep-space ship (the Albatross: `analyzeVehicle`) against `deltaVToOrbit`
 * of every body, with the fewest depot flights that close, the losses planned or modelled per leg, a moon's
 * arrival costed by the model and by the transfer pilot's planner, and depots kept docked as drop tanks where
 * full tanks are not enough. This tool runs that rule ON THE LIVE LIBRARY once that is the Sun-rooted set of
 * data/defs; while the activation is not made (it was taken back at 8cf3a12e), on the library the activation
 * would make live, data/staged laid over data/defs, and its first line says which. Beside each row it states
 * HOW IT IS PROVEN:
 *
 *   flight        the transfer pilot has flown the body under real physics (tests/unit/solar-system/
 *                 transferFlight.test.ts: Mars, Venus, Phobos, Callisto, Mercury, Dione), or the row's whole
 *                 profile from the refuel orbit (fleet-data's FLOWN: Mercury, Dione);
 *   calculation   the row closes only with depots docked as drop tanks, which no flight can start from until
 *                 contact-docking (reach by calculation; flight pending a docked start): marked, not hidden;
 *   plan          everything else: the planner's or the model's numbers, unflown.
 *
 * A body with no profile of positive margin is a BLOCKER (tests/unit/reachability fails on it; it is reported,
 * never relaxed).
 *
 *   node tools/dev/heavy.mjs --class=cpu -- npx tsx tools/sim/reachability.ts        (the table as Markdown, about two minutes)
 */
import type { DefLibrary } from '@/core/contracts/defs';
import { deltaVToOrbit, launchBodyOf } from '@/sim/nav/reach';
import { ARRIVAL_CONFIRMED_BY_FLIGHT, FLOWN, reachTable, type ReachRow } from '../../tests/unit/fleet/reachTable';
import { loadLibrary, loadLibraryOver } from './realWorld';

/** The ship of the table (fleet-data's cruiser) and the vehicle that flies its depots. */
export const REACH_VEHICLE = 'meridian-albatross';
export const DEPOT_VEHICLE = 'meridian-pelican-heavy';
/** The most depot flights a profile may take (the lead's rule: every body within six). */
export const MAX_DEPOT_FLIGHTS = 6;
/** Whole transfers flown by the transfer pilot (docs/handoff/solar-system-sim.md, section 6; its flight test). */
export const TRANSFER_FLIGHTS: readonly string[] = ['mars', 'venus', 'phobos', 'callisto', 'mercury', 'dione'];

export type ReachProof = 'flight' | 'calculation' | 'plan';

export interface ReachabilityRow {
  bodyId: string;
  /** The ship that makes the transfer, and the depot flights that refuel it in the high orbit (0: none). */
  vehicle: string;
  depotFlights: number;
  /** Of those, the depots kept docked as drop tanks for the departure. */
  dropTanks: number;
  /** The capture is an aerobraking pass (`deltaVToOrbit`). */
  aerobraking: boolean;
  /** Delta-v of the profile from where its tanks were last filled (low orbit, or the refuel orbit), m/s. */
  required: number;
  /** Delta-v the ship has there with the profile's propellant, m/s. */
  available: number;
  /** The margin of the profile, m/s: the smaller of what is left before and after the refuel. */
  margin: number;
  /** Under 5 % of the cost (fleet-data's MARGINAL). */
  marginal: boolean;
  evidence: ReachRow['evidence'];
  proof: ReachProof;
  /** What a by-calculation row waits for, or a lead decision on the row. */
  note: string | null;
}

export interface Reachability {
  root: string;
  bodies: number;
  launchBody: string;
  rows: ReachabilityRow[];
  /** Bodies with no profile of positive margin, with the shortfall (m/s): the blockers. */
  blockers: { bodyId: string; shortfall: number }[];
}

/** The table on a library (the live one: `loadLibrary()` of tools/sim/realWorld.ts). */
export function reachability(defs: DefLibrary): Reachability {
  const launchBody = launchBodyOf(defs);
  const table = reachTable(defs);
  const rows: ReachabilityRow[] = table.rows.map((r) => {
    const flown = TRANSFER_FLIGHTS.includes(r.bodyId) || FLOWN[r.bodyId] !== undefined || ARRIVAL_CONFIRMED_BY_FLIGHT[r.bodyId] !== undefined;
    const proof: ReachProof = r.dropTank ? 'calculation' : flown ? 'flight' : 'plan';
    return {
      bodyId: r.bodyId,
      vehicle: REACH_VEHICLE,
      depotFlights: r.depots,
      dropTanks: r.dropTanks ?? 0,
      aerobraking: deltaVToOrbit(defs, r.bodyId).aerobraked,
      required: r.depots === 0 ? r.direct : r.after,
      available: r.deltaVWith,
      margin: r.margin,
      marginal: r.marginal,
      evidence: r.evidence,
      proof,
      note: r.pending ?? (r.decision ? `lead decision ${r.decision.date}: ${r.decision.decision}` : null),
    };
  });
  const blockers = rows.filter((r) => !(r.margin > 0)).map((r) => ({ bodyId: r.bodyId, shortfall: -r.margin }));
  return { root: defs.rootBodyId, bodies: Object.keys(defs.bodies).length, launchBody, rows, blockers };
}

/** The table as Markdown, the smallest margin first. */
export function reachabilityMarkdown(t: Reachability): string {
  const f = (x: number): string => Math.round(x).toLocaleString('en-US');
  const lines = [
    '| Body | Vehicle | Depot flights (as drop tanks) | Aerobraking | Required, m/s | Available, m/s | Margin, m/s | Proof | Evidence |',
    '|---|---|---|---|---|---|---|---|---|',
  ];
  for (const r of [...t.rows].sort((a, b) => a.margin - b.margin))
    lines.push(
      `| ${r.bodyId} | ${r.vehicle} | ${r.depotFlights}${r.dropTanks ? ` (${r.dropTanks})` : ''} | ${r.aerobraking ? 'yes' : 'no'} | ${f(r.required)} | ${f(r.available)} | ${f(r.margin)}${r.marginal ? ' MARGINAL' : ''} | ${r.proof === 'calculation' ? 'BY CALCULATION' : r.proof} | ${r.evidence} |`,
    );
  return lines.join('\n');
}

if (process.argv[1]?.split('\\').join('/').endsWith('tools/sim/reachability.ts')) {
  // The live library where it is the Sun-rooted one (its root is the star); until the activation, the library
  // the activation would make live: data/staged laid over data/defs. The first line says which.
  const live = await loadLibrary();
  const activated = live.bodies[live.rootBodyId]!.emission !== null;
  const defs = activated ? live : await loadLibraryOver();
  const t = reachability(defs);
  console.log(`${activated ? 'THE LIVE LIBRARY (data/defs)' : 'NOT ACTIVATED: the library the activation would make live (data/staged over data/defs)'}: root ${t.root}, ${t.bodies} bodies, launch body ${t.launchBody}; ${t.rows.length} rows; ship ${REACH_VEHICLE}, depots by ${DEPOT_VEHICLE}`);
  console.log('');
  console.log(reachabilityMarkdown(t));
  console.log('');
  const by = (p: ReachProof): string => t.rows.filter((r) => r.proof === p).map((r) => r.bodyId).join(', ');
  console.log(`by flight: ${by('flight')}`);
  console.log(`BY CALCULATION (flight pending a docked start): ${by('calculation')}`);
  console.log(`by plan (unflown): ${by('plan')}`);
  console.log(`REACHABILITY ${JSON.stringify({ root: t.root, bodies: t.bodies, rows: t.rows.length, blockers: t.blockers, smallest: [...t.rows].sort((a, b) => a.margin - b.margin).slice(0, 5).map((r) => ({ bodyId: r.bodyId, margin: Math.round(r.margin), depotFlights: r.depotFlights, dropTanks: r.dropTanks, proof: r.proof })) })}`);
  if (t.blockers.length) {
    console.log(`\nBLOCKER: no profile of positive margin for ${t.blockers.map((b) => `${b.bodyId} (short by ${Math.round(b.shortfall)} m/s)`).join(', ')}`);
    process.exit(1);
  }
}
