/**
 * RULE 11 (round picture-stability 7, item 3; the lead's decision of 2026-12-15 on round 6's sheet of the night lift-off): AN
 * EMITTER THAT LIGHTS A SCENE MAY CLIP BY TWO STOPS. post/exposure.ts `EMITTER_LIGHTS_STOPS`, `emitterLightsWeight`,
 * `withEmitterLights`; `EmissiveHint.lights`, `MeterInput.emitterLights`. Where the emitter says it lights the scene, no sun
 * lights the view and the emitter is not the scene, its hint is metered two stops dimmer (and a told region's aim by night two
 * stops higher). On round 6's recorded inputs of the night lift-off, the night entry and their day twins
 * (fixtures/nightRecords.json), and on the recorded inputs of the earlier rounds (fixtures/meterRecords.json).
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { EMITTER_LIGHTS_STOPS, HISTOGRAM_BINS, emitterLightsWeight, meterExposure, withEmitterLights, type EmissiveHint, type MeterInput } from '@/render/core/post/exposure';

type PackedHistogram = [number, number][];
interface Packed {
  recorded?: { targetEv100: number };
  input: Omit<MeterInput, 'histogram' | 'histogramNear' | 'histogramSky' | 'histogramDrawn'> & { histogram: PackedHistogram; histogramNear: PackedHistogram; histogramSky?: PackedHistogram | null; histogramDrawn?: PackedHistogram | null };
}
const here = path.dirname(fileURLToPath(import.meta.url));
const read = (file: string): Record<string, Packed> => JSON.parse(fs.readFileSync(path.join(here, 'fixtures', file), 'utf8')) as Record<string, Packed>;
const dense = (pairs: PackedHistogram | null | undefined): number[] => {
  const h = new Array<number>(HISTOGRAM_BINS).fill(0);
  for (const [bin, count] of pairs ?? []) h[bin] = count;
  return h;
};
const unpack = (p: Packed): MeterInput =>
  ({
    ...p.input,
    histogram: dense(p.input.histogram),
    histogramNear: dense(p.input.histogramNear),
    ...(p.input.histogramSky ? { histogramSky: dense(p.input.histogramSky) } : {}),
    ...(p.input.histogramDrawn ? { histogramDrawn: dense(p.input.histogramDrawn) } : {}),
  }) as MeterInput;
const night = read('nightRecords.json');
const earlier = read('meterRecords.json');
const ev = (m: MeterInput): number => meterExposure(m).targetEv100;
/** The input with its brightest exterior hint told `lights` (the plume's flame; the steam's glow is what it lights). */
const flameTold = (m: MeterInput): MeterInput => {
  const ext = (m.emissive ?? []).filter((e) => !e.inside);
  const top = Math.max(...ext.map((e) => e.luminance));
  return { ...m, emitterLights: true, emissive: (m.emissive ?? []).map((e) => (!e.inside && e.luminance === top ? { ...e, lights: true } : e)) };
};
/** Every exterior hint told `lights`. */
const allTold = (m: MeterInput): MeterInput => ({ ...m, emitterLights: true, emissive: (m.emissive ?? []).map((e) => (e.inside ? e : { ...e, lights: true })) });

describe('rule 11: an emitter that lights a scene may clip by two stops', () => {
  it('the replays are the recorded targets (round 6\'s live loop, look 4, the aim on)', () => {
    for (const [name, p] of Object.entries(night)) expect(Math.abs(ev(unpack(p)) - p.recorded!.targetEv100), name).toBeLessThan(1e-9);
  });

  it('without a hint told `lights`, or without the rule, the meter is the meter to the bit: every recorded input', () => {
    let n = 0;
    for (const [name, p] of [...Object.entries(night), ...Object.entries(earlier)]) {
      const m = unpack(p);
      const on = { ...m, emitterLights: true };
      expect(withEmitterLights(on)).toBe(on);
      expect(meterExposure(on), name).toEqual(meterExposure(m));
      // (The rule off: a hint told `lights` changes nothing.)
      expect(meterExposure({ ...allTold(m), emitterLights: false }), name).toEqual(meterExposure(m));
      n++;
    }
    expect(n).toBe(21);
  });

  it('NO DAY SCENE MOVES: with the sun at the camera the weight is 0 exactly - the lift-off by day (chase, 2.8 km), the day entry, and every recorded day input, every hint told', () => {
    for (const [name, p] of [...Object.entries(night), ...Object.entries(earlier)]) {
      const m = unpack(p);
      if (m.sunVisibility < 0.3) continue;
      expect(meterExposure(allTold(m)), name).toEqual(meterExposure(m));
      for (const e of m.emissive ?? []) expect(emitterLightsWeight(m, { ...e, lights: true })).toBe(0);
    }
    for (const name of ['dayChase', 'dayGround2800m', 'dayEntry16m']) expect(unpack(night[name]!).sunVisibility).toBe(1);
  });

  it('THE NIGHT LIFT-OFF FROM THE GROUND AT 2.8 km (the lead\'s sheet: the middle picture): the flame told, the exposure opens by 1.76 stops (15.406 -> 13.648; since round 9\'s (b) every exterior hint of the frame is dimmed with it)', () => {
    const m = unpack(night['nightGround2800m']!);
    expect(ev(m)).toBeCloseTo(15.406, 3);
    expect(ev(flameTold(m))).toBeCloseTo(13.648, 3);
    // The flame's hint at full weight: no sun at the camera, no sunlit surface, 2.1 % of the frame. (Rule 11 (b), round 9:
    // the frame's other hint, 1,500 cd/m^2 on 1.1 %, is dimmed with it; it holds nothing here, the target is the same.)
    const flame = flameTold(m).emissive!.find((e) => e.lights)!;
    expect(emitterLightsWeight(flameTold(m), flame)).toBe(1);
    const other = flameTold(m).emissive!.find((e) => !e.lights && !e.inside)!;
    expect(emitterLightsWeight(flameTold(m), other)).toBe(1);
    expect(emitterLightsWeight(m, flame)).toBe(0);
    expect(withEmitterLights(flameTold(m)).emissive!.find((e) => e.lights)!.luminance).toBeCloseTo(flame.luminance / 2 ** EMITTER_LIGHTS_STOPS, 6);
  });

  it('WHERE IT DOES NOT APPLY: the night entry\'s sheath (it says nothing: round 5\'s aim, 17.424); an emitter that fills the frame (the night chase\'s flame, 28 % of the frame: the scene, rule 4); a sunlit surface in view; an interior view', () => {
    const entry = unpack(night['nightEntry16m']!);
    expect(ev({ ...entry, emitterLights: true })).toBeCloseTo(17.424, 3);
    const chase = unpack(night['nightChase']!);
    // (Rule 11 (b), round 9: the frame's small hint, 1,500 cd/m^2 on 1.1 %, is dimmed - 14.9938 -> 14.9916.)
    expect(ev(flameTold(chase))).toBeCloseTo(ev(chase) - 0.0022, 4);
    expect(emitterLightsWeight(flameTold(chase), flameTold(chase).emissive!.find((e) => e.lights)!)).toBe(0);
    // The ground view with sunlit surfaces in it (a sunlit body or hull: 0.2 % of the frame and more is the whole evidence).
    const ground = unpack(night['nightGround2800m']!);
    expect(ev(flameTold({ ...ground, sunLitFraction: 0.002 }))).toBe(ev({ ...ground, sunLitFraction: 0.002 }));
    // An interior view: its hints are the panes' (`inside`) and are never told `lights`.
    const hint: EmissiveHint = { luminance: 1e5, coverage: 0.01, inside: true, lights: true };
    expect(emitterLightsWeight(ground, hint)).toBe(0);
    const cabin: MeterInput = { ...ground, kind: 'interior', emitterLights: true, emissive: [hint] };
    expect(withEmitterLights(cabin)).toBe(cabin);
  });

  it('the weight: by the sun at the camera, the sunlit share of the frame and the emitter\'s coverage, smoothly; the target never darker with the rule, never more than two stops more open', () => {
    const e: EmissiveHint = { luminance: 2.67e4, coverage: 0.021, lights: true };
    // (The frame holds the hint that says it lights: rule 11 (b) asks it of the frame.)
    const night0 = unpack(night['nightGround2800m']!);
    const base = { ...night0, emissive: [...(night0.emissive ?? []), e] };
    let last = -1;
    for (let v = 0; v <= 0.4; v += 0.01) {
      const w = emitterLightsWeight({ ...base, sunVisibility: v }, e);
      if (last >= 0) expect(w).toBeLessThanOrEqual(last + 1e-12);
      last = w;
    }
    expect(emitterLightsWeight({ ...base, sunVisibility: 0.3 }, e)).toBe(0);
    expect(emitterLightsWeight(base, { ...e, coverage: 0.15 })).toBeCloseTo(0.5, 6);
    expect(emitterLightsWeight(base, { ...e, coverage: 0.2 })).toBe(0);
    // A frame without a hint that says it: no weight for any hint.
    expect(emitterLightsWeight(night0, { ...e, lights: false })).toBe(0);
    for (const v of [0, 0.05, 0.1, 0.2]) {
      for (const share of [0, 0.0005, 0.001, 0.003]) {
        const m = { ...base, sunVisibility: v, sunLitFraction: share };
        const before = ev(m);
        const after = ev(flameTold(m));
        expect(after).toBeLessThanOrEqual(before + 1e-9);
        expect(after).toBeGreaterThanOrEqual(before - EMITTER_LIGHTS_STOPS - 1e-9);
      }
    }
  });

  it('(b), THE LEAD\'s CHOICE OF ROUND 8\'s TWO (round 9): in a frame in which one hint says it lights, EVERY exterior hint is dimmed - the steam with the flame; by day the weight is 0 exactly; an interior hint never; a hint that fills the frame is still the scene', () => {
    const flame: EmissiveHint = { luminance: 1500, coverage: 0.011, lights: true };
    const steam: EmissiveHint = { luminance: 26770, coverage: 0.021 };
    const cloud: EmissiveHint = { luminance: 9000, coverage: 0.25 };
    const pane: EmissiveHint = { luminance: 26770, coverage: 0.01, inside: true };
    const m = { ...unpack(night['nightGround2800m']!), emitterLights: true, emissive: [flame, steam, cloud, pane] };
    const w = withEmitterLights(m).emissive!;
    expect(emitterLightsWeight(m, steam)).toBe(1);
    expect(w[1]!.luminance).toBeCloseTo(steam.luminance / 2 ** EMITTER_LIGHTS_STOPS, 9);
    expect(w[0]!.luminance).toBeCloseTo(flame.luminance / 2 ** EMITTER_LIGHTS_STOPS, 9);
    // The cloud on a quarter of the frame is the scene (rule 4 on its own coverage): not dimmed. The pane's hint never.
    expect(emitterLightsWeight(m, cloud)).toBe(0);
    expect(w[2]!.luminance).toBe(cloud.luminance);
    expect(emitterLightsWeight(m, pane)).toBe(0);
    expect(w[3]).toBe(pane);
    // By day: 0 exactly for every hint; the frame meters to the bit as without the rule.
    const day = { ...m, sunVisibility: 1 };
    for (const e of day.emissive) expect(emitterLightsWeight(day, e)).toBe(0);
    expect(meterExposure(day)).toEqual(meterExposure({ ...day, emitterLights: false }));
    // Without the hint that says it, nothing is dimmed (every recorded input as it was: the test above).
    const silent = { ...m, emissive: [{ ...flame, lights: false }, steam, cloud, pane] };
    expect(withEmitterLights(silent)).toBe(silent);
  });

  it('a lights-emitter that tells its region is aimed two stops higher by night (rule 7\'s aim): the night entry\'s numbers with the sheath told `lights` as a test', () => {
    const entry = unpack(night['nightEntry16m']!);
    // (The sheath is the subject and does not say `lights` in the game; told here only to see the aim move: its region's
    // drawn histogram aimed EMITTER_LIGHTS_STOPS higher at full weight - 17.424 less 2.)
    expect(ev(allTold(entry))).toBeCloseTo(17.424 - EMITTER_LIGHTS_STOPS, 2);
  });
});
