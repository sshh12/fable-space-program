/**
 * THE FOAM's TERMS, ONE BY ONE (round terrain-sea 6; the lead: "do not read frames for the cause: find the term"). The
 * ocean's profile switches for the terms of the foam's coverage (src/render/ocean/oceanFeature.ts OCEAN_PROFILE_SKIP,
 * the same numbers: a spec does not import the feature), and the configurations a spec flies at a held frame: every
 * term on (`all`), every term off (`none`), and each term ALONE (every other off) and OFF (every other on).
 *
 * A term's own bits: the surf has two terms of its own inside it (the wash against rock, the crest that breaks), so
 * `surf` alone is the whole surf and `surfWash` alone is the wash with the rest of the surf off.
 */
export const FOAM_TERM_BITS = {
  whitecaps: 8192,
  surf: 16384,
  wake: 32768,
  impactPatch: 65536,
  impactRim: 131072,
  impactRimLace: 262144,
  impactFoot: 524288,
  hullLap: 1048576,
  aerated: 2097152,
  surfWash: 4194304,
  surfCrest: 8388608,
} as const;

export type FoamTerm = keyof typeof FOAM_TERM_BITS;

/** The terms that can draw near an impact on the open sea, and on a coast. */
export const IMPACT_TERMS: readonly FoamTerm[] = ['whitecaps', 'wake', 'impactPatch', 'impactRim', 'impactRimLace', 'impactFoot', 'hullLap', 'aerated', 'surf'];
export const COAST_TERMS: readonly FoamTerm[] = ['whitecaps', 'surf', 'surfWash', 'surfCrest', 'wake', 'hullLap'];

const ALL = Object.values(FOAM_TERM_BITS).reduce((a, b) => a | b, 0);

/** Bits that must be clear for the term to draw (its own, and the surf's for a term inside the surf). */
function onBits(term: FoamTerm): number {
  const b = FOAM_TERM_BITS;
  if (term === 'surf') return b.surf | b.surfWash | b.surfCrest;
  if (term === 'surfWash' || term === 'surfCrest') return b.surf | b[term];
  return b[term];
}

/** The configurations to fly: tag (for the picture's name) and the profile mask. */
export function termConfigs(terms: readonly FoamTerm[]): { tag: string; mask: number }[] {
  const out = [
    { tag: 'all', mask: 0 },
    { tag: 'none', mask: ALL },
  ];
  for (const t of terms) {
    out.push({ tag: `${t}-alone`, mask: ALL & ~onBits(t) });
    out.push({ tag: `${t}-off`, mask: FOAM_TERM_BITS[t] });
  }
  return out;
}
