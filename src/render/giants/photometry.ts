/**
 * The deck's brightness (planet-render round 2, the lead's decision D1, which replaces round 1's P3): THE RULE,
 * applied once a body at load as one factor k on its cloud-top map (the deck shader multiplies the map by it):
 *
 *   The map is first BALANCED to the body's colour (`colourBalance`: one luminance-neutral factor per channel that
 *   gives its full-phase disc mean the chromaticity of `render.meanColor`, the colour the far image and the
 *   planetshine use). Then k is the factor that makes the planet's I/F AT THE DISC'S CENTRE AT FULL PHASE (the deck
 *   seen through its shell, mu = mu0 = 1) the body's PUBLISHED disc-centre I/F (the deck data's table in the
 *   renderer's three bands), in luminance:
 *
 *     I/F_c = <soft(k b_c x)>_centre x down_c x up_c + S_c                Y = (0.2126, 0.7152, 0.0722)
 *
 *   <.>_centre  the mean over the map's equatorial band (|planetocentric latitude| <= CENTRE_BAND_DEG, all
 *               longitudes, area weights): the disc's centre seen from the equatorial plane, averaged over the
 *               rotation;
 *   soft        the deck's ALBEDO CEILING (`softCeiling`, applied to a texel by its brightest channel, `ceilingOf`, so
 *               that its hue is kept): the map as scaled below the knee, above it compressed towards the ceiling,
 *               which no texel passes (a soft compression of the map's top, not a clip);
 *   down, up    the shell's transmission at normal incidence (plane-parallel, single scattering): the direct beam
 *               exp(-tau) and the share of the scattered light that goes on in the same direction (half of the
 *               Rayleigh's, the Henyey-Greenstein forward hemisphere of the Mie's);
 *   S           the shell's single-scattering I/F at mu = mu0 = 1 (its phase function at 180 degrees).
 *
 * THE DECK'S ALBEDO IS PHYSICAL: nothing pushes it towards 1. The geometric albedo that results is not forced; it is
 * measured on the picture (tests/browser/giants) and stated. What the rule leaves out, measured instead: the
 * multiple scattering in the shell and between shell and deck, the sphericity of the shell, and that the renderer's
 * view path carries the deck's light by the direct beam and the march's multiple scattering (its ground albedo), not
 * by the single-scattered forward share that `up` counts.
 * Pure float64, unit-tested.
 */
import type { AtmosphereRenderDef } from '@/core/contracts/defs';

export const LUMA: readonly [number, number, number] = [0.2126, 0.7152, 0.0722];
/** Half width (deg of planetocentric latitude) of the equatorial band that stands for the disc's centre. */
export const CENTRE_BAND_DEG = 15;
/** Where the target is out of reach: the share of the disc's centre (area) kept below the ceiling's knee. */
export const SHORT_UNCOMPRESSED_SHARE = 0.2;

export type Rgb = [number, number, number];

/** The deck data's photometry (render/<id>.deck.json `photometry`). */
export interface DeckPhotometry {
  /** Published I/F at the disc's centre at full phase in the renderer's bands (650, 550, 444 nm). */
  discCentreIF: Rgb;
  /** Below the knee the deck's albedo is the scaled map; above, compressed towards the ceiling. */
  albedoKnee: number;
  /** The deck's albedo never passes this (well under 1). */
  albedoCeiling: number;
}

export interface ShellColumns {
  /** Vertical optical depth of the Rayleigh scatterers per channel. */
  rayleigh: Rgb;
  /** Vertical optical depth of the Mie scatterers (grey). */
  mie: number;
  /** Vertical optical depth of the scatterers (Rayleigh + Mie) per channel. */
  scattering: Rgb;
  /** Vertical optical depth of the absorbers (Mie absorption + the absorbing layer) per channel. */
  absorption: Rgb;
  /** Phase function x single-scattering share at 180 degrees, per channel and steradian: (sum sigma_k P_k / 4 pi) / sigma_scattering. */
  backscatterPerSr: Rgb;
  /** Henyey-Greenstein asymmetry of the Mie scatterers. */
  mieG: number;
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

/** Share of a Henyey-Greenstein scatterer's light that goes into the forward hemisphere of a beam (1/2 at g = 0). */
export function hgForwardShare(g: number): number {
  if (Math.abs(g) < 1e-6) return 0.5;
  return (1 + g) / (2 * g) - (1 - g * g) / (2 * g * Math.sqrt(1 + g * g));
}

/** The vertical optical depths of a shell and its backscatter, from its render data. */
export function shellColumns(atm: AtmosphereRenderDef): ShellColumns {
  const mieS = atm.mieScattering * atm.mieScaleHeight;
  const mieA = atm.mieAbsorption * atm.mieScaleHeight;
  const tent = tentColumn(atm.absorberCenterAltitude, atm.absorberHalfWidth);
  const rayleigh: Rgb = [0, 0, 0];
  const scattering: Rgb = [0, 0, 0];
  const absorption: Rgb = [0, 0, 0];
  const back: Rgb = [0, 0, 0];
  for (let c = 0; c < 3; c++) {
    const ray = atm.rayleighScattering[c]! * atm.rayleighScaleHeight;
    const sc = ray + mieS;
    rayleigh[c] = ray;
    scattering[c] = sc;
    absorption[c] = mieA + atm.absorberAbsorption[c]! * tent;
    back[c] = sc > 0 ? (ray * phaseR(-1) + mieS * phaseM(-1, atm.miePhaseG)) / sc : 0;
  }
  return { rayleigh, mie: mieS, scattering, absorption, backscatterPerSr: back, mieG: atm.miePhaseG };
}

/** A shell with nothing in it (a body without an atmosphere). */
export const EMPTY_SHELL: ShellColumns = { rayleigh: [0, 0, 0], mie: 0, scattering: [0, 0, 0], absorption: [0, 0, 0], backscatterPerSr: [0, 0, 0], mieG: 0 };

export interface CentreTerms {
  /** Transmission of the sunlight down to the deck at normal incidence (direct beam + forward-scattered share). */
  down: Rgb;
  /** The same for the deck's light on its way up to the eye. */
  up: Rgb;
  /** The shell's own single-scattering I/F at mu = mu0 = 1. */
  shell: Rgb;
}

/** The shell at the disc's centre at full phase (plane-parallel, single scattering; see the file's header). */
export function centreTerms(cols: ShellColumns): CentreTerms {
  const down: Rgb = [0, 0, 0];
  const shell: Rgb = [0, 0, 0];
  const fMie = hgForwardShare(cols.mieG);
  for (let c = 0; c < 3; c++) {
    const sc = cols.scattering[c]!;
    const tau = sc + cols.absorption[c]!;
    const t = Math.exp(-tau);
    const scattered = tau > 0 ? ((1 - t) * (cols.rayleigh[c]! * 0.5 + cols.mie * fMie)) / tau : 0;
    down[c] = t + scattered;
    const omega = tau > 0 ? sc / tau : 0;
    // Single scattering of a plane-parallel layer at mu = mu0 = 1: pi omega p(180) (mu0 / (mu + mu0)) (1 - exp(-2 tau)).
    shell[c] = Math.PI * omega * cols.backscatterPerSr[c]! * 0.5 * (1 - Math.exp(-2 * tau));
  }
  return { down, up: [...down] as Rgb, shell };
}

/** The deck's albedo ceiling: x below the knee, above it knee + (ceiling - knee)(1 - exp(-(x - knee) / (ceiling - knee))). */
export function softCeiling(x: number, knee: number, ceiling: number): number {
  if (x <= knee) return x;
  const room = ceiling - knee;
  return knee + room * (1 - Math.exp(-(x - knee) / room));
}

export interface DeckNormalisation {
  /** The factor applied to the map after the colour balance. */
  factor: number;
  /** The published disc-centre I/F the rule aimed at (per band) and the rule's model of it with `factor` (per band). */
  targetIF: Rgb;
  modelIF: Rgb;
  /**
   * True when no factor reaches the target's luminance under the ceiling: the factor is then the one that keeps a
   * fifth of the disc's centre below the knee (SHORT_UNCOMPRESSED_SHARE), and the model's I/F says how far short.
   */
  short: boolean;
  /** The deck's mean albedo over the disc's centre (the equatorial band) after the ceiling, per channel. */
  centreAlbedo: Rgb;
  /** The area share of the map whose brightest channel is above the knee (compressed) and the largest albedo of any texel. */
  compressedShare: number;
  maxAlbedo: number;
  /** Share of the centre's luminance at full phase that the shell's single scattering gives (model). */
  shellShare: number;
  /** The colour balance (luminance 1): per channel, what turns the map's disc-mean chromaticity into the body's `render.meanColor`. */
  balance: Rgb;
  /** What the deck multiplies the map by, per channel: factor x balance (before the ceiling, which the shader applies). */
  rgbFactor: Rgb;
  knee: number;
  ceiling: number;
}

const luma = (c: Rgb): number => LUMA[0] * c[0] + LUMA[1] * c[1] + LUMA[2] * c[2];

/**
 * The colour balance of a map: per channel (meanColor_c / Y(meanColor)) / (discMean_c / Y(discMean)), luminance-neutral
 * on the disc mean. The deck at full phase then has the chromaticity of `render.meanColor` (the far image's, the
 * planetshine's), the shell aside.
 */
export function colourBalance(discMean: Rgb, meanColor: Rgb): Rgb {
  const ld = luma(discMean);
  const lm = luma(meanColor);
  return [0, 1, 2].map((c) => (meanColor[c]! / lm) / (discMean[c]! / ld)) as Rgb;
}

/**
 * A balanced map by the brightest channel of its texels (mapWorker.ts): bin i holds the texels whose brightest
 * balanced channel m lies in [i, i + 1) x top / bins. Over the disc's centre (the equatorial band) the area share
 * per bin and per channel the area-weighted sum of the balanced value; over the whole map the area share per bin.
 */
export interface BrightestHistograms {
  top: number;
  balance: Rgb;
  centreArea: ArrayLike<number>;
  centreSums: readonly [ArrayLike<number>, ArrayLike<number>, ArrayLike<number>];
  wholeArea: ArrayLike<number>;
}

/**
 * The deck's albedo of a texel x (the balanced map times k, per channel): compressed by its brightest channel, so
 * that its hue is kept (a pale colour does not turn white): x soft(max x) / max x. The deck shader's twin.
 */
export function ceilingOf(x: Rgb, knee: number, ceiling: number): Rgb {
  const m = Math.max(x[0], x[1], x[2]);
  if (m <= knee) return [...x] as Rgb;
  const s = softCeiling(m, knee, ceiling) / m;
  return [x[0] * s, x[1] * s, x[2] * s];
}

/**
 * THE RULE (see the file's header). `maps` = the map balanced to `render.meanColor` (its balance) by the brightest
 * channel of its texels, over the disc's centre and over the whole map (for the share the ceiling compresses and the
 * largest albedo).
 */
export function deckNormalisation(photometry: DeckPhotometry, maps: BrightestHistograms, cols: ShellColumns): DeckNormalisation {
  const { discCentreIF: target, albedoKnee: knee, albedoCeiling: ceiling } = photometry;
  if (!(ceiling > knee && knee > 0 && ceiling < 1)) throw new Error(`deck photometry: the albedo needs 0 < knee < ceiling < 1 (knee ${knee}, ceiling ${ceiling})`);
  const terms = centreTerms(cols);
  const balance = maps.balance;
  const bins = maps.centreArea.length;
  const mOf = (i: number): number => ((i + 0.5) / bins) * maps.top;
  let centreWeight = 0;
  for (let i = 0; i < bins; i++) centreWeight += maps.centreArea[i]!;
  const model = (k: number): { albedo: Rgb; iF: Rgb } => {
    const sum = [0, 0, 0];
    for (let i = 0; i < bins; i++) {
      if (!(maps.centreArea[i]! > 0)) continue;
      const km = k * mOf(i);
      // Each texel of the bin is k x (its balanced value), times soft(k m) / (k m) where compressed.
      const s = km > knee ? softCeiling(km, knee, ceiling) / km : 1;
      for (let c = 0; c < 3; c++) sum[c]! += maps.centreSums[c]![i]! * k * s;
    }
    const albedo = sum.map((v) => v / Math.max(centreWeight, 1e-12)) as Rgb;
    return { albedo, iF: [0, 1, 2].map((c) => albedo[c]! * terms.down[c]! * terms.up[c]! + terms.shell[c]!) as Rgb };
  };
  const goal = luma(target);
  const kMax = 1e3;
  const short = luma(model(kMax).iF) < goal;
  // A target the deck cannot reach under its ceiling: the factor at which a fifth of the disc's centre (by area)
  // still lies below the knee - the map's contrast is not given away for the last per cent of a target it misses.
  let below = 0;
  let q20 = maps.top;
  for (let i = 0; i < bins; i++) {
    below += maps.centreArea[i]! / Math.max(centreWeight, 1e-12);
    if (below >= SHORT_UNCOMPRESSED_SHARE) {
      q20 = mOf(i);
      break;
    }
  }
  let factor = knee / Math.max(q20, 1e-6);
  if (!short) {
    let lo = 0;
    let hi = kMax;
    for (let i = 0; i < 80; i++) {
      const mid = 0.5 * (lo + hi);
      if (luma(model(mid).iF) < goal) lo = mid;
      else hi = mid;
    }
    factor = 0.5 * (lo + hi);
  }
  const m = model(factor);
  // The area the ceiling compresses (brightest channel over the knee) and the largest albedo of any texel.
  let compressed = 0;
  let maxAlbedo = 0;
  for (let i = maps.wholeArea.length - 1; i >= 0; i--) {
    const x = ((i + 1) / maps.wholeArea.length) * maps.top * factor;
    if (maps.wholeArea[i]! > 0) maxAlbedo = Math.max(maxAlbedo, softCeiling(x, knee, ceiling));
    if (x <= knee) break;
    compressed += maps.wholeArea[i]!;
  }
  const lumShell = luma(terms.shell);
  return {
    factor,
    targetIF: [...target] as Rgb,
    modelIF: m.iF,
    short,
    centreAlbedo: m.albedo,
    compressedShare: Math.min(compressed, 1),
    maxAlbedo,
    shellShare: lumShell / Math.max(luma(m.iF), 1e-9),
    balance,
    rgbFactor: balance.map((b) => b * factor) as Rgb,
    knee,
    ceiling,
  };
}
