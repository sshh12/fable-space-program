/**
 * cold-start, the vehicle's textures AT REST: every texture of the material library, as the mesh store shows it
 * after the reduced copy, the piecewise upload and the replacement in place, is the texture the store had
 * before any of that - EVERY MIP LEVEL, BYTE FOR BYTE, against the same file loaded the old way (one copy of the
 * whole image, then the mip chain) on the same device (labs/vehicle/textureProof.ts).
 *
 * The image gate proves it of the pictures; this proves it of the textures, one by one, and says which file and
 * which level when it does not hold.
 *
 *   node tools/dev/heavy.mjs --class=gpu -- npx playwright test tests/browser/cold-start/textureProof.spec.ts --project=functional
 */
import { assertDiscreteGpu, expect, expectNoErrors, test } from '../harness';
import { openLab } from '../vehicle/lab';

test.setTimeout(10 * 60_000);

test('the ways of writing level 0 against one copy of the whole image (printed: which way is the old way to the byte)', async ({ page, pageLog }) => {
  await openLab(page, 'scene=pad&sun=205,40');
  await assertDiscreteGpu(page);
  // One of each kind: a data map of 512 (the wires' normal map), one of 2048, a colour map of 2048, one with alpha.
  const files: [string, boolean][] = [['vehicle/cast_n.png', false], ['vehicle/cast_orm.png', false], ['vehicle/foam_n.png', false], ['vehicle/foam_albedo.png', true], ['vehicle/grate_albedo.png', true], ['vehicle/decals.png', true]];
  for (const [file, srgb] of files) {
    const row = await page.evaluate(([f, s]) => window.__veh!.uploadWays(f, s), [file, srgb] as const);
    console.log(`[cold-start] upload ways: ${JSON.stringify(row)}`);
  }
  await expectNoErrors(page, pageLog);
});

test('at rest the mesh store holds, level for level and byte for byte, the textures of the old way', async ({ page, pageLog }) => {
  await openLab(page, 'scene=pad&sun=205,40');
  await assertDiscreteGpu(page);
  // Every texture of the library: the stack's, the launch complex's.
  await page.evaluate(() => {
    window.__veh!.vehicle.askTextures();
    window.__veh!.site!.askTextures();
  });
  await page.waitForFunction(() => window.__test!.isIdle() && window.__veh!.textures().loads.pending === 0, undefined, { timeout: 240_000 });
  const rows = await page.evaluate(() => window.__veh!.textureProof());
  await expectNoErrors(page, pageLog);

  const notShown = rows.filter((r) => r.shown === null).map((r) => r.file);
  const otherShape = rows.filter((r) => r.shown !== null && (r.shown.width !== r.width || r.shown.height !== r.height || r.shown.levels !== r.levels)).map((r) => `${r.file}: ${JSON.stringify(r.shown)} for ${r.width} x ${r.height}, ${r.levels} levels`);
  const differing = rows.filter((r) => r.differing.length > 0).map((r) => `${r.file} (${r.width} x ${r.height}${r.srgb ? ', sRGB' : ''}): ${r.differing.map((d) => `level ${d.level} ${d.bytes} bytes, up to ${d.max}`).join('; ')}`);
  const levels = rows.reduce((n, r) => n + r.levels, 0);
  console.log(`[cold-start] texture proof: ${rows.length} textures, ${levels} mip levels compared; not shown ${notShown.length}; another shape ${otherShape.length}; differing ${differing.length}`);
  for (const line of [...otherShape, ...differing]) console.log(`[cold-start] texture proof: ${line}`);
  expect(notShown, 'every library texture is shown by the store').toEqual([]);
  expect(otherShape, 'every texture has the size and the levels of its file').toEqual([]);
  expect(differing, 'no byte of any mip level differs from the old way').toEqual([]);
});
