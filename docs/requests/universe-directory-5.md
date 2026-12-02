# Request universe-directory-5: the rule values still held outside the rules document, in ONE layout change

From: universe-directory (builder 3C, 2026-12-01). To: the lead and wire-protocol (`src/core/contracts/net.ts`,
`src/net/codec/common.ts`: the rules codec names every field, so a field cannot be added from this package).

The five scheduler numbers of requests -2 / -4 are rules fields since wire-protocol's commit 3b30c55a and are
READ from the rules now (`SchedulerRules` / `DEFAULT_SCHEDULER_RULES` are deleted; `HostOptions.scheduler` and
the `scheduler` argument of `Universe.plan` are gone). What is left is below: every literal of the hand-off's
section 8 that is a rule value. They are held, with these defaults, in `PendingRules` /
`DEFAULT_PENDING_RULES` of `src/core/contracts/universe.ts` (`UniverseDeps.pendingRules`,
`UniverseCore.pendingRules`); no number of them is in src/universe.

| Field asked for | Unit | Default | Timer base (`UNIVERSE_RULE_TIMERS`) | Read by | What a player sees |
|---|---|---|---|---|---|
| `expiry.pressureNotice` | s | 3,600 | `'wall'` | `expiry.sweep` (lead decision D-B) | a retention the pressure rule shortens is set ahead: the shortened removal time is at least this long after the sweep that decides it, and the census entry and My Ships show it for that long before the ship goes |
| `time.limitNoticeLead` | s | 60 | `'ticks'` (the clock's) | `clockPlan.planClock` (decision D5) | a clock at 1x says in `limitedBy` that its lead cap or carry limit is this close |
| `time.screenWindowMin` | s | 86,400 | `'ticks'` (the clock's) | `clockPlan.screenWindowTicks`, `messages.conjunctionsOf`, `fates.ts` (the chain of a fate whose pacing clock ended or whose horizon search needs more) | how far ahead an encounter is screened and announced at low warp |
| `time.screenWindowPerRate` | s of clock per unit of rate | 20 | none (a factor, not a duration) | `clockPlan.screenWindowTicks` | the screening window grows with the warp rate |

## What it takes (one commit of wire-protocol, as for request -4)

1. net.ts: the four fields (`expiry.pressureNotice` at the end of `expiry`; the three at the end of `time`),
   their defaults in `DEFAULT_UNIVERSE_RULES`, the three durations in `UNIVERSE_RULE_TIMERS`.
2. `src/net/codec/common.ts`: the four entries appended to the two structs (four more float64 in the `rules`
   message).
3. `data/defs/rules/staging.json` through `tools/sim/writeRules.ts`: `expiry.pressureNotice` scaled like the
   staging floors (the churn test uses 30 s against the staging floors of 60 s and 180 s; the default
   document's hour is a twenty-fourth of its 24 h floor). The other three need no staging value.
4. Then, in this package (four small edits, all in its paths): delete `PendingRules` and
   `DEFAULT_PENDING_RULES`; `u.pendingRules.pressureNotice` becomes `u.rules.expiry.pressureNotice`
   (`expiry.ts`), `u.pendingRules.limitNoticeLead`, `.screenWindowMin`, `.screenWindowPerRate` become
   `u.rules.time.*` (`clockPlan.ts`, `fates.ts`); `tests/universe/expiry.test.ts` sets the churn's notice in
   its rules instead of on the holder. No value changes.

## What is NOT asked for (bounds of a search or of a cache; no player meets them; hand-off section 8)

`MAX_REVOLUTIONS` 2048 of the chain search (conjunction), 16,000 m/s of the target's approach search
(`clockPlan.targetApproach`), the sampling steps of the 30 s ballistic looks (1 s; 20 x 6 ticks), 16 grids of
the neighbour scan kept at once (`host.SHELL_GRIDS_KEPT`), the two settle guards (64, 1024), the grids of
`islandSlow` and of the near tier in `messages.ts` (protocol constants of the wire: 1 / 65535, 0.1 K, 1 mm,
1 m; they are stated there because src/universe may not import src/net).
