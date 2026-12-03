Status: open
From: app-integration-1 (builder 2)
Owner path: src/render/sky (the feature's `prepare` hook: `prepareSky`, `prepareImpostors`, `prepareFlare`, `probe.prepare`)
Blocking: yes for the frame-interval line of the browser mission ("no frame of 33 ms or more") in the phase of the Moon's arrival; no for the flight, which goes on

## Problem

THE ONE LONG STALL OF THE BROWSER MISSION IS THE SKY FEATURE'S `prepare`, IN ONE FRAME: 617.1 ms.

In the browser mission by URL (run m1 of app-integration-1, 2026-12-03, pages of 882ed74a, real Chrome 158 on the
RTX 5090, 2560 x 1440, `/?scenario=lunar-direct&pilot=1&view=chase&scale=1&governor=off`) the display's longest
frame interval of the whole flight is 616.7 ms, frame 7 of the first 240-frame window of the pilot's phase
`moonArrival` (the frames in which the craft enters the Moon's sphere of influence and the snapshot's frame
origin becomes the Moon). The app's frame timing (src/app/timing.ts: every stage of the frame function and every
hook of every feature, timed on the main thread) names it:

| Frame 54779 of the page | ms |
|---|---|
| the whole frame function | 620.98 |
| stage `render` (`renderer.render`) | 619.76 |
| hook `sky.prepare` | 617.09 |
| every other hook (terrain.prepare 0.62, vehicle.prepare 0.34, vfx.prepare 0.30, cockpit.prepare 0.23, ...) | under 1 each |
| stages `sim` 0.77, `views` 0.13, `hud` 0.16, `audio` 0.13, `input` 0.02 | under 1 each |

Every other frame of that window is under 17 ms, and the sky's `prepare` is 0.1 to 0.2 ms in every other phase of
the flight (for example 0.13 ms in the slowest frame of `tli:align`). So it is one-off work done synchronously in
the hook in the frame the Moon becomes the frame's body, not a steady cost. Which of the four calls of the hook
it is was not separated by this builder (no CPU profile was taken; the hook is timed as a whole).

## Evidence

`out/mission/browser-mission.json` (run m1): `windows[]` with `phase: "moonArrival"`, its `intervals` (index 7:
616.7) and its `slowest[0]` (`total` 620.975, `stages.render` 619.76, `hooks["sky.prepare"]` 617.095). The spec:
`tests/browser/mission/lunar-direct.spec.ts` (`closeWindow` keeps `window.__app.cpuSlowest()` per window). From
builder 2 on, the spec also keeps Chrome's long animation frames for the whole flight
(`tests/browser/app/menuDriver.ts` `watchMainThread`), so the next flight states it again without reading the record.

## Requested change

The one-off work of the Moon's arrival out of the frame it happens in: done ahead (the body that will be the
frame's next origin is known to the snapshot long before: the craft's trajectory names the encounter), spread
over frames, or made asynchronously as the albedo maps already are (`probe.ts` `requestAlbedoMaps`). The line it
must hold is the brief's: no frame of 33 ms or more in steady flight. A CPU profile of `/?scenario=<a start a
few seconds before a sphere-of-influence change>` would say which call it is; the app can hold such a page
still for a profile with a picture stop at the milestone `MOON_SOI_ENTER` (`window.__app.setPictureStops`).
