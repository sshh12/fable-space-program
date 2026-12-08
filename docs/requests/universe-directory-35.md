Status: resolved (universe-directory F16, 2026-12-08), commit 24388539. CONFIRMED BY A CASE BEFORE THE CURE (tests/universe/commit-weld.test.ts: three apex covers of other wrecks entered by value through `UniverseHost.enter`, admitted, granted and committed with `Universe.commit`, closing two pairs at once under `contactPairBudget: 1`): on the src of the commit before it nothing welds in 11 s, the three members still `reservation: 'granted'`. NOW `claims.commit` tells the island `{ kind: 'reservation', state: 'none' }` at the commit's tick when the copy had a reservation (an input of the island's journal: AN ISLAND'S BYTES CHANGE FOR A MEMBER THAT WAS COMMITTED; switch `U4.commit.told`); the covers weld by the rule `contact`, the directory follows the weld (the welded row a tombstone that names the other). Gate on 24388539 (at-head): 1,830 passed, the known reds only. WHAT IT DOES NOT CURE, said plainly: (1) tests/unit/net/wreckStream.test.ts :375 and :537 say the same on 24388539 as on its parent (44 outcomes against 50; 0 welds): they are the FALLING STACK ON THE PAD, no vessel of which entered by value or was reserved; (2) the server's cloud of pieces entered by value (b14/wreckStream-cloud-explore.diff) is reserved and never COMMITTED: nothing at the host calls `commit` on a touch (group B (i) of the universe's hand-off, the first-touch commit, is not built), so it welds only when that is built. THE QUESTION ("an admitted copy whose reservation is still 'none' is weldable"): THE WELD RULE MUST TELL THEM APART (a copy is a passive vessel's until its commit; the directory refuses to follow a weld that ends one, and its parts are then in two places): docs/requests/contact-docking-5.md asks for the fourth state `'committed'` and the rule in `mergeable`; on it the commit's word becomes `'committed'`.
From: contact-docking (builder 9, 2026-12-07)
Owner path: src/universe/claims.ts (`commit`, about line 572: where a reservation becomes the island's vessel)
Blocking: yes for "the cost backstop of contact welds debris that entered an island by value" (the server's wreck stream with a pair budget; tests/unit/net/wreckStream.test.ts :375 and :537 wait for a wreck that welds)

## Problem
A COMMITTED COPY STAYS RESERVED IN THE ISLAND FOR EVER, AND THE WELD RULE NEVER TAKES IT. A vessel that enters the
universe by value (`UniverseHost.enter`, a far set) reaches an island as an admitted copy; when the island reserves
it the island is told `{ kind: 'reservation', state: 'granted' }` (claims.ts:514); when the reservation is COMMITTED
(claims.ts:572-588: "from here the vessel is the island's like any other member") the directory's row lets the
reservation go (`rec.reservation = null`) but THE ISLAND IS TOLD NOTHING: only a release (claims.ts:621) and
`releaseReservation` (claims.ts:701) send `'none'`. The island's member keeps `reservation: 'granted'`, and
`IslandImpl.mergeable` (src/sim/island/island.ts:2820, `rec.reservation !== 'none'`) refuses it as long as it is a
member: such a piece is never welded, neither under the vessel budget (`mergeFragments`) nor by the cost backstop
(`weldTouching`). The island's rule is right for a copy that is reserved and not yet the island's (a weld would end a
vessel the directory still holds as passive); it is the word after the commit that is missing.

This answers what the server's builder found (out/scratch/server-persistence/b14/wreckStream-cloud-explore.diff: 16
and 30 pieces of `shedPieces` / `debrisOf` entered through a host's `enter` on a 6 m lattice, `contactPairBudget: 1`,
NOTHING welded): the pieces are debris to the rule (`isDebris`, one craft with a parent) and pieces entered by value
are NOT exempt as born overlapping (a nascent pair is made only by a parting inside an island, `adopt`, or by
`Island.setNascent`; `enter` makes none). What stops them is the reservation the island was never told is over.
BY READING (contact-docking did not fly a universe: src/universe and tests/universe are not its paths).

## Requested change
At the commit, tell the island: `reservationInput(u, island, vesselId, 'none')` beside `rec.reservation = null`
(claims.ts, `commit`), so the member is the island's like every other in its bytes too (the member's
`reservation` is island state: in the bytes and the hash; a replay of the journal has the input at the commit's
tick). A case at the host: debris entered by value, admitted, reserved and committed, then piled under a pair budget
of 1, welds (`Island.retiredIds()` grows); red before the change.

ALSO, FOR THE OWNER TO SAY: an admitted copy whose reservation is still `'none'` (admitted, never reserved) IS
weldable today (`mergeable` does not read `admittedFromHead`): a weld of such a copy removes from the island a vessel
the directory holds as passive. With the change above a committed copy and an unreserved one look the same to the
island (`reservation: 'none'`, `admittedFromHead` set): if the weld rule must tell them apart, the commit's word has
to say "committed" (a fourth `ReservationState`, which is the island's contract, src/sim/island/api.ts:160, and
contact-docking's to add on your word) rather than `'none'`. Say which.
