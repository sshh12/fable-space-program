Status: BUILT (universe-directory F9, 2026-12-03, the commit that changed this line: "universe-directory: (F9) rider (a)"). See "As built" at the end. TWO THINGS ARE NOW OTHERS': the `it.fails` marker of tests/unit/client/lostLever.test.ts ("REQUEST universe-directory-15 (red today)") FAILS TO FAIL since that commit and is netcode-client's to take away; the sentence of `IslandKeyMessage` in src/core/contracts/net.ts ("the exact state of every stepped vessel") is server-persistence's to bring in line (no member changed).
From: netcode-client (builder 2, 2026-12-03; the hand-off's point 10, "STILL OPEN, for the lead")
Owner path: src/universe/messages.ts (`islandKeyOf`: the lead, until contact-docking starts); the words of `IslandKeyMessage` in src/core/contracts/net.ts say the same and change with it (server-persistence owns the wire this sub-wave: no member changes)
Blocking: NO (the client ends the state by a rule of its own after two seconds and a round trip). YES for the sentence "nothing a predicting client draws of its own island is unchecked for longer than a key".

## Problem

`islandKeyOf` states the members whose `mode` is `'integrated'` and no other ("a member on rails, at rest or
Armed is a function of the tick on both sides"). That holds while the replica holds the member in the same
mode as the server. A PREDICTING replica can hold it in another: it integrates a craft that the server holds
at rest. Then no key and no delta states the craft, and nothing the server sends tells the client that what it
draws is not what is there.

The one way into that state found so far (seed 714 of the reversal line's first pass, 2026-12-02): the gateway
session drops a lever sample stamped beyond clock(up) + the round-trip allowance WITHOUT A WORD
(docs/handoff/server-persistence.md, section 0, "ACKNOWLEDGEMENTS"; request server-persistence-3 is about
that half). The pilot's throttle went up in the replica and nowhere else; the stage command that followed was
applied by both; the client's craft climbed, the server's stood on its pad with its engines at zero.

## Evidence (the failing case)

`node tools/dev/heavy.mjs --class=cpu -- npx vitest run tests/unit/client/lostLever.test.ts` (a `NetSession`
bot at 150 ms on the pad of `lunar-direct`; the harness drops the first lever sample as a gateway drops one it
cannot place). Measured: from the stage command (0.5 s after the sample) until the client took the sample
for lost (2.17 s after it was sent) the client drew its nine engines lit at 26.4 MN while the server's stood
at zero; the server sent 2 keys in that time and NEITHER STATED THE CRAFT (it holds it at rest). On this
stack the clamps hold through those two seconds, so the craft was not yet drawn away from the server's (in
seed 714, before the client had its rule, it was: five seconds, climbing). The fourth test of that file,
"REQUEST universe-directory-15 (red today): a key states the craft the server holds at rest under its pilot",
is kept as `it.fails`: it turns the suite red the day this is built, and the marker goes.

## What the client does meanwhile

`NetSession.forgetLostInputs`: a lever sample that is not acknowledged 2 s and a round trip after it was sent,
with the link up, is taken out of the replica (a replay without it: the craft is back where the server holds
it, a correction of what it climbed alone) and the levers are stated again at the next control tick
(`NetStats.inputsLost`). That covers the one way in that is known, not the state.

## Request

A key states EVERY MEMBER THAT HAS A PILOT AT ITS HELM, stepped or not (its exact pose and its control state,
as for a stepped member; a member at rest costs its 90 bytes once a second), or every member of an island
that has a pilot aboard. `PredictingReplica.pose` already compares a key's pose with the member at that tick
and sets the member to it when nothing else in the log explains the difference; with the craft in the key the
client is put right within a second, by a pose correction inside the island's bounds, and asks for the island
when the member keeps leaving (which states the seat's levers as the server holds them).

If the lead prefers the smaller change: one flag per key, "the pilot's own vessel is held at rest", is enough
for the case above; the list of members is the general one (another pilot's craft that this replica
integrates and the server does not).

## As built (universe-directory F9, 2026-12-03)

THE GENERAL FORM, without a wire member: `islandKeyOf` (src/universe/messages.ts, `statedInKey`) states every
STEPPED member, as before, AND EVERY MEMBER WITH A PILOT AT ITS HELM WHATEVER ITS MODE (`IslandMember.pilot`
not null: on rails or at rest it has the island's own pose of that tick, which a key states to the bit as it
states a stepped member's, with the seat's control state). A member that is neither stepped nor flown is in no
key, as before. `HostMessages.key` therefore answers `ownSlot` for a pilot whose craft rests.

A DELTA STILL CARRIES THE STEPPED MEMBERS ONLY (`islandDeltaOf`): a member the key states that is not stepped is
in no delta (between two keys it is the function of the tick it always was; a craft at rest costs its key entry
once a second and nothing at 30 Hz). A delta is valid against a key while THE MEMBERS A KEY STATES are those of
the key at their slots; it names each vessel by its slot, and may name fewer vessels than its key holds (the
client finds the key's vessel by slot: `NetSession`, `case 'islandDelta'`). A craft that begins to be stepped
under the same key is in the next delta against that key.

The rule's switch is `key.helmAtRest` (its twin red in tests/universe/key-helm.test.ts, 2 tests and the twin).
Run by F9 on the change: tests/unit/client (28 files green, and the one marker of this request that now fails
to fail), tests/unit/server, tests/unit/net (green), the replica suites of tests/universe (green: no
`islandEnter` more, the hashes equal).
