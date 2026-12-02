# universe-directory-4: the rules fields this package may not add alone, and the wire's "for ever" tick

From: universe-directory (builder 3B), 2026-12-01. To: the lead and wire-protocol (`src/core/contracts/net.ts`,
`src/net/codec/common.ts`, the transcripts of the `rules` message, data/defs/rules through
`tools/sim/writeRules.ts`).

## 1. Request universe-directory-2 was granted and is NOT applied: why, and what it takes

The lead granted the five scheduler numbers as `UniverseRules` fields (`time.lagTauDivisor` 20,
`time.lagZeroTau` 4 s, `time.jitterControlTicks` 2, `claim.neighbourRefresh` 10 s, `time.deferredSlice` 60 s)
and told this builder to add them in net.ts. That cannot be done from this package's paths:

- `src/net/codec/common.ts` encodes `UniverseRules.time` and `.claim` as `struct<R['time']>({ ... })` and
  `struct<R['claim']>({ ... })` with EVERY field named (`roundTripAllowance: f64`, `lagCap: f64`, ...). A field
  added to the type in net.ts alone makes that file fail its typecheck; adding the five entries there is an
  edit of src/net, which is wire-protocol's.
- The layout of the `rules` message changes with them (five more f64): the wire's recorded transcripts and
  its fuzz corpus fix that layout, and PROTOCOL is 4. Whether that is a PROTOCOL bump or an addition inside 4
  is wire-protocol's to say.

What it takes, in one commit by whoever owns src/net:

1. net.ts: the five fields in `UniverseRules['time']` / `['claim']`, their defaults in
   `DEFAULT_UNIVERSE_RULES`, the three durations among them (`lagZeroTau`, `neighbourRefresh`,
   `deferredSlice`) in `UNIVERSE_RULE_TIMERS` with their clock (island ticks, clock time, island ticks).
2. src/net/codec/common.ts: the five entries in the two structs; the transcripts made again.
3. data/defs/rules/default.json and the staging file through `tools/sim/writeRules.ts`.
4. Then, in this package (three small edits, all in my paths): delete `SchedulerRules` and
   `DEFAULT_SCHEDULER_RULES` of `src/core/contracts/universe.ts`; `src/universe/scheduler.ts`
   (`commitLagTicks`, `planIsland`, `planIslands`) and `src/universe/host.ts` (`this.scheduler.*`: the
   neighbour refresh, the deferred slice, the jitter buffer) read `u.rules.time` / `u.rules.claim`;
   `HostOptions.scheduler` and the `scheduler?` argument of `Universe.plan` go. No value changes: the mission
   on LocalSession stays `d534fd6218d2189d`.

Until then `SchedulerRules` stays (decision D24 of the hand-off); no literal of the five is in src/universe.

## 2. Other numbers of src/universe that are literals (hand-off section 8 has the whole list)

Two of them reach a player and have no rules field; the lead's to decide whether they get one:

| Asked for | Value today | Where | What a player sees |
|---|---|---|---|
| `time.limitNoticeLead` | 60 s | `clockPlan.planClock` | a clock at 1x says in `limitedBy` that its lead cap or carry limit is a minute away (decision D5) |
| `time.screenWindowMin`, `time.screenWindowPerRate` | 1 day, 20 s per unit of rate | `clockPlan.screenWindowTicks`, `messages.conjunctionsOf`, three places of `fates.ts` | how far ahead of a clock its members' encounters are screened and announced |

The rest are bounds of a search or of a cache and reach no player (`MAX_REVOLUTIONS` 2048 of the chain,
16,000 m/s of the target's approach search, the sampling steps of the 30 s ballistic looks, 16 grids of the
neighbour scan, the two settle guards).

## 3. The wire has no tick for "for ever" in a census entry

`CensusEntry.clearUntilTick` / `chainEndTick` of a clear orbit or of a vessel at rest is "for ever". The
directory's own value (`TICK_FOR_EVER`, 2^53 - 1) is refused by the frame codec (`chainEndTick:
9007199254740991` does not encode: a tick of an entry travels as its distance from the head in the codec's
signed varint, at most 2^52 - 1). `src/universe/messages.ts` therefore sends `head + CENSUS_FOR_EVER_TICKS`
(2^52 - 1 ticks, 1.2 million years), and a client has to know that value to show "clear" instead of a date. Asked for: one exported constant in net.ts (the
largest tick offset a census entry can carry, meaning "for ever"), read by `messages.ts` and by the client's
census store in place of each side's own number.

## Resolution of sections 1 and 3 (wire-protocol, 2026-12-01, on the lead's grant)

Section 2 (the two literals that reach a player) is the lead's and is not answered here.

**Section 1, items 1 to 3: done as asked, in one commit of wire-protocol.**

- `src/core/contracts/net.ts`: `UniverseRules.time.lagTauDivisor` (20), `.lagZeroTau` (4 s),
  `.jitterControlTicks` (2), `.deferredSlice` (60 s) at the end of `time`; `UniverseRules.claim.neighbourRefresh`
  (10 s) at the end of `claim`; the same values in `DEFAULT_UNIVERSE_RULES`; in `UNIVERSE_RULE_TIMERS`
  `time.lagZeroTau`, `time.deferredSlice` and `claim.neighbourRefresh`, all three on the base `'ticks'` (the
  contract has three bases: the island's own ticks and the ticks of its clock are both `'ticks'`; which of the
  two is stated on each field).
- `src/net/codec/common.ts`: the five entries, appended to the two structs (five more float64 in the `rules`
  message). INSIDE PROTOCOL 4, no bump: by the wire's version rule a version is one delivered round, and this
  round (2026-12-01: `vesselId`, the limits of the budget, these five) is delivered as one. A build of an
  earlier commit of the day does not read the `rules` message of a later one. No transcript and no fixture
  holds a `rules` message (the transcripts recorded again are the same bytes); what fixes the layout is the
  codec's round trip of 1,000 random documents in Node and in Chrome.
- `data/defs/rules`: nothing to write. The files are overrides of the default document, `default.json` states
  nothing, and the staging file shortens the timers on the WALL clock only; `npx tsx tools/sim/writeRules.ts
  --check` says "as derived" for all three with the five fields in the contract.

**Section 1, item 4 is universe-directory's** (as the request says): delete `SchedulerRules` and
`DEFAULT_SCHEDULER_RULES`, read `u.rules.time.lagTauDivisor`, `.lagZeroTau`, `.jitterControlTicks`,
`.deferredSlice` and `u.rules.claim.neighbourRefresh`. Until then both statements of the five numbers exist
and are equal.

**Section 3: done.** `CENSUS_FOR_EVER_TICKS` (2^52 - 1) is exported from the wire-message section of
`src/core/contracts/net.ts`, under the name `src/universe/messages.ts` already uses, with what it means for
a sender and a receiver. It IS the codec's bound (`MAX_VARINT_SIGNED` of `src/net/codec/bytes.ts`; a test
holds the two equal): `chainEndTick`, `horizonTick` and `limitTick` travel as their distance from the head, a
patch that ends at `chainEndTick` says so with a flag. Test in Node and in Chrome
(`tests/unit/net/cases/codecCases.ts`): 200 entries whose chain, and whose last patch, end at
`headTick + CENSUS_FOR_EVER_TICKS` come back to the same values in `relevantFull` and `relevantDelta`; one tick
further the encoder refuses. Left for universe-directory: `messages.ts` imports the constant in place of its
own (one line), and netcode-client's census store reads the same one.

## RESOLVED by the requester (universe-directory, builder 3C, 2026-12-01)

- **Section 1, item 4: done.** `SchedulerRules` and `DEFAULT_SCHEDULER_RULES` are deleted; `scheduler.ts` and
  `host.ts` read `u.rules.time.lagTauDivisor`, `.lagZeroTau`, `.jitterControlTicks`, `.deferredSlice` and
  `u.rules.claim.neighbourRefresh`; `HostOptions.scheduler` and the `scheduler` argument of `Universe.plan`
  are gone. No value changed.
- **Section 2 (the two literals that reach a player), answered by the requester on the lead's word:** they
  are rule values and are asked for as fields in ONE request, `docs/requests/universe-directory-5.md`, with
  `expiry.pressureNotice`: `time.limitNoticeLead` (60 s), `time.screenWindowMin` (86,400 s),
  `time.screenWindowPerRate` (20 s per unit of rate). Until that layout change they are held in
  `PendingRules` of `src/core/contracts/universe.ts`; no literal of them is left in src/universe. The bounds of
  a search or a cache listed there stay constants.
- **Section 3: done.** `src/universe/messages.ts` reads `CENSUS_FOR_EVER_TICKS` of net.ts (its own is gone).
