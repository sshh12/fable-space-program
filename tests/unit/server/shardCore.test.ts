/**
 * The shard's core in process (server/shard/core.ts), on a clock the test moves: a session opens, launches from
 * a pad of the real library, flies under thrust, the shard freezes for a drain, and a new core made from what
 * the store held stands at the same tick with the same island hash, held for its pilot until the session
 * resumes. Every batch of what the two sides say goes through the link's container (server/pack.ts), as it
 * does between roles, and the store is the reference rules of the storage contract (`applyBatch`).
 *
 * The ground is the flat stand-in (the terrain authority is not what this is about); the stack suite
 * (tests/net/server) flies the same line on the baked tiles, through sockets and Postgres.
 */
import { describe, expect, it } from 'vitest';
import type { ClientMessage, ServerMessage } from '@/core/contracts/net';
import { DEFAULT_CHECKPOINT_CADENCE, type StoredUniverse } from '@/core/contracts/universe';
import { decodeFrame, encodeFrame, HandleTableIn } from '@/net';
import { applyBatch, emptyStored } from '@/universe/stored';
import type { SessionInput } from '../../../server/db/store';
import type { FromShard, IslandLine, ToShard } from '../../../server/link/messages';
import { pack, unpack } from '../../../server/pack';
import { ShardCore } from '../../../server/shard/core';
import { flatTerrain, loadLibrary } from '../session/fixtures';

const EPOCH = 112_588_900_000;

interface Rig {
  core: ShardCore;
  logged: Record<string, unknown>[];
  said: FromShard[];
  messages: Map<number, ServerMessage[]>;
  stored: StoredUniverse;
  /** What left beside the batches, as the store keeps it: per account the newest input number and its session. */
  inputs: Map<string, SessionInput>;
  /** Run passes for `seconds` of the test's clock, a control tick at a time; every batch is durable at once. */
  run(seconds: number): Promise<void>;
  tell(...m: ToShard[]): void;
  client(session: number, ...m: ClientMessage[]): void;
  islands(): Promise<IslandLine[]>;
  /** The live clock's tick at the last pass, rounded up to a whole tick. */
  liveTick(): Promise<number>;
  last<T extends FromShard['t']>(t: T): Extract<FromShard, { t: T }> | undefined;
}

async function rig(stored: StoredUniverse | null, startAtMs = 0, storedInputs: Map<string, SessionInput> = new Map()): Promise<Rig> {
  const defs = await loadLibrary();
  const inputs = new Map(storedInputs);
  let now = startAtMs;
  const said: FromShard[] = [];
  const messages = new Map<number, ServerMessage[]>();
  const handles = new HandleTableIn();
  const store = stored ?? emptyStored();
  let asks = 0;
  const logged: Record<string, unknown>[] = [];
  const core = new ShardCore({
    defs,
    terrain: flatTerrain(defs),
    settings: { rulesName: 'local', rulesDoc: null, epochTick: EPOCH, cadence: DEFAULT_CHECKPOINT_CADENCE, idleHeartbeatS: 5 },
    now: () => now,
    wall: () => 1_900_000_000_000 + now,
    log: (event, fields) => void logged.push({ event, ...fields }),
    send: (batch) => {
      // As between roles: the batch is the container's bytes.
      for (const m of unpack(pack(batch)) as FromShard[]) {
        said.push(m);
        if (m.t === 'batch') {
          applyBatch(store, m.batch);
          for (const i of m.inputs ?? []) inputs.set(i.accountId, i);
          core.receive([{ t: 'durable', seq: m.batch.seq }]);
        } else if (m.t === 'server') {
          const decoded = decodeFrame(m.frame, { source: 'server', handles });
          if (!decoded.ok) throw new Error(`a server frame of the link does not decode: ${decoded.error.code}`);
          const list = messages.get(m.session) ?? [];
          list.push(...(decoded.messages as ServerMessage[]));
          messages.set(m.session, list);
        } else if (m.t === 'fatal') throw new Error(m.error);
      }
    },
  });
  const out: Rig = {
    core,
    logged,
    said,
    messages,
    stored: store,
    inputs,
    async run(seconds) {
      const until = now + seconds * 1000;
      while (now < until) {
        await core.pass();
        now += 1000 / 30;
      }
    },
    tell(...m) {
      core.receive(unpack(pack(m)) as ToShard[]);
    },
    client(session, ...m) {
      out.tell({ t: 'client', session, frame: encodeFrame(m) });
    },
    async islands() {
      const id = ++asks;
      out.tell({ t: 'ask', id, what: 'islands' });
      await core.pass();
      const a = said.find((m) => m.t === 'answer' && m.id === id) as Extract<FromShard, { t: 'answer' }>;
      return a.data as IslandLine[];
    },
    async liveTick() {
      const id = ++asks;
      out.tell({ t: 'ask', id, what: 'state' });
      await core.pass();
      const a = said.find((m) => m.t === 'answer' && m.id === id) as Extract<FromShard, { t: 'answer' }>;
      return Math.ceil((a.data as { liveTick: number }).liveTick);
    },
    last(t) {
      for (let i = said.length - 1; i >= 0; i--) if (said[i]!.t === t) return said[i] as never;
      return undefined;
    },
  };
  out.tell({ t: 'start', stored, buildChanged: false, inputs: [...storedInputs.values()] });
  await core.pass();
  return out;
}

describe('the shard core', () => {
  it('a session launches and flies under thrust; a drain freezes it; the universe restored from the store stands at the same tick with the same hash, held for its pilot until the session resumes', async () => {
    const a = await rig(null);
    expect(a.last('ready')).toMatchObject({ restored: false, islands: [] });
    await a.run(0.1);
    expect(a.core.idle).toBe(true);

    a.tell({ t: 'open', session: 1, accountId: 'acc-1', callsign: 'ANN', token: 'tok-1', resume: false });
    await a.run(0.2);
    expect(a.last('opened')).toMatchObject({ ok: true, seat: { vesselId: null } });
    a.client(1, { type: 'spawn', reqId: 1, request: { vehicleId: 'meridian-lunar', site: 'ka-lae', pad: 'lc-1', slot: { kind: 'live' }, name: 'Союз-7' } });
    await a.run(0.5);
    const seat = a.last('seat')!;
    expect(seat.result).toMatchObject({ ok: true });
    const vesselId = (seat.result as { vesselId: string }).vesselId;
    let lines = await a.islands();
    expect(lines.length).toBe(1);
    expect(lines[0]!.members).toContain(vesselId);
    expect(lines[0]!.pilots).toEqual([{ accountId: 'acc-1', connected: true }]);
    expect(a.messages.get(1)!.some((m) => m.type === 'islandEnter')).toBe(true);
    expect(a.messages.get(1)!.some((m) => m.type === 'rules')).toBe(true);

    // Full throttle and the first stage, stamped a little ahead of the pilot's clock (the craft rests on its pad:
    // its island's tick stands while the clock runs, and comes to the clock's tick with the first input).
    const restingAt = lines[0]!.tick;
    const t0 = await a.liveTick();
    expect(t0).toBeGreaterThan(restingAt);
    a.client(1, { type: 'input', samples: [{ seq: 1, applyTick: t0 + 12, sasHold: null, throttle: 255, pitch: 0, yaw: 0, roll: 0, tx: 0, ty: 0, tz: 0 }] }, { type: 'command', cmdId: 7, tick: t0 + 12, command: { kind: 'stage' } });
    await a.run(6);
    expect(a.logged).toEqual([]);
    expect(a.said.filter((m) => m.t === 'ack')).toEqual([{ t: 'ack', session: 1, seq: 1, tick: t0 + 12 }]);
    expect(a.last('cmd')).toMatchObject({ cmdId: 7, ok: true, appliedTick: t0 + 12 });
    const sent = a.messages.get(1)!;
    expect(sent.filter((m) => m.type === 'islandKey').length).toBeGreaterThanOrEqual(5);
    expect(sent.filter((m) => m.type === 'islandDelta').length).toBeGreaterThan(100);
    expect(a.said.some((m) => m.t === 'ownSlot' && m.slot !== null)).toBe(true);
    lines = await a.islands();
    expect(lines[0]!.tick).toBeGreaterThan(t0 + 5 * 120);

    // Three more samples under way; the last of them is what the store holds as the pilot's last durable input.
    const t1 = await a.liveTick();
    a.client(1, { type: 'input', samples: [2, 3, 4].map((seq) => ({ seq, applyTick: t1 + 12 + 4 * seq, sasHold: null, throttle: 255, pitch: seq, yaw: 0, roll: 0, tx: 0, ty: 0, tz: 0 })) });
    await a.run(0.5);
    expect(a.said.filter((m) => m.t === 'ack').map((m) => (m.t === 'ack' ? m.seq : 0))).toEqual([1, 2, 3, 4]);
    expect(a.inputs.get('acc-1')).toEqual({ accountId: 'acc-1', session: 'tok-1', seq: 4 });
    // (One batch carried them: the newest number of the account among the inputs whose journal rows it holds.)
    expect(a.said.filter((m) => m.t === 'batch' && m.inputs !== undefined).length).toBe(2);

    // The drain: the clocks freeze at this tick boundary, every island is checkpointed, a last batch holds this up-time.
    a.tell({ t: 'freeze', reason: 'drain' });
    await a.run(0.1);
    const frozen = a.last('frozen')!;
    expect(frozen.islands.length).toBe(1);
    expect(a.stored.seq).toBe(frozen.seq);
    const before = frozen.islands[0]!;
    await a.run(1);
    expect((await a.islands())[0]!.tick).toBe(before.tick);

    // The process is gone; twenty seconds later another one reads the store.
    const b = await rig(a.stored, 20_000, a.inputs);
    const ready = b.last('ready')!;
    expect(ready.restored).toBe(true);
    expect(ready.restoredInexact).toEqual([]);
    // (The outage is wall time from the store's last batch to the new process's start.)
    expect(ready.outageMs).toBeGreaterThan(5_000);
    expect(ready.outageMs).toBeLessThan(20_000);
    expect(ready.islands.length).toBe(1);
    expect(ready.islands[0]).toMatchObject({ islandId: before.islandId, tick: before.tick, hash: before.hash });
    expect(ready.upMs).toBe(a.stored.upMs);
    // HELD FOR ITS CLIENT: the engines burn, the pilot's socket is gone (the restart said so to the island: an
    // input, so its hash is another from here), the island does not move.
    lines = await b.islands();
    expect(lines[0]).toMatchObject({ tick: before.tick, pilots: [{ accountId: 'acc-1', connected: false }] });
    const heldHash = lines[0]!.hash;
    await b.run(3);
    lines = await b.islands();
    expect(lines[0]).toMatchObject({ tick: before.tick, hash: heldHash });

    // A stranger's token resumes nothing; the pilot's does, and the island is its to fly again from the recovered tick.
    b.tell({ t: 'open', session: 1, accountId: 'acc-1', callsign: 'ANN', token: 'tok-other', resume: true });
    await b.run(0.1);
    expect(b.last('opened')).toMatchObject({ ok: false });
    b.tell({ t: 'open', session: 2, accountId: 'acc-1', callsign: 'ANN', token: 'tok-1', resume: true });
    await b.run(0.1);
    // THE PILOT'S LAST DURABLE INPUT, IN THE CLIENT'S OWN NUMBER, ACROSS THE RESTART: the resumed client retires up to it and sends the rest again.
    expect(b.last('opened')).toMatchObject({ ok: true, seat: { vesselId, lastInputSeq: 4 } });
    lines = await b.islands();
    expect(lines[0]!.pilots).toEqual([{ accountId: 'acc-1', connected: true }]);
    // The live clock is held for the resume window: the island stands, and the session holds it again (it is sent whole).
    await b.run(2);
    expect((await b.islands())[0]!.tick).toBe(before.tick);
    expect(b.messages.get(2)!.some((m) => m.type === 'islandEnter')).toBe(true);
    expect(b.messages.get(2)!.some((m) => m.type === 'notice' || m.type === 'clock')).toBe(true);
  }, 120_000);

  /**
   * REQUEST universe-directory-14 (docs/requests/universe-directory-14.md), the case. ARCHITECTURE 15.4, "Flights
   * in progress": after a restart "a non-quiescent island starts held on its own clock until every pilot attached
   * before the outage has resumed or the reconnect grace has ended"; "no burn flown without its pilot". What the
   * universe does: nothing holds the island for its pilots (`IslandRec.heldFor` has the member 'pilots' and
   * nothing adds it); while the live clock is held for the resume window (30 s) the island stands with it, and
   * when the window ends the island steps at 1x with its pilot's socket still gone, 90 s inside the reconnect
   * grace (120 s). The solo latch then closes the throttle and the vehicle falls: destroyed about 40 s after the
   * restart in this case. `it.fails`: red the day it is mended, and the marker goes.
   */
  it.fails('REQUEST universe-directory-14: after a restart a flight in progress is held for its pilot past the resume window, inside the reconnect grace', async () => {
    const a = await rig(null);
    a.tell({ t: 'open', session: 1, accountId: 'acc-1', callsign: 'ANN', token: 'tok-1', resume: false });
    a.client(1, { type: 'spawn', reqId: 1, request: { vehicleId: 'meridian-lunar', site: 'ka-lae', pad: 'lc-1', slot: { kind: 'live' }, name: 'A' } });
    await a.run(0.5);
    const t0 = await a.liveTick();
    a.client(1, { type: 'input', samples: [{ seq: 1, applyTick: t0 + 12, sasHold: null, throttle: 255, pitch: 0, yaw: 0, roll: 0, tx: 0, ty: 0, tz: 0 }] }, { type: 'command', cmdId: 7, tick: t0 + 12, command: { kind: 'stage' } });
    await a.run(6);
    a.tell({ t: 'freeze', reason: 'drain' });
    await a.run(0.1);
    const before = a.last('frozen')!.islands[0]!;
    const b = await rig(a.stored, 20_000, a.inputs);
    expect(b.last('ready')!.islands[0]).toMatchObject({ tick: before.tick, hash: before.hash });
    // Forty-five seconds without its pilot: past the resume window of the rules (30 s), far inside the reconnect grace (120 s).
    await b.run(45);
    const lines = await b.islands();
    expect(lines.map((l) => ({ tick: l.tick, pilots: l.pilots })), 'the island stands at its recovered tick, held for its pilot').toEqual([{ tick: before.tick, pilots: [{ accountId: 'acc-1', connected: false }] }]);
    expect([...b.stored.removed.keys()], 'nothing was destroyed while the pilot was away').toEqual([]);
  }, 120_000);

  /**
   * REQUEST universe-directory-12, item 1 (mended by ce8fdc17): a pad is cleared by the rule's condition (9.4:
   * above `clearAltitude` AND more than `clearDistance` away), so the vehicle's own pad never counts for range
   * safety while it is the launcher's. Before the mend no vehicle launched through `Universe.spawn` under the pad
   * duties lived longer than 20 s after its first input.
   */
  it('a vehicle that lifts off from its pad under the pad duties is still there 30 s after its first input', async () => {
    const a = await rig(null);
    a.tell({ t: 'open', session: 1, accountId: 'acc-1', callsign: 'ANN', token: 'tok-1', resume: false });
    a.client(1, { type: 'spawn', reqId: 1, request: { vehicleId: 'meridian-lunar', site: 'ka-lae', pad: 'lc-1', slot: { kind: 'live' }, name: 'A' } });
    await a.run(0.5);
    const t0 = await a.liveTick();
    a.client(1, { type: 'input', samples: [{ seq: 1, applyTick: t0 + 12, sasHold: null, throttle: 255, pitch: 0, yaw: 0, roll: 0, tx: 0, ty: 0, tz: 0 }] }, { type: 'command', cmdId: 7, tick: t0 + 12, command: { kind: 'stage' } });
    await a.run(30);
    const destroyed = a.messages.get(1)!.filter((m) => m.type === 'event' && m.event.type === 'partDestroyed').length;
    const notices = a.messages.get(1)!.filter((m) => m.type === 'notice').map((m) => (m.type === 'notice' ? m.text : ''));
    expect({ destroyed, notices }).toEqual({ destroyed: 0, notices: [] });
  }, 120_000);
});
