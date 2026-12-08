/**
 * The clouds of a deck move and never wind up (planet-render round 1, decision P4). The map is fixed in the
 * body's frame, which turns with the body's rotation model (System III); on top of it each latitude drifts at
 * the angular rate of its zonal wind, omega = u / rho (rho = distance from the spin axis on the ellipsoid). A
 * drift that accumulated with time would shear the map without bound; instead the map is drawn as TWO PHASES of
 * one period T, each displaced by omega x (f - 1/2) x T where f runs from 0 to 1 over its period, the second
 * half a period behind the first, blended with triangle weights that are 0 where a phase restarts. So:
 *   - no point of the map is ever displaced further than |omega| T / 2 from where the map holds it, and two
 *     latitudes never shear by more than (omega_max - omega_min) T / 2, however long the universe runs and
 *     however fast time is warped (the phase depends on the universe's time alone: every player sees the same
 *     deck);
 *   - within a phase every feature moves at its wind's rate; what the eye sees is drift, cross-faded once a
 *     half period.
 * Pure float64, unit-tested.
 */
import type { ZonalWindTable } from './data';

/** Rows of the angular-rate table: planetocentric latitudes -90 .. 90 deg every FLOW_LAT_STEP_DEG. */
export const FLOW_LAT_STEP_DEG = 2;
export const FLOW_LAT_ROWS = 180 / FLOW_LAT_STEP_DEG + 1;

const DEG = Math.PI / 180;

/** Wind (m/s) of a table at a latitude in the table's own convention: linear between its points. */
export function windAt(table: ZonalWindTable, latDeg: number): number {
  const lat = table.latitudeDeg;
  const u = table.eastwardMps;
  if (latDeg <= lat[0]!) return u[0]!;
  for (let i = 1; i < lat.length; i++) {
    if (latDeg <= lat[i]!) {
      const t = (latDeg - lat[i - 1]!) / (lat[i]! - lat[i - 1]!);
      return u[i - 1]! + (u[i]! - u[i - 1]!) * t;
    }
  }
  return u[u.length - 1]!;
}

/** Planetographic latitude (deg) of a planetocentric one on the spheroid a, c: tan(g) = (a / c)^2 tan(c). */
export function planetographicDeg(centricDeg: number, a: number, c: number): number {
  if (Math.abs(centricDeg) >= 90) return centricDeg;
  return Math.atan(((a * a) / (c * c)) * Math.tan(centricDeg * DEG)) / DEG;
}

/**
 * Angular rate of the zonal drift (rad/s, eastward, relative to the rotation model) at the planetocentric
 * latitudes of the table rows (-90 .. 90 deg every FLOW_LAT_STEP_DEG): u / rho on the spheroid a, c.
 */
export function zonalRates(table: ZonalWindTable, a: number, c: number): Float64Array {
  const out = new Float64Array(FLOW_LAT_ROWS);
  for (let i = 0; i < FLOW_LAT_ROWS; i++) {
    const latC = -90 + i * FLOW_LAT_STEP_DEG;
    if (Math.abs(latC) >= 90) continue;
    const phi = latC * DEG;
    const r = (a * c) / Math.sqrt(c * c * Math.cos(phi) ** 2 + a * a * Math.sin(phi) ** 2);
    const rho = r * Math.cos(phi);
    const lat = table.latitude === 'planetographic' ? planetographicDeg(latC, a, c) : latC;
    out[i] = windAt(table, lat) / rho;
  }
  return out;
}

export interface FlowPhases {
  /** Time (s) by which each phase's displacement is omega x shift: (f - 1/2) x T, f = the phase's place in its period. */
  shift: [number, number];
  /** Blend weights of the two phases (sum 1; a phase's weight is 0 where it restarts). */
  weight: [number, number];
}

/** The two phases at universe time `ut` (s) for a period `periodS` (s). A function of the time alone. */
export function flowPhases(ut: number, periodS: number): FlowPhases {
  const x = ut / periodS;
  const f0 = x - Math.floor(x);
  const f1raw = f0 + 0.5;
  const f1 = f1raw >= 1 ? f1raw - 1 : f1raw;
  const w0 = 1 - Math.abs(2 * f0 - 1);
  return { shift: [(f0 - 0.5) * periodS, (f1 - 0.5) * periodS], weight: [w0, 1 - w0] };
}

/** The bounds of the flow: the largest displacement of a point (rad) and the largest shear between two latitudes (rad). */
export function flowBounds(rates: Float64Array, periodS: number): { maxShiftRad: number; maxShearRad: number } {
  let lo = 0;
  let hi = 0;
  let abs = 0;
  for (const w of rates) {
    lo = Math.min(lo, w);
    hi = Math.max(hi, w);
    abs = Math.max(abs, Math.abs(w));
  }
  return { maxShiftRad: (abs * periodS) / 2, maxShearRad: ((hi - lo) * periodS) / 2 };
}
