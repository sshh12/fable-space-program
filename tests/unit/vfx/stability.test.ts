import { describe, expect, it } from 'vitest';
import { STABILITY_SHADER_BITS, stabilityShaderBits, stabilitySwitchesOf } from '../../../src/render/vfx/stability';

describe('the measure\'s switches of B11 (stability.ts)', () => {
  it('reads nothing without the measurement handle: the game is drawn as it is', () => {
    expect([...stabilitySwitchesOf('?vfxoff=noise,boil')]).toEqual([]);
    expect([...stabilitySwitchesOf('?coredebug=0&vfxoff=noise')]).toEqual([]);
  });

  it('reads the comma list with the handle, and refuses a name it does not know', () => {
    expect([...stabilitySwitchesOf('?scenario=x&coredebug=1&vfxoff=noise,%20lights')].sort()).toEqual(['lights', 'noise']);
    expect([...stabilitySwitchesOf('?coredebug=1')]).toEqual([]);
    expect(() => stabilitySwitchesOf('?coredebug=1&vfxoff=noise,jitter')).toThrow(/no switch "jitter"/);
  });

  it('hands the shaders only their own switches, one bit each', () => {
    expect(stabilityShaderBits(stabilitySwitchesOf('?coredebug=1&vfxoff=noise,stagger,updepth,boil,denoise,lights'))).toBe(STABILITY_SHADER_BITS.noise | STABILITY_SHADER_BITS.stagger | STABILITY_SHADER_BITS.updepth);
    expect(stabilityShaderBits(stabilitySwitchesOf('?coredebug=1&vfxoff=boil,denoise,lights'))).toBe(0);
  });
});
