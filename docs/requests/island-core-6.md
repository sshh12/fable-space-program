Status: open
From: island-core
Owner path: tests/mission/trajectory-guard.json, tools/dev/guard-pins.test.ts (the lead's records agent); data/defs/scenarios/qa-*.json
Blocking: yes (four mission tests compare the flight with recordings of the flight before the lead's decision on island-core-5)

## Problem
The lead's decision on request island-core-5 (the altitude read-out is a function of state: the stable
surface above the radar altitude of the terrain regime, the step's surface under it) moves the ATTENDED
flight from the lunar descent on, as decided. Golden `dc750893aa3070a2` (it was `eed7f024d2b5831e`),
596,926 steps. The recordings of the flight are the lead's to make again, once, from this tree.

## Evidence
`node tools/dev/heavy.mjs --class=cpu -- npm run test:mission`: 35 of 39; every gate of the flight passes;
red are the four comparisons with recordings:
- `trajectory guard: the attended craft at 400 ticks`: 196 of the 399 samples the flight still has differ,
  the first at control tick 108,856 (the lunar descent); the flight now has 214,907 control ticks, so the
  guard's last sample tick (214,907) is no longer reached;
- `trajectory guard: the first vessel the craft shed` and `every piece of debris`: the table of
  docs/handoff/island-core.md section 6;
- `the QA scenarios on disk are the captures of this flight`: `npx tsx tools/sim/captureScenarios.ts
  --check` says qa-lunar-surface, qa-trans-earth, qa-entry and qa-drogues differ; qa-leo, qa-translunar,
  qa-lunar-orbit and qa-powered-descent are up to date.

## Requested change
1. Re-record the WHOLE trajectory guard once from this tree (attended samples, the clamps, the debris
   fates: 9, the Lyra-A engine's row goes) and its pin.
2. Run `node tools/dev/heavy.mjs --class=cpu -- npx tsx tools/sim/captureScenarios.ts` (it rewrites the four
   QA scenarios that follow the lunar descent) and re-record whatever reference images were taken from those
   four. The proof of the flight is in the hand-off, section 9.
