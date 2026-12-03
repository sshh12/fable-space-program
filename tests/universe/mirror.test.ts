/**
 * THE DIRECTORY SEAM, STAGES 3 AND 4 (src/universe/mirror.ts): a host that holds a `MirrorPort` and reaches the
 * ONE `Universe` through messages alone, each passed through `structuredClone` (./portRig.ts, `mirrorPort`).
 *
 *   the same flight       two pilots under thrust beside parked ships, the range's duties on, killed and restored
 *                         half way: in process, over the mirror, over the mirror with every poll asked, over
 *                         the mirror that verifies every record after every exchange. THE SAME ISLANDS TO THE
 *                         HASH, THE SAME ROWS, THE SAME BATCHES ROW FOR ROW (the journal's rows with them: the
 *                         host's part of a batch is written where it is written in process), the same effects
 *                         handed out in the same order, the same acknowledgements;
 *   nothing shared        no record of the mirror is the directory's object, nor any set or map inside one; a
 *                         record of the mirror is the same object for as long as the directory's lives;
 *   what the status saves with `polls: 'known'` no `timersDue`, no `run` without a timer due, no `sweepIfDue`
 *                         without a sweep due and no empty `drainEffects` crosses.
 *
 * (A whole suite or a fuzz lane flies over the mirror with `HOST_RIG_PORT=mirror`, `mirror-asked` or
 * `mirror-verify`: docs/handoff/universe-directory.md, "THE DIRECTORY SEAM, AS BUILT".)
 */
import { describe, expect, it } from 'vitest';
import { v3 } from '@/core/math/vec3';
import { copyOfRecord, patchRecord, recordDiffers, type RecordDoc } from '@/universe/mirror';
import { directoryOf } from '@/universe/port';
import { controls } from '../unit/sim-island/helpers';
import { FERRY, hostRig, type HostRig } from './hostRig';
import { mirrorEnds, type PortKind } from './portRig';

describe('the mirror of the directory: a record as it travels', () => {
  it('a copy is the record member for member, to the bit and in order; a difference is named by its path', () => {
    const rec = { id: 'i1', tick: 7, vessels: new Set(['b', 'a']), copies: new Map([['b', { vesselId: 'b', reservation: 'granted' }]]), list: [{ x: -0 }], none: null, watch: { rows: new Set(['x']) }, fn: () => 1 };
    const doc = copyOfRecord(rec) as RecordDoc;
    expect(Object.keys(doc)).toEqual(['id', 'tick', 'vessels', 'copies', 'list', 'none']);
    expect(doc.vessels).not.toBe(rec.vessels);
    expect(doc.copies).not.toBe(rec.copies);
    expect((doc.copies as Map<string, unknown>).get('b')).not.toBe(rec.copies.get('b'));
    expect(recordDiffers(doc, copyOfRecord(rec))).toBeNull();
    expect(recordDiffers(doc, copyOfRecord({ ...rec, tick: 8 }))).toBe('tick');
    // (The sign of a zero is a difference: a row's state travels to the bit.)
    expect(recordDiffers(doc, copyOfRecord({ ...rec, list: [{ x: 0 }] }))).toBe('list[0].x');
    // (The order of a set is the order a host walks it in.)
    expect(recordDiffers(doc, copyOfRecord({ ...rec, vessels: new Set(['a', 'b']) }))).toBe('vessels(members)');
    expect(recordDiffers(doc, copyOfRecord({ ...rec, copies: new Map([['b', { vesselId: 'b', reservation: 'asked' }]]) }))).toBe('copies[b].reservation');
    expect(recordDiffers(doc, copyOfRecord({ ...rec, extra: 1 }))).toBe('(members)');
  });

  it('a patch brings a record to the copy IN PLACE: the record, its sets, its maps and their values keep their identity', () => {
    const target: RecordDoc = {};
    patchRecord(target, copyOfRecord({ id: 'i1', tick: 1, vessels: new Set(['a', 'b', 'c']), copies: new Map([['a', { n: 1 }], ['b', { n: 2 }]]), gone: true }) as RecordDoc);
    const vessels = target.vessels as Set<string>;
    const copies = target.copies as Map<string, { n: number }>;
    const a = copies.get('a')!;
    // (A set that only gained members gains them at its end; a host that walks it sees them once.)
    patchRecord(target, copyOfRecord({ id: 'i1', tick: 2, vessels: new Set(['a', 'c', 'd']), copies: new Map([['a', { n: 5 }], ['c', { n: 3 }]]) }) as RecordDoc);
    expect(target.vessels).toBe(vessels);
    expect([...vessels]).toEqual(['a', 'c', 'd']);
    expect(target.copies).toBe(copies);
    expect(copies.get('a')).toBe(a);
    expect(a.n).toBe(5);
    expect([...copies.keys()]).toEqual(['a', 'c']);
    expect('gone' in target).toBe(false);
    expect(target.tick).toBe(2);
    // (An order that changed otherwise is the directory's order afterwards.)
    patchRecord(target, copyOfRecord({ id: 'i1', tick: 2, vessels: new Set(['d', 'a']), copies: new Map([['c', { n: 3 }], ['a', { n: 5 }]]) }) as RecordDoc);
    expect([...vessels]).toEqual(['d', 'a']);
    expect([...copies.keys()]).toEqual(['c', 'a']);
    expect(copies.get('a')).toBe(a);
  });
});

interface Flown {
  rg: HostRig;
  state: string;
  batches: string[];
  seen: string;
  acks: string;
  /** The exchanges of the flight's hosts (the one that was killed and the one that was restored), and the calls they held, by name. */
  exchanges: number;
  calls: Map<string, number>;
}

/** Two pilots under thrust in one island, four parked ships beside them, the range's duties on; killed and restored half way (`restore`), the throttles opened again. */
async function flight(port: PortKind, restore = true): Promise<Flown> {
  const rg = await hostRig(undefined, { port });
  const batches: string[] = [];
  const calls = new Map<string, number>();
  let exchanges = 0;
  const written = (): void => {
    batches.push(...rg.storage.batches.map((b) => JSON.stringify(b)));
    const count = mirrorEnds(rg.host.u)?.endpoint.count;
    if (!count) return;
    exchanges += count.exchanges;
    for (const [call, n] of count.calls) calls.set(call, (calls.get(call) ?? 0) + n);
  };
  rg.ship('alpha', 'ann', v3.zero(), v3.zero(), FERRY);
  rg.ship('beta', 'bob', { x: 0, y: 150, z: 0 }, v3.zero(), FERRY);
  for (let i = 0; i < 4; i++) rg.ship(`parked-${i}`, null, { x: 400 + 300 * i, y: 200 * (i % 3), z: 0 }, v3.zero(), FERRY);
  rg.seat('ann', 'alpha');
  rg.seat('bob', 'beta');
  await rg.fly(2);
  rg.host.input('ann', { kind: 'controls', vesselId: 'alpha', controls: controls({ throttle: 0.05 }), sasHold: null });
  rg.host.input('bob', { kind: 'controls', vesselId: 'beta', controls: controls({ throttle: 0.05 }), sasHold: null });
  await rg.fly(4);
  if (restore) {
    rg.u.flush();
    written();
    await rg.restore();
    rg.u.restarted(false);
    rg.u.socketBack('ann');
    rg.u.socketBack('bob');
    rg.host.settle();
    await rg.fly(4);
  }
  rg.u.flush();
  written();
  const islands = [...rg.host.islands.values()].map((h) => `${h.id}@${h.island.tick}:${h.island.hash()}`).sort();
  const rows = [...rg.u.vessels.values()].map((r) => `${r.id}:${r.status}:${r.islandId}:${r.headTick}:${r.x}:${r.y}:${r.z}`).sort();
  return { rg, state: [...islands, ...rows, `batch ${rg.u.writeSeq}`].join('\n'), batches, seen: JSON.stringify(rg.seen), acks: JSON.stringify(rg.acks), exchanges, calls };
}

describe('the mirror of the directory: a host that reaches the Universe through messages alone (the seam, stages 3 and 4)', () => {
  it('flies, is restored and ends as the host in process: the same islands, rows, batches row for row, effects and acknowledgements', async () => {
    const direct = await flight('direct');
    expect(direct.state).toMatch(/@\d+:/);
    expect(direct.batches.length).toBeGreaterThan(8);
    expect(direct.batches.some((b) => b.includes('"kind":"journal"'))).toBe(true);
    for (const kind of ['mirror', 'mirror-asked', 'mirror-verify'] as const) {
      const flown = await flight(kind);
      expect(flown.state, kind).toBe(direct.state);
      expect(flown.batches.length, kind).toBe(direct.batches.length);
      for (let i = 0; i < direct.batches.length; i++) expect(flown.batches[i], `${kind}: batch ${i}`).toBe(direct.batches[i]);
      expect(flown.seen, kind).toBe(direct.seen);
      expect(flown.acks, kind).toBe(direct.acks);
      // The port is a mirror, the directory stands beside it, and the host has made exchanges.
      expect(flown.rg.host.u === flown.rg.u).toBe(false);
      expect(directoryOf(flown.rg.host) === flown.rg.u).toBe(true);
      expect(flown.exchanges).toBeGreaterThan(100);
      flown.rg.host.dispose();
    }
    direct.rg.host.dispose();
  }, 240_000);

  it('the mirror holds every record the directory holds, member for member, and shares no object with it', async () => {
    const { rg } = await flight('mirror', false);
    const port = rg.host.u;
    const u = rg.u;
    // (A read brings what the last calls of the suite on the directory changed.)
    expect(port.islands.size).toBe(u.islands.size);
    for (const table of ['islands', 'vessels', 'clocks', 'pilots'] as const) {
      const mine = port[table] as ReadonlyMap<string, object>;
      const theirs = u[table] as ReadonlyMap<string, object>;
      expect([...mine.keys()].sort(), table).toEqual([...theirs.keys()].sort());
      for (const [id, rec] of theirs) {
        expect(recordDiffers(copyOfRecord(mine.get(id)), copyOfRecord(rec)), `${table} ${id}`).toBeNull();
        expect(mine.get(id) === rec, `${table} ${id}`).toBe(false);
      }
    }
    for (const [id, island] of u.islands) {
      expect(port.islands.get(id)!.vessels === island.vessels).toBe(false);
      expect(port.islands.get(id)!.copies === island.copies).toBe(false);
    }
    expect([...port.shells].map(([bodyId, set]) => [bodyId, [...set]])).toEqual([...u.shells].map(([bodyId, set]) => [bodyId, [...set]]));
    expect([...port.wanderers]).toEqual([...u.wanderers]);
    expect(port.shellSeq).toBe(u.shellSeq);
    expect(port.rules === u.rules).toBe(false);
    expect(port.rules).toEqual(u.rules);
    expect(port.live === u.live).toBe(false);
    expect(port.liveTick()).toBe(u.liveTick());
    // A record of the mirror is the same object while the directory's lives: a host holds it across its calls.
    const alpha = port.vessels.get('alpha')!;
    const island = port.islands.get(alpha.islandId!)!;
    const tick = island.tick;
    await rg.fly(1);
    expect(port.vessels.get('alpha')).toBe(alpha);
    expect(port.islands.get(alpha.islandId!)).toBe(island);
    expect(island.tick).toBeGreaterThan(tick);
    expect(island.tick).toBe(u.islands.get(island.id)!.tick);
    rg.host.dispose();
  }, 120_000);

  it('what a status says crosses no more: no poll of a settle is a message unless there is something to take', async () => {
    const a = await flight('mirror-asked');
    const k = await flight('mirror');
    if (process.env.SEAM_REPORT) for (const [name, c] of [['every poll asked', a], ['answered from the status', k]] as const) process.stderr.write(`\nTHE MIRROR, ${name}: ${c.exchanges} exchanges: ${[...c.calls].sort((x, y) => y[1] - x[1]).map(([call, n]) => `${call} ${n}`).join(', ')}\n`);
    expect(a.calls.get('timersDue') ?? 0).toBeGreaterThan(100);
    expect(a.calls.get('sweepIfDue') ?? 0).toBeGreaterThan(50);
    expect(k.calls.get('timersDue') ?? 0).toBe(0);
    // (A sweep that is due, a timer that is due and effects that wait are asked for: those calls do something.)
    expect(k.calls.get('sweepIfDue') ?? 0).toBeLessThan(4);
    expect(k.calls.get('drainEffects') ?? 0).toBeLessThan((a.calls.get('drainEffects') ?? 0) / 4);
    expect(k.exchanges).toBeLessThan(a.exchanges / 2);
    // (The reports, the plans and the formation calls are the same calls.)
    for (const call of ['holder.report', 'plan', 'holder.admit', 'holder.reserve', 'holder.acceptInput']) expect(k.calls.get(call) ?? 0, call).toBe(a.calls.get(call) ?? 0);
    expect(k.calls.get('holder.report') ?? 0).toBeGreaterThan(100);
    a.rg.host.dispose();
    k.rg.host.dispose();
  }, 120_000);

  it('what the island\'s stream asks of its port is the directory\'s where the host stands: the batch that will hold what was decided, the durable batch, the two times', async () => {
    // (Over the verifying mirror the rig compares the four with the `Universe`'s before EVERY exchange of the flight
    // and throws at a difference: ./portRig.ts, `streamReads`. A store that makes a batch durable later than it takes it.)
    const rg = await hostRig(undefined, { port: 'mirror-verify' });
    rg.storage.lag();
    rg.ship('alpha', 'ann', v3.zero(), v3.zero(), FERRY);
    rg.ship('beta', 'bob', { x: 0, y: 150, z: 0 }, v3.zero(), FERRY);
    rg.seat('ann', 'alpha');
    rg.seat('bob', 'beta');
    await rg.fly(1);
    const port = rg.host.u;
    const u = rg.u;
    expect(port === u).toBe(false);
    const same = (where: string): void => {
      expect(port.writeSeq, where).toBe(u.writeSeq);
      expect(port.durableSeq, where).toBe(u.durableSeq);
      expect(port.up, where).toBe(u.up);
      expect(port.wall, where).toBe(u.wall);
    };
    same('after a second of flight');
    // Nothing is durable while the store lags: everything decided is provisional, on both sides.
    expect(u.durableSeq).toBeLessThan(u.writeSeq);
    // The host has something the directory has not: the journal row of an input (the batch that will hold it is the next one).
    u.flush();
    const flushed = u.batchState.batchSeq;
    same('after a flush');
    expect(port.writeSeq).toBe(flushed);
    rg.host.input('ann', { kind: 'controls', vesselId: 'alpha', controls: controls({ throttle: 0.05 }), sasHold: null });
    same('after an input');
    expect(port.writeSeq).toBe(flushed + 1);
    // The store settles: no record changed and nothing marked it, and the number is the store's all the same.
    rg.storage.settle();
    expect(u.durableSeq).toBe(flushed);
    same('after the store settled');
    // Another caller decides something on the directory between two calls of the host.
    u.connect('cat', 'CAT');
    same('after a session connected');
    await rg.fly(1);
    same('after another second');
    rg.host.dispose();
  }, 120_000);

  it('the transport of the suites carries values alone: a function does not cross', () => {
    expect(() => structuredClone({ seq: 1, calls: [{ call: 'effect', args: [() => 1] }] })).toThrow();
  });
});
