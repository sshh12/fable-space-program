Status: open
From: capability-settings (third fix round, review 2, finding 10)
Owner path: docs/STATUS.md (the lead)
Blocking: no

## Problem
docs/STATUS.md, in the paragraph "TWO RISKS MEASURED ON 2026-12-01, NOT YET OWNED BY A PACKAGE", states the
client's CPU frame at lift-off as "12.9 ms (p95) on this machine and 26.7 ms at half its CPU speed
(capability-settings' throttle runs)". Those are the first round's numbers. The hand-off of the second round
carried two more for half speed (16.4 / 26.6 ms in one table, 21.60 / 33.98 in another), and the second
review read 15.63 / 22.21. Review 2, finding 10, asks for ONE number with its method and its spread.

## Evidence
`CPU_FRAME_LOADS=3 node tools/dev/heavy.mjs --class=gpu -- npx playwright test
tests/browser/bench/cpu-frame.perf.spec.ts --project=perf` (run10 of this package, 2026-12-02;
`out/capability-settings/run10.log`, `out/capability-settings/cpu-frame.json`): the app's page, the scripted
pilot lifting off, default settings, governor off, 2560 x 1440; the app's own timing of its frame function
over the four seconds from lift-off; each throttling rate on THREE fresh page loads, one after the other;
the value is the median load, the range is of the three. Beside it, by `tools/dev/heavy.mjs --status` at the
start and at the end of the run: all three CPU slots, the bake slot and the stack slot free.

| | This machine | Half its CPU speed (Chrome's CPU throttling rate 2) |
|---|---|---|
| The frame function, median | 6.83 ms (6.72 to 7.01) | 15.39 ms (15.28 to 15.49) |
| The frame function, p95 | 10.55 ms (10.23 to 10.74): 63 % of a frame | 25.91 ms (24.79 to 26.48): 155 % |
| of which the terrain feature, median / p95 | 2.48 / 4.28 | 4.97 / 8.89 |
| of which the simulation's steps, median / p95 | 1.25 / 1.87 | 4.08 / 7.38 |

The 21.60 / 33.98 of the second round's hand-off was a single load beside other agents' jobs; it is taken
out of the hand-off (docs/handoff/capability-settings.md, section 7).

## Requested change
In docs/STATUS.md, the line of risk (1): "at lift-off the app's main thread takes 10.6 ms (p95; 6.8 ms
median) on this machine and 25.9 ms (p95; 15.4 ms median) at half its CPU speed (capability-settings, three
loads each on 2026-12-02, ranges 10.2 to 10.7 and 24.8 to 26.5)". The conclusion of the line does not change:
at half this machine's CPU speed the frame misses 60 frames a second at its p95 (155 % of a frame), and the
terrain feature's CPU side and the simulation's steps are the two largest parts. Nothing else of STATUS is
asked to change.
