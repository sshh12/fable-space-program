Status: open
From: app-integration-1 (builder 3)
Owner path: src/render/vfx (feature.ts: when the particles, the director and the smoke are cleared; domain.ts `reset`)
Blocking: no for the calibration's result (the bench lab's own run has the same scenes in the same order); yes for the picture a player gets straight after it: the first craft of the game stands in the exhaust cloud of a lift-off that was never theirs

## Problem

THE EFFECTS OF ONE SCENE STAY IN THE NEXT. The effects feature keeps its particles and its smoke for as long as
the focus vessel stays about the same body (`domain.update`: `reset` only on the first use or when
`prev.bodyId !== focus.bodyId`), and while a frame has NO focus vessel it neither ages nor clears them (the whole
update is inside `if (focus)`). A page that draws one session after another through the same renderer therefore
carries a lift-off's exhaust cloud from one session into the next, frozen meanwhile.

The game does that now: the calibration (ARCHITECTURE 24) flies four scripted shots, each a `LocalSession` of
its own scenario, through the game's renderer (src/app/calibration.ts), and the menu's universe has the picture
again when it is over. The run's last flight is the lift-off (the processor's shot), from the pad of the home
site.

## Evidence

Run k1 of app-integration-1 (2026-12-03, pages of 7f512f98, 2560 x 1440; pictures in out/screens/app-integration-1):

- `calibration-shot-pad-dawn.png` ("Flight 2 of 7 - pad at dawn": NO engine runs in this shot): the stack stands
  in a white exhaust cloud that fills the flame trench and rolls over the apron. It is the cloud of the one-second
  first look, a lift-off from the same pad flown ten seconds earlier in ANOTHER session.
- `calibration-flight-ultra.png` (the player's own craft on the home pad, T+00:00:00, throttle closed, taken
  after the result's card, the deploy screens and the transit, some tens of seconds after the run's last shot):
  a white cloud of the same kind billows round the stack's base and over the pad.
  The menu's universe had no craft in between (no focus vessel: nothing aged), so the cloud waited for the first
  craft to stand there.

- `calibration-after-turntable.png` and `calibration-ballast-turntable.png` (run k2, pages of 092726bd: "Choose a
  craft", the first screen with a craft a new player sees, seconds after the result's card): the display craft
  on its pad with the lift-off's cloud billowing at its base and drifting off to the right; and
  `calibration-ballast-flight.png`, the same on the pad in flight.

The bench lab's calibration (labs/bench) has the same order of scenes and the same carry-over between its shots;
what is new in the game is the scene AFTER the run.

## Requested change

The effects belong to the scene they were made in: clear them (what `dom.reset` clears, and the smoke) when the
focus vessel is not the one of the frame before by identity AND the snapshot's clock is not the continuation of
the last frame's (another session: `snapshot.ut` steps back or jumps, or the vessel id changes with no vessel
of the old id left), and when a frame has no focus vessel at all. Or a `VfxFeature.reset()` the app calls when
it swaps the session it draws (src/app/game.ts would call it where a shot's scene is taken and given back, and
at a leave) - the owner's choice; the app's side is one line either way.
