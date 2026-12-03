/**
 * The comparison table of the activation of the Sun-rooted body set (MIGRATION_V2 step 4.4, package
 * bodies-activation): the mission `npm run test:mission` flies (`lunar-direct`, the real tiles, the scripted
 * pilot), flown on the LIVE library of data/defs, against the recording made before the activation
 * (tests/mission/trajectory-guard.json: the attended craft and the first vessel it shed at 400 control ticks as
 * float64 bit patterns), and the Sun and the launch body's moons as the live body system gives them at those
 * instants against the body system of the library of before the activation (tools/bodies/reference/v1).
 *
 * Per sample: the relative difference of the attended craft's position and velocity about its SOI body, the
 * largest difference of an attitude component, the relative difference of its mass, the angle between the two
 * libraries' directions to the Sun at the craft, and the relative difference of the place of every moon of the
 * launch body. The line of the package is 1e-9 relative; a flight that is bit-identical gives 0 in every cell.
 * Prints the rows of the 17 milestones and the largest value of every column over all 400 samples as a Markdown
 * table, and one line `ACTIVATION-TABLE {json}`; exit code 1 when a cell is over the line or the flight failed.
 *
 *   node tools/dev/heavy.mjs --class=cpu -- npx tsx tools/sim/activationTable.ts
 */
import { loadDefs } from '../../src/core/defs/loader';
import { createBodySystem } from '../../src/sim/bodies/bodySystem';
import { v1LibrarySource } from '../bodies/lib/v1Library';
import { fromBits, guardObserver, readGuard, type GuardVessel } from './trajectoryGuard';

/** The line of the comparison, relative (positions, velocities, mass) and rad (the Sun's direction). */
export const ACTIVATION_LINE = 1e-9;
const TICK_RATE = 120;

const vec = (bitsOf: readonly string[]): [number, number, number] => [fromBits(bitsOf[0]!), fromBits(bitsOf[1]!), fromBits(bitsOf[2]!)];
const norm = (a: readonly number[]): number => Math.hypot(...a);
const relative = (a: readonly number[], b: readonly number[]): number => {
  const d = norm(a.map((x, i) => x - b[i]!));
  const n = norm(b);
  return n === 0 ? d : d / n;
};

interface Row {
  why: string;
  missionTime: number;
  bodyId: string;
  /** null where the recording and the flight name different SOI bodies. */
  position: number | null;
  velocity: number | null;
  attitude: number | null;
  mass: number | null;
  shedPosition: number | null;
  sunDirection: number;
  moons: number;
}

function vesselCells(recorded: GuardVessel, flown: GuardVessel): { position: number | null; velocity: number | null; attitude: number | null; mass: number | null } {
  if (recorded.bodyId !== flown.bodyId) return { position: null, velocity: null, attitude: null, mass: null };
  const qa = flown.q.map(fromBits);
  const qb = recorded.q.map(fromBits);
  const ma = fromBits(flown.mass);
  const mb = fromBits(recorded.mass);
  return {
    position: relative(vec(flown.r), vec(recorded.r)),
    velocity: relative(vec(flown.v), vec(recorded.v)),
    attitude: Math.max(...qa.map((x, i) => Math.abs(x - qb[i]!))),
    mass: Math.abs(ma - mb) / mb,
  };
}

const { fly } = await import('../../tests/mission/harness');
const guard = readGuard();
const obs = guardObserver(guard.samples.map((s) => s.controlTick));
const f = await fly({ scenario: guard.scenario, onPilotTick: (s) => obs.onTick(s) });
const flown = obs.samples();
const live = createBodySystem(f.defs);
const before = createBodySystem(await loadDefs(v1LibrarySource()));
const launchBody = Object.values(f.defs.sites)[0]!.bodyId;
const moons = before.ids.filter((id) => before.body(id).parentId === launchBody && live.ids.includes(id));

const rows: Row[] = [];
const problems: string[] = [];
if (f.run.failure) problems.push(`the flight failed: ${f.run.failure}`);
if (flown.length !== guard.samples.length) problems.push(`${flown.length} samples flown, ${guard.samples.length} recorded`);
for (let i = 0; i < Math.min(flown.length, guard.samples.length); i++) {
  const a = flown[i]!;
  const b = guard.samples[i]!;
  if (a.tick !== b.tick) problems.push(`sample ${i}: universe tick ${a.tick}, recorded ${b.tick}`);
  const ut = b.tick / TICK_RATE;
  const cells = vesselCells(b.attended, a.attended);
  if (cells.position === null) problems.push(`sample ${i} (${b.why}): the craft is about ${a.attended.bodyId}, recorded about ${b.attended.bodyId}`);
  const [x, y, z] = vec(b.attended.r);
  const at = { x, y, z };
  const sunLive = live.sunDirectionAt(b.attended.bodyId, at, ut).dir;
  const sunBefore = before.sunDirectionAt(b.attended.bodyId, at, ut).dir;
  let moonCell = 0;
  for (const id of moons) {
    const p = live.stateRelative(id, launchBody, ut).r;
    const q = before.stateRelative(id, launchBody, ut).r;
    moonCell = Math.max(moonCell, relative([p.x, p.y, p.z], [q.x, q.y, q.z]));
  }
  const shed = a.firstShed && b.firstShed ? vesselCells(b.firstShed, a.firstShed).position : a.firstShed === b.firstShed ? 0 : null;
  if (shed === null) problems.push(`sample ${i} (${b.why}): the first shed vessel ${a.firstShed ? 'exists' : 'is gone'}, recorded ${b.firstShed ? 'present' : 'gone'} or about another body`);
  rows.push({
    why: b.why,
    missionTime: (b.tick - guard.startTick) / TICK_RATE,
    bodyId: b.attended.bodyId,
    ...cells,
    shedPosition: shed,
    sunDirection: Math.hypot(sunLive.x - sunBefore.x, sunLive.y - sunBefore.y, sunLive.z - sunBefore.z),
    moons: moonCell,
  });
}

const columns = ['position', 'velocity', 'attitude', 'mass', 'shedPosition', 'sunDirection', 'moons'] as const;
const worst = Object.fromEntries(columns.map((c) => [c, Math.max(0, ...rows.map((r) => r[c] ?? Infinity))])) as Record<(typeof columns)[number], number>;
for (const c of columns) if (!(worst[c] <= ACTIVATION_LINE)) problems.push(`${c}: largest difference ${worst[c]} over the line of ${ACTIVATION_LINE}`);
const cell = (x: number | null): string => (x === null ? 'other body' : x === 0 ? '0' : x.toExponential(2));
console.log(`the mission on the live library: root ${f.defs.rootBodyId}, ${Object.keys(f.defs.bodies).length} bodies; state hash ${f.hash}, ${f.run.stats.steps} steps; recorded before the activation: ${guard.flight.steps} steps`);
console.log('');
console.log('| Sample | T+ (s) | About | Position | Velocity | Attitude | Mass | First shed vessel | Sun direction (rad) | Moons of the launch body |');
console.log('|---|---|---|---|---|---|---|---|---|---|');
for (const r of rows.filter((x) => x.why !== 'grid'))
  console.log(`| ${r.why} | ${r.missionTime.toFixed(1)} | ${r.bodyId} | ${cell(r.position)} | ${cell(r.velocity)} | ${cell(r.attitude)} | ${cell(r.mass)} | ${cell(r.shedPosition)} | ${cell(r.sunDirection)} | ${cell(r.moons)} |`);
console.log(`| LARGEST OF ALL ${rows.length} SAMPLES | | | ${columns.map((c) => cell(worst[c])).join(' | ')} |`);
console.log('');
console.log(`ACTIVATION-TABLE ${JSON.stringify({ root: f.defs.rootBodyId, bodies: Object.keys(f.defs.bodies).length, hash: f.hash, steps: f.run.stats.steps, samples: rows.length, milestones: rows.filter((x) => x.why !== 'grid').length, worst, line: ACTIVATION_LINE, problems })}`);
if (problems.length) {
  console.log(`\nNOT WITHIN THE LINE: ${problems.join('; ')}`);
  process.exit(1);
}
