/**
 * THE SHELL's IN-SCATTER FOR A TRANSPARENT BEHIND A BODY's LIMB, the atmosphere's side (request atmosphere-clouds-16;
 * round picture-stability 8, item 3: built in src/render/atmosphere by the lead's leave, shaders/march.ts and feature.ts):
 * the composite's text in a fourth mode, 'scatter', publishes the composite's own `add`; the composite itself is as it was,
 * to the byte (no pixel of the HDR target can move by it).
 */
import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { compositeFineFsWgsl, compositeFsWgsl } from '@/render/atmosphere/shaders/march';

const sha = (s: string): string => createHash('sha256').update(s).digest('hex').slice(0, 16);

describe("the atmosphere publishes the shell's in-scatter: the composite's own `add` again, the composite as it is", () => {
  it("the composite's draws (dual, mul, add; half resolution and the fine tile) are the texts of round 7, to the byte", () => {
    // (sha-256 of each text on the commit before this change, f6cecac7, and after it.)
    const before: Record<'dual' | 'mul' | 'add', [string, string]> = { dual: ['7be7805c47d2b3d4', '6c019e6834abe115'], mul: ['30eafe3105569866', 'b5fb13cd740ef0f7'], add: ['298db7475e26b21b', 'b623ee95edc49453'] };
    for (const mode of ['dual', 'mul', 'add'] as const) {
      expect([sha(compositeFsWgsl(mode)), sha(compositeFineFsWgsl(mode))], mode).toEqual(before[mode]);
    }
  });

  it("the mode 'scatter' is the composite's text with one output: its `add`, and a = 1 where it changes the pixel; no blending, no second source", () => {
    for (const [scatter, add] of [[compositeFsWgsl('scatter'), compositeFsWgsl('add')], [compositeFineFsWgsl('scatter'), compositeFineFsWgsl('add')]] as const) {
      const body = (s: string): string => s.slice(s.indexOf('@fragment fn fs'));
      expect(body(scatter)).toBe(body(add));
      expect(scatter).not.toContain('dual_source_blending');
      expect(scatter).toContain('struct CompositeOut { @location(0) scatter: vec4f }');
      expect(scatter).toContain('let crosses = min(mul.r, min(mul.g, mul.b)) < 1.0 || max(add.r, max(add.g, add.b)) > 0.0;\n  return CompositeOut(vec4f(add, select(0.0, 1.0, crosses)));');
    }
  });
});
