/**
 * The governor's restore rule shared with the solver, and a raised cap (capability-settings, second fix
 * round, lead decisions A and B). The plant of these tests is the cost model itself: a frame whose time
 * follows the pixels and the quality scale by the exponents the governor is given.
 */
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { parseQualityTable, presetProfile, profileOf } from '@/bench';
import { DEFAULT_GOVERNOR, governorRetarget, governorRuleOf, governorStep, initialGovernorState, predictAtScale, resolutionLimits, type GovernorConfig, type GovernorState } from '@/render/core';
import { validateProfile } from '@/render/core/quality';

const table = parseQualityTable(JSON.parse(fs.readFileSync(path.resolve(__dirname, '../../../data/defs/render/quality.json'), 'utf8')));

/** A deterministic generator (the property tests name their seed in a failure). */
function mulberry(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** The model's frame: `top` ms at the cap and quality scale 1, following both by the plant's exponents. */
const plant = (top: number, cfg: GovernorConfig, pixelExponent = cfg.pixelExponent, qualityExponent = cfg.qualityExponent) => (s: GovernorState): number =>
  top * ((s.renderScale * s.renderScale) / (cfg.renderScaleMax * cfg.renderScaleMax)) ** pixelExponent * s.qualityScale ** qualityExponent;

interface Trace {
  states: GovernorState[];
  /** Changes of the resolution and of the quality scale, by direction. */
  ups: number;
  downs: number;
}
function fly(s0: GovernorState, cfg: GovernorConfig, frames: number, ms: (s: GovernorState, frame: number) => number): Trace {
  let s = s0;
  const states: GovernorState[] = [];
  let ups = 0;
  let downs = 0;
  for (let i = 0; i < frames; i++) {
    const n = governorStep(s, ms(s, i), cfg);
    if (n.renderScale > s.renderScale + 1e-9 || n.qualityScale > s.qualityScale + 1e-9) ups++;
    if (n.renderScale < s.renderScale - 1e-9 || n.qualityScale < s.qualityScale - 1e-9) downs++;
    s = n;
    states.push(s);
  }
  return { states, ups, downs };
}
const atTop = (s: GovernorState, cfg: GovernorConfig): boolean => s.qualityScale === 1 && s.renderScale === cfg.renderScaleMax;

describe('the governor and the solver share one rule (lead decision A)', () => {
  it('has its numbers in quality.json: the defaults without a profile are the table, and a profile of the table carries them', () => {
    expect({ pressure: DEFAULT_GOVERNOR.pressure, pixelExponent: DEFAULT_GOVERNOR.pixelExponent, qualityExponent: DEFAULT_GOVERNOR.qualityExponent }).toEqual(table.governor);
    expect(DEFAULT_GOVERNOR.share).toBe(table.solver.budgetShare);
    expect(table.solver.budgetShare).toBeLessThan(table.governor.pressure);
    const p = presetProfile(table, 'medium', []);
    expect(p.governor).toEqual({ pressure: 0.92, share: 0.85, pixelExponent: 0.5, qualityExponent: 0.14 });
    expect(() => validateProfile(p)).not.toThrow();
    // A share at or over the pressure line is no rule: the table and a profile both refuse it.
    expect(() => validateProfile({ ...p, governor: { ...p.governor!, share: 0.95 } })).toThrow(/share < pressure/);
    expect(() => validateProfile({ ...p, governor: { ...p.governor!, pixelExponent: Number.NaN } })).toThrow();
    const raw = JSON.parse(fs.readFileSync(path.resolve(__dirname, '../../../data/defs/render/quality.json'), 'utf8')) as { solver: { budgetShare: number } };
    raw.solver.budgetShare = 0.93;
    expect(() => parseQualityTable(raw)).toThrow(/budgetShare/);
  });

  it('a profile solved to the share comes back to its cap after a one-second spike, within a stated time', () => {
    // Stated: 300 frames (5 s at 60 frames a second) after the spike ends, whatever the spike drove it to.
    const BACK_WITHIN = 300;
    const worst: Record<string, number> = {};
    for (const [capMp, pixelExponent] of [
      [1000, 0.5],
      [2.4, 0.5],
      [1.6, 0.9],
      [0.9, 0.3],
    ] as const) {
      const profile = { ...profileOf(table, capMp, {}), governor: { ...profileOf(table, capMp, {}).governor!, pixelExponent } };
      const limits = resolutionLimits(profile, 2560, 1440, false);
      const cfg: GovernorConfig = { ...DEFAULT_GOVERNOR, ...profile.governor, renderScaleMin: limits.scaleMin, renderScaleMax: limits.scaleMax };
      // Solved TO the share: the frame at the profile's own cap takes exactly share x budget.
      const top = cfg.share * cfg.budgetMs;
      const base = plant(top, cfg);
      for (const spike of [1.15, 1.5, 2, 4]) {
        // Steady, then 60 frames of the load times `spike`, then the load as the solver measured it.
        const t = fly(initialGovernorState(cfg), cfg, 120 + 60 + 900, (s, i) => base(s) * (i >= 120 && i < 180 ? spike : 1));
        const before = t.states[119]!;
        expect(atTop(before, cfg), 'a profile at the share is not trimmed').toBe(true);
        const during = t.states[179]!;
        if (spike * cfg.share > cfg.pressure * 1.05) expect(during.qualityScale < 1 || during.renderScale < cfg.renderScaleMax, `spike x${spike} trims`).toBe(true);
        const back = t.states.findIndex((s, i) => i >= 180 && atTop(s, cfg));
        expect(back, `cap ${capMp} MP, spike x${spike}: back at the cap`).toBeGreaterThanOrEqual(180);
        expect(back - 180).toBeLessThanOrEqual(BACK_WITHIN);
        worst[`${capMp}`] = Math.max(worst[`${capMp}`] ?? 0, back - 180);
        // And it stays: nothing moves once it is back.
        expect(t.states.slice(back).every((s) => atTop(s, cfg))).toBe(true);
      }
    }
    // The longest of them is the native profile driven to its floor: seven resolution steps and ten quality steps.
    expect(Math.max(...Object.values(worst))).toBeGreaterThan(120);
  });

  it('property: with the model, no step up is ever followed by a trim under a steady load, and a load between the lines moves nothing', () => {
    const rnd = mulberry(20261201);
    for (let n = 0; n < 400; n++) {
      const cfg: GovernorConfig = { ...DEFAULT_GOVERNOR, pixelExponent: 0.1 + 1.2 * rnd(), qualityExponent: 0.6 * rnd(), renderScaleMax: [1, 0.807, 0.659, 0.5][Math.floor(4 * rnd())]!, renderScaleMin: 0 };
      cfg.renderScaleMin = Math.max(0.3, 0.6 * cfg.renderScaleMax);
      // Any steady load, from far under the share to four times the budget, from any state.
      const top = cfg.budgetMs * (0.2 + 3.8 * rnd());
      const steps = Math.round((cfg.renderScaleMax - cfg.renderScaleMin) / cfg.renderScaleStep);
      const start: GovernorState = { ...initialGovernorState(cfg), renderScale: cfg.renderScaleMax - Math.floor(rnd() * (steps + 1)) * cfg.renderScaleStep, qualityScale: 0.5 + 0.05 * Math.floor(11 * rnd()) };
      const f = plant(top, cfg);
      const t = fly(start, cfg, 1500, (s) => f(s));
      const label = `case ${n}: top ${top.toFixed(2)} ms, exponents ${cfg.pixelExponent.toFixed(2)} / ${cfg.qualityExponent.toFixed(2)}, cap ${cfg.renderScaleMax}`;
      // Monotone: it either only restores or only trims (a start above what the load allows), never both ways.
      expect(Math.min(t.ups, t.downs), label).toBe(0);
      // Settled over the last 600 frames, and where it settled the frame is under the pressure line unless the floor is reached.
      const tail = t.states.slice(-600);
      expect(new Set(tail.map((s) => `${s.renderScale.toFixed(4)}|${s.qualityScale.toFixed(3)}`)).size, label).toBe(1);
      const end = t.states[t.states.length - 1]!;
      const atFloor = end.qualityScale <= cfg.qualityMin + 1e-9 && end.renderScale <= cfg.renderScaleMin + 1e-9;
      if (!atFloor) expect(f(end), label).toBeLessThanOrEqual(cfg.pressure * cfg.budgetMs * 1.0001);
      // A load between the lines at the top, started at the top: nothing moves at all.
      const between = cfg.budgetMs * (cfg.share + (cfg.pressure - cfg.share) * rnd());
      const still = fly(initialGovernorState(cfg), cfg, 600, (s) => plant(between, cfg)(s));
      expect(still.ups + still.downs, label).toBe(0);
      // The same load met in a trimmed state: the governor may restore towards it but never past the share, and never trims.
      const from: GovernorState = { ...initialGovernorState(cfg), renderScale: cfg.renderScaleMin, qualityScale: cfg.qualityMin };
      const held = fly(from, cfg, 1500, (s) => plant(between, cfg)(s));
      expect(held.downs, label).toBe(0);
      const rest = held.states[held.states.length - 1]!;
      expect(plant(between, cfg)(rest), label).toBeLessThanOrEqual(cfg.share * cfg.budgetMs * 1.0001);
    }
  });

  it('property: noise between the lines never pumps the resolution', () => {
    const rnd = mulberry(77);
    for (let n = 0; n < 100; n++) {
      const cfg: GovernorConfig = { ...DEFAULT_GOVERNOR, pixelExponent: 0.3 + 0.7 * rnd(), renderScaleMin: 0.6 };
      // A frame that sits at 0.80 of the budget at the top with +-4 % of noise every frame: under the share.
      const f = plant(0.8 * cfg.budgetMs, cfg);
      const t = fly(initialGovernorState(cfg), cfg, 3000, (s) => f(s) * (0.96 + 0.08 * rnd()));
      expect(t.ups + t.downs, `case ${n}`).toBe(0);
    }
  });

  it('a model that is wrong for the machine costs a trim now and then, never a pumping resolution', () => {
    // The governor believes the frame barely follows the pixels (0.2); the machine's frame follows them fully (1).
    const cfg: GovernorConfig = { ...DEFAULT_GOVERNOR, pixelExponent: 0.2, renderScaleMin: 0.5 };
    // At 0.75 of the display the frame takes 8.9 ms: the model allows the next step (9.19 ms predicted, under
    // the share's 9.35), the machine does not hold it (10.45 ms, over the pressure line's 10.12).
    const real2 = plant(8.9 / 0.75 ** 2, cfg, 1, 0);
    const from: GovernorState = { ...initialGovernorState(cfg), renderScale: 0.75, qualityScale: 0.5 };
    expect(predictAtScale(real2(from), 0.75, 0.8125, cfg)).toBeLessThanOrEqual(cfg.share * cfg.budgetMs);
    expect(real2({ ...from, renderScale: 0.8125 })).toBeGreaterThan(cfg.pressure * cfg.budgetMs);
    const t = fly(from, cfg, 36_000, (s) => real2(s));
    // Ten minutes at 60 frames a second: the failed step is retried after 300, 600, 1200, 2400, 4800, 4800... frames.
    expect(t.downs).toBeGreaterThanOrEqual(2);
    expect(t.downs).toBeLessThanOrEqual(12);
    expect(t.ups).toBe(t.downs);
    // Without the wait it would be a step up and down every 40 frames: 900 of each.
    const eager = fly(from, { ...cfg, retryFrames: 0, retryFramesMax: 0 }, 36_000, (s) => real2(s));
    expect(eager.downs).toBeGreaterThan(400);
  });
});

describe('a raised pixel cap takes effect at once (lead decision B)', () => {
  const limitsOf = (capMp: number): GovernorConfig => {
    const p = profileOf(table, capMp, {});
    const l = resolutionLimits(p, 2560, 1440, false);
    return { ...DEFAULT_GOVERNOR, ...p.governor, renderScaleMin: l.scaleMin, renderScaleMax: l.scaleMax };
  };
  it('the scale jumps to the new cap and the governor judges it from there', () => {
    const low = limitsOf(1.6);
    const high = limitsOf(1000);
    let s = fly(initialGovernorState(low), low, 200, () => 4).states[199]!;
    expect(s.renderScale).toBeCloseTo(low.renderScaleMax, 9);
    // The player chooses native: at once, not over 5 steps of 20 frames.
    s = governorRetarget(s, high, true);
    expect(s.renderScale).toBe(1);
    expect(s.cooldown).toBe(high.resolutionCooldown);
    // The machine holds it: it stays.
    const holds = fly(s, high, 300, () => 8);
    expect(holds.ups + holds.downs).toBe(0);
    // The machine does not: the governor trims from the cap (quality first, then the resolution), and that is
    // not a failed step up: no wait is started.
    const f = plant(1.6 * high.budgetMs, high, 1, 0.14);
    const over = fly(s, high, 600, (st) => f(st));
    const end = over.states[599]!;
    expect(end.renderScale).toBeLessThan(1);
    expect(f(end)).toBeLessThanOrEqual(high.pressure * high.budgetMs);
    expect(end.retryIn ?? 0).toBe(0);
    expect(over.ups).toBe(0);
  });
  it('a lowered cap is followed at once; a cap that rose for another reason is approached by the rule', () => {
    const low = limitsOf(1.6);
    const high = limitsOf(1000);
    const s = initialGovernorState(high);
    expect(governorRetarget(s, low, false).renderScale).toBeCloseTo(low.renderScaleMax, 9);
    // A window made smaller, or the cabin's minimum: no jump, the restore rule decides.
    const trimmed: GovernorState = { ...initialGovernorState(low), renderScale: low.renderScaleMin };
    const r = governorRetarget(trimmed, high, false);
    expect(r.renderScale).toBeCloseTo(Math.max(high.renderScaleMin, low.renderScaleMin), 9);
    // A pending wait after a failed step is dropped by the player's change only.
    const waiting: GovernorState = { ...trimmed, retryIn: 500, retrySpan: 600 };
    expect(governorRetarget(waiting, high, false).retryIn).toBe(500);
    expect(governorRetarget(waiting, high, true).retryIn).toBe(0);
  });
  it('a profile without a rule runs on the defaults, not on the rule of the profile before it (review 2, finding 10)', () => {
    const defaults = { pressure: DEFAULT_GOVERNOR.pressure, share: DEFAULT_GOVERNOR.share, pixelExponent: DEFAULT_GOVERNOR.pixelExponent, qualityExponent: DEFAULT_GOVERNOR.qualityExponent };
    // What the renderer does at a setQuality: the configuration in force, then the profile's rule, then its limits.
    const apply = (cfg: GovernorConfig, rule: Parameters<typeof governorRuleOf>[0]): GovernorConfig => ({ ...cfg, ...governorRuleOf(rule) });
    const calibrated = apply(DEFAULT_GOVERNOR, { pressure: 0.92, share: 0.85, pixelExponent: 0.83, qualityExponent: 0.14 });
    expect(calibrated.pixelExponent).toBe(0.83);
    // WAS: { ...cfg, ...undefined } kept 0.83 for the next profile that carried no rule.
    expect(apply(calibrated, undefined)).toMatchObject(defaults);
    expect(governorRuleOf(undefined)).toEqual(defaults);
    // A rule that states only some of the four keeps the defaults for the rest; everything else of the configuration is untouched.
    expect(apply(calibrated, { pixelExponent: 0.6 })).toMatchObject({ ...defaults, pixelExponent: 0.6, retryFrames: DEFAULT_GOVERNOR.retryFrames, budgetMs: DEFAULT_GOVERNOR.budgetMs });
  });
});
