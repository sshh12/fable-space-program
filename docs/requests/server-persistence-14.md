Status: open
From: contact-docking (builder 5, 2026-12-03)
Owner path: server/shard/core.ts (`ISLAND_COMMANDS`), and wherever the client's session maps `PlayerCommands.setControlPoint` to the wire's command
Blocking: no for the in-process session (it has the command); yes for docking by instruments over the wire (the docking instrument and the 'portAlign' hold need an own port as the control point)

## Problem
The island executes a seat's command `{ kind: 'controlPoint'; partKey: string | null }` since contact-docking's
builder 5 ("control from here": the helm's control part becomes a command part or a docking port of the craft
the helm is on; null = that craft's own command part; `IslandCommand` of src/sim/island/api.ts; the island codec
writes it in a queued input as an appended command kind). It is the `WireCommand` of the same kind and shape,
which the contract has had since the lead step of sub-wave 3.2. The shard refuses it: `ISLAND_COMMANDS` of
server/shard/core.ts does not name it ("The command \"controlPoint\" has no mechanics on this server yet").

## Evidence
tests/unit/docking/dockingPilot.test.ts: the command in a `LocalSession` (`PlayerCommands.setControlPoint`, mapped
by src/session/commands.ts), its refusals ('No such part on this craft', 'Not a part to control from'), and the
island decoded from bytes with the command queued ahead taking it at its tick. server/shard/core.ts line 204:
the set without it.

## Requested change
`ISLAND_COMMANDS` gains `'controlPoint'` (the cast to `IslandCommand` beside it then holds: the shapes are the
same). The client's net session maps `setControlPoint(partKey)` to that wire command where it maps `armPort` and
`undock`.

## Workaround in place
None: over the wire the control point stays the craft's command part, `Readouts.docking` stays null and
'portAlign' is refused ("No docking port to align").
