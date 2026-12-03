Status: open
From: home-by-role (the fix round after review 1 of bodies-activation, 2026-12-03)
Owner path: src/universe/host.ts (lines 639, 1547, 1777 at the review), src/universe/islands.ts:104 (the universe); src/sim/view/frame.ts:52 with its callers deploy/bench/derating.ts:68 and tools/audio/entryProfile.ts:56 (the session's view)
Blocking: no        (both are right by luck today)

## Problem

Two MINOR findings of review 1 (9a and 9c): places where the ROOT of the body tree still stands for a body it
was only while the library had three bodies.

- **9c. Four defaults of the universe name the root.** An event of a far object the host no longer holds, an
  island opened with no first vessel and a fate "from outside" are stated about `u.system.rootId`: the Earth
  on three bodies, the Sun on the live 32. Nothing routes by it (messages.ts:1470 reads the clock and the
  island).
- **9a. `renderRoot: 'rootBody'` means two things.** In the fake it is the home body (docs/handoff/
  home-by-role.md, section 2); in a session it is the tree's root, the star (src/sim/view/frame.ts:52). Two
  callers that ship ask a session for it: `deploy/bench/derating.ts:68` (the derating benchmark in the
  server's image) and `tools/audio/entryProfile.ts:56`. Neither reads a root position (the benchmark only
  steps). A page that asked a session for it would get a frame about the star, with no Moon in it at the pad.

## Evidence

docs/qa/v2/bodies-activation.review-1.md, 9a, 9c and the table of section 3.1.

## Requested change

- 9c: the default body by role where one is meant (`homeBodyId(defs)`, or the body of the object's last
  known sphere), or the sentence in the code that the root is meant.
- 9a: one meaning: the mode's name says what it is in a session (the tree's root), or the session's mode is
  the home body as the fake's is; the two callers state which they want.

What must NOT change: the golden flight, the universe's wire format.
