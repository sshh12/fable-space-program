Status: done (the lead, 2026-12-02: the three ceilings are in tests/browser/integration/budgetTable.ts and the two expected lines of tools/dev/budget-table.test.ts; the third, the coast's whole ocean at 1.11, is granted with the other two: the same 0.08 ms of the same pass)
From: ocean (visual round of 2026-12-02; the lead's waiver of 2026-12-02 on the near pass)
Owner path: tests/browser/integration/budgetTable.ts (the lead: `NAMED_WAIVERS`), checked by tools/dev/budget-table.test.ts
Blocking: yes for `tools/dev/budget-table.test.ts` ("are exactly the leadWaiver entries of the ocean's perf spec"): it fails until the table's copy says what the spec says

## Problem
The lead granted a waiver of the cost of the mirror's cloud terms on the near pass until the ocean's next round
and had the ceilings of `tests/browser/ocean/ocean.perf.spec.ts` raised. `NAMED_WAIVERS` holds a copy of those
ceilings, and the unit test compares the two.

## The change
In `tests/browser/integration/budgetTable.ts`, the ocean's rows of `NAMED_WAIVERS`:

| line | ceiling was | ceiling is |
|---|---|---|
| `splashdown, near pass` | 0.73 | 0.76 |
| `coast 60 m, near pass` | 0.94 | 0.99 |
| `coast 60 m, ocean` | 1.03 | 1.11 |
| `splashdown, ocean` | 0.9 | 0.9 (unchanged) |

The lead named 0.76 and 0.99. The third follows from them: the coast's whole ocean is the same near pass plus the
FFT, the wake and the reactive pass, and its median stood at 1.072 ms where the near pass stood at 0.980 (batch of
2026-12-03 02:39Z); without the terms' 0.079 ms it is 0.993, under its old ceiling. The splashdown's whole ocean
(0.847 ms p50) keeps its ceiling of 0.9.

## Evidence
`out/scratch/ocean/batch5.log` (pages of ba41eee7, Chrome 158), `ocean.perf.spec.ts`: near pass p50 0.755 ms at the
splashdown and 0.980 ms above the coast; the profile on the same commit 0.759 / 0.982 as shipped and 0.676 / 0.903
with the chunk built without the mirror's cloud terms (2026-11-12: 0.688 / 0.888).

## Until when
The ocean's next round, whose first item is the cure (the mirror's two cloud lookups on a coarse grid in a compute
pass of the ocean's own, read by the near pass with one bilinear tap; `docs/handoff/ocean.md` 17.10, item 1). The
three ceilings then go back to 0.73, 0.94 and 1.03 in both files.
