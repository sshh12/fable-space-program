/**
 * THE TWO SHARED SCENES HOLD WHAT tests/unit/docking/wreckScenes.ts SAYS OF THEM (the guarantees at the file's top),
 * each flown on an island as a server flies one (`recordOps`, `compactOutcomes`), and the same flight again from the
 * island decoded from its bytes at the start (the scenes are a function of their members: one hash at the end).
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { DEFAULT_UNIVERSE_RULES } from '@/core/contracts/net';
import { contactTuning } from '@/sim/contact/tuning';
import { decodeIsland, type Island, type MergedFragment } from '@/sim/island';
import { vesselClearance, type Vessel } from '@/sim/vessel';
import { loadLibrary, PILOT, setup, type Setup } from '../sim-island/helpers';
import { islandOf, PILE_PAIR_BUDGET, pileTheWeldRuleTakes, shedPieces, TENS_START_GAP, wreckOfTens, type SharedScene } from './wreckScenes';

let s: Setup;
let pieces: Vessel[];
beforeAll(async () => {
  s = setup(await loadLibrary());
  pieces = shedPieces(s);
});

interface Flown {
  island: Island;
  outcomes: { tick: number; id: string; bytes: number }[];
  welds: MergedFragment[];
  events: Map<string, number>;
  joined: string[];
  left: string[];
}

function fly(scene: SharedScene, decodeFirst = false): Flown {
  let island = islandOf(s.deps, scene);
  if (decodeFirst) island = decodeIsland({ ...s.deps, rules: scene.rules }, island.encode());
  island.recordOps = true;
  island.compactOutcomes = true;
  const out: Flown = { island, outcomes: [], welds: [], events: new Map(), joined: [], left: [] };
  for (let k = 0; k < scene.ticks; k++) {
    const r = island.step();
    for (const e of r.events) out.events.set(e.type, (out.events.get(e.type) ?? 0) + 1);
    for (const w of r.merged ?? []) out.welds.push(w);
    for (const a of r.arrivals) out.joined.push(a.vesselId);
    for (const d of r.departures) out.left.push(d.vesselId);
    for (const o of r.ops) if (o.body.op === 'outcome') out.outcomes.push({ tick: k, id: o.vesselId, bytes: o.body.member.length });
  }
  return out;
}

describe('the shared scenes', () => {
  it('A WRECK OF TENS OF OUTCOMES: the pieces start apart and meet a few at a time; more than 50 outcomes and fewer than 200, of at least 20 members and of the piloted craft; no second over half the rules\' downstream rate; nothing destroyed, broken, welded, added or taken away', () => {
    const scene = wreckOfTens(s, pieces);
    // THE START: every two members apart by the stated gap at least.
    const vs = scene.members.map((m) => m.vessel);
    let least = Infinity;
    for (let i = 0; i < vs.length; i++) for (let j = i + 1; j < vs.length; j++) least = Math.min(least, vesselClearance(vs[i]!, vs[j]!));
    expect(least).toBeGreaterThanOrEqual(TENS_START_GAP - 1e-6);
    expect(scene.members.filter((m) => m.pilot === PILOT).map((m) => m.vessel.id)).toEqual(['alpha']);
    const f = fly(scene);
    const perSecond: number[] = [];
    for (const o of f.outcomes) perSecond[Math.floor(o.tick / 120)] = (perSecond[Math.floor(o.tick / 120)] ?? 0) + o.bytes;
    const members = new Set(f.outcomes.map((o) => o.id));
    // A FEW AT A TIME: the members first told in each second.
    const first = new Map<string, number>();
    for (const o of f.outcomes) if (!first.has(o.id)) first.set(o.id, Math.floor(o.tick / 120));
    const told: number[] = [];
    for (const sec of first.values()) told[sec] = (told[sec] ?? 0) + 1;
    const peak = Math.max(...Array.from(perSecond, (x) => x ?? 0));
    console.log(`the wreck of tens of outcomes: ${f.outcomes.length} outcomes (${f.outcomes.reduce((n, o) => n + o.bytes, 0)} B) of ${members.size} members; outcome bytes a second ${Array.from(perSecond, (x) => x ?? 0).join(' ')} (the rules' rate ${DEFAULT_UNIVERSE_RULES.limits.downstreamBytesPerSecond}); members first told a second ${Array.from(told, (x) => x ?? 0).join(' ')}; events ${[...f.events].map(([k, n]) => `${k} ${n}`).join(', ')}`);
    expect(f.outcomes.length).toBeGreaterThan(50);
    expect(f.outcomes.length).toBeLessThan(200);
    expect(members.size).toBeGreaterThanOrEqual(20);
    expect(members.has('alpha')).toBe(true);
    expect(peak).toBeLessThan(DEFAULT_UNIVERSE_RULES.limits.downstreamBytesPerSecond / 2);
    // A few at a time: in no second are more than a quarter of the members touched first.
    expect(Math.max(...Array.from(told, (x) => x ?? 0))).toBeLessThanOrEqual(Math.ceil(members.size / 4));
    for (const k of ['partDestroyed', 'jointBroken', 'explosion', 'vesselRemoved']) expect(f.events.get(k) ?? 0, k).toBe(0);
    expect(f.welds).toEqual([]);
    expect([f.joined, f.left]).toEqual([[], []]);
    expect(f.island.members).toHaveLength(scene.members.length);
    // A function of its members: made again and flown from the island decoded at the start, the same island at the end.
    expect(fly(wreckOfTens(s, pieces), true).island.hash()).toBe(f.island.hash());
  });

  it('A PILE THE WELD RULE TAKES: under the stated pair budget it welds (the panel into the tower at the first control tick, its id retired), and the welded panel is broken off again by a collision within the first second, under the id of its generation', () => {
    const scene = pileTheWeldRuleTakes(s, pieces);
    expect(contactTuning(scene.rules).contactPairBudget).toBe(PILE_PAIR_BUDGET);
    const f = fly(scene);
    const reborn = f.island.members.map((m) => m.vessel.id).filter((id) => f.island.retiredIds().some((r) => id.startsWith(`${r}~`)));
    console.log(`the pile: welds ${f.welds.map((w) => `${w.vesselId} into ${w.intoVesselId} (${w.rule})`).join('; ')}; retired ${f.island.retiredIds().join(', ')}; born of the welded body ${f.joined.join(', ')}; at the end ${f.island.members.map((m) => m.vessel.id).join(', ')}; events ${[...f.events].map(([k, n]) => `${k} ${n}`).join(', ')}`);
    expect(f.welds.length).toBeGreaterThanOrEqual(1);
    expect(f.welds[0]).toMatchObject({ vesselId: 'pile~fairing#panel0', intoVesselId: 'pile~les', rule: 'contact' });
    expect(f.island.retiredIds()).toContain('pile~fairing#panel0');
    // RE-BROKEN: the panel leaves the welded body again as a new craft, under `<retired id>~2`, born within the first second.
    expect(f.joined).toContain('pile~fairing#panel0~2');
    expect(reborn).toContain('pile~fairing#panel0~2');
    expect(f.island.member('pile~fairing#panel0~2')!.bornTick - f.island.member('alpha')!.bornTick).toBeLessThan(120);
    expect(f.events.get('jointBroken') ?? 0).toBeGreaterThan(0);
    expect(fly(pileTheWeldRuleTakes(s, pieces), true).island.hash()).toBe(f.island.hash());
  });
});
