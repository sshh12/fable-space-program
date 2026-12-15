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
 *   PILE_SCENES=ident ... tools/sim/pileCost.ts    WHAT THE IDENTITY OF contact-docking-14 COSTS IN A WRECK'S BYTES (hand-off
 *                                                 27): the IDENT bytes of a wreck welded and broken, at their worst, against the
 *                                                 bound (way 2's walk, which builder 17's PILE_SCENES=ended measured, is gone)
 *   (the profile: node --cpu-prof --cpu-prof-dir=<dir> --import tsx tools/sim/pileCost.ts)
 *
 * THE LINES: ARCHITECTURE 29.2, "real-time island step, per worker: p99 <= 6 ms of the 8.33 ms tick"; the lead's
 * of 2026-12-03: the dense cloud's step under one tick from the second control tick on. Times are this machine's,
 * with whatever else runs on it (PACKAGE_RULES 16): the counts beside them are not.
 */
import { Prng } from '../../src/core/math/hash';
import { v3 } from '../../src/core/math/vec3';
import { tickOfInstant } from '../../src/sim/clock';
import { contactTuning } from '../../src/sim/contact/tuning';
import { createIsland, type AdvanceReport, type Island } from '../../src/sim/island';
import { attitudeAlong } from '../../src/sim/island/scenarioStart';
import { cloneVessel, encodeVessel, identStated, launchedCraftId, separateVessel, vesselBaseY, type Vessel } from '../../src/sim/vessel';
import { queryCounters, resetQueryCounters, setPairPreTest } from '../../src/sim/vessel/collide/colliders';
import { controls, input, islandAt, loadLibrary, orbiter, PILOT, protect, setup, TICK0 } from '../../tests/unit/sim-island/helpers';
import { arm, meet, middle } from '../../tests/unit/docking/dockScenes';
import { craftOf } from '../../tests/unit/docking/hardFall';
import { craft, FERRY, lowOrbit, STATION } from '../../tests/unit/docking/scenes';
import { cloud, debrisOf, EARTH_MU, islandOf, LEO, shedPieces, wreckOfTens, wreckRules } from '../../tests/unit/docking/wreckScenes';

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
 * PILE_SCENES=ident: WHAT THE IDENTITY OF contact-docking-14 COSTS IN A WRECK'S BYTES (builder 22; it replaces builder 17's
 * scene of way 2's walk at an add, hand-off 22.2: the walk and the ended records are gone). A WRECK OF ONE CRAFT BROKEN INTO ITS
 * MOST PIECES: the whole stack (no stage fired) as one craft, cut at every joint by one `split` (a piece a part), its pile flown
 * under a vessel budget of half its pieces (the weld rule takes pieces into others; a piece broken off a weld again is its root
 * part's next count). At every control tick the bytes the members' IDENT blocks hold (each vessel encoded with and without what
 * it states), the worst against the bound of src/sim/vessel/ident.ts: at most one origin and one count a part alive, one solo
 * id a craft - nothing a weld, a break or a destroyed vessel leaves behind.
 */
if (process.env.PILE_SCENES === 'ident') {
  const sum = (xs: readonly number[]): number => xs.reduce((a, b) => a + b, 0);
  const identBytes = (v: Vessel): number => {
    if (!identStated(v)) return 0;
    const bare = cloneVessel(v);
    for (const p of bare.parts) {
      delete p.originCraft;
      delete p.originName;
      delete p.rooted;
    }
    for (const c of bare.crafts) delete c.solo;
    return encodeVessel(v, { defsHash: 'pile-cost' }).length - encodeVessel(bare, { defsHash: 'pile-cost' }).length;
  };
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
  const lineage = (v: Vessel): boolean => v.crafts.some((c) => launchedCraftId(c.craftId) === 'wreck');
  let worst = { bytes: -1, tick: 0, members: 0, parts: 0, stated: 0, blob: one.encode() };
  const wreckSteps = Number(process.env.PILE_WRECK_STEPS ?? 484);
  const wreckWelds = { contact: 0, budget: 0 };
  for (let i = 0; i < wreckSteps; i++) {
    for (const w of one.step().merged ?? []) wreckWelds[w.rule]++;
    if (one.tick % 4 !== 0) continue;
    const held = one.members.filter((m) => lineage(m.vessel));
    const bytes = sum(held.map((m) => identBytes(m.vessel)));
    if (bytes > worst.bytes) worst = { bytes, tick: one.tick, members: held.length, parts: sum(held.map((m) => m.vessel.parts.length)), stated: sum(held.map((m) => m.vessel.parts.filter((p) => p.originCraft !== undefined || p.rooted !== undefined).length)), blob: one.encode() };
  }
  console.log(
    `A WRECK OF ONE CRAFT BROKEN INTO ITS MOST PIECES: the stack of ${parts} parts cut at its ${joints.length} joints (${ids.length + 1} pieces), ${wreckSteps} steps under a vessel budget of ${wreckDeps.rules.docking.islandVesselBudget} and the rules' pair budget: ${wreckWelds.budget} welds of the vessel budget and ${wreckWelds.contact} of pieces that touch, ${one.members.length} members at the end. ` +
      `THE WORST MOMENT OF ITS IDENTITY (tick ${worst.tick - (TICK0 - 5)} of the flight): ${worst.bytes} B of IDENT blocks in the bytes of its ${worst.members} members, ${worst.parts} parts alive of which ${worst.stated} state an origin or a count ` +
      `(${worst.parts > 0 ? (worst.bytes / worst.parts).toFixed(1) : '-'} B a part alive); the island's blob then ${worst.blob.length} B`,
  );
  process.exit(0);
}

/**
 * PILE_SCENES=work: WHAT A STEP COSTS, BY COUNTS (request contact-docking-18; builder 24; hand-off 29.2). The universe bounds an
 * island's work a tick by the counts the island reports (src/universe/host.ts `workOf`, request universe-directory-44); this
 * flies its scenes and the lead's - the review's lattice of 8, 10, 20, 30, 60, 100 and 200 launched craft 8 m apart (the
 * universe's F20 probe made them so), one to four ferries docking at one station, two ferries colliding at 150 m/s (30 s), a
 * bump at 3 m/s, a lander from 30 m to rest, a craft at rest on its pad in its clamps (the universe's F23, by the lead's leave),
 * the wreck of tens of outcomes coming to rest, free flight - and gives per scene the
 * counts a step and the wall time a step (the mean of the middle 80 % of the steps by time), then ONE SET OF NON-NEGATIVE
 * WEIGHTS of the terms `PILE_TERMS` names (default `step,free,pair,pieceMeasures,contactPoints`: a constant a step and the
 * counters of `IslandCounters` and `PairWorkCounters`) fitted by least squares RELATIVE to each scene's cost to the scenes
 * `PILE_FIT` names (default the lead's: the lattices, the docking scenes, the two wrecks), with every scene's fitted / measured.
 * `PILE_WORK=<substring,...>`: those scenes alone. The times are this machine's with whatever else runs on it (PACKAGE_RULES
 * 16); the counts are not.
 */
if (process.env.PILE_SCENES === 'work') {
  const COUNTS = ['free', 'probe', 'pair', 'pairs', 'pairSweeps', 'pairAdvances', 'pieceTests', 'pieceMeasures', 'contactPoints'] as const;
  type Counts = Record<(typeof COUNTS)[number], number>;
  const countsOf = (island: Island): Counts => {
    const c = island.counters;
    return { free: c.freeSteps, probe: c.probeSubsteps, pair: c.pairSubsteps, pairs: c.contactPairs, pairSweeps: c.pairSweeps, pairAdvances: c.pairAdvances, pieceTests: c.pieceTests, pieceMeasures: c.pieceMeasures, contactPoints: c.contactPoints };
  };
  interface Scene {
    name: string;
    steps: number;
    members: number;
    us: number;
    counts: Counts;
  }
  const scenes: Scene[] = [];
  const only = (process.env.PILE_WORK ?? '').split(',').filter((x) => x.length > 0);
  const want = (name: string): boolean => only.length === 0 || only.some((o) => name.includes(o));
  /** `steps` steps (`each` before every one; false ends; the first `skip` not measured): the middle 80 % by time. */
  const measure = (name: string, island: Island, steps: number, each: (i: number, last: AdvanceReport | null) => boolean | void = () => {}, skip = 0): void => {
    if (!want(name)) return;
    const per: { us: number; counts: Counts; members: number }[] = [];
    let last: AdvanceReport | null = null;
    for (let i = 0; i < steps; i++) {
      if (each(i, last) === false) break;
      const a = countsOf(island);
      const t0 = process.hrtime.bigint();
      last = island.step();
      const us = Number(process.hrtime.bigint() - t0) / 1e3;
      const b = countsOf(island);
      if (i < skip) continue;
      const d = {} as Counts;
      for (const k of COUNTS) d[k] = b[k] - a[k];
      per.push({ us, counts: d, members: island.members.length });
    }
    const sorted = per.map((p) => p.us).sort((x, y) => x - y);
    const lo = sorted[Math.floor(sorted.length * 0.1)]!;
    const hi = sorted[Math.max(0, Math.ceil(sorted.length * 0.9) - 1)]!;
    const mid = per.filter((p) => p.us >= lo && p.us <= hi);
    const counts = {} as Counts;
    for (const k of COUNTS) counts[k] = mid.reduce((n, p) => n + p.counts[k], 0) / mid.length;
    scenes.push({ name, steps: per.length, members: Math.max(...per.map((p) => p.members)), us: mid.reduce((n, p) => n + p.us, 0) / mid.length, counts });
    console.log(`  measured: ${name} (${per.length} steps)`);
  };
  const orbit = lowOrbit(s.defs, 'earth', 400e3);
  const freeIsland = islandAt(s, 'earth');
  freeIsland.add(craft(s.defs, STATION, 'station', orbit, v3.zero()));
  for (let k = 0; k < 3; k++) freeIsland.add(craft(s.defs, FERRY, `ferry-${k}`, orbit, { x: 0, y: 80 * (k + 1), z: 0 }), { pilot: `pilot-${k}`, attended: true });
  measure('free flight, a station and 3 ferries', freeIsland, 1200, (i) => {
    if (i % 4 === 0) freeIsland.applyInput(input(freeIsland.tick, { kind: 'controls', vesselId: 'ferry-0', controls: controls({ pitch: 0.2 }), sasHold: null }, 'pilot-0'));
  }, 100);
  for (const n of [1, 2, 3, 4]) {
    const island = islandAt(s, 'earth');
    const st = craft(s.defs, STATION, 'station', orbit, v3.zero());
    island.add(st);
    for (let k = 0; k < n; k++) {
      const f = craft(s.defs, FERRY, `ferry-${k}`, orbit, { x: 0, y: 0, z: k % 2 === 0 ? 60 : -60 });
      const sp = arm(st, `sc-c-port-${k + 1}`);
      const fp = arm(f, 'sc-port');
      meet(st, sp, f, fp, middle(sp, fp));
      island.add(f, { pilot: k === 0 ? PILOT : `pilot-${k}`, attended: true });
    }
    let docks = 0;
    measure(`docking, ${n} at one station`, island, 12 * 120, (_i, last) => {
      docks += last?.events.filter((e) => e.type === 'docked').length ?? 0;
      return docks < n;
    }, 20);
  }
  const collision = islandAt(s, 'earth');
  collision.add(craft(s.defs, FERRY, 'alpha', orbit, v3.zero()), { pilot: PILOT, attended: true });
  collision.add(craft(s.defs, FERRY, 'beta', orbit, { x: 0, y: 60, z: 0 }, { x: 0, y: -150, z: 0 }));
  measure('a collision of two ferries at 150 m/s, 30 s', collision, 3600);
  const bump = islandAt(s, 'earth');
  bump.add(craft(s.defs, FERRY, 'alpha', orbit, v3.zero()), { pilot: PILOT, attended: true });
  bump.add(craft(s.defs, FERRY, 'beta', orbit, { x: 0, y: 20, z: 0 }, { x: 0, y: -3, z: 0 }), { pilot: 'pilot-b', attended: true });
  measure('a bump of two ferries at 3 m/s', bump, 1440, () => {}, 100);
  {
    const sc = s.defs.scenarios['qa-powered-descent']!;
    const island = createIsland(s.deps, { id: 'w', tick: tickOfInstant(sc.startUt, 'qa-powered-descent'), bodyId: 'moon', mode: 'authoritative' });
    const v = craftOf(s.defs, 'touchdown lander');
    const up = { x: 0, y: 0, z: 1 };
    v.q = attitudeAlong(up, v3.anyOrthogonal(up));
    v.r = v3.scale(up, s.defs.bodies['moon']!.radius + 30 - vesselBaseY(v));
    v.v = v3.cross(s.system.spin('moon'), v.r);
    island.add(v, { pilot: PILOT, attended: true });
    measure('a lander on the Moon from 30 m to rest, 15 s', island, 1800, () => {}, 100);
  }
  {
    // A CRAFT AT REST ON ITS PAD IN ITS CLAMPS (the universe's F23, by the lead's leave of 2026-12-15 in request lead-26, answer
    // 3: this one scene): the island of a session of the launch scenario `lunar-direct` (its craft seated on its pad, held by
    // its clamps, nothing pressed), taken as its bytes as tests/unit/docking/grindingPair.test.ts takes it, stepped 10 s.
    const { createLocalSession } = await import('../../src/session');
    const { decodeIsland } = await import('../../src/sim/island');
    const { flatTerrain } = await import('../../tests/unit/session/fixtures');
    const sim = createLocalSession(s.defs, 'lunar-direct', { terrain: flatTerrain(s.defs) });
    await sim.ready;
    const bytes = sim.island.encode();
    sim.dispose();
    const island = decodeIsland(s.deps, bytes);
    if (!island.members.some((m) => m.vessel.hold === 'clamps')) throw new Error('pileCost: the pad scene holds no craft in its clamps');
    measure('a craft at rest on its pad in its clamps, 10 s', island, 1300, () => {}, 100);
  }
  {
    const sc = wreckOfTens(s, shedPieces(s));
    measure('the wreck of tens of outcomes coming to rest', islandOf(s.deps, sc), sc.ticks);
  }
  for (const count of [8, 10, 20, 30, 60, 100, 200]) {
    const island = islandAt(s, 'earth');
    const light = pieces.filter((p) => p.mp.mass <= 5000);
    const rng = new Prng(2026);
    for (let k = 0; k < count; k++) {
      const at = { x: 8 * (k % 10), y: 60 + 8 * (Math.floor(k / 10) % 10), z: 8 * Math.floor(k / 100) };
      const dv = { x: 0.6 * (rng.next() - 0.5), y: 0.6 * (rng.next() - 0.5), z: 0.6 * (rng.next() - 0.5) };
      const spin = { x: 0.2 * (rng.next() - 0.5), y: 0, z: 0.2 * (rng.next() - 0.5) };
      const v = debrisOf(light[k % light.length]!, `ship${k}`, v3.zero(), dv, spin);
      v.r = v3.add(orbit.r, at);
      v.v = v3.add(orbit.v, dv);
      v.crafts[0]!.parent = null;
      v.crafts[0]!.craftId = `ship${k}`;
      island.add(v);
    }
    measure(`the review's lattice, ${count} craft`, island, count >= 100 ? 240 : 600, () => {}, 8);
  }
  // ONE SET OF NON-NEGATIVE WEIGHTS: least squares relative to each scene's cost (every scene weighs alike, cheap or dear),
  // an active set for the signs (a term whose weight comes out negative is dropped and the rest fitted again; bounded).
  // (`PILE_FIT=<substring,...>`: the scenes the weights are fitted to - by default the lead's: the lattices, the docking
  // scenes and the wrecks; every scene's ratio is printed.)
  const terms = (process.env.PILE_TERMS ?? 'step,free,pair,pieceMeasures,contactPoints').split(',');
  const fitTo = (process.env.PILE_FIT ?? "the review's lattice,docking,a collision,the wreck").split(',');
  const fitted = scenes.filter((sc) => fitTo.some((f) => sc.name.includes(f)));
  const xOf = (sc: Scene): number[] => terms.map((t) => (t === 'step' ? 1 : sc.counts[t as keyof Counts] ?? 0));
  const solve = (active: number[]): number[] => {
    const n = active.length;
    const A = Array.from({ length: n }, () => new Array<number>(n).fill(0));
    const b = new Array<number>(n).fill(0);
    for (const sc of fitted) {
      const x = xOf(sc);
      const w2 = 1 / (sc.us * sc.us);
      for (let i = 0; i < n; i++) {
        b[i]! += w2 * x[active[i]!]! * sc.us;
        for (let j = 0; j < n; j++) A[i]![j]! += w2 * x[active[i]!]! * x[active[j]!]!;
      }
    }
    for (let i = 0; i < n; i++) {
      let p = i;
      for (let k = i + 1; k < n; k++) if (Math.abs(A[k]![i]!) > Math.abs(A[p]![i]!)) p = k;
      [A[i], A[p]] = [A[p]!, A[i]!];
      [b[i], b[p]] = [b[p]!, b[i]!];
      for (let k = i + 1; k < n; k++) {
        const f = A[k]![i]! / A[i]![i]!;
        for (let j = i; j < n; j++) A[k]![j]! -= f * A[i]![j]!;
        b[k]! -= f * b[i]!;
      }
    }
    const x = new Array<number>(n).fill(0);
    for (let i = n - 1; i >= 0; i--) {
      let sum = b[i]!;
      for (let j = i + 1; j < n; j++) sum -= A[i]![j]! * x[j]!;
      x[i] = sum / A[i]![i]!;
    }
    return x;
  };
  let active = terms.map((_, i) => i);
  let weights = new Array<number>(terms.length).fill(0);
  for (let round = 0; round <= terms.length; round++) {
    const x = solve(active);
    const neg = x.findIndex((v) => !(v >= 0));
    if (neg < 0) {
      weights = new Array<number>(terms.length).fill(0);
      active.forEach((t, i) => (weights[t] = x[i]!));
      break;
    }
    active = active.filter((_, i) => i !== neg);
  }
  console.log(`THE WEIGHTS (us of this machine's step a count), fitted to the ${fitted.length} scenes marked *: ${terms.map((t, i) => `${t} ${weights[i]!.toPrecision(4)}`).join(', ')}`);
  console.log(`| scene | steps | members | ${COUNTS.join(' | ')} | us a step (middle 80 %) | fitted | fitted / measured |`);
  let lo = Infinity;
  let hi = 0;
  for (const sc of scenes) {
    const fit = xOf(sc).reduce((n, v, i) => n + v * weights[i]!, 0);
    if (fitted.includes(sc)) {
      lo = Math.min(lo, fit / sc.us);
      hi = Math.max(hi, fit / sc.us);
    }
    console.log(`| ${fitted.includes(sc) ? '* ' : ''}${sc.name} | ${sc.steps} | ${sc.members} | ${COUNTS.map((k) => sc.counts[k].toFixed(k === 'pieceTests' || k === 'pieceMeasures' || k === 'contactPoints' ? 1 : 2)).join(' | ')} | ${sc.us.toFixed(1)} | ${fit.toFixed(1)} | ${(fit / sc.us).toFixed(2)} |`);
  }
  console.log(`fitted / measured: ${lo.toFixed(2)} to ${hi.toFixed(2)} over the ${fitted.length} scenes the weights are fitted to`);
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
