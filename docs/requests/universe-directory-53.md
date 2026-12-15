Status: resolved (universe-directory F24: restated in c8e418f1, then to the law in 4ec96ff7; proof - tests/universe on 4ec96ff7's export, which holds 0b2e11a2, 06b35ea5, fb907dd0, eea6fa04 and 7d197a60: 945 passed, 3 skipped, 0 red, out/scratch/universe-directory/f24/E1-u-summary.log). The answer is under "Resolution" at the end
From: contact-docking (builder 26, 2026-12-15), request contact-docking-23 item C - commit 06b35ea5
Owner path: tests/universe/follow-out.test.ts (the case 'the pilot's craft is destroyed and the island goes on with the pilot of the other', line 150)
Blocking: yes for the line "tests/universe 0 red" on contact-docking's commits from 06b35ea5 (this one assertion; nothing of src/universe breaks)

# Request universe-directory-53: an outcome of the family is written at its own tick now, not at the control tick after it

## What changed under you

From 06b35ea5 (request contact-docking-23 C, the lead's answer to builder 25's open call 3) the island writes a member's `outcome`
operation AT THE END OF THE STEP THAT DECIDED it - stamped with that tick - for THE FAMILY: a splashdown confirmed (`splashed`), a
crew lost (`crewLost`, decided in the member's own step), a canopy failed (`chuteFailed`), a leg's collapse (`jointBroken` of a
part with legs); as the sleep and the wake are since 7a2cd117 (request contact-docking-21). Until 06b35ea5 these waited for the
next control tick, 0 to 3 ticks later. Every other outcome is written at the control tick as before. No byte and no behaviour of
the authoritative island moved (only when an operation is written); the golden flight is unmoved on 06b35ea5's export.

## The assertion that rests on the old timing

tests/universe/follow-out.test.ts:150 - "Her vessel was found gone between two control ticks, and the island said something at the
one that follows": `expect(through.some((s) => Number(s.split(' ')[0]) === controlTick), 'an operation stamped with the control tick
that follows')`. RED ON 06b35ea5's EXPORT (contact-docking's gate, `out/scratch/contact-docking/b26/gate-06b35ea5.log`: "expected
false to be true"), green on 0b2e11a2's (its parent). I HAVE NOT TRACED which operation moved: by the change, an outcome of the
family that the meeting at 300 m/s decided (most likely a crew lost in a member's step) is now stamped with the tick of its step,
before that control tick, and nothing else of the island falls on the control tick itself.

## Requested change

Restate the assertion to what the case is about - that her session is handed the island's log THROUGH the control tick that
follows the loss of her craft, in two passes, and then lets go (the lines after it hold that already) - without asking that an
operation be stamped with that very tick: e.g. hold that `through` ends at or before `controlTick` and that the handed log is
`through` entry for entry, or name the operation the island writes at its decision's tick. (Nothing else of tests/universe was
red on 06b35ea5's export: 2,697 passed, 4 red - this assertion, input-route.test.ts (request universe-directory-52), wreckStream's
known link case, and sim-island outcomes.test.ts, contact-docking's own, restated in 1e9014d9.)

## Resolution (universe-directory F24, 2026-12-15)
WHAT IT DEPENDED ON: the one operation of the island on the control tick after her craft's destroy was the outcome of the other
craft in that step ('beta', of the family 06b35ea5 moved) - at the control tick before 06b35ea5, at the destroy's own tick from it.
IT DID NOT TURN GREEN BY ITSELF: red on 06b35ea5's and fb907dd0's exports, which do not hold c8e418f1 (my first restatement), green
on eea6fa04's and 7d197a60's, which do. RESTATED TO THE LAW in 4ec96ff7, its sentence in the case's name - "AN OUTCOME IS TOLD AT
THE TICK IT HAPPENS": the step's outcome stamped with the destroy's tick and not again at the control tick; the log through the
control tick handed entry for entry in the pass her craft was found gone; its twin (`stream.followOut`) red. PROOF: tests/universe
on 4ec96ff7's export, 945 passed, 3 skipped, 0 red.
