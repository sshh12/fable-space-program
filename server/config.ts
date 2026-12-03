/**
 * The settings of the server roles, read once from the environment (docs/ARCHITECTURE.md 16.2: every limit of a
 * stage is a variable). A setting that has no safe default is asked for by name: a role that would have to
 * guess refuses to start.
 */
import { DEFAULT_CHECKPOINT_CADENCE, type CheckpointCadence } from '@/core/contracts/universe';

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
  /** The operator's token for /ops and the metrics (absent: both answer 404). */
  opsToken: string | null;
  /** THE OPERATOR SWITCH (16.2, 28.7): bulk provisioning, the fault commands and a lifted admission cap. On for rehearsal environments and the local stack only. */
  operatorSwitch: boolean;
  /** Accounts one address may create in an hour (26). */
  accountsPerAddressHour: number;
  /**
   * The near tier and the relevant set as a session is sent them (14; `NEAR_REACH_M` 300 km, `NEAR_BAND_M` 20 km,
   * `NEAR_WARM_TAU_S` 60 s, `NEAR_PERIOD_MS` 100, `NEAR_FAR_PERIOD_MS` 500, `RELEVANT_DISTANCE_M` 2,000 km).
   * Settings until the rules hold the tier's numbers (request lead-15, item 3).
   */
  near: { reachM: number; bandM: number; warmTauS: number; nearPeriodMs: number; farPeriodMs: number; relevantDistanceM: number };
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
    leaseRenewMs: numberOf(env, 'LEASE_RENEW_MS', 5000),
    standbyPollMs: numberOf(env, 'STANDBY_POLL_MS', 1000),
    linkFlushMs: numberOf(env, 'LINK_FLUSH_MS', 8),
    cadence: { ...DEFAULT_CHECKPOINT_CADENCE },
    idleHeartbeatS: numberOf(env, 'IDLE_HEARTBEAT_S', 30),
    idleLevel: idleLevelOf(env),
    idleReleaseS: numberOf(env, 'IDLE_RELEASE_S', 600),
    readyAheadS: numberOf(env, 'IDLE_READY_AHEAD_S', 60),
    opsToken: env.OPS_TOKEN ?? null,
    operatorSwitch: env.OPERATOR_SWITCH === 'on',
    accountsPerAddressHour: numberOf(env, 'ACCOUNTS_PER_ADDRESS_HOUR', 5),
    near: {
      reachM: numberOf(env, 'NEAR_REACH_M', 300_000),
      bandM: numberOf(env, 'NEAR_BAND_M', 20_000),
      warmTauS: numberOf(env, 'NEAR_WARM_TAU_S', 60),
      nearPeriodMs: numberOf(env, 'NEAR_PERIOD_MS', 100),
      farPeriodMs: numberOf(env, 'NEAR_FAR_PERIOD_MS', 500),
      relevantDistanceM: numberOf(env, 'RELEVANT_DISTANCE_M', 2_000_000),
    },
  };
}
