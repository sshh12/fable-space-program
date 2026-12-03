/**
 * What a session of one pilot states beside the session contract (`LocalSession`): the account id of its
 * pilot and the counters its diagnostics give tests and tools.
 */

export interface SessionStats {
  steps: number;
  railsAdvances: number;
  patchRefreshes: number;
  terrainRequests: number;
  /** Times warp was clamped to 1x because final terrain data was missing below 300 m. */
  terrainWarpClamps: number;
  /**
   * Vessel steps of the session's islands by path (`IslandCounters`): RK4 free flight; the sub-stepped path
   * with the vessel's own ground or water probe near (where v1 took it); the sub-stepped path WITHOUT one (a
   * pair in the contact regime: never, while no pair hook is installed).
   */
  freeSteps: number;
  probeSubsteps: number;
  pairSubsteps: number;
}

/** The one pilot of an in-process session, as the island knows the seat. */
export const PILOT_ACCOUNT = 'local';
