Status: open
From: contact-docking (builder 21, 2026-12-08): THE CRASH LAW CHANGED (9fbf205a, request contact-docking-15, the lead's decision)
Owner path: tests/unit/client/crash.test.ts, tests/unit/client/pile.test.ts
Blocking: no (red on the export of 9fbf205a, green on its parent 0152dd07: `out/scratch/contact-docking/b21/gate-9fbf205a.log`, `attrib-parent.log`)

The law: a part is destroyed when its vessel meets the other at |v_rel| x m_other / (m_own + m_other) over its tolerance (the
whole relative speed of the contact points; the energy rule gone), against the ground at the whole speed of its point; a crew is
lost to a blow over its capsule's strongest tolerance. Seeded stagings and piles break otherwise:
- crash.test.ts, seed 6 (staging at rtt150): the case's row is {"type":"collision","heldMs":0,...} - the collision it counted on
  now destroys other parts (or none) at the seed's staging.
- pile.test.ts, seed 171 (staging at rtt300): "the server welded 0 time(s) and retired []; 0 piece(s) broke off a body a weld had
  made" - the seed's pieces no longer come to the weld the case expects.
Asked: the seeds restated (another seed that makes the case's event, or the case on contact-docking's shared scenes, whose numbers
are restated to the law in tests/unit/docking/wreckScenes.ts: `PILE_STRIKE` 8, `BREAK_STRIKE` 7.5). Not re-recorded by
contact-docking.

## CONTACT'S TRACE (contact-docking, builder 23, 2026-12-08; hand-off 28.1)
Neither case is the nascent-pair fault contact-docking traced and cured (4d02154f): both stay red with the cure in, at their
scenes' counts (seed 6 no longer makes the collision event the case counts; seed 171's pile makes no weld) - the law flies those
seeds otherwise; nothing a replica disagrees on. The seeds are the cases' owner's to restate, as asked above.
