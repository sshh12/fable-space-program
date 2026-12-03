Status: open
From: contact-docking (builder 7, 2026-12-03; the lead's order after request app-integration-28's answer: "the session offers the rehearsal in slices")
Owner path: src/app (the menu's transit to the pad, or the work behind the title's key: where the app has turns to spare before a flight's first frame)
Blocking: no for the simulation; yes for "the ignition is not a frame of 11 ms" in the app (request app-integration-28)

## Problem
The ignition's frame is 11 to 12 ms in the `sim` stage, and five sixths of it is THE FIRST RUN OF ITS CODE (the
same ascent three times in one process: 12.0, 2.0, 1.5 ms; the hand-off of contact-docking, 13.3). A rehearsal
makes it 2.3 ms (`tools/sim/stepCost.ts --rehearse`). The session offers the rehearsal now; the app does not call
it.

## Evidence
`src/session/rehearsal.ts` (the rule in its head), `rehearse` of `@/session`;
`npx vitest run tests/unit/session/rehearsal.test.ts --reporter=verbose`; the hand-off of contact-docking, 14.3.

## Requested change
Where the app knows the scenario it will fly and has turns to spare before the flight's first frame (the transit
to the pad; behind the title's key), it rehearses that scenario's launch on THE TERRAIN AUTHORITY THE FLIGHT WILL
USE:

    import { rehearse, type Rehearsal } from '@/session';
    const rehearsal: Rehearsal = rehearse(defs, scenarioId, { terrain, presses: 1 });
    // one slice in a turn that has room for one, until it answers true:
    if (!rehearsal.done) void rehearsal.slice();          // a frame of the scratch session (0.6 ms at the mean)
    // when the flight begins before it is over, or the menu is left:
    rehearsal.dispose();

- THE FIRST `slice()` MAKES THE SCRATCH SESSION: the one piece that is not divided (what a session costs to open:
  330 ms headless on the real tiles for `lunar-direct` on its pad). It belongs where a stall is not seen (behind
  the title, before a transit's first frame), not in a frame of a camera flight. A scratch session opened with
  `launchSliceVertices` would spread its pad's collision surface like the flight's own launch does: say so if
  the app wants the option passed through (`rehearse` takes the session's options).
- EVERY LATER `slice(frames = 1)` flies that many frames of the scratch session (`advance(1/60)` and a
  `snapshot()`) and waits first for whatever terrain the scratch session asks for. Its own largest frames are the
  very frames it is there to take from the flight: the scratch ignition (about 12 to 20 ms, once), so a slice
  can be that long once or twice in a rehearsal; the rest are a fraction of a millisecond.
- `presses`: 1 rehearses the ignition and the clamps' release (299 frames in all for `lunar-direct`: the clamps
  let go after about three seconds, and two seconds more); more presses rehearse the later stagings one after
  another on the pad (a separation, the fairing's jettison: two seconds of frames each).
- `slice()` rejects when the scratch session's terrain is refused (the app's own refusal path); `rehearsal.warmed`
  says what has run once (the kinds of event of the scratch flight), `rehearsal.frames` and `.slices` how much.
- The flight is not touched: a rehearsal is another session with its own universe and ids; it shares the
  terrain authority and nothing else (the flight after it, and the flight beside it, are the same to the hash).

WHAT A REHEARSAL CANNOT TAKE AWAY: the collector's frames (10 to 15 ms, five to eight in the flight: they fall
where memory was allocated), and whatever is first run outside the session (the render features' pipelines for a
second vessel: the app's and the renderers').

Also, by the lead's word in request app-integration-28's answer: the app's frame timer counts the scripted
pilot's `peek()`s under the pilot, not under `sim` (a player's frame has one snapshot build).
