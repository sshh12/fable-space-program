Status: DONE by session-switch round 3 (2026-12-03; the commit "(round 3, item 4)"): `presentationVessel(defs, vehicleId, { body, site, pad }, { explode? })` of src/sim/view/presentation.ts, exported by src/session; the audio model (src/audio/model.ts, two reads) and the map's scene (src/map/scene.ts, two loops) skip `presentation: true`; no nameplate code exists yet to skip it; `buildLodObservers` keeps it. Its craft lists no stage figures (they are of an environment, and it has none). tests/unit/session/presentationVessel.test.ts. The hand-off's top section has the call
From: app-integration-1
Owner path: src/sim/view (the snapshot's builder; the session's owner) or src/session (a call of the LocalSession); src/camera/listener.ts, src/map, src/audio, src/ui (the consumers the contract names)
Blocking: yes for the Hangar's picture on the menu path (the turntable and the exploded stage view); no for the Deploy flow and the mission

## Problem

`VesselSnapshot.presentation` is in the contract (src/core/contracts/sim.ts: "true for a presentation-only vessel
(the turntable's display vessel in the menu). It has no physics and no owner; nameplates, the map, audio and LOD
observers ignore it"), and NOTHING MAKES SUCH A VESSEL OR HONOURS THE FLAG:

- no producer: `git grep "presentation: true" src` finds none. The shell lab's turntable shows the fake
  session's own craft (`createFakeSession(defs, { ...display })`, src/core/fakes: about 2,000 lines that the app
  may not ship). The menu's universe on the app is the session with nobody in it (the lead's decision of
  2026-12-03): its snapshot has no vessel, so the Hangar's hero has no craft to show. The app's menu host
  (src/app/menu.ts `turntableVessel`) frames a craft of the wanted vehicle when one stands in the snapshot and
  falls back to the planet when none does: on the empty universe the Hangar is the vehicle list over the planet.
- no consumer: `git grep "\.presentation" src` finds the contract alone; `buildLodObservers`, `buildAudioListener`,
  the map and the nameplates read every vessel of `snapshot.vessels`.

A `VesselSnapshot` is about forty fields (crafts with their cockpit, stage stack, chase distances and lend
policy; parts with their module states; the helm; the presence; mass properties): building one in src/app
would copy the view builder of src/sim/view/snapshot.ts.

## Evidence

`src/app/menu.ts` (`turntableVessel`, the `frame` intent: "a vehicle that has none there is listed over the
planet"); `tests/browser/app/menu.spec.ts` (the Hangar's screenshot on the empty universe); labs/shell/main.ts
163-230 (what the lab builds for its display vessel: the assembled parts, the stack's bounds, the pieces of the
exploded view by `splitForStage`).

## Requested change

1. A producer, where the snapshot's vessels are built: for example
   `presentationVessel(defs, vehicleId, at: { body: BodySnapshot; site: SiteId; pad: string }, opts?: { explode?: number }): VesselSnapshot`
   (the vehicle assembled with the frozen facade, standing on the pad's mount at the pad's frame, `presentation:
   true`, `controllable: false`, no owner, the stage pieces drawn apart along the stack's axis by `explode` in
   0..1 as labs/shell/main.ts does), or a call of the LocalSession that puts such a vessel into its snapshots
   while the menu asks for one. The app adds it to the snapshot it renders while the hero is the turntable.
2. The consumers the contract names skip a vessel with `presentation: true` (`buildLodObservers` may keep it:
   the turntable looks at it from 100 m; the audio model, the map's scene and census, the HUD's nameplates
   must not).

With it the app's `turntableVessel` takes the presentation vessel, and the Hangar, "choose a craft" and the
stage view have their hero.
