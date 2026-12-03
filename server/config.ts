/**
 * The settings of the server roles, read once from the environment (docs/ARCHITECTURE.md 16.2: every limit of a
 * stage is a variable). A setting that has no safe default is asked for by name: a role that would have to
 * guess refuses to start.
 */
import { DEFAULT_CHECKPOINT_CADENCE, type CheckpointCadence } from '@/core/contracts/universe';
import { trustedProxiesOf, type TrustedProxy } from './address';

export type Env = Record<string, string | undefined>;

export interface ServerSettings {
  databaseUrl: string;
  /** The lobby's schema (15.2: one schema per lobby). */
  schema: string;
  /** The rule set of the lobby by its id in the library, or the path of a rules document of a rehearsal (completed against the defaults). */
  rules: string;
  rulesFile: string | null;
  /** The lobby's epoch: the live tick at first start (5.2). Read only when the store is empty. */
  epochTick: number;
  defsDir: string;
  tilesDir: string;
  /** The decoded-tile store's cap, bytes (10.5: 256 MB at stage 0). */
  tileStoreBytes: number;
  /**
   * A port of its own for the gateway, only where it is stated (`GATE_PORT`): the gateway accepts sockets on the
   * process's one port through the entry's upgrade hook (16.1), and on this one as well when it is set.
   */
  gatePort: number | null;
  host: string;
  /** The writer's transaction interval, ms (15.3). */
  batchMs: number;
  /**
   * THE CLOCKS NEVER RUN FAR AHEAD OF WHAT IS DURABLE (the lead's decision on review 1, finding 1): how long the
   * oldest batch handed to the writer may stay unwritten before every clock is frozen, ms (500: one batch in
   * flight and one being made). A writer that waits is then a freeze the pilots are told of, never a loss.
   */
  durableBoundMs: number;
  /** How long a `DROP` of the retention rule may wait for its lock before it is given up until the next sweep, ms (200: under the bound above). */
  retentionLockTimeoutMs: number;
  /** The lease's renewal interval, ms (6.2: one UPDATE every 5 s). */
  leaseRenewMs: number;
  /** How often a role in standby asks for the lease, ms. */
  standbyPollMs: number;
  /** How often what the gateway holds for a shard is sent, ms (a quarter of a control tick by default). */
  linkFlushMs: number;
  cadence: CheckpointCadence;
  /** Seconds between the heartbeat batches of a universe in which nothing flies (6.2: with the metrics sample, every 30 s). */
  idleHeartbeatS: number;
  /**
   * THE IDLE STATE (6.2). `idleLevel`: WARM keeps the worker isolate and the launch bodies' pyramids; LIGHT also
   * ends the isolate (the process holds the lease and its sockets, and starts an isolate from the store for the
   * first socket or the directory's earliest timer). `idleReleaseS`: how long nothing must fly, nobody be
   * connected and no vessel be on a clock before the residencies are let go (ten minutes). `readyAheadS`: how long
   * before the directory's earliest timer the ground (and at the light level the isolate) is back.
   */
  idleLevel: 'warm' | 'light';
  idleReleaseS: number;
  readyAheadS: number;
  /** The trailing lane's batch, ticks (6.2; server/shard/lanes.ts): it comes into play only where the lobby's rules state a `lagCap` above 0, which no rule set of the library does. */
  trailingBatchTicks: number;
  /** The operator's token for /ops and the metrics (absent: both answer 404). */
  opsToken: string | null;
  /** THE OPERATOR SWITCH (16.2, 28.7): bulk provisioning, the fault commands and a lifted admission cap. On for rehearsal environments and the local stack only. */
  operatorSwitch: boolean;
  /** Accounts one address may create in an hour, and recovery codes it may try (26); days between two renames (25). */
  accountsPerAddressHour: number;
  recoverPerAddressHour: number;
  /** The slow hash of a recovery code as a bounded resource (review 1, finding 4): how many run at once and how many more may wait; beyond, 429. */
  slowHashesAtOnce: number;
  slowHashesWaiting: number;
  /**
   * WHO MAY NAME A CLIENT'S ADDRESS (`TRUSTED_PROXIES`; server/address.ts): the peers whose forwarding header is
   * believed. Default: none, every limit is counted on the socket's own address. What Railway's edge sends, and
   * from where, is unverified: deploy-loadtest's to establish, and this is then a variable of the deployment.
   */
  trustedProxies: TrustedProxy[];
  renameDays: number;
  /**
   * THE ADMISSION CAP (16.2: 20 at stage 0): sessions beyond it are refused `full`. Null: LIFTED, which only the
   * operator switch allows (a rehearsal's compute ramps): a role told `ADMISSION_CAP=off` with the switch off
   * refuses to start.
   */
  admissionCap: number | null;
  /** What `live.json` says of this lobby beyond what its directory knows. */
  lobbyName: string;
  lobbyRegion: string;
  /**
   * THE PUBLISHER (13.1, 29.2): `pollAfterS` and its maximum, s; the request budget a second and the multiple of it
   * beyond which an anonymous request is refused; the daily byte budget of anonymous requests for the public
   * documents and of the anonymous API routes (16.2: 2 GB and 1 GB at stage 0), and what one address may draw
   * of each in a window.
   */
  pub: { pollS: number; pollMaxS: number; requestBudget: number; refuseFactor: number; cacheMs: number; bytesPerDay: number; perAddressBytes: number; perAddressWindowS: number; tokenRequestsPerS: number; tokenBurst: number };
  api: { bytesPerDay: number; perAddressBytes: number; perAddressWindowS: number; tokenRequestsPerS: number; tokenBurst: number };
  /** THE LIST PRICES of the cost lines (ARCHITECTURE 30): dollars per vCPU-month, per GB-month of memory and per GB of egress; the hours of a month (29.2: 730). */
  prices: { vcpuMonth: number; gbMonth: number; egressGb: number; monthHours: number };
  /** The name this process's usage is written under in `usage_hour` (one row per hour and service). */
  service: string;
}

function need(env: Env, key: string): string {
  const v = env[key];
  if (v === undefined || v === '') throw new Error(`${key} is needed`);
  return v;
}

function numberOf(env: Env, key: string, fallback: number): number {
  const v = env[key];
  if (v === undefined || v === '') return fallback;
  const n = Number(v);
  if (!Number.isFinite(n)) throw new Error(`${key} must be a number, not "${v}"`);
  return n;
}

function idleLevelOf(env: Env): 'warm' | 'light' {
  const v = env.IDLE_LEVEL ?? 'warm';
  if (v !== 'warm' && v !== 'light') throw new Error(`IDLE_LEVEL must be warm or light, not "${v}"`);
  return v;
}

/** `ADMISSION_CAP`: a whole number of sessions (20 by default), or `off` for none, which needs the operator switch. */
function admissionCapOf(env: Env): number | null {
  const v = env.ADMISSION_CAP;
  if (v === 'off') {
    if (env.OPERATOR_SWITCH !== 'on') throw new Error('ADMISSION_CAP=off lifts the admission cap: only a rehearsal environment with OPERATOR_SWITCH=on may (ARCHITECTURE 16.2, 26)');
    return null;
  }
  const n = numberOf(env, 'ADMISSION_CAP', 20);
  if (!Number.isInteger(n) || n < 1) throw new Error(`ADMISSION_CAP must be a whole number of sessions or "off", not "${v}"`);
  return n;
}

export function settingsFromEnv(env: Env): ServerSettings {
  const epoch = Number(need(env, 'LOBBY_EPOCH_TICK'));
  if (!Number.isSafeInteger(epoch) || epoch < 0) throw new Error(`LOBBY_EPOCH_TICK must be a whole tick, not "${env.LOBBY_EPOCH_TICK}"`);
  return {
    databaseUrl: need(env, 'DATABASE_URL'),
    schema: env.LOBBY_SCHEMA ?? 'lobby',
    rules: env.RULES ?? 'default',
    rulesFile: env.RULES_FILE ?? null,
    epochTick: epoch,
    defsDir: env.DEFS_DIR ?? 'data/defs',
    tilesDir: env.TILES_DIR ?? 'data/tiles',
    tileStoreBytes: numberOf(env, 'TILE_STORE_MB', 256) * 1024 * 1024,
    gatePort: env.GATE_PORT === undefined || env.GATE_PORT === '' ? null : numberOf(env, 'GATE_PORT', 0),
    host: env.HOST ?? '0.0.0.0',
    batchMs: numberOf(env, 'BATCH_MS', 250),
    durableBoundMs: numberOf(env, 'DURABLE_BOUND_MS', 500),
    retentionLockTimeoutMs: numberOf(env, 'RETENTION_LOCK_TIMEOUT_MS', 200),
    leaseRenewMs: numberOf(env, 'LEASE_RENEW_MS', 5000),
    standbyPollMs: numberOf(env, 'STANDBY_POLL_MS', 1000),
    linkFlushMs: numberOf(env, 'LINK_FLUSH_MS', 8),
    cadence: { ...DEFAULT_CHECKPOINT_CADENCE },
    idleHeartbeatS: numberOf(env, 'IDLE_HEARTBEAT_S', 30),
    idleLevel: idleLevelOf(env),
    idleReleaseS: numberOf(env, 'IDLE_RELEASE_S', 600),
    readyAheadS: numberOf(env, 'IDLE_READY_AHEAD_S', 60),
    trailingBatchTicks: numberOf(env, 'TRAILING_BATCH_TICKS', 30),
    opsToken: env.OPS_TOKEN ?? null,
    operatorSwitch: env.OPERATOR_SWITCH === 'on',
    accountsPerAddressHour: numberOf(env, 'ACCOUNTS_PER_ADDRESS_HOUR', 5),
    recoverPerAddressHour: numberOf(env, 'RECOVER_PER_ADDRESS_HOUR', 10),
    slowHashesAtOnce: numberOf(env, 'SLOW_HASHES_AT_ONCE', 2),
    slowHashesWaiting: numberOf(env, 'SLOW_HASHES_WAITING', 8),
    trustedProxies: trustedProxiesOf(env.TRUSTED_PROXIES),
    renameDays: numberOf(env, 'RENAME_DAYS', 30),
    admissionCap: admissionCapOf(env),
    lobbyName: env.LOBBY_NAME ?? 'Public',
    lobbyRegion: env.LOBBY_REGION ?? 'local',
    pub: {
      pollS: numberOf(env, 'PUB_POLL_S', 4),
      pollMaxS: numberOf(env, 'PUB_POLL_MAX_S', 30),
      requestBudget: numberOf(env, 'PUB_REQUESTS_PER_S', 50),
      refuseFactor: numberOf(env, 'PUB_REFUSE_FACTOR', 4),
      cacheMs: numberOf(env, 'PUB_CACHE_MS', 1000),
      bytesPerDay: numberOf(env, 'PUB_BYTES_PER_DAY', 2e9),
      perAddressBytes: numberOf(env, 'PUB_PER_ADDRESS_BYTES', 20e6),
      perAddressWindowS: numberOf(env, 'PUB_PER_ADDRESS_WINDOW_S', 600),
      tokenRequestsPerS: numberOf(env, 'PUB_TOKEN_REQUESTS_PER_S', 5),
      tokenBurst: numberOf(env, 'PUB_TOKEN_BURST', 20),
    },
    api: {
      bytesPerDay: numberOf(env, 'API_BYTES_PER_DAY', 1e9),
      perAddressBytes: numberOf(env, 'API_PER_ADDRESS_BYTES', 2e6),
      perAddressWindowS: numberOf(env, 'API_PER_ADDRESS_WINDOW_S', 600),
      tokenRequestsPerS: numberOf(env, 'API_TOKEN_REQUESTS_PER_S', 2),
      tokenBurst: numberOf(env, 'API_TOKEN_BURST', 10),
    },
    prices: { vcpuMonth: numberOf(env, 'PRICE_VCPU_MONTH', 20), gbMonth: numberOf(env, 'PRICE_GB_MONTH', 10), egressGb: numberOf(env, 'PRICE_EGRESS_GB', 0.05), monthHours: numberOf(env, 'PRICE_MONTH_HOURS', 730) },
    service: env.USAGE_SERVICE ?? 'game',
  };
}
