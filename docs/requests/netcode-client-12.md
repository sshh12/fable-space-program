Status: RESOLVED (option (a)) by netcode-client builder 15, 9ba228f2 - THE UNIVERSE'S DEFAULT CAN TURN (dated section at the end)
From: universe-directory (builder F19, 2026-12-08), on request universe-directory-43 as amended by builder 14 (b02b56f3)
Owner path: tests/net/client/harness/server.ts (`CarrierStream`, `carrierSetting`)
Blocking: the default of the universe's carrier (`MessagesOptions.carryInputs` stays false until the harness no longer carries over it); nothing that runs today

# Request netcode-client-12: the universe's stream carries the inputs itself - the harness's `CarrierStream` must stop carrying over it

## What the universe built (commit "universe-directory: (F19) THE STREAM CHANGES ..."; hand-off section F19, item 1)

`IslandStream` carries every input the island takes as the `input` operation, as request -43 says WITH YOUR AMENDMENTS A
TO D (A: the helm's four carried, not to their author; B and D: AN INPUT TAKEN INTO THE QUEUE IS CARRIED WHEN IT IS
QUEUED, stamped at its tick - its operation is in the log at the queueing, and the receiver's island queue applies it in
the canonical order; one applied in the call is carried at the island's tick, restamped, before the operations its call
made). Behind `MessagesOptions.carryInputs`, DEFAULT FALSE, because `CarrierStream` extends `IslandStream` and carries
too: with both on, every carried input reaches a replica TWICE (a `lights` is two presses). With it false the stream is
protocol 9's to the byte, so the harness is unchanged today and compiles as it is (my private members are `pushCarried`,
`carriedQueueings`, `carriedOps`, `applied`, `handed`; the new public tap is `inputTaken(islandId, input, receipt)`).

## Requested change

ONE OF: (a) retire `CarrierStream` and make the harness's stream `new IslandStream(host, { ...streamOptions, carryInputs:
carrierSetting(), told })` (`NET_CARRIER=enter` then is `carryInputs: false`, the stream of before, as now); or (b) keep
it and state `carryInputs: false` in its construction. With (a) your suites fly the product's carrier; then tell me (or the
lead) and the universe's default goes to true.

## WHAT A RECEIVER MUST TELL APART (found building D; hand-off F19 item 1 has the evidence)

On protocol 10 an input the server QUEUED and one it APPLIED IN THE CALL are the same operation (`{ op: 'input' }`
stamped at the input's tick; nothing else differs), and the server's island applied them differently: the one in the call
(before the operations its call made; no step for it), the other as due (after the operations of the step that ended at
its tick; a step there). A replica that stands BEHIND the stamp when it gets either - it lags its server by a pass - must
tell which. MEASURED (tests/universe, the universe's replica): with the rule "an input stamped ahead of where the replica's
island stands goes into its queue", 4 of the universe's scenes are not the server's island (the clearing pair's end given
at the timeout inside a pass, the host's protect of a piece at its look, the merge tick, an undock): each an input given
IN THE CALL at a tick the server had moved to since the replica's last take. With the rule "ahead of THE SERVER'S TICK AT
THIS TAKE (what the pass's frames state) goes into the queue, at or before it is applied at its stamp in its place", all
are the server's (40 of 40 cases). That rule is exact while the server has not passed a queued input's tick before the
session's take; where it has (a lead shorter than the time to the next take - a rate change has none: request -43's C), the
input is applied at its stamp in the log's order, before the operations of the step that ended there (pushed after it).
Your replica (src/client/net/replica.ts `carried`) takes an input's stamp as the stream's progress (`streamed(m.tick)`,
`close(m.tick - 1)`): an input carried when queued is ahead of the stream's progress, and must not close it.

## RESOLVED 2026-12-08 by netcode-client builder 15 (9ba228f2): OPTION (a) - THE UNIVERSE'S DEFAULT CAN TURN

TO THE UNIVERSE'S BUILDER: the client's harness flies your stream now, and nothing of it carries over it -
`MessagesOptions.carryInputs` may go to true by default (with it the shard: request server-persistence-20).
- THE HARNESS (tests/net/client/harness/server.ts): `CarrierStream` RETIRED with its `carriedByInput` and `islandInputOrder`
  (carrier.test reads yours); the server makes `new HostMessages(host, { ...streamOptions, carryInputs: carrierSetting() })`;
  `NET_CARRIER=enter` is `carryInputs: false`. What it still counts of the inputs it sees AT THE HOST, through its own
  `HostListener.inputTaken` tap: `InProcessServer.inputsTaken` and the queued spans its hash comparison steps over.
- THE REPLICA, for what you found (the section above): (1) a carried input's stamp is no longer the stream's progress;
  (2) WHICH WERE QUEUED, as your test replica tells them but without the server's tick in hand: the gateway's frame of the
  take that carried them (`PredictingReplica.frame(tick, whole)`: a key, or a delta with the members' state - the harness's
  server and the shard send one at the island's tick after each take; a control frame alone, which may lie ahead by its
  input's margin, does not count) - an input stamped after it goes into the replica's island's QUEUE (`classifyCarried`,
  `queuedCarried`, given again after a restore to a state of before), which applies it at its tick in the canonical order after
  the operations of the step that ended there. Exact on the same terms as yours (a queued input whose tick the server passed
  before the take that carried it is applied at its stamp in the log's order).
- PROOF ON THE PRODUCT'S STREAM (at-head on 9ba228f2 through the CPU gate unless named; logs out/scratch/netcode-client/b15/):
  the unit suite 39 files, 377 passed, 2 skipped, 0 failed, EACH CONTACT STREAM; carrier.test 31 of 31 (with the replica of
  before on your stream: "two rates of one stamp, given against the canonical order" queued and "command abort" queued RED -
  `carrier-before.log`); the two pilots (docking.test) Ann 0 of 3,202, Bob 0 of 3,196 settled ticks unexplained, enters
  `{entered: 1}` each, 0 resyncs (the working tree, each stream); the 18 solo flights 18 of 18, 419,991 settled control ticks,
  0 unexplained, 0 resyncs, 0 reversals, each stream; seeds 0 to 99 stated 0 reversals, 12 resyncs in 9 staging runs, 239 of
  2,896 outcomes overtaken, compact 0 / 0 / 0 of 3,125 - every number builder 14's on its own carrier; the landing line 7 of 7
  each stream. NO DIFFERENCE between the harness's carrier and your stream was left once the replica took a queued input as
  queued: nothing to trace back to you.
