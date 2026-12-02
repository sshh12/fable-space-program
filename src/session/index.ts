/**
 * The in-process session (docs/ARCHITECTURE.md 7.1, "Session"; src/core/contracts/session.ts).
 *
 * `createSession(defs, scenarioId, { terrain })` is what the app loop, the pilots, the tools and the tests
 * hold: a `LocalSession`. Until `LocalSession` over the universe replaces it (MIGRATION_V2 steps 4.2 and
 * 4.3) the session IS the world orchestrator of src/sim/world, which speaks the v2 snapshot: the render
 * root at the active vessel's SOI body with a rebase when it changes, a private clock, craft blocks.
 */
import type { DefLibrary } from '@/core/contracts/defs';
import type { LocalSession } from '@/core/contracts/session';
import type { TerrainProvider } from '@/core/contracts/terrain';
import { createWorld, type CraftIdSource, type DebrisFate, type WorldStats } from '@/sim';
import { LocalUniverseSession } from './local';

export interface SessionOptions {
  /** The terrain authority the simulation collides with. */
  terrain: TerrainProvider;
  /** Where craft ids come from. Default: the local universe's seeded counter, so a session is reproducible. */
  ids?: CraftIdSource;
}

/** Read-only diagnostics of a session for tests and tools (not part of the `LocalSession` contract). */
export interface SessionDiagnostics {
  /** What became of every vessel the session removed. */
  debrisLog(): readonly DebrisFate[];
  stats(): WorldStats;
  /** Clearance between the part envelopes of two vessels on the same body, m (null when unknown ids or different bodies). */
  clearance(vesselIdA: string, vesselIdB: string): number | null;
}

export type { DebrisFate, WorldStats };
export { LocalUniverseSession, type LocalSessionOptions } from './local';

const diagnostics = new WeakMap<LocalSession, SessionDiagnostics>();

/**
 * THE GATE'S SWITCH (session-switch, MIGRATION_V2 step 4.3; tests only). While it is on, `createSession`
 * returns the session over the in-process universe, so every suite that flies on `createSession` (the
 * mission, the transfer and fleet flights, the fake session's conformance tests, the sim-world suites) can be
 * run on `LocalSession` without a line of its own changing: `tests/unit/session/onLocalSession.config.ts` is
 * a vitest configuration whose set-up file turns it on. It is off unless something turns it on, nothing in
 * `src` does, and session-switch removes it together with `createWorld`.
 */
let overTheUniverse = false;
export function sessionsOverTheUniverse(on: boolean): void {
  overTheUniverse = on;
}

/** Create the session of scenario `scenarioId` of the definition library, on the given terrain authority. */
export function createSession(defs: DefLibrary, scenarioId: string, options: SessionOptions): LocalSession {
  if (overTheUniverse) return createLocalSession(defs, scenarioId, options);
  const world = createWorld(defs, scenarioId, options.ids ? { terrain: options.terrain, ids: options.ids } : { terrain: options.terrain });
  diagnostics.set(world, world);
  return world;
}

/**
 * The session of scenario `scenarioId` as a `LocalSession` over the in-process universe of src/universe (a
 * directory, its host of islands, `rules/local.json`): what `createSession` returns once session-switch has
 * made it the default (MIGRATION_V2 step 4.3). Until then it stands beside it, with the same options, and
 * `diagnosticsOf` reads it as it reads a session of `createSession`.
 */
export function createLocalSession(defs: DefLibrary, scenarioId: string, options: SessionOptions & { renderRoot?: 'soiBody' | 'rootBody' }): LocalUniverseSession {
  const session = new LocalUniverseSession(defs, scenarioId, options);
  diagnostics.set(session, session);
  return session;
}

/** The diagnostics of a session made by `createSession` or by `createLocalSession`. */
export function diagnosticsOf(session: LocalSession): SessionDiagnostics {
  const world = diagnostics.get(session);
  if (!world) throw new Error('diagnosticsOf: not a session made by createSession');
  return world;
}
