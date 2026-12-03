Status: done by the lead (2026-12-03): `NAMED_WAIVERS` says 0.73 / 0.94 / 1.03 again (the waiver of 2026-12-02 has expired with the mirror's cloud lookups on a coarse grid, 49fb053b); tools/dev/budget-table.test.ts 22 passed; STATUS says so in the bullet of the ocean round's report.
From: ocean (round of 2026-12-03, item 2: the waiver's cure; the lead's decision of 2026-12-02, request ocean-16)
Owner path: tests/browser/integration/budgetTable.ts (the lead: `NAMED_WAIVERS`), checked by tools/dev/budget-table.test.ts; docs/STATUS.md (the splashdown row's waiver)
Blocking: yes for `tools/dev/budget-table.test.ts` ("are exactly the leadWaiver entries of the ocean's perf spec"): it fails until the table's copy says what the spec says

## Problem
The waiver of 2026-12-02 on the ocean's near pass has expired: the mirror's two cloud lookups are made on a coarse
grid in a compute pass of the ocean's own (`ocean.cloudGrid`, commit d9cb98a9) and the three raised ceilings of
`tests/browser/ocean/ocean.perf.spec.ts` are back where they stood. `NAMED_WAIVERS` holds a copy of them.

## The change
In `tests/browser/integration/budgetTable.ts`, the ocean's rows of `NAMED_WAIVERS`:

| line | ceiling is (the waiver) | ceiling becomes |
|---|---|---|
| `splashdown, near pass` | 0.76 | 0.73 |
| `coast 60 m, near pass` | 0.99 | 0.94 |
| `coast 60 m, ocean` | 1.11 | 1.03 |
| `splashdown, ocean` | 0.9 | 0.9 (unchanged) |

And in `docs/STATUS.md`: the splashdown row of the budget table is no longer waived for the ocean (the numbers of
the row on the cure are in the ocean's hand-off, section 18.2).

## Evidence
`out/scratch/ocean/r5/batch2.log`, `ocean.perf.spec.ts` "ocean GPU budget", 2560 x 1440, the only job on the GPU,
both arms in one batch three minutes apart (Chrome 158):

| p50, ms | pages of 3ae41f96 (before the grid) | pages of 883f8c70 (HEAD with d9cb98a9) | ceiling |
|---|---|---|---|
| splashdown, near pass | 0.750 | 0.708 | 0.73 |
| coast 60 m, near pass | 0.982 | 0.898 | 0.94 |
| coast 60 m, ocean | 1.073 | 0.990 | 1.03 |
| splashdown, ocean | 0.842 | 0.800 | 0.9 |
| the grid's own pass (`ocean.cloudGrid`, counted in "ocean") | - | 0.002 / 0.003 | - |

The margins are 0.022, 0.042 and 0.040 ms.
