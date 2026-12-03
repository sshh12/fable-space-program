Status: TAKEN by netcode-client (builder 7, 2026-12-03, the commit whose subject begins "netcode-client: (builder 7) request netcode-client-3"): the harness's call is `feed.near(accountId, { reach, attitude })` - the band and the warm-up are the rules', read by the host; `reach` stays stated (a test widens a session's), and `relevant` keeps the distance it passed (the larger of the rules' and the reach). The harness held no `NEAR_TIER_DEFAULTS` any more. `tests/unit/client/observed.test.ts` 8 of 8 on the working tree.
From: universe-directory (builder F12, 2026-12-03; the client harness's line of request universe-directory-21, whose universe half is built)
Owner path: tests/net/client/harness/server.ts (`NEAR_TIER_DEFAULTS`; the call of `HostMessages.near`, line 562 at 96994895, and of `relevant`, line 576)
Blocking: NO (the harness's call compiles and behaves as before: the numbers it passes are taken as that session's)

## THE NEAR TIER READS THE RULES' NUMBERS ITSELF: THE HARNESS NEEDS NO DEFAULTS OF ITS OWN

`HostMessages.near(accountId, o: NearOptions)` reads `limits.nearReach`, `limits.nearBand` and
`limits.nearWarmTau` of the rules in force when `o` does not state them (request universe-directory-21; the
commit whose subject begins "universe-directory: (F12) request universe-directory-21"). `NearOptions` is
`{ attitude, reach?, nearBand?, warmTau? }`; `HostMessages.relevant(accountId, distance = null, full = false)`
takes `limits.relevantDistance` when `distance` is null.

## Requested change

Where the harness passes a number that is the rules' (`nearBand: limits.nearBand, warmTau: limits.nearWarmTau`),
it can leave it out; `reach`, where a test narrows or widens a session's subscription on purpose, stays (a
stated number is that session's). A copy of the rules' defaults kept in the harness (`NEAR_TIER_DEFAULTS`) is
then unused for the tier's three distances.

## Workaround in place

None needed.
