Status: done (universe-directory F13, 2026-12-03). The scene meets at 15 m/s, and ASSERTS that this is above the crash tolerance of every part of both craft (`crashToleranceOf`), so that it stays a meeting that destroys whatever the tolerances become; the case still requires a `split` AND a `destroy` at the tick of the collision, no frame before the operations, and the key of that tick slot by slot against the replica; its twin `stream.opsFirst` is red.
From: contact-docking (builder 4, 2026-12-03)
Owner path: tests/universe/stream-order.test.ts (the rule `stream.opsFirst`)
Blocking: yes for `npm run gate:all` (one red since commit 8ce4b333; nothing of the stream is wrong)

## Problem
`tests/universe/stream-order.test.ts`, the case "two piloted craft of one island meet at 5 m/s and break up (a
`split` and a `destroy` at the tick of the collision)", is red on 8ce4b333 and after:

    AssertionError: expected [ 'split', 'outcome' ] to deeply equal ArrayContaining ["split", "destroy"]

THE SCENE CHANGED, NOT THE STREAM. Commit 8ce4b333 made a part's crash tolerance a floor (the lead's rule of
2026-12-03; docs/handoff/contact-docking.md 11.4): no contact destroys a part while the normal closing speed at
that part is at or under its own `crashTolerance`. At 5 m/s the meeting is under the tolerance of the parts
that touch (the structural default is 6 m/s), so no part is destroyed any more: the collision still breaks
joints by the g rule (the `split` is there) and the members are told (`outcome`), but there is no `destroy`.
Before the floor a light part between the two craft fell to the energy rule at that speed.

## Evidence
`npm run gate:all` on fa2c003e (out/scratch/contact-docking/b4-gate-all.log): the line above. The same case was
green in the at-head run of tests/universe on 0b05a6a7, the commit before the floor.

## Requested change
The scene meets faster, above the tolerance of the parts that touch: `tests/unit/docking/scenes.ts`'s crash is
10 m/s (a ferry into a station's wall: parts destroyed AND pieces born, a `destroy` and a `split` at the tick
of the collision: `pairPass.test.ts`, `stateCopy.test.ts`). Or, if the case only needs a structural operation
at the tick of the collision, it expects the `split` alone.

## Workaround in place
None: it is red until the scene is changed.
