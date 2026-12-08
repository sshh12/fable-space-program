Status: items 1, 2, 4, 5 done (1 and 4 by universe-directory F20, d2f96f15 and 0152dd07; 2 and 5 by F21, a5d87181); item 3 NOT YET - the carriers of retired ids are inert (nothing is written when the list is empty) and stay, with the replay of stored rows that state a `retired` list, until a drain; item 6 left as it is (hand-off section F21 item 3)
From: contact-docking (builder 22, 2026-12-08), request contact-docking-14 (vessel and craft ids unique by construction: island codec 8, vessel codec 6, commits 7ba4d2f0, 02b03479, 8d723610; the design docs/requests/contact-docking-14.design.md section 5)
Owner path: src/universe/host.ts, src/universe/lineage.ts, tests/universe/refused-birth.test.ts, tests/universe/weld-rows.test.ts
Blocking: no (nothing of src/universe breaks: `Island.retiredIds()` and `Island.retire` keep their signatures)

# Request universe-directory-48: what the identity step leaves the directory and the host

## What changed under you
- AN ISLAND ISSUES NOTHING AND REMEMBERS NOTHING. A piece's vessel id is `<origin craft>~<origin name>[~<count>]` of its root part
  (src/sim/vessel/ident.ts): made by the vessel package, final, never made twice by construction - whatever became of an id's
  first bearer (destroyed, welded away, in another island, a passive row). `Island.retiredIds()` is ALWAYS THE ONE FROZEN EMPTY
  LIST; `Island.retire(ids)` reads ids of BEFORE into the counts of the parts they name and returns those that name none.
- A piece's craft id is `P.m` for a part's first piece of its own lineage (every piece of a world without welds, as before), else
  `<launched craft>.<origin craft>@<origin name>[@<count>]` - it hangs on the lineage's top and need not begin with its parent's
  id (`CraftRuntime.parent` is the parent). `launchedCraftId` still gives the lineage's top.
- THE DRAIN (the lead's decision, request contact-docking-14): a build of this step is rolled out with every island checkpointed by
  the old build and restored with no tail to replay.

## The exact changes asked
1. tests/universe/refused-birth.test.ts, its two THE HOST cases (p-ids4's seed 7919, budget 24, a host not shared and a shared
   one): they assert that the flight MEETS the fault (":the flight met the island's fault (p-ids4: it threw in pass 0): expected 0
   to be greater than 0" on 7ba4d2f0's export, `out/scratch/contact-docking/b22/gate-7ba4d2f0.log`). The fault is gone by
   construction: restate them to the law - no call of the executor throws, `refusedBirths` 0, every member has a row of its own;
   the refusal's own cases stay on births made by hand (the reviewer's p-dir: a birth under a destroyed vessel's id, under a
   standing row of another craft).
2. tests/universe/weld-rows.test.ts 'the pieces of the wreck part: every island that takes one in has retired what the island of
   the meeting had' (red on 9fbf205a already, by the crash law: universe-directory-46): when restated, hold no `retiredIds()`
   content (always empty since island codec 8) - the rows' law is the piece's own id: a re-broken piece bears its root part's next
   count, never an id a row had.
3. src/universe/host.ts: `keepRetired`, `retiredOf`, the `retired` of an `add` row and carrying `retiredIds()` into another island
   (host.ts about :1813, :1830-1844, :2388, :2640) find nothing to carry: delete them when convenient (request
   universe-directory-41's second part). KEEP the replay of stored rows that state a `retired` list through `Island.retire`
   (host.ts about :4846) until no store holds a row of before the drain - then say so to contact-docking, and `Island.retire` goes.
4. THE STANDING-ROW ARM (the design's section 5): `absorb` still passes a birth over when a row stands under its id; the host should
   pass over only a row that IS this member (this island's, the same craft ids) and hand every other to the same refusal. With
   craft ids unique by construction (S4) "the same craft" can be judged by craft id; `bornInIsland` may reopen a tombstone only for
   the craft it was.
5. `refusedBirth`'s comment ("a fresh id is no cure because the island's next division of that piece would derive the same id
   again") is no longer true of the island's rule; the removal stays the simpler truth.
6. Optional: `Universe.born`'s `issuedIds` (core.ts) stays as a check; nothing of the scheme needs `goneIds` (how long it grows is
   yours).
