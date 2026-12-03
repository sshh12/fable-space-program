/**
 * The cloud noise volumes finished off the main thread (src/render/atmosphere/noiseVolume.ts, noiseWorker.ts;
 * cold-start: two tasks of about 90 ms in the atmosphere's start): what the worker's function gives is, byte
 * for byte and number for number, what the steps gave where they stood in clouds.ts `generateNoise` - the half
 * floats decoded, the channels equalised one by one, the levels by the box filter, the fade of the first
 * channel, the bytes of each level - and its levels are handed over, none copied.
 */
import { describe, expect, it } from 'vitest';
import { channelStd, downsampleVolume, equalise, finishNoiseVolume, noiseTransfer, type NoiseVolume } from '@/render/atmosphere/noiseVolume';
import { f16ToF32, f32ToF16 } from '@/render/core/util/gpu';

const f16 = new Float32Array(65536);
for (let i = 0; i < 65536; i++) f16[i] = f16ToF32(i);

/** A volume as the GPU pass hands it back: size^3 texels of four half floats in [0, 1], not uniformly distributed. */
function generated(size: number, seed: number): Uint16Array<ArrayBuffer> {
  const raw = new Uint16Array(size ** 3 * 4);
  let s = seed >>> 0;
  const next = (): number => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
  for (let i = 0; i < raw.length; i++) raw[i] = f32ToF16(next() ** (1 + (i & 3)));
  return raw;
}

/** The steps as `generateNoise` made them on the page's main thread. */
function asItStood(raw: Uint16Array, size: number, equalised: number): { levels: Uint8Array[]; fade: number[] } {
  const out = new Float32Array(raw.length);
  for (let i = 0; i < raw.length; i++) out[i] = f16[raw[i]!]!;
  const voxels = size ** 3;
  const channel = new Float32Array(voxels);
  for (let c = 0; c < equalised; c++) {
    for (let i = 0; i < voxels; i++) channel[i] = out[i * 4 + c]!;
    equalise(channel);
    for (let i = 0; i < voxels; i++) out[i * 4 + c] = channel[i]!;
  }
  const levels: Float32Array[] = [out];
  for (let n = size; n > 1; n >>= 1) levels.push(downsampleVolume(levels[levels.length - 1]!, n, 4));
  const std0 = channelStd(out, 4, 0);
  const fade = levels.map((l) => Math.min(1, Math.max(0, 1 - channelStd(l, 4, 0) / std0)));
  return {
    fade,
    levels: levels.map((data) => {
      const bytes = new Uint8Array(data.length);
      for (let i = 0; i < data.length; i++) bytes[i] = Math.min(255, Math.max(0, Math.round(data[i]! * 255)));
      return bytes;
    }),
  };
}

describe('a cloud noise volume finished in the worker', () => {
  for (const [name, size, equalised] of [['the base volume (every channel equalised)', 32, 4], ['the detail volume (two channels equalised)', 16, 2]] as const) {
    it(`${name}: the levels' bytes and the fade table of the steps as they stood, through the message`, () => {
      const raw = generated(size, 7 + size);
      const here = asItStood(raw.slice(), size, equalised);
      // The request crosses with the volume transferred; the answer with its levels transferred.
      const request = structuredClone({ raw, size, equalised, f16 }, { transfer: [raw.buffer] });
      expect(raw.byteLength, 'the volume left the page').toBe(0);
      const made = finishNoiseVolume(request);
      const transfer = noiseTransfer(made);
      const crossed: NoiseVolume = structuredClone(made, { transfer });
      expect(transfer.map((b) => b.byteLength), "the levels left the worker").toEqual(transfer.map(() => 0));
      expect(crossed.levels.length).toBe(Math.log2(size) + 1);
      expect(crossed.levels.map((l) => l.length)).toEqual(here.levels.map((l) => l.length));
      crossed.levels.forEach((level, i) => expect(Buffer.from(level).equals(Buffer.from(here.levels[i]!)), `level ${i}`).toBe(true));
      expect(crossed.fade).toEqual(here.fade);
      expect(crossed.fade[0]).toBe(0);
      expect(crossed.fade[crossed.fade.length - 1]).toBe(1);
    });
  }
});
