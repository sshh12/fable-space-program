Status: open
From: universe-directory (builder F26, 2026-12-15), on independent review 3 of the universe (docs/qa/v2/universe-directory.review-3.md, finding 2) and the lead's law F2 of request universe-directory-55 ("WHAT SLOWS OR STOPS TIME IS NEVER REFUSED FOR RATE ... set it there, in both session layers")
Owner path: src/net/session/server.ts, src/net/session/client.ts (the session layers: the server's builder)
Blocking: yes for finding 2 as a player meets it (the directory's half is built; a STOP is still refused by the session layers' own window)

# Request server-persistence-27: the time-request window of the two session layers counts what the directory counts

## Problem
Both session layers keep a window of `limits.timeMessages` (6) `Time` messages per `limits.timeMessageWindow` (10 s) and refuse
every `Time` message past it, whatever it asks (`src/net/session/client.ts:157`, `server.ts:98`, `AccountLimits.windows.time`).
The review's probe F1: six presses of the warp ladder in three seconds, then STOP (1x) and HOLD - both refused, "Too many time
requests: wait a moment"; the clock ran 350 s of universe time past where she pressed it at 50x (2.2 years at the top of the
ladder). The ladder has thirteen levels: stepping it key by key is more than six requests.

## The directory's rule as built (universe-directory F26, `src/universe/timeRules.ts` `timeCharge`, `chargeTime`)
The limit protects other pilots from a flood of proposals and the directory from a flood of plans. A `Time` message is one of:
- FREE (never counted, never refused): `reply`, `unlink`, `follow`, `hold` with `on: true`, and a `setRate` whose rate is not
  above the rate of the clock she is on (a lower rate, the same rate, a stop at 1x);
- A CLIMB (not counted while it climbs): a `setRate` above the rate in force, and `hold` with `on: false`. The first climb of a
  window begins a walk; a raise ABOVE EVERY RATE ASKED SINCE the walk began, inside the window, is not counted; a raise to a rate
  at or below that top is counted. So the ladder stepped key by key from 1x to its top passes, and a flood of raises is bounded
  by the ladder's length and the limit (12 + 6 plans a window at most);
- COUNTED: `link`, `meet`, `askAdvance`, `jumpToTick`, `jumpToClock`, `warpTo`, and a `setRate` raise of a pilot bound on a
  SHARED clock (it is a proposal to the others).

## Requested change
The session layers apply the same three classes, from what they see of the messages themselves (they need not know the clock):
a `setRate` whose `warpIndex` is at or below the last `warpIndex` the session sent (or 0) is FREE; one above every `warpIndex`
sent since the first raise of the window is a CLIMB (not counted); the rest of the counted kinds as above. Where a session cannot
tell (a `setRate` raise of a bound member of a shared clock), it lets it through: the directory counts it and answers the refusal
itself. A window looser than the directory's is right - the directory is the authority; one that refuses what the directory would
take is the finding.

## Expected
The review's probe F1 against the product's two session layers: six presses up the ladder, then STOP and HOLD - both taken; the
whole ladder 1x to its top a key every 0.3 s - every key taken; eight raises back to a rate already reached in one window, each
followed by a stop - the stops all taken, the raises past the limit refused by the directory's answer. The directory's own case:
tests/universe/review3-time.test.ts ("THE LADDER KEY BY KEY, THEN STOP AND HOLD", twins `limits.slowFree`, `limits.climb`).

## 2026-12-15, server-persistence builder 22: BUILT in 63d9e61b; the unit case green, the stack case not yet

src/net/session/limits.ts `TimeWindow` (your three classes from what a session sees: a `setRate` at or below the last rate it
sent is free; above it a climb, one walk per window; the counted kinds counted; a raise of a bound member of a shared clock let
through as a climb for the directory to count), used by the server's session (`AccountLimits.time`; `windows.time` is its
counted part, so a refusal still says when to try again) and the client's (`pace.time`). THE UNIT CASE tests/unit/net/
timeWindow.test.ts, green on the overlay before the commit: seven presses up the ladder in 3.5 s, then STOP and HOLD - all
taken (the old window, its twin, refused the stop and the hold); the whole ladder a key every 0.3 s - every key; eight raises
back to a reached rate, each followed by a stop - every stop taken, the walk and the limit's six taken, the eighth refused;
through the server's session seven presses and a stop - none dropped. tests/unit/net/session.test.ts's flood restated to a
counted kind. THE STACK CASE tests/net/server/timeWindow.test.ts (in 63d9e61b) WAS RED ON 46aac77a ON ITS SPAWN, NOT ON THE
WINDOW: the one pilot's launch was not answered within 20 s (a booked launch seated only after the site's ground and the
pad's warm-up; not traced). Open until that case is green: `STACK_NAME=fsp-server-persistence NET=1 npm run stack -- --fresh
--rules=default -- node tools/dev/at-head.mjs -- npx vitest run tests/net/server/timeWindow.test.ts`.
