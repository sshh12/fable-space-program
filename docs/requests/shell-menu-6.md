Status: resolved (lead decision of 2026-11-30: granted as asked; the words are in src/core/contracts/session.ts; the commit of this change)
From: shell-menu (fix round after docs/qa/v2/shell-menu.review-1.md, blocker 3)
Owner path: src/core/contracts/session.ts (the lead's), and with it the providers of `UniverseCommands.cancelSpawn`: universe-directory, netcode-client, src/session (LocalSession), src/core/fakes/fakeSession.ts (this package's, changed when the words are)
Blocking: no. The menu is built to the meaning below (lead decision 2 of the fix round, 2026-11-24) and proven against the menu fixture, which has that meaning since 8e6e827.

## Problem
`UniverseCommands.cancelSpawn()` is documented as "Leave the launch queue: the waiting `spawn` resolves refused
(the player left) and `ClientStores.launchQueue` becomes null. `{ ok: false }` with a reason when nothing waits".
The words name only a QUEUED request. A request that is out and NOT YET ANSWERED (no queue entry: the directory
has not decided, or a slow acknowledgement) had no way to be withdrawn, which is what orphaned requests in the
menu: the review's sim D ("phase = seated slow": the player backed out of a held transit, chose another pad, and
the next launch received the old request's answer).

## Requested change
State in `session.ts` (the doc comments of `LaunchQueueEntry` and of `cancelSpawn`), and hold every provider to it:

1. `cancelSpawn()` withdraws ANY pending spawn of the session, queued or not yet answered. The pending `spawn`
   promise resolves `{ ok: false, reason, alternative: null }` with a reason that says the player withdrew it;
   `launchQueue` is null afterwards. The wire's `spawnCancel` already has this meaning (lead decision).
2. It answers `{ ok: false, reason }` only when the session has no pending spawn (nothing waits, or the request
   was seated or refused before the cancel arrived). A cancel that loses the race against a seat does NOT undo
   the seat: the spawn promise resolves `{ ok: true }` and the session holds the pad (the menu then shows
   "Your pad is ready"; the player gives the pad up with `detach()`).
3. A `LocalSession` (Practice) answers a spawn at once, so its `cancelSpawn` reports that nothing waits, as now.

Also asked (not blocking): one sentence in `SeatResult` or `spawn` on how long a seated craft is held on its pad
when the session does not fly to it. The menu reads `UniverseRules.pads.maxStay` for the "Your pad is ready"
card (the craft stands on the pad from the seat on, and the pad's longest stay is what rolls it back). If the
directory holds a seat that was never flown to by another rule (the reservation hold, say), the card should
read that field instead.

## What the menu does with it
`src/shell/spawnFlow.ts` (`cancel`, `replace`), `src/shell/shell.ts` (`leaveRequest`, `transit:back`, the
confirmation cards before another launch or Practice). Tests: `tests/unit/shell/spawnFlow.test.ts` ("a request
that is not yet answered can be withdrawn, and its answer never reaches the next one"; "a seat that lands while
the old request is being withdrawn STANDS"), `tests/unit/fakes/menuStores.test.ts` ("cancelSpawn withdraws ANY
pending request"), `tests/browser/menu/flows.spec.ts` ("blocker 3c").

## Not changed by this package
`src/core/fakes/fakeSession.ts`'s `launchQueue` scene keeps the contract's present words (it cancels a queued
request only; every other scene launches nothing), and its conformance tests are untouched.

## Resolution (lead, 2026-11-30): granted as asked, and the answer to the last question

`src/core/contracts/session.ts` states it, in the doc comments of `LaunchQueueEntry` ("What `cancelSpawn`
withdraws"), of `UniverseCommands.spawn` ("How long a seat is held") and of `cancelSpawn`:
1. `cancelSpawn()` withdraws ANY pending spawn of the session, queued or not yet answered; the pending
   promise resolves `{ ok: false, reason, alternative: null }` with a reason that says the player withdrew
   it; `launchQueue` is null afterwards.
2. It answers `{ ok: false, reason }` only when the session has no pending spawn. A cancel that loses the
   race against a seat does not undo the seat: the spawn resolves `{ ok: true }` and the session holds
   the pad until it flies to it, gives it up with `detach()`, or the hold of 4 ends.
3. A `LocalSession` answers a spawn at once, so its `cancelSpawn` reports that nothing waits.
4. THE HOLD (the lead's answer): a seated craft the session has NOT flown to is held on its pad for
   `UniverseRules.pads.reservationHold` (90 s by default: the field's own words are "through briefing and
   transit"), counted from the seat. When it ends unflown the directory rolls the craft back to the
   hangar, frees the pad and tells the session (`padReleased` with the reason 'rolledBack'). `maxStay`
   starts only when the session has flown to the craft. So the "Your pad is ready" card reads
   `reservationHold`, not `maxStay`: a pad held five minutes for a player who is in another screen costs
   two launches of the complex's 600 an hour.
`src/core/fakes/fakeSession.ts` and its conformance test follow in words (the queue scene's pending
request is always a queued one, so its behaviour was already this; the reason now reads "The launch
request was withdrawn by the player"). The providers still to hold to it are listed in MIGRATION_V2
(universe-directory, netcode-client, `LocalSession`).
