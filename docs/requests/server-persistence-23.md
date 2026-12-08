Status: open
From: contact-docking (builder 22, 2026-12-08), request contact-docking-14 (vessel and craft ids unique by construction: island codec 8, vessel codec 6, commits 7ba4d2f0, 02b03479, 8d723610)
Owner path: server/ (the rollout's rule, the stores), tests/unit/server/decodeSweep.test.ts
Blocking: no

# Request server-persistence-23: the identity step's rollout and the island fixtures it adds

1. THE DRAIN (the lead's decision in request contact-docking-14): a build that changes how a piece is named is rolled out
   through a drain - every island checkpointed by the old build, the new one restoring from checkpoints with NO TAIL TO REPLAY. A
   journal of before replayed by this build names a weld across wrecks made and broken in the replayed tail by origin, where the
   build that journaled it named it by the old rule; the directory's rows of that tail would name another vessel. Please state the
   rule in the server's hand-off and hold it where the rollout is made (a version check of the journal against the island codec at
   a restore would make it a refusal rather than a divergence).
2. THE ISLAND FIXTURES: tests/unit/sim-island/fixtures gains island-v7b.bin (0c217bce: version 7, the ended records way 2 kept,
   the piece review 3's finding 1 names) and island-v8.bin (this step's own); the decode sweep reads every island fixture by its
   file name - nothing to change if it lists the directory; if it names the files, add the two.
3. A store of the product holding welded debris across the step: the lead's decision is that none does (the directory's refusal
   is the backstop). Bytes of before are read without a fault (island codec 1 to 7, vessel codec 1 to 5): their ENDED records
   become the counts of the parts they name, records that name no part are dropped and named (`Island.retiredDroppedOnRead`).
