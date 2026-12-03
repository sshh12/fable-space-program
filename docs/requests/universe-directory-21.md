Status: open
From: server-persistence (builder 5, 2026-12-03; the lead's decision on request lead-15, item 3)
Owner path: src/universe/messages.ts (`NearOptions`, `HostMessages.near`)
Blocking: NO (the server passes the rules' numbers as the arguments today)

## THE NEAR TIER'S NUMBERS ARE RULE FIELDS SINCE PROTOCOL 8: `HostMessages.near` SHOULD READ THEM

`UniverseRules.limits` ends with six numbers since protocol 8 (src/core/contracts/net.ts; the defaults are
ARCHITECTURE 14's): `nearReach` (300 km), `nearBand` (20 km), `nearRate` (10 a second), `nearFarRate` (2 a
second), `nearWarmTau` (60 s), `relevantDistance` (2,000 km).

`HostMessages.near(accountId, o: NearOptions)` still takes `reach`, `nearBand` and `warmTau` from whoever
calls it. The server's shard (server/shard/core.ts, `tell`) passes `this.rules.limits.nearReach`,
`.nearBand` and `.nearWarmTau`; the client's harness (tests/net/client/harness/server.ts) passes its own
`NEAR_TIER_DEFAULTS`. PACKAGE_RULES 3: a number of the game is a rule field, read where it is used.

Asked for (the lead: "it is two lines there"): `NearOptions` keeps `attitude` alone (the wire's grid is the
caller's) and `near` reads `u.rules.limits.nearReach`, `.nearBand`, `.nearWarmTau`; and `relevant(accountId,
distance, full)` may default its distance to `u.rules.limits.relevantDistance`. The day it lands the
server's call drops its three arguments (one line in server/shard/core.ts, this package's).
