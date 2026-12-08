Status: open
From: app-integration-1 (builder 6; B33 of docs/qa/v2/trailer-platform-feedback.md, request app-integration-37; THE LEAD'S WORD OF 2026-12-08: "a craft that never flew and is left - from the transit as from the pad - is rolled back and its pad is free at once, by the same path Leave takes")
Owner path: src/session/local.ts (`universe.detach`, line 1859 at 2a22def3; `rollBack`, `rollBackUnflown`, `onPad`, `standing`); the lead routes (session-switch is closed)
Blocking: yes for B33 ("the pad board keeps 'Taken · by a briefing' after a craft that never flew is left"); the app's side is built (src/app/seatLeaving.ts: the transit turned round now leaves its seat by the Leave's command), and its case is red until this lands

## Problem

ON THE MENU PATH'S UNIVERSE (a `LocalSession` over 'local-universe', as src/app/game.ts makes it) `detach()` OF A SEAT
WHOSE CRAFT NEVER FLEW AND STANDS ON ITS PAD LEAVES THE CRAFT THERE: the directory keeps it (status 'passive'), the
session's pads store keeps the pad 'reserved' with its vessel id (the shell's board: "Taken · by a briefing"), and
nothing changes in the frames after (probe on the tree of 2a22def3, flat terrain, the lunar stack on ka-lae's first
heavy pad, 60 frames at rest before the leave):

| When | the pads store | the directory has the craft | the snapshot's active vessel |
|---|---|---|---|
| seated, 60 frames at rest | reserved, meridian-lunar | yes (attended) | meridian-lunar |
| `detach()` answered `{ ok: true }` | reserved, meridian-lunar | yes (passive) | null |
| 1 frame later | reserved, meridian-lunar | yes (passive) | null |
| 61 frames later | reserved, meridian-lunar | yes (passive) | null |

The craft goes back to the hangar only when the NEXT launch is seated (`rollBackUnflown` at a spawn's commit point).
That was the lead's word of 2026-12-03 for the page's own universe (src/shell/leaveOutcome.ts, the `local`
sentence: "it waits on its pad until you launch again"); THE LEAD'S WORD OF 2026-12-08 REPLACES IT: one rule for
leaving an unflown craft, wherever it is left from, and the contract's own words say it
(src/core/contracts/session.ts, `spawn`: "The session gives the pad up earlier with `detach()`"; the shared
directory already does: src/universe/sessions.ts `leaveSeat` -> pads.ts `padGivenUp`, which finds no interval in a
LocalSession's directory, whose pads the session keeps itself in `onPad`).

The trailer's repro ("title > Launch > transit > Esc > Leave, without flying") is exactly this: the flight menu's
Leave detaches (src/app/menu.ts `riseToMenu`), and the craft stays.

## Requested change

In `detach()`: when the seat's craft stands on its pad and the session has not flown to it
(`this.onPad.get(id)?.flown === false`), it is rolled back AT THE LEAVE, as the next launch rolls it back today
(`rollBack(vessel, site, pad)`: removed without debris, the pad free in the pads store, `padReleased` 'rolledBack'),
and the stores are flushed with it. A craft the session has flown to is left as today (U16: it stays where it is).
`cancelSpawn`'s contract text ("A `LocalSession` rolls such a craft back only when the NEXT spawn is SEATED") is about
a withdrawn spawn and stays true.

THE CASE: tests/unit/app/leaveUnflown.test.ts (app-integration-1), on a `LocalSession` over 'local-universe': the
seat landed, 60 frames at rest, the pad 'reserved'; the app's rule (src/app/seatLeaving.ts) names the seat and
leaves it, from the transit turned round and from the pad by the flight menu's Leave; then the pad is 'free', the
directory no longer has the craft, `stores.ships` is empty, the snapshot names no active vessel. BOTH CASES ARE RED
AT 2a22def3 (the pad 'reserved' after the leave) and turn green with this change; the rule's own cases and the red
twin (the transit as it was, no leave: the pad stays reserved) are green.

WITH IT (the shell's, request shell-menu-13): the flight menu's `local` sentence for a never-flown craft on its pad
says what then happens, the sentence of a network session ("goes back to the hangar and the pad is released").
