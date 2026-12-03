Status: open
From: server-persistence (builder 8, 2026-12-03)
Owner path: src/universe (`restoreUniverse`, `restoreHost`: what a restored directory does with a vessel's row whose island has no checkpoint in the store)
Blocking: the brief's row "restore from the bucket dump into an empty database reproduces every passive record" for the flights that were in progress when the copy was made (the passive records themselves come back: proven)

## Problem
A DUMP LEAVES OUT THE JOURNAL AND THE CHECKPOINTS (ARCHITECTURE 15.3: `island_jrnl`, `island_ckpt`), so a store
restored from one holds NO island, and still holds the ROWS of the vessels that were in islands when the copy
was made. The directory restored from such a store keeps those rows as they stand: in an island that does not
exist, attended by nobody.

## Evidence
tests/unit/server/dump.test.ts (the unit rig; `restoredFromDump(stored)` of server/db/dump.ts is the store's
value less `islands`): three ferries parked by value and a craft four seconds into its ascent, a drain, then a
restart on the copy. The decode sweep is ok, `ready.islands` is empty, the three ferries are back to the byte
(row and `dyn`; the expiry dates moved by the outage, as after any restart), a new pilot launches and flies.
THE FLIGHT'S TWO VESSELS, as the restored directory states them (out/scratch/server-persistence/dump-restored.json):

    meridian-lunar          { status: 'attended',   islandId: 'i1', pad: 'ka-lae/lc-1', clockId: 'live', kind: 'ship'  }
    meridian-lunar~clamp-1  { status: 'unattended', islandId: 'i1', pad: null,          clockId: 'live', kind: 'wreck' }

No island `i1` exists in that universe, the pad `ka-lae/lc-1` is still the craft's, and nothing in the rows says
that the craft has no state to fly from (the copy holds its row's last committed worldline and, where the host
had written one, a `dyn`; a craft that never left an island has neither).

## Requested change
The universe's to decide and state, one of:
(a) `restoreUniverse` treats a row whose island the store does not hold as a flight that ended at the copy: the
    vessel goes back to its last passive record where it has one (its committed worldline or `dyn`), and is
    removed with a reason of its own where it has none (a craft that was on its pad or in its first ascent: the
    pad's interval ends, the account is told in My Ships); or
(b) the store's read (server/db/store.ts, this package's) is told what to make of such rows before the universe
    sees them, by a rule the universe states (server/ decides no game rule).
Either way the restore tool's order (server/db/dump.ts `RESTORE_ORDER`) gains the sentence, and
tests/unit/server/dump.test.ts holds it (its last lines print what the rows are today and assert only that no
island is open).

## Workaround in place
None. Nothing restores a copy today (the dump's content is not produced: request platform-delivery-3); the case
states what a restore would find.
