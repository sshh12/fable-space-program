/**
 * The sky's data in stages (src/render/sky/skyLoader.ts; cold-start, items 2 and 3): the stages of a Milky Way
 * face are disjoint byte ranges that together are what the whole-file loader used; the coarse stage is the range
 * the boot pack holds; and the two places the bytes come from (a pack reader's file set, plain files by address).
 */
import { describe, expect, it } from 'vitest';
import { faceFileBytes, faceMipLayout } from '@/render/sky/skyData';
import { COARSE_FACE_SIZE, milkyWayStages, packSkyFiles, urlSkyFiles } from '@/render/sky/skyLoader';

describe('the Milky Way in stages', () => {
  it('the baked faces (2048^2, 12 levels) at the default limit of 1024: coarse from the boot pack, colour, detail', () => {
    const plan = milkyWayStages(2048, 12, 1024, true);
    expect(plan).toMatchObject({ skip: 1, faceSize: 1024, mipLevelCount: 11, detailSize: 2048, coarseMipLevel: 2 });
    expect(plan.stages.map((s) => s.name)).toEqual(['coarse', 'colour', 'detail']);
    const [coarse, colour, detail] = plan.stages;
    // deploy/boot-manifest.json: "sky/milkyway-px.rgb9e5 from byte 22020096", 349,524 bytes.
    expect(coarse).toMatchObject({ from: 22020096, length: 349524 });
    expect(coarse!.mips[0]).toEqual({ mipLevel: 2, size: COARSE_FACE_SIZE, offset: 0 });
    expect(coarse!.mips.at(-1)).toMatchObject({ mipLevel: 10, size: 1 });
    expect(colour).toMatchObject({ from: 2048 * 2048 * 4, length: (1024 * 1024 + 512 * 512) * 4, luminance: null });
    expect(colour!.mips).toEqual([
      { mipLevel: 0, size: 1024, offset: 0 },
      { mipLevel: 1, size: 512, offset: 1024 * 1024 * 4 },
    ]);
    expect(detail).toMatchObject({ from: 0, length: 2048 * 2048 * 4, mips: [], luminance: { size: 2048, offset: 0 } });
  });

  it('the stages are disjoint and together are exactly the bytes the whole-file loader used; every mip lies where the layout says', () => {
    for (const [faceSize, levels, limit, detail] of [
      [2048, 12, 1024, true],
      [2048, 12, 1024, false],
      [2048, 12, 2048, true],
      [2048, 12, 512, true],
      [2048, 12, 128, true],
      [256, 9, 1024, true],
      [4096, 13, 1024, true],
    ] as const) {
      const plan = milkyWayStages(faceSize, levels, limit, detail);
      const layout = faceMipLayout(faceSize, levels);
      const ranges = plan.stages.map((s) => [s.from, s.from + s.length] as const).sort((a, b) => a[0] - b[0]);
      for (let i = 1; i < ranges.length; i++) expect(ranges[i]![0]).toBe(ranges[i - 1]![1]);
      // From the first level the whole-file loader read (the luminance level, else the colour chain's top) to the end.
      const first = plan.detailSize > 0 ? plan.skip - 1 : plan.skip;
      expect(ranges[0]![0]).toBe(layout[first]!.offset);
      expect(ranges.at(-1)![1]).toBe(faceFileBytes(faceSize, levels));
      const mips = plan.stages.flatMap((s) => s.mips.map((m) => ({ ...m, at: s.from + m.offset })));
      expect(mips.map((m) => m.mipLevel).sort((a, b) => a - b)).toEqual(Array.from({ length: plan.mipLevelCount }, (_, i) => i));
      for (const m of mips) expect(layout[m.mipLevel + plan.skip]).toEqual({ offset: m.at, size: m.size });
      expect(plan.stages[0]!.name).toBe('coarse');
      expect(plan.stages[0]!.mips[0]!.mipLevel).toBe(plan.coarseMipLevel);
      expect(plan.stages[0]!.mips[0]!.size).toBeLessThanOrEqual(Math.max(COARSE_FACE_SIZE, 1));
    }
    // A colour chain no larger than the coarse size has no colour stage; without a skipped level there is no detail.
    expect(milkyWayStages(2048, 12, 128, false).stages.map((s) => s.name)).toEqual(['coarse']);
    expect(milkyWayStages(2048, 12, 2048, true).stages.map((s) => s.name)).toEqual(['coarse', 'colour']);
  });
});

describe("the sky's files", () => {
  it("a pack reader's file set: whole files and ranges of the set `sky`", async () => {
    const asked: string[] = [];
    const files = packSkyFiles({
      file: async (set, path) => (asked.push(`${set}/${path}`), new Uint8Array([1, 2, 3])),
      fileRange: async (set, path, from, length) => (asked.push(`${set}/${path}@${from}+${length}`), new Uint8Array(length)),
    });
    expect(await files.file('manifest.json')).toEqual(new Uint8Array([1, 2, 3]));
    expect((await files.range('milkyway-px.rgb9e5', 22020096, 349524)).length).toBe(349524);
    expect(asked).toEqual(['sky/manifest.json', 'sky/milkyway-px.rgb9e5@22020096+349524']);
  });

  it('plain files by address: a Range header; a server that answers with the whole file is cut to the range; an error status is said', async () => {
    const whole = Uint8Array.from({ length: 100 }, (_, i) => i);
    const seen: (string | undefined)[] = [];
    const ranged = urlSkyFiles('/sky/', async (input, init) => {
      const range = new Headers(init?.headers).get('range') ?? undefined;
      seen.push(`${input} ${range ?? ''}`.trim());
      if (input.endsWith('missing.bin')) return new Response('no', { status: 404 });
      const m = /^bytes=(\d+)-(\d+)$/.exec(range ?? '');
      return m ? new Response(whole.slice(Number(m[1]), Number(m[2]) + 1), { status: 206 }) : new Response(whole, { status: 200 });
    });
    expect([...(await ranged.range('face.bin', 10, 5))]).toEqual([10, 11, 12, 13, 14]);
    expect((await ranged.file('face.bin')).length).toBe(100);
    expect(seen).toEqual(['/sky/face.bin bytes=10-14', '/sky/face.bin']);
    await expect(ranged.file('missing.bin')).rejects.toThrow('/sky/missing.bin: HTTP 404');
    const unranged = urlSkyFiles('/sky', async () => new Response(whole, { status: 200 }));
    expect([...(await unranged.range('face.bin', 96, 4))]).toEqual([96, 97, 98, 99]);
    await expect(unranged.range('face.bin', 98, 4)).rejects.toThrow('answered 200 with 100 bytes for the range [98, 102)');
  });
});
