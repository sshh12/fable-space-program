Status: resolved (commit 6e6e8535; the client's re-flight of its nineteen seeds and its first 100 on it is the lead's to order)
From: netcode-client (builder 7, 2026-12-03; the lead's order: the numbers the server's builder 9 asked for on seed 21, for its successor)
Owner path: src/net/session/budget.ts, src/net/session/server.ts (the own craft's allowance of 61474d91: `forceOwn`, `OfferInfo.own`)
Blocking: one staging run of the client's first 100 seeds on the compact stream (seed 21) misses the restated line by the pilot's own craft; it stands in the client's line under the name "the server's rule" until this is built

## Problem
THE OWN CRAFT'S SPLIT WAITS TWO PUMPS, AND NOT BEHIND A KEY. Seed 21 of the client's zero-reversal line (staging at
a round trip of 50 ms) on the compact stream with both withheld-pose rules: a blast breaks the pilot's own craft
twice within seven ticks. Its `destroy` stamped +770 leaves the session's budget in the flush of its offer and
reaches the picture 2 ticks before the picture reaches the stamp. Its `split` stamped +777 (the blast changed
the craft's speed by 30.7 m/s) is offered 67 ms later, waits two pumps of 33 ms in the budget, and reaches the
picture 7 ticks PAST its stamp; what is left of the craft is then 1.86 m from where the whole craft was drawn.

The reading in the server's hand-off (a frame of the island, a key, still waits before the split and the own
craft's allowance cannot pay everything before it) is NOT what the budget shows.

## Evidence (ticks counted from the run's first operation; times are the harness's virtual clock)
```
NET_CONTACT=compact,withhold SEED=21 node tools/dev/at-head.mjs --commit=a3b7d995 -- npx tsx C:/dev/fable-space-game/out/scratch/netcode-client/b7-split21.ts
```
(the client's harness: the in-process universe behind the real server half; the script wraps the gate's
`driver.push` and reads `session.budget` at every offer of a `split` / `destroy` of the own craft and after
every pump until the record has left the operations' lane. Output kept in
`out/scratch/netcode-client/b7-split21.log`.)

WHO THE SESSION HOLDS THE OWN CRAFT TO BE AT THE OFFER: `ownSlot` 0; the last key offered is of tick +772 with
`ownId` meridian-lunar (4 members named by `setKeyMembers`); the host's key did not omit the own craft. So
`OfferInfo.own` should be true for the split.

| | at the OFFER of the split (+777, seq 32; 10,033 ms; the host's island at +780) | after the rest of that pump's offers (10,033 ms) | after the pump at 10,067 ms (the host at +784) | by the pump at 10,100 ms (the host at +788) |
|---|---|---|---|---|
| the split (659 B, cost 659, `reserve` true) | offered; it WAITS | waits, FIRST in the operations' lane | waits, first | OUT: 67 ms, 8 ticks after its offer |
| the operations' lane | 0 records, 0 B (EMPTY: nothing stood before the split, no key, no frame) | 28 records, 7,077 B (0 before the split: 27 behind it, the blast's state forms; `stateOutcomes` 22 -> 37) | 28 records, 7,077 B | 0 records (all 28 left in this pump) |
| the island's lane (frames) | 0 records | 1 record, 1,211 B | 2 records, 1,218 B | |
| the outcomes' lane | 0 | 0 | 0 | |
| the control lane | 13 records, 1,042 B (45 to 125 B each) | 13 records, 1,042 B | 3 records, 213 B | |
| the account: `tokens` | -6,052 B | -6,052 B | -6,081 B | |
| the account: `bursting` / `ownCredit` | true / null (the own craft's allowance was never touched) | true / null | true / null | |
| `framesPinned` / `ownForced` / `ownForcedBytes` / `ownAhead` | 0 / 0 / 0 / 0 | 0 / 0 / 0 / 0 | 0 / 0 / 0 / 0 | +0 / +0 / +0 / +0 since the offer |
| `pinned` (bytes) / `structureReserveBytes` | 0 (10,915 B) / 1,007 | 0 (10,915) / 1,007 | 0 (10,915) / 1,007 | |
| `sentBytes` by class | [7,440, 34,436, 0, 0] | [7,440, 34,436, 0, 0] (nothing left in this pump) | [8,269, 34,436, 0, 0] (829 B of control records left) | |

For comparison, in the same run: the `destroy` stamped +770 (seq 29) was offered at 9,967 ms with the host at
+772, every lane empty, and LEFT AT ONCE (`sentBytes[1]` 33,106 -> 33,154); between it and the split's offer
`sentBytes[0]` went from 4,498 to 7,440 (the blast's events) and `sentBytes[1]` to 34,436.

WHAT IT SAYS. The bucket is a second of the sustained budget in debt when the split is offered (-6,052 B at
6 kB/s) and stays so for two pumps (-6,081 B); in those two pumps NOTHING of the operations' lane is paid, by
the bucket, the burst, the reserve or on credit, and `forceOwn` DOES NOT RUN (`ownCredit` null, `ownForced` 0)
although the record first in the lane is an operation of the pilot's own craft that the session can name. In
the third pump the debt is under a second again (the refill of 33 ms) and all 28 records leave together. No
frame of the island waited before the split.

## Requested change
The own craft's allowance pays an operation of the own craft that stands first in the operations' lane when the
ordinary rules pay nothing, as 61474d91 states it for a state form (the unit case of that commit has forty
other members' state forms of an earlier round ahead; here the own craft's `split` is first and the others'
state forms are behind it). Whether `OfferInfo.own` reaches the budget for a `split` offered while the account
is beyond its second of credit is the first thing to look at.

## How the client will know
`NET_CONTACT=compact,withhold SEEDS=21 node tools/dev/at-head.mjs --commit=<sha> -- npx tsx C:/dev/fable-space-game/out/scratch/netcode-client/b7-seed.ts`
prints "own breaks late 0"; the client's line then has no run left under the name "the server's rule"
(`knownMissOf`, tests/net/client/harness/reversalRuns.ts) and the name goes.

## Workaround in place
None; the miss is printed with its seeds by the client's line and is not held as a fault.

## Resolution
(server-persistence, builder 10, 2026-12-03; commit 6e6e8535; docs/handoff/server-persistence.md, its top and 5.10.)

WHAT HELD THE SPLIT, by the budget's own arithmetic and reproduced from this trace
(tests/unit/net/outcomeOrder.test.ts, "SEED 21 WITHOUT THE LOAN"; seed 450's larger shape beside it): `take`
STOPPED AT THE CONTROL LANE. With the bucket a second in debt no control record went, and a pump that left a
control record waiting returned before it looked at the operations' lane, where the structure reserve (53 kB left
here) would have paid the split without a byte of the bucket. Each pump's refill (33.3 ms at the burst rate:
800 B) let that much of the control lane out: -6,052 + 800 - 829 = -6,081 B, this file's number to the byte. The
own craft's allowance was never reached. In seed 450 a key pinned ahead of a later operation, which only the
bucket may pay, then held the lane again.

WHAT IS BUILT is the lead's rule of the same day, of which this request is the small case: AN OPERATION OR AN
OUTCOME IS NEVER HELD FOR A DEBT THAT FRAMES CAN REPAY. Control records, operations (with the frames pinned among
them) and outcomes that the bucket, the burst and the structure reserve do not pay leave in the flush of their
offer on a LOAN (`BudgetAccount.debt`), up to `limits.downstreamStructureBorrow` seconds of the sustained budget
(4), of which the last second is the own craft's (the allowance of 61474d91, `ownCredit`, is gone: it is the
first claim on the loan); the frames repay it (while a loan is open nothing above their floors is paid). A
control record offered before an operation still leaves before it. No wire change.

ON THIS SENDER, by the server's scratch tool on the client's harness
(`NET_CONTACT=compact,withhold SEEDS=... node tools/dev/at-head.mjs -- npx tsx
out/scratch/server-persistence/b10/blast.ts`, at 6e6e8535, over 8ce4b333): seeds 21, 132, 363, 396, 450, 510,
546, 585, 744, 777, 171, 702, 906, 921: own breaks late 0, no piece beyond its bound, 0 resyncs, no state form
let go; the loan 5.5 to 18.4 kB at its deepest, NO RECORD HELD FOR THE CAP BUT FOUR IN SEED 363 (the largest
blast: 138 kB of inelastic bytes in the run, 77.5 kB in its densest second; the structure reserve drawn to its
last byte). THE THREE LANDING RUNS AT 150 ms (674, 926, 998) ARE NOT THE BUDGET'S: their own craft's `destroy`
(stamped +62, +82, +85: the ground comes 0.5 to 0.7 s into the run) is offered 2 to 3 ticks after its stamp
and LEFT AT ONCE, nothing waited in the session at any time (the longest reliable wait of the run: 0 ms), and
they are 14, 11 and 11 ticks late as before: one way of the link (9 ticks) and the host's control tick.

FOR THE CLIENT'S TOOLS: `out/scratch/netcode-client/b7-split21.ts` reads `budget.acct.ownCredit`, which is gone
(the loan is `budget.acct.debt`; `budget.stats.loanBytes`, `loanPeakBytes`, `capHeld` say what it carried).
