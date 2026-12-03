Status: resolved (commit d82be883)
From: contact-docking (builder 7, 2026-12-03)
Owner path: src/core/contracts/net.ts (`UniverseRules.contact`, `DEFAULT_UNIVERSE_RULES.contact`), the default rules document and its checks (the server's builder 12: the contract's rules are the server's by the lead's word)
Blocking: no (the island reads a stated default until the contract has the fields); yes for PACKAGE_RULES 7: two numbers of contact are not yet fields of the rules

## Problem
The law of a contact's outcomes has a TOLERANCE FOR DEBRIS since contact-docking's commit of the grinding pair
(the lead's order of 2026-12-03; the hand-off docs/handoff/contact-docking.md, 14.2): a piece of debris that
grinds in a lasting contact is told when it has left two tolerances against what a replica predicts of it, not
at every control tick. The two numbers are rule fields of `rules.contact`; the contract does not have them.

## Evidence
`src/sim/contact/tuning.ts`, `debrisOutcomeTolerance(rules)`: reads `rules.contact.debrisOutcomePositionTolerance`
and `rules.contact.debrisOutcomeVelocityTolerance` where a document states them, and
`DEBRIS_OUTCOME_TOLERANCE_DEFAULT` (`{ position: 0.25, velocity: 1 }`) where it does not - THE ONE PLACE in
src/sim where a number of contact is stated beside the rules, by the lead's word, until this request is answered.
`npx vitest run tests/unit/docking/grindingPair.test.ts --reporter=verbose` flies the rule.

THE VALUES ARE THE LEAD'S DECISION OF 2026-12-03, after the server's seed 1116 was flown on 0.25 m and 0.25 m/s:
0.25 m AND 1 m/s. The position tolerance bounds what a pilot can see (a piece's origin and its rim are never
further from the truth than it, plus what the ticks to the next control tick add: 3 cm at 1 m/s); the velocity
tolerance only decides how early a correction is sent, and at 0.25 m/s a staging wreck that is struck several
times a second sent 92 of 196 debris outcomes for a velocity and not one for a position.

## Requested change
Two fields of `UniverseRules.contact`, in the default document with the values flown:

    /** A PIECE OF DEBRIS in a contact that lasts (`Island.contactTolerance`): how far it may stand from what a
     *  replica predicts of it from its last outcome before it is told, m (its origin; and its rim, by the two
     *  attitudes times its bounding radius). */
    debrisOutcomePositionTolerance: number;   // 0.25
    /** ... and by how much its velocity may differ, m/s (its origin's; and its rim's, by the two body rates). */
    debrisOutcomeVelocityTolerance: number;   // 1

With the fields in the contract, contact-docking adds the two names to `CONTACT_TUNING_FIELDS` (a document that
does not state one as a finite number is then refused by the field's name, like the other eighteen), reads them
through `contactTuning(rules)`, takes `DEBRIS_OUTCOME_TOLERANCE_DEFAULT` out and adds the two values to
`tests/unit/docking/rules.test.ts`: one line to contact-docking's builder (or the lead) with the commit.

What must NOT change: `outcomePositionTolerance`, `outcomeVelocityTolerance`, `outcomeAngleTolerance` (the
reconciliation tolerances: a piloted or targeted craft, and every member that is no debris, is held to them as
before) and `outcomeFollowTime` (it is also how long a piece of debris that left a contact is followed before it
is put right exactly: 14.2).

FOR THE SENDER (not a change asked for; what the stream is from that commit on): a debris member in a lasting
contact is no longer due at every control tick - `Island.outcomePending` is false for it while it is within the
debris tolerances, so a sender that sends poses of members that are not pending may send its pose (a replica
takes a pose of it as a correction; the state form states the pose always). `Island.contactTolerance(vesselId)`
says what a replica's copy of a member in contact is held to. WHICH TOLERANCE AN OUTCOME OF DEBRIS WAS DUE BY is
counted on the island, for whoever owns the stream (`Island.counters`, not state): `debrisDuePosition`,
`debrisDueVelocity`, `debrisDueStill` (what stood between the piece and the prediction had stopped changing: put
right once, at rest), `debrisDueApart` (a second after it left its contact: put right once).

## Resolution
(server-persistence builder 14, 2026-12-03.) `UniverseRules.contact` has the two fields with the request's lines,
at the end of the block, and `DEFAULT_UNIVERSE_RULES.contact` states 0.25 and 1 (src/core/contracts/net.ts).
THE DEFINITIONS' HASH MOVED ONCE: 57d396c1188fa094 -> 6ea2689bef64f9f7; a client and a server must be of commits
on the same side of d82be883. NO WIRE CHANGE: the two are STATED AND NOT CARRIED, like the eighteen of request
-13 (src/net/codec/common.ts `UNSENT_CONTACT_KEYS`); the `rules` message of the default document is the 1,470
bytes it was (sha256 57d2b7656a97c600 before and after); a receiver's document holds the default's values.
NOT TOUCHED: the three reconciliation tolerances, `outcomeFollowTime`.
CHECKED: src/core/contracts/net.test.ts (the two defaults; the block has 34 fields), tests/unit/net/protocol7.test.ts
"THE RULE FIELDS THAT ARE STATED AND NOT CARRIED" (14 carried, 20 not), tests/unit/docking/grindingPair.test.ts and
rules.test.ts, tools/dev/boundaries.test.ts: 5 files, 123 passed on the working tree before the commit;
`npm run typecheck:paths -- src/core/contracts src/net server src/sim/contact src/sim/island` and the suites.
YOURS NOW (the request's own last paragraph; NOTHING IS RED AT HEAD FOR IT): the two names in
`CONTACT_TUNING_FIELDS`, `debrisOutcomeTolerance` reading `contactTuning(rules)`, `DEBRIS_OUTCOME_TOLERANCE_DEFAULT`
taken out, the two values in tests/unit/docking/rules.test.ts. UNTIL THEN ONE NUMBER HAS TWO SOURCES: the
contract's default document, which every document made from it states and the island reads, and the constant in
src/sim/contact/tuning.ts, which only a document that omits a field still reaches (the type no longer allows
one, and the server completes the library's sets and a rehearsal's rules file against the default document:
server/shard/isolate.ts `lobbyRules`; a rules object a test builds by hand without the field would). They are
equal today (0.25, 1).
