Status: BUILT by server-persistence (builder 8, 2026-12-03, 53c733bb; the client's line closes it): the layer withholds BY THE VESSEL'S ID and reads the slot off the key it is offered. `ServerSession.setKeyMembers(vesselIds)` before a key is pushed (`KeyFrame.vesselIds`; the shard tells its gateway, a harness calls it where it calls `setOwnSlot`); the own craft and the distances are by id too. A host that names no members is served by the outcome's slot as before. With it: the rule is a setting (`ServerConfig.withholdPoses`, off unless stated); the own craft's outcome is first whenever it is offered (a2df50cf: tiers); an island sent whole drops its older waiting outcomes (7cc83ccc); a state-form outcome is never replaced or dropped (40b90fe5). `tests/unit/net/outcomeOrder.test.ts` holds each
From: netcode-client (builder 7, 2026-12-03)
Owner path: src/net/session/server.ts (`ServerSession.noteOperation`, `withheld`, `outcomesOffered`; commit c7f2f789)
Blocking: the line of the three cures (the client's first 100 seeds: 0 resyncs in the staging runs AND no frame ahead of an outcome); the staging seeds flown so far ask for no island any more

## Problem
"No pose of a member leaves while an outcome of that member is unsent" (c7f2f789) remembers each member whose
outcome waits BY THE SLOT THE OUTCOME NAMED (`outcomesOffered`: `island:vesselId` -> slot) and moves the
remembered slots only for a `remove` and for the `other` of a `merge`. In a break-up the member order changes
by other operations too: a `destroy` that leaves nothing of its vessel takes the member out of the island
(src/sim/island/ops.ts: `if (gone) access.depart(rec, 'destroyed')`), and a `split` or a `destroy` adopts the
pieces it makes as new members. After the first such operation the remembered slots are stale, the layer cuts
the wrong slots out of the keys and deltas it offers, and the members whose outcomes are unsent ARE STATED.

## Evidence (through `node tools/dev/at-head.mjs --commit=7d927906`, the client's harness: the real server half)
`SEED=6 npx tsx C:/dev/fable-space-game/out/scratch/netcode-client/b7-trace2.ts` (seed 6 of the zero-reversal
line: the stack falling back on its pad at 150 ms; ticks counted from the first outcome):
- when a key is handed to the session's server half, 32 OF THE 68 members the layer remembers as waiting are at
  ANOTHER slot in that key than the layer remembers: at the key of tick +101 `~vela-2-6` is remembered at slot
  26 and stated by the key at slot 18, `~vela-2v` at 27 for 19, `~m2` at 18 for 10 (eight members had left the
  island since their outcomes were offered);
- at the replica's door (`watchOutcomeOrder` of tests/net/client/harness/reversalRuns.ts, by slot from the key
  as the host made it): 73 outcomes arrive, 11 of them AFTER a frame of their own tick or a later one had
  stated their member, by up to 245 ticks. `~descent-stage`: its outcome stamped +40 was handed to the layer
  when the host stood at +41 (in order: frames up to +37 handed, none stating it); it arrived when the replica
  stood at +185; meanwhile the key of +101 (7 of the host's 16 members arrived) and 21 deltas stated it;
- none was handed to the layer out of order (0 of 216 outcomes handed after a frame of their stamp or later),
  and none arrived twice.
Seeds 0, 3 and 6 on that commit ask for NO island (each asked three times on 94200e6c and on 0a056f8a): the
cure works where the slots happen to be right. `overtaken` is 13, 11 and 11 in them.

ALSO SEEN, AND THE LEAD'S TO JUDGE RATHER THAN A FAULT OF THE LAYER: with the poses withheld a piece of the wreck
is put back by the size that reads RESYNCED when its outcome is let out (seed 6: 18.1 m of `~vela-2-3`, 23.8 m of
`~vela-2-6`, whose outcome stamped +849 arrived with the replica at +962: debris last, 0.9 s; seed 0: 20.4 m;
seed 3: 12.9 m). `tests/unit/client/crash.test.ts` seed 6 holds "no piece moves by more than 5 m" and is red on
it (request universe-directory-23 has the same picture for the host's withheld-pose rule alone).

## Requested change
`noteOperation` keeps the remembered slots true through every operation that changes the island's member
order (a `destroy` after which the vessel is gone, as the island decides it: the operation's checksum is null;
the members a `split` or a `destroy` adopts, where the island puts them), or the layer withholds by vessel id
and reads the slot off the key it is offered (the host's `KeyFrame.vesselIds` is the truth of that key; the
harness and the shard both hold it when they push a key).

## How the client will know
`tests/unit/client/crash.test.ts`, "seed 6: no frame states a member of which an outcome stamped at or before
the frame has not been sent, and the island is never asked for again" is an expected fail until `overtaken` is
0 there; the zero-reversal line prints the count per kind of run (`orderOf`).

## Workaround in place
None; the client is not adapted (its order).
