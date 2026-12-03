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
    // THE SCRATCH CRAFT IS LAUNCHED AS THE FLIGHT'S WILL BE: the universe without a craft the flight's session is
    // made of, the same `launchSliceVertices` and `vehicleFacts`, the flight's own spawn request.
    const rehearsal: Rehearsal = rehearse(defs, universeScenarioId, { terrain, launchSliceVertices, vehicleFacts, launch: request, presses: 1 });
    // one slice in a turn that has room for one, until it answers true:
    if (!rehearsal.done) void rehearsal.slice();
    // when the flight begins before it is over, or the menu is left:
    rehearsal.dispose();

- NO SLICE OF IT IS LARGER THAN A SLICE OF A LAUNCH, AND A SLICE NEVER WAITS (the lead's conditions). Nothing is
  awaited inside `slice()`: where the scratch session is not ready yet or the ground it needs is being read,
  the slice does nothing and answers false ("not yet"; `rehearsal.waits` counts them) - the app's frame goes on
  and asks again in a later turn. The slices of work, in order (`rehearsal.phase`): ONE that makes the scratch
  session; ONE when it is ready (a universe without a craft); THE LAUNCH'S OWN SLICES, one per `slice()` (each is
  one `advance` of the scratch session: the vehicle's analysis unless `vehicleFacts` hands it over, the bound by
  place, the list of tiles, the pad's collision surface `launchSliceVertices` vertices at a time, the seat); then
  A FRAME A SLICE. A launch's slice runs when its caller's turn ends: in the same task as the `slice()` that
  let it go on.
- WHERE TO TAKE WHICH (measured headless on the real tiles beside busy CPU slots; the hand-off of contact-docking,
  14.3, has the table): the slices are 2 ms at the median in the phase 'launching' and 0.4 ms in 'flying', BUT
  FOUR ARE 10 ms EACH AND UNDIVIDED: making the scratch session (10.6 ms), the launch's bound by place (9.7 ms,
  its third slice), the seat (10.1 and 9.6 ms, its last two); and the scratch craft's clamps letting go is 7.4
  ms (one of the 'flying' slices, about the 180th). They are THE REAL SPAWN'S OWN COSTS TODAY (its seat 11.3
  ms, its bound 9.6 ms, the frame after its seat 8.0 ms, as the first launch of a process) and a rehearsal
  takes them from the flight: after one, the real spawn is 4 slices and 2.4 ms in all, its seat 2.0 ms, the
  frame after it 0.8 ms. Take the phases 'making', 'opening' and 'launching' where a frame of 10 ms is not
  seen (behind the title's key); the phase 'flying' can go into a transit's frames.
- THE SCRATCH CRAFT STANDS ON THE FLIGHT'S PAD: what its launch makes of the pad's collision surface (a memo of the
  terrain authority) the flight's own launch finds made - the flight's launch has a fraction of its slices left
  (the same craft to the hash; with a clock that runs through a sliced launch it is seated that many frames
  earlier, as after any earlier launch from that pad).
- EVERY SLICE OF THE PHASE 'flying' (`slice(frames = 1)`) flies that many frames of the scratch session
  (`advance(1/60)` and a `snapshot()`) and waits first for whatever terrain the scratch session asks for. Its
  own largest frame is the very frame it is there to take from the flight: the scratch ignition (about 12 ms,
  once); the rest are a fraction of a millisecond.
- Without `launch` (`rehearse(defs, scenarioId, { terrain })`, the scenario with its own craft) the craft is
  launched in ONE slice of a third of a second: for a tool and a test, not for a page.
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
