/**
 * The checks of an activated body library (tools/bodies/activate.mjs runs this): the library under a defs
 * root loads and the body system accepts it, the lunar mission's start (tools/sim/start-time.json) still meets
 * its three constraints, the Sun's declination at the solstices and equinoxes is within 0.05 deg of the real
 * instants (the sim-orbits gate), and the Sun's direction at the Earth is the reference library's within 0.0035
 * deg of declination over 2029-2031 and within 1e-9 rad as a direction, with the launch body's moons within 1e-9
 * relative of their place and velocity there (the reference is the library of before the activation: a whole
 * defs root, or the kept body files of tools/bodies/reference/v1 over this root's other files). With --tiles the
 * radius of every body with terrain is its tile set manifest's (the bake's) and with bodies/radii.json present
 * the table's; with --staged every entry of the staged credits is in visuals/credits.json and no id is there
 * twice. Prints one JSON object; exit code 1 when a check fails.
 *
 *   npx tsx tools/bodies/activate-check.ts --defs <defs root> [--reference <defs root> | --v1 <reference root>] [--tiles <tiles root>] [--staged <staged root>]
 */
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { fsDefSource } from '../../src/core/defs/fsSource';
import { loadDefs } from '../../src/core/defs/loader';
import { DEG } from '../../src/core/math/scalar';
import { createBodySystem } from '../../src/sim/bodies/bodySystem';
import { checkStartConstraints, type StartLaunchKind } from '../../src/sim/nav/startWindow';
import { v1LibrarySource } from './lib/v1Library';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const arg = (name: string): string | undefined => {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? process.argv[i + 1] : undefined;
};
const utOf = (iso: string): number => (Date.parse(iso) - Date.UTC(2000, 0, 1, 12)) / 1000;

/** UTC instants of the 2024 and 2025 equinoxes and solstices and the Sun's declination there (the sim-orbits gate). */
const SEASONS: [string, number][] = [
  ['2024-03-20T03:06Z', 0],
  ['2024-06-20T20:51Z', 23.4362],
  ['2024-09-22T12:44Z', 0],
  ['2024-12-21T09:20Z', -23.4362],
  ['2025-03-20T09:01Z', 0],
  ['2025-06-21T02:42Z', 23.4362],
  ['2025-09-22T18:19Z', 0],
  ['2025-12-21T15:03Z', -23.4362],
];

async function main(): Promise<void> {
  const defsRoot = arg('defs');
  if (!defsRoot) throw new Error('usage: activate-check.ts --defs <defs root> [--reference <defs root>]');
  const defs = await loadDefs(fsDefSource(defsRoot));
  const system = createBodySystem(defs);
  const out: Record<string, unknown> = { defsRoot, bodies: system.ids.length, root: system.rootId, star: system.starId };
  const failures: string[] = [];

  const earth = Object.values(defs.sites)[0]!.bodyId;
  const sunDecAt = (sys: typeof system, ut: number): number => Math.asin(sys.sunDirectionAt(earth, { x: 0, y: 0, z: 0 }, ut).dir.z) / DEG;
  let worstSeason = 0;
  for (const [iso, dec] of SEASONS) worstSeason = Math.max(worstSeason, Math.abs(sunDecAt(system, utOf(iso)) - dec));
  out['solsticeWorstDeg'] = worstSeason;
  if (!(worstSeason < 0.05)) failures.push(`Sun declination at the solstices and equinoxes off by ${worstSeason.toFixed(4)} deg (gate 0.05)`);

  // The reference: a whole defs root (--reference), or the body files of before the activation over this
  // root's other files (--v1; tools/bodies/lib/v1Library.ts).
  const v1Root = arg('v1');
  const refRoot = arg('reference') ?? path.join(repoRoot, 'data', 'defs');
  const ref = createBodySystem(await loadDefs(v1Root ? v1LibrarySource(defsRoot, v1Root) : fsDefSource(refRoot)));
  out['reference'] = { root: ref.rootId, bodies: ref.ids.length, from: v1Root ?? refRoot };
  let worstDec = 0;
  /** Largest angle between the two libraries' directions to the Sun at the Earth's centre, rad. */
  let worstSunAngle = 0;
  /** Largest difference of the Sun's distance, of the common bodies' places and velocities about the Earth, relative. */
  let worstSunDistance = 0;
  let worstPlace = 0;
  let worstVelocity = 0;
  const common = system.ids.filter((id) => id !== earth && ref.ids.includes(id) && system.body(id).parentId === earth);
  const t0 = utOf('2029-01-01T00:00Z');
  const t1 = utOf('2031-01-01T00:00Z');
  for (let k = 0; k <= 1000; k++) {
    const ut = t0 + ((t1 - t0) * k) / 1000;
    worstDec = Math.max(worstDec, Math.abs(sunDecAt(system, ut) - sunDecAt(ref, ut)));
    const a = system.sunDirectionAt(earth, { x: 0, y: 0, z: 0 }, ut);
    const b = ref.sunDirectionAt(earth, { x: 0, y: 0, z: 0 }, ut);
    worstSunAngle = Math.max(worstSunAngle, Math.hypot(a.dir.x - b.dir.x, a.dir.y - b.dir.y, a.dir.z - b.dir.z));
    worstSunDistance = Math.max(worstSunDistance, Math.abs(a.distance - b.distance) / b.distance);
    for (const id of common) {
      const p = system.stateRelative(id, earth, ut);
      const q = ref.stateRelative(id, earth, ut);
      worstPlace = Math.max(worstPlace, Math.hypot(p.r.x - q.r.x, p.r.y - q.r.y, p.r.z - q.r.z) / Math.hypot(q.r.x, q.r.y, q.r.z));
      worstVelocity = Math.max(worstVelocity, Math.hypot(p.v.x - q.v.x, p.v.y - q.v.y, p.v.z - q.v.z) / Math.hypot(q.v.x, q.v.y, q.v.z));
    }
  }
  out['sunDeclinationAgainstReferenceDeg'] = worstDec;
  out['sunDirectionAgainstReferenceRad'] = worstSunAngle;
  out['sunDistanceAgainstReferenceRelative'] = worstSunDistance;
  out['moonsOfTheLaunchBodyAgainstReference'] = { bodies: common, placeRelative: worstPlace, velocityRelative: worstVelocity };
  if (!(worstDec < 0.0035)) failures.push(`Sun declination at the Earth differs from the reference library by ${worstDec} deg over 2029-2031 (gate 0.0035)`);
  if (!(worstSunAngle <= 1e-9)) failures.push(`the Sun's direction at the Earth differs from the reference library by ${worstSunAngle} rad over 2029-2031 (gate 1e-9)`);
  if (!(worstPlace <= 1e-9 && worstVelocity <= 1e-9)) failures.push(`a moon of the launch body stands ${worstPlace} (velocity ${worstVelocity}) relative from its place in the reference library (gate 1e-9)`);

  // The radii: the body file, the table of radii beside it and the baked tile set's manifest state one datum sphere.
  const tilesRoot = arg('tiles');
  const radiiTable = (await fsDefSource(defsRoot).read('bodies/radii.json')) as { bodies: { id: string; meanRadius: number; equatorialRadius: number; polarRadius: number }[] } | undefined;
  const radii = { table: 0, manifests: 0, differences: [] as string[] };
  for (const def of Object.values(defs.bodies)) {
    const row = radiiTable?.bodies.find((b) => b.id === def.id);
    if (radiiTable) {
      radii.table++;
      if (!row) radii.differences.push(`${def.id}: not in bodies/radii.json`);
      else if (row.meanRadius !== def.radius) radii.differences.push(`${def.id}: radius ${def.radius} m in its file, ${row.meanRadius} m in bodies/radii.json`);
    }
    if (tilesRoot && def.terrain) {
      const file = path.join(tilesRoot, def.terrain.tileset, 'manifest.json');
      const manifest = await fs.readFile(file, 'utf8').then((t) => JSON.parse(t) as { radius: number }, () => null);
      if (manifest === null) radii.differences.push(`${def.id}: no baked tile set at ${file}`);
      else {
        radii.manifests++;
        if (manifest.radius !== def.radius) radii.differences.push(`${def.id}: radius ${def.radius} m in its file, ${manifest.radius} m in the manifest of the tile set ${def.terrain.tileset}`);
      }
    }
  }
  // The giants' maps state the radii their bake projected with (render/<id>.maps.json): the body file's datum sphere.
  let maps = 0;
  for (const def of Object.values(defs.bodies)) {
    const m = (await fsDefSource(defsRoot).read(`render/${def.id}.maps.json`)) as { body: string; radii: { mean: number } } | undefined;
    if (m === undefined) continue;
    maps++;
    if (m.body !== def.id) radii.differences.push(`${def.id}: render/${def.id}.maps.json is of the body ${m.body}`);
    if (m.radii.mean !== def.radius) radii.differences.push(`${def.id}: radius ${def.radius} m in its file, ${m.radii.mean} m in render/${def.id}.maps.json`);
  }
  out['radii'] = { ...radii, maps };
  for (const d of radii.differences) failures.push(`radii: ${d}`);

  // The credits: every entry of the staged credits is in the library's credits, field for field.
  const stagedRoot = arg('staged');
  if (stagedRoot) {
    type Credits = { entries: { id: string; category?: string }[] };
    const stagedCredits = JSON.parse(await fs.readFile(path.join(stagedRoot, 'credits.json'), 'utf8')) as Credits;
    const live = (await fsDefSource(defsRoot).read('visuals/credits.json')) as Credits | undefined;
    // field for field but for the group of the Credits screen, which the merge adds (activate.mjs)
    const bare = (e: { id: string; category?: string }): string => JSON.stringify(Object.fromEntries(Object.entries(e).filter(([k]) => k !== 'category')));
    const have = new Set((live?.entries ?? []).map(bare));
    const missing = stagedCredits.entries.filter((e) => !have.has(bare(e))).map((e) => e.id);
    const ungrouped = (live?.entries ?? []).filter((e) => e.category === undefined).map((e) => e.id);
    if (ungrouped.length) failures.push(`credits: entries without a category in visuals/credits.json (${ungrouped.join(', ')})`);
    const ids = (live?.entries ?? []).map((e) => e.id);
    const twice = [...new Set(ids.filter((id, i) => ids.indexOf(id) !== i))];
    out['credits'] = { staged: stagedCredits.entries.length, library: ids.length, missing, twice };
    if (missing.length) failures.push(`credits: ${missing.length} staged entries are not in visuals/credits.json (${missing.join(', ')})`);
    if (twice.length) failures.push(`credits: ids listed twice in visuals/credits.json (${twice.join(', ')})`);
  }

  const st = JSON.parse(await fs.readFile(path.join(repoRoot, 'tools', 'sim', 'start-time.json'), 'utf8')) as {
    startUt: number;
    site: { bodyId: string; latDeg: number; lonDeg: number; padElevation: number };
    targetBodyId: string;
    landing: { bodyId: string; latDeg: number; lonDeg: number };
    constraints: { launchKind: StartLaunchKind; padSunElevationDeg: [number, number]; landingWindowDays: [number, number]; landingSunElevationDeg: [number, number] };
  };
  const r = checkStartConstraints(
    system,
    { bodyId: st.site.bodyId, latitude: st.site.latDeg * DEG, longitude: st.site.lonDeg * DEG, elevation: st.site.padElevation },
    st.targetBodyId,
    { bodyId: st.landing.bodyId, latitude: st.landing.latDeg * DEG, longitude: st.landing.lonDeg * DEG },
    st.startUt,
    {
      launchKind: st.constraints.launchKind,
      padSunElevationDeg: st.constraints.padSunElevationDeg,
      landingWindow: [st.constraints.landingWindowDays[0] * 86400, st.constraints.landingWindowDays[1] * 86400],
      landingSunElevationDeg: st.constraints.landingSunElevationDeg,
    },
  );
  out['startConstraints'] = { ok: r.ok, launch: r.launch, padSun: r.padSun, landingSun: r.landingSun };
  if (!r.ok) failures.push('the lunar mission start no longer meets its constraints (checkStartConstraints)');
  out['failures'] = failures;
  console.log(JSON.stringify(out, null, 2));
  process.exit(failures.length ? 1 : 0);
}

main().catch((e: unknown) => {
  console.error(e instanceof Error ? e.message : String(e));
  process.exit(1);
});
