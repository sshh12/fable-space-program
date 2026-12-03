Status: done (universe-directory F13, 2026-12-03), as asked: `shipFiguresOf(host, vesselIds): ShipFigures[]` (`{ vesselId, crew, deltaVRemaining }`; where the host stands, of the host and its port alone; an id the host holds no vessel of is left out), `shipIdsOf(u, accountId): string[]` (the account's rows that are no tombstone, sorted: what to ask the figures of) and `shipsOf(u, accountId, figures): ShipsMessage` (where the directory stands; a ship not named among the figures states crew 0 and delta-v 0). `shipsOf(host, accountId)` stays as the two together for a host with its directory in its isolate, the message the same to the byte (tests/universe/ship-figures.test.ts: in one isolate; and with the host alone over a mirror, `mirror-split`, where `shipsOf(host)` throws and the figures and the message made of them equal one isolate's). `assemblyOf` and the session support are not split (not asked).
From: server-persistence (builder 11, 2026-12-03; the lead's order: "say first what of `shipsOf` / `assemblyOf` / the session support your gateway needs from a worker, and file it before you build around it")
Owner path: src/universe/messages.ts (`shipsOf`, `ShipFacts`; `assemblyOf` when a server sends it)
Blocking: yes for My Ships (`ships`) on a game process whose islands stand in a worker isolate (the directory seam's real worker, the acceptance's list (a)); no for the island's stream, which `IslandStream`, `DirectoryDocuments` and `TakeJoin` (request -25 item 1, e4086318) carry

## Problem
OF THE THREE THAT THROW WHERE THE HOST STANDS ALONE, THE GATEWAY NEEDS ONE, AND OF THAT ONE TWO NUMBERS A VESSEL.
- `shipsOf(host, accountId)` is called by the shard for every session at the ships' cadence and after every seat
  (server/shard/core.ts, `shipsDue`). It reads the DIRECTORY for everything of a `ShipRecord` (the account's
  rows, the head, the orbit and the situation off the row, the expiry, who is aboard, what was removed and moved
  while the owner was away) and the HOST for two figures that only the holder of the vessel has: `crew` (the
  seats taken, off the vessel's parts) and `deltaVRemaining` (`vesselReadouts` of the vessel in the island's
  environment, or the far object's). With the islands in a worker neither side can call it: the worker has no
  directory (`localDirectory` throws over a mirror), the main thread has no vessel.
- `assemblyOf` / `assemblyViewOf`: NOT NEEDED TODAY. No gateway sends `assembly` (the server's docking views over
  the wire are not built); when one does it will need the pilot's vessel's view from the worker in the same
  manner, and is asked for then.
- The session support (src/universe/sessionSupport.ts): NOT NEEDED, EVER, by a server: it is the in-process
  session's debug mutators and island list; nothing under server/ or src/net imports it.

## Evidence
`grep -n "shipsOf\|assemblyOf\|sessionSupport" server src/net -r`: one line, server/shard/core.ts `out.push(shipsOf(
this.host, s.accountId))`. src/universe/messages.ts `shipsOf`: `const u = localDirectory(host)` first, then
`host.vesselOf(id)`, `h.island.environmentOf(id)`, `host.farObject(id)` for the two figures and nothing else of
the host.

## Requested change
The two halves as two functions, each callable on its side, the message unchanged to the byte for a host with
its directory beside it:
- WHERE THE HOST STANDS (a worker): `shipFiguresOf(host, vesselIds: readonly string[]): { vesselId: string; crew:
  number; deltaVRemaining: number }[]` - for each id the host holds a vessel of (an island member or a far
  object), its two figures; an id it does not hold is left out. No directory is read.
- WHERE THE DIRECTORY STANDS (the main thread): `shipsOf(u, accountId, figures)` (or `DirectoryDocuments.ships(
  accountId, figures)`) - the message of today, with `crew` and `deltaVRemaining` taken from `figures` where the
  vessel is named there and 0 where it is not (as today for a vessel the host does not hold), and the ids it
  wants figures for exposed (`shipIdsOf(u, accountId)`: the account's rows that are no tombstone) so that the
  gateway can ask the worker for exactly those.
The gateway carries the figures over its link at the ships' cadence; nothing else changes. `shipsOf(host,
accountId)` may stay as the composition of the two for a host with a local directory.

## Workaround in place
None built. Until it is in, a game process with its islands in a worker would send My Ships with `crew` 0 and
`deltaVRemaining` 0 for every ship; this package will not ship that as the real worker's row.
