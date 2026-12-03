Status: open
From: session-switch (round 4, 2026-12-03)
Owner path: src/terrain/provider.ts (`boundOf`, line 564 at f4de7892: `p.field ??= new SurfaceField(f)`), src/terrain/surfaceField.ts (the constructor)
Blocking: no (session-switch asks the question where no frame waits for it, for the body of a session's site; open for every other body)

## Problem

THE FIELD OF THE STABLE SURFACE'S BOUND BY PLACE IS BUILT AT THE FIRST QUESTION ABOUT A BODY
(`stableSurfaceBoundAt(bodyId, dir, lambdaMin)` -> `boundOf` -> `new SurfaceField(record)`: the base64 of the
proven field decoded and its cells made): 12 to 17 ms in one piece, on the thread of whoever asks. The first
to ask is a read-out: `buildReadouts` -> `shownRadarAltitude` -> `probeClearance` -> `regimeAltitude` ->
`base.aboveStable(lambdaMin, dirFixed)`. So the first snapshot with a craft near a body holds 12 to 17 ms that
are not the session's and not the island's. Through the menu it was most of the first frame with the pilot
seated (the app's builder saw 28 ms of `sim` there in Chrome, request app-integration-17); in a flight it is
the frame in which a craft's read-outs first ask about ANOTHER body (the Moon at the first approach).

## Evidence

`npx tsx out/scratch/session-round4/launchCost.ts` with `PROFILE=1` on f4de7892 (20 launches of
`meridian-lunar` into `local-universe`, each with a terrain authority of its own; the first frame with the
pilot seated: 14.0 ms median, 18.6 worst, of which `snapshot()` 12.7 and 16.9). The profile of that frame
(out/scratch/session-round4/launch-warm-before.cpuprofile, read by profile.mjs):

```
18.54  snapshot src/session/local.ts
16.98  buildReadouts > shownRadarAltitude > probeClearance  src/sim/vessel/facade.ts
16.49  regimeAltitude src/sim/island/environment.ts > BodyFrames.base.aboveStable src/sim/island/frames.ts
16.49  stableSurfaceBoundAt src/terrain/provider.ts > SurfaceField src/terrain/surfaceField.ts
       (self 8.90; decodeFieldCells 5.50, fromBase64 3.50)
```

With the question asked ahead (session-switch round 4, 7d8d046f: `LocalSession` asks `BodyFrames.memberSurface`
for the body of its site at the start of a universe with nobody in it, and a launch in slices asks it in a
slice of its own) the same frame is 1.9 ms (median of 20 on an export of e45e1bfd; `snapshot()` 1.1), and the
session's start is 14 ms where it was 4: the field has moved, it is not smaller. A launch from a body that is
not the session's site still pays it in one slice of 12 to 17 ms, and a craft that flies to another body pays
it in a frame of its flight.

## Requested change

The field of a body is made WHEN THE BODY COMES INTO MEMORY (the preload of the launch systems when the
provider is created; `loadBody` for a lazy body, before its promise resolves), not at the first by-place
question; or in pieces under a count budget if the load itself must not grow by it. WHAT MUST NOT CHANGE: any
value `stableSurfaceBoundAt` and `stableSurfaceBound` return, and that a provider which is never asked by place
(a worker with another `residentLevel`, a library without sites) builds no field. The check: the first
`stableSurfaceBoundAt` of a body after its load is under a millisecond.
