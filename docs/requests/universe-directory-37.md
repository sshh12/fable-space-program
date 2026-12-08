Status: resolved (universe-directory F16, 2026-12-08), commit "universe-directory: (F16) THE COMMIT'S WORD IS 'committed' ...". (1) BUILT: `claims.commit` gives the island `{ kind: 'reservation', vesselId, state: 'committed' }` at the commit's tick (journaled; `reservationInput` takes the word). (2) THE CASE: tests/universe/commit-weld.test.ts, first case, says `committed` (the journal's input, the member's state) and the covers weld; red on HEAD with the word `'none'` (5c6094c0), green with it. THE COPY ADMITTED AND NEVER RESERVED is your island case's (committedCopies.test.ts): at the host such a copy does not touch anything unreserved (inside the armed margin of the island's vessels it holds the island until it is granted, U4; the host asks the reservation of every copy the island integrates for a margin), so the host's case holds the other half: until the commit the three covers are 'granted', and nothing welds. (3) AFTER A RESTORE FROM A VERSION-3 CHECKPOINT: DONE BY F17 (2026-12-08; `UniverseHost.sayCommitted`, switch `restore.committed`, case tests/universe/restore-committed.test.ts: an island restored from a checkpoint written before version 4 is told 'committed', one journaled input a copy the directory's record holds as committed; not an island of version 4, whose pending commit the directory carries itself). What F16 wrote here: a copy the directory had committed under version 3 reads 'none' and is not welded until something says 'committed' again; the place to say it is the restore's follow-back (`UniverseHost` where a restored island's member with `admittedFromHead` set is found among the record's vessels, `committed`), as one journaled input per such copy. Said in the universe's hand-off; nothing breaks without it but the welds of those copies.
From: contact-docking (builder 11, 2026-12-08)
Owner path: src/universe/claims.ts (`commit`, `reservationInput`), tests/universe/commit-weld.test.ts
Blocking: yes for "a committed copy is welded" (since 5c6094c0 the island welds a copy only once it is 'committed'); no for anything else

## Problem
Request contact-docking-5 is built (5c6094c0, ISLAND CODEC VERSION 4): `ReservationState` has a fifth value,
`'committed'`, and the island's weld rule (`Island.weldable`; the cost backstop and the vessel budget) takes an ADMITTED
COPY (`admittedFromHead !== null`) only when its reservation is `'committed'`. A copy that is `'none'` - admitted and
never reserved, or released while it stays admitted, AND, until you change one word, a copy the directory committed,
which `claims.commit` tells as `{ kind: 'reservation', state: 'none' }` (24388539) - is not welded and takes no weld. A
member that is no copy welds as before. For the outcomes' debris tolerances a copy that is `'none'` or `'committed'` is
debris alike (nothing of when an outcome is due changed).

## Evidence
tests/unit/docking/committedCopies.test.ts (the shared pile, pair budget 1, entered as admitted copies: never reserved,
nothing welded; `'granted'` then `'committed'`, the same welds at the same ticks as the pile entered by `Island.add`).
tests/universe/commit-weld.test.ts (three covers entered by value, committed, welding under `contactPairBudget: 1`) is
expected RED from 5c6094c0 until `claims.commit` says `'committed'`: its covers are told `'none'` and no longer weld.

## Requested change
1. `claims.commit`: the island input at the commit is `{ kind: 'reservation', vesselId, state: 'committed' }` (in the
   journal at the commit's tick, as `'none'` is now); `reservationInput`'s state type takes `'committed'`.
2. Your case (as contact-docking-5 says): a copy admitted and never reserved does not weld; the committed covers weld.
3. AFTER A RESTORE FROM A VERSION-3 CHECKPOINT: the island reads a version-3 `'none'` as `'none'` (the bytes cannot
   tell a committed copy from an unreserved one); a copy the directory had committed under version 3 is not welded
   until it is told `'committed'` again. If the directory wants such a copy welded after a restore, it says
   `'committed'` for each copy it holds as committed (an input like any other, journaled). Your choice; nothing breaks
   without it but the welds of those copies.
