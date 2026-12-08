/**
 * THE DIRECTORY SEAM ACROSS TWO ISOLATES (the seam's stage 5; docs/handoff/universe-directory.md
 * 0.000000000000000.A is its contract, `src/universe/mirror.ts` its types; docs/ARCHITECTURE.md 15.4, 16.1):
 *
 *   `HostSeat`      stands on the thread the ONE `Universe` stands on (the game process's main thread). One per
 *                   worker isolate: a `DirectoryEndpoint` of that universe behind a blocking exchange
 *                   (`../link/exchange.ts`). It answers the isolate's exchanges, asks the isolate's host for its
 *                   part of a batch (`HostAsk`), and tells the isolate what to do (notes; one answer each).
 *   `IslandIsolate` stands in the worker: a `MirrorPort` over the same exchange, a `UniverseHost` on it with its
 *                   islands, and the loop that carries out what it is told in the order it arrived.
 *
 * NO RULE IS HERE AND NOTHING OF A SESSION: this file is the transport and the two calls a host's `materialise`
 * needs of the directory (the row's state, a craft id: the universe's hand-off, stage 5 (b)). The directory's
 * time is on shared memory (`SharedTime`): both isolates read the same up-time and wall time, and the thread of
 * the directory moves it only between two passes (K = 0).
 *
 * WHAT IS NOT HERE YET, and why (docs/handoff/server-persistence.md 3.1): the sessions' stream. `HostMessages`
 * needs the directory itself beside the host (`localDirectory`), which a worker does not have: request
 * universe-directory-25. Until then `ShardCore` holds the universe and its host in one isolate, and this file is
 * flown by tests/unit/server/seam.test.ts on real worker threads.
 */
import type { MessagePort } from 'node:worker_threads';
import type { DefLibrary, ScenarioDef } from '@/core/contracts/defs';
import type { TerrainProvider } from '@/core/contracts/terrain';
import type { CheckpointCadence, DirectoryWrite, StoredUniverse } from '@/core/contracts/universe';
import { quat } from '@/core/math/quat';
import { v3 } from '@/core/math/vec3';
import { canonicalPoseOp } from '@/net';
import { createBodySystem } from '@/sim/bodies/bodySystem';
import { utOfTick } from '@/sim/clock';
import { placeStart, warmStartSurface } from '@/sim/island/start';
import type { Vessel } from '@/sim/vessel';
import { restoreHost, UniverseHost, type MigratingIsland, type SeatInput } from '@/universe/host';
import { DirectoryEndpoint, MirrorPort, type Exchange, type HostAsk, type Reply } from '@/universe/mirror';
import type { PortVessel } from '@/universe/port';
import type { Universe } from '@/universe/universe';
import { handedOver, PeerGone, SharedTime, SyncDuplex } from '../link/exchange';

/**
 * WHAT OF AN EXCHANGE IS HANDED OVER, NOT COPIED (the contract's item 1): the bytes of an island's checkpoint,
 * in a `write` and among the rows a `flush` carries. A host encodes them for the store and holds them nowhere
 * else. A journal row's bytes are COPIED: the host's listeners may hold the same array (an `add` operation's
 * vessel is a session's operation too), and a buffer that was handed over is empty where it came from.
 */
function checkpointsOf(exchange: Exchange): ArrayBuffer[] {
  const out: ArrayBuffer[] = [];
  const take = (w: unknown): void => {
    const write = w as DirectoryWrite | null;
    if (write && write.kind === 'checkpoint') handedOver(write.checkpoint.bytes, out);
  };
  for (const c of exchange.calls) {
    if (c.call === 'write') take(c.args[0]);
    else if (c.call === 'flush' && Array.isArray(c.args[1])) for (const w of c.args[1]) take(w);
  }
  return out;
}

/** What a host's isolate calls on the directory's thread and waits for. */
type UpCall =
  | { t: 'x'; exchange: Exchange }
  /** `materialise`: the row stands where the craft that was built for it does (stage 5 (b): the write is the directory's). */
  | { t: 'state'; vesselId: string; tick: number; bodyId: string; landed: boolean; r: { x: number; y: number; z: number }; v: { x: number; y: number; z: number } }
  | { t: 'craftId'; vehicleId: string };

/** What the directory's thread calls on a host's isolate and waits for. */
type DownCall = { t: 'ask'; q: HostAsk };

/** One island of a host as a line: where it stands and what it is. */
export interface HostLine {
  islandId: string;
  clockId: string;
  tick: number;
  hash: string;
  members: string[];
  behind: boolean;
}

/** What an isolate is told to do (a note; `id` names the answer). */
export type ToHost =
  | { t: 'settle'; id: number }
  | { t: 'input'; id: number; accountId: string; input: SeatInput; stampTick: number }
  /** Every island to its plan at the shared up-time (`UniverseHost.runAwaited`). */
  | { t: 'pass'; id: number }
  | { t: 'lines'; id: number }
  | { t: 'emigrate'; id: number; islandId: string }
  | { t: 'immigrate'; id: number; island: MigratingIsland }
  | { t: 'checkpoint'; id: number }
  | { t: 'stats'; id: number };

/** What an isolate counted of its side of the seam (`IslandIsolateOptions.measure`). */
export interface HostStats {
  /** Exchanges the mirror made, and the members of its port it answered without one, by name. */
  exchanges: number;
  local: [string, number][];
  /** Every blocking call of the isolate, from its post to the answer, microseconds (exchanges and the two calls of `materialise`), in order. */
  callUs: number[];
  /** How often a call slept on the shared cell before its answer was there. */
  sleeps: number;
}

/** `ready.restoreMs`: what the host's restore took in the isolate (the checkpoints decoded, their journals replayed); 0 for a host that holds nothing. */
export type FromHost = { t: 'ready'; restored: HostLine[]; restoredInexact: string[]; restoreMs: number } | { t: 'done'; id: number; result: unknown } | { t: 'fatal'; error: string };

// ------------------------------------------------------------------------------ the directory's side

export interface HostSeatOptions {
  universe: Universe;
  port: MessagePort;
  /** The exchange's two counts and the endpoint's count of marks, both on shared memory. */
  cells: Int32Array;
  news: Int32Array;
  /** Whether the isolate still lives (a terminated one answers no call). */
  alive: () => boolean;
  onFatal: (error: string) => void;
  /** Told the milliseconds this thread spent inside one exchange of the isolate (`DirectoryEndpoint.handle`). */
  timed?: (handleMs: number) => void;
  /** How long the directory waits for the isolate's part of a batch before it takes the isolate for gone, ms (default 2000), and who is told. */
  askDeadlineMs?: number;
  onGone?: (why: string) => void;
}

export class HostSeat {
  readonly endpoint: DirectoryEndpoint;
  private readonly duplex: SyncDuplex;
  private readonly waiting = new Map<number, { resolve: (v: unknown) => void; reject: (e: Error) => void }>();
  private nextId = 0;
  private readyResolve!: (v: Extract<FromHost, { t: 'ready' }>) => void;
  private readyReject!: (e: Error) => void;
  /** Settles when the isolate has its mirror and its host (and, restored, its islands). */
  readonly ready: Promise<Extract<FromHost, { t: 'ready' }>>;
  private gone = false;

  constructor(private readonly o: HostSeatOptions) {
    const u = o.universe;
    this.endpoint = new DirectoryEndpoint(u, { news: o.news });
    this.ready = new Promise((resolve, reject) => {
      this.readyResolve = resolve;
      this.readyReject = reject;
    });
    // (An isolate that ends before anybody awaits its start is no unhandled rejection: `onFatal` and `onGone` say it.)
    this.ready.catch(() => undefined);
    this.duplex = new SyncDuplex({
      port: o.port,
      cells: o.cells,
      end: 0,
      alive: o.alive,
      onCall: (body) => {
        const c = body as UpCall;
        if (c.t === 'x') {
          if (!o.timed) return this.endpoint.handle(c.exchange);
          const t0 = performance.now();
          const reply = this.endpoint.handle(c.exchange);
          o.timed(performance.now() - t0);
          return reply;
        }
        if (c.t === 'state') {
          const rec = u.vessels.get(c.vesselId);
          if (!rec) throw new Error(`seam: a host built the craft of row "${c.vesselId}", which the directory does not hold`);
          u.setState(rec, c.tick, c.bodyId, c.landed, c.r, c.v);
          return null;
        }
        if (c.t === 'craftId') return u.craftIds.next(c.vehicleId);
        throw new Error(`seam: "${(c as { t: string }).t}" is not a call of a host's isolate`);
      },
      onNote: (body) => {
        const m = body as FromHost;
        if (m.t === 'ready') this.readyResolve(m);
        else if (m.t === 'done') {
          const w = this.waiting.get(m.id);
          this.waiting.delete(m.id);
          w?.resolve(m.result);
        } else if (m.t === 'fatal') {
          this.fail(new Error(`seam: the isolate ended: ${m.error}`));
          o.onFatal(m.error);
        }
      },
    });
    // The directory asks this host for its part of a batch at the head of a flush somebody else made: answered
    // by the isolate before the batch is made, whether it waits in an exchange of its own or in its loop.
    // AN ISOLATE THAT ANSWERS NOTHING FOR `askDeadlineMs` IS TAKEN FOR GONE (15.4: the missing heartbeat, 2 s): the
    // batch is made without its rows (what its islands had not written is what a restore re-runs), nothing asks
    // it again, and `onGone` is told once: its owner ends the thread and has its islands restored elsewhere.
    this.endpoint.attach((q) => {
      const nothing = q.ask === 'unwritten' ? false : null;
      if (this.gone) return nothing;
      try {
        return this.duplex.call({ t: 'ask', q } satisfies DownCall, undefined, o.askDeadlineMs ?? 2000);
      } catch (e) {
        if (!(e instanceof PeerGone)) throw e;
        this.fail(e);
        o.onGone?.(e.message);
        return nothing;
      }
    });
  }

  /** The isolate is gone (it was terminated, or it ended): nothing waits for it any more, and the directory does not ask it. */
  fail(e: Error): void {
    this.gone = true;
    this.readyReject(e);
    for (const w of this.waiting.values()) w.reject(e);
    this.waiting.clear();
    this.duplex.close();
  }

  private tell<T>(m: ToHost extends infer M ? (M extends { id: number } ? Omit<M, 'id'> : never) : never): Promise<T> {
    if (this.gone) return Promise.reject(new Error('seam: the isolate is gone'));
    const id = ++this.nextId;
    return new Promise<T>((resolve, reject) => {
      this.waiting.set(id, { resolve: resolve as (v: unknown) => void, reject });
      const note = { ...m, id } as ToHost;
      // (An island on its way is nobody's but the isolate's it goes to: its bytes are handed over.)
      this.duplex.post(note, note.t === 'immigrate' ? handedOver(note.island.bytes) : undefined);
    });
  }

  settle(): Promise<void> {
    return this.tell({ t: 'settle' });
  }

  input(accountId: string, input: SeatInput, stampTick: number): Promise<ReturnType<UniverseHost['input']>> {
    return this.tell({ t: 'input', accountId, input, stampTick });
  }

  pass(): Promise<HostLine[]> {
    return this.tell({ t: 'pass' });
  }

  lines(): Promise<HostLine[]> {
    return this.tell({ t: 'lines' });
  }

  emigrate(islandId: string): Promise<MigratingIsland | null> {
    return this.tell({ t: 'emigrate', islandId });
  }

  immigrate(island: MigratingIsland): Promise<HostLine> {
    return this.tell({ t: 'immigrate', island });
  }

  checkpoint(): Promise<string[]> {
    return this.tell({ t: 'checkpoint' });
  }

  stats(): Promise<HostStats> {
    return this.tell({ t: 'stats' });
  }

  get counts(): SyncDuplex['count'] {
    return this.duplex.count;
  }
}

// --------------------------------------------------------------------------------- the isolate's side

export interface IslandIsolateOptions {
  defs: DefLibrary;
  terrain: TerrainProvider;
  port: MessagePort;
  cells: Int32Array;
  news: Int32Array;
  time: SharedArrayBuffer;
  cadence: CheckpointCadence;
  /** What the store holds, for an isolate that takes over the islands of one that is gone (null: a host that holds nothing). */
  stored: StoredUniverse | null;
  /** Whether the ground under a site's pads is in (a craft is never built on a height that is not the pad's). Default: it is. */
  siteIn?: (siteId: string) => boolean;
  /** Keep the length of every blocking call (`HostStats.callUs`): a measurement, off by default. */
  measure?: boolean;
}

export class IslandIsolate {
  readonly mirror: MirrorPort;
  host!: UniverseHost;
  private readonly duplex: SyncDuplex;
  private readonly inbox: ToHost[] = [];
  private running = false;
  private started = false;
  private readonly time: SharedTime;
  private readonly callUs: number[] = [];

  private constructor(private readonly o: IslandIsolateOptions) {
    const time = new SharedTime(o.time);
    this.time = time;
    this.duplex = new SyncDuplex({
      port: o.port,
      cells: o.cells,
      end: 1,
      onCall: (body) => {
        const c = body as DownCall;
        if (c.t === 'ask') return this.mirror.asked(c.q);
        throw new Error(`seam: "${(c as { t: string }).t}" is not a call of the directory`);
      },
      // (A note may be handed over at the end of a call the host itself is in the middle of: it is only taken note
      // of here, and carried out from the isolate's loop.)
      onNote: (body) => {
        this.inbox.push(body as ToHost);
        setImmediate(() => void this.run());
      },
      ...(o.measure ? { timed: (us: number) => void this.callUs.push(us) } : {}),
    });
    this.mirror = new MirrorPort({
      defs: o.defs,
      system: createBodySystem(o.defs),
      time,
      send: (exchange) => this.duplex.call({ t: 'x', exchange } satisfies UpCall, checkpointsOf(exchange)) as Reply,
      news: () => Atomics.load(o.news, 0),
    });
  }

  /** The isolate's mirror and host (restored from `stored` when it is given), and `ready` said. */
  static async start(o: IslandIsolateOptions): Promise<IslandIsolate> {
    const iso = new IslandIsolate(o);
    try {
      const options = { universe: iso.mirror, terrain: o.terrain, recordOps: true, shared: true, canonicalPose: canonicalPoseOp, checkpoints: o.cadence, materialise: (rec: PortVessel) => iso.materialise(rec) };
      // (The hook reads `host.frames`: the host is named before anything can ask it for a craft.)
      const t0 = performance.now();
      if (o.stored) iso.host = await restoreHost(options, o.stored);
      else iso.host = new UniverseHost(options);
      const restoreMs = o.stored ? performance.now() - t0 : 0;
      // (The rows are written to the store either way; nothing here reads an island's journal back: `UniverseHost.retainJournal`.)
      iso.host.retainJournal = false;
      iso.say({ t: 'ready', restored: iso.lines(), restoredInexact: [...iso.host.restoredInexact], restoreMs });
      iso.started = true;
      void iso.run();
    } catch (e) {
      iso.say({ t: 'fatal', error: e instanceof Error ? `${e.message}\n${e.stack ?? ''}` : String(e) });
      throw e;
    }
    return iso;
  }

  private say(m: FromHost, handOver?: ArrayBuffer[]): void {
    this.duplex.post(m, handOver);
  }

  /**
   * The craft of a row the directory seated on a pad and no host holds yet (`ShardCore.materialise`, over the
   * seam): built here, where the frames and the ground are; the row's state and the craft ids are the
   * directory's, by two calls.
   */
  private materialise(rec: PortVessel): Vessel | null {
    if (rec.pad === null || rec.pad === undefined || !rec.landed || rec.crafts.length !== 1) return null;
    const defs = this.o.defs;
    const craft = rec.crafts[0]!;
    const slash = rec.pad.indexOf('/');
    const siteId = rec.pad.slice(0, slash);
    const padId = rec.pad.slice(slash + 1);
    const site = defs.sites[siteId];
    if (!site || !defs.vehicles[craft.vehicleId]) return null;
    if (this.o.siteIn && !this.o.siteIn(siteId)) throw new Error(`seam: a craft is seated on ${rec.pad} and the ground under the pads of "${siteId}" is not in`);
    const tick = rec.headTick;
    const frames = this.host.frames;
    const sc: ScenarioDef = { id: `spawn:${craft.craftId}`, name: craft.name, vehicle: craft.vehicleId, site: siteId, pad: padId, startUt: utOfTick(tick), start: { kind: 'pad' }, stagesAlreadyFired: 0, target: null, suggestedLanding: null, milestones: [] };
    const ids = { next: (vehicleId: string): string => this.duplex.call({ t: 'craftId', vehicleId } satisfies UpCall) as string };
    const vessel = placeStart(defs, frames, sc, padId, { craftId: craft.craftId, ids }, tick, true).vessel;
    const name = craft.name.trim();
    if (name !== '') vessel.name = name;
    for (const c of vessel.crafts) {
      c.ownerId = craft.ownerId;
      if (c.craftId === craft.craftId && name !== '') c.name = name;
    }
    const fixed = quat.rotateInv(frames.orientAt(rec.bodyId, utOfTick(tick)), vessel.r);
    const radius = v3.len(vessel.r);
    this.duplex.call({ t: 'state', vesselId: rec.id, tick, bodyId: rec.bodyId, landed: true, r: { x: Math.asin(fixed.z / radius), y: Math.atan2(fixed.y, fixed.x), z: radius - frames.info(rec.bodyId).radius }, v: { x: 0, y: 0, z: 0 } } satisfies UpCall);
    warmStartSurface(frames, rec.bodyId, vessel, utOfTick(tick));
    return vessel;
  }

  lines(): HostLine[] {
    return [...this.host.islands.values()].sort((a, b) => (a.id < b.id ? -1 : 1)).map((h) => ({ islandId: h.id, clockId: h.clockId, tick: h.island.tick, hash: h.island.hash(), members: h.island.members.map((m) => m.vessel.id), behind: h.behind }));
  }

  /** What was told is carried out in the order it arrived, one thing at a time (a pass awaits ground that is on its way). */
  private async run(): Promise<void> {
    if (this.running || !this.started) return;
    this.running = true;
    try {
      for (let m = this.inbox.shift(); m; m = this.inbox.shift()) {
        const result = await this.carryOut(m);
        // (An island that left is this host's no longer: its bytes are handed over.)
        this.say({ t: 'done', id: m.id, result }, m.t === 'emigrate' && result !== null ? handedOver((result as MigratingIsland).bytes) : undefined);
      }
    } catch (e) {
      this.say({ t: 'fatal', error: e instanceof Error ? `${e.message}\n${e.stack ?? ''}` : String(e) });
    } finally {
      this.running = false;
    }
  }

  private async carryOut(m: ToHost): Promise<unknown> {
    const host = this.host;
    switch (m.t) {
      case 'settle':
        host.settle();
        return null;
      case 'input':
        return host.input(m.accountId, m.input, m.stampTick);
      case 'pass':
        await host.runAwaited({ upMs: this.time.upMs() });
        return this.lines();
      case 'lines':
        return this.lines();
      case 'emigrate':
        return host.emigrate(m.islandId);
      case 'immigrate': {
        const h = host.immigrate(m.island);
        return { islandId: h.id, clockId: h.clockId, tick: h.island.tick, hash: h.island.hash(), members: h.island.members.map((x) => x.vessel.id), behind: h.behind } satisfies HostLine;
      }
      case 'checkpoint':
        return host.checkpointAll();
      case 'stats':
        return { exchanges: this.mirror.count.exchanges, local: [...this.mirror.count.local], callUs: this.callUs.splice(0), sleeps: this.duplex.count.sleeps } satisfies HostStats;
    }
  }
}
