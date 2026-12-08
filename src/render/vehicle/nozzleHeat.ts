/**
 * THE HEAT OF AN ENGINE'S RADIATIVELY COOLED NOZZLE SECTION (presentation state of the vessel feature; nothing
 * of it is simulation). A nozzle glows by its temperature and cools: after cut-off the glow falls through orange
 * and dull red to nothing in a time the part's data states, the same whether the seconds pass at x1, under
 * physics warp or on rails - the state is advanced by the universe's time, and one step of N seconds is the same
 * as any number of steps that add up to N (the law is solved, not stepped).
 *
 * THE LAW. The hot section is a thin wall that radiates from its outer face and is heated from the gas side while
 * the engine fires:
 *
 *     C dT/dt = q_gas - e sigma (T^4 - Tc^4)
 *
 * C the wall's heat capacity per area (J m^-2 K^-1: density x thickness x specific heat), e its emissivity, Tc
 * the temperature of the space it radiates to (`coldTemp`). In a steady burn the wall stands where the gas side's
 * flux is radiated away: q_gas = e sigma (Teq^4 - Tc^4), Teq = `hotTemp` at full thrust; the gas side's heat
 * transfer goes with the chamber pressure to the power 0.8 (Bartz) and the radiated flux with T^4, so at a throttle
 * t the wall stands at hotTemp * t^0.2 (never under Tc). Both cases are then the one equation
 *
 *     dT/dt = -k (T^4 - a^4),   k = e sigma / C,   a = Teq(t) firing, Tc off,
 *
 * whose solution is G(T(t)) = G(T(0)) - k t with G(T) = [ln(|T - a| / (T + a)) - 2 atan(T / a)] / (4 a^3) (dG/dT
 * = 1 / (T^4 - a^4)): T is found from it by bisection between where it was and a, which it approaches and never
 * crosses.
 */
import type { Params } from './parts/types';

/** Stefan-Boltzmann constant, W m^-2 K^-4. */
const SIGMA = 5.670374419e-8;

/** The radiatively cooled wall of a nozzle, as an engine's visual file states it (`engine.liquid`'s params). */
export interface NozzleWall {
  /** Wall temperature in a steady full-thrust burn, K. */
  hotTemp: number;
  /** Temperature of the space the wall radiates to, K: where it settles when the engine is off. */
  coldTemp: number;
  /** Heat capacity of the wall per area, J m^-2 K^-1 (density x thickness x specific heat). */
  heatCapacity: number;
  /** Emissivity of its radiating face. */
  emissivity: number;
}

/** The wall of an engine's visual file (`where` names it): `hotTemp`, `coldTemp`, `wallHeatCapacity`, `wallEmissivity`, all required. */
export function nozzleWallOf(P: Params, where: string): NozzleWall {
  const wall = { hotTemp: P.num('hotTemp'), coldTemp: P.num('coldTemp'), heatCapacity: P.num('wallHeatCapacity'), emissivity: P.num('wallEmissivity') };
  if (!(wall.coldTemp > 0) || !(wall.heatCapacity > 0) || !(wall.emissivity > 0) || wall.emissivity > 1) throw new Error(`${where}: the nozzle's wall needs coldTemp and wallHeatCapacity over 0 and wallEmissivity in (0, 1]`);
  if (!(wall.hotTemp > wall.coldTemp)) throw new Error(`${where}: hotTemp ${wall.hotTemp} K is not above coldTemp ${wall.coldTemp} K`);
  return wall;
}

/** Where the wall stands in a steady burn at a throttle (0..1), K. */
export function nozzleEquilibrium(wall: NozzleWall, throttle: number): number {
  const t = Math.max(0, Math.min(1, throttle));
  return Math.max(wall.coldTemp, wall.hotTemp * Math.pow(t, 0.2));
}

/** G of the law (above), for T on one side of a. */
const lawG = (T: number, a: number): number => (Math.log(Math.abs(T - a) / (T + a)) - 2 * Math.atan(T / a)) / (4 * a * a * a);

/**
 * The wall's temperature `dt` seconds after it stood at `T`, firing at `throttle` (or off) all that time. Exact for
 * any dt: stepping by dt1 and then dt2 gives what one step of dt1 + dt2 gives (to a millionth of a kelvin).
 */
export function stepNozzleTemp(wall: NozzleWall, T: number, firing: boolean, throttle: number, dt: number): number {
  const a = firing ? nozzleEquilibrium(wall, throttle) : wall.coldTemp;
  const T0 = Math.max(T, 1);
  if (!(dt > 0) || T0 === a) return T0;
  const k = (wall.emissivity * SIGMA) / wall.heatCapacity;
  const target = lawG(T0, a) - k * dt;
  // Between where it stood and a (exclusive): G runs monotonically there, to -infinity at a. Closer to a than a
  // millionth of a kelvin, it stands at a.
  const edge = a + (T0 > a ? 1e-6 : -1e-6);
  if (Math.abs(T0 - a) <= 1e-6 || lawG(edge, a) >= target) return a;
  let near = edge;
  let far = T0;
  for (let i = 0; i < 80; i++) {
    const mid = 0.5 * (near + far);
    if (lawG(mid, a) > target) far = mid;
    else near = mid;
    if (Math.abs(far - near) < 1e-9) break;
  }
  return 0.5 * (near + far);
}

/** Seconds the wall takes to cool from `from` to `to` K with the engine off (the law solved for the time). */
export function nozzleCoolingSeconds(wall: NozzleWall, from: number, to: number): number {
  const a = wall.coldTemp;
  if (!(from > to) || !(to > a)) return to > a ? 0 : Infinity;
  const k = (wall.emissivity * SIGMA) / wall.heatCapacity;
  return (lawG(from, a) - lawG(to, a)) / k;
}
