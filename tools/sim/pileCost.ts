/**
 * What a pile of wreckage costs an island, and what the two weld rules make of it (docs/handoff/contact-docking.md
 * section 12; `IslandImpl.weldTouching`, the rules' `contactPairBudget`; `IslandImpl.mergeFragments`,
 * `docking.islandVesselBudget`): 200 pieces of debris and a piloted capsule in one island,
 *
 *  - DENSE (a lattice 8 m apart: the 10 m fairing panels are in each other, one pile in mutual contact): a step
 *    before the first control tick, the step of the first control tick (the welds), every step from the second
 *    control tick on (median, p99, the largest), with the pairs in contact per step and the members;
 *  - the same with every piece protected (no weld): what the pile costs as it is;
 *  - APART (30 m): nothing touches, nothing is welded.
 *
 *   node tools/dev/heavy.mjs --class=cpu -- npx tsx tools/sim/pileCost.ts [contactPairBudget ...]   (default: the rules' own)
 *   PILE_SCENES=review ... tools/sim/pileCost.ts   the review's two scenes of finding [5] (400 pieces; 200 launched craft), with their digests
 *   (the profile: node --cpu-prof --cpu-prof-dir=<dir> --import tsx tools/sim/pileCost.ts)
 *
 * THE LINES: ARCHITECTURE 29.2, "real-time island step, per worker: p99 <= 6 ms of the 8.33 ms tick"; the lead's
 * of 2026-12-03: the dense cloud's step under one tick from the second control tick on. Times are this machine's,
 * with whatever else runs on it (PACKAGE_RULES 16): the counts beside them are not.
 */
import { Prng } from '../../src/core/math/hash';
import { contactTuning } from '../../src/sim/contact/tuning';
import { createIsland, type AdvanceReport, type Island } from '../../src/sim/island';
import { queryCounters, resetQueryCounters, setPairPreTest } from '../../src/sim/vessel/collide/colliders';
import { loadLibrary, orbiter, PILOT, protect, setup, TICK0 } from '../../tests/unit/sim-island/helpers';
import { cloud, debrisOf, EARTH_MU, LEO, shedPieces, wreckRules } from '../../tests/unit/docking/wreckScenes';

const STEPS = Number(process.env.PILE_STEPS ?? 484);
const s = setup(await loadLibrary());
const pieces = shedPieces(s);
const ms = (fn: () => void): number => {
  const t0 = process.hrtime.bigint();
  fn();
  return Number(process.hrtime.bigint() - t0) / 1e6;
};
const pct = (xs: readonly number[], p: number): number => (xs.length === 0 ? NaN : xs.slice().sort((a, b) => a - b)[Math.min(xs.length - 1, Math.floor(p * xs.length))]!);

interface Row {
  ms: number;
  control: boolean;
  welds: number;
  byContact: number;
  pairs: number;
  members: number;
}

function fly(island: Island, steps: number): Row[] {
  const rows: Row[] = [];
  for (let i = 0; i < steps; i++) {
    const pairs0 = island.counters.contactPairs;
    let report: AdvanceReport | null = null;
    const t = ms(() => {
      report = island.step();
    });
    const merged = (report as AdvanceReport | null)?.merged ?? [];
    rows.push({ ms: t, control: island.tick % 4 === 0, welds: merged.length, byContact: merged.filter((m) => m.rule === 'contact').length, pairs: island.counters.contactPairs - pairs0, members: island.members.length });
  }
  return rows;
}

function say(name: string, rows: readonly Row[]): void {
  const first = rows.findIndex((r) => r.control);
  const second = rows.findIndex((r, k) => r.control && k > first);
  const after = rows.slice(second);
  const all = after.map((r) => r.ms);
  const f = rows[first]!;
  const later = rows.slice(first + 1).reduce((n, r) => n + r.welds, 0);
  console.log(
    `${name}: before the first control tick ${rows.slice(0, first).map((r) => r.ms.toFixed(1)).join(', ')} ms a step (${rows[0]!.pairs} pairs in contact, ${rows[0]!.members} members); ` +
      `THE FIRST CONTROL TICK ${f.ms.toFixed(1)} ms (${f.welds} welds, ${f.byContact} of them of pieces that touch; ${f.members} members after); ` +
      `the three steps after it ${rows.slice(first + 1, second).map((r) => `${r.ms.toFixed(2)} (${r.pairs})`).join(', ')} ms (pairs); ` +
      `FROM THE SECOND CONTROL TICK ON, ${all.length} steps: median ${pct(all, 0.5).toFixed(2)}, p99 ${pct(all, 0.99).toFixed(2)}, the largest ${Math.max(...all).toFixed(2)} ms; ` +
      `pairs in contact a step: ${after[0]!.pairs} at its first, at most ${Math.max(...after.map((r) => r.pairs))}, ${after[after.length - 1]!.pairs} at the end; ${later} welds after the first control tick; ${after[after.length - 1]!.members} members at the end`,
  );
}

/**
 * THE REVIEW'S TWO SCENES OF FINDING [5] (review 1, `probe-cost`): `count` pieces in the dense cloud's lattice (ten by ten
 * by as many layers as it takes, 8 m apart, the builders' drift and spin), and the same pieces each LAUNCHED AS A CRAFT
 * (no lineage: `mergeable` welds none of them).
 */
function lattice(deps: typeof s.deps, count: number, launched: boolean): Island {
  const island = createIsland(deps, { id: 'i-1', tick: TICK0 - 5, bodyId: 'earth' });
  island.add(orbiter(deps.defs, 'alpha', 7, EARTH_MU, LEO, { x: 0, y: -60, z: 0 }), { pilot: PILOT, attended: true });
  const light = pieces.filter((p) => p.mp.mass <= 5000);
  const rng = new Prng(2026);
  const name = launched ? 'ship' : 'wreck';
  for (let k = 0; k < count; k++) {
    const at = { x: 8 * (k % 10), y: 8 * (Math.floor(k / 10) % 10), z: 8 * Math.floor(k / 100) };
    const v = debrisOf(light[k % light.length]!, `${name}-${String(k).padStart(3, '0')}`, at, { x: 0.6 * (rng.next() - 0.5), y: 0.6 * (rng.next() - 0.5), z: 0.6 * (rng.next() - 0.5) }, { x: 0.2 * (rng.next() - 0.5), y: 0, z: 0.2 * (rng.next() - 0.5) });
    if (launched) {
      v.crafts[0]!.parent = null;
      v.crafts[0]!.craftId = `${name}${k}`;
      v.id = `${name}${k}`;
    }
    island.add(v);
  }
  island.recordOps = true;
  return island;
}

// PILE_SCENES=review: only the review's two scenes of finding [5] (400 pieces; 200 launched craft), each with its digest
// (the island's hash at the end and the welds, pairs and members: what a cut of the step's cost must leave as it was).
if (process.env.PILE_SCENES === 'review') {
  const report = (name: string, island: Island, rows: readonly Row[]): void => {
    const first = rows.findIndex((r) => r.control);
    const after = rows.slice(rows.findIndex((r, k) => r.control && k > first)).map((r) => r.ms);
    console.log(
      `${name}: before the first control tick ${rows.slice(0, first).map((r) => r.ms.toFixed(1)).join(', ')} ms; THE FIRST CONTROL TICK ${rows[first]!.ms.toFixed(1)} ms (${rows[first]!.welds} welds); ` +
        `the four steps to it ${rows.slice(0, first + 1).reduce((t, r) => t + r.ms, 0).toFixed(0)} ms; from the second control tick on, ${after.length} steps: median ${pct(after, 0.5).toFixed(2)}, p99 ${pct(after, 0.99).toFixed(2)}, the largest ${Math.max(...after).toFixed(2)} ms; ` +
        `all ${rows.length} steps ${rows.reduce((t, r) => t + r.ms, 0).toFixed(0)} ms. DIGEST: hash ${island.hash()}, welds ${rows.reduce((n, r) => n + r.welds, 0)}, pairs in contact ${rows.reduce((n, r) => n + r.pairs, 0)}, members ${island.members.length}`,
    );
  };
  // (PILE_REVIEW=dense or =launched: that scene alone, for a profile of its own.)
  const only = process.env.PILE_REVIEW ?? '';
  if (only !== 'launched') {
    const dense = lattice(s.deps, 400, false);
    report('THE REVIEW\'S 400 PIECES (8 m)', dense, fly(dense, Number(process.env.PILE_STEPS ?? 124)));
  }
  if (only !== 'dense') {
    const launched = lattice(s.deps, 200, true);
    report('THE REVIEW\'S 200 PIECES EACH LAUNCHED AS A CRAFT (8 m; nothing may be welded)', launched, fly(launched, Number(process.env.PILE_STEPS ?? 124)));
  }
  process.exit(0);
}

// PILE_PRETEST=0: the distance queries without their pre-test (`partedBeyond`: a separating axis before GJK), for the
// cost it takes away; the scene's welds, pairs and members are the same either way (the pre-test is exact).
if (process.env.PILE_PRETEST === '0') setPairPreTest(false);
console.log(`the pair pass's distance queries ${process.env.PILE_PRETEST === '0' ? 'WITHOUT' : 'with'} the pre-test`);
const budgets = process.argv.slice(2).map(Number).filter((x) => x > 0);
for (const budget of budgets.length > 0 ? budgets : [contactTuning(s.deps.rules).contactPairBudget]) {
  const deps = { ...s.deps, rules: wreckRules({ contactPairBudget: budget }) };
  const dense = cloud(deps, pieces, 8);
  dense.recordOps = true;
  resetQueryCounters();
  say(`DENSE (8 m), contactPairBudget ${budget}`, fly(dense, STEPS));
  console.log(`   the distance queries of those ${STEPS} steps: ${queryCounters.queries} queries, ${queryCounters.piecePairs} pairs of pieces whose spheres were within reach, ${queryCounters.parted} of them parted by an axis, ${queryCounters.piecePairs - queryCounters.parted} measured (${queryCounters.gjkIterations} GJK iterations)`);
}
{
  const plain = cloud(s.deps, pieces, 8);
  for (const m of plain.members) protect(plain, m.vessel.id);
  const rows = fly(plain, 44);
  const t = rows.slice(4).map((r) => r.ms);
  console.log(`DENSE (8 m), every piece protected (no weld): ${rows[rows.length - 1]!.members} members, ${rows[rows.length - 1]!.pairs} pairs in contact a step: median ${pct(t, 0.5).toFixed(2)} ms a step, p99 ${pct(t, 0.99).toFixed(2)}`);
}
{
  const apart = cloud(s.deps, pieces, 30);
  apart.recordOps = true;
  const rows = fly(apart, 124);
  const t = rows.slice(4).map((r) => r.ms);
  console.log(`APART (30 m), the rules' own budgets: ${rows.reduce((n, r) => n + r.welds, 0)} welds in ${rows.length} steps, ${rows[rows.length - 1]!.members} members, ${Math.max(...rows.map((r) => r.pairs))} pairs in contact at most: median ${pct(t, 0.5).toFixed(2)} ms a step, p99 ${pct(t, 0.99).toFixed(2)}`);
}
