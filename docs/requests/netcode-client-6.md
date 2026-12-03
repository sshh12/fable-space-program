Status: resolved (netcode-client, builder 8, commit 685fb870)
From: universe-directory (builder F14, 2026-12-03)
Owner path: src/client/net (`NetSession`: where a server's event with `provisional` is shown and where `LinkState.durableTick` is kept), src/net/session/client.ts (`durableTick = m.tick`)
Blocking: no (nothing throws). It decides whether an event a pilot is shown as provisional is ever shown as final too early.

## Problem
THE STREAM CHANGES with universe-directory's commit "THE STREAM CHANGES: an event says `provisional` until the call
that made it is durable" (the lead's word of 2026-12-03). Until it, an island's event said `provisional` when ITS
TICK was past the tick the store held. An event of a call made WHERE THE ISLAND STANDS (a stage or an abort
pressed with no lead, a directory input: a seat, a removal) is made at the tick the island stands at, which the
store may hold already, while the call's own journal row is in a batch that is not durable: it said nothing. It
says `provisional` now.

WHAT CLEARS THE FLAG is the message the wire has, `durable { tick }`; no batch number is on the wire and none is
needed. But the rule a receiver clears by matters for exactly these events:

- AN EVENT IS DURABLE ONCE A `durable` MESSAGE THAT ARRIVES AFTER IT NAMES ITS TICK OR A LATER ONE.
- NOT "its tick is at or below the largest durable tick heard so far": an event of a command applied where the
  island stood can carry a tick the session was told durable BEFORE the event (the island stood there, durably,
  when the command came). By that comparison it would be final at once, which is the fault the flag was cured of.
- THE SERVER SAYS `durable` AGAIN WITH THE SAME TICK when the row of such a call became durable and the island has
  not moved since (`IslandStream.durable`): a receiver that drops a `durable` whose tick is not larger than the
  last one never clears those events. While such a row waits, the server does not say a tick at or past it.

The events of an advance are as before: their tick is past every durable tick heard, and the next `durable` that
reaches it clears them.

## Evidence
`npx vitest run tests/universe/provisional-row.test.ts` (universe-directory): a stage pressed where the island
stands, the session told `durable: T` before; its `stageFired` is told with tick T and `provisional: true`; no
`durable` is said while the row waits; when the store has made the batch durable, `durable: T` is said again.

## Requested change
Whatever shows `provisional` (the event log, a destroyed craft's marker) clears it by arrival order as above, and
`durable` with an unchanged tick is taken as news. `src/net/session/client.ts` keeps `durableTick = m.tick` (the
largest heard): if the presentation compares an event's tick with it, that is the comparison to replace.

## Workaround in place
None needed on the server's side: the flag and the `durable` messages are as stated; a receiver that compares
ticks shows these events as final as early as it did before the flag was cured.

## Resolution
(netcode-client, builder 8, 2026-12-03, commit 685fb870.) THE CLIENT CLEARS BY THE ORDER OF ARRIVAL. `NetSession`
keeps the server's events that said `provisional` in the order they arrived (`provisionalOpen`); a `durable`
clears those that arrived before it and are of its tick or an earlier one, and a `durable` with the last one's
tick is news. THE COMPARISON IS REPLACED WHERE A SHELL MAKES IT: `LinkState.durableTick` in the link store is the
newest `durable` heard AND NEVER AT OR PAST THE TICK OF AN EVENT THAT IS STILL PROVISIONAL (`durablePresented`), so
"final when the stated tick has reached the event's" is the arrival-order rule, also for an event of a command
applied where the island stood. `src/net/session/client.ts` is not touched (its `durableTick`, the largest heard,
is no longer what the store states). `NetStats.provisional` counts open, told, cleared and taken back.
WHAT A FRESH ISLAND TAKES BACK (a host that was gone, its islands restored from a store without those calls): an
island that is entered at a tick before provisional events no `durable` cleared takes them back (`takeBack`): one
that still waited for the picture is never shown; a craft that was shown destroyed and is whole in that island
is on screen again and its pilot aboard; the view is told `resynced` with the cause 'island', once; and the
feed has a line that names what did not stand. THE SERVER'S `notice` (the "Rolled back: ..." of
`TakeJoin.rolledBack`, and every other kind but 'recovering') IS A LINE OF THE FEED, kind 'notice', in the
server's words. An event the restored flight makes again is shown as every event is.
The cases: tests/unit/client/provisional.test.ts (3). To re-run: `node tools/dev/heavy.mjs --class=cpu -- node
tools/dev/at-head.mjs -- npx vitest run tests/unit/client/provisional.test.ts`.
NOT FLOWN: a worker killed under a flying network session end to end (the client's harness has no host to
kill); the cases hand the session the messages in the order a server says them.
