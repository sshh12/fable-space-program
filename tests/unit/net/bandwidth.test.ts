/**
 * The downstream budget against real frames (review findings 6 and 13), AT THE BUDGET AS DECIDED: 6 kB/s
 * sustained per client, refilled at 24 kB/s for at most 60 s in any 600 s while island or near records wait.
 * Per scenario: what the island would cost at its target rate (the demand), what the budget delivers in the
 * burst minute and after it (the sustained figure, which is the one the 6 kB/s is about), the delta rate it
 * settles on, and whether what waits ever reaches the caps at which a gateway closes the socket as a slow
 * consumer (`sendQueueBytes`, `sendQueueAge`). The tables printed here are the ones in
 * docs/handoff/wire-protocol.md, section 0.8.
 *
 * The break-up rows are a REAL one: the 42-part stack and the capsule of the island's own replica tests,
 * thrown at the air too steep and too fast on an authoritative island that journals its operations; every
 * `islandOp`, key and delta is encoded from that island's state.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import type { IslandDeltaMessage, IslandOpMessage, ServerMessage } from '@/core/contracts/net';
import { DEFAULT_UNIVERSE_RULES, wireLimits } from '@/core/contracts/net';
import { encodeDocument, encodeMessage } from '@/net/codec/framing';
import { HandleTableOut } from '@/net/codec/handles';
import { obsoletedKeys, randomMessage, supersedeKey } from '@/net/codec/messages';
import { Gen } from '@/net/codec/schema';
import { budgetClassOf, DownstreamBudget, type BudgetOptions } from '@/net/session/budget';
import { budgetOptionsOf } from '@/net/session/server';
import { advance, coastingEntry, deltaOf, keyOf, scenePoses, type Motion } from '@/net/testing/scenes';
import { loadLibrary, setup } from '../sim-island/helpers';
import { flyBreakup, type FlownStep } from './helpers/breakup';

const limits = wireLimits(DEFAULT_UNIVERSE_RULES);
const ISLAND = 7;
const RATE = limits.downstreamBytesPerSecond;

type Contact = NonNullable<IslandDeltaMessage['vessels'][number]['contact']>;
function contact(i: number, t: number, probes: number): Contact {
  return {
    pos: { x: 12.5 + i + t * 1e-4, y: -3.25, z: 0.125 },
    vel: { x: 0.031, y: -0.002, z: 0.0001 },
    att: { x: 0.1, y: 0.2, z: 0.3, w: 0.927 },
    rate: { x: 0.0011, y: -0.0021, z: 0.0003 },
    probes: Array.from({ length: probes }, (_, p) => ({ probe: p, touching: true, wet: false, anchor: { x: 1.5 + p, y: 2.25, z: -0.75 } })),
    ports: probes === 0 ? [{ part: 14, state: 'soft' as const, armed: true, progress: 0.42 }] : [],
  };
}

interface Scenario {
  name: string;
  /** The island's delta at step `k` (60 Hz steps) and the key it is against. */
  island(k: number): { key: ServerMessage | null; delta: ServerMessage; contact: boolean };
}

function freeFlight(name: string, n: number, motion: Motion, steering: (k: number) => number[]): Scenario {
  let poses = scenePoses(n, 5, 1000, motion);
  let key = keyOf(ISLAND, 1_000_000, poses, motion);
  return {
    name,
    island(k) {
      poses = advance(poses, 2, 9 + k, motion);
      const tick = 1_000_000 + 2 * k;
      // A key every second (120 ticks), as the shard sends them.
      if (k % 60 === 0) {
        key = keyOf(ISLAND, tick, poses, motion);
        return { key, delta: deltaOf(key, tick, poses, steering(k)), contact: false };
      }
      return { key: null, delta: deltaOf(key, tick, poses, steering(k)), contact: false };
    },
  };
}

function inContact(name: string, probes: number): Scenario {
  return {
    name,
    island(k) {
      const tick = 1_000_000 + 2 * k;
      const keyTick = tick - (k % 60) * 2;
      const delta: ServerMessage = {
        type: 'islandDelta',
        island: ISLAND,
        tick,
        keyTick,
        vessels: [0, 1].map((slot) => ({ slot, pose: null, controls: null, partFast: [{ kind: 'engine' as const, part: 3, ignited: false, flameout: false, gimbalX: 0.0123, gimbalZ: -0.004 }], contact: contact(slot, k, probes) })),
      };
      const key = k % 60 === 0 ? keyOf(ISLAND, tick, scenePoses(2, 5, 30, 'docking'), 'docking') : null;
      return { key, delta, contact: true };
    },
  };
}

const SCENARIOS: Scenario[] = [
  freeFlight('ten vessels docking (two steering)', 10, 'docking', () => [2, 7]),
  freeFlight('ten vessels at 3 g, all steering', 10, 'ascent', () => [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]),
  inContact('a pair in contact, exact form', 0),
  inContact('a landed pair, four probes each', 4),
];

/** The near tier (8 vessels at 10 Hz), the relevant set (2 entries a second), the pads (1 Hz), input acks (1 Hz). */
function background(table: HandleTableOut) {
  const g = new Gen(5);
  const near = randomMessage('near', g);
  near.band = 'near';
  // Eight vessels near by, as the allocation test builds them (two thirds with thrust on).
  near.vessels = Array.from({ length: 8 }, (_, i) => ({
    vesselId: coastingEntry(i, 0).vesselId,
    island: 40 + i,
    coarse: false,
    px: 1200 * i,
    py: -300,
    pz: 77,
    vx: 15,
    vy: -2,
    vz: 0,
    attLargest: 3 as const,
    qa: 120,
    qb: -800,
    qc: 3,
    throttle: i * 30,
    thrust: i % 3 ? { x: 0, y: 127, z: 0 } : null,
    stage: 2,
    burning: i % 3 !== 0,
    flameout: false,
    controls: null,
  }));
  const pads = randomMessage('pads', new Gen(6));
  return {
    near: (k: number): ServerMessage => ({ ...near, tick: 1_000_000 + 2 * k }),
    relevant: (k: number): ServerMessage => ({ type: 'relevantDelta', seq: k + 1, baseSeq: k, tick: 1_000_000 + 2 * k, changed: [coastingEntry(k % 30, 1_000_000), coastingEntry((k + 7) % 30, 1_000_000)], removed: [], elements: [] }),
    pads: (): ServerMessage => pads,
    ack: (k: number): ServerMessage => ({ type: 'inputAck', marginMs: 41.5, stamped: [{ from: k * 60, to: k * 60 + 59 }], late: [] }),
    table,
  };
}

/** What a run of the budget did. */
interface Tally {
  /** Bytes released in each second, and of them the island operations; deltas and outcomes released in each second. */
  perSecond: number[];
  deltasPerSecond: number[];
  /** Released `islandOp` messages, each with the second it left in. */
  ops: { atS: number; op: IslandOpMessage }[];
  /** The first time at which the gateway's driver closes the socket as a slow consumer (driver.ts: what waits is over `sendQueueBytes`, or a record that nothing replaces is older than `sendQueueAge`); null = never. */
  closed: { atS: number; why: string } | null;
  maxWaitingBytes: number;
  /** The longest a record that nothing replaces has waited, and the longest a 'latest' stream was kept waiting, s. */
  maxAgeS: number;
  maxStaleS: number;
  /** When the burst allowance of the window ran out, s (null: it never did). */
  burstEndS: number | null;
  budget: DownstreamBudget;
}

type Put = (m: ServerMessage, extra?: { contact?: boolean; reliable?: boolean }) => number;

/**
 * Drive a budget at 60 Hz for `seconds`, with the near tier, the relevant set, the pads and the input acks
 * alongside: `each(k, put)` offers the island's messages of step `k`. `put` returns the bytes of the record
 * (with its handles); `reliable` queues it without its supersede key (how protocol 3 queued an `outcome`).
 */
function drive(seconds: number, opts: BudgetOptions, each: (k: number, put: Put) => void): Tally {
  const table = new HandleTableOut();
  const bg = background(table);
  const b = new DownstreamBudget(opts);
  const t: Tally = { perSecond: new Array<number>(seconds).fill(0), deltasPerSecond: new Array<number>(seconds).fill(0), ops: [], closed: null, maxWaitingBytes: 0, maxAgeS: 0, maxStaleS: 0, burstEndS: null, budget: b };
  const sent = new Map<Uint8Array, IslandOpMessage>();
  let now = 0;
  const put: Put = (m, extra = {}) => {
    const rec = encodeMessage(m, table);
    const h = table.takePending();
    let n = rec.length;
    if (h) {
      const hr = encodeMessage(h);
      n += hr.length;
      b.offer(hr, 0, null, now);
    }
    if (m.type === 'islandOp') sent.set(rec, m);
    b.offer(rec, budgetClassOf(m), extra.reliable ? null : supersedeKey(m), now, { obsoletes: obsoletedKeys(m), contact: extra.contact ?? false });
    return n;
  };
  for (let k = 0; k < seconds * 60; k++) {
    now = (k * 1000) / 60;
    const sec = Math.floor(k / 60);
    each(k, put);
    if (k % 6 === 0) put(bg.near(k));
    if (k % 60 === 0) {
      put(bg.relevant(k / 60));
      put(bg.pads());
      put(bg.ack(k / 60));
    }
    const before = b.stats.deltas;
    for (const r of b.take(now)) {
      t.perSecond[sec]! += r.record.length;
      const op = sent.get(r.record);
      if (op) t.ops.push({ atS: now / 1000, op });
    }
    t.deltasPerSecond[sec]! += b.stats.deltas - before;
    const waiting = b.waitingBytes();
    const age = b.oldestWaitMs(now) / 1000;
    t.maxWaitingBytes = Math.max(t.maxWaitingBytes, waiting);
    t.maxAgeS = Math.max(t.maxAgeS, age);
    t.maxStaleS = Math.max(t.maxStaleS, b.oldestLatestWaitMs(now) / 1000);
    if (t.burstEndS === null && b.burstLeft(now) <= 0) t.burstEndS = now / 1000;
    if (t.closed === null && waiting > limits.sendQueueBytes) t.closed = { atS: now / 1000, why: `${(waiting / 1000).toFixed(0)} kB wait (cap ${(limits.sendQueueBytes / 1024).toFixed(0)} KiB)` };
    if (t.closed === null && age > limits.sendQueueAge) t.closed = { atS: now / 1000, why: `a record has waited ${limits.sendQueueAge} s` };
  }
  return t;
}

const mean = (xs: readonly number[], from = 0, to = xs.length): number => xs.slice(from, to).reduce((s, x) => s + x, 0) / Math.max(1, Math.min(to, xs.length) - from);
/** The largest mean over `span` consecutive seconds from `from` on. */
function worstWindow(xs: readonly number[], span: number, from = 0): number {
  let worst = 0;
  for (let i = from; i + span <= xs.length; i++) worst = Math.max(worst, mean(xs, i, i + span));
  return worst;
}
const kB = (bytesPerSecond: number, digits = 2): string => (bytesPerSecond / 1000).toFixed(digits);

/** The budget of the rules with the burst allowance of its window already used (the burst minute is behind the pilot). */
const SPENT: BudgetOptions = { ...budgetOptionsOf(limits), burstSeconds: 0 };

// ------------------------------------------------------------------------------------- a real break-up

/** What a flown break-up offers, measured on its encodings. */
function describeFlight(steps: readonly FlownStep[]) {
  const kinds = new Map<string, { n: number; bytes: number }>();
  const outcomesPerSecond = new Array<number>(Math.ceil(steps.length / 60)).fill(0);
  const opBytesPerSecond = new Array<number>(Math.ceil(steps.length / 60)).fill(0);
  let idBytes = 0;
  let ops = 0;
  let peakMembers = 0;
  let lastOpStep = 0;
  let keys = 0;
  let keyBytes = 0;
  let deltas = 0;
  let deltaBytes = 0;
  const outcomeSizes: number[] = [];
  steps.forEach((st, k) => {
    peakMembers = Math.max(peakMembers, st.members.length);
    if (st.key) {
      keys++;
      keyBytes += encodeMessage(st.key).length;
    }
    if (st.delta) {
      deltas++;
      deltaBytes += encodeMessage(st.delta).length;
    }
    for (const op of st.ops) {
      const n = encodeMessage(op).length;
      const kind = kinds.get(op.body.op) ?? { n: 0, bytes: 0 };
      kind.n++;
      kind.bytes += n;
      kinds.set(op.body.op, kind);
      idBytes += op.vesselId.length + 1;
      ops++;
      lastOpStep = k;
      opBytesPerSecond[Math.floor(k / 60)]! += n;
      if (op.body.op === 'outcome') {
        outcomesPerSecond[Math.floor(k / 60)]!++;
        outcomeSizes.push(n);
      }
    }
  });
  return { kinds, ops, idBytes, peakMembers, lastOpS: lastOpStep / 60, outcomesPerSecond, opBytesPerSecond, keys, keyBytes, deltas, deltaBytes, outcomeSizes };
}

describe('the budget against real frames, per scenario', () => {
  it('the table at the budget as decided: every scenario asks for more than 6 kB/s at its target rate; the burst minute carries it, then the delta rate adapts and what is delivered holds 6 kB/s', () => {
    const rows: string[] = [];
    const SECONDS = 600;
    for (const sc of SCENARIOS) {
      let deltaBytes = 0;
      let deltas = 0;
      let keyBytes = 0;
      const t = drive(SECONDS, budgetOptionsOf(limits), (k, put) => {
        const isl = sc.island(k);
        if (isl.key) keyBytes += put(isl.key);
        deltaBytes += put(isl.delta, { contact: isl.contact });
        deltas++;
      });
      const avgDelta = deltaBytes / deltas;
      const keyPerS = keyBytes / SECONDS;
      const alone = (hz: number) => avgDelta * hz + keyPerS;
      const s = t.budget.stats;
      // The allowance is 60 s of refill at the burst rate; it is used only while records wait, so it lasts longer than a minute of wall time.
      expect(t.burstEndS).not.toBeNull();
      const end = Math.ceil(t.burstEndS!);
      const burstPhase = mean(t.perSecond, 0, end);
      const sustained = mean(t.perSecond, end + 1, SECONDS);
      const worst10 = worstWindow(t.perSecond, 10, end + 1);
      const whole = mean(t.perSecond);
      rows.push(
        `${sc.name}: delta ${avgDelta.toFixed(0)} B, key ${keyPerS.toFixed(0)} B/s; ASKED island alone ${kB(alone(30), 1)} kB/s at 30 Hz, ${kB(alone(60), 1)} kB/s at 60 Hz; DELIVERED while the burst allowance lasts (${end} s) ${kB(burstPhase, 1)} kB/s at ${mean(t.deltasPerSecond, 0, end).toFixed(1)} Hz, then sustained ${kB(sustained)} kB/s (worst 10 s ${kB(worst10)}) at ${mean(t.deltasPerSecond, end + 1, SECONDS).toFixed(1)} Hz (rate settled ${s.deltaRateHz.toFixed(1)} Hz); mean of the 600 s with its one burst allowance ${kB(whole)} kB/s; longest wait of a reliable record ${(s.maxReliableWaitMs / 1000).toFixed(2)} s, most waiting ${t.maxWaitingBytes} B, closed: ${t.closed ? t.closed.why : 'never'}`,
      );
      // Every scenario asks for more than the sustained rate at its target rate.
      expect(alone(30)).toBeGreaterThan(RATE);
      // (a) After the burst minute what is delivered holds the sustained rate (a full bucket may carry over), and the
      // burst minute holds the burst rate; the allowance is one minute in the 600 s.
      const BURST = limits.downstreamBurstSeconds;
      expect(sustained).toBeLessThanOrEqual(RATE * (1 + 2 / (SECONDS - end - 1)));
      expect(worst10).toBeLessThanOrEqual(RATE * 1.1);
      expect(burstPhase).toBeLessThanOrEqual(limits.downstreamBurstBytesPerSecond + (2 * RATE) / end);
      expect(s.burstSeconds).toBeLessThanOrEqual(BURST + 1);
      expect(whole).toBeLessThanOrEqual((RATE * (SECONDS - BURST) + limits.downstreamBurstBytesPerSecond * BURST) / SECONDS + 110);
      // (b) the delta rate never falls under the floor, (e) the relevant set got through, and nothing reached a cap.
      expect(s.deltaRateHz).toBeGreaterThanOrEqual(limits.deltaRateFloor);
      expect(s.sentBytes[3]).toBeGreaterThan(0);
      expect(t.closed).toBeNull();
    }
    console.log(rows.join('\n'));
  });

  describe('a break-up: the operations of a real one, and the most the island may journal', () => {
    let stack: FlownStep[];
    let capsule: FlownStep[];
    const FLOWN = 40;
    beforeAll(async () => {
      const s = setup(await loadLibrary());
      stack = flyBreakup(s, 4, 3, FLOWN, ISLAND).steps;
      capsule = flyBreakup(s, 7, 3, FLOWN, ISLAND).steps;
    }, 600_000);

    /** Replay a flown break-up through a budget, then let it drain for a minute. */
    const replay = (steps: readonly FlownStep[], opts: BudgetOptions, latestWins: boolean): Tally =>
      drive(steps.length / 60 + 60, opts, (k, put) => {
        const st = steps[k];
        if (!st) return;
        for (const op of st.ops) put(op, { reliable: !latestWins && op.body.op === 'outcome' });
        if (st.key) put(st.key);
        if (st.delta) put(st.delta);
      });

    it('what a real break-up costs: every operation with its vessel id, measured', () => {
      const lines: string[] = [];
      for (const [name, steps] of [
        ['the 42-part stack', stack],
        ['the capsule', capsule],
      ] as const) {
        const d = describeFlight(steps);
        const kinds = [...d.kinds].map(([k, v]) => `${v.n} ${k} (${(v.bytes / v.n).toFixed(0)} B each)`).join(', ');
        const sizes = d.outcomeSizes.slice().sort((a, b) => a - b);
        const opBytes = [...d.kinds.values()].reduce((n, v) => n + v.bytes, 0);
        lines.push(
          `${name}: ${d.ops} operations in ${d.lastOpS.toFixed(1)} s, ${(opBytes / 1000).toFixed(1)} kB (${kinds}); the vessel ids are ${d.idBytes} B of it (${(d.idBytes / d.ops).toFixed(1)} B per operation, ${((100 * d.idBytes) / opBytes).toFixed(2)} %); outcomes ${sizes[0] ?? 0}-${sizes[sizes.length - 1] ?? 0} B, at most ${Math.max(...d.outcomesPerSecond)} in one second; the worst second ${kB(Math.max(...d.opBytesPerSecond), 1)} kB of operations; up to ${d.peakMembers} members; ${d.keys} keys (${(d.keyBytes / Math.max(1, d.keys)).toFixed(0)} B), ${d.deltas} deltas (${(d.deltaBytes / Math.max(1, d.deltas)).toFixed(0)} B)`,
        );
        expect(d.ops).toBeGreaterThan(0);
        // An id costs its characters and a length byte: 13 B for the craft, up to 40 B for a piece.
        expect(d.idBytes / d.ops).toBeGreaterThanOrEqual(8);
        expect(d.idBytes / d.ops).toBeLessThanOrEqual(40);
      }
      console.log(lines.join('\n'));
    });

    it('through the budget: within the burst minute and after it, with the latest outcome of a member replacing the waiting one and without', () => {
      const lines: string[] = [];
      for (const [name, steps] of [
        ['the 42-part stack', stack],
        ['the capsule', capsule],
      ] as const) {
        const d = describeFlight(steps);
        const offered = steps.reduce((n, st) => n + st.ops.length, 0);
        const outcomesOffered = d.kinds.get('outcome')?.n ?? 0;
        for (const [when, opts] of [
          ['with the burst allowance', budgetOptionsOf(limits)],
          ['after the burst minute', SPENT],
        ] as const) {
          for (const latestWins of [true, false]) {
            const t = replay(steps, opts, latestWins);
            const outcomes = t.ops.filter((o) => o.op.body.op === 'outcome').length;
            const structural = t.ops.length - outcomes;
            const lastAt = t.ops.length ? t.ops[t.ops.length - 1]!.atS : 0;
            const during = Math.ceil(d.lastOpS) + 1;
            lines.push(
              `${name}, ${when}, ${latestWins ? 'latest outcome wins (protocol 4)' : 'every outcome reliable (protocol 3)'}: ${outcomes} of ${outcomesOffered} outcomes and ${structural} of ${offered - outcomesOffered} other operations delivered, the last ${(lastAt - d.lastOpS).toFixed(1)} s after the island's last; delivered ${kB(mean(t.perSecond, 0, during), 1)} kB/s over the ${during} s of the break-up (worst second ${kB(Math.max(...t.perSecond), 1)}), deltas at ${mean(t.deltasPerSecond, 0, during).toFixed(1)} Hz meanwhile; most waiting ${(t.maxWaitingBytes / 1000).toFixed(1)} kB, a reliable record at most ${t.maxAgeS.toFixed(1)} s, a latest-wins stream at most ${t.maxStaleS.toFixed(1)} s; socket closed: ${t.closed ? `at +${t.closed.atS.toFixed(1)} s (${t.closed.why})` : 'never'}`,
            );
            // Operations leave in the order the island reported them, whatever was dropped.
            for (let i = 1; i < t.ops.length; i++) expect(t.ops[i]!.op.seq).toBeGreaterThan(t.ops[i - 1]!.op.seq);
            if (latestWins) {
              // No operation other than an outcome is ever dropped, and of every member the LAST outcome arrives.
              expect(structural).toBe(offered - outcomesOffered);
              const last = new Map<string, number>();
              for (const st of steps) for (const op of st.ops) if (op.body.op === 'outcome') last.set(op.vesselId, op.seq);
              const got = new Set(t.ops.filter((o) => o.op.body.op === 'outcome').map((o) => o.op.seq));
              for (const [id, seq] of last) expect(got.has(seq), `the last outcome of ${id}`).toBe(true);
            } else if (!t.closed) {
              expect(t.ops.length).toBe(offered);
            }
            // The budget holds whatever is offered: never more than the sustained rate once the burst is spent.
            if (opts === SPENT) expect(worstWindow(t.perSecond, 10)).toBeLessThanOrEqual(RATE * 1.2);
          }
        }
      }
      console.log(lines.join('\n'));
    });

    it('the most the island may journal: one outcome per member per control tick for a minute', () => {
      // The largest outcome each flight journaled, sent again and again with the stamps of a long break-up.
      const largest = (steps: readonly FlownStep[]): IslandOpMessage => steps.flatMap((st) => st.ops).filter((op) => op.body.op === 'outcome').reduce((a, b) => (encodeMessage(b).length > encodeMessage(a).length ? b : a));
      // The stack while it is whole journals no outcome in these flights; its member is 7,656 B in the island's own
      // measurement (490 kB for 64 of them, docs/handoff/island-core.md), carried here as that many opaque bytes.
      const big = largest(stack);
      const whole: IslandOpMessage = { ...big, body: { op: 'outcome', slot: 0, outcomes: ['touchdown'], member: new Uint8Array(7656).map((_, i) => (i * 31) & 0xff) } };
      const lines: string[] = [];
      const SECONDS = 60;
      for (const [name, sample, members] of [
        ['the largest piece of the stack', largest(stack), 1],
        ['the largest piece of the capsule', largest(capsule), 1],
        ['eight pieces of the stack', largest(stack), 8],
        ['the stack of 42 parts whole', whole, 1],
      ] as const) {
        const one = encodeMessage(sample).length;
        // The island around it: the docking scene's ten vessels (a key a second, deltas offered at 60 Hz).
        const around = freeFlight('ten vessels docking (two steering)', 10, 'docking', () => [2, 7]);
        const flood = (opts: BudgetOptions, latestWins: boolean): Tally =>
          drive(SECONDS + 60, opts, (k, put) => {
            const isl = around.island(k);
            if (isl.key) put(isl.key);
            put(isl.delta);
            // A control tick is every second 60 Hz step.
            if (k < SECONDS * 60 && k % 2 === 0) for (let m = 0; m < members; m++) put({ ...sample, tick: sample.tick + 2 * k, seq: k * members + m + 1, vesselId: members === 1 ? sample.vesselId : `${sample.vesselId}~${m}` }, { reliable: !latestWins });
          });
        lines.push(`${name}: one outcome ${one} B, ${members * 30} a second = ${kB(one * members * 30, 1)} kB/s of operations (${(one * members * 30 / RATE).toFixed(0)} times the sustained budget)`);
        for (const [when, opts] of [
          ['with the burst allowance', budgetOptionsOf(limits)],
          ['after the burst minute', SPENT],
        ] as const) {
          const kept = flood(opts, true);
          const all = flood(opts, false);
          const outcomes = kept.ops.length;
          lines.push(
            `  ${when}: latest wins: ${outcomes} of ${members * 30 * SECONDS} outcomes delivered (${(outcomes / SECONDS / members).toFixed(2)} a second per member), ${kB(mean(kept.perSecond, 0, SECONDS), 1)} kB/s delivered, deltas at ${mean(kept.deltasPerSecond, 0, SECONDS).toFixed(1)} Hz, most waiting ${(kept.maxWaitingBytes / 1000).toFixed(1)} kB, a reliable record at most ${kept.maxAgeS.toFixed(1)} s, the near tier kept waiting up to ${kept.maxStaleS.toFixed(1)} s, closed: ${kept.closed ? `at +${kept.closed.atS.toFixed(1)} s (${kept.closed.why})` : 'never'}; every outcome reliable: closed ${all.closed ? `at +${all.closed.atS.toFixed(1)} s (${all.closed.why})` : 'never'}`,
          );
          // With the rule at most one outcome per member waits, and each member's last outcome arrives.
          expect(kept.maxWaitingBytes).toBeLessThan(members * one + 8192);
          const lastSeqs = new Set(Array.from({ length: members }, (_, m) => (SECONDS * 60 - 2) * members + m + 1));
          expect(kept.ops.filter((o) => lastSeqs.has(o.op.seq)).length).toBe(members);
          // Without it the reliable outcomes pile up until the gateway closes the socket; with it the socket lives
          // through the minute in every row (what the near tier pays while an outcome waits is in the line).
          expect(all.closed).not.toBeNull();
          expect(kept.closed).toBeNull();
          if (opts === SPENT) expect(worstWindow(kept.perSecond, 10)).toBeLessThanOrEqual(RATE * 1.2);
        }
      }
      console.log(lines.join('\n'));
    });
  });

  it('finding 13: the ten-vessel delta with all ten steering, and a census entry on first sight', () => {
    const all = freeFlight('ten vessels at 3 g, all steering', 10, 'ascent', () => [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
    let n = 0;
    let bytes = 0;
    for (let k = 1; k < 600; k++) {
      const isl = all.island(k);
      if (k % 60 === 0) continue;
      bytes += encodeMessage(isl.delta).length;
      n++;
    }
    const table = new HandleTableOut();
    const entry: ServerMessage = { type: 'relevantDelta', seq: 2, baseSeq: 1, tick: 1_000_000, changed: [coastingEntry(3, 1_000_000)], removed: [], elements: [] };
    const empty: ServerMessage = { type: 'relevantDelta', seq: 2, baseSeq: 1, tick: 1_000_000, changed: [], removed: [], elements: [] };
    const rec = encodeMessage(entry, table);
    const handles = table.takePending();
    const first = rec.length - encodeMessage(empty).length + (handles ? encodeMessage(handles).length : 0);
    const again = encodeMessage(entry, table).length - encodeMessage(empty).length;
    console.log(`ten vessels, all steering: ${(bytes / n).toFixed(0)} B per delta; a census entry: ${first} B on first sight (with its handles), ${again} B after`);
    // At 3 g the residuals of a key-relative pose grow with the square of the time since the key; docking (the
    // brief's case) is measured in the next test against the 300 B line.
    expect(bytes / n).toBeLessThan(420);
    expect(again).toBeLessThanOrEqual(90);
    expect(first).toBeLessThan(150);
  });

  it('the size lines after the review of 2026-11-17: ten docking vessels ALL steering within 300 B; 10,000 census objects', () => {
    // Worst of every 30 Hz send tick of a key interval, 20 seeds (the first delivery's method).
    let worst = 0;
    let sum = 0;
    let n = 0;
    for (let seed = 1; seed <= 20; seed++) {
      const p0 = scenePoses(10, seed, 1000, 'docking');
      const key = keyOf(ISLAND, 1_000_000, p0, 'docking');
      for (let dt = 4; dt <= 120; dt += 4) {
        const b = encodeMessage(deltaOf(key, key.tick + dt, advance(p0, dt, 9 + seed, 'docking'), [0, 1, 2, 3, 4, 5, 6, 7, 8, 9])).length;
        worst = Math.max(worst, b);
        sum += b;
        n++;
      }
    }
    // The public census of one sphere: 10,000 coasting ships in one snapshot document (its own string table).
    const entries = Array.from({ length: 10_000 }, (_, i) => coastingEntry(i, 1_000_000_000));
    const doc = encodeDocument({ type: 'censusSnapshot', soi: 'earth', seq: 1, wallMs: 1_763_000_000_000, tick: 1_000_000_000, pollAfterS: 30, entries });
    console.log(`ten docking vessels, all steering: worst ${worst} B, mean ${(sum / n).toFixed(1)} B; census of 10,000 objects: ${(doc.length / 1000).toFixed(0)} kB (${(doc.length / 10_000).toFixed(1)} B per object)`);
    expect(worst).toBeLessThanOrEqual(300);
    // ARCHITECTURE 14 plans 840 kB: met since names and callsigns left the documents (lead decision, 2026-11-17).
    expect(doc.length).toBeLessThanOrEqual(840_000);
  });

  it('ten vessels at 3 g, all steering: the acceleration term of the key against the same deltas without it', () => {
    const measure = (withAcc: boolean) => {
      let sum = 0;
      let worst = 0;
      let n = 0;
      let keyBytes = 0;
      for (let seed = 1; seed <= 20; seed++) {
        const p0 = scenePoses(10, seed, 1000, 'ascent');
        const k0 = keyOf(ISLAND, 1_000_000, p0, 'ascent');
        const key = withAcc ? k0 : { ...k0, vessels: k0.vessels.map((v) => ({ ...v, acc: null })) };
        keyBytes = encodeMessage(key).length;
        for (let dt = 4; dt <= 120; dt += 4) {
          const b = encodeMessage(deltaOf(key, key.tick + dt, advance(p0, dt, 9 + seed, 'ascent'), [0, 1, 2, 3, 4, 5, 6, 7, 8, 9])).length;
          sum += b;
          worst = Math.max(worst, b);
          n++;
        }
      }
      return { mean: sum / n, worst, key: keyBytes };
    };
    const a = measure(true);
    const b = measure(false);
    console.log(`3 g, all steering: with the term mean ${a.mean.toFixed(1)} B, worst ${a.worst} B, key ${a.key} B; without it mean ${b.mean.toFixed(1)} B, worst ${b.worst} B, key ${b.key} B`);
    expect(a.mean).toBeLessThan(b.mean - 40);
    // The term costs 12 B per thrusting vessel in the key, nothing for a coasting one.
    expect(a.key - b.key).toBe(12 * 10);
  });
});
