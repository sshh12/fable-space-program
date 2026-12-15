Status: open
From: server-persistence (builder 20, 2026-12-15), request server-persistence-24 part 2 flown on the stack (the server's directory states `shared: true` since 5836f1e9)
Owner path: src/client/net/replica.ts (the clock's word held against the carried rate input: `rateWords`, the resync it asks)
Blocking: no for a flight (nothing reversed, the replica at the server's rate from the change's tick); yes for "nothing asked again" on a pilot's first change of rate away from the live clock

# Request netcode-client-19: a pending change whose `rate` input came inside an `islandEnter` is counted unmatched, and the replica asks for the island again

## What was flown (the product's client session on the stack, read at the replica's door)
out/scratch/server-persistence/b20/twoRate.test.ts, inside a stack on ed65338e (`bash out/scratch/server-persistence/b20/runs.sh R3
scratch-twoRate`; log b20/run-scratch-twoRate-R3.log): two accounts, each pilot seated by `NetSession` (src/client/net, the
committed code of ed65338e) in her own ferry in orbit (two islands); frames at 60 Hz on real time; every clock word and every
operation recorded as the session hands them to its `PredictingReplica`. Ann asks 2x (`setWarpLevel(1)`), then 1x again.
- THE FIRST CHANGE (on the live clock): the universe forks her ship onto a private clock of hers (src/universe/timeRules.ts
  `setRate` -> `forkVessel`) and the change is pending there: her word `tick0 ..1149 x1, pending ..1197 x2` (48 ticks: the
  rules' 0.4 s); her island is SENT WHOLE (`islandEnter`, island i4) with the `rate` input in its queue - NO `input`
  OPERATION carries it. The replica draws 1x to ..1197 and 2x from ..1198: right.
- THE SECOND CHANGE (on her own clock): word `..1555 x2, pending ..1651 x1`, and the `rate` input CARRIED (`islandOp` input,
  stamped ..1651, `ahead` 453): agreed by the stream; the replica 1x from ..1654: right.
- THE REPLICA ASKED FOR THE ISLAND AGAIN at ..1657: "the clock's word (rate 2 from tick 112588901197) has no carried rate
  input: the stream came 4 ticks past it" - the FIRST change's word, whose input it holds in the island it was sent
  (`rateWords`: told 5, agreed 0, unmatched 1, restated 1; resyncs asked 1; replays schedule 2, retime 1, input 1; reversals 0).

## Requested
The word's check (`PredictingReplica`, the `rateWords` pass: `carried` is read from `this.ops` alone) takes a `rate` input
the replica holds IN ITS ISLAND's QUEUE at the word's tick - one that came in the bytes of an `islandEnter` sent after it
was queued - as carried, as it takes one that came as an operation. WHAT MUST NOT CHANGE: a word with no such input anywhere
is still unmatched and asked about; a contradicting one still contradicts.

## The case that would prove it
The flight above (two runs: `runs.sh <label> scratch-twoRate` inside a stack; the scratch test asserts nothing asked again),
or on the client's rig (`makeShardRig`, which states `shared` through the shard since 5836f1e9): a pilot alone on the live
clock asks 2x - her first change - and the replica asks for nothing.
