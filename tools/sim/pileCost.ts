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
 *   PILE_SCENES=ended ... tools/sim/pileCost.ts    THE COST OF WAY 2 AT A LARGE ADD (`IslandImpl.shareEnded`; hand-off 22.2): the
 *                                                 walks of every add, the ended-id bytes at their worst, with and without the walk
 *   (the profile: node --cpu-prof --cpu-prof-dir=<dir> --import tsx tools/sim/pileCost.ts)
 *
 * THE LINES: ARCHITECTURE 29.2, "real-time island step, per worker: p99 <= 6 ms of the 8.33 ms tick"; the lead's
 * of 2026-12-03: the dense cloud's step under one tick from the second control tick on. Times are this machine's,
 * with whatever else runs on it (PACKAGE_RULES 16): the counts beside them are not.
 */
import { Prng } from '../../src/core/math/hash';
import { contactTuning } from '../../src/sim/contact/tuning';
import { createIsland, decodeIsland, type AdvanceReport, type Island } from '../../src/sim/island';
import { cloneVessel, encodeVessel, separateVessel, type Vessel } from '../../src/sim/vessel';
import { queryCounters, resetQueryCounters, setPairPreTest } from '../../src/sim/vessel/collide/colliders';
import { lineagesOf, mergeEnded } from '../../src/sim/vessel/ended';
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

/**
 * PILE_SCENES=ended: THE COST OF WAY 2 AT A LARGE ADD (contact-docking builder 17; hand-off 22.2). At every `Island.add` the
 * island shares the ended ids of the newcomer's lineages with the members of the same (`IslandImpl.shareEnded`): it walks
 * EVERY member (their lineages), and where the newcomer or one of its peers keeps records it merges the records of all of
 * them into one pool and gives each its lineages' share of it. COUNTED AT EVERY CALL from the state the call is made in (the
 * tool wraps the island's method; the island's code is not changed): the members it visits (every member but the newcomer),
 * its peers (the members of one of its lineages), the records it reads (the pool's merge reads every record of the newcomer
 * and its peers, and each of them then filters the whole pool). Its time is the call's own, the counting outside it.
 * WITHOUT: the same scene with the method a no-op - what it costs, not what it does (where every peer holds its lineage's
 * records already, as a wreck moved whole does, the walk changes nothing: the digests say so).
 *
 * THE SCENES: (1) the review's 200 pieces each LAUNCHED AS A CRAFT (`lattice(deps, 200, true)`: 201 adds, no lineage shared,
 * no record) and its 124 steps; (2) A WRECK OF ONE CRAFT BROKEN INTO ITS MOST PIECES: the whole stack (no stage fired) as one
 * craft, cut at every joint by one `split` (a piece a part), its pile flown under a vessel budget of half its pieces (each
 * weld ends a piece's id; every member of the lineage keeps every record): the ended-id bytes the island carries at every control tick,
 * the worst against builder 16's bound (members of the lineage x its ended roots); then THE LARGE ADD - every member as it
 * is at that worst moment, by value, added one by one to the island of (1) - and 124 steps of that island.
 */
if (process.env.PILE_SCENES === 'ended') {
  type Rec = { vessel: Vessel; removed: boolean };
  type Internals = { recs: Rec[]; shareEnded(rec: Rec): void; add(vessel: Vessel, options?: object): unknown };
  interface Walk {
    members: number;
    visited: number;
    peers: number;
    read: number;
    ms: number;
  }
  const proto = Object.getPrototypeOf(createIsland(s.deps, { id: 'probe', tick: TICK0, bodyId: 'earth' })) as Internals;
  const shareEnded = proto.shareEnded;
  const add = proto.add;
  if (typeof shareEnded !== 'function') throw new Error('pileCost: the island has no shareEnded (a build before way 2)');
  let walks: Walk[] = [];
  const adds: number[] = [];
  proto.add = function (this: Internals, vessel: Vessel, options?: object): unknown {
    const t0 = process.hrtime.bigint();
    const out = add.call(this, vessel, options);
    adds.push(Number(process.hrtime.bigint() - t0) / 1e6);
    return out;
  };
  const counted = function (this: Internals, rec: Rec): void {
    const mine = lineagesOf(rec.vessel);
    let visited = 0;
    const peers: Rec[] = [];
    for (const r of this.recs) {
      if (r === rec || r.removed) continue;
      visited++;
      for (const l of lineagesOf(r.vessel)) {
        if (!mine.has(l)) continue;
        peers.push(r);
        break;
      }
    }
    let read = 0;
    if (peers.length > 0 && (rec.vessel.endedIds.length > 0 || peers.some((p) => p.vessel.endedIds.length > 0))) {
      const lists = [rec.vessel.endedIds, ...peers.map((p) => p.vessel.endedIds)];
      read = lists.reduce((n, l) => n + l.length, 0) + lists.length * mergeEnded(...lists).length;
    }
    const t0 = process.hrtime.bigint();
    shareEnded.call(this, rec);
    walks.push({ members: this.recs.length, visited, peers: peers.length, read, ms: Number(process.hrtime.bigint() - t0) / 1e6 });
  };
  const noWalk = function (): void {};
  const sum = (xs: readonly number[]): number => xs.reduce((a, b) => a + b, 0);
  const sayAdds = (name: string, list: readonly Walk[], times: readonly number[]): void => {
    if (list.length === 0) {
      console.log(`  ${name}: ${times.length} adds ${sum(times).toFixed(2)} ms (the largest ${Math.max(...times).toFixed(3)} ms); no walk (the method a no-op)`);
      return;
    }
    const at = [0, Math.floor(list.length / 4), Math.floor(list.length / 2), list.length - 1].map((k) => `add ${k + 1}: ${list[k]!.members} members, ${list[k]!.visited} visited, ${list[k]!.peers} peers, ${list[k]!.read} records read`);
    const linear = Math.max(...list.map((w) => w.visited / Math.max(1, w.members - 1)));
    console.log(
      `  ${name}: ${times.length} adds ${sum(times).toFixed(2)} ms WITH THIS TOOL'S COUNTING IN IT (the largest ${Math.max(...times).toFixed(3)} ms); THE WALK ITSELF ${sum(list.map((w) => w.ms)).toFixed(2)} ms (the largest ${Math.max(...list.map((w) => w.ms)).toFixed(3)} ms); ` +
        `MEMBERS VISITED ${sum(list.map((w) => w.visited))} in all, at most ${Math.max(...list.map((w) => w.visited))} an add (visited / the members it joins at most ${linear.toFixed(3)}); PEERS at most ${Math.max(...list.map((w) => w.peers))}; ` +
        `RECORDS READ ${sum(list.map((w) => w.read))} in all, at most ${Math.max(...list.map((w) => w.read))} an add; ${at.join('; ')}`,
    );
  };
  const saySteps = (name: string, island: Island, rows: readonly Row[]): string => {
    const t = rows.map((r) => r.ms);
    const digest = `hash ${island.hash()}, welds ${rows.reduce((n, r) => n + r.welds, 0)}, members ${island.members.length}`;
    console.log(`  ${name}: ${rows.length} steps ${sum(t).toFixed(0)} ms: median ${pct(t, 0.5).toFixed(2)}, p99 ${pct(t, 0.99).toFixed(2)}, the largest ${Math.max(...t).toFixed(2)} ms a step; DIGEST ${digest}`);
    return digest;
  };
  const endedBytes = (v: Vessel): number => {
    if (v.endedIds.length === 0) return 0;
    const bare = cloneVessel(v);
    bare.endedIds = [];
    return encodeVessel(v, { defsHash: 'pile-cost' }).length - encodeVessel(bare, { defsHash: 'pile-cost' }).length;
  };
  const steps = Number(process.env.PILE_STEPS ?? 124);

  // (2) THE WRECK OF ONE CRAFT, flown once (its pile does not ask the walk: divisions and welds give the records). Under the
  // rules' own budgets its 42 pieces weld nothing (fewer than the vessel budget, never more than its pair budget in contact),
  // so it is flown with ITS VESSEL BUDGET STATED AT HALF ITS PIECES: the members of the lineage times its ended roots is
  // greatest where the welds have taken half of them (P + R is the pieces; P x R is largest at P = R).
  const stack = orbiter(s.deps.defs, 'wreck', 0, EARTH_MU, LEO, { x: 0, y: 0, z: 150 });
  const wreckDeps = { ...s.deps, rules: wreckRules({}, { islandVesselBudget: Math.ceil(stack.parts.length / 2) }) };
  const one = createIsland(wreckDeps, { id: 'i-w', tick: TICK0 - 5, bodyId: 'earth' });
  one.recordOps = true;
  one.add(stack);
  const whole = one.member('wreck')!;
  const parts = whole.vessel.parts.length;
  const joints = whole.vessel.parts.flatMap((p, i) => (p.parent >= 0 ? [i] : []));
  // The ids the division makes: the same division of a copy (a fresh island issues the derived ids: nothing ended yet).
  const ids = separateVessel(cloneVessel(whole.vessel), joints, [], { ut: 0, env: null, instant: false, events: [], spawned: [] } as unknown as Parameters<typeof separateVessel>[3]).map((v) => v.id);
  one.applyOp({ op: 'split', slot: whole.slot, cutJoints: joints, newVesselIds: ids });
  const lineage = (v: Vessel): boolean => lineagesOf(v).has('wreck');
  let worst = { bytes: -1, tick: 0, records: 0, members: 0, roots: 0, blob: one.encode() };
  const wreckSteps = Number(process.env.PILE_WRECK_STEPS ?? 484);
  const wreckWelds = { contact: 0, budget: 0 };
  for (let i = 0; i < wreckSteps; i++) {
    for (const w of one.step().merged ?? []) wreckWelds[w.rule]++;
    if (one.tick % 4 !== 0) continue;
    const held = one.members.filter((m) => lineage(m.vessel));
    const bytes = sum(held.map((m) => endedBytes(m.vessel)));
    if (bytes > worst.bytes) worst = { bytes, tick: one.tick, records: sum(held.map((m) => m.vessel.endedIds.length)), members: held.length, roots: mergeEnded(...held.map((m) => m.vessel.endedIds)).length, blob: one.encode() };
  }
  console.log(
    `A WRECK OF ONE CRAFT BROKEN INTO ITS MOST PIECES: the stack of ${parts} parts cut at its ${joints.length} joints (${ids.length + 1} pieces), ${wreckSteps} steps under a vessel budget of ${wreckDeps.rules.docking.islandVesselBudget} and the rules' pair budget: ${wreckWelds.budget} welds of the vessel budget and ${wreckWelds.contact} of pieces that touch, ${one.members.length} members at the end. ` +
      `THE WORST MOMENT OF ITS ENDED IDS (tick ${worst.tick - (TICK0 - 5)} of the flight): ${worst.bytes} B of ended-id records in the members' bytes, ${worst.records} records = ${worst.members} members of the lineage x ${worst.roots} ended roots ` +
      `(builder 16's bound, every member of the lineage the lineage's records: ${worst.members * worst.roots} records; ${worst.records > 0 ? (worst.bytes / worst.records).toFixed(1) : '-'} B a record); the island's blob then ${worst.blob.length} B`,
  );

  const pieces = (): Vessel[] => {
    const copy = decodeIsland(wreckDeps, worst.blob);
    return copy.members.map((m) => m.vessel.id).filter((id) => lineage(copy.member(id)!.vessel)).map((id) => copy.remove(id, 'left')!);
  };
  // The two arms twice, in turn: the steps never ask the walk, so what differs between the arms' steps is the machine's.
  const digests: Record<string, string[]> = { with: [], without: [] };
  for (const mode of ['with', 'without', 'with', 'without'] as const) {
    proto.shareEnded = mode === 'with' ? counted : noWalk;
    console.log(`WAY 2's WALK ${mode === 'with' ? 'AS BUILT' : 'A NO-OP (WITHOUT)'}:`);
    // (1) THE REVIEW'S 200 LAUNCHED CRAFT.
    walks = [];
    adds.length = 0;
    const launched = lattice(s.deps, 200, true);
    sayAdds('THE REVIEW\'S 200 PIECES EACH LAUNCHED AS A CRAFT, built', walks, adds);
    // (2) THE LARGE ADD: the wreck at its worst moment into that island, by value, one by one.
    const wreck = pieces();
    walks = [];
    adds.length = 0;
    for (const v of wreck) launched.add(v);
    sayAdds(`THE LARGE ADD: the wreck's ${wreck.length} members (${sum(wreck.map((v) => v.endedIds.length))} records) into it`, walks, adds);
    digests[mode]!.push(saySteps('the island of both, its steps after the add', launched, fly(launched, steps)));
    // (1) again for its steps alone, as the review flies it.
    adds.length = 0;
    const review = lattice(s.deps, 200, true);
    digests[mode]!.push(saySteps('the review\'s 200 launched craft alone, its steps', review, fly(review, steps)));
  }
  proto.shareEnded = shareEnded;
  proto.add = add;
  const all = [...digests.with!, ...digests.without!];
  const same = all.every((d, k) => d === all[k % 2]);
  console.log(`THE DIGESTS OF THE FOUR RUNS, WITH AND WITHOUT THE WALK: ${same ? 'THE SAME' : 'DIFFERENT'} (${all.join(' | ')})`);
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
