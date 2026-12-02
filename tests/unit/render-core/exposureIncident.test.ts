/**
 * THE BOUND BY THE INCIDENT LIGHT (post/exposure.ts, INCIDENT_MARGIN_EV; `MeterInput.incidentBound`,
 * RendererOptions.incidentBound): THE RENDERER'S DEFAULT since 2026-12-02 (INCIDENT_BOUND_DEFAULT;
 * `coreincident=0` turns it off), stated by a meter input; by day, while the sun directly lights what
 * is in the frame, the exposure is never darker than sunny 16 of the sun at the camera + the margin, where a
 * perfect white diffuser square to the sun stands a tenth of a stop under sunlit white. On synthetic frames (a
 * sunlit cloud deck, a snow field, a hull against black space) and on the recorded inputs of
 * fixtures/meterRecords.json (which hold no deck from orbit: the sheets of the browser batch are its pictures).
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { EXPOSURE_K, HISTOGRAM_BINS, INCIDENT_BOUND_DEFAULT, INCIDENT_MARGIN_EV, incidentBoundAsked, SUNLIT_EVIDENCE_FROM, SUNLIT_EVIDENCE_FULL, SUNLIT_HIGHLIGHT_MAX_EV, SUNLIT_SURFACE, exposureFromEv100, luminanceBin, meterExposure, sunny16Ev, type MeterInput } from '@/render/core/post/exposure';

const SUN = 128000;
const N = 100000;
const WHITE = SUN / Math.PI;

/** A frame of `N` samples: shares of the frame at luminances (cd/m^2); the rest is unlit (black space, or sky). */
function frame(parts: [share: number, luminance: number][], extra: Partial<MeterInput> = {}): MeterInput {
  const histogram = new Array<number>(HISTOGRAM_BINS).fill(0);
  for (const [share, luminance] of parts) histogram[luminanceBin(luminance)] = histogram[luminanceBin(luminance)]! + share * N;
  return {
    histogram,
    histogramNear: new Array<number>(HISTOGRAM_BINS).fill(0),
    sampleCount: N,
    sunIlluminance: SUN,
    sunVisibility: 1,
    litObjectInView: true,
    kind: 'external',
    exposureCompensation: 0,
    minEv100: null,
    sunElevationSin: Math.sin((50 * Math.PI) / 180),
    ...extra,
  };
}
const ev = (m: MeterInput): number => meterExposure(m).targetEv100;
const on = (m: MeterInput): MeterInput => ({ ...m, incidentBound: true });
/** Where a perfect white diffuser square to the sun stands at an exposure, pre-exposed. */
const whiteAt = (ev100: number, sun = SUN): number => (sun / Math.PI) * exposureFromEv100(ev100);

/** A cloud deck from orbit: four fifths of the frame at 0.55 to 0.8 of a white card, the rest sea. */
const DECK: [number, number][] = [
  [0.3, 0.8 * WHITE],
  [0.3, 0.65 * WHITE],
  [0.2, 0.55 * WHITE],
  [0.2, 0.04 * WHITE],
];

interface Packed {
  input: Omit<MeterInput, 'histogram' | 'histogramNear' | 'histogramSky'> & { histogram: [number, number][]; histogramNear: [number, number][]; histogramSky?: [number, number][] | null };
}
const packed = JSON.parse(fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), 'fixtures', 'meterRecords.json'), 'utf8')) as Record<string, Packed>;
const dense = (pairs: [number, number][] | null | undefined): number[] => {
  const h = new Array<number>(HISTOGRAM_BINS).fill(0);
  for (const [bin, count] of pairs ?? []) h[bin] = count;
  return h;
};
const recorded = (name: string): MeterInput => {
  const p = packed[name]!.input;
  return { ...p, histogram: dense(p.histogram), histogramNear: dense(p.histogramNear), ...(p.histogramSky ? { histogramSky: dense(p.histogramSky) } : {}), look: 2 } as MeterInput;
};

describe('the bound by the incident light', () => {
  it('is the renderer\'s default; the switch turns it off; an option decides over the switch', () => {
    expect(INCIDENT_BOUND_DEFAULT).toBe(true);
    // No option, no switch: the default. `coreincident=0` (or VITE_CORE_INCIDENT=0) is the meter as it was.
    expect(incidentBoundAsked(undefined, null)).toBe(true);
    expect(incidentBoundAsked(undefined, undefined)).toBe(true);
    expect(incidentBoundAsked(undefined, '0')).toBe(false);
    expect(incidentBoundAsked(undefined, '1')).toBe(true);
    // A value the switch does not know is the default, as with the look.
    expect(incidentBoundAsked(undefined, 'off')).toBe(true);
    expect(incidentBoundAsked(undefined, '')).toBe(true);
    // RendererOptions.incidentBound decides when it is given.
    expect(incidentBoundAsked(false, '1')).toBe(false);
    expect(incidentBoundAsked(true, '0')).toBe(true);
  });

  it('a meter input states it: one that does not ask is the meter without the bound; no target moves, and the result says so', () => {
    expect(INCIDENT_MARGIN_EV).toBe(0.1);
    const deck = frame(DECK);
    expect(meterExposure(deck).incident).toBe(0);
    expect(meterExposure(deck).incidentEv).toBe(0);
    expect(ev({ ...deck, incidentBound: false })).toBe(ev(deck));
    for (const name of Object.keys(packed)) expect(ev({ ...recorded(name), incidentBound: false }), name).toBe(ev(recorded(name)));
  });

  it('a sunlit cloud deck from orbit: the meter as it is stops down to sunny 16 + half a stop (a white card at 0.71, the deck light grey); with the bound it stands at sunny 16 + the margin (a white card at 0.93)', () => {
    const deck = frame(DECK);
    expect(ev(deck)).toBeCloseTo(sunny16Ev(SUN) + SUNLIT_HIGHLIGHT_MAX_EV, 6);
    expect(whiteAt(ev(deck))).toBeCloseTo(2 ** -0.5, 6);
    const bound = meterExposure(on(deck));
    expect(bound.targetEv100).toBeCloseTo(sunny16Ev(SUN) + INCIDENT_MARGIN_EV, 6);
    expect(bound.incident).toBe(1);
    expect(bound.incidentEv).toBeCloseTo(INCIDENT_MARGIN_EV - SUNLIT_HIGHLIGHT_MAX_EV, 6);
    expect(whiteAt(bound.targetEv100)).toBeCloseTo(2 ** -INCIDENT_MARGIN_EV, 6);
    expect(whiteAt(bound.targetEv100)).toBeCloseTo(0.933, 3);
    // The deck's brightest tops (0.8 of a white card) at 0.75 pre-exposed instead of 0.57; nothing diffuse over 1.0.
    expect(0.8 * whiteAt(bound.targetEv100)).toBeCloseTo(0.746, 3);
    expect(0.8 * whiteAt(ev(deck))).toBeCloseTo(0.566, 3);
    // The same for a snow field that fills the frame, and for the Moon's surface (a tenth of the albedo: it never reaches the bound).
    const snow = frame([[1, 0.85 * WHITE]]);
    expect(ev(on(snow))).toBeCloseTo(sunny16Ev(SUN) + INCIDENT_MARGIN_EV, 6);
    const regolith = frame([[1, 0.11 * WHITE]]);
    expect(ev(on(regolith))).toBe(ev(regolith));
    expect(ev(regolith)).toBeLessThan(sunny16Ev(SUN) + INCIDENT_MARGIN_EV);
  });

  it('is a bound on one side: it never darkens a frame, synthetic or recorded, and moves none that stands at or under it', () => {
    const frames: MeterInput[] = [
      frame(DECK),
      frame([[0.05, 0.7 * WHITE]]),
      frame([[0.6, 0.02 * WHITE]]),
      frame([
        [0.4, 0.3 * WHITE],
        [0.01, 30 * WHITE],
      ]),
      frame([[0.9, 0.9 * WHITE]], { sunElevationSin: 0.05 }),
      ...Object.keys(packed).map(recorded),
    ];
    for (const m of frames) {
      const off = ev(m);
      const with_ = meterExposure(on(m));
      expect(with_.targetEv100).toBeLessThanOrEqual(off + 1e-12);
      expect(with_.incidentEv).toBeLessThanOrEqual(0);
      expect(with_.targetEv100).toBeCloseTo(off + with_.incidentEv, 9);
      if (off <= sunny16Ev(m.sunIlluminance * m.sunVisibility) + INCIDENT_MARGIN_EV) expect(with_.targetEv100).toBe(off);
    }
    // A white hull that is a twentieth of the frame against black space is such a subject too (the mean is taken
    // over the lit pixels): the meter as it is stops down to sunny 16 + half a stop for it, the bound holds it at the margin.
    const hull = frame([[0.05, 0.7 * WHITE]]);
    expect(ev(hull)).toBeCloseTo(sunny16Ev(SUN) + SUNLIT_HIGHLIGHT_MAX_EV, 6);
    expect(ev(on(hull))).toBeCloseTo(sunny16Ev(SUN) + INCIDENT_MARGIN_EV, 6);
    expect(0.7 * whiteAt(ev(hull))).toBeCloseTo(0.495, 3);
    expect(0.7 * whiteAt(ev(on(hull)))).toBeCloseTo(0.653, 3);
  });

  it('follows the light, not a constant: at Mars the bound is lower by the stops the sun has lost, and half a disc takes a stop', () => {
    const mars = SUN / 1.524 ** 2;
    const deckAt = (sun: number, visibility = 1): MeterInput => frame(DECK.map(([share, l]) => [share, (l * sun * visibility) / SUN] as [number, number]), { sunIlluminance: sun, sunVisibility: visibility });
    expect(ev(on(deckAt(mars)))).toBeCloseTo(sunny16Ev(mars) + INCIDENT_MARGIN_EV, 6);
    expect(ev(on(deckAt(SUN))) - ev(on(deckAt(mars)))).toBeCloseTo(2 * Math.log2(1.524), 6);
    expect(whiteAt(ev(on(deckAt(mars))), mars)).toBeCloseTo(2 ** -INCIDENT_MARGIN_EV, 6);
    expect(ev(on(deckAt(SUN))) - ev(on(deckAt(SUN, 0.5)))).toBeCloseTo(1, 6);
    // sunny 16 is the exposure at which that white card stands at 1.0 pre-exposed: the definition the bound rests on.
    expect((SUN / Math.PI) / (EXPOSURE_K * 2 ** sunny16Ev(SUN))).toBeCloseTo(1, 9);
  });

  it('holds only while the sun directly lights what is in the frame: not at night, not with the disc hidden, not without geometry in its beam, by the evidence in between', () => {
    // Night: no sun, a floodlit pad at the same luminances.
    const night = frame(DECK, { sunIlluminance: SUN, sunVisibility: 0 });
    expect(meterExposure(on(night)).incident).toBe(0);
    expect(ev(on(night))).toBe(ev(night));
    // A bright sky held by the sky rule over ground in shadow: nothing of the geometry is in the beam.
    const sky = new Array<number>(HISTOGRAM_BINS).fill(0);
    sky[luminanceBin(0.9 * WHITE)] = 0.5 * N;
    const shade = frame([[0.5, 0.02 * WHITE]], { histogramSky: sky, skyInAir: 1, sunDirectShare: 0.8 });
    expect(meterExposure(on(shade)).incident).toBe(0);
    expect(ev(on(shade))).toBe(ev(shade));
    // (The sky rule stops such a frame down by one stop at most: it stands far under the bound anyway.)
    expect(ev(shade)).toBeLessThan(sunny16Ev(SUN) + INCIDENT_MARGIN_EV);
    // The weight comes in with the share of the frame in the beam (SUNLIT_SURFACE of a white card and more). A frame
    // of bright cloud in the sky, which the sky rule stops down for by a third of a stop over sunny 16, and a
    // sunlit object of growing size in it:
    expect(SUNLIT_SURFACE).toBe(0.25);
    const lit = (share: number): MeterInput => frame([[share, 0.5 * WHITE]], { histogramSky: sky, skyInAir: 1, sunDirectShare: 0.8 });
    const bound = sunny16Ev(SUN) + INCIDENT_MARGIN_EV;
    const mid = (SUNLIT_EVIDENCE_FROM + SUNLIT_EVIDENCE_FULL) / 2;
    for (const share of [SUNLIT_EVIDENCE_FROM / 2, mid, 2 * SUNLIT_EVIDENCE_FULL]) expect(ev(lit(share)), `the frame's own target with ${share} in the beam`).toBeGreaterThan(bound + 0.05);
    const none = meterExposure(on(lit(SUNLIT_EVIDENCE_FROM / 2)));
    expect(none.incident).toBe(0);
    expect(none.targetEv100).toBe(ev(lit(SUNLIT_EVIDENCE_FROM / 2)));
    const half = meterExposure(on(lit(mid)));
    expect(half.incident).toBeCloseTo(0.5, 2);
    expect(half.targetEv100).toBeCloseTo(ev(lit(mid)) + (bound - ev(lit(mid))) * half.incident, 9);
    const full = meterExposure(on(lit(2 * SUNLIT_EVIDENCE_FULL)));
    expect(full.incident).toBe(1);
    expect(full.targetEv100).toBeCloseTo(bound, 9);
  });

  it('emitters and glints are not its subjects, a cabin is not its business, and look 1 does not have it', () => {
    // A plume over a tenth of a per cent of a sunlit deck asks for a quarter stop more: under the bound it clips instead.
    const plume = frame(DECK, { emissive: [{ luminance: 4e6, coverage: 0.03 }] });
    expect(ev(on(plume))).toBeCloseTo(sunny16Ev(SUN) + INCIDENT_MARGIN_EV, 6);
    // A glint a hundred times a white card on two per cent of the frame: the same.
    const glint = frame([...DECK, [0.02, 100 * WHITE]]);
    expect(ev(on(glint))).toBeCloseTo(sunny16Ev(SUN) + INCIDENT_MARGIN_EV, 6);
    // An emitter that fills the frame is the scene (METER2 rule 4): the bound lets go with the rules under the sun.
    const sheath = frame(DECK, { emissive: [{ luminance: 4e6, coverage: 0.5 }] });
    expect(meterExposure(on(sheath)).incident).toBe(0);
    expect(ev(on(sheath))).toBe(ev(sheath));
    // A cabin, and the meter as it was before look 2.
    const cabin = frame(DECK, { kind: 'interior', histogramNear: frame(DECK).histogram });
    expect(ev(on(cabin))).toBe(ev(cabin));
    expect(ev(on({ ...frame(DECK), look: 1 }))).toBe(ev({ ...frame(DECK), look: 1 }));
    // The camera's own compensation and floor come after it.
    expect(ev(on(frame(DECK, { exposureCompensation: 1 })))).toBeCloseTo(sunny16Ev(SUN) + INCIDENT_MARGIN_EV - 1, 6);
    expect(ev(on(frame(DECK, { minEv100: 16 })))).toBe(16);
  });
});
