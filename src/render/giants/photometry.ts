/**
 * The deck's brightness at full phase (planet-render round 1, decision P3): THE RULE, applied once a body at load
 * as one factor k on its cloud-top map (the deck shader multiplies the map by it):
 *
 *   k is the factor that makes the disc at phase angle 0 - the deck (a Lambert surface, the frame's terrain
 *   material) seen through its shell - have the body's geometric albedo `render.geometricAlbedo`, in luminance:
 *
 *     p = sum_c Y_c (k <A>_c D_c + S_c)            Y = (0.2126, 0.7152, 0.0722)
 *     D_c = 2 int_0^1 mu^2 exp(-2 tau_c / mu) dmu   the deck seen and lit through the shell (2/3 without one)
 *     S_c = 2 pi int_0^1 (omega P / 4 pi)_c (1 - exp(-2 tau_c / mu)) / 2 mu dmu   the shell's single scattering
 *
 *   with <A>_c the map's mean linear albedo over the disc seen from the equatorial plane at full phase, averaged
 *   over the body's rotation (weights cos^3 of the planetocentric latitude), tau_c the vertical optical depth of
 *   the shell (Rayleigh column beta x H, absorption column of the absorbing layer) and omega P its single-scattering
 *   albedo times the phase function at 180 degrees (plane-parallel layer over the deck, homogeneous in the ratio of
 *   scattering to extinction).
 *
 * What the rule leaves out, measured in the pictures instead: the multiple scattering of the shell and between the
 * shell and the deck (both add light), the sphericity of the shell at the limb, the ellipsoid's projected area against
 * a sphere's. And a CEILING: the G-buffer holds an albedo of at most 1. Where the rule's k would put more than
 * CEILING_SHARE of the map (area-weighted) at or above 1, k is lowered to the factor at which that share reaches 1
 * (`ceilingFactor`), and the body does not reach its geometric albedo: it is said (`GiantStatus.normalisation`).
 * Pure float64, unit-tested.
 */
import type { AtmosphereRenderDef } from '@/core/contracts/defs';

export const LUMA: readonly [number, number, number] = [0.2126, 0.7152, 0.0722];
/** The share of the map (area-weighted) that the factor may put at the G-buffer's ceiling of 1 (the planet bake's rule). */
export const CEILING_SHARE = 0.005;

export type Rgb = [number, number, number];

export interface ShellColumns {
  /** Vertical optical depth of the scatterers (Rayleigh + Mie) per channel. */
  scattering: Rgb;
  /** Vertical optical depth of the absorbers (Mie absorption + the absorbing layer) per channel. */
  absorption: Rgb;
  /** Phase function x single-scattering share at 180 degrees, per channel and steradian: (sum sigma_k P_k / 4 pi) / sigma_scattering. */
  backscatterPerSr: Rgb;
}

/** Column (m) of the tent profile max(0, 1 - |h - centre| / halfWidth) above h = 0. */
export function tentColumn(centre: number, halfWidth: number): number {
  // (The shaders floor the half width at 1 m.) The tent's area is w; below h = 0 lies its integral up to 0.
  const w = Math.max(halfWidth, 1);
  const upTo = (x: number): number => {
    if (x <= centre - w) return 0;
    if (x <= centre) return (x - centre + w) ** 2 / (2 * w);
    if (x <= centre + w) return w - (centre + w - x) ** 2 / (2 * w);
    return w;
  };
  return w - upTo(0);
}

/** Rayleigh and Cornette-Shanks phase functions (1 / sr), as the atmosphere's shaders have them. */
const phaseR = (c: number): number => 0.0596831037 * (1 + c * c);
const phaseM = (c: number, g: number): number => (0.1193662073 * (1 - g * g) * (1 + c * c)) / ((2 + g * g) * Math.pow(Math.max(1 + g * g - 2 * g * c, 1e-4), 1.5));

/** The vertical optical depths of a shell and its backscatter, from its render data. */
export function shellColumns(atm: AtmosphereRenderDef): ShellColumns {
  const mieS = atm.mieScattering * atm.mieScaleHeight;
  const mieA = atm.mieAbsorption * atm.mieScaleHeight;
  const tent = tentColumn(atm.ozoneCenterAltitude, atm.ozoneHalfWidth);
  const scattering: Rgb = [0, 0, 0];
  const absorption: Rgb = [0, 0, 0];
  const back: Rgb = [0, 0, 0];
  for (let c = 0; c < 3; c++) {
    const ray = atm.rayleighScattering[c]! * atm.rayleighScaleHeight;
    const sc = ray + mieS;
    scattering[c] = sc;
    absorption[c] = mieA + atm.ozoneAbsorption[c]! * tent;
    back[c] = sc > 0 ? (ray * phaseR(-1) + mieS * phaseM(-1, atm.miePhaseG)) / sc : 0;
  }
  return { scattering, absorption, backscatterPerSr: back };
}

/** The two integrals of the rule per channel: D (the deck through the shell) and S (the shell's single scattering). */
export function fullPhaseTerms(cols: ShellColumns, steps = 2000): { deck: Rgb; shell: Rgb } {
  const deck: Rgb = [0, 0, 0];
  const shell: Rgb = [0, 0, 0];
  for (let c = 0; c < 3; c++) {
    const tau = cols.scattering[c]! + cols.absorption[c]!;
    const omega = tau > 0 ? cols.scattering[c]! / tau : 0;
    let d = 0;
    let s = 0;
    for (let i = 0; i < steps; i++) {
      const mu = (i + 0.5) / steps;
      const t2 = Math.exp((-2 * tau) / mu);
      d += mu * mu * t2;
      s += (1 - t2) * 0.5 * mu;
    }
    deck[c] = (2 * d) / steps;
    shell[c] = (2 * Math.PI * omega * cols.backscatterPerSr[c]! * s) / steps;
  }
  return { deck, shell };
}

export interface DeckNormalisation {
  /** The factor applied to the map (min of the rule's and the ceiling's). */
  factor: number;
  /** The rule's factor before the ceiling. */
  ruleFactor: number;
  /** The factor at which CEILING_SHARE of the map reaches 1 (Infinity when no share does). */
  ceilingFactor: number;
  /** Geometric albedo of the disc at full phase by the rule's model with the applied factor (= the target unless the ceiling bound). */
  modelAlbedo: number;
  /** The disc's colour at full phase by the model (linear, luminance-normalised). */
  modelColour: Rgb;
  /** Share of the luminance at full phase that the shell's single scattering gives. */
  shellShare: number;
}

/**
 * The factor of the rule. `discMean` = the map's mean linear albedo per channel with the full-phase disc weights;
 * `ceilingFactor` = the factor at which CEILING_SHARE of the map reaches 1 (from the map's histogram:
 * `ceilingFactorOf`).
 */
export function deckNormalisation(geometricAlbedo: number, discMean: Rgb, cols: ShellColumns, ceilingFactor: number): DeckNormalisation {
  const { deck, shell } = fullPhaseTerms(cols);
  let lumDeck = 0;
  let lumShell = 0;
  for (let c = 0; c < 3; c++) {
    lumDeck += LUMA[c]! * discMean[c]! * deck[c]!;
    lumShell += LUMA[c]! * shell[c]!;
  }
  if (!(lumDeck > 0)) throw new Error('deck normalisation: the map is black');
  const ruleFactor = Math.max(geometricAlbedo - lumShell, 0) / lumDeck;
  const factor = Math.min(ruleFactor, ceilingFactor);
  const colour: Rgb = [0, 1, 2].map((c) => factor * discMean[c]! * deck[c]! + shell[c]!) as Rgb;
  const modelAlbedo = LUMA[0] * colour[0] + LUMA[1] * colour[1] + LUMA[2] * colour[2];
  return {
    factor,
    ruleFactor,
    ceilingFactor,
    modelAlbedo,
    modelColour: colour.map((v) => v / Math.max(modelAlbedo, 1e-9)) as Rgb,
    shellShare: lumShell / Math.max(modelAlbedo, 1e-9),
  };
}

/**
 * The factor at which `share` of the map (area-weighted) reaches 1 on its brightest channel, from an area-weighted
 * histogram of the brightest channel's linear value: `hist[i]` = the area share with that value in [i, i + 1) / bins.
 */
export function ceilingFactorOf(hist: ArrayLike<number>, share = CEILING_SHARE): number {
  const bins = hist.length;
  let total = 0;
  for (let i = 0; i < bins; i++) total += hist[i]!;
  let above = 0;
  for (let i = bins - 1; i >= 0; i--) {
    above += hist[i]! / total;
    if (above > share) return bins / Math.max(i + 1, 1);
  }
  return Infinity;
}
