/**
 * Fixture of the chain search's test against brute force (tests/unit/solar-system/chainApproach.test.ts; review
 * 1 of solar-system-sim, finding 9, its probe C6, and review 2, N7): 300 pairs of conic chains about the Earth
 * from one seeded generator, and a brute force that owes the search nothing: the separation of the two chains
 * every second by a propagator of its own (Kepler's equation by Newton's method from the last answer, on the
 * conic elements of each patch), every discrete minimum refined to the millisecond.
 *
 * The five families, sixty pairs each:
 *  - 'leo': two low orbits 300 to 800 km up within 40 km and 3 degrees of each other, three revolutions;
 *  - 'hyp-leo': a hyperbola (periapsis 200 to 30,000 km up) against a low orbit, six days about its periapsis;
 *  - 'hyp-hyp': two hyperbolas whose periapses lie within an hour of each other, four days;
 *  - 'ell-ell': two ellipses of ten days (periapsis 300 to 60,000 km up) at any phase, twenty days: their
 *    approaches are far and shallow (tens of thousands of kilometres);
 *  - 'ell-peri': two ellipses of ten days with low periapses within an hour of each other, in nearly one plane,
 *    eleven days: what they do to each other happens in minutes, inside one interval of a ten-day grid.
 */
import type { ManeuverNode } from '../../../src/core/contracts/sim';
import { DEG } from '../../../src/core/math/scalar';
import { v3, type Vec3 } from '../../../src/core/math/vec3';
import type { BodySystem } from '../../../src/sim/bodies/bodySystem';
import { makeOrbit, propagate } from '../../../src/sim/orbit/kepler';
import { predictPatchesWithOrbits, type PatchWithOrbit } from '../../../src/sim/orbit/patches';
import { utOf } from './fixtures';

export type ChainFamily = 'leo' | 'hyp-leo' | 'hyp-hyp' | 'ell-ell' | 'ell-peri';

export interface ChainPair {
  family: ChainFamily;
  index: number;
  own: PatchWithOrbit[];
  target: PatchWithOrbit[];
  /** The common span of the two chains. */
  t0: number;
  t1: number;
}

/** A small seeded generator (mulberry32): the same 300 pairs in every run. */
function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** The 300 pairs (sixty of each family, in the order of the module comment). */
export function chainPairs(sys: BodySystem): ChainPair[] {
  const earth = sys.rootId;
  const mu = sys.body(earth).mu;
  const R = sys.body(earth).radius;
  const ut = utOf(2030, 1, 1);
  const rnd = seeded(20261201);
  const u = (lo: number, hi: number): number => lo + (hi - lo) * rnd();
  /** The state at `ut` of a conic about the Earth: periapsis radius, eccentricity, orientation, time of periapsis. */
  const state = (rp: number, e: number, inc: number, node: number, argPe: number, tPe: number): { bodyId: string; r: Vec3; v: Vec3 } => {
    const X = { x: Math.cos(node), y: Math.sin(node), z: 0 };
    const Y = { x: -Math.sin(node) * Math.cos(inc), y: Math.cos(node) * Math.cos(inc), z: Math.sin(inc) };
    const P = v3.add(v3.scale(X, Math.cos(argPe)), v3.scale(Y, Math.sin(argPe)));
    const Q = v3.add(v3.scale(X, -Math.sin(argPe)), v3.scale(Y, Math.cos(argPe)));
    const s = propagate(makeOrbit(earth, mu, v3.scale(P, rp), v3.scale(Q, Math.sqrt((mu * (1 + e)) / rp)), tPe), ut);
    return { bodyId: earth, r: s.r, v: s.v };
  };
  /** A chain over `span` seconds: the predictor's current list to a node at the end (an open patch to that horizon). */
  const chain = (s: { bodyId: string; r: Vec3; v: Vec3 }, span: number): PatchWithOrbit[] => {
    const node: ManeuverNode = { id: 'end', ut: ut + span, dv: { prograde: 0, normal: 0, radial: 0 } };
    return predictPatchesWithOrbits(sys, s, ut, [node], { maxPatches: 16, horizon: span }).current;
  };
  const out: ChainPair[] = [];
  const add = (family: ChainFamily, index: number, a: { bodyId: string; r: Vec3; v: Vec3 }, b: { bodyId: string; r: Vec3; v: Vec3 }, span: number): void => {
    const own = chain(a, span);
    const target = chain(b, span);
    out.push({ family, index, own, target, t0: ut, t1: Math.min(own[own.length - 1]!.patch.tEnd, target[target.length - 1]!.patch.tEnd) });
  };
  for (let i = 0; i < 60; i++) {
    const ra = R + u(300e3, 800e3);
    const rb = ra + u(-40e3, 40e3);
    const inc = u(0, 98) * DEG;
    const node = u(0, 360) * DEG;
    const a = state(ra, u(0, 0.01), inc, node, u(0, 360) * DEG, ut - u(0, 5000));
    const b = state(rb, u(0, 0.01), inc + u(-3, 3) * DEG, node + u(-3, 3) * DEG, u(0, 360) * DEG, ut - u(0, 5000));
    add('leo', i, a, b, 3 * 2 * Math.PI * Math.sqrt(Math.max(ra, rb) ** 3 / mu));
  }
  for (let i = 0; i < 60; i++) {
    const span = 6 * 86400;
    const a = state(R + u(200e3, 30000e3), u(1.05, 2.5), u(0, 180) * DEG, u(0, 360) * DEG, u(0, 360) * DEG, ut + u(0.2, 0.8) * span);
    const b = state(R + u(300e3, 800e3), u(0, 0.01), u(0, 98) * DEG, u(0, 360) * DEG, u(0, 360) * DEG, ut - u(0, 5000));
    add('hyp-leo', i, a, b, span);
  }
  for (let i = 0; i < 60; i++) {
    const span = 4 * 86400;
    const tPe = ut + u(0.3, 0.7) * span;
    const inc = u(0, 180) * DEG;
    const node = u(0, 360) * DEG;
    const arg = u(0, 360) * DEG;
    const a = state(R + u(200e3, 20000e3), u(1.1, 2.5), inc, node, arg, tPe);
    const b = state(R + u(200e3, 20000e3), u(1.1, 2.5), inc + u(-20, 20) * DEG, node + u(-20, 20) * DEG, arg + u(-30, 30) * DEG, tPe + u(-3600, 3600));
    add('hyp-hyp', i, a, b, span);
  }
  const period = 10 * 86400;
  const sma = Math.cbrt(mu * (period / (2 * Math.PI)) ** 2);
  for (let i = 0; i < 60; i++) {
    const rpa = R + u(300e3, 60000e3);
    const rpb = R + u(300e3, 60000e3);
    const inc = u(0, 60) * DEG;
    const node = u(0, 360) * DEG;
    const arg = u(0, 360) * DEG;
    const a = state(rpa, 1 - rpa / sma, inc, node, arg, ut + u(0, period));
    const b = state(rpb, 1 - rpb / (sma * u(0.97, 1.03)), inc + u(-15, 15) * DEG, node + u(-15, 15) * DEG, arg + u(-40, 40) * DEG, ut + u(0, period));
    add('ell-ell', i, a, b, 20 * 86400);
  }
  for (let i = 0; i < 60; i++) {
    const rpa = R + u(300e3, 3000e3);
    const rpb = rpa + u(-200e3, 400e3);
    const inc = u(0, 60) * DEG;
    const node = u(0, 360) * DEG;
    const arg = u(0, 360) * DEG;
    const tPe = ut + u(0.3, 0.7) * period;
    const a = state(rpa, 1 - rpa / sma, inc, node, arg, tPe);
    const b = state(rpb, 1 - rpb / (sma * u(0.99, 1.01)), inc + u(-6, 6) * DEG, node + u(-6, 6) * DEG, arg + u(-12, 12) * DEG, tPe + u(-3600, 3600));
    add('ell-peri', i, a, b, 11 * 86400);
  }
  return out;
}

/** One patch for the brute force: its conic, propagated by Kepler's equation with Newton's method from the last answer. */
class Leg {
  readonly tStart: number;
  readonly bodyId: string;
  private readonly e: number;
  private readonly a: number;
  private readonly b: number;
  private readonly n: number;
  private readonly tp: number;
  private readonly P: Vec3;
  private readonly Q: Vec3;
  private readonly closed: boolean;
  /** The last answer (the eccentric or the hyperbolic anomaly), and the mean anomaly it was the answer to. */
  private last = 0;
  private lastM = Infinity;

  constructor(p: PatchWithOrbit) {
    const c = p.orbit.conic;
    if (!Number.isFinite(c.a) || p.orbit.radial) throw new Error('chainPairs: a parabola or a radial path has no brute force here');
    this.tStart = p.patch.tStart;
    this.bodyId = p.patch.bodyId;
    this.e = c.e;
    this.closed = c.period !== null;
    this.a = Math.abs(c.a);
    this.b = this.a * Math.sqrt(Math.abs(1 - c.e * c.e));
    this.n = Math.sqrt(c.mu / (this.a * this.a * this.a));
    this.tp = c.tPeriapsis;
    this.P = c.P;
    this.Q = c.Q;
  }

  /** Kepler's equation E - e sin E = M by Newton's method from `from`. */
  private eccentricAnomaly(M: number, from: number): number {
    const e = this.e;
    let E = from;
    for (let k = 0; k < 80; k++) {
      const d = (E - e * Math.sin(E) - M) / (1 - e * Math.cos(E));
      E -= d;
      if (Math.abs(d) < 1e-15 * Math.max(1, Math.abs(E))) break;
    }
    return E;
  }

  /** The position at `t` in the frame of the patch's body, into `out`. */
  at(t: number, out: Vec3): void {
    const e = this.e;
    let x: number;
    let y: number;
    if (this.closed) {
      let M = (this.n * (t - this.tp)) % (2 * Math.PI);
      if (M > Math.PI) M -= 2 * Math.PI;
      else if (M < -Math.PI) M += 2 * Math.PI;
      // From the last answer when it is near (one second on); else from the far end of the half turn, from where
      // Newton's method comes down on the root without overshooting (E - e sin E is convex there), at any eccentricity.
      const far = M >= 0 ? Math.PI : -Math.PI;
      let E = this.eccentricAnomaly(M, Math.abs(M - this.lastM) < 0.01 ? this.last : far);
      if (!(Math.abs(E - e * Math.sin(E) - M) < 1e-11)) E = this.eccentricAnomaly(M, far);
      if (!(Math.abs(E - e * Math.sin(E) - M) < 1e-11)) throw new Error(`chainPairs: Kepler's equation not solved (e ${e}, M ${M})`);
      this.last = E;
      this.lastM = M;
      x = this.a * (Math.cos(E) - e);
      y = this.b * Math.sin(E);
    } else {
      const M = this.n * (t - this.tp);
      // (e sinh H - H is convex for H > 0 and rising everywhere: from asinh(M / e), which lies short of the root,
      // one step of Newton's method passes it and the rest come down on it.)
      let H = Math.abs(this.last) < 50 && Math.abs(e * Math.sinh(this.last) - this.last - M) < 1 ? this.last : Math.asinh(M / e);
      for (let k = 0; k < 80; k++) {
        const d = (e * Math.sinh(H) - H - M) / (e * Math.cosh(H) - 1);
        H -= d;
        if (Math.abs(d) < 1e-15 * Math.max(1, Math.abs(H))) break;
      }
      if (!(Math.abs(e * Math.sinh(H) - H - M) < 1e-9 * Math.max(1, Math.abs(M)))) throw new Error(`chainPairs: the hyperbolic Kepler equation not solved (e ${e}, M ${M})`);
      this.last = H;
      x = this.a * (e - Math.cosh(H));
      y = this.b * Math.sinh(H);
    }
    out.x = x * this.P.x + y * this.Q.x;
    out.y = x * this.P.y + y * this.Q.y;
    out.z = x * this.P.z + y * this.Q.z;
  }
}

/** The separation of two chains at any instant of their common span, by the brute force's own propagator. */
export function separationOf(sys: BodySystem, own: readonly PatchWithOrbit[], target: readonly PatchWithOrbit[]): (t: number) => number {
  const a = own.map((p) => new Leg(p));
  const b = target.map((p) => new Leg(p));
  let ia = 0;
  let ib = 0;
  const ra = v3.zero();
  const rb = v3.zero();
  const seek = (legs: Leg[], i: number, t: number): number => {
    while (i + 1 < legs.length && t >= legs[i + 1]!.tStart) i++;
    while (i > 0 && t < legs[i]!.tStart) i--;
    return i;
  };
  return (t: number): number => {
    ia = seek(a, ia, t);
    ib = seek(b, ib, t);
    const la = a[ia]!;
    const lb = b[ib]!;
    la.at(t, ra);
    lb.at(t, rb);
    let dx = rb.x - ra.x;
    let dy = rb.y - ra.y;
    let dz = rb.z - ra.z;
    if (la.bodyId !== lb.bodyId) {
      const off = sys.stateRelative(lb.bodyId, la.bodyId, t).r;
      dx += off.x;
      dy += off.y;
      dz += off.z;
    }
    return Math.sqrt(dx * dx + dy * dy + dz * dz);
  };
}

/**
 * Brute force: `D` every second from `t0` to `t1`, the first `count` discrete minima, each refined by a parabola
 * through its three samples and then to the millisecond around it.
 */
export function bruteMinima(D: (t: number) => number, t0: number, t1: number, count: number): { t: number; d: number }[] {
  const out: { t: number; d: number }[] = [];
  let dPrev = D(t0);
  let tCur = t0 + 1;
  let dCur = D(tCur);
  for (let t = tCur + 1; t <= t1 && out.length < count; t += 1) {
    const d = D(t);
    if (dCur < dPrev && dCur <= d) {
      const bend = dPrev - 2 * dCur + d;
      const x = bend > 0 ? tCur + (dPrev - d) / (2 * bend) : tCur;
      let best = { t: x, d: D(x) };
      for (let k = -100; k <= 100; k++) {
        const tt = x + k * 1e-3;
        const dd = D(tt);
        if (dd < best.d) best = { t: tt, d: dd };
      }
      out.push(best);
    }
    dPrev = dCur;
    tCur = t;
    dCur = d;
  }
  return out;
}
