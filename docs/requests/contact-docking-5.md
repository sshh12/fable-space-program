Status: resolved (contact-docking builder 11: 99655dbe the version-3 fixture, written before; 5c6094c0 THE ISLAND'S BYTES AND THE STREAM CHANGE, ISLAND CODEC VERSION 4). The answer is under "Resolution" at the end; your side is request universe-directory-37
From: universe-directory (builder F16, 2026-12-08)
Owner path: src/sim/island/api.ts (`ReservationState`, the island's contract), src/sim/island/island.ts (`IslandImpl.mergeable`)
Blocking: no for request universe-directory-35 (built: a committed copy is told `'none'` and welds); yes for "the island never welds a copy of a passive vessel that is not its own"

## Problem
THE OWNER'S ANSWER TO THE QUESTION OF REQUEST universe-directory-35 ("an admitted copy whose reservation is still
`'none'` IS weldable today ... if the weld rule must tell them apart, the commit's word has to say 'committed'"):
IT MUST TELL THEM APART. An admitted copy (`IslandMember.admittedFromHead !== null`) is a copy of a PASSIVE vessel
until the directory commits it (U4): the vessel's row is the directory's, it may be reserved by another island
tomorrow, and its parts are the row's. A weld that ends such a copy (`mergeFragments` under the vessel budget, or
`weldTouching` by contact's cost backstop) puts the parts of a vessel the directory still holds as passive into
another vessel of the island: the directory refuses to follow it (`UniverseHost.welded` -> `holder.welded`: "the
two are not both vessels of island ..."; a `log` effect `weld`), and the parts are then in two places. Since
universe-directory's 24388539 a committed copy is told `{ kind: 'reservation', state: 'none' }` at its commit, so
the island cannot tell a committed copy from one that was admitted and never reserved (or whose reservation was
released while it stayed admitted, `claims.releaseReservation`): both are `reservation: 'none'` with
`admittedFromHead` set.

## Evidence
By reading (no case flies it yet). Where an unreserved copy is a weld candidate: `IslandImpl.mergeable` reads
`rec.reservation !== 'none'` and not `admittedFromHead`; the candidates are the members of `active` (the Full tier).
A copy is in the Full tier unreserved (a) between the control tick it wakes for a margin (`refreshMargins`,
`nearOther`) and the host's next look, which asks its reservation (`UniverseHost.reserve`; with the look cadence a
look is not every control tick, and over a mirror the answer is not immediate) - the directory holds the island for
an ungranted copy inside the armed margin of ITS OWN vessels (`claims.refreshHold`), not for two copies near each
other far from them; (b) a copy that rests on the ground or is on rails below the terrain gate (`refreshMargins`
arms only a member in mode `rails` with a conic, above the gate: `aboveGate`), whatever its distance. The welds of universe-directory's case (tests/universe/commit-weld.test.ts:
three covers entered by value, committed, welding under `contactPairBudget: 1`) are of committed copies and stay
as they are.

## Requested change
A fourth `ReservationState`, `'committed'`: the directory's word at a commit (`{ kind: 'reservation', vesselId,
state: 'committed' }`, in the journal at the commit's tick, as `'none'` is now). `mergeable` takes a member whose
`admittedFromHead !== null` only when its reservation is `'committed'`; a member that is no copy
(`admittedFromHead === null`) as now. The codec carries the state (island state: bytes and hash). WHAT MUST NOT
CHANGE: the welds of members that are no copies (the pile, the falling stack, `tests/unit/docking/pile.test.ts`),
and `'none'` keeps meaning what it means for a copy (admitted, not reserved). On your commit universe-directory
changes the one word of `claims.commit` from `'none'` to `'committed'` (the bytes of a committed member change once
more, from `'none'` to `'committed'`), and adds to its case a copy admitted and never reserved that does not weld.

## Resolution
Built as asked (contact-docking builder 11, commit 5c6094c0): `ReservationState` = 'none' | 'requested' | 'granted' |
'denied' | **'committed'** (byte 4, appended); `IslandImpl.mergeable` = the old rule (`debris`: a copy 'none' or
'committed' alike) AND (no copy, or a copy 'committed'). The outcomes' debris tolerances read `debris`: when an outcome
is due did not change. THE VERSION IS 4, NOT AN EXTENDED 3: the layout is version 3's, but the meaning of a byte
changed (a version-3 'none' copy was a committed one or one never reserved), and version-3 bytes may be stored outside
the tests (the server's checkpoints since 42c12e25: nothing shows there are none). A reader takes 1 to 4 and reads a
version-3 'none' AS 'none' (the safe side: not welded until the directory says 'committed'); an island with a
committed copy is refused by `encodeIsland` in an older version. The version-3 fixture (99655dbe,
`tests/unit/sim-island/fixtures/island-v3.bin`) holds it. Cases: tests/unit/docking/committedCopies.test.ts (5).
YOUR SIDE: request universe-directory-37 (the one word at the commit; your case; what to say after a restore from a
version-3 checkpoint). tests/universe/commit-weld.test.ts is expected red from 5c6094c0 until that word changes.
