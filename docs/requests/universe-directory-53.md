Status: open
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
