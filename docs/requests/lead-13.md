Status: open
From: the lead (the reference images, 2026-12-02; docs/handoff/lead-baseline-v2.md section 34)
Owner path: src/ui/hud/** (flight-ui: the launch panel's target chip, `hud.ts` "a set target is a lit chip in the title", `hudStyles.ts`)
Blocking: no (the checkpoint is compared within a tolerance until then); it is why `sweep-app-pad` is not exact

## Problem
Under Chrome 158 (158.0.8127.107; the machine's Chrome updated itself from 157.0.8103.78 with the restart of
2026-12-02) the app on the pad is not the same picture on every load: the ROUNDED CORNERS OF THE HUD'S
"TARGET Moon" CHIP come out in one of two ways. Each load is steady in itself (its frame-exact captures are
identical); from load to load 12 pixels differ, three at each corner of the chip's border, by 16 to 18
levels. Nothing else of the frame differs between the loads: the scene, the sea under the horizon and every
other HUD element are one picture.

Under Chrome 157 the checkpoint was one picture on every load (three loads at its recording of 2026-12-02,
eight in a probe that day, ten in the ocean's proof of the same day).

## Evidence
The recording of `sweep-app-pad` on 2026-12-03 02:13 UTC (pages a snapshot of commit 2797d74e, five fresh
loads, each captured under the first-capture rule; `out/scratch/lead-records-2/record-4a.log`): "the loads
differ by up to 18 level(s) in 0.001 % of the pixels". The first load is the recorded picture; the gate's
capture of the same checkpoint 50 minutes earlier (pages of 17943005, `out/scratch/lead-records-2/gate-actuals/
sweep-app-pad.actual.png`) is the other state. The two differ in exactly these pixels (x, y, the largest
channel difference, RGB in the gate's capture, RGB in the recording):

    101  89 16   119/54/114 -> 135/58/126        183  89 16   119/54/114 -> 135/58/126
    100  90 18   170/67/150 -> 188/72/163        184  90 18   170/67/150 -> 188/72/163
     99  91 16   119/54/114 -> 135/58/126        185  91 16   119/54/114 -> 135/58/126
     99 103 16   119/54/114 -> 135/58/126        185 103 16   119/54/114 -> 135/58/126
    100 104 18   169/67/150 -> 187/72/163        184 104 18   169/67/150 -> 187/72/163
    101 105 16   119/54/114 -> 135/58/126        183 105 16   119/54/114 -> 135/58/126

They are the anti-aliased pixels of the four corners of the chip's border (the box x 99-185, y 89-105 of the
1280 x 720 picture); its straight edges, its fill and its text are the same in both.

A SECOND, SMALLER CASE in the same batch: `sweep-map-translunar` (the lab's flight HUD over the map; three
loads at 02:18 UTC, pages of e05a6efa) differs between loads in ONE pixel by ONE level of one channel: x 811,
y 691, in the body of the lower right gauge panel (THR / G LOAD / DOSE), 28/42/56 in the gate's capture and
28/42/55 in the recorded first load. It was one picture on every load under Chrome 157 too. It is recorded
as not exact with this request. The other four views with the lab's flight HUD (`sweep-hud-leo`,
`sweep-separation-debris`, `sweep-rails-warp`, `sweep-lunar-orbit`) were one picture on three loads each and
equal to the gate's capture (four loads in all), and so were the three cabin views.

## Requested change
Find why this chip's corners have two rasterisations at rest under Chrome 158 (a transition or an animation
of the lit state that is not finished or not restarted when the page reports idle; a border on a fractional
pixel; a layer that is promoted on some loads) and make the chip the same picture on every load of a paused,
deterministic page.

## Acceptance
`BASELINE_EXACT_PROBE=sweep-app-pad BASELINE_EXACT_LOADS=16 BASELINE_EXACT_CAPTURES=2 node tools/dev/heavy.mjs --class=gpu -- npx playwright test tests/browser/shell/baseline-exact-probe.spec.ts --project=functional`
prints "identical" for load 1 against every other load, and the same for `sweep-map-translunar`. The lead
then removes `notExact` from the two and records them (they become exact again).
