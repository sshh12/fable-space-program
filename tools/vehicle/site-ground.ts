/**
 * Site ground report: the real terrain height under every structure of every pad of every launch site,
 * relative to the pad's plane, from the baked tiles (data/tiles) through the terrain provider. Nothing is
 * fetched or baked: what the tiles hold is what is measured.
 *
 *   node tools/dev/heavy.mjs --class=cpu -- npx tsx tools/vehicle/site-ground.ts [radial | survey | verify]
 *
 * Prints, per structure, the terrain height at its origin and the lowest / highest terrain inside its
 * footprint radius; with `radial` also the terrain profile along eight bearings out to the blend radius.
 * A report for a person placing structures (how deep a skirt must go, where a slab would stand proud).
 *
 * `survey` writes the ground survey of every pad that carries structures and has none yet
 * (data/defs/visuals/sites/<siteId>.json, section `visuals/sites/<siteId>`; src/render/vehicle/site/survey.ts):
 * the highest and the lowest terrain round every node of a 5 m grid over everything the pad's structures
 * cover, from the height authority at half-metre spacing, in the pad's own east / north frame. The first pad's
 * survey is the section's `survey`, every other pad's `pads[<pad id>].survey`. A survey that exists is kept as
 * it is (Ka Lae LC-1's: its reference images rest on it); `survey --again=<site>/<pad>,...` measures those pads
 * anew. Run it again for a pad whose terrain, pad shape or structures' extent changed; `verify` re-samples the
 * terrain of every surveyed pad and fails if any point lies outside the bounds of its survey in the library.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import type { DefLibrary, LaunchSiteDef, PadDef } from '../../src/core/contracts/defs';
import { fsDefSource } from '../../src/core/defs/fsSource';
import { loadDefs } from '../../src/core/defs/loader';
import { padLocationOf, padsOf } from '../../src/core/defs/sites';
import { latLonToDir } from '../../src/core/geo/cubeSphere';
import { v3 } from '../../src/core/math';
import { createFsTileSource } from '../../src/terrain/fsTileSource';
import { createTerrainProvider } from '../../src/terrain/provider';
import { generateStructure } from '../../src/render/vehicle/site';
import { LEVEL_GROUND, siteGround, siteSurvey, surveySectionOf, type SiteSurveyDef } from '../../src/render/vehicle/site/survey';

const DEG = Math.PI / 180;
const NL = String.fromCharCode(10);

/** The survey of one pad over everything its structures cover, `above(east, north)` the terrain over its plane. */
function measure(defs: DefLibrary, site: LaunchSiteDef, pad: PadDef, above: (e: number, n: number) => number): SiteSurveyDef {
  // Extent: everything the structures cover (their meshes on level ground, in the pad frame), plus a margin.
  let e0 = Infinity;
  let e1 = -Infinity;
  let n0 = Infinity;
  let n1 = -Infinity;
  for (const s of pad.structures) {
    const v = generateStructure(defs, site, s.model, s.params ?? {}, s, LEVEL_GROUND, pad);
    const h = s.headingDeg * DEG;
    for (const m of Object.values(v.models)) {
      const p = m.lods[m.lods.length - 1]!.positions;
      for (let k = 0; k < p.length; k += 3) {
        const x = p[k]!;
        const z = p[k + 2]!;
        const ee = s.offsetEnu[0] + x * Math.cos(h) - z * Math.sin(h);
        const nn = s.offsetEnu[1] - x * Math.sin(h) - z * Math.cos(h);
        e0 = Math.min(e0, ee);
        e1 = Math.max(e1, ee);
        n0 = Math.min(n0, nn);
        n1 = Math.max(n1, nn);
      }
    }
  }
  const step = 5;
  const margin = 20;
  const east0 = Math.floor((e0 - margin) / step) * step;
  const north0 = Math.floor((n0 - margin) / step) * step;
  const nx = Math.ceil((e1 + margin - east0) / step) + 1;
  const ny = Math.ceil((n1 + margin - north0) / step) + 1;
  // Terrain at half-metre spacing over the grid and one step beyond it; a node carries the extremes within
  // one step of it, widened by what stones and hummocks smaller than the sampling can add (5 cm).
  const sub = 2;
  const W = ((nx - 1) * step + 2 * step) * sub + 1;
  const Hh = ((ny - 1) * step + 2 * step) * sub + 1;
  const fine = new Float32Array(W * Hh);
  for (let j = 0; j < Hh; j++) for (let i = 0; i < W; i++) fine[j * W + i] = above(east0 - step + i / sub, north0 - step + j / sub);
  const hiCm: number[] = [];
  const loCm: number[] = [];
  for (let j = 0; j < ny; j++) {
    for (let i = 0; i < nx; i++) {
      let lo = Infinity;
      let hi = -Infinity;
      for (let dj = 0; dj <= 2 * step * sub; dj++) {
        for (let di = 0; di <= 2 * step * sub; di++) {
          const h = fine[(j * step * sub + dj) * W + i * step * sub + di]!;
          lo = Math.min(lo, h);
          hi = Math.max(hi, h);
        }
      }
      hiCm.push(Math.ceil(hi * 100) + 5);
      loCm.push(Math.floor(lo * 100) - 5);
    }
  }
  return { source: `terrain provider (data/tiles), pad shape of ${site.id}${pad.id === padsOf(site)[0]!.id ? '' : ` ${pad.id}`}; tools/vehicle/site-ground.ts survey`, step, east0, north0, nx, ny, hiCm, loCm };
}

/** A survey as the section file holds it, one line of the file per row of the grid, at the given indent. */
function surveyText(s: SiteSurveyDef, indent: string): string[] {
  const rows = (a: number[]): string => {
    const out: string[] = [];
    for (let j = 0; j < s.ny; j++) out.push(`${indent}  ${a.slice(j * s.nx, (j + 1) * s.nx).join(',')}`);
    return ['[', out.join(`,${NL}`), `${indent}]`].join(NL);
  };
  return [`${indent}"source": ${JSON.stringify(s.source)},`, `${indent}"step": ${s.step},`, `${indent}"east0": ${s.east0},`, `${indent}"north0": ${s.north0},`, `${indent}"nx": ${s.nx},`, `${indent}"ny": ${s.ny},`, `${indent}"hiCm": ${rows(s.hiCm)},`, `${indent}"loCm": ${rows(s.loCm)}`];
}

async function main(): Promise<void> {
  const defs = await loadDefs(fsDefSource());
  const terrain = await createTerrainProvider(defs, createFsTileSource(path.resolve('data/tiles')));
  const radial = process.argv.includes('radial');
  const survey = process.argv.includes('survey');
  const verify = process.argv.includes('verify');
  const again = new Set((process.argv.find((a) => a.startsWith('--again='))?.slice('--again='.length) ?? '').split(',').filter((x) => x.length > 0));
  let failed = false;
  for (const site of Object.values(defs.sites)) {
    const body = defs.bodies[site.bodyId]!;
    const first = padsOf(site)[0]!;
    /** The section as it will be written: the first pad's survey and every other pad's. */
    const written: { survey: SiteSurveyDef | null; pads: Map<string, SiteSurveyDef> } = { survey: null, pads: new Map() };
    let measured = 0;
    for (const pad of padsOf(site)) {
      const kept = siteSurvey(defs, site, pad);
      const remeasure = survey && pad.structures.length > 0 && (!kept || again.has(`${site.id}/${pad.id}`));
      if (pad.structures.length === 0 && !kept) continue;
      if (survey && !remeasure) {
        if (kept) {
          if (pad.id === first.id) written.survey = kept;
          else written.pads.set(pad.id, kept);
        }
        continue;
      }
      const at = padLocationOf(site, pad.id);
      const up = latLonToDir(at.latDeg * DEG, at.lonDeg * DEG);
      const east = v3.normalize(v3.cross({ x: 0, y: 0, z: 1 }, up));
      const north = v3.cross(up, east);
      await terrain.ensureLoaded(site.bodyId, up, pad.blendRadius + 200, 'site-ground');
      const elevation = typeof at.padElevation === 'number' ? at.padElevation : terrain.heightAt(site.bodyId, up);
      const R = body.radius + elevation;
      /** Terrain height above the pad's tangent plane at an east / north offset from its centre, m. */
      const above = (e: number, n: number): number => {
        const p = v3.add(v3.scale(up, R), v3.add(v3.scale(east, e), v3.scale(north, n)));
        const dir = v3.normalize(p);
        const h = terrain.heightAt(site.bodyId, dir);
        // Height of the terrain point over the tangent plane (the curvature drop is part of what a structure sees).
        return v3.dot(v3.scale(dir, body.radius + h), up) - R;
      };
      if (survey) {
        const s = measure(defs, site, pad, above);
        if (pad.id === first.id) written.survey = s;
        else written.pads.set(pad.id, s);
        measured++;
        console.log(`site ${site.id} ${pad.id}: survey ${s.nx} x ${s.ny} nodes at ${s.step} m from E ${s.east0} N ${s.north0}, terrain ${Math.min(...s.loCm) / 100} .. ${Math.max(...s.hiCm) / 100} m about the pad plane`);
        continue;
      }
      if (verify) {
        if (!kept) {
          if (pad.structures.length > 0) {
            console.log(`site ${site.id} ${pad.id}: structures and no survey in the library`);
            failed = true;
          }
          continue;
        }
        const g = siteGround(defs, site, pad);
        let worst = 0;
        let n = 0;
        for (let nn = kept.north0; nn <= kept.north0 + (kept.ny - 1) * kept.step; nn += 1.37) {
          for (let ee = kept.east0; ee <= kept.east0 + (kept.nx - 1) * kept.step; ee += 1.37) {
            const h = above(ee, nn);
            worst = Math.max(worst, h - g.hi(ee, -nn), g.lo(ee, -nn) - h);
            n++;
          }
        }
        console.log(`site ${site.id} ${pad.id}: ${n} terrain samples against the survey, worst excess over its bounds ${worst.toFixed(3)} m`);
        if (worst > 0.01) failed = true;
        continue;
      }
      console.log(`site ${site.id} ${pad.id}: pad elevation ${elevation.toFixed(2)} m, terrain at the centre ${terrain.heightAt(site.bodyId, up).toFixed(2)} m, flat ${pad.flatRadius} m, blend ${pad.blendRadius} m`);
      if (radial) {
        for (let b = 0; b < 360; b += 45) {
          const row: string[] = [];
          for (const d of [50, 100, 140, 160, 200, 250, 300, 350, 400, 450, 500, 600, 750, 900]) row.push(`${d}:${above(Math.sin(b * DEG) * d, Math.cos(b * DEG) * d).toFixed(2)}`);
          console.log(`  bearing ${String(b).padStart(3)}  ${row.join('  ')}`);
        }
      }
      for (const s of pad.structures) {
        const [e, n, u] = s.offsetEnu;
        const p = (s.params ?? {}) as Record<string, unknown>;
        const reach = Math.max(Number(p['radius'] ?? 0), Number(p['length'] ?? 0) / 2, Number(p['width'] ?? 0) / 2, Number(p['size'] ?? 0) / 2, 5);
        let lo = Infinity;
        let hi = -Infinity;
        for (let k = 0; k < 24; k++) {
          const a = (k / 24) * 2 * Math.PI;
          for (const f of [0.5, 1]) {
            const h = above(e + Math.cos(a) * reach * f, n + Math.sin(a) * reach * f);
            lo = Math.min(lo, h);
            hi = Math.max(hi, h);
          }
        }
        console.log(`  ${s.model.padEnd(20)} at E ${e.toFixed(0).padStart(5)} N ${n.toFixed(0).padStart(5)} y ${u.toFixed(2).padStart(6)}  terrain ${above(e, n).toFixed(2).padStart(7)}  within ${reach.toFixed(0).padStart(4)} m: ${lo.toFixed(2)} .. ${hi.toFixed(2)}`);
      }
    }
    if (survey && measured > 0) {
      // Every other pad's survey first, then the first pad's: a section that held only the first pad's keeps
      // its lines as they were.
      const lines: string[] = ['{'];
      if (written.pads.size > 0) {
        lines.push('  "pads": {');
        const ids = padsOf(site).map((p) => p.id).filter((id) => written.pads.has(id));
        ids.forEach((id, i) => {
          lines.push(`    ${JSON.stringify(id)}: {`, '      "survey": {', ...surveyText(written.pads.get(id)!, '        '), '      }', `    }${i + 1 < ids.length ? ',' : ''}`);
        });
        lines.push(`  }${written.survey ? ',' : ''}`);
      }
      if (written.survey) lines.push('  "survey": {', ...surveyText(written.survey, '    '), '  }');
      lines.push('}', '');
      const text = lines.join(NL);
      const file = path.resolve('data/defs', `${surveySectionOf(site.id)}.json`);
      mkdirSync(path.dirname(file), { recursive: true });
      writeFileSync(file, text);
      console.log(`site ${site.id}: ${measured} pad(s) surveyed -> ${file} (${(text.length / 1024).toFixed(0)} KB)`);
    }
  }
  if (failed) {
    console.error('site ground: a survey in the library does not bound the terrain, or a pad with structures has none; run `site-ground.ts survey`');
    process.exitCode = 1;
  }
}

await main();
