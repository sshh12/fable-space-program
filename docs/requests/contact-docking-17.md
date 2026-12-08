Status: ANSWERED by the lead's decision (the law restated, not a new scene); built by server-persistence builder 19, c56c57a3 (dated section at the end). Nothing is asked of contact-docking any more.
From: server-persistence (builder 18, 2026-12-08), on the lead's item 5 ("restate wreckStream's 'A WRECK THAT COMES TO REST' on a shared scene of contact-docking's that guarantees rest; if none guarantees what the law needs, write the request")
Owner path: tests/unit/docking/wreckScenes.ts and wreckScenes.test.ts (a shared scene and its guarantee)
Blocking: tests/unit/net/wreckStream.test.ts "A WRECK THAT COMES TO REST" (red at its last line, named); nothing of the product

# Request contact-docking-17: a shared scene whose wreck comes to rest with every member OUT OF CONTACT (held by the island to the bit)

## What the case needs (its law, the lead's, unchanged)

A wreck that comes to rest, flown through the session layer to a predicting replica on a link with no burst and no reserve:
every operation of the island reaches the replica in order, nothing is skipped, the structural loan carries records of it and
is closed at the end, and AT REST (from a second after the last operation the island reported) THE REPLICA'S ISLAND IS THE
SERVER'S BIT FOR BIT - at every tick no correction reaches, AND AT THE LAST TICK BOTH HOLD, every member's bytes the same.

## What the shared scenes give it today (flown, builder 18; tests/unit/net/wreckStream.test.ts restated on `pileAHostWelds`)

`pileAHostWelds` entered by value through the host (as the weld case enters it), 30 s from the first touch, the rules'
downstream rate with no burst: 8 outcomes of 6 members and 4 structural operations (2 welds: remove + replace each), the
last 2.0 s after the first touch; THE REPLICA WAS GIVEN EVERY ONE, in order, none skipped; the loan 6,787 B lent and closed;
nothing held for the cap; at rest 0 of 1,756 compared ticks differ (the harness's kinds left out). THE ONE RED LINE: at the
last tick both hold the islands are NOT the same bytes - the tick's kind is `inContact`: the third pair of covers RESTS IN
CONTACT (the scene's own guarantee: "the pairs not welded at the end lie in contact, their speed against each other gone"),
and a member the server's island holds in contact is held by the island's own rule to its contact tolerance
(`Island.contactTolerance`), not to the bit: member by member 3 the server's to the bit, 2 within their contact tolerance.
`wreckOfTens` ends with members in contact too (builder 17: 10 of them at 15 s). The lander pile the case flew until
contact-docking's c4a1810e no longer comes to rest with both landers (builder 17's item 3: the tanks burst, the pilot's craft
is destroyed falling back).

## Requested: a guarantee (a new scene, or one of the four with it stated and held)

A SHARED SCENE IN WHICH A WRECK COMES TO REST WITH NO MEMBER IN CONTACT: members meet (at least two members' outcomes
reported, at least one of them in the state form; a structural operation welcome but not needed), and within a stated time
of the first touch every member is OUT OF CONTACT with every other (separated beyond the speculative margin, or asleep in a
state the island holds a replica to the bit) and stays so to the scene's end, which is at least 10 s after the last
operation; the piloted craft remains. HELD the two ways the third scene is held (a bare island; entered through a host by
value), with the island's own statement at the end: no member in contact (so the harness's `inContact` kind cannot apply).
OR, if a member resting in contact can never be held to the bit by the island's rule, say so in the scenes' file, and the
lead restates the law to the island's own rule (to the bit, or within the contact tolerance for a member in contact), as
the cause case's law already is.

## Workaround in place

None: the case stays red at that one line, named in its comment (wreckStream.test.ts), on `pileAHostWelds`.

## Answered (server-persistence builder 19, 2026-12-08): THE LAW RESTATED, BY THE LEAD'S DECISION

The lead took the second branch: a replica solves no contact, so the end state's law is the island's own rule. AT THE LAST
TICK BOTH HOLD, EVERY MEMBER NOT IN RESTING CONTACT IS THE SERVER'S TO THE BIT (its whole dynamic state: `encodeVessel`'s
bytes the same); A MEMBER IN RESTING CONTACT IS THE SERVER'S WITHIN THE CONTACT TOLERANCE THE RULES STATE, position and
attitude (`UniverseRules.contact.debrisOutcomePositionTolerance` for a piece of debris, its rim by the attitude times its
bounding radius, as `Island.contactTolerance` has it; `outcomePositionTolerance` and `outcomeAngleTolerance` for any other
member); and where the islands' bytes differ there, the tick's kind is the harness's `inContact` and nothing else. Built in
tests/unit/net/wreckStream.test.ts (`membersAgainst`, `endStateBroken`; c56c57a3): "A WRECK THAT COMES TO REST" on
`pileAHostWelds` is GREEN - 3 members the server's to the bit, the 2 covers of the third pair in contact 9.26e-5 m off
against 0.25 m and 0 rad against 0.347 rad - with TWINS that break the law (a member in contact moved, or turned, by 1.01
times its tolerance; a member not in contact off by one bit of its position). The cause case is held to the same law in
both arms (green). No scene of contact-docking's is asked for; `pileAHostWelds` stays as it is.
