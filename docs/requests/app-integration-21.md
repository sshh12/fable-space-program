Status: NOT THE SHELL'S - WITHDRAWN AS A REQUEST TO src/shell, CURED IN src/app (b3cad5cf; the browser's word on it is M1's next run). The 238 to 269 ms in `onKeyDown` are the app's own callback: the hub's first screen asks `capabilities(vehicle, rules)` of its host, and the first analysis is the reach ladder over every body (measured in Node: 222 ms for the lunar stack, 187 of them `deltaVToOrbit` for 31 bodies). src/app/menu.ts now makes the reach cost of each body and then each vehicle's analysis one a frame behind the title's status line, so the key finds them. src/shell is untouched (the lead's word for a change there was not used)
From: app-integration-1 (builder 2)
Owner path: src/shell (shell.ts `onKeyDown` and what it builds: the hub's first screen)
Blocking: yes for "the page never stalls: no frame of 33 ms or more from the title to control on the pad" (app-integration-1's acceptance); no for the flow, which works

## Problem

THE TITLE'S KEY HOLDS THE MAIN THREAD FOR 269 ms IN THE SHELL'S KEY HANDLER. In the browser mission started
through the menu (run m2-part of app-integration-1, 2026-12-03, pages of 5c2ab542, real Chrome 158 on the RTX
5090, 2560 x 1440, the dev server), Chrome's long animation frame at the first key of the page states:

    long frame of 295 ms at 0.26 s: 269 ms event-listener DOMWindow.onkeydown (src/shell/shell.ts onKeyDown),
    of which 22 ms forced layout; 21 ms user-callback FrameRequestCallback (src/app/game.ts loop)

and the display's intervals around it are 66.6, 100.0 and 266.7 ms (frames 3, 5 and 9 after the key). It is the
first build of the hub (the key that leaves the title): the same handler for the next keys of the flow ("Choose
a craft", "Choose a pad", the briefing) leaves no long task (the legs to the pad and to the briefing have no
task of 50 ms or more).

## Evidence

out/scratch/app-integration-1/logs/m2-menu-until-maxq.log (the lines beginning `menu:`), written by
tests/browser/mission/lunar-direct.spec.ts with `MISSION_VIA=menu` through tests/browser/app/menuDriver.ts
(`watchMainThread`: `PerformanceObserver` on `long-animation-frame` and `longtask`).

## Requested change

The hub's first screen built before the key (while the title waits for its key, in pieces that fit a frame), or
the work of the handler spread over frames; and no layout read inside it (22 ms of forced style and layout).
