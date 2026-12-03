/**
 * ROLES=game: THE COMBINED SERVER PROCESS (docs/ARCHITECTURE.md 16.1, 16.2: stages 0 and 1). On its main thread
 * the gateway, the directory role (the lease, the single batch writer, the read of a restart) and the API's
 * first routes; its shard is a worker isolate started when the process holds the lease.
 *
 *   start     the start check (15.2); then STANDBY: healthy, the gateway refuses with `standby`, nothing is
 *             read or written. It asks for the lease every second.
 *   lease     the advisory lock taken: migrations, the token, the store read, the isolate started with what
 *             the store held (the restore), and ACTIVE when the isolate says `ready`.
 *   drain     (SIGTERM through the program entry, or the stack's stop message) the gateway refuses new sockets,
 *             the shard freezes every clock at a tick boundary and checkpoints every island, the last batch is
 *             made durable, the sessions are told and closed, the lease is released. The freeze is logged.
 *   recover   the lease session is gone or a batch could not be written (Postgres restarted under the live
 *             directory, 15.4): every clock freezes, the batches are kept, the lease is taken again with the
 *             next token, the kept batches are written once, the clocks run on (`recover`, below).
 *   fault     the isolate ends or says `fatal`, or the lease's token moves: the process exits WITHOUT draining
 *             (the platform's restart policy starts it again, and it recovers from the store: the
 *             whole-universe crash of 15.4). The recovery of a dead isolate inside the process is not built
 *             yet (docs/handoff/server-persistence.md).
 *
 * Routes: POST /api/account (a new account with its device key), GET /ops.json and the operator's fault
 * command behind the operator's token and switch. server/ imports nothing of deploy/: what the entry hands a
 * role is typed here by its shape.
 */
import { randomBytes } from 'node:crypto';
import http from 'node:http';
import type { Duplex } from 'node:stream';
import type pg from 'pg';
import { WebSocketServer } from 'ws';
import { DEFAULT_UNIVERSE_RULES, type UniverseRules } from '@/core/contracts/net';
import { WS_SERVER_OPTIONS } from '@/net';
import { settingsFromEnv, type Env } from '../config';
import { Lease } from '../db/lease';
import { Db } from '../db/pool';
import { migrate, startCheck } from '../db/schema';
import { LeaseLost, PgStore } from '../db/store';
import { Gateway } from '../gate/gateway';
import { Meter } from '../meter';
import { Accounts } from '../gate/identity';
import type { FromShard, IslandLine, ShardMetrics } from '../link/messages';
import { ShardHost } from '../shard/host';

interface LoggerLike {
  info(event: string, fields?: Record<string, unknown>): void;
  warn(event: string, fields?: Record<string, unknown>): void;
  error(event: string, fields?: Record<string, unknown>): void;
}

/** What the program entry hands a role (the shape of its `RoleContext`). */
export interface RoleContextLike {
  name: string;
  env: Env;
  log: LoggerLike;
  egress: { record(route: string, bytes: number, address?: string): void };
  build: { buildId: string; commit: string | null };
  http: {
    add(handler: (req: http.IncomingMessage, res: http.ServerResponse) => boolean | Promise<boolean>, options?: { metered?: (path: string) => boolean }): void;
    /** One handler for upgrade requests (a WebSocket) on a path of the process's one port. */
    upgrade?(path: string, handler: (req: http.IncomingMessage, socket: Duplex, head: Buffer) => void): void;
    port: number | null;
  };
}

export interface RoleHandleLike {
  health(): { ok: boolean; detail?: Record<string, unknown> };
  drain(reason: string, deadlineMs: number): Promise<void>;
}

type State = 'standby' | 'starting' | 'active' | 'recovering' | 'draining' | 'stopped';

function send(res: http.ServerResponse, status: number, body: unknown): true {
  const b = Buffer.from(JSON.stringify(body));
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Content-Length': String(b.length), 'Cache-Control': 'no-store', 'Access-Control-Allow-Origin': '*' });
  res.end(b);
  return true;
}

async function readJson(req: http.IncomingMessage, maxBytes: number): Promise<unknown> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of req as AsyncIterable<Buffer>) {
    size += chunk.length;
    if (size > maxBytes) throw new Error('the request body is too large');
    chunks.push(chunk);
  }
  return JSON.parse(Buffer.concat(chunks).toString('utf8'));
}

const addressOf = (req: http.IncomingMessage): string => String(req.headers['x-real-ip'] ?? req.socket.remoteAddress ?? 'unknown');

const gameRole = {
  kind: 'service' as const,
  async start(ctx: RoleContextLike): Promise<RoleHandleLike> {
    const settings = settingsFromEnv(ctx.env);
    const instance = randomBytes(4).toString('hex');
    const log = ctx.log;
    const startedAt = Date.now();
    let state: State = 'standby';
    let rules: UniverseRules = DEFAULT_UNIVERSE_RULES;
    let codec = { vessel: 0, island: 0, defsHash: '' };
    let gateway: Gateway | null = null;
    let metrics: ShardMetrics | null = null;
    let ready: Extract<FromShard, { t: 'ready' }> | null = null;
    let frozen: Extract<FromShard, { t: 'frozen' }> | null = null;
    let lastDrain: Record<string, unknown> | null = null;
    let droppedAfterFreeze = 0;
    const up = { ms: 0, at: performance.now(), runs: false };
    // THE MAIN THREAD'S TIME (16.1: its utilisation is the trigger for stage 2), and what of it the writer, the
    // gateway and the link's containers take: sampled every five seconds, the last minute stated on /ops.json.
    const meter = new Meter();
    const meterTimer = setInterval(() => meter.sample(), 5000);
    meterTimer.unref();
    const asks = new Map<number, (data: unknown) => void>();
    let nextAsk = 1;
    let onFrozen: (() => void) | null = null;
    let pollTimer: ReturnType<typeof setTimeout> | null = null;
    let renewTimer: ReturnType<typeof setInterval> | null = null;
    let flushTimer: ReturnType<typeof setTimeout> | null = null;
    let sweepTimer: ReturnType<typeof setInterval> | null = null;

    /** The process cannot go on as the writer of this lobby: it ends without draining, and what restarts it recovers from the store. */
    const die = (why: string, fields: Record<string, unknown> = {}): void => {
      if (state === 'stopped' || state === 'draining') return;
      state = 'stopped';
      log.error('fault-exit', { why, ...fields });
      setTimeout(() => process.exit(1), 50);
    };

    const db = new Db({
      url: settings.databaseUrl,
      schema: settings.schema,
      appName: `${ctx.name}-${instance}`,
      onLost: (purpose, error) => {
        log.warn('db-connection-lost', { purpose, error: error?.message ?? null, state });
        if (purpose !== 'lease') return;
        // The lease session is gone and the advisory lock with it (a Postgres restart, 15.4).
        if (state === 'active') recover('the lease session is gone');
        else if (state === 'starting') die('the lease session was lost during the start');
      },
    });
    const lease = new Lease({ db, name: 'directory', holder: `${ctx.build.buildId}/${instance}`, onLost: (reason) => die(`the lease is lost (${reason})`) });

    /**
     * POSTGRES RESTARTED UNDER THE LIVE DIRECTORY (15.4). The lease session is gone, or a batch could not be
     * written: every clock freezes at the next tick boundary (the shard's `freeze: recovering`: up-time stands),
     * the clients are told `recovering`, the unwritten batches are KEPT (the store is paused; what the frozen
     * universe still decides is kept behind them), and the database is asked again with a backoff of at most one
     * second: the advisory lock, then the token, moved up by one ONLY IF THE ROW STILL HOLDS THIS PROCESS'S (no
     * other holder wrote in between: a row that holds another ends this process), then the kept batches, each
     * written exactly once (`PgStore.recover` passes over a transaction the database carried out and could not
     * answer), and the clocks run again from the tick they froze at. Nothing is rolled back.
     */
    let recovery: { why: string; t0: number; wallAt: number; attempts: number; writeFailures: number; expect: bigint | null; kept: number } | null = null;
    let lastRecovery: Record<string, unknown> | null = null;
    let recoveries = 0;
    let recoverTimer: ReturnType<typeof setTimeout> | null = null;
    function recover(why: string): void {
      if (state !== 'active') return;
      state = 'recovering';
      const expect = lease.sessionLost();
      store.pause();
      db.connectTimeoutMs = 1000;
      recovery = { why, t0: performance.now(), wallAt: Date.now(), attempts: 0, writeFailures: 0, expect, kept: store.stats.waiting };
      shard.send({ t: 'freeze', reason: 'recovering' }, true);
      gateway?.notice({ type: 'notice', kind: 'recovering', text: 'The server lost its database for a moment: every flight is held where it is and goes on from there.', untilUpMs: null });
      log.warn('recovering', { why, token: expect?.toString() ?? null, batchesKept: recovery.kept });
      void recoverAttempt();
    }
    async function recoverAttempt(): Promise<void> {
      recoverTimer = null;
      const r = recovery;
      if (state !== 'recovering' || !r) return;
      r.attempts++;
      try {
        if (!(await lease.tryLock())) return die('another directory holds the lease after the database came back');
        const got = await lease.takeToken(r.expect);
        if (!got.held) return die(`the lease's token moved while the database was away (${got.reason}): another directory wrote`);
        // (A later attempt of this recovery expects the token this one took.)
        r.expect = got.token;
        const already = await store.recover();
        const kept = store.stats.waiting;
        store.resume();
        await store.flushNow();
        if (store.stats.paused) {
          // (The database answers and holds this process's token, and the batches still cannot be written: not an
          // outage. Three such attempts end the process: it recovers from the store, as after any fault.)
          if (++r.writeFailures >= 3) return die('the kept batches could not be written with the lease held again');
          throw new Error('the kept batches could not be written');
        }
        if (state !== 'recovering') return;
        shard.send({ t: 'thaw' }, true);
        setUp(upNow(), true);
        state = 'active';
        db.connectTimeoutMs = 5000;
        recoveries++;
        lastRecovery = { why: r.why, at: new Date(r.wallAt).toISOString(), freezeMs: performance.now() - r.t0, attempts: r.attempts, token: got.token.toString(), previous: got.previous?.toString() ?? null, batchesKeptAtTheLoss: r.kept, batchesWrittenAfter: kept, batchesTheDatabaseAlreadyHeld: already, durableSeq: store.durableSeq, frozenLiveTick: frozen?.liveTick ?? null, frozenIslands: frozen?.islands.map((i) => ({ id: i.islandId, tick: i.tick, hash: i.hash })) ?? [] };
        recovery = null;
        // (The freeze of this recovery is over: a drain's own `frozen` is the next one.)
        frozen = null;
        log.info('recovered', lastRecovery);
        gateway?.notice({ type: 'notice', kind: 'info', text: 'The server has its database back: every flight goes on from where it was held.', untilUpMs: null });
      } catch (e) {
        if (state !== 'recovering') return;
        if (e instanceof LeaseLost) return die('the lease moved under the writer during the recovery', { error: e.message });
        if (r.attempts === 1 || r.attempts % 10 === 0) log.warn('recover-retry', { attempts: r.attempts, error: (e as Error).message });
        // (At most half a second between two attempts, and an attempt gives up after one: the freeze outlasts the database's restart by under two seconds.)
        recoverTimer = setTimeout(() => void recoverAttempt(), Math.min(500, 100 * 2 ** Math.min(r.attempts - 1, 3)));
      }
    }
    const store = new PgStore({
      db,
      leaseName: 'directory',
      token: () => lease.token,
      intervalMs: settings.batchMs,
      codec: () => codec,
      wallMs: () => Date.now(),
      onDurable: (seq) => shard.send({ t: 'durable', seq }, true),
      timed: (ms) => meter.add('writer', ms),
      onFault: (e) => {
        // The token moved: another directory is the writer, and this process ends. Anything else is the database
        // gone or a transaction it could not carry out: the batches are kept and the recovery writes them once.
        if (e instanceof LeaseLost) {
          if (state !== 'recovering') die('the lease moved under the writer', { error: e.message });
          return;
        }
        log.warn('writer-fault', { error: e.message, state });
        if (state === 'active') recover('a batch could not be written');
        else if (state !== 'recovering') die('the batch writer failed', { error: e.message });
      },
    });
    /** A write of the directory outside the universe's batches (an account): fenced like a batch, and it moves the dump's marker. */
    const write = async (fn: (c: pg.Client) => Promise<void>): Promise<void> => {
      const token = lease.token;
      if (token === null) throw new Error('standby: this process does not hold the lease');
      await db.use('spare', async (c) => {
        await c.query('begin');
        try {
          const row = (await c.query<{ token: string }>('select token from lease where name = $1 for share', ['directory'])).rows[0];
          if (!row || BigInt(row.token) !== token) throw new LeaseLost(token.toString(), row?.token ?? null);
          await fn(c);
          await c.query(`update meta set value = value + 1 where key = 'change_seq'`);
          await c.query('commit');
        } catch (e) {
          await c.query('rollback').catch(() => undefined);
          throw e;
        }
      });
    };
    const accounts = new Accounts(db, write, settings.accountsPerAddressHour);

    const shard = new ShardHost({
      init: { name: ctx.name, defsDir: settings.defsDir, tilesDir: settings.tilesDir, tileStoreBytes: settings.tileStoreBytes, rules: settings.rules, rulesFile: settings.rulesFile, epochTick: settings.epochTick, cadence: settings.cadence, idleHeartbeatS: settings.idleHeartbeatS, idleReleaseS: settings.idleReleaseS, readyAheadS: settings.readyAheadS, near: settings.near },
      flushMs: settings.linkFlushMs,
      heapLimitMb: Number(ctx.env.ISOLATE_HEAP_MB ?? 1024),
      onMessage: (m) => fromShard(m),
      onExit: (code) => {
        if (state === 'active' || state === 'starting') die('the shard isolate ended', { code });
      },
      timed: (section, ms) => meter.add(section, ms),
    });

    const upNow = (): number => (up.runs ? up.ms + (performance.now() - up.at) : up.ms);
    const setUp = (ms: number, runs: boolean): void => {
      up.ms = ms;
      up.at = performance.now();
      up.runs = runs;
    };

    function fromShard(m: FromShard): void {
      switch (m.t) {
        case 'batch':
          // After the freeze of a drain nothing more is written: what the directory decides from there (the
          // sockets this process closes are lost) is said again by the restart, to every session (15.4).
          // (The freeze's own last batch follows its `frozen` in the same link batch: it is the one that must be written.)
          if (state === 'draining' && frozen && m.batch.seq > frozen.seq) {
            droppedAfterFreeze++;
            return;
          }
          store.write(m.batch, m.inputs);
          return;
        case 'metrics':
          metrics = m.metrics;
          setUp(m.metrics.upMs, !m.metrics.frozen);
          return;
        case 'ready':
          ready = m;
          rules = m.rules;
          codec = { ...m.codec, defsHash: m.defsHash };
          setUp(m.upMs, true);
          gateway = new Gateway({
            rules,
            build: ctx.build.buildId,
            defsHash: m.defsHash,
            serverId: settings.schema,
            accounts,
            toShard: (x) => shard.send(x),
            kick,
            standby: () => state !== 'active',
            upMs: upNow,
            sent: (bytes, address) => ctx.egress.record('sockets', bytes, address),
            log: (event, fields) => log.info(event, fields),
            timed: (section, ms) => meter.add(section, ms),
          });
          state = 'active';
          log.info('active', { restored: m.restored, restoreMs: Math.round(m.restoreMs), outageMs: m.outageMs, islands: m.islands.map((i) => ({ id: i.islandId, tick: i.tick, hash: i.hash })), restoredInexact: m.restoredInexact, sinceStartMs: Date.now() - startedAt, token: lease.stats.token });
          return;
        case 'frozen':
          frozen = m;
          setUp(upNow(), false);
          onFrozen?.();
          return;
        case 'answer':
          asks.get(m.id)?.(m.data);
          asks.delete(m.id);
          return;
        case 'fatal':
          die('the shard isolate failed', { error: m.error });
          return;
        default:
          gateway?.fromShard(m);
      }
    }

    /** What the sessions accepted leaves for the shard with the next batch. */
    function kick(): void {
      if (flushTimer !== null) return;
      flushTimer = setTimeout(() => {
        flushTimer = null;
        gateway?.flushForwarded();
        shard.flush();
      }, settings.linkFlushMs);
    }

    const ask = (what: 'islands' | 'state'): Promise<unknown> =>
      new Promise((resolve, reject) => {
        const id = nextAsk++;
        const timer = setTimeout(() => {
          asks.delete(id);
          reject(new Error('the shard did not answer in 5 s'));
        }, 5000);
        asks.set(id, (data) => {
          clearTimeout(timer);
          resolve(data);
        });
        shard.send({ t: 'ask', id, what }, true);
      });

    async function acquire(): Promise<void> {
      pollTimer = null;
      if (state !== 'standby') return;
      try {
        if (!(await lease.tryLock())) {
          pollTimer = setTimeout(() => void acquire(), settings.standbyPollMs);
          return;
        }
        state = 'starting';
        const t0 = performance.now();
        const schema = await db.use('lease', (c) => migrate(c, settings.schema));
        const before = await db.use('lease', async (c) => (await c.query<{ holder: string }>('select holder from lease where name = $1', ['directory'])).rows[0]?.holder ?? null);
        const got = await lease.takeToken();
        if (!got.held) throw new Error(`the lease's token could not be taken (${got.reason})`);
        await store.open();
        const stored = await store.read();
        const inputs = stored ? await store.readSessionInputs() : [];
        const buildChanged = before !== null && before.split('/')[0] !== ctx.build.buildId;
        log.info('lease-held', { token: got.token.toString(), previous: got.previous?.toString() ?? null, schemaVersion: schema.version, migrated: schema.applied, storeSeq: stored?.seq ?? 0, vessels: stored?.vessels.size ?? 0, islands: stored?.islands.size ?? 0, buildChanged, readMs: Math.round(performance.now() - t0) });
        shard.start();
        shard.send({ t: 'start', stored, buildChanged, inputs }, true);
        renewTimer = setInterval(() => {
          lease.renew().catch((e: unknown) => log.warn('lease-renew-failed', { error: (e as Error).message }));
        }, settings.leaseRenewMs);
        renewTimer.unref();
        // The retention rule, once a minute while anything was written since the last look (an idle universe drops nothing new).
        let lastTx = -1;
        sweepTimer = setInterval(() => {
          if (state !== 'active' || store.stats.transactions === lastTx) return;
          lastTx = store.stats.transactions;
          store.dropExpired().then(
            (dropped) => dropped.length > 0 && log.info('partitions-dropped', { dropped }),
            (e: unknown) => log.warn('retention-failed', { error: (e as Error).message }),
          );
        }, 60_000);
        sweepTimer.unref();
      } catch (e) {
        die('the lease was taken and the start failed', { error: (e as Error).message });
      }
    }

    // The start check, before anything else: a database of another encoding or locale provider is refused (15.2).
    const facts = await db.use('lease', (c) => startCheck(c));
    log.info('db-checked', { ...facts });

    // THE GATEWAY ACCEPTS SOCKETS ON THE PROCESS'S ONE PORT (16.1), at its root path, through the entry's upgrade
    // hook; and on a port of its own as well where `GATE_PORT` states one.
    const wss = new WebSocketServer({ noServer: true, ...WS_SERVER_OPTIONS });
    const standbyGate = new Gateway({ rules: DEFAULT_UNIVERSE_RULES, build: ctx.build.buildId, defsHash: '', serverId: settings.schema, accounts, toShard: () => undefined, kick: () => undefined, standby: () => true, upMs: () => 0, sent: (bytes, address) => ctx.egress.record('sockets', bytes, address), log: (event, fields) => log.info(event, fields) });
    const upgrade = (req: http.IncomingMessage, socket: Duplex, head: Buffer): void => {
      wss.handleUpgrade(req, socket, head, (ws) => (state === 'active' && gateway ? gateway : standbyGate).accept(ws, addressOf(req)));
    };
    if (ctx.http.upgrade) ctx.http.upgrade('/', upgrade);
    else if (settings.gatePort === null) throw new Error('the gateway has nowhere to accept sockets: the entry\'s router has no upgrade hook and GATE_PORT is not set');
    let wsServer: http.Server | null = null;
    if (settings.gatePort !== null) {
      const own = http.createServer((_req, res) => {
        res.writeHead(426, { 'Content-Length': '0', Connection: 'close' }).end();
      });
      own.on('upgrade', upgrade);
      await new Promise<void>((resolve, reject) => {
        own.once('error', reject);
        own.listen(settings.gatePort!, settings.host, resolve);
      });
      wsServer = own;
    }

    ctx.http.add(async (req, res) => {
      const p = (req.url ?? '/').split('?')[0]!;
      if (p === '/api/account' && req.method === 'POST') {
        if (state !== 'active') return send(res, 503, { error: 'standby' });
        let body: { callsign?: unknown; publicKey?: unknown };
        try {
          body = (await readJson(req, 4096)) as typeof body;
        } catch {
          return send(res, 400, { error: 'The request is not JSON' });
        }
        if (typeof body.callsign !== 'string' || typeof body.publicKey !== 'string') return send(res, 400, { error: 'callsign and publicKey (base64) are needed' });
        const r = await accounts.create(body.callsign, new Uint8Array(Buffer.from(body.publicKey, 'base64')), addressOf(req), Date.now());
        return r.ok ? send(res, 201, { accountId: r.accountId, callsign: r.callsign }) : send(res, r.status, { error: r.reason });
      }
      if (p === '/ops.json' || p.startsWith('/ops/')) {
        if (!settings.opsToken || req.headers['x-ops-token'] !== settings.opsToken) {
          res.writeHead(404, { 'Content-Length': '0', 'Cache-Control': 'no-store' }).end();
          return true;
        }
        if (p === '/ops.json') {
          let islands: IslandLine[] | null = null;
          let universe: unknown = null;
          if (state === 'active' || state === 'recovering') {
            try {
              universe = await ask('state');
              islands = (universe as { islands: IslandLine[] }).islands;
            } catch (e) {
              universe = { error: (e as Error).message };
            }
          }
          const commit = store.stats.commitMs.slice().sort((a, b) => a - b);
          const mem = process.memoryUsage();
          return send(res, 200, {
            role: ctx.name,
            instance,
            build: ctx.build.buildId,
            state,
            rules: ready ? { id: rules.id, version: rules.version } : null,
            defsHash: codec.defsHash,
            uptimeS: (Date.now() - startedAt) / 1000,
            lease: lease.stats,
            connections: db.open,
            ready: ready ? { restored: ready.restored, restoreMs: ready.restoreMs, outageMs: ready.outageMs, islands: ready.islands, restoredInexact: ready.restoredInexact } : null,
            lastDrain,
            recovery: { count: recoveries, last: lastRecovery, now: recovery ? { why: recovery.why, attempts: recovery.attempts, forMs: performance.now() - recovery.t0 } : null },
            store: { ...store.stats, commitMs: undefined, durableSeq: store.durableSeq, commitP50: commit[Math.floor(commit.length / 2)] ?? null, commitP99: commit[Math.min(commit.length - 1, Math.floor(commit.length * 0.99))] ?? null },
            gateway: gateway ? { ...gateway.stats, inputs: gateway.inputs, bytesByClass: gateway.bytesByClass, bucketsKept: gateway.bucketsKept } : null,
            mainThread: { totals: meter.totals(), lastMinute: meter.rate() },
            link: shard.stats,
            shard: metrics,
            memory: { rssBytes: mem.rss, heapUsedBytes: mem.heapUsed, externalBytes: mem.external, arrayBuffersBytes: mem.arrayBuffers },
            cpu: process.cpuUsage(),
            islands,
            universe,
          });
        }
        if (p === '/ops/fault/exit' && req.method === 'POST') {
          // THE OPERATOR FAULT COMMAND (28.7): exit without draining. Refused unless the operator switch is on.
          if (!settings.operatorSwitch) return send(res, 403, { error: 'the operator switch is off' });
          log.warn('fault-command', { command: 'exit' });
          send(res, 202, { exiting: true });
          setTimeout(() => process.exit(137), 20);
          return true;
        }
        res.writeHead(404, { 'Content-Length': '0' }).end();
        return true;
      }
      return false;
    });

    void acquire();
    log.info('game-standby', { instance, gatePort: settings.gatePort, schema: settings.schema, rules: settings.rulesFile ?? settings.rules });

    return {
      health: () => ({ ok: state !== 'stopped', detail: { state } }),
      async drain(reason, deadlineMs) {
        const was = state;
        if (was === 'draining' || was === 'stopped') return;
        const t0 = performance.now();
        state = 'draining';
        if (pollTimer !== null) clearTimeout(pollTimer);
        // (A drain while the database is away: nothing can be written; the kept batches are lost with the process
        // and every island comes back at its durable tick, as after a crash.)
        if (recoverTimer !== null) clearTimeout(recoverTimer);
        clearInterval(meterTimer);
        if (renewTimer !== null) clearInterval(renewTimer);
        if (sweepTimer !== null) clearInterval(sweepTimer);
        log.info('drain-start', { reason, was, deadlineInS: (deadlineMs - Date.now()) / 1000 });
        if (was === 'active') {
          gateway?.notice({ type: 'notice', kind: 'draining', text: 'The server is restarting: your flight is held and comes back in a moment.', untilUpMs: null });
          const waited = new Promise<void>((resolve) => {
            onFrozen = resolve;
          });
          shard.send({ t: 'freeze', reason: 'drain' }, true);
          await waited;
          const tFrozen = performance.now();
          // The last batch is durable before anybody is told and before the lease is given up.
          while (store.durableSeq < frozen!.seq) {
            await store.flushNow();
            if (store.stats.paused) throw new Error('the last batch of the drain could not be written');
            // (A batch still on its way from the isolate.)
            if (store.durableSeq < frozen!.seq) await new Promise((resolve) => setTimeout(resolve, 5));
          }
          const tFlushed = performance.now();
          gateway?.endAll('drain', 'The server is restarting.');
          lastDrain = { freezeMs: tFrozen - t0, flushMs: tFlushed - tFrozen, seq: frozen!.seq, liveTick: frozen!.liveTick, islands: frozen!.islands.map((i) => ({ id: i.islandId, tick: i.tick, hash: i.hash })) };
          log.info('drain-frozen', lastDrain);
        }
        store.stop();
        await lease.release().catch((e: unknown) => log.warn('lease-release-failed', { error: (e as Error).message }));
        await shard.terminate();
        await new Promise<void>((resolve) => {
          for (const c of wss.clients) c.terminate();
          wss.close(() => (wsServer ? wsServer.close(() => resolve()) : resolve()));
        });
        await db.close();
        state = 'stopped';
        log.info('drain-done', { ms: Math.round(performance.now() - t0), batchesAfterTheFreeze: droppedAfterFreeze });
      },
    };
  },
};

export default gameRole;
