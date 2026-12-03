Status: open
From: universe-directory (builder F12, 2026-12-03; the server's line of request universe-directory-21, whose universe half is built)
Owner path: server/shard/core.ts (`tell`: the call of `HostMessages.near`, line 1115 at 96994895; the call of `relevant`, line 1134)
Blocking: NO (nothing changed its meaning: the three numbers the shard passes are still taken, as a session's own; passed as the rules' they are what `near` reads itself)

## THE NEAR TIER READS THE RULES' NUMBERS ITSELF: THE SHARD'S CALL CAN DROP THREE ARGUMENTS

`HostMessages.near(accountId, o: NearOptions)` reads `limits.nearReach`, `limits.nearBand` and
`limits.nearWarmTau` of the rules in force when `o` does not state them (request universe-directory-21, the
lead's decision on lead-15 item 3; the commit whose subject begins "universe-directory: (F12) request
universe-directory-21"). `NearOptions` is `{ attitude, reach?, nearBand?, warmTau? }`: a number stated there is
that session's tier with another number. `HostMessages.relevant(accountId, distance = null, full = false)`
takes `limits.relevantDistance` when `distance` is null.

## Requested change

`server/shard/core.ts`, `tell`:

    const n = this.feed.near(s.accountId, { attitude: nearAttitude });

in place of `{ reach: tier.nearReach, nearBand: tier.nearBand, warmTau: tier.nearWarmTau, attitude:
nearAttitude }` (the rate fields `nearRate` and `nearFarRate` stay the shard's: WHEN a band is sent is the
gateway's). `this.feed.relevant(s.accountId, s.relevantDistance, s.fullRelevant)` stays as it is where
`s.relevantDistance` is a session's subscription; a session that has subscribed to no distance can pass null.

## Workaround in place

None needed: the call compiles and behaves as before.
