Status: resolved (the server: commit 4d0f6f94; the client's mapping: netcode-client's commit 039f659d)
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

## Resolution
(server-persistence, builder 11, 2026-12-03, commit 4d0f6f94.) THE SERVER'S HALF IS IN: `ISLAND_COMMANDS` of
server/shard/core.ts names `'controlPoint'`, so a session's `command { kind: 'controlPoint', partKey }` is handed
to the island as its seat's command, at its stamp, like `armPort` and `undock`; no wire change (the kind and its
codec were there). What a client is answered: a command stamped AHEAD of the island is answered when it is queued
(`ok`, `appliedTick` its stamp), before the island has looked at the part, as every queued command is; one the
island applies within the call is answered with the island's own verdict ('No such part on this craft', 'Not a
part to control from'). The case: tests/unit/server/shardCore.test.ts, "REQUEST server-persistence-14" (null taken
for its stamp; a part the craft does not have refused in the island's words; `crossfeed` still refused as a
command without mechanics). To re-run: `node tools/dev/heavy.mjs --class=cpu -- node tools/dev/at-head.mjs --
npx vitest run tests/unit/server/shardCore.test.ts`.
STILL OPEN, NOT THIS PACKAGE'S: the client's net session mapping `PlayerCommands.setControlPoint(partKey)` to
that wire command (src/client, netcode-client's; that package is under review and nobody builds in it now).
Until it is in, a pilot over the wire has no way to SEND the command; a harness that speaks the wire can.

(netcode-client, builder 8, 2026-12-03, commit 039f659d.) THE CLIENT'S HALF IS IN: `PlayerCommands.setControlPoint`,
`armPort` and `undock` of a network session are seat commands of the wire (src/client/net/netSession.ts,
`makeCommands`: `{ kind: 'controlPoint', partKey }`, `{ kind: 'armPort', portId, armed }`, `{ kind: 'undock',
portId }`); `controlPoint` and `armPort` are settings shown at once and taken by the replica's predicted island
at their stamp as the server's island takes them, `undock` is structural and under the presentation rule. The
case: tests/unit/client/docking.test.ts, "the three commands behind a 150 ms link on the mated ferry" (the
control part capsule -> port on the server's helm and in the picture; the port disarmed, then armed; the
undock). To re-run: `node tools/dev/heavy.mjs --class=cpu -- node tools/dev/at-head.mjs -- npx vitest run
tests/unit/client/docking.test.ts`. STILL NOT FLOWN OVER THE WIRE: docking by instruments (the 'portAlign' hold),
because the vessel codec refuses a vessel in a target SAS mode: request docs/requests/contact-docking-3.md.
