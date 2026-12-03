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

(being written)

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
