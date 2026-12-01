Status: open
From: island-core
Owner path: tests/mission/trajectory-guard.json, tools/dev/guard-pins.test.ts (the lead's records agent); data/defs/scenarios/qa-*.json
Blocking: yes (four mission tests compare the flight with recordings of the flight before the lead's decisions on island-core-5)

## Problem
The lead's two decisions on request island-core-5 (the altitude read-out, then every query of the step, is
a function of state: the stable surface above the terrain regime, the regime's own surface inside it) move
the ATTENDED flight from the lunar descent on, as decided. Golden `d534fd6218d2189d` (it was
`eed7f024d2b5831e`, and `dc750893aa3070a2` between the two decisions), 596,915 steps, 214,903 control
ticks. The recordings of the flight are the lead's to make again, ONCE, from this tree.

## Evidence
`node tools/dev/heavy.mjs --class=cpu -- npm run test:mission`: 35 of 39; every gate of the flight passes;
red are the four comparisons with recordings:
- `trajectory guard: the attended craft at 400 ticks`: equal up to the lunar descent, another flight from
  control tick 108,856 on; the guard's last sample tick (214,907) is no longer reached;
- `trajectory guard: the first vessel the craft shed` and `every piece of debris`: the table below;
- `the QA scenarios on disk are the captures of this flight`: `npx tsx tools/sim/captureScenarios.ts
  --check` says qa-lunar-surface, qa-trans-earth, qa-entry and qa-drogues differ; qa-leo, qa-translunar,
  qa-lunar-orbit and qa-powered-descent are up to date.

The unattended entries against the pinned guard (2 s, 500 m), as they stand in this tree:

| Entry | This tree | Against the pinned guard | |
|---|---|---|---|
| Launch clamps (`samples[].firstShed`) | | samples 7 to 11 differ by up to 8 / 5 / 17 ulp in r / v / q; with the new sample ticks, the later ones too | re-record |
| Meridian M-1 | impact 938241981.033 (18.0378, -150.3340) | +0.100 s, 62.0 m | inside |
| Launch escape system with boost cover | impact 938242084.483 (17.7584, -149.3981) | -0.008 s, 18.2 m | inside |
| Lander adapter fairing panel 1 | impact 938242345.725 (17.8859, -149.8866) | +0.125 s, 240.3 m | inside |
| Lander adapter fairing panel 2 | impact 938242344.500 (17.8886, -149.9059) | +0.100 s, 493.8 m | inside |
| Lander adapter fairing panel 3 | impact 938242344.500 (17.9059, -149.8979) | +0.100 s, 511.9 m | outside |
| Lander adapter fairing panel 4 | impact 938242345.867 (17.9025, -149.8785) | +0.175 s, 242.7 m | inside |
| Meridian M-3 | impact 938524721.174 (1.9791, -162.8788), the Moon | +0.067 s, 167.5 m | inside |
| Heron ascent stage | burnedUp 938920300.042 (34.9509, -150.7746) | -28.492 s, 262,756 m | outside |
| Lyra-A methalox ascent engine | no such fate | | remove the row (9 fates) |
| Kestrel apex cover | impact 938921042.067 (15.0554, -140.7959) | -1.767 s, 3,597.9 m | outside |
| Survivors | Launch clamps (landed, Earth), Meridian M-2 (orbiting, Earth), Heron descent stage (landed, Moon) | the same three | |

## Requested change
1. Re-record the WHOLE trajectory guard once from this tree (attended samples at sample ticks chosen
   again, the clamps, the 9 debris fates, the survivors) and its pin.
2. Run `node tools/dev/heavy.mjs --class=cpu -- npx tsx tools/sim/captureScenarios.ts` (it rewrites the four
   QA scenarios that follow the lunar descent) and re-record whatever reference images were taken from those
   four. The proof of the flight is in docs/handoff/island-core.md, section 9.
