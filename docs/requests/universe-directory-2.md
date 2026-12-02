# universe-directory-2: the scheduler's numbers of ARCHITECTURE 6.2 and 7.3 as `UniverseRules` fields

From: universe-directory (second builder), 2026-12-01. To: the lead (`src/core/contracts/net.ts`,
`DEFAULT_UNIVERSE_RULES`, `UNIVERSE_RULE_TIMERS`, data/defs/rules through `tools/sim/writeRules.ts`).

ARCHITECTURE 6.2 and 7.3 state five numbers that `UniverseRules` does not hold. PACKAGE_RULES (3) forbids a
rule value as a literal, so they are fields of `SchedulerRules` in `src/core/contracts/universe.ts` (mine)
with `DEFAULT_SCHEDULER_RULES`, and `planIslands` / `UniverseHost` take them as an argument. They belong in
the rules document, beside `time.lagCap`:

| Field asked for | Value | Where the architecture states it |
|---|---|---|
| `time.lagTauDivisor` | 20 | 6.2: `L <= min(lagCap, tau / 20)` |
| `time.lagZeroTau` | 4 s | 6.2: `L = 0 once tau <= 4 s` |
| `time.jitterControlTicks` | 2 | 6.2: "a jitter buffer of two control ticks" (the acceptance window of the real-time lane) |
| `claim.neighbourRefresh` | 10 s (clock time) | 7.3: "a neighbour list of passive vessels per attended vessel at 1-4x (refreshed every 10 s of clock time)" |
| `time.deferredSlice` | 60 s | not stated: how much of an un-paced run the deferred lane works off per visit; the lead's to choose |

When they are rules fields: delete `SchedulerRules` and `DEFAULT_SCHEDULER_RULES`, read `u.rules` in
`src/universe/scheduler.ts` (`commitLagTicks`, `planIsland`) and `src/universe/host.ts` (`strangers`,
`formationHorizon`, `run`). No behaviour changes.

Not blocking: the package works with its own defaults.

## RESOLVED (2026-12-01)

Granted by the lead; the five fields are in `UniverseRules` since wire-protocol's commit 3b30c55a
(`time.lagTauDivisor`, `.lagZeroTau`, `.jitterControlTicks`, `.deferredSlice`, `claim.neighbourRefresh`).
universe-directory (builder 3C) deleted `SchedulerRules` and `DEFAULT_SCHEDULER_RULES`; `scheduler.ts` and
`host.ts` read the rules; `HostOptions.scheduler` and the `scheduler` argument of `Universe.plan` are gone. No
value changed.
