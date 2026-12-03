/**
 * THE WORLD OF THE CLIENT'S SUITES: one in-process server (./server.ts), any number of headless `NetSession`
 * bots, each behind the latency injector of src/net on its own loopback socket, all on one virtual clock.
 *
 * The loop (`World.run`) moves the clock from event to event: the server's executor every control tick of
 * up-time (it awaits terrain, so it is no timer), each bot's frame at 60 Hz (`advance`, then `snapshot`, as
 * the app's loop does: docs/ARCHITECTURE.md 17.2), and whatever the sockets, the injector and the session
 * machines scheduled between. Nothing reads a real clock: a run is a function of its seeds.
 *
 * What a bot records of its flight is what the acceptance asks of the client:
 *   - WHAT IT DREW AGAINST THE SERVER'S STATE AT THE SAME TICK: at every frame the state of every member of
 *     its replica at the predicted tick, compared, once the server has stood at that tick, with the server's
 *     state of the same vessel there (`Bot.drawn`: the largest error per tier);
 *   - the replica against the server bit for bit: the hash of the replica's island at every control tick that
 *     has left the reach of a correction, against the server's hash of that island at that tick (`Bot.hashes`);
 *   - the event stream the view emitted, the pieces drawn, and the session's own count of reversals.
 */
import type { ControlInputs, PlayerCommands } from '@/core/contracts/controls';
import type { DefLibrary } from '@/core/contracts/defs';
import { DEFAULT_UNIVERSE_RULES, TICKS_PER_SECOND, type UniverseRules } from '@/core/contracts/net';
import type { SimEvent, SimSnapshot } from '@/core/contracts/sim';
import type { TerrainProvider } from '@/core/contracts/terrain';
import { NetSession, type NetSessionOptions, type NetStats } from '@/client/net';
import { codecCopier } from '@/client/net/replica';
import { createLoopbackPair, injectTransport, ManualScheduler, roundTripProfile, type InjectedTransport, type InjectorProfile, type Transport } from '@/net';
import { tickOfInstant } from '@/sim/clock';
import { islandHash } from '@/sim/island';
import { scenarioOf } from '@/sim/island/start';
import { v3 } from '@/core/math/vec3';
import { loadLibrary } from '../../../../tools/sim/realWorld';
import { flatTerrain } from '../../../unit/session/fixtures';
import { InProcessServer } from './server';

/**
 * `NET_RING_STRIDE=<n>` in the environment of a run: every bot's session keeps one state of its ring in `n`
 * ticks (`ReplicaOptions.ringStride`), so that the flights and the zero-reversal line can be flown on another
 * ring than the session's default without an edit. Unset: the session's default. A test that sets
 * `World.botOptions` itself says what it runs on.
 */
const RING_STRIDE_OF_RUN: number | null = process.env['NET_RING_STRIDE'] ? Number(process.env['NET_RING_STRIDE']) : null;

/**
 * `NET_COPIER=codec` in the environment of a run: every bot's ring copies its island with the codec
 * (`codecCopier`: the proof's copier, what every line up to fdde4338 was flown on) and not with the island's
 * state copy, the session's default: the same lines on both show that the state copy moved nothing.
 */
const CODEC_COPIER_OF_RUN = process.env['NET_COPIER'] === 'codec';
const optionsOfRun = (): Partial<Pick<NetSessionOptions, 'ringStride' | 'copier'>> => ({
  ...(RING_STRIDE_OF_RUN !== null ? { ringStride: RING_STRIDE_OF_RUN } : {}),
  ...(CODEC_COPIER_OF_RUN ? { copier: codecCopier } : {}),
});

/** The latency profiles of the acceptance: round trips of 0, 50, 150 and 300 ms, and the same with 5 % of the sends stalling for 200 ms. */
export const PROFILE_NAMES = ['rtt0', 'rtt50', 'rtt150', 'rtt300', 'rtt150-stalls', 'rtt300-stalls'] as const;
export type ProfileName = (typeof PROFILE_NAMES)[number];

export function profileOf(name: ProfileName, seed = 1): InjectorProfile {
  const stalls = name.endsWith('-stalls') ? { stallChance: 0.05, stallMs: 200 } : {};
  const rtt = Number(/^rtt(\d+)/.exec(name)![1]);
  return roundTripProfile(rtt, { ...stalls, seed });
}

/** A scripted pilot of a bot: called at every control tick with the state at the predicted tick. */
export type BotPilot = (s: SimSnapshot, commands: PlayerCommands, session: NetSession) => ControlInputs | null;

export interface DrawnBounds {
  /** Largest position error of what was drawn against the server's state at the same tick, m, by tier; and the ticks compared. */
  ownCoasting: number;
  ownThrusting: number;
  otherCoasting: number;
  otherThrusting: number;
  compared: number;
  /** Frames whose tick the server never stood at (its island coasted over it): not compared. */
  uncompared: number;
}

export class Bot {
  readonly session: NetSession;
  readonly link: InjectedTransport[] = [];
  pilot: BotPilot | null = null;
  /** Called with every presented frame (after `advance` and `snapshot`), for a test's own record of what was drawn. */
  onFrame: ((snapshot: SimSnapshot, session: NetSession) => void) | null = null;
  /** Every event the view emitted, with the scheduler's time. */
  readonly events: { atMs: number; event: SimEvent }[] = [];
  readonly drawn: DrawnBounds = { ownCoasting: 0, ownThrusting: 0, otherCoasting: 0, otherThrusting: 0, compared: 0, uncompared: 0 };
  /** Control ticks whose hash was compared with the server's, and those that differed (with the first few). */
  readonly hashes = { compared: 0, different: 0, queued: 0, first: [] as string[] };
  /** A vessel that was drawn, vanished and was drawn again; and frames in which the pilot's vessel had MORE parts than the frame before (pieces that rejoined). */
  reappeared = 0;
  rejoined = 0;
  /** True: the tab is hidden, no frame is made (`World.run`). */
  hidden = false;
  /** When set: the real time of every frame's `advance` (the pilot's turn included) and `snapshot`, ms (the session's cost on the app's thread). */
  cost: { advance: number[]; snapshot: number[] } | null = null;
  frames = 0;
  last: SimSnapshot | null = null;
  private readonly pendingDrawn: { tick: number; id: string; r: { x: number; y: number; z: number }; own: boolean; thrusting: boolean }[] = [];
  private hashedThrough = -Infinity;
  /** The fastest rate the session's clock ran at within the last second of real time, and when it was last seen at it. */
  private fast = { rate: 1, atMs: -Infinity };
  private readonly seen = new Set<string>();
  private readonly vanished = new Set<string>();
  private lastParts = new Map<string, number>();
  nextFrameAt: number;

  constructor(
    private readonly world: World,
    readonly accountId: string,
    readonly profile: InjectorProfile,
    phaseMs: number,
    /** Keep every unit of the link with its scripted arrival (`InjectedTransport.log`: which were stalled, and until when). */
    logUnits = false,
    /** How the session finds its gateway: given the opener of a socket to a named gateway, the session's `connect` (the endpoint reader's `connector`). Default: straight to gateway 'a'. */
    connectVia: ((open: (gateway: string) => Transport) => (attempt: number, nextCandidate: boolean) => Transport) | null = null,
  ) {
    this.nextFrameAt = world.scheduler.now() + phaseMs;
    const open = (gateway: string): Transport => {
      const [a, b] = createLoopbackPair(world.scheduler);
      const injected = injectTransport(a, this.profile, world.scheduler, [], { logUnits });
      this.link.push(injected);
      world.server.accept(b, gateway);
      return injected;
    };
    this.session = new NetSession({
      defs: world.defs,
      terrain: world.clientTerrain(),
      scheduler: world.scheduler,
      connect: connectVia ? connectVia(open) : () => open('a'),
      identity: { accountId, sign: () => new Uint8Array([1, 2, 3, 4]) },
      build: world.server.build,
      defsHash: world.server.defsHash,
      rules: world.rules,
      random: seeded(hashOf(accountId)),
      countBytes: true,
      ...world.botOptions(accountId),
    });
  }

  get stats(): NetStats {
    return this.session.netStats();
  }

  /** One frame of the app's loop: `advance`, then `snapshot`. */
  async frame(): Promise<void> {
    const s = this.session;
    if (!s.replica.island) return;
    const pending = s.terrainPending();
    if (pending && !s.terrainRefusal()) await pending;
    const t0 = this.cost ? performance.now() : 0;
    s.advance(1 / 60, () => {
      if (!this.pilot) return;
      const c = this.pilot(s.peek(), s.commands, s);
      if (c) s.setControls(c);
    });
    const t1 = this.cost ? performance.now() : 0;
    const snap = s.snapshot();
    if (this.cost) {
      const t2 = performance.now();
      this.cost.advance.push(t1 - t0);
      this.cost.snapshot.push(t2 - t1);
    }
    this.last = snap;
    this.frames++;
    const now = this.world.scheduler.now();
    for (const event of snap.events) this.events.push({ atMs: now, event });
    this.onFrame?.(snap, s);
    // The pieces on screen.
    const ids = new Set<string>();
    const parts = new Map<string, number>();
    for (const v of snap.vessels) {
      ids.add(v.id);
      parts.set(v.id, v.parts.length);
      if (this.vanished.has(v.id)) {
        this.reappeared++;
        this.vanished.delete(v.id);
      }
      const before = this.lastParts.get(v.id);
      if (before !== undefined && v.parts.length > before) this.rejoined++;
      this.seen.add(v.id);
    }
    for (const id of this.seen) if (!ids.has(id)) this.vanished.add(id);
    this.lastParts = parts;
    // What was drawn, to be compared when the server has stood at that tick.
    const m = s.memberStates();
    if (m) for (const [id, st] of m.states) this.pendingDrawn.push({ tick: m.tick, id, r: st.r, own: st.own, thrusting: st.thrusting });
    this.compare(false);
  }

  /** Compare what was drawn with the server's state at the same tick, as far as the server has come; `final`: what is left is counted as uncompared. */
  compare(final: boolean): void {
    const server = this.world.server;
    const serverTick = this.serverIslandTick();
    let kept = 0;
    for (const d of this.pendingDrawn) {
      if (!final && d.tick > serverTick) {
        this.pendingDrawn[kept++] = d;
        continue;
      }
      const truth = server.poses.get(`${d.id}@${d.tick}`);
      if (!truth) {
        this.drawn.uncompared++;
        continue;
      }
      const error = v3.dist(truth.r, d.r);
      const key = d.own ? (truth.thrusting || d.thrusting ? 'ownThrusting' : 'ownCoasting') : truth.thrusting || d.thrusting ? 'otherThrusting' : 'otherCoasting';
      if (error > this.drawn[key]) this.drawn[key] = error;
      this.drawn.compared++;
    }
    this.pendingDrawn.length = kept;
    // The replica against the server, bit for bit, at the control ticks no correction can reach any more.
    const replica = this.session.replica;
    if (!replica.island || replica.islandId === null) return;
    const ticks = replica.ringTicks();
    // (Half a second of REAL time behind: what a correction can still reach. On a clock that runs faster that is more ticks.)
    const now = this.world.scheduler.now();
    const rate = this.last ? this.last.time.rate : 1;
    if (rate >= this.fast.rate || now - this.fast.atMs > 1000) this.fast = { rate: Math.max(1, rate), atMs: now };
    const settled = Math.min(serverTick, replica.tick) - (final ? 0 : (TICKS_PER_SECOND / 2) * this.fast.rate);
    for (const t of ticks) {
      // (Every state the ring holds that the server hashed: the ticks of the grid its frames are made on.)
      if (t <= this.hashedThrough || t > settled) continue;
      const theirs = server.hashes.get(`${replica.islandId}@${t}`);
      if (theirs === undefined) continue;
      this.hashedThrough = t;
      // (While an input waits in the server island's queue its bytes hold it; the replica's hold its own copy at other ticks.)
      if (server.inputQueuedAt(replica.islandId, t) || replica.ownQueuedAt(t)) {
        this.hashes.queued++;
        continue;
      }
      this.hashes.compared++;
      if (islandHash(replica.bytesAt(t)!) !== theirs) {
        this.hashes.different++;
        if (this.hashes.first.length < 5) this.hashes.first.push(`${replica.islandId}@${t}`);
      }
    }
  }

  private serverIslandTick(): number {
    const pilot = this.world.server.u.pilots.get(this.accountId);
    const hosted = pilot?.vesselId ? this.world.server.host.islandOfMember(pilot.vesselId) : null;
    return hosted ? hosted.island.tick : -Infinity;
  }

  /** The newest socket of the bot (the tests cut it or stall it). */
  get socket(): InjectedTransport {
    return this.link[this.link.length - 1]!;
  }
}

export interface WorldOptions {
  /** The scenario whose start is the lobby's epoch (its craft is not entered: `server.addScenarioCraft`). */
  scenario: string;
  rules?: UniverseRules;
  defs?: DefLibrary;
  /** The server's stream follows a session out of the island that ended its pilot's vessel (`ServerOptions.followOut`; absent: the run's setting, off by default). */
  followOut?: boolean;
}

export class World {
  readonly scheduler = new ManualScheduler(0);
  readonly server: InProcessServer;
  readonly bots: Bot[] = [];
  /** Options a test gives the session of a bot it adds (its calibration score, its planning providers, the drain), by account. */
  botOptions: (accountId: string) => Partial<Pick<NetSessionOptions, 'cpuScore' | 'planning' | 'drainUnderWatch' | 'holdForeseen' | 'renderRoot' | 'ringStride' | 'copier'>> = () => optionsOfRun();
  private nextPumpAt = 0;
  private pumps = 0;

  private constructor(
    readonly defs: DefLibrary,
    readonly rules: UniverseRules,
    scenarioId: string,
    followOut: boolean | undefined,
  ) {
    const { scenario } = scenarioOf(defs, scenarioId);
    this.server = new InProcessServer({ defs, terrain: flatTerrain(defs), scheduler: this.scheduler, epochTick: tickOfInstant(scenario.startUt, `scenarios/${scenarioId}.json: startUt`), rules, ...(followOut !== undefined ? { followOut } : {}) });
  }

  static async create(opts: WorldOptions): Promise<World> {
    const defs = opts.defs ?? (await library());
    return new World(defs, opts.rules ?? DEFAULT_UNIVERSE_RULES, opts.scenario, opts.followOut);
  }

  /** A terrain authority of a client's own (the same flat ground the server stands on). */
  clientTerrain(): TerrainProvider {
    return flatTerrain(this.defs);
  }

  /** A bot behind the injector's profile; its frames are `phaseMs` off the server's control ticks. */
  addBot(accountId: string, profile: InjectorProfile, phaseMs = 5, logUnits = false, connectVia: ConstructorParameters<typeof Bot>[5] = null): Bot {
    const bot = new Bot(this, accountId, profile, phaseMs + this.bots.length * 3, logUnits, connectVia);
    this.bots.push(bot);
    bot.session.start();
    return bot;
  }

  /** Move the clock by `seconds`: the server's executor every control tick of up-time, every bot's frame at 60 Hz. `until` ends the run early. */
  async run(seconds: number, until?: () => boolean): Promise<void> {
    const end = this.scheduler.now() + seconds * 1000;
    for (;;) {
      let next = this.nextPumpAt;
      for (const b of this.bots) if (b.nextFrameAt < next) next = b.nextFrameAt;
      if (next > end) break;
      this.scheduler.advanceTo(next);
      // (Promises of the terrain and of the session machines settle between two events.)
      await Promise.resolve();
      if (next >= this.nextPumpAt) {
        await this.server.pump();
        this.pumps++;
        this.nextPumpAt = (this.pumps * 1000) / 30;
      }
      for (const b of this.bots) {
        if (next < b.nextFrameAt) continue;
        // (A hidden tab gets no animation frame; the timers of its session go on.)
        if (!b.hidden) await b.frame();
        b.nextFrameAt += 1000 / 60;
      }
      if (until?.()) return;
    }
    this.scheduler.advanceTo(end);
  }

  /** Connect a bot and seat it in a vessel; returns when its session holds the island. */
  async seat(bot: Bot, vesselId: string, timeoutSeconds = 10): Promise<void> {
    let result: { ok: boolean; reason?: string } | null = null;
    void bot.session.universe.attach(vesselId).then((r) => (result = r.ok ? { ok: true } : { ok: false, reason: r.reason }));
    let ready = false;
    void bot.session.ready.then(() => (ready = true));
    await this.run(timeoutSeconds, () => ready || (result !== null && !result.ok));
    const r = result as { ok: boolean; reason?: string } | null;
    if (r !== null && !r.ok) throw new Error(`the bot ${bot.accountId} was not seated in ${vesselId}: ${r.reason}`);
    if (!ready) throw new Error(`the bot ${bot.accountId} holds no island ${timeoutSeconds} s after it asked for ${vesselId} (link ${bot.session.stores.link.get().state}: ${bot.session.stores.link.get().reason ?? ''})`);
  }

  /** The end of a flight: every bot's last comparisons. */
  finish(): void {
    for (const b of this.bots) b.compare(true);
  }
}

let cached: Promise<DefLibrary> | null = null;
export function library(): Promise<DefLibrary> {
  cached ??= loadLibrary();
  return cached;
}

function hashOf(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193);
  return h >>> 0;
}

/** A small seeded generator in [0, 1) (mulberry32): the reconnect jitter of a bot, the seeds of the seeded runs. */
export function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
