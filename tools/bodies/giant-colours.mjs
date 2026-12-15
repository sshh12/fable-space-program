// The giants' TRUE COLOUR from their measured albedo spectra (planet-render round 3; the lead's decision in
// docs/requests/planet-render-1.md: a giant looks like the light, judged against the true-colour photographs).
//
//   node tools/bodies/giant-colours.mjs            prints the table the giants' deck data quote (render/<id>.deck.json)
//
// Sources, each fetched into data/cache/bodies/<dir>/ (git-ignored) and held to its SHA-256 below:
//   - Karkoschka, E. (1998), Methane, ammonia, and temperature measurements of the Jovian planets and Titan from CCD
//     spectrophotometry, Icarus 133, 134: the full-disc albedo spectra of 1995 (ESO), 300-1050 nm, 1 nm resolution,
//     PDS dataset ESO-J/S/N/U-SPECTROPHOTOMETER-4-V2.0, file 1995low.tab (columns: vacuum and air wavelength (nm),
//     the methane absorption coefficient, the albedos of Jupiter, Saturn, Uranus, Neptune, Titan).
//   - CIE 018:2019 table 6, the CIE 1931 2-degree colour-matching functions at 1 nm (the CIE's file, whose MD5 the CIE
//     publishes: 17cca777db64b17170f06f67ce9d3ab7).
// Derived: the albedo in each channel of linear sRGB, as the renderer's bands are its channels: the reflected light's
// sRGB over the incident light's, with the Sun as a black body at 5772 K (IAU 2015 Resolution B3, the nominal solar
// effective temperature; the Fraunhofer lines are ignored) and the sRGB matrix of IEC 61966-2-1 (XYZ to linear sRGB);
// beside it the monochromatic albedo at 650 / 550 / 444 nm (the atmosphere's bands).
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const SOURCES = [
  {
    key: 'karkoschka',
    url: 'https://atmos.nmsu.edu/pdsd/archive/data/eso-jsnu-spectrophotometer-4-v20/gbat_0001/data/1995low.tab',
    path: 'data/cache/bodies/karkoschka1998/1995low.tab',
    sha256: 'd8071e071c2c0a60052ec6c164e151bd42847acf5d9bfbe1e9b2f76bf49a788b',
  },
  {
    key: 'cie',
    url: 'https://files.cie.co.at/Publications-datasets/CIE_xyz_1931_2deg.csv',
    path: 'data/cache/bodies/cie1931/CIE_xyz_1931_2deg.csv',
    sha256: 'fa663e3535a7e0763a745993a1f0a192eb0275ac46ad2d1befd7626841e713c1',
  },
];
const GIANTS = ['jupiter', 'saturn', 'uranus', 'neptune'];
const SUN_K = 5772;
const XYZ_TO_SRGB = [
  [3.2406, -1.5372, -0.4986],
  [-0.9689, 1.8758, 0.0415],
  [0.0557, -0.204, 1.057],
];

async function source(s) {
  const file = join(ROOT, s.path);
  if (!existsSync(file)) {
    const res = await fetch(s.url);
    if (!res.ok) throw new Error(`${s.url}: HTTP ${res.status}`);
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, Buffer.from(await res.arrayBuffer()));
  }
  const bytes = readFileSync(file);
  const sha = createHash('sha256').update(bytes).digest('hex');
  if (sha !== s.sha256) throw new Error(`${s.path}: SHA-256 ${sha}, expected ${s.sha256}`);
  return bytes.toString('utf8');
}

const planck = (nm) => {
  const l = nm * 1e-9;
  return 1 / (l ** 5 * (Math.exp((6.62607015e-34 * 2.99792458e8) / (l * 1.380649e-23 * SUN_K)) - 1));
};

/** Linear interpolation of a sorted table. */
const interp = (xs, ys, x) => {
  if (x <= xs[0]) return ys[0];
  if (x >= xs[xs.length - 1]) return ys[ys.length - 1];
  let lo = 0;
  let hi = xs.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (xs[mid] <= x) lo = mid;
    else hi = mid;
  }
  return ys[lo] + ((ys[hi] - ys[lo]) * (x - xs[lo])) / (xs[hi] - xs[lo]);
};

export async function giantColours() {
  const [tab, cie] = await Promise.all(SOURCES.map(source));
  const rows = tab.split(/\r?\n/).map((l) => l.trim().split(/\s+/)).filter((r) => r.length >= 8).map((r) => r.map(Number));
  const wl = rows.map((r) => r[0]);
  const cmf = cie.split(/\r?\n/).filter((l) => l.trim()).map((l) => l.split(',').map(Number));
  const sRGB = (albedoAt) => {
    const xyz = [0, 0, 0];
    const ref = [0, 0, 0];
    for (const [nm, x, y, z] of cmf) {
      const s = planck(nm);
      const p = albedoAt(nm);
      [x, y, z].forEach((v, i) => {
        xyz[i] += v * s * p;
        ref[i] += v * s;
      });
    }
    const m = (v) => XYZ_TO_SRGB.map((row) => row[0] * v[0] + row[1] * v[1] + row[2] * v[2]);
    const a = m(xyz);
    const b = m(ref);
    return a.map((v, i) => v / b[i]);
  };
  const out = {};
  GIANTS.forEach((id, g) => {
    const col = rows.map((r) => r[3 + g]);
    const at = (nm) => interp(wl, col, nm);
    const rgb = sRGB(at);
    out[id] = {
      srgbAlbedo: rgb.map((v) => Number(v.toFixed(4))),
      monochromatic650_550_444: [650, 550, 444].map((nm) => Number(at(nm).toFixed(4))),
    };
  });
  return { sources: SOURCES.map(({ key, url, sha256 }) => ({ key, url, sha256 })), sunK: SUN_K, giants: out };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  console.log(JSON.stringify(await giantColours(), null, 1));
}
