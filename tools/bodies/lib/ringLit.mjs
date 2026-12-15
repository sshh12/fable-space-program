// The rings' lit-face I/F by radius (RingRenderDef.litIF; request lead-27, granted 2026-12-15; the core's ringshine,
// request core-18, reads it beside RingRenderDef.opticalDepth). Made from the ring data's `photometry` (published I/F by
// region: Salo & French 2010, NSSDC's edges; data/defs/render/<id>.rings.json) and the strip's optical depth
// (data/defs/render/<id>/<strip>.png): per texel, the ring's I/F where opaque that the rings' own law needs to give the
// published I/F over each region's sample - the same arithmetic as src/render/giants/rings.ts ringColours, which the
// renderer runs on the strip at load (tests/unit/giants/rings.test.ts holds the two together) - then averaged over the
// texels of each of the opticalDepth table's entries. Written by tools/bodies/generate.mjs, never by hand.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { PNG } from 'pngjs';

const hg = (c, g) => (1 - g * g) / Math.pow(Math.max(1 + g * g - 2 * g * c, 1e-5), 1.5);

/** The lit face's I/F of a layer of optical depth tau whose I/F where opaque is 1, eye and Sun at mu, at `phaseDeg`. */
export function litFaceIF(tau, mu, phaseDeg, phase) {
  const pf = (c) => (1 - phase.forwardShare) * hg(c, phase.backwardG) + phase.forwardShare * hg(c, phase.forwardG);
  return (pf(-Math.cos((phaseDeg * Math.PI) / 180)) / pf(-1)) * (1 - Math.exp((-2 * tau) / mu));
}

/** Per texel of the strip: [r, g, b] of the ring's I/F where opaque (rings.ts ringColours). */
export function ringColours(alpha, innerKm, outerKm, tauScale, p, phase) {
  const width = alpha.length;
  const r = (i) => innerKm + ((i + 0.5) / width) * (outerKm - innerKm);
  const tau = alpha.map((a) => -Math.log(Math.max(1 - a, Math.exp(-8))) * tauScale);
  const meanTau = new Map();
  for (const g of p.regions) {
    const idx = [...Array(width).keys()].filter((i) => r(i) >= g.fromKm && r(i) < g.toKm);
    if (idx.length === 0) throw new Error(`ring region ${g.name} holds no texel of the strip`);
    meanTau.set(g.name, idx.reduce((s, i) => s + tau[i], 0) / idx.length);
  }
  const shape = (g, i) => Math.pow(Math.max(tau[i], 1e-4) / meanTau.get(g.name), p.tauExponent);
  const factor = new Map();
  for (const g of p.regions) {
    if (!g.iF) continue;
    const idx = [...Array(width).keys()].filter((i) => r(i) >= (g.sampleFromKm ?? g.fromKm) && r(i) < (g.sampleToKm ?? g.toKm));
    const f = [0, 0, 0];
    p.elevationsDeg.forEach((el, e) => {
      const mu = Math.sin((el * Math.PI) / 180);
      const model = idx.reduce((s, i) => s + shape(g, i) * litFaceIF(tau[i], mu, p.phaseDeg, phase), 0) / idx.length;
      for (let c = 0; c < 3; c++) f[c] += g.iF[e][c] / model / p.elevationsDeg.length;
    });
    factor.set(g.name, f);
  }
  for (const g of p.regions) {
    if (g.iF) continue;
    const base = factor.get(g.scaleOf?.region ?? '');
    if (!base) throw new Error(`ring region ${g.name}: no photometry and no region to scale`);
    factor.set(g.name, base.map((v) => v * g.scaleOf.factor));
  }
  return [...Array(width).keys()].map((i) => {
    const g = p.regions.find((x) => r(i) >= x.fromKm && r(i) < x.toKm);
    if (!g) return [0, 0, 0];
    const s = shape(g, i);
    return factor.get(g.name).map((v) => v * s);
  });
}

/** The table: for a body's ring data file (parsed, '$' keys dropped), its strip descriptor and the repository's root. */
export function ringLitTable(rings, ringDef, root) {
  const desc = JSON.parse(readFileSync(join(root, 'data/defs/render', rings.maps), 'utf8')).maps[rings.map];
  const png = PNG.sync.read(readFileSync(join(root, 'data/defs/render', desc.path)));
  const alpha = [...Array(png.width).keys()].map((i) => png.data[i * 4 + 3] / 255);
  const colour = ringColours(alpha, desc.innerKm, desc.outerKm, ringDef.opticalDepthScale, rings.photometry, rings.phase);
  const n = rings.opticalDepth.length;
  const per = png.width / n;
  if (!Number.isInteger(per)) throw new Error(`${rings.maps}: the strip's ${png.width} texels do not divide into ${n} entries`);
  return [...Array(n).keys()].map((k) => [0, 1, 2].map((c) => {
    let s = 0;
    for (let i = k * per; i < (k + 1) * per; i++) s += colour[i][c];
    return Number((s / per).toPrecision(4));
  }));
}

/** Every body of `lib` with rings and a ring render file with photometry: [relative path of its table, table]. */
export function ringLitFiles(bodies, root) {
  const out = [];
  for (const [id, b] of Object.entries(bodies)) {
    const file = join(root, 'data/defs/render', `${id}.rings.json`);
    if (!b.json?.rings?.length || !existsSync(file)) continue;
    const rings = JSON.parse(readFileSync(file, 'utf8'));
    if (!rings.photometry) continue;
    out.push([`data/defs/render/${id}.rings-lit.json`, ringLitTable(rings, b.json.rings[0], root)]);
  }
  return out;
}
