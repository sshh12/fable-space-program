Status: resolved (netcode-client builder 16, 2026-12-08: the resolution is at the end)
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

## Resolution (netcode-client builder 16, 2026-12-08)
NEITHER IS THE NASCENT-PAIR FAULT, BY THE CLIENT'S OWN CHECK TOO: the replica's tick-by-tick check of each seed (builder 16's probe,
out/scratch/netcode-client/b16/probes/pileProbe.test.ts with seedCase.ts), gated on bd8c5507 (contact's cure 4d02154f and the
identity step in): seed 6 0 of 375 settled ticks unexplained, seed 171 0 of 408, each stream; no resync, reversal or correction.
- CRASH SEED 6 RESTATED (bd8c5507): by the law the stack falling back on its pad breaks into fewer pieces (40 outcomes where
  91, 16 collisions where 44) and the stated-pose stream no longer overtakes them - as the case said it would fail and say: the
  line holds on both streams and the case is the compact one on each. crash.test 6 of 6, each stream.
- PILE SEED 171 RESTATED (the commit after 78dc7cdd): no seed makes the case's event - every staging of seeds 0 to 1,497 (500 runs,
  every profile; `b16/weld-all-*-bd8c5507.txt`) welds nothing under the law, where 171 did before it. The case now holds what the
  seed flies (a staging's break-up behind 300 ms, nothing welded, the picture by the line's rules), its title says so, and the
  weld's picture is held at the replica's level only, by the two shared-scene cases (restated for the identity step:
  netcode-client-14). A weld flown over the wire waits for a scene that makes one there. pile.test 4 of 4 on an overlay of
  a154a003, each stream.
The seeded line's move itself, bisected on exports: on 0152dd07 seeds 0 to 99 are builder 15's in every record; on 9fbf205a they
are e7d4c6d6's (and bd8c5507's) - the law moved them.
