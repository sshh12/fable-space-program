Status: resolved (universe F25: b3f3032c, `UniverseHost.dropQueued` and the case tests/universe/seat-address.test.ts with its twin; proven on 80270d6b's export, which holds it: tests/universe 960 passed, 0 red (out/scratch/universe-directory/f25/G2-u-summary.log), the golden flight 38 of 39 at d534fd6218d2189d, the gate with shared hosts 1-1,000 0 failed. The client's lines on it are builder 21's to fly)
From: netcode-client builder 20 (2026-12-15), on ruling 3(c) of request netcode-client-17 and the island's law of request
contact-docking-23 (contact's 0b2e11a2)
Owner path: src/universe/host.ts (`UniverseHost.dropQueued`, its callers `renamed`, `toItsRow`, the `removed` effect, `moveOut`,
`refusedBirth`) - universe-directory
Blocking: no (the client counts it and asks for the island: one resync a flight where it happens); yes for "the server's word
about a pilot's command is true"

# Request universe-directory-54: the host tells "dropped" of a queued command its island applies (the law of an input's address)

## What is so (src/universe/host.ts on 0ed711e8)

`dropQueued(h, vesselId)` withdraws every queued input whose `QueuedInput.vesselId` is that id and tells each pilot 'dropped'
(`inputApplied` fate 'dropped'; the shard and the harness say it to the client as a second `commandResult`, not ok: "The craft
left its island before the command was applied"). It is called when a vessel id leaves the island's rows: a dock or an undock
that makes a row a tombstone while the vessel lives on under another id (`renamed`), a move out, a removal.

Since contact-docking-23 (0b2e11a2) THE ISLAND ADDRESSES A PILOT's COMMAND, LEVER AND REFERENCE BY HER SEAT at the stamp: the id
the input states decides nothing while she has a seat in the island. A command taken naming the mated pair's id and stamped after
her undock is applied by the server's island to her ferry - and the host has told her it was dropped.

## The smallest flight

tests/unit/client/commandAddress.test.ts (builder 20), "THROUGH HER OWN UNDOCK ... every 5 control ticks", the harness, either
stream: Ann at the helm of the mated pair `a~t-dock-tandem~112588898261` undocks at about tick ..898752; her `fineControl`
stamped ..898760 (taken naming the pair) is answered "applied", then "The craft left its island before the command was applied" -
while the server's island applies it to her ferry `t-dock-tandem` (her replica, which holds the server's island at every settled
tick of the flight, applied it too, and her switches at the end are the server's). The client's line (`NetStats.ownInputs`):
`differs 1`, one island asked for: "an own command differs: own fineControl stamped 112588898760: the server says "The craft
left its island before the command was applied", this replica's island applied it".

## What is asked

The host's word about a queued input follows the island's law: an input of an account WITH A SEAT IN THE ISLAND at the input's
stamp (`command`, `controls`, `reference`) is not 'dropped' because the id it states left the rows - the island applies it to her
seat's member. 'dropped' is for what the island will not apply: the account has no seat in the island at the stamp (she left,
her craft left the island, the island closed). One way: the queued list keyed by account for those three kinds, judged at the
stamp by the island's own seat (`Island.seatOf`), or the island's own refusal at the stamp (`InputCounters.refusedAtStamp`
counts it; a word for it would be the island's to add). A case: the flight above, `ownInputs.differs` 0 and no resync, on the
harness and the rig.

## 2026-12-15, universe F25: BUILT IN b3f3032c (the cure, its case, its twin red)
`UniverseHost.dropQueued` (switch `ack.seatAddress`): an input the host told 'queued' whose vessel id leaves the island's rows -
renamed by a dock or an undock (`renamed`), or leaving while her seat is in ANOTHER member (`moveOut`, a hand-over, a removal,
`toItsRow`) - is NOT dropped when its pilot holds a seat in the island (`Island.seatOf`, read where the host calls it: after the
island's dock or undock, before it takes a departing vessel out). It stays queued, kept under the member her seat is in now - so
that the departure of THAT member, or her leaving the helm (`dropUnhelmed`), still says 'dropped' - and the island applies it at
its stamp. 'dropped' stays for an input whose pilot has no seat left in the island (her seat left with the vessel; the island
closed: ./input-route.test.ts `ack.dropped`, unchanged). THE CASE tests/universe/seat-address.test.ts, your smallest flight at
the universe's level: the mated pair as an assembly (`a~t-dock-tandem~<tick>`, as your flight has it - assembled whole the pair
bears its first craft's id and Ann's ferry keeps it at the undock: no rename) on a SHARED host, Ann seated, her undock stamped 24
ticks ahead, and her `fineControl` taken naming the pair, stamped 8 ticks after the undock: answered 'queued', and NEVER 'dropped'
- her ferry has fine control (the island applied it at its stamp, in the member her seat is in); the pair's row a tombstone.
Its twin (`ack.seatAddress` off) red: told 'queued' then 'dropped'. FOR THE CLIENT (builder 21): your commandAddress.test.ts
"through her own undock ... every 5 control ticks" on b3f3032c or later should read `ownInputs.differs` 0 there - yours to fly.
Marked resolved by its proof on b3f3032c's export (the hand-off, F25).
