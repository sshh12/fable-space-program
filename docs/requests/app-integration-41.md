Status: BUILT AND FLOWN ON THE PRODUCTION PAGE (app-integration-1, builder 6; commits a7886783, 44f6dc2a, f6a1aad3; docs/handoff/app-integration-1.md section 0, run q5 on e5cc421e, gpu-quiet): menu.ts `heroShown` (what the stage draws; `arriving` in pieces: the height reads, then the craft's parts); THE STAGE'S CROSS-FADE src/app/stageFade.ts (the frame before the change, copied after it is drawn, laid over the changed one and blended away over 0.33 s; a glide whose target changes on its way flies on from where the camera is). "Choose a craft" to the craft drawn: cold 12.94 s (the Pathfinder) / 14.32 s (the lunar stack), warm 0.46 / 0.32 s; no frame of a wait offered the craft's keys; the arrival a cross-fade (pictures hero-arrival-q5-*-production-cold-*.png). The cold wait is the home body's heights (the turntable stands only when the whole body is in) sharing the link with 43 to 50 MB of the craft and pads' full maps: what would shorten it is in the hand-off.
From: shell-menu (menu-round, item 3; THE LEAD'S FINDING OF 2026-12-08 from out/screens/app-integration-1/legs-fl1-production-1-craft.png: "Choose a craft" on the production page a moment after it opened - the planet from orbit, no craft, and the screen offered TAKE APART [X], TURN [J], ZOOM [I] and the stages' card for a craft that was not drawn)
Owner path: src/app/menu.ts (the menu host: `createShell({ ... })`, the 'frame' intent, `present`, `displayCraft`); the stage's cross-fade wherever the app puts it
Blocking: yes for item 3 on the product page (the shell's side is built and flown on its lab; the product is unchanged until the host says what it draws)

## Problem

On a cold page over a real line the turntable's craft, its pad and the ground under it arrive some seconds after "Choose a
craft" (the Hangar likewise; a site and a pad likewise on the pad screen and the briefing). The shell offered the keys
and cards of the craft at once, because nothing told it what the stage draws. And when the craft does arrive the host
draws it whole in one frame (src/app/menu.ts `displayCraft` returns null until `heights.bodyLoaded(site.bodyId)`, then
the craft): A CUT OF THE STAGE.

## Requested change

1. FILL `ShellDeps.heroShown` (src/shell/types.ts, since shell-menu's 8c6c4aa0; exported from '@/shell' as `HeroShown`,
   `HeroArrival`). The shell reads it at its text clock (10 Hz) and whenever it builds a screen, and RIGHT AFTER IT SENDS
   A 'frame' INTENT (so a hero the host draws at once must be answered as drawn from the intent's own handler on):

       heroShown?(): { subject: HeroSubject; vehicleId: string | null; siteId: string | null; padId: string | null;
                       arriving: { unit: 'bytes' | 'pieces'; done: number; total: number | null } | null }

   - `subject`, `vehicleId`, `siteId`, `padId`: WHAT THE STAGE DRAWS NOW. For 'turntable': `vehicleId` is the craft
     drawn standing on its pad - null while the pad stands without it (today: `display` set but `displayCraft` null,
     the body's heights not in, or the craft's models not drawn yet). 'earth' while the turntable falls back to the
     planet (every pad taken: `padId === null`). 'site' / 'pad' with their ids once their ground and structures are
     drawn (until then the subject that is drawn instead, or the same subject with the ids null).
   - `arriving`: HOW FAR WHAT IS FETCHED FOR THE HERO ASKED HAS COME, as the host knows it: bytes of the craft's pack (or
     of the ground's tiles) received of the total, or pieces (models, tiles) in of the pieces needed; `total` null when
     the host knows only that something is on its way; null when nothing is. The shell shows a floored share that never
     goes back for the same hero, so a total that grows is harmless.
   - Absent (as today), the shell takes every hero as drawn the moment it is asked: no line, every key at once.
2. THE CHANGE OF HERO IS A CROSS-FADE OF THE STAGE, NEVER A CUT (the lead's word): the arriving craft (and a craft
   swapped on the turntable for another, and the ground of a site or pad that comes in) must come in by a cross-fade of
   the stage (for example the host holding the frame before and blending the new one over it across about a third of
   a second; the render core's or the vehicle feature's means, as the app routes it). The shell's DOM cannot do it: it
   lies over the canvas and cannot hold or blend the canvas's frames.

## What the shell does with it (built and flown on its lab)

While the hero a screen asked for (`frame` intent: 'turntable' with its craft, 'site', 'pad') is not what `heroShown`
says is drawn: one quiet cell "ARRIVING <name> <n> %" in the stage's strip (in the STAGES card's place on the craft
screens; a strip of its own at the stage's foot on a site or pad screen), a polite status "<name> is on its way." said
once; TAKE APART, TURN, ZOOM and the STAGES card are not offered (X, J/L/I/K do nothing), the burn cells are inert;
choosing a craft and going on to the pad never wait. The shell's lab plays such a host: `&herodelay=<s>`
(labs/shell/main.ts: the craft held back that long the first time it is asked, its parts arriving as pieces);
tests/browser/menu/heroArrival.spec.ts flies it (pictures out/screens/shell-menu/arrival-*.png).

## The frames around an arrival, recorded on the shell's lab (run g3, PAGES OF 302977e2; heroArrival.spec with `&herodelay=12`)

- out/screens/shell-menu/arrival-1-before.png: the pad empty, the cell "ARRIVING / AZIMUTH 1 / PATHFINDER / 11 %", no
  TAKE APART / TURN / ZOOM, no STAGES card. The shares the line showed: 17, 23, 29, ... 82, 88 - never back.
- arrival-3-first-after.png, taken the moment the lab's host stopped holding the craft back: THE PAD IS STILL EMPTY and
  the line still says 94 %: the vehicle feature draws a craft WHOLE OR NOT AT ALL once its geometry is built
  (src/render/vehicle/vesselFeature.ts `buildPlan`), some frames after it is asked to. THEN THE CRAFT IS THERE IN ONE
  FRAME (arrival-4-after.png): A CUT. So `heroShown` must say 'drawn' when the craft is drawn - the vessel feature's
  plan built for it - not when it is handed to the renderer (the lab's stand-in does the latter and is that far off).

## The proof asked of the app

The legs' "Choose a craft" on the production page (the app builder's measure: how long the wait is) with the line,
without the keys, then with them; the frames around the craft's arrival showing a cross-fade, not a cut.
