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
 *
 * THE LINES: ARCHITECTURE 29.2, "real-time island step, per worker: p99 <= 6 ms of the 8.33 ms tick"; the lead's
 * of 2026-12-03: the dense cloud's step under one tick from the second control tick on. Times are this machine's,
 * with whatever else runs on it (PACKAGE_RULES 16): the counts beside them are not.
 */
import { contactTuning } from '../../src/sim/contact/tuning';
import type { AdvanceReport, Island } from '../../src/sim/island';
import { queryCounters, resetQueryCounters, setPairPreTest } from '../../src/sim/vessel/collide/colliders';
import { loadLibrary, protect, setup } from '../../tests/unit/sim-island/helpers';
import { cloud, shedPieces, wreckRules } from '../../tests/unit/docking/wreckScenes';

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
