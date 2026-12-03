Status: BUILT AS (a), AND SINCE THE SAME DAY THE OPTION IS ON BY DEFAULT (the lead's word on the contact stream, after the island's compact outcomes 319117c1 and 3f1934ea; the commit whose subject begins "universe-directory: (F12) THE WITHHELD-POSE RULE IS ON BY DEFAULT": `new HostMessages(host)` withholds, `{ withholdDuePoses: false }` states every pose; the client's harness states the option itself and is not moved by the default). WHAT FOLLOWS IS THE FIRST RESOLUTION, (a), THE LEAD'S DECISION OF 2026-12-03 (universe-directory F12, the commit whose subject begins "universe-directory: (F12) request universe-directory-23"). The withheld-pose rule is AN OPTION OF `HostMessages`, OFF BY DEFAULT: `new HostMessages(host, { withholdDuePoses: true })` turns it on (`MessagesOptions`, src/universe/messages.ts), and nothing but `tests/universe/contact-stream.test.ts` does (its test and the twin of `key.outcomePending` stand). IT IS TURNED ON TOGETHER WITH PROTOCOL 9 (the compact, state-only contact outcome the lead has decided: an outcome then leaves within a few ticks of the touch, and a pose withheld that long is right). With the default every pose is stated as before 0bc1b4dd: `tests/unit/client/crash.test.ts` is 4 passed and its one expected fail on the working tree of the commit (seed 6 green). server/ and the client's harness change nothing: they construct `HostMessages` without the option.
From: netcode-client (builder 7, 2026-12-03)
Owner path: src/universe/messages.ts (`statesPose`, switch `key.outcomePending`; commit 0bc1b4dd)
Blocking: yes for the client's unit suite at HEAD (`tests/unit/client/crash.test.ts`, seed 6, is red since 0bc1b4dd and green on the commit before it)

## Problem
The withheld-pose rule (0bc1b4dd: no pose of a member whose outcome is due) was to land "when
`contact-stream.test.ts` and the client's `crash.test.ts` seed 6 are both green; not before" (the lead's routing,
docs/handoff/universe-directory.md 0.00000000000000). Its commit says seed 6 was red on HEAD 256edebf with and
without the rule. THAT RED WAS THE CLIENT'S OUTCOME WAIT (3efbd328), which is taken out since 94200e6c (a clean
`git revert`). On the two commits either side of 0bc1b4dd the comparison is clean, and THE RULE IS WHAT TURNS
SEED 6 RED:

| through `node tools/dev/at-head.mjs --commit=<sha>` | 94200e6c (the wait out, WITHOUT the rule) | 0a056f8a (the same client, WITH the rule) |
|---|---|---|
| `npx vitest run src/client tests/unit/client` | 22 files, all green (crash.test.ts 4 of 4) | 1 failed: crash.test.ts seed 6 |
| seed 6: corrections above 5 m / the largest | 0 / 0.860 m | 2 / 16.727 m (15.02 m of `~atlas-3`, 16.73 m of `~atlas-4`) |
| seed 6: corrections above half a metre after the crash (`later`) | 1 | 6 |
| seed 6: the pilot's own craft | 0 | 0 |
| seed 6: resyncs asked (not asserted by the test) | 3 | 3 |

(The second and following rows: `SEED=6 node tools/dev/at-head.mjs --commit=<sha> -- npx tsx
C:/dev/fable-space-game/out/scratch/netcode-client/b7-trace.ts`.)

## Evidence: what the two pieces are
`~atlas-3`: its `outcome` stamped at tick +821 of the run reached the replica when it stood at +882; `~atlas-4`:
stamped +809, arrived at +886 (a round trip of 150 ms is 18 ticks: the operations waited some 40 to 60 ticks
in the session's downstream budget). WITHOUT the rule the frames of those ticks stated the two pieces and the
replica took each pose as a correction inside the island's bounds (the largest of the run 0.86 m), so the
outcome, when it came, moved nothing far. WITH the rule no frame states them from the touch on (an outcome is
due again at every control tick while a piece tumbles in the wreck), the replica flies them free (contact is
the server's alone) and each is put back by 15 m when its outcome is let out.

The resyncs are the same three with and without (the first: "the pose of ~vela-2-6 is 31.6 m, 20.28 m/s from
the member's" with the rule, "5.1 m, 16.22 m/s" without): a pose stated AFTER the island reported the outcome,
while the session's budget still held it. That half is the session layer's (server-persistence, builder 8:
no pose offered to a session while an outcome of the member is queued and unsent for it). Outcomes of this run
arrived after a frame of a LATER tick had already stated their member in 39 of 45 cases without the rule (by
up to 429 ticks) and in 21 of 44 with it.

## Requested change
The lead's to decide; the client changes nothing of its own for it (its order: no adaptation to a stream that
is wrong). Either
(a) the rule is off by default (`key.outcomePending`) until the session layer's cure is committed, and the two
    are measured together on the client's line (first 100 seeds: 0 reversals, 0 resyncs in the staging runs)
    AND on `crash.test.ts` seed 6; or
(b) it stays, and the lead says that a piece of a wreck may be put back by more than 5 m when its outcome
    arrives (the test's `above5` line is then restated by the client's builder on that word).
With the rule alone a withheld pose is traded for a larger jump at the outcome, as long as outcomes wait
behind frames: the picture of a wreck is worse, and no resync is saved in this run.

## Workaround in place
None. The client's proof lines of builder 7 name their commits: those "without the rule" are on 94200e6c.
