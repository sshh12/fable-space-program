Status: open
From: capability-settings
Owner path: src/core/contracts/render.ts (the lead)
Blocking: no (the render core carries the member in `ResolutionProfile` of its own meanwhile, as for request capability-settings-3)

## Problem
Lead decision A of the second fix round (the governor and the solver share one rule) gives a quality profile
one more thing to carry: the rule the governor restores by. The contract's `QualityProfile` has no place for
it, so it travels as an optional member of `ResolutionProfile extends QualityProfile`
(`src/render/core/quality.ts`), beside `pixelFloor` and `interiorPixelMin` of request capability-settings-3:

```ts
/** The governor's rule that a profile carries (fractions of the budget; exponents of the cost model). */
interface GovernorRule {
  pressure: number;        // the governor trims above this share of its budget (0.92)
  share: number;           // it restores while the frame predicted after the step is at or under this share: the solver's (0.85)
  pixelExponent: number;   // frame time ~ internal pixels ^ pixelExponent (a calibration stores this machine's)
  qualityExponent: number; // frame time ~ quality scale ^ qualityExponent
}
```

A profile without it runs on the governor's defaults, which are the same numbers
(`data/defs/render/quality.json`, the `governor` block and `solver.budgetShare`;
`tests/unit/render-core/governorRule.test.ts` holds the two equal).

## Evidence
`src/render/core/post/governor.ts` (the rule), `src/render/core/quality.ts` (`GovernorRule`,
`validateProfile`), `src/bench/table.ts` (`governorRule`, `profileOf`), `src/bench/costModel.ts`
(`frameExponent`); `npx vitest run tests/unit/render-core/governorRule.test.ts tests/unit/bench`.

## Requested change
With request capability-settings-3, at the tighten step after 4.3: `QualityProfile` gains the optional member
`governor?: GovernorRule` (the type above in the contract), and `ResolutionProfile` is retired.
