Status: open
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
