# netcode-client: independent review 1

Reviewer: independent (did not build the package). Reviewed state: commit `84656e5a` for the package's
paths (`src/client`, `labs/net`, `tests/net/client`, `tests/unit/client`); the package's paths at HEAD
(`7846433f` when the review began) are byte for byte those of `84656e5a` (`git diff --stat 84656e5a HEAD --
src/client labs/net tests/net/client tests/unit/client src/net` is empty).

## VERDICT

IN PROGRESS (this file is written as the review goes; the verdict line is replaced when the checks are in).

## How the checks were run

- Node suites: `node tools/dev/heavy.mjs --class=cpu -- node tools/dev/at-head.mjs --commit=84656e5a --
  <command>` (an export of the commit, never the working tree). `84656e5a` contains the server's budget rule
  ("the structural loan", `6e6e8535`); the commit with the cap at 6 s had not been named when a line was
  flown unless the line says so.
- Scratch probes of the reviewer: `out/scratch/netcode-client-review/` (git-ignored), addressed by absolute
  path from inside the export.
- The browser batch: `node tools/dev/heavy.mjs --class=gpu -- npx playwright test -c
  tests/net/client/browser/playwright.config.ts` (the harness serves a snapshot of HEAD; the commit served is
  named with the result).

## Findings

(being written; the order is by severity once the review is complete)

### F-A. THE LAB PAGE DOES NOT COME UP IN CHROME ON THE COMMIT THAT IS "READY FOR REVIEW": the package's browser batch is 1 of 7 (blocker for the row "the same client bundle runs in Node and in Chrome")

- What: every flight page of `labs/net` stops in its boot at "the server worker". The worker of the page hosts
  `InProcessServer` of `tests/net/client/harness/server.ts`, whose constructor calls `contactSettings()`
  (line 99 to 102), which reads `process.env['NET_CONTACT']` with no guard: in a browser's worker `process`
  does not exist. The function came with builder 7's contact-stream settings; builder 7 flew no browser batch.
- Evidence: `node tools/dev/heavy.mjs --class=gpu -- npx playwright test -c
  tests/net/client/browser/playwright.config.ts`, pages a snapshot of HEAD = `0f4b666a` (the package's paths
  there are those of 84656e5a: `git diff --stat 84656e5a 0f4b666a -- src/client labs/net tests/net/client
  tests/unit/client` is empty). Log: `out/scratch/netcode-client-review/browser-batch.log`. Result: 1 passed
  (the identity page), 6 failed, each with
  `[test-api] the server worker: ReferenceError: process is not defined at contactSettings
  (tests/net/client/harness/server.ts:20:15) at new InProcessServer (...server.ts:103:18) at
  labs/net/server.worker.ts:60:13`, then `the boot stands at "the server worker" after 30 s`.
- Pictures: the batch wrote ONE, `out/screens/netcode-client/identity-first-load.png` (11:06 local). The other
  21 files in that directory are builder 6's of 05:28 to 05:29 (pages of 3efbd328, the codec's copier): they
  are NOT pictures of the final client and nothing may be said of the final client from them.
- Reproduce: the command above on any commit from the one that added `contactSettings` on.
- For a player: none directly (the lab is a proof page, the fault is in the test harness's server half, not in
  `src/client`). For the package: its only proof in a browser cannot be run, and "the state copy has never run
  in a browser" was still true after the package's own batch. The reviewer therefore flew the same pages with
  `process` defined for that one module (F-A2 below says how and what it showed).

## What holds (the reviewer's own numbers beside the builders')

### The seeded line on seeds the builders did not pick (seeds 1000 to 1251: 252 runs, 14 of each kind at each profile)

Command (each through the CPU gate, on an export of the commit named):
`NET=1 NET_CONTACT=<stream> REVERSAL_FROM=1000 REVERSAL_COUNT=252 REVERSAL_REPORT=<abs>.jsonl node tools/dev/heavy.mjs
--class=cpu -- node tools/dev/at-head.mjs --commit=<sha> -- npx vitest run tests/net/client/reversals.test.ts`;
read with the reviewer's own `out/scratch/netcode-client-review/sum.mjs <report>` (not the builders' script).
Reports: `out/scratch/netcode-client-review/rev-{stated,compact}-1000.jsonl` (84656e5a).

| On 84656e5a (the package's commit; the loan's cap 4 s) | THE STATED-POSE STREAM | THE COMPACT STREAM |
|---|---|---|
| reversals / pieces rejoined / vessels drawn again / staging events twice | 0 / 0 / 0 / 0 | 0 / 0 / 0 / 0 |
| staging events shown of the server's | 440 of 440 | 440 of 440 |
| threshold outcomes shown, and before the server | 14,006, none before | 14,033, none before |
| predictions open at the end | 0 | 0 |
| the island asked for again | 82 resyncs in 60 of 84 staging runs (every one "a pose out of the correction bounds"), 11 RESYNCED; 0 in the 168 others | 0 in 252 runs |
| frames ahead of a member's outcome | 1,342 of 6,276 outcomes (83 of 84 staging runs, by up to 325 ticks) | 0 of 12,690 |
| the own craft put back WHOLE by more than 0.5 m outside a stall's second | 11 runs: 9 overheat at 300 ms (0.58 to 1.29 m), staging 1191 (50 ms, 2.73 m), staging 1215 (300 ms, 10.68 m) | 9 runs, all overheat at 300 ms (0.58 to 1.29 m): seeds 1000, 1018, 1024, 1072, 1126, 1132, 1144, 1216, 1234 |
| the own craft's own break shown more than two frames late outside a stall's second | 4 landings: 1052, 1070 (150 ms: 16 ticks, 3.45 m), 1232 (150 ms: 7 ticks, 1.51 m), 1073 (300 ms: 13 ticks, 2.80 m) | the same four |
| a piece beyond max(5 m, speed x 0.3 s) outside a stall's second | 13 staging runs (the worst 33.10 m against 18.81 m, 31.22 m against 6.43 m at 0 ms) | none |
| the line's own assertion | green (the restated line is printed, not held, on this stream) | RED on seeds 1052, 1070, 1232 (finding 1) |

Beside the builders' thousand (seeds 0 to 999 on 43f52f91, before the loan): the zero-reversal row agrees
(0 reversals on both streams). On the stated-pose stream the island is asked for again in 60 of 84 staging
runs here against 325 of 334 there (the loan of 6e6e8535 is in 84656e5a and was not in 43f52f91). On the
compact stream no staging run misses the restated line here (13 of 334 there, "records that waited in the
session's budget": with the loan none of my 84 does).

## What could not be checked, and why

(being written)
