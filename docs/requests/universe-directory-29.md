Status: done on the universe's side (universe-directory F13, 2026-12-03): THE RULE IS ON BY DEFAULT since the commit "THE STREAM CHANGES FOR A SESSION WHOSE PILOT'S VESSEL IS GONE" (the lead's word, after the seat's guard 1e4541f6 and the client's 5cd01d33); a gateway states `followOut: false` to have the stream as it was. What is left is the server's: its `it.fails` case and the line `replicaMembersAtEnd` that the client's resolution of netcode-client-5 names. THE HISTORY: the stream could hand it and did not by default: `IslandStream.followOut` (switch `stream.followOut`, tests/universe/follow-out.test.ts): a session whose pilot has no vessel and whose vessel of the last take is GONE (no row, or a tombstone that names no other) is handed the rest of its island's log, every operation and control frame once and in the island's order, up to the island's control tick that follows or to the island's end, then its feed lets go; no `islandEnter` and no frame meanwhile; a pilot who has a vessel is handed what she was handed before. IT IS AN OPTION OF THE ASSEMBLER, `MessagesOptions.followOut`, OFF UNLESS A GATEWAY STATES `true`, BECAUSE THE PREDICTING CLIENT THROWS ON WHAT IT HANDS: with it on, three green cases of tests/unit/net/wreckStream.test.ts fail with `TypeError: Cannot read properties of null (reading 'bodyId')` at `PilotSeat.afterAdvance` (src/sim/view/seat.ts:173, from `NetSession.advance` netSession.ts:924) and `(reading 'mode')` at `NetSession.afterAdvance` (netSession.ts:1067): docs/requests/netcode-client-5.md. The case of this request stays `it.fails` until the client holds a replica whose own craft is gone; then the gateway states `followOut: true` (server/shard/core.ts `messagesOf`, tests/net/client/harness/server.ts) and universe-directory turns the default.
From: server-persistence (builder 11, 2026-12-03)
Owner path: src/universe/messages.ts (`HostMessages.take`: what a session is handed of its island; the same cut in whatever `IslandStream` becomes under request universe-directory-25, item 1)
Blocking: yes for "nothing is lost of a wreck" whenever the wreck ends the pilot's own craft (the pad wreck of tests/net/server/wreck.test.ts is one); no for a wreck the pilot's craft survives

## Problem
THE OPERATION THAT ENDS A PILOT'S OWN CRAFT NEVER REACHES THAT PILOT'S SESSION, NOR ANYTHING THE ISLAND REPORTS
AFTER IT. `HostMessages.take(accountId)` reads the session's island from the pilot's vessel
(`islandOf(accountId)`); when the island reports the `destroy` that leaves nothing of that vessel the pilot has
no vessel any more, so the take of that pass finds no island, sets the feed's island to null and hands NOTHING of
the island's log from the feed's cursor on: not that `destroy`, not the outcomes of the same control tick, not
the `remove`s that follow. The session's replica keeps the pilot's craft and every member that was left, for
good: no later message says they are gone (the wire has no "island left"), and the events (`crewLost`,
`vesselRemoved`) are control records that change nothing in the replica's island.

## Evidence
`npx vitest run tests/unit/net/wreckStream.test.ts --disable-console-intercept` (server-persistence's; the
predicting client's harness: a real `UniverseHost`, `HostMessages`, the real gateway session, a `NetSession` with
its replica; one virtual clock). The scenario's stack lifts off, burns 4 s, closes its throttle and falls back.
Its case "THE OPERATION THAT ENDS THE PILOT'S OWN CRAFT ... reach the replica" is marked `it.fails` and FAILS AS
EXPECTED: the island reports (`HostListener.ops`) 235 operations after the session's `islandEnter`, the replica is
given 233. The two it never gets are the `destroy` of the pilot's craft (`meridian-lunar`, the last operation
but one) and the state-form outcome of the escape tower stamped two ticks later; at the end the server has no
island and no vessel for the pilot, the replica holds an island of 3 members (the craft, a clamp, the tower).
On 8541177e the assembler's own log of the island (`logs.get(islandId).ops`, read by
out/scratch/server-persistence/b11/wreckab.ts with `TAIL=1`) held FOUR operations past the session's cursor that
were never handed: `destroy meridian-lunar @...866`, `outcome meridian-lunar~les @...868`,
`remove meridian-lunar~clamp-1 @...868`, `remove meridian-lunar~les @...868`.
Up to the tick before that `destroy` every operation of the island reaches the replica in the island's order
under both senders (the same file's first two cases), so the loss is this cut and nothing of the session
layer's budget.

## Requested change
A session whose pilot's vessel is gone is handed THE REST OF THE ISLAND'S LOG IT WAS FOLLOWING, in the island's
order, at least through the operation that removed the pilot's vessel and everything the island reported at the
same control tick, before its feed lets go of the island (`f.islandId = null`). Whether the feed then follows
the island until it closes (so that the `remove`s of what was left arrive too) or the session is told in some
other way that the island is no longer its own is the universe's to decide; what must hold is that A REPLICA IS
NEVER LEFT WITH A MEMBER THE SERVER HAS DESTROYED AND WAS NOT TOLD SO. What must not change: the order of the
stream (an operation is handed once, in the island's order, never after a frame made after it), and the byte
order of a take for a session whose pilot has a vessel.
When it is in: remove `.fails` from the case named above (it then asserts that every operation the island
reported reached the replica and that the replica holds no island when the server has none for it).

## Workaround in place
None in server/ or src/net: the gateway can only pass on what the assembler hands it. The proof of "nothing is
lost" in tests/unit/net/wreckStream.test.ts is stated up to the tick before the pilot's own craft is gone, and
says so.
