# cold-start (round 1): what a first visitor waits for - hand-off, kept as a RUNNING STATE

Builder 1. The map this package starts from is docs/handoff/app-integration-1.md, sections 5a and 5a.1 (run c6:
the title on black at 3.66 s and 4.98 MB, the planet's first frame at 98.2 s and 283.65 MB, Play at 378.9 s and
433.86 MB; the terrain feature 278 s through its workers' pack sources).

THE LEAD'S TARGETS: (T1) the title over the live planet inside 8 s and 25 MB at 50 Mbit/s from a clean profile;
(T2) Play within 30 s and 150 MB, the rest arriving behind it, coarse first, refined in place; (T3) no step waits
for another's data without need.

## 0. STATE (read first; the newest line is the truth)

- 2026-12-04 00:55 UTC, BUILDER 4 (a short verification and closing round), RUNNING. The lines of builder 3
  below stay true where this one does not speak.
  NOT DONE YET, said first:
  - NOTHING OF BUILDER 4 HAS FLOWN ON THE GPU. Builder 3's job F (the three control runs of `ascent-cloud-deck`)
    is STILL A TICKET IN THE GPU's LINE (third behind the app's job A; `out/locks/queue-gpu-*-41188.ticket`,
    its log b3-jobF.log grows a line a minute, no b3-g2-control-<sha>.log yet): it is NOT queued again, and
    nothing of builder 4 is queued before it has run. THEN, one job at a time: the features' own suites on HEAD
    (tests/browser/cockpit, vehicle, atmosphere functional in gpu-shared; cold-start's and the perf specs in
    gpu), the budget table, the production page.
  - THE WORKERS ARE NOT YET SHOWN TO START ON THE PRODUCTION PAGE (the app's run c14 says so in its record, or
    a run of this builder after it).
  DONE:
  - ITEM 3, THE BUILD (class cpu, `npm run stack:client`, which builds THE WORKING TREE and names it by its
    source hash: data/stack/client/1835ac214f4e8341, built 00:48Z, 532 files; log
    out/scratch/cold-start/logs/b4-build.log): THE THREE WORKERS ARE IN THE PRODUCTION BUILD, each a module of
    its own with no import of another chunk, started by the program as
    `new Worker(new URL('/assets/<name>.js', import.meta.url), { type: 'module', name })`:
    `assets/cabinWorker-B_5VH5bm.js` 105,669 bytes (name `cockpit-cabin-<layout>`),
    `assets/modelWorker-n0Mc35SO.js` 193,911 bytes (`vehicle-models`),
    `assets/noiseWorker-CF0VXM4N.js` 1,520 bytes (`<feature id>-cloud-noise`); beside the terrain's
    `tileWorker-DLgX91Hc.js` 612,613 and `packReaderWorker-C2efrZRW.js` 17,611. THE SAME THREE FILES, NAME FOR
    NAME (the names are hashes of their content), ARE IN THE TWO BUILDS THE APP's RUNS c12 AND c13 MADE
    (f5a5a8e4e580cdae of 00:14Z, be6a0ee93f5700be of 00:21Z): "never built with the three workers" was already
    untrue at 00:14Z; what was never LOOKED AT is whether they start there.
  - LOOKED AT (item 2's two pictures of builder 3): out/screens/cold-start/cockpit-start.png - the Kestrel's
    cabin from the couch, whole: the quilted wall, the side window with daylight in it, the display's flight
    page lit and legible with a patch of sun across it, the switch rows with their labels, the checklist card,
    the seven-segment clocks; nothing missing, nothing untextured. vehicle-start.png - the stack on its pad in
    the vehicle lab: the first stage with its roundel and markings, the interstage, the orange stage above, the
    tower's service arm whole (truss, grating, the umbilical plate on the hull), the water tower, the tanks,
    the roads; the craft and the pad whole, with their maps.
  - A POINTER FOR REQUEST app-integration-28's SPEC (not rebuilt: the lead's word): the mission's spec opens
    `/?scenario=lunar-direct&pilot=1&...` (tests/browser/mission/lunar-direct.spec.ts:587) and
    vehiclePrepare.perf.spec.ts opens `/?scenario=lunar-direct&governor=off&mute=1&capturepill=0` WITHOUT
    `&pilot=1` - the likeliest reason its pilot stood in 'prelaunch'. The number of the climb comes from the
    app's mission through the menu (not queued yet at 00:50Z).

- 2026-12-04 01:00 UTC, BUILDER 3, AFTER ITS LAST LINE: JOB F RAN AND IS READ (out/scratch/cold-start/logs/
  b3-jobF.log, b3-g2-control-<sha>.log; the lead's control run of `ascent-cloud-deck` alone, one load each).
  THE COMMIT THAT MOVED `ascent-cloud-deck` BACK ONTO ITS REFERENCE IS BUILDER 3's ATMOSPHERE START: 909 pixels
  off on f12a689d (the commit before it), 0 on b089d200 (the atmosphere's start), 0 on 96b7325e. WHY IS NOT
  KNOWN, and it is not a proof of anything: the commit changes no shader text and no table, noise or map byte
  (the noise by unit test, the cloud cover's picture at rest 0 of 921,600 against a page that loaded the map
  alone); what it changes is WHEN things of the cloud layer become ready relative to the frames (the noise as
  soon as its own pipeline exists, a coverage map's entry in one turn after its wide map, no cloud pass
  before the set's pipelines). A GUESS, UNTESTED: the checkpoint's 909 pixels (one level, in the plume's
  trail) depend on a state of the cloud layer that a frame-exact capture does not start over (the shadow
  map's march, the history's parity) and that the load order sets - the cluster of 2026-12-02 moved it one
  way, this commit moved it back. If so the checkpoint can move again with any change of load order: the
  cloud layer's `resetTemporal` is where to look. Nothing of builder 3 is queued or running now.

- 2026-12-04 00:45 UTC, THE LAST LINE OF BUILDER 3 (stopped on context). Every path of builder 3 is committed;
  nothing of it is queued but job F. Read this line, then the two below it (00:20 and 23:30), which stay true
  where this one does not speak.
  NOT MET / NOT DONE, said first:
  - REQUEST app-integration-28, THE VEHICLE'S SINGLE FRAMES (item 2a): STILL NO NUMBER OF THE CLIMB, AND WHAT
    THE FRAMES ARE IS NOT FOUND. Job E flew the spec with its new first wait (00:40Z, HEAD 076352b1, and
    77297b22 by the lead's control run; logs b3-p5, b3-p6; out/cold-start/vehiclePrepare-after.json and
    -before.json): it starts now - AT THE PILOT'S START THE PAGE IS IDLE ON BOTH COMMITS (`busy: []`) - and
    passes, BUT ITS SECOND WAIT (for the pilot to leave 'prelaunch', 'ignition', 'vertical') RETURNED AT ONCE:
    each record holds 120 frames of 'prelaunch' on the pad (the app's note: warp 100, thrust 0) and nothing of
    the lift-off. WHY IT RETURNED IS NOT LOOKED INTO (the predicate is `p.done() || p.failure() !== null ||
    phase outside the list`; `pilotFailure` is null and every frame's phase is 'prelaunch': look at what
    `window.__test.pilot.done()` returns right after `start()`, and whether the URL needs `&pilot=1` as the
    mission spec's has). A FOURTH MISS OF THIS SPEC: FLY IT SHORT AND READ ITS PHASES BEFORE RELYING ON IT.
    What the two seconds on the pad do say: `vehicle.prepare` median 0.41 ms after and 0.50 before, p99 0.54
    and 0.95, maximum 0.54 and 1.01, no frame above 3 ms; the page's collections in them: 8 minor and 2 major,
    the longest 8.17 ms (after), 9 and 1, the longest 9.53 ms (before); 103 and 117 MB allocated a second (at
    warp 100) - so collections of the size of the request's 9.4 ms frame do run on this page every fifth of a
    second, but none is shown inside a frame of the vehicle's.
  - `ascent-cloud-deck` AT 0 IS NOT EXPLAINED: job F (the line of 00:20) was still in the GPU's line at the
    stop: out/scratch/cold-start/logs/b3-jobF.log and b3-g2-control-{f12a689d,b089d200,96b7325e}.log say on
    which of the three commits the checkpoint stands at 909 and on which at 0. NOT READ.
  - T1 not measured by this builder; the production build not built with the three new workers (the app's
    runs c12 and c13 of 00:14Z are its builder's: not read here).
  MET SINCE THE LINE BELOW:
  - ITEM 5, REQUEST capability-settings-10: RESOLVED (4db8fcf1). The calibration's page asks its mesh store
    for the full maps alone; `calibration.perf.spec.ts` 4 OF 4 GREEN on pages of a707c04c (class gpu,
    b3-c2-calibration.log): 146.5 MB AGAINST THE 150 MB LINE, 95.9 % of what the shots drew in the needs
    served. The request says what the app's own calibration should do (the same call around its shots).

- 2026-12-04 00:20 UTC, BUILDER 3, ADDED TO THE LINE BELOW (which stays the hand-off): JOB D HAS FLOWN, so the
  bullet "THE IMAGE GATE HAS NOT RUN ON" there is answered - THE IMAGE GATE ON THE ATMOSPHERE'S START, THE
  VEHICLE'S AND THE SITE'S STARTS AND THE CLOUD MAP'S BANDS (compare only, gpu-shared, pages of a35cb943, the
  manifest with the lead's four re-recorded sea references; out/scratch/cold-start/logs/b3-g1-image-gate.log):
  31 OF 33 THE SAME, ONLY `pad-noon` 200 AND `pad-sunset` 127 DIFFER (the wires). cloudCover.spec.ts on the
  same commit, the full map in sixteen bands: 0 of 921,600 pixels at rest (b3-f6-cloudCover.log).
  NOT EXPLAINED: `ascent-cloud-deck` IS AT 0 AGAINST ITS UNCHANGED REFERENCE on a35cb943, where it stood 909
  pixels off on 98017598 and in every gate since 2026-12-02. Which commit between the two moved it back is
  JOB F's question (out/scratch/cold-start/jobF.sh: the lead's control run of that one checkpoint on f12a689d,
  b089d200 and 96b7325e; logs b3-g2-control-<sha>.log; in the line behind job E, NOT READ).
  STILL IN THE LINE, NOT READ: job E (b3-c2-calibration.log: the megabytes against 150 with the bench page's
  call; b3-p5, b3-p6: the vehicle's frames after and before the cuts).

- 2026-12-03 23:30 UTC, BUILDER 3, RUNNING (far into its context: THIS LINE IS WRITTEN AS A HAND-OFF). It
  supersedes builder 3's lines below.
  NOT MET / NOT DONE, said first:
  - T1 IS NOT MEASURED AGAIN: the app's cold start is the app's run (its builder 4 has the numbers below for
    the staged start). Nothing here is a number of the title.
  - THE IMAGE GATE HAS NOT RUN ON: the atmosphere's start (b089d200), the vehicle's and the site's starts
    (96b7325e, 51bd3e31), the cloud map's bands (committed with this line). THE NEXT THING TO FLY, in class
    gpu-shared: `BASELINE_ACTUAL_DIR=out/screens/cold-start/baselines node tools/dev/heavy.mjs
    --class=gpu-shared -- npx playwright test tests/browser/shell/baselines.record.spec.ts
    --project=functional` (compare only), then `tests/browser/cold-start/cloudCover.spec.ts` on the same
    commit (its 0 of 921,600 pixels at rest must hold on the bands). EXPECTED: the known ones at their counts
    and nothing else - `pad-noon` 200, `pad-sunset` 127 (the terrain's selection rule 1d1906cc, found by the
    lead's control), `ascent-cloud-deck` 909; the four views of the daylit sea are being re-recorded by the
    lead on pages of 98017598 and are at 0 from its commit of the manifest on (compare against the manifest
    as it is). IF A VIEW WITH A CRAFT OR A PAD DIFFERS, 96b7325e IS THE COMMIT (the models are created in
    another order than at the old starts); IF THE AIR OR THE CLOUDS, b089d200 OR THE BANDS.
  - ITEM 2a (request app-integration-28, the vehicle's single frames): NO BROWSER NUMBER YET. JOB C FLEW THE
    SPEC AT 23:33Z AND IT FAILED ON ITS WAIT A THIRD AND A FOURTH TIME (HEAD and 77297b22, 5.4 min each; logs
    b3-p3, b3-p4). THE CAUSE, AND THE NAME THE LEAD ASKED FOR: NO FEATURE KEEPS THAT PAGE FROM IDLE - the wait
    asked `window.__app.inFlight()`, the page's LEAVE GUARD (src/shell/leaveOutcome.ts `shouldGuardUnload`),
    false on a pad until a stage has fired: the spec waited for the flight it was about to start. The wait is
    rewritten (851017d0: the page ready, the vehicle's, the site's and the cockpit's features idle; what is
    still busy is printed) and stands in the line as JOB E (out/scratch/cold-start/jobE.sh: AFTER on HEAD, logs
    b3-p5 and out/cold-start/vehiclePrepare-after.json; BEFORE on 77297b22 by the lead's control run, b3-p6
    and vehiclePrepare-before.json; it queues itself when job D starts). READ FROM THEM: per phase the
    vehicle's median, p99 and maximum; for its slowest frames whether a collection ran in them (`gcMs`); the
    megabytes allocated a second; who allocates. WHAT THE FRAMES ARE, IF NOT THE COLLECTOR: NOT LOOKED INTO.
  - ITEM 5 (capability-settings-10): NOT ANSWERABLE BY RECORDING - the calibration spec refused the lists
    before it wrote them (job C, 23:32Z, b3-c1-needs.log): with the reduced copies beside the full maps the
    shots need 156.1 MB, over the spec's own line of 150 MB; src/bench/needs.json is unchanged. OFFERED, built
    (851017d0): `MeshSystem.setCoarseFirst(false)` - a host with every full map on hand asks for the full maps
    alone. THE ONE CALL IS MADE (4db8fcf1, labs/bench/main.ts, by the lead's word: the package has no
    builder) AND UNFLOWN: `tests/browser/bench/calibration.perf.spec.ts --project=perf` is job E's first step
    (log b3-c2-calibration.log) - read from it `[bench] needs: ... the calibration needs <MB> resident`
    against 150 and the coverage line; green, the request is closed with that commit and its numbers; the
    APP's own calibration (src/app, builder 4) should make the same call around its shots (false before the
    first, true after the last: its prefetch has the full maps by then, and the copies would be 8 MB and
    1.3 s of the link in front of pictures it already holds) - said to the lead, to be written into the
    request's answer with the result.
  - JOB D (out/scratch/cold-start/jobD.sh, class gpu-shared, logs b3-g1-image-gate.log and b3-f6-cloudCover.log)
    IS THE IMAGE GATE NAMED ABOVE: in the line, not read.
  - THE PRODUCTION BUILD HAS NOT BEEN BUILT WITH THE THREE NEW WORKERS (src/render/cockpit/cabinWorker.ts,
    src/render/atmosphere/noiseWorker.ts, src/render/vehicle/modelWorker.ts: each started like the terrain's,
    `new Worker(new URL('./x.ts', import.meta.url), { type: 'module', name })`). The dev pages run them (job B,
    the gate); `npm run stack:client` and the app's cold start are the proof for the build. NOT RUN.
  - NOT LOOKED AT: the pictures out/screens/cold-start/cockpit-start.png and vehicle-start.png (the specs
    assert they are real images, nobody looked).
  MET, WITH NUMBERS (job B, class gpu alone, pages of f2f036f3 = HEAD with every commit of builder 3 up to
  2d321f0d; the "before" on 2e6132b8 by the lead's control run; logs out/scratch/cold-start/logs/b3-f1..f5,
  b3-p1, b3-p2; out/cold-start/featureStarts-<lab>-{before,after}.json):
  - THE STARTS IN TASKS (tests/browser/cold-start/featureStarts.perf.spec.ts: each feature on its own lab,
    Chrome's trace, V8's samples laid over each task):
    | Start | BEFORE | AFTER |
    |---|---|---|
    | cockpit | 0.892 s, ONE TASK OF 879 ms, 22 pipelines synchronous / 0 asynchronous | 0.027 s, no task of 50 ms, 0 / 23, the main thread busy 27 ms |
    | vehicle | 0.381 s, inside ONE TASK OF 729 ms that began before it | 0.0002 s |
    | site | 0.309 s, inside the same task | 0.001 s |
    | atmosphere | 1.061 s, TWO TASKS OF 85 AND 96 ms (`generateNoise`), 34 / 18 | 0.013 s, no task, 0 / 24, busy 13 ms |
    AFTER THE STARTS, UNTIL IDLE: the cockpit lab has NO task of 50 ms (the cabin's five steps, the library's
    22 builds for keeps from the device's cache: 0.2 ms inside the 22 calls together); the vehicle lab has one
    of 68 ms that is the lab's own environment (labs/vehicle/labEnv.ts; 73 ms before too) and none from the
    features' steps; the atmosphere lab had ONE OF 66 ms WHEN THE FULL CLOUD MAP ARRIVES (`coverageFromFile`:
    the whole 8192 x 4096 image in one copy; 64 ms before too) - CUT WITH THIS LINE, UNFLOWN: the image goes
    up in bands of 256 rows, a task each (clouds.ts `COVERAGE_BAND_TEXELS`; the same call the mesh store's
    proof shows exact).
  - THE COCKPIT (cockpitStart.spec.ts green): 22 pipelines created asynchronously, none synchronously in the
    start, one worker, the cabin 'building' 35 frames and 'uploading' 5, never drawn before whole, the bake
    against the CPU inside the cockpit spec's bounds. THE GATE on it: 26 of 33, every checkpoint with the cabin
    at 0 (below).
  - THE VEHICLE AND THE SITE (vehicleStart.spec.ts green; nobody asked ahead, the stack on its pad): one
    worker; no instance of the craft or of the pad drawn before it is whole; THE CRAFT WHOLE 693 ms AND THE
    PAD 323 ms AFTER THE FIRST FRAME THAT WAITED (42 and 20 frames): what a first view of a craft waits for
    when nobody asked ahead. `askTextures` of either feature brings the geometry with the maps (the app calls
    both behind the title's key; request app-integration-35 says so beside the cabin's `askCabin`).
  - ITEM 3, THE BANDS (textureProof.spec.ts GREEN ON THEM): a band, a staged band, a second whole copy each
    0 bytes off one whole copy (six files); AT REST 70 TEXTURES, 777 MIP LEVELS, 0 BYTES off the old way.
    THE LONGEST FRAME'S UPLOAD 1.93 ms (it was 4.72), the dearest piece 0.73 ms, the dearest end of an image
    1.40 ms; 1,189 pieces for 138 images, at most 33 in a frame; every map on screen 1.5 s after the first
    request, idle on the full maps 17.0 s after it (the link), as before (vehicleTextures.spec.ts).
  - cloudCover.spec.ts green on the atmosphere's start: cover first, 0 of 921,600 pixels at rest.
  - ITEMS 0 AND 1, THE PICTURES: the two gates of the line of 23:15 below (builder 2's two commits; the
    cockpit's start and the bands): 26 of 33 each, the seven known at their counts, the cabin at 0.
  WHAT IS WHERE (sections): 16 the cockpit, 17 the atmosphere, 18 the vehicle and the site; the core's
  additions (`PipelineSet` with `whenReady` and `addFullscreenPipeline`, `MipGenerator.prepare`) are
  src/render/core/shaders/pipelineSet.ts and util/gpu.ts, the lead's word given for each.

- 2026-12-03 23:15 UTC, BUILDER 3 (superseded by the line above).
  NOT MET / NOT FLOWN, said first:
  - T1 IS NOT MEASURED AGAIN (the app's cold start is the app's run). Nothing below is a number of the title.
  - UNFLOWN IN A BROWSER, COMMITTED: the atmosphere's start (b089d200, section 17) and, with this line, THE
    VEHICLE'S AND THE SITE'S STARTS (section 18: nothing generated at a start, a worker, the page's hollow runs,
    a craft and a pad whole or not at all). If a page shows no craft or no pad, or stays busy, the vehicle's
    commit is the one to look at; if the air or the clouds differ, the atmosphere's.
  - NOT RUN YET (job B stands in the GPU's line, out/scratch/cold-start/jobB.sh, logs b3-f1 to b3-f4 and
    b3-p1, b3-p2): cockpitStart.spec.ts; featureStarts after (HEAD) and before (the lead's control run on
    2e6132b8) - THE COCKPIT'S, THE VEHICLE'S, THE SITE'S AND THE ATMOSPHERE'S STARTS IN TASKS; textureProof.spec.ts
    (it must be green on the bands); vehicleTextures.spec.ts (the longest frame's upload); cloudCover.spec.ts.
    JOB B FLIES WHATEVER IS HEAD WHEN EACH OF ITS STEPS STARTS.
  - ITEM 2a (request app-integration-28): no browser number, before or after; the spec's new wait is unflown.
  - ITEM 5 (capability-settings-10): not begun.
  - THE PAGE'S OWN STEPS FOR A PART OR A STRUCTURE (its hollow run: 11 ms at most headless; its buffers
    written by `createModel`: not timed anywhere) are NOT MEASURED IN A BROWSER.
  MET SO FAR:
  - ITEM 0: builder 2's gate is the first browser proof of 6c411db7 and d8b9b23d: 26 of 33, the seven known at
    their counts, every checkpoint with the cabin at 0 (the line of 22:20 below).
  - ITEM 1, THE PICTURE: BUILDER 3's GATE ON THE COCKPIT'S START (644eedca) AND THE BANDS (cfe5e30d), pages of
    98017598, compare only (out/scratch/cold-start/logs/b3-g0-image-gate.log): 26 OF 33 THE SAME, THE SEVEN
    KNOWN AT THEIR COUNTS TO THE PIXEL (`pad-noon` 200, `pad-sunset` 127, `ascent-cloud-deck` 909,
    `parachute-descent` 459,323, `splashdown` 510,995, `ocean-climb-2m` 872,361, `ocean-climb-200m` 824,535),
    EVERY CHECKPOINT WITH THE CABIN AT 0 PIXELS (`lunar-surface-cockpit`, `sweep-cockpit-leo`,
    `sweep-app-cockpit`; the ascents, the LEO views, `sweep-hud-leo`, `sweep-separation-debris`,
    `sweep-rails-warp`). The cabin built in a worker and written a step a frame is the cabin it was; THE BANDS
    LEAVE THE PADS' WIRES WHERE THE WHOLE-IMAGE WRITE HAD THEM (200 and 127).
  - THE CORE'S ADDITIONS (the lead's word given for each): 6892f431 `PipelineSet`, `MipGenerator.prepare`;
    f12a689d `PipelineSet.whenReady()`, `addFullscreenPipeline` (pipelineSet.test.ts 8 of 8).

- 2026-12-03 22:50 UTC, BUILDER 3 (superseded by the line above).
  NOT MET / NOT FLOWN, said first:
  - T1 IS NOT MEASURED AGAIN (the app's cold start is the app's run); what this builder cuts is the starts' own
    work: the cockpit's (0.77 s in c10), the atmosphere's wait for its own compilation (1.61 s) and its two
    tasks of about 90 ms; the vehicle's and the site's (0.33 + 0.26 s, both inside the task c10 booked to the
    terrain) are NOT CUT YET.
  - THE COCKPIT'S START (644eedca) AND THE BANDS (cfe5e30d) ARE IN THEIR FIRST BROWSER FLIGHT: builder 3's
    image gate took pages of 98017598 at 22:42Z (out/scratch/cold-start/logs/b3-g0-image-gate.log). AT 10 OF
    33: `pad-noon` 200, `pad-sunset` 127, `ascent-cloud-deck` 909 (the known three at their counts: THE BANDS
    DO NOT MOVE THE PADS' WIRES EITHER WAY), the ascents and the LEO views with the capsule at 0. NOT READ TO
    THE END. NOT RUN: cockpitStart.spec.ts, tests/browser/cockpit, textureProof.spec.ts (it must be green on
    cfe5e30d), vehicleTextures.spec.ts (the longest frame's upload), featureStarts before and after.
  - THE ATMOSPHERE'S START (item 4) IS COMMITTED WITH THIS LINE AND UNFLOWN (section 17): its pipelines
    through a `PipelineSet` with NO WAIT in `init`, the noise volumes' CPU work in a worker, the clouds'
    coverage passes created ahead. If a view of the air or of the clouds differs or errs, that commit is the
    one to look at.
  - ITEM 2a (request app-integration-28): no browser number yet, before or after (builder 2's two runs of the
    spec both failed on its wait; the wait is rewritten in cfe5e30d and unflown; which feature keeps the app's
    URL flight from idle at 2560 x 1440 is not known - `window.__app.busyFeatures()` is printed by the spec).
  - ITEM 2b (the vehicle's and the site's starts): NOT BUILT. MEASURED HEADLESS: the vehicle 25 parts in
    487 ms cold (four of 50 ms or more), the site 34 structures in 276 ms (the tower 101 ms). THE LEAD'S WORD:
    nothing before a craft or a pad is in the scene or asked ahead; a worker; the same bytes. WHAT STANDS IN
    THE WAY OF THE WORKER: a part's visual carries functions (`pose`, `lights`), which no message can hold.
    IN THE WORKING TREE, UNCOMMITTED AND INERT (src/render/vehicle/geom/builder.ts, prims.ts): a generator
    can be run for its functions alone (`withoutGeometry`: builders and primitives emit nothing) - headless
    (out/scratch/cold-start/vehicleHollow.ts) 25 parts in 146 ms cold, the dearest heron-descent-stage 45,
    kestrel-capsule 31, heron-ascent-stage 31; 34 structures in 82 ms, the groundworks 38. THE PLAN: the page
    runs each generator hollow for its functions when its part is first needed, a worker runs it whole for the
    arrays (the definitions cross a structured clone in 4.7 ms), a unit test holds the hollow run's `pose` and
    `lights` to the whole run's for every part and the worker's arrays to the bytes built on the spot.
  - ITEM 5 (capability-settings-10): not begun.
  MET SO FAR:
  - ITEM 0: BUILDER 2's GATE IS THE FIRST BROWSER PROOF OF 6c411db7 AND d8b9b23d - 26 of 33, the seven known
    at their counts, every checkpoint with the cabin at 0 (the line of 22:20 below).
  - THE CORE'S ADDITIONS (the lead's word given for each): 6892f431 `PipelineSet`, `MipGenerator.prepare`;
    f12a689d `PipelineSet.whenReady()`, `addFullscreenPipeline` (tests/unit/render-core/pipelineSet.test.ts 8
    of 8).

- 2026-12-03 22:20 UTC, BUILDER 2, AFTER ITS LAST LINE: THE QUEUED JOB DID RUN, AND IS READ. This line
  supersedes the line below where it says "queued, not read".
  - THE IMAGE GATE ON THE COCKPIT'S MAPS AND THE GARBAGE CUTS (compare only; pages of 36afa2a2, which hold
    6c411db7 and d8b9b23d; out/scratch/cold-start/logs/b2-g4-image-gate.log; the pictures that differ in
    out/screens/cold-start/baselines): 26 OF 33 THE SAME, THE SAME SEVEN DIFFER WITH THE SAME COUNTS as on
    f39b58ac - `pad-noon` 200 and `pad-sunset` 127 (the wires: not the textures, the lead's control), and the
    five known (`ascent-cloud-deck` 909, `parachute-descent` 459,323, `splashdown` 510,995, `ocean-climb-2m`
    872,361, `ocean-climb-200m` 824,535). SO THE COCKPIT'S MAPS AND THE CUTS MOVED NO PIXEL: the cockpit's
    checkpoints and every other view with a vehicle or a structure are at 0.
  - THE MEASUREMENT AFTER THE CUTS WAS NOT MADE EITHER (b2-p2-vehiclePrepare-after.log, pages of ebb74780):
    the spec's wait for `window.__app.inFlight() && window.__test.isIdle()` on the app's URL flight
    (`/?scenario=lunar-direct&governor=off&mute=1&capturepill=0`) ran into its 600 s. WHY IS NOT LOOKED INTO:
    either `inFlight()` is not what a URL flight on the pad reports before the pilot starts, or the page is
    not idle there (`window.__app.arriving()` says what still loads; the gate's two app checkpoints did reach
    idle on the same work). So request app-integration-28 has NO browser number from builder 2, before or
    after: the cuts stand on their unit proofs and the headless figure alone.

- 2026-12-03 22:32 UTC, BUILDER 3, RUNNING (the lead's five items; this line is kept true with each step).
  NOT MET / NOT FLOWN, said first:
  - THE COCKPIT'S START (item 1) IS COMMITTED AND HAS NOT RUN IN A BROWSER (section 16; unit-tested and
    type-checked only). Its first flight is builder 3's image gate, the next ticket in the GPU's line
    (out/scratch/cold-start/logs/b3-g0-image-gate.log: it flies whatever is HEAD when it starts); then
    tests/browser/cold-start/cockpitStart.spec.ts and tests/browser/cockpit, and featureStarts for the tasks
    before (the lead's control run on 2e6132b8) and after. IF A PAGE WITH A CABIN FAILS, THE COCKPIT'S COMMIT IS
    THE ONE TO LOOK AT.
  - BUILDER 2's LAST JOB DID OUTLIVE ITS STOP (it kept its ticket and started at 22:15Z).
    ITS MEASUREMENT AFTER THE CUTS FAILED (b2-p2-vehiclePrepare-after.log): the spec waited 600 s for the whole
    page's `window.__test.isIdle()` on the app's URL flight at 2560 x 1440 and never got it - a miss of the
    spec's wait, nothing about the cuts. WHICH FEATURE KEPT THAT PAGE FROM IDLE IS NOT KNOWN YET (the lead asks
    for its name); the wait is rewritten in the working tree (in flight with the craft, the pad and the cabin
    whole; what is still busy is printed) and is flown short before it is relied on.
    ITS IMAGE GATE took pages of 36afa2a2 at 22:26Z (builder 2's 6c411db7 and d8b9b23d, builder 3's measuring
    commit, other packages' commits; NOT the cockpit's start): RUNNING, not read (b2-g4-image-gate.log).
  - ITEM 3, THE BANDS: COMMITTED AND NOT FLOWN - the mesh store writes a decoded image in bands of rows again
    (src/render/core/mesh/textures.ts: `copyExternalImageToTexture` with an origin in the source and in the
    texture, the default piece of 64 rows of a 2048-wide map inside the 2 ms budget; the path the proof's first
    test showed exact), and its two mip pipelines are prepared ahead (`MipGenerator.prepare`: the first
    image's last band creates none in its frame; `uploadFrame` waits for them). THE PROOF MUST BE GREEN ON THIS
    COMMIT AND IS NOT RUN YET: `tests/browser/cold-start/textureProof.spec.ts` (all 70 textures at rest against
    the old way), then `vehicleTextures.spec.ts` in class gpu for the longest frame's upload.
  - Items 2 (the vehicle's single frames; its and the site's starts - headless numbers below), 4 (the
    atmosphere's start: read, nothing changed), 5: open.
  THE VEHICLE'S AND THE SITE'S STARTS, HEADLESS (out/scratch/cold-start/vehicleBuild.ts; logs/
  b3-h2-vehicleBuild.log): the vehicle generates 25 parts in 487 ms on cold code / 432 warm (959,234 triangles,
  54.9 MB of arrays; of 50 ms or more: meridian-m1 77, kestrel-capsule 75, meridian-m2 55, heron-descent-stage
  52), the site 34 structures in 276 ms (the umbilical tower 101 ms, the fence 45, the groundworks 39). Both
  are synchronous `init`s, so in the app's run c10 they are INSIDE the task booked to the terrain's window
  (its "one task of 1,136 ms": the tail of the terrain's start, the vehicle's whole start, the site's whole
  start and the head of the ocean's are one task; told to the lead, who told the terrain's builder). THE
  LEAD'S WORD FOR ITEM 2b: nothing of their geometry before a craft or a pad is in the scene or asked ahead;
  the generation in a worker, the arrays transferred, the same bytes by unit test, never half a craft.
  MEASURED HEADLESS (out/scratch/cold-start/cockpitBuild.ts; logs/b3-h1-cockpitBuild.log): THE COCKPIT'S ONE
  TASK OF 742 ms IS THE CABIN'S GEOMETRY ON THE MAIN THREAD, NOT COMPILATION - `buildCockpitModel` 1,151 ms on
  cold code and 704 ms on a second run (329,447 vertices; 327,681 triangles of the full level; a BVH of
  5.9 MB), `meshBvh` of the two reduced levels 72 + 9 ms, `buildChunks` 13 ms. The library has ONE layout.
  The 22 synchronous pipelines: 13 `.get()` at the end of `init`, 7 in the constructors of the probe (3), the
  sun map, the lamp maps and the displays (2), the occlusion bake's, and the core's mip pipeline for the
  label atlas (`mipgen.r8unorm`, created at the atlas's first use).
  COMMITTED, NONE OF IT FLOWN IN A BROWSER:
  (1) 2e6132b8 - tests/browser/cold-start/featureStarts.perf.spec.ts (a start's tasks of 50 ms with what ran
      in them, the pipelines by kind, the busy time by place; the cockpit, the vehicle with the site, the
      atmosphere) and the lab kit's `lab.start:<id>` marks (the lead's word given).
  (2) 6892f431 - the render core's two additions (the lead's word given; the terrain's builder is told to use
      the first): `PipelineSet` (src/render/core/shaders/pipelineSet.ts: the ocean's set made general;
      tests/unit/render-core/pipelineSet.test.ts 6 of 6, with the case of a shader that does not compile ending
      in the words of a synchronous failure) and `MipGenerator.prepare(format)`.
  (3) THE COCKPIT'S START (section 16): the cabin built in a worker when a cabin is first in the scene or
      asked for (`askCabin`), its arrays transferred (tests/unit/cockpit/cabinBuild.test.ts: the bytes of
      `buildCockpitModel` on the spot, every array handed over); every pipeline through a `PipelineSet`, with
      explicit layouts where 'auto' stood; the cabin's upload a step a frame; nothing of a cabin drawn before
      all of it is in, the feature busy until then; the cockpit lab and the integration lab wait for the cabin
      before they say ready; tests/browser/cold-start/cockpitStart.spec.ts; request app-integration-35 (the
      app asks for the cabins behind the title's key).
  Working tree at that commit: tests/unit/cockpit, tests/unit/vehicle, pipelineSet, shaderLibrary,
  textureLoads, boundaries: 22 files, 237 passed; typecheck:paths OK; check-stubs OK.

- 2026-12-03 21:50 UTC, THE LAST LINE OF BUILDER 2 (stopped on context). Every path of builder 2 is committed.
  NOT MET / NOT DONE, said first:
  - T1 (the title over the planet in 8 s and 25 MB): 13.6 s and 31.0 MB in the app's run c10 ON THE CANDIDATE
    BOOT PACK. T2 (Play in 30 s and 150 MB) IS MET ON THE CANDIDATE: 24.4 s and 70.0 MB - AND ONLY THERE: the
    candidate is not deployed, the two deploy files wait for the user (below). On the deployed pack (c9):
    15.5 s / 55.2 MB and 34.0 s / 143.8 MB.
  - THE COCKPIT'S START (the lead's item of 21:35Z: no synchronous pipeline and no task over 50 ms; one task of
    742 ms in c10): NOT STARTED. It is the successor's first item ("next, in order").
  - REQUEST app-integration-28, THE VEHICLE'S SINGLE FRAMES: the garbage is cut (d8b9b23d) and proven to move no
    pose and no row; WHETHER COLLECTIONS ARE THE 9.4 ms FRAMES IS NOT SHOWN. The measurement BEFORE the cuts WAS
    NOT MADE: a miss of builder 2's (the spec opened its page by a bare path and failed in 3.8 s on 77297b22;
    cured in 591d077a, after the cuts were in). The measurement after is in the queued job.
  - THE IMAGE GATE ON THE COCKPIT'S MAPS (6c411db7) AND THE CUTS (d8b9b23d): QUEUED, NOT READ. The job
    (class gpu): `tests/browser/cold-start/vehiclePrepare.perf.spec.ts --project=perf`, then
    `BASELINE_ACTUAL_DIR=out/screens/cold-start/baselines npx playwright test tests/browser/shell/
    baselines.record.spec.ts --project=functional`; its logs: out/scratch/cold-start/logs/
    b2-p2-vehiclePrepare-after.log (and out/cold-start/vehiclePrepare.json) and b2-g4-image-gate.log. READ
    THEM FIRST. AT BUILDER 2's STOP (21:48Z) THE JOB STILL WAITED IN THE GATE behind a gpu-shared run: if the two
    logs are not there, it did not outlive the stop - both commits are then COMMITTED AND UNFLOWN IN A BROWSER
    (the cockpit's maps were flown functionally on 77297b22; the cuts never), and the two commands above are
    the first thing to fly. Expected of the gate: the count of the gate below, with the cockpit's checkpoints
    (`lunar-surface-cockpit`, `sweep-cockpit-leo`, `sweep-app-cockpit`) at 0.
  - THE PADS' WIRES (`pad-noon` 200 pixels, `pad-sunset` 127): CLEARED OF THE TEXTURES AS FAR AS BYTES CAN SAY,
    CAUSE NOT FOUND; the lead flies the control by commits (04d4608a at 0, 4b830da3 at 200; the list of the
    commits between is in the line below). The proof's numbers, on pages of a commit (b2-f1-functional.log,
    77297b22): a band of rows, a staged band and a second whole copy are each one whole copy's bytes (six
    files, 0 bytes: `copyExternalImageToTexture` with an origin is exact in Chrome 158); all 70 library
    textures at rest, 777 mip levels, 0 bytes off the old way, none missing.
  - The sky's stages are not wired (section 13). The two at-rest pictures of the last batch
    (cloud-cover-full.png, cockpit-detail.png) were NOT looked at; the two loading ones were.
  MET / BUILT, each committed and unit-tested, with what a browser showed:
  (1) THE VEHICLE'S TEXTURES (79ac4d7f, 57479f32, 84f984da; section 9): none before a craft or a pad is in
      the scene (95.22 MB stood at the features' start); reduced copies first (8.23 MB; every map on screen
      1.5 s after the first request at 50 Mbit/s), the full maps in their place (95.13 MB, idle after 17.0 s:
      the link); one whole image a frame, the dearest 3.86 ms, the longest frame's upload 4.72 ms.
  (2) THE CLOUD MAP COARSE FIRST (0c513bba; section 10): cover 2.92 MB, then the map's 38.35 MB in its place;
      drawn and not idle on the cover; AT REST 0 OF 921,600 PIXELS differ from a page that loaded the map alone.
  (3) THE BOOT PACK FOR THE TITLE'S PICTURE (fb180ad7; section 11): 8.17 MB where the deployed one is 19.97;
      the file set of a build; the budget's count of the program corrected; the Earth's set repacked locally.
  (4) STACK_BOOT_PACK (10b55fa9): the local stack serves the candidate, said in words; flown both ways.
  (5) THE COCKPIT'S MAPS (6c411db7; section 12): 0 MB at the feature's start, 8.04 MB when a cabin is first
      drawn; drawn without its fine relief and not idle meanwhile (cockpitMaps.spec.ts green on 77297b22).
  (6) THE IMAGE GATE on (1) to (4), pages of f39b58ac: 26 of 33; the pads' wires and the five known differ.
  WAITING FOR THE USER (builder 2 wrote neither file and uploaded nothing; request platform-delivery-5):
  deploy/boot-manifest.json -> the manifest of d5568d26a82417ffeb20846be8e907ec (8,171,669 bytes; T2 met on it,
  not deployed); deploy/pack-sets.json -> the Earth's index f9c6391aebc4af461369b3a76b6e6383 and `assets`
  dropped for `assets-<build>`. The deployed pack is also of another bake than the tiles (ab20fdfc579d4015).
  WAITING BEHIND THE USER'S WORD ON ANOTHER BUILDER'S CHANGE: the sky's stages (src/render/sky/feature.ts is
  held; request sky-lighting-12 has the thirty lines, section 13 the one correction).
  NEXT, IN ORDER:
  1. THE COCKPIT'S START (src/render/cockpit/feature.ts `init`; read by builder 2, nothing measured):
     (a) its last lines call `.get()` on thirteen tracked pipelines one after the other - ambientPipe,
     interiorDepth, interior, decals, display, ballPipe, shadow, glassMul, glassAdd, tunnelPipe, interiorProbe,
     displayProbe, windowProbe - with the comment "Compile now so that shader errors surface before the first
     frame": that is the synchronous compilation; the sun map, the lamp maps, the probe and the displays make
     their own modules and pipelines in their constructors;
     (b) before that, for EVERY cockpit layout of the library, `buildCockpitModel` (the cabin's geometry on the
     main thread) and `uploadModel` with the occlusion bake on the GPU - what the 742 ms is besides compilation
     is most likely there, and it is done for every layout although one cabin is drawn;
     (c) 6c411db7 already moved the two detail strips out of the start and gave the feature a `detailMaps`
     state and an `isIdle()` that is false while they load - the same shape (ask when a cabin is first drawn,
     busy until ready) fits the pipelines and the per-layout models; the pattern for the asynchronous
     pipelines is the ocean's 3ae41f96 (src/render/ocean/pipelines.ts; request app-integration-11 part 1);
     (d) the cockpit's checkpoints are `lunar-surface-cockpit`, `sweep-cockpit-leo`, `sweep-app-cockpit`, and
     every checkpoint with the capsule seen from outside draws its cabin through the windows.
  2. Read the queued job's two logs (above); if the gate is not at its count, the cockpit's maps and the cuts
     are the two commits to part.
  3. Request app-integration-28: a measurement before the cuts on 77297b22 (the lead's control run serves a
     named commit; the spec as of 591d077a), then judge the cuts by the frames with a collection in them;
     what is left of the feature's garbage is the lander's leg poses (32 kB a frame, parts/lander.ts `quatAlong`).
  4. The sky's thirty lines when feature.ts is free; request app-integration-32's items with the app.

- 2026-12-03 21:20 UTC, BUILDER 2. THE IMAGE GATE HAS RUN ON THE TEXTURE AND CLOUD WORK (compare only; pages of
  f39b58ac, holding 79ac4d7f, 57479f32, 0c513bba, 84f984da; not the cockpit, not the garbage cuts;
  out/scratch/cold-start/logs/b2-g3-image-gate.log): 26 OF 33 THE SAME. NOT AT 0: `pad-noon` 200 pixels and
  `pad-sunset` 127 (the lightning masts' wires; see below: NOT the textures' bytes, cause not found, the lead
  flies the control by commits); the five known (`ascent-cloud-deck` 909 by one level, `parachute-descent`
  459,323, `splashdown` 510,995, `ocean-climb-2m` 872,361, `ocean-climb-200m` 824,535: builder 1's counts).
  Every other checkpoint with a vehicle or a structure at 0; `sweep-hud-leo` had another state on its first
  load (1 pixel, 1 level; the reference on the second).
  THE PADS' WIRES: THE SUSPECT OF THE LINE BELOW IS REFUTED. On pages of the commit (b2-g3-proof.log): a band of
  rows written with `copyExternalImageToTexture`, a staged band and a second whole copy are each the bytes of
  one whole copy (six files of every kind, 0 bytes differ: exact in Chrome 158, also for the terrain's
  uploads); and the store's textures at rest are the old way's at every mip level (69 textures, 0 bytes; the
  seventieth is used by no model of that scene, the proof asks for every material from ba7053b0 on). The pads
  were at 0 on 04d4608a and at 200 on 4b830da3; page-changing commits between: terrain-render 62082888,
  d1369e2c, 1d1906cc, f73cf5c3, 06b7bd9d, 4b830da3; the app's 2cbdf319, b7b9e883; the lead's d3e4be3f;
  contact-docking's 57c41887, bdf8786d, 8a14fe84; builder 2's 79ac4d7f, 57479f32, 0c513bba. The crops read as
  a sub-pixel shift of thin geometry. The whole-image write (84f984da) stays: it is the old call.
  COMMITTED SINCE: 6c411db7 the cockpit's maps asked for when a cabin is first drawn (section 12; NOT YET FLOWN).
  IN THE WORKING TREE, NOT COMMITTED UNTIL THE MEASUREMENT BEFORE THEM HAS RUN: the vehicle's garbage cuts for
  request app-integration-28 (src/render/vehicle/instancePose.ts, src/render/core/mesh/instanceRows.ts and
  their use in vesselFeature.ts and meshSystem.ts; both bit-identical by test; headless the feature allocates
  61 kB a frame where it allocated 133, and the mesh batch about 93 kB a frame less).
  QUEUED (one job, class gpu): the measurement before the cuts (tests/browser/cold-start/
  vehiclePrepare.perf.spec.ts), then the proof, the cockpit, the cloud cover and the vehicle's textures.
  THEN: the cuts' commit, the measurement after, the image gate on cockpit and cuts.

- 2026-12-03 20:25 UTC, BUILDER 2. A MISS OF BUILDER 2'S OWN, FOUND BY THE TERRAIN BUILDER'S IMAGE GATE (pages of
  4b830da3, with 79ac4d7f and 57479f32): `pad-noon` DIFFERS BY 200 PIXELS AND `pad-sunset` BY 127, every one on
  the lightning masts' catenary wires and their attachment points - THE SETTLED PICTURE OF THE SITE'S STRUCTURES
  IS NOT THE REFERENCE SINCE THE TEXTURE WORK. The wires are `steel-dark` (cast_n, cast_orm: 512 x 512), a pixel
  wide: they sample the maps' smallest mip levels. THE SUSPECT: since 57479f32 a map is written to the GPU in
  bands of 64 rows (`copyExternalImageToTexture` with an origin), a 512-wide map in two; 79ac4d7f wrote such a
  map in one copy, as before the work. NOT YET KNOWN whether a band is the same bytes as the whole image in
  Chrome: the diagnosis is queued behind the GPU slot (tests/browser/cold-start/textureProof.spec.ts: six
  files' level 0 written three ways against one copy of the whole image; and all 70 library textures as the
  store shows them at rest, every mip level, byte for byte against the old way - labs/vehicle/textureProof.ts).
  IN THE WORKING TREE, NOT COMMITTED: the store writes every image WHOLE, by the old call, one image a frame
  (src/render/core/mesh/textures.ts) - at rest the same bytes by construction; the proof; and, waiting behind
  this by the lead's word, the cockpit's maps (section 12) and the vehicle's per-frame garbage for request
  app-integration-28 (instancePose.ts, instanceRows.ts: 133 kB -> 61 kB a frame in the feature headless, about
  93 kB a frame less in the mesh batch; poses and rows bit-identical by test). NOT RUN: any image gate of
  builder 2's own; the cloud cover, the cockpit and the measurement for app-integration-28 in the browser.
  THE NEXT STEPS, IN ORDER: read the diagnosis; commit the fix with the proof; ONE batch on that commit - the
  proof, then the whole image gate (all 33 checkpoints have a vehicle or a structure) at the reference's
  counts; only then the cockpit, the cloud cover's batch and app-integration-28.

- 2026-12-03 19:25 UTC, BUILDER 2, RUNNING. NOT MET, said first: T1, T2, T3 as a whole (the app's run c8, WITH
  the vehicle's textures out of the start: the planet behind the title 32.6 s / 165.5 MB, Play 50.2 s / 263.1 MB;
  the app flies the next runs). NOT RUN: THE IMAGE GATE on anything below (queued behind the GPU slot, on
  10b55fa9); the cloud cover in the browser; the vehicle's textures with the smaller piece; the cockpit's change
  in the browser (it is written, NOT COMMITTED until the gate's pages are taken). NOT STARTED: request
  app-integration-28's vehicle section.
  COMMITTED, each unit-tested (sections 9 to 13):
  (1) 79ac4d7f, 57479f32 THE VEHICLE'S TEXTURES asked for when a craft or a pad is in the scene, reduced copies
      first, uploads in pieces (section 9);
  (2) 0c513bba THE CLOUD MAP COARSE FIRST: a 2.92 MB cover derived when the set is packed, never written into
      the baked set (section 10);
  (3) fb180ad7 THE BOOT PACK'S LIST FOR THE TITLE'S PICTURE (8.17 MB where it was 19.97), the file set of a
      build, the budget's count of the program corrected (section 11); LOCALLY the Earth's set is repacked with
      its cover (every stack run sees the cover from now) and the candidate boot pack is built;
  (4) 10b55fa9 STACK_BOOT_PACK=<pack id>: the local stack serves a candidate boot pack, said in words; flown
      once with it and once without (section 11).
  WAITING FOR THE USER (cold-start wrote neither file and uploaded nothing): deploy/boot-manifest.json and
  deploy/pack-sets.json; what each would hold is in request platform-delivery-5 and section 11.
  REQUESTS FILED BY BUILDER 2: app-integration-32 (the key on the cover, the reader for the cloud layer,
  askTextures behind the key, the upload budget), capability-settings-10 (the bench's needs list),
  platform-delivery-5 (the two files; the index head read before the boot pack answers).

- 2026-12-03 18:50 UTC, BUILDER 2. BUILT AND COMMITTED: the vehicle's textures (79ac4d7f, 57479f32;
  section 9): asked for when a craft or a pad is in the scene, reduced copies first, written to the GPU in
  pieces inside a frame budget. Headless: 95.22 MB at the features' start BEFORE; AFTER nothing from the menu's
  orbit, 5.21 MB then 62.72 MB for the lunar stack, 3.31 MB then 35.43 MB for the launch complex. In the browser
  (the vehicle lab's pad scene at 50 Mbit/s): every map on screen from its reduced copy 1.5 s after the first
  request, idle on the full maps after 17 s; the longest frame's upload was 3.37 ms with the first piece size,
  the piece is now a quarter of it and the budget the terrain's 2 ms - NOT YET FLOWN with it.
  LEFT, IN ORDER: (2) the cloud map coarse first (clouds.ts, coverageSource.ts; the reduced cover is made by the
  pack tool as a DERIVED file of the pack, because the tile set's own manifest cannot name it: its contentHash
  covers `globals` and is the identity the proven bounds, the pads' record and pack-sets.json hold); (3) the
  boot pack's list and the `assets` set per build, locally; (4) the sky's thirty lines stay written out
  (request sky-lighting-12); (B, the lead's addition) `vehicle.prepare` in the frames after the lift-off
  (request app-integration-28). NOT RUN: the image gate on any of this.

- 2026-12-03 18:20 UTC, THE LAST LINE OF BUILDER 1. Every path of the package is committed; nothing of it runs.
  MET: item 1 (the terrain's 278 s: the cause found and cured, section 1a and 2; 278 s -> 22.1 s in the browser,
  5,834 requests and 630.6 MB -> 2,204 and 132.9 MB headless); the cloud loader's error word with its test; the
  delivery per file set (section 5); five requests filed.
  NOT MET, said plainly:
  - T1, T2, T3 (section 4): the planet behind the title at 58.7 s, Play at 95.1 s and 571 MB, nothing arrives
    after Play. What is left is the order in src/app (request app-integration-26: its builder has items 1, 2, 4, 5
    built and unflown; the page of 9b534e8a stops before its first frame on the menu path, the terrain feature's
    cover and rocks ask the lazy height authority) and the four other requests.
  - ITEM 4's MEASUREMENT WITH THE READER'S BYTES AND THE CACHE ON IS NOT MADE (run s1 met that stop). The numbers
    of section 4 are the app's run c7 on a build with the reader, `packcache=0`.
  - The sky's stages are a module, not wired (feature.ts was not to be touched); the vehicle's textures and the
    material sets are still read at their features' starts.
  THE IMAGE GATE (compare only, pages of 43f52f91, out/scratch/cold-start/logs/g1-image-gate.log): 28 OF 33 THE
  SAME, every view of the terrain among them (the pads, the ascents, the five LEO views, the translunar pair, the
  five lunar ones, the shoreline, the reentry, the sweeps): the workers' level 0 and the streamer's order moved no
  pixel. FIVE DIFFER, with the pixel counts of the ocean builder's own gate of 17:18 UTC to the pixel: the four
  views of the daylit sea of the ocean's running round (`parachute-descent` 459,323, `splashdown` 510,995,
  `ocean-climb-2m` 872,361, `ocean-climb-200m` 824,535) and `ascent-cloud-deck` (909 pixels by one level, in the
  plume's trail: docs/handoff/ocean.md 18.3 has it as a sighting of 2026-12-02's cluster, the lead's request
  ocean-18). NOT SHOWN BY A RUN OF MY OWN: that `ascent-cloud-deck` differed before 253dd21d (the last gate that
  had it the same is of 14:28 UTC, before the ocean's commits of 16:10 to 16:36 and before mine).
  KNOWN LIMITS: a reader whose worker dies fails the page's client (`fail`), but the tile workers' reads on their
  own ports wait for ever; a read of the network is answered after its write to the cache (0.88 ms a 100 kB put);
  the reader's memory is 96 MiB beside each worker's 96 MiB of decoded tiles.
  THE NEXT BUILDER'S FIRST THREE: (1) the cold start with the reader's bytes once the app's page starts
  (section 7's command; out/cold-start/coldstart.json); (2) request sky-lighting-12's thirty lines when feature.ts
  is free; (3) the material sets and the vehicle's textures out of the features' starts with their owners.

- 2026-12-03 17:30 UTC. THE CAUSE OF THE TERRAIN'S 278 s IS FOUND AND CURED (sections 1a and 2): the page's
  emulated link reaches its workers, and eight pack sources that shared nothing carried about 1.5 GB over it; with
  ONE reader the same view is 132.9 MB and 2,204 requests headless (630.6 MB and 5,834 before), and the terrain's
  step of the boot is 22.1 s in the app's run c7 (278 s in c6). The HTTP cache and the origin-private cache, my
  first suspects, are measured and cleared. RUNNING: this package's own cold-start run on the stack
  (out/scratch/cold-start/logs/s1-coldstart.log), then the image gate. The line below is superseded where they differ.
- 2026-12-03 17:00 UTC. BUILT AND COMMITTED (sections 2, 3, 5): the page's ONE READER OF PACKS and everything the
  terrain's workers do with it; the streamer's order; the cloud loader's error word; the sky's stages as a module;
  five requests (app-integration-26, sky-lighting-12, vehicle-pad-14, platform-delivery-4, atmosphere-clouds-14).
  MEASURED: the workers' pattern headless BEFORE (section 1). QUEUED BEHIND THE GPU SLOT (the ocean's batch has
  held it since 16:36): the browser batch on ranged requests (tests/browser/cold-start/ranges.spec.ts). NOT YET
  MEASURED: the workers' pattern headless AFTER, the cold start on the production build AFTER, the image gate.
  NOT MET, said first: T1, T2 and T3 are the app's order (request app-integration-26) plus the requests above;
  nothing of src/app was changed by this package, so the title is still drawn before the planet and Play still
  waits for every feature.

## 1. THE TERRAIN'S 278 SECONDS ON PACKS: THE CAUSE

What run c6 did not show (read from the code, then measured):

- THE HTTP CACHE WAS OFF FOR THE PAGE AND ON FOR THE WORKERS. tests/browser/app/coldstart.spec.ts sends
  `Network.setCacheDisabled` and the emulated link to the PAGE's session; a worker is another target. So the
  height authority's 36 merged ranges went past the browser's cache, and the eight tile workers' thousands of
  ranges into the same few pack objects (up to 256 MiB each, declared `immutable` by the stand-in as by the
  bucket) went through it.
- EVERY WORKER HAD A PACK SOURCE OF ITS OWN: its own pack list and index reads, its own resident pyramid (levels
  0..2 of the Earth and the Moon), no boot pack, and a read-only origin-private cache (the page opens the cache
  first and is its one writer: NOTHING A WORKER READ WAS EVER KEPT FOR THE NEXT VISIT).
- A worker runs one job at a time and a job's reads are merged with nobody else's: every neighbour a bake reads
  (heights for its border, the eight night-light tiles around it) is fetched again by every worker that needs it.

HEADLESS, BEFORE (out/scratch/cold-start/workerPattern.ts: the real pack source and the real height authority,
EIGHT SOURCES as the workers had them, against the bucket stand-in over data/packs in `ranges` mode, 20 ms added
to every request, no bandwidth limit; the menu's view as a job list: the Earth's levels 0..3 whole (510 tiles),
the Moon's 0..2 (126), and the Earth's levels 4..6 inside the horizon's angle from 800 km, halved per level (232):
868 jobs, each asking what tileWorker.ts `runJob` asks; no bake, no decode):

| Phase | Requests | MB received | MB asked | Reads | Seconds |
|---|---|---|---|---|---|
| The eight workers' start (index, resident pyramids, sampled discs) | 360 | 226.30 | 209.34 | 3,488 | 2.52 |
| The view's 868 jobs | 5,474 | 404.31 | 355.61 | 14,959 | 6.22 |
| Together | 5,834 | 630.6 | 564.95 | 18,447 | 8.7 |

6.3 requests a job, a request's median 52,680 bytes (p90 182 kB, largest 717 kB), at most 192 in flight at the
start (eight sources of 24 each) and 88 during the jobs. SO THE PACK SOURCE'S OWN LOGIC IS NOT THE 278 s: in Node,
with 20 ms a request and no limit on the bytes, the view is resident in 8.7 s - what plain files take. WHAT IT
IS, is 630 MB AND 5,834 REQUESTS for a view whose different bytes are 121.6 MB.

### 1a. THE BROWSER BATCH: THE CAUSE IS THE LINK, CARRYING EVERY BYTE UP TO EIGHT TIMES

tests/browser/cold-start/ranges.spec.ts (runs b1 and b2, Chrome 158, no game page: eight workers, a job at a time,
six ranges of 30 to 180 kB a job, 1,200 requests into the four largest pack objects of the Earth's set, from the
bucket stand-in; out/cold-start/ranges.json):

| How the eight workers' 1,200 ranges (126 MB) were asked | Seconds | A request, median |
|---|---|---|
| Past the HTTP cache (`cache: 'no-store'`), twice | 0.46 to 0.73 | 16 to 25 ms |
| THROUGH THE HTTP CACHE (a plain ranged fetch: what the pack source sends) | 0.51, 0.75 | 13, 27 ms |
| UNDER THE PAGE'S EMULATED LINK (the cold-start spec's two CDP commands on the page's session) | 22.16 | 450 ms |

The origin-private file system in a worker: a miss 0.07 ms, a put of 100 kB 0.88 ms (0.34 ms each of 100 at
once), a hit 0.42 ms.

- THE HTTP CACHE IS NOT THE CAUSE (my first suspect, refuted: the option that kept ranged requests out of it was
  taken out again, 4a31b22a), AND NEITHER IS THE ORIGIN-PRIVATE CACHE (run c7 of the app's builder, `packcache=0`,
  is confounded: its build already had the reader).
- THE PAGE'S EMULATED LINK REACHES ITS WORKERS. 124 MB at 50 Mbit/s are 19.9 s; the workers took 22.2 s. The
  app's hand-off (5a.1) took the workers to be outside the link because their requests are outside the page's
  byte COUNT (they are: a worker is another target for `Network.loadingFinished`); the throttle applies to them.
- SO THE 278 s WERE BYTES: at 6.25 MB/s, 252 s of a link the terrain had to itself (123.6 to 376.2 s) are about
  1.5 GB. Eight pack sources, none sharing anything: every worker's own index and coarse pyramid, and every
  neighbour's tile once per worker whose bake reads it. (The headless list above is 630 MB for 868 jobs; the real
  view of the page asks for more tiles than that list.) "About 8 s on the dev server" was measured WITHOUT an
  emulated link: on plain files the same redundancy is hidden by the browser's HTTP cache (a tile is a URL, the
  second worker to ask is answered locally).

## 2. THE CURE (what is built)

ONE READER OF PACKS FOR THE PAGE. `src/terrain/packReader.ts` (headless: the protocol, `servePackReader`,
`connectPackReader`, the factory `setPackReaderFactory` / `packReaderFor`), `src/render/terrain/packReaderWorker.ts`
(the reader as a module worker: it owns the pack source, the cache, the boot pack once handed over, 96 MiB of
recent reads) and `src/render/terrain/sharedReader.ts` (`sharedPackReader(spec)`: one reader per pack description,
started by the first that asks; importing the module installs the factory; `window.__packReaders()` returns the
readers' counters). THE SINGLE PLACES TOUCHED:

- `src/terrain/tileSource.ts` `createTileSource`: a `pack` description is answered with the installed reader's
  client (the terrain feature's main-thread source is therefore the reader's, with no change to feature.ts);
- `src/render/terrain/streamer.ts` (the constructor): each tile worker gets a port of the reader in its init
  message; `src/render/terrain/workerProtocol.ts` `WorkerInit.port`; `src/render/terrain/tileWorker.ts` `init`:
  `connectPackReader(msg.port)` instead of a source of its own;
- `src/terrain/packSource.ts`: `memoryCacheBytes` (a memory of recent reads, least recently used out first,
  entries of at most 1 MiB; default 0), `PackSourceStats.fromMemory` and `memoryBytes`.

HEADLESS, AFTER (the same script, the same 868 jobs, 20 ms a request: ONE source with 96 MiB of memory for the
eight, the workers at level 0; no boot pack and no origin-private cache, which would take more off):

| Phase | Requests before -> after | MB received before -> after | Seconds before -> after |
|---|---|---|---|
| The eight workers' start | 360 -> 11 | 226.30 -> 1.67 | 2.52 -> 0.40 |
| The view's 868 jobs | 5,474 -> 2,193 | 404.31 -> 131.23 (120.08 asked; the rest is merged gaps) | 6.22 -> 6.36 |
| Together | 5,834 -> 2,204 | 630.6 -> 132.9 | 8.7 -> 6.8 |
| The link's own time at 50 Mbit/s for those bytes | | | 101 s -> 21 s |

12,472 reads, 8,020 of them answered from the reader's memory; 2.5 requests a job. The view's different bytes are
121.6 MB (the memory's content with a budget of 512 MiB): WITH 96 MiB NO BYTE IS FETCHED TWICE; with 32 MiB 12 %
more (134.0 MB). IN THE BROWSER: the terrain's step of the boot, 278 s in run c6, is 22.1 s in the app's run c7
(58.7 to 80.8 s; a build of the working tree at 253dd21d's content, `packcache=0`) - about 138 MB of a 50 Mbit/s
link. Section 4 has this package's own run.

What one client asks in one turn travels as one message and reaches the source in one turn, so a job's
neighbouring ranges are merged as before. An error of the source is the client's error with its words; a reader
whose worker fails rejects every read (`fail`).

THE WORKERS ARE READY ON WHAT THE BOOT PACK HOLDS (tileWorker.ts `WORKER_RESIDENT_LEVEL = 0`, was 2): a bake asks
for every tile it reads itself (`BodyTerrain.tileRequests`: levels 0..its own of every layer over its widened
footprint), so what is resident in a worker changes no bake; it decided when a worker was ready (26 MB of both
bodies, 20 of them not in the boot pack).

THE STREAMER'S ORDER (streamer.ts `rank`, `setResidentLevels`): the always-resident levels first, coarse before
fine, and of each level what a view wants now before the rest; then what the views want by their own priority;
the level loaded AHEAD (level 3 of the near body: 384 tiles) LAST. Before, every one of the 636 coarse tiles of
both bodies went before the first tile under the camera, and of the coarse ones the visible went last (a
selection pass overwrote their priority with its own small one). Only the order changes: what is resident when
the feature is idle is the same set.

TESTS: tests/unit/platform/packReader.test.ts (9: byte identity through the ports; EIGHT CLIENTS ASKING FOR THE
SAME TILES COST THE NETWORK WHAT ONE COSTS; one turn, few ranges; the boot pack handed over by one client answers
all; errors; the factory; the memory's budget and order; `no-store`). tests/unit/platform/packs.test.ts and
src/terrain/tileSource.test.ts green (28), tools/dev/boundaries.test.ts green.

## 3. THE ORDER OF THE BOOT: WHAT THE TITLE'S PICTURE NEEDS, WHAT WAS DEFERRED

- THE CLOUD LAYER'S SILENT FALLBACK IS CURED: `src/render/atmosphere/coverageSource.ts` is the one place that
  tells "this body has no cloud map" (a set the listing does not name; a manifest without the map) from "the map
  could not be read" (a manifest that does not answer, a 404 included: thrown, and reported by the cloud system
  as `cloud coverage map of earth: /tiles/earth/manifest.json: HTTP 404`). tests/unit/atmosphere/
  coverageSource.test.ts (5). The map was never awaited by the feature's start: it blocks Play, not the frame.
- THE SKY IN STAGES: `src/render/sky/skyLoader.ts` (4 tests): `milkyWayStages` - coarse (256^2 and below: 349,524
  bytes a face, exactly the range the boot pack holds), colour (1024^2 and 512^2: 5.24 MB a face, 31.5 MB), detail
  (2048^2 as luminance: 16.78 MB a face, 100.7 MB) - and the two places the bytes come from (`packSkyFiles`,
  `urlSkyFiles`). NOT WIRED: feature.ts holds another builder's uncommitted work; request sky-lighting-12 has the
  thirty lines.
- THE HEIGHT AUTHORITY'S 99.66 MB before the first frame: `createTerrainProvider(..., { preload: [] })` already
  makes every body lazy (`loadBody`, `loadDisc`); the call is the app's (request app-integration-26, item 2).
- THE VEHICLE'S 95 MB: the textures are made with the materials at the feature's start, in the core's mesh store:
  not a loader this package could reorder without a stand-in for an untextured material (request vehicle-pad-14).
- THE MATERIAL SETS (29.2 MB) are still awaited by the terrain feature's start (`createBody`): an unloaded set
  would be drawn as black detail near the ground; the stand-in is the look's owner's (app-integration-26, item 3).
- WHAT THE TITLE'S PICTURE NEEDS AND ITS SIZE (headless: the footprint of the view from 800 km as a job list
  with everything else withheld - the Earth's tiles that touch the horizon's cap at levels 0 to 3 and those inside
  it at 4 (whole), 5 (half the angle) and 6 (a quarter): 290 jobs = 3 + 6 + 12 + 37 + 84 + 76 + 72; no Moon, no
  level loaded ahead; `VIEW_ONLY=1` of the script): 54.0 MB OF DIFFERENT BYTES OF TERRAIN (59.7 MB received in
  970 requests; 9.5 s of a 50 Mbit/s link), of which the boot pack holds the images of levels 0 to 2 and the
  heights of levels 0 and 1. Beside the terrain: THE CLOUD MAP (38.35 MB as baked; about 2.4 MB reduced to
  2048 x 1024), the atmosphere's tables (computed), the two low-resolution albedo maps (0.75 MB, in the boot
  pack). NOT NEEDED: the sky's faces and catalogue (EV 14: no star), the Moon, the material sets (nothing of them
  from 800 km), the vehicle's textures, the cockpit, the height authority's pyramid (the picture collides with
  nothing), the sound. SO: at full detail the title's picture is 5 MB of program + 54 MB of terrain + 38 MB of
  cloud map = 97 MB, 16 s of the link: IT DOES NOT FIT T1's 25 MB. THE FLOOR OF T1 is the planet at LEVEL 1
  (20 km a texel: what the boot pack's heights allow; level 2 needs 9.38 MB of heights that do not fit) under
  the reduced cloud map, inside 5 + 20 MB, refined in place over the next 15 s. T2's 150 MB hold the full title
  picture (97 MB) and the sound (11 MB) with 40 MB to spare, IF the app defers the rest (app-integration-26).

## 4. THE NEW NUMBERS, AGAINST T1 TO T3

MEASURED ON THE PRODUCTION BUILD WITH THE READER: THE APP'S RUN c7 (2026-12-03 17:01 UTC, the app's spec, the
stack's split shape, 50 Mbit/s and 20 ms, a clean profile; a build of the working tree that held this package's
253dd21d and the app's and the sky's uncommitted work of that minute; `packcache=0`; green, no error;
out/app-integration-1/coldstart-packcache-0.json). Megabytes are the page's own requests; the reader's are not in
them (the app's spec does not read `window.__packReaders()`; about 138 MB by the terrain step's 22.1 s of link):

| Moment | Run c6 (before) | Run c7 (the reader) | Target |
|---|---|---|---|
| The title (wordmark and status line), on black | 3.66 s, 4.98 MB | 3.58 s, 5.01 MB | - |
| THE PLANET BEHIND THE TITLE (the first frame of the scene, coarse) | 98.2 s, 283.65 MB | 58.7 s, 282.87 MB | T1: 8 s, 25 MB - NOT MET |
| The terrain feature's first view (the boot's `terrain` step) | 278.1 s | 22.1 s | - |
| PLAY | 378.9 s, 433.86 MB (+ about 1.5 GB of the workers') | 95.1 s, 433.08 MB (+ about 138 MB of the reader's) | T2: 30 s, 150 MB - NOT MET |
| After Play | nothing: everything is read before it | nothing | T3 - NOT MET |

WHERE c7's 95 s GO: they are the link. 433 MB of the page's and 138 MB of the reader's at 6.25 MB/s are 91 s. The
first frame waits for the features' starts in series with their data (the height authority's 99.66 MB to 22.5 s,
then the vehicle's 95 MB, the material sets' 29 MB, the cockpit's 8 MB); Play waits for the sky's 134.5 MB (to
93.1 s) and the cloud map's 38.35 MB (to 82.4 s), both through the app's bridge. None of it is the terrain's any
more, and all of it is the ORDER: request app-integration-26.

THIS PACKAGE'S OWN RUN (s1, tests/browser/cold-start/coldstart.spec.ts, which adds the reader's bytes to every
mark; 17:36 UTC, build add457859957250f) DID NOT REACH THE FIRST FRAME: the working tree by then held the app's
9b534e8a (request 26's items 1, 2, 4, 5: "built, not yet flown"), and its menu path stops with `frame: terrain:
body "earth" is not loaded, so heightAt has no answer for it` - a frame hook asks the lazy height authority. The
finding is in the request. THE MEASUREMENT WITH THE READER'S BYTES, AND WITH THE CACHE ON, IS THEREFORE NOT MADE:
the first thing the next builder does, once the app's page starts again (section 7 has the command).

WHAT THE TARGETS NEED, BY THE BYTES (section 3): T2 is reachable - the title's full picture is 97 MB (program 5,
terrain 54, cloud map 38) and the sound 11: 108 MB, 17 s of the link, when the app reads nothing else before Play.
T1 is NOT reachable at full detail: its floor is a level-1 planet under a reduced cloud map from a boot pack
re-listed for it (platform-delivery-4), refined in place over the next 15 s.

THE IMAGE GATE (33 checkpoints, compare only) on HEAD: see section 0's newest line.

## 5. THE FILE SETS A DEPLOYMENT DOES NOT SERVE: THE DELIVERY EACH SHOULD HAVE

| Set | Bytes | Needed | Delivery | Client side |
|---|---|---|---|---|
| The sky's manifest, catalogue, named stars | 0.30 MB | the first frame of a night sky; not the title (EV 14) | THE BOOT PACK (they are in it) | skyLoader.ts built; wiring: sky-lighting-12 |
| The Milky Way's six faces | 134.2 MB | coarse with the first frame, the rest after Play | coarse stage (6 x 0.35 MB) in THE BOOT PACK (it is); the faces in the pack set `sky` (it exists), read by range | skyLoader.ts built; wiring: sky-lighting-12 |
| The cloud map | 38.35 MB | THE TITLE'S PICTURE | a 2048 x 1024 reduction of the same map in THE BOOT PACK (about 2.4 MB: platform-delivery-4), the full map a file of the pack set `earth` (it is), until the procedural cover replaces both | the error word built; coarse first: atmosphere-clouds-14 |
| The probe's two low-resolution albedo maps | 0.75 MB | the first frame's light | THE BOOT PACK (they are in it) | by address through the app's bridge today; sky-lighting-12, item 6 |
| The terrain's material sets | 29.2 MB (Earth 12, Moon 17) | the pad (the Earth's); the Moon's at the Moon | STATIC FILES OF THE CLIENT BUILD: a set is made with the program (`set.json` carries what the shader's uniforms read) | as today; the pack path (`packMaterialFiles`) is built and unused |
| The vehicle's textures | 95.15 MB, 69 files | the Hangar's turntable, a craft in the scene | STATIC FILES OF THE CLIENT BUILD, asked when a craft is shown, a reduced set first | vehicle-pad-14 |
| The cockpit's, the sound | 8.04, 11.01 MB | the flight; the sound at Play | STATIC FILES OF THE CLIENT BUILD (as today) | - |

THE PACKED `assets` SET IS STALE (found while wiring the material sets to it; the wiring was taken out again,
dba73f7c): packed 2026-11-12, 135.6 MB (vehicle 92.29, terrain 27.09, audio 10.99, cockpit 5.23); of its 143
terrain and vehicle files 54 differ from the client build's of today and ten of today's are not in it
(out/scratch/cold-start/stale.ts). Nothing checks a file set against its source (request platform-delivery-4).

## 6. PUBLIC API ADDED

```ts
// src/terrain/packReader.ts
interface ReaderPort { postMessage(message: unknown, transfer?: any[]): void; onmessage: ((ev: { data: any }) => void) | null }
interface PackReaderClient extends PackTileSource { stats(): PackSourceStats; readStats(): Promise<PackSourceStats>; fail(reason: string): void }
function servePackReader(source: PackTileSource, port: ReaderPort): void
function connectPackReader(port: ReaderPort, makeChannel?: () => { port1: ReaderPort; port2: ReaderPort }): PackReaderClient & { connect(): ReaderPort }
interface PackSpec { packListUrl: string; cache?: { kind: 'opfs'; maxBytes: number } | null }
function setPackReaderFactory(f: ((spec: PackSpec) => (PackReaderClient & { connect(): ReaderPort }) | null) | null): void
function packReaderFor(spec: PackSpec): (PackReaderClient & { connect(): ReaderPort }) | null
// src/terrain/packSource.ts
PackSourceOptions.memoryCacheBytes?: number; PackSourceOptions.rangeCacheMode?: 'no-store' | 'default'
PackSourceStats.fromMemory: number; PackSourceStats.memoryBytes: number; const MEMORY_ENTRY_MAX_BYTES = 1048576
// src/render/terrain/sharedReader.ts
const READER_MEMORY_BYTES = 96 * 1024 * 1024
function sharedPackReader(spec: PackSpec): (PackReaderClient & { connect(): MessagePort }) | null
function packReaderStats(): Promise<{ packListUrl: string; stats: PackSourceStats }[]>     // also window.__packReaders
// src/render/terrain/workerProtocol.ts
WorkerInit.port?: MessagePort
// src/render/terrain/materials.ts
const ASSETS_FILE_SET = 'assets'; type MaterialFiles = (setId: string, file: string) => Promise<Uint8Array>
function packMaterialFiles(source: { file(set: string, relPath: string): Promise<Uint8Array> }): MaterialFiles
function loadMaterialSet(ctx: RenderContext, setId: string, files?: MaterialFiles): Promise<MaterialSet>
// src/render/atmosphere/coverageSource.ts
function listBakedTileSets(fetchFn, tilesUrl: string): Promise<string[] | null>
function resolveCoverageMap(fetchFn, tilesUrl: string, tileset: string, mapName: string, baked: readonly string[] | null): Promise<{ url: string; global: GlobalMapManifest } | null>
// src/render/sky/skyLoader.ts
interface SkyFiles { file(path: string): Promise<Uint8Array>; range(path: string, from: number, length: number): Promise<Uint8Array> }
function packSkyFiles(source: { file; fileRange }, set?: string): SkyFiles;  function urlSkyFiles(base: string, fetchFn?): SkyFiles
function milkyWayStages(faceSize: number, mipLevels: number, limit: number, wantDetail: boolean, coarseSize?: number): MilkyWayPlan
```

## 7. HOW TO RUN

- `npx vitest run tests/unit/platform/packReader.test.ts tests/unit/atmosphere/coverageSource.test.ts tests/unit/sky/skyLoader.test.ts`
- headless, the workers' pattern: `node tools/dev/heavy.mjs --class=cpu -- npx tsx out/scratch/cold-start/workerPattern.ts 20 separate 8` (before) and `... 20 shared 8 "{\"memoryCacheBytes\":100663296}" 0` (the reader);
- the browser batch on ranged requests: `node tools/dev/heavy.mjs --class=gpu -- npx playwright test tests/browser/cold-start/ranges.spec.ts --project=functional`;
- the cold start with the reader's bytes: `STACK_NAME=fsp-cold-start node tools/dev/heavy.mjs --class=gpu -- npm run stack -- --page=build --shape=split -- npx playwright test tests/browser/cold-start/coldstart.spec.ts --project=functional`
  (THE STACK'S BUILD IS OF THE WORKING TREE, `npm run stack:client`: other builders' saved work is in it).

## 8. REQUESTS FILED

app-integration-26 (the order in src/app: one reader, lazy heights, parallel starts, Play), sky-lighting-12 (the
sky's stages wired), vehicle-pad-14 (the vehicle's textures), platform-delivery-4 (the stale `assets` set, the
reduced cloud map, the boot pack's list), atmosphere-clouds-14 (the procedural cover; coarse first until then).
By builder 2: app-integration-32, capability-settings-10, platform-delivery-5 (section 0's newest line).

## 9. THE VEHICLE'S TEXTURES (builder 2; request vehicle-pad-14; 79ac4d7f, 57479f32)

WHEN. A model's textures are no longer asked for by `MeshSystem.createModel`. They are asked for when the model
is first added to a batch (it is in the scene) or by `ModelHandle.requestTextures()`. The vessel feature asks
for EVERY model of a part when the first vessel that has the part is in the scene (also the models only a
later pose draws: the charred shield, a crushed pad, a lamp - none starts to arrive in the middle of a flight);
the site feature for a pad's structures when the pad is within its draw distance (80 km) of the camera OR of a
vessel of the snapshot (a craft on the pad is in the scene, and so is its pad, while the camera is still in
orbit: the transit's gate waits for both together). Both generate their geometry at their start as before.
`isIdle()` is "no texture that was asked for is still on its way": a reduced copy on screen is NOT idle.

COARSE FIRST. Beside every map `public/assets/vehicle/<name>.png` lies `coarse/<name>.png`: a quarter of the
side, the mean of 4 x 4 texels of the baked map, colour maps in linear light (tools/vehicle/coarse.ts; written
by each bake for what it bakes, and by `bake-textures.ts --coarse` from the baked files as they are - NO MAP WAS
BAKED AGAIN, the decal atlas is Chrome's drawing and would not come out the same). 70 copies, 8.23 MB for the
maps' 95.22 MB. tools/vehicle/coarse.test.ts holds every copy on disk to the reduction of its map on disk.
The loader (src/render/core/mesh/textureLoads.ts, headless): NO FULL MAP IS ASKED FOR WHILE A REDUCED ONE IS ON
ITS WAY; the reduced copy is shown, the full map replaces it in place, the reduced texture is given back.

UPLOADS ARE SPREAD OVER THE FRAMES, ONE WHOLE IMAGE AT A TIME (the lead's addition; 84f984da). Nothing is written
to the GPU between frames: the renderer calls the store once a frame (CPU scope `core.textures`), which writes
one image - whole, by the call the store always made - and more only inside 2 ms, by the running cost of a
texel and of an image's mip chain. At most two full maps are decoded and unwritten (a decoded 2048^2 map is
16 MB). BANDS OF ROWS WERE TRIED AND TAKEN OUT (57479f32 wrote a map in bands of 64 rows with
`copyExternalImageToTexture` and an origin): the terrain builder's image gate found `pad-noon` 200 pixels and
`pad-sunset` 127 off their references, all on the lightning masts' wires (`steel-dark`: cast_n and cast_orm,
512 x 512, written in two bands; a pixel-wide metal samples their smallest mip levels). At rest a texture must
be, to the byte of every mip level, what one copy of the whole image gives, and only that call gives it by
construction. THE PROOF stays in the suite: labs/vehicle/textureProof.ts and tests/browser/cold-start/
textureProof.spec.ts compare all 70 library textures as the store shows them at rest, every mip level, byte for
byte, with the same file loaded the old way on the same device; its first test prints how bands, staged bands
and a second whole copy compare with one whole copy (worth knowing for the terrain's uploads too). WHAT THIS
GIVES UP: one 2048 x 2048 image is written in one frame again (27 such frames when a craft and its pad first
appear); the spreading of one image can come back only on a path the proof holds to the byte.

MEGABYTES BEFORE A FIRST FRAME WITH A CRAFT IN IT (headless, on a mesh store that records what it is asked:
tests/unit/vehicle/textures.test.ts):

| | Before | After |
|---|---|---|
| The menu's orbit, no craft | 95.22 MB in 70 files, at the features' start | 0 |
| The lunar stack enters the scene | (already asked) | 46 maps: 5.21 MB of reduced copies, then 62.72 MB |
| The launch complex with a craft on it | (already asked) | 35 maps: 3.31 MB, then 35.43 MB |

IN THE BROWSER (batch A, pages of e821c887, the vehicle lab's pad scene, 50 Mbit/s and 20 ms, HTTP cache off;
tests/browser/cold-start/vehicleTextures.spec.ts; out/cold-start/vehicleTextures.json): 69 maps in 138 requests,
every reduced copy whole before the first full map is asked for (asserted); 8.23 MB of reduced copies in 1.45 s
(every map of the scene on screen 1.5 s after the first request); 95.13 MB of full maps in their place, idle
17.0 s after the first request - the link. The two pictures were looked at (out/screens/cold-start/
vehicle-pad-coarse.png, -full.png: the same scene; the stencils and the skin's panel lines are soft on the
copies). Uploads with the FIRST piece size (2048 x 256 texels inside 1 ms): 353 pieces for 138 images, at most
5 in a frame, the longest frame's upload 3.37 ms. With the piece and the budget as they are now: see section 0.

KNOWN LIMITS. A craft's textures arrive when it spawns, not behind the title's key: the app can ask ahead
(`askTextures`, request app-integration-32). The bench's needs list does not name the copies (request
capability-settings-10). Textures are written only in frames: a page that renders none shows none and is not
idle. A texture that is asked for is never given back when its craft leaves.

## 10. THE CLOUD MAP, COARSE FIRST (builder 2; requests atmosphere-clouds-14, platform-delivery-4 item 2; 0c513bba)

THE COVER IS DERIVED WHEN A SET IS PACKED; THE BAKED SET IS NOT TOUCHED (the lead confirmed the decision). A tile
set's `contentHash` is the hash of its manifest's body, `globals` included (tools/bake/common/layout.py), and it
is the set's identity: the proven terrain bounds, the pads' record, the golden's tile lines and
deploy/pack-sets.json are keyed by it. So the brief's "named in the manifest's globals" is true of the PACKED
manifest: tools/pack/derived.ts makes an overlay, data/cache/pack-derived/<set>/, with
`globals/cloudCoverage-2048.png` (2048 x 1024, the mean of 4 x 4 texels of the baked 8192 x 4096 map, the same
two channels: 2.92 MB for 38.35 MB) and a manifest that is the bake's plus the global `cloudCoverageCoarse`,
the bake's contentHash unchanged. The packer packs a plain file of the overlay in the place of or beside the
source's (`PackOptions.overlay`), the boot pack takes it from there, and `check` holds the overlay to a fresh
derivation: an overlay of another bake and a pack without its derived files are both refused. `cli.ts derive`
makes only the overlay; `cli.ts tiles` derives, then packs. THE DEV SERVER'S PLAIN FILES NAME NO COVER: a page
on them loads the full map alone, as before.

THE LOADER (src/render/atmosphere/coverageSource.ts): `CoverageFiles` is where manifests and maps are read -
`urlCoverageFiles(tilesUrl)` (the default) or `packCoverageFiles(<the page's pack reader>)`;
`resolveCoverageMap` names the map and, when the manifest has `<map>Coarse`, its cover. The error words are
builder 1's (a manifest's 404 is an error; on packs the reader's own word).

THE LAYER (clouds.ts): cover first - the entry is `ready` and `refining`, the layer draws,
`status().coverage` is `{ loaded, total, refining }` and `isIdle()` is false; then the full map takes its place
in the same entry (texture, wide map, width): the next frame rebinds, the published `clouds.coverageMap` is made
anew and the shadow map is marched whole. The textures it replaced are kept until `dispose`. A cover that
cannot be read is reported and the full map still comes; a full map that fails leaves the cover drawing,
reported. WHEN THE COVER BECOMES PROCEDURAL: `REDUCED_GLOBALS` (derived.ts) is emptied, the overlay and the
`coarse` branch of `loadCoverage` go, and nothing else knows of it.

IN THE BROWSER: tests/browser/cold-start/cloudCover.spec.ts (the atmosphere lab from 800 km; the spec answers
the packed set's two addresses with the derived files as they are on disk): cover before map, drawn and not
idle on the cover, and THE FRAME-EXACT PICTURE AT REST AGAINST A PAGE THAT LOADED THE MAP ALONE, pixel for
pixel. Results: section 0.

## 11. THE BOOT PACK FOR THE TITLE'S PICTURE; THE FILE SET OF A BUILD; THE CANDIDATE ON THE LOCAL STACK (builder 2; fb180ad7, 10b55fa9)

deploy/boot-pack.json says of every megabyte whether the picture from orbit needs it. An item with `after` is
measured and NOT packed: it comes after the first frame from the sets' own packs, and stands in the manifest's
`deferred` with its bytes and the reason.

| | MB | |
|---|---|---|
| IN THE PACK: the manifests of the Earth (the packed one), the Moon and the sky | 0.03 | every feature's start |
| the star catalogue and the named stars | 0.30 | the sky feature's start reads them |
| THE REDUCED CLOUD COVER | 2.92 | the title's picture is the cloud deck |
| the Earth's low-resolution albedo | 0.37 | the probe's first frame |
| the whole Earth at levels 0 and 1, every layer | 4.54 | heights 3.07, images 1.47: what the first frame is drawn from |
| THE PACK | 8.17 | it was 19.97 |
| AFTER THE FIRST FRAME: the Earth's images of level 2 | 3.96 | a tenth of the level is under the camera from 800 km |
| the Milky Way's coarse faces | 2.10 | no star at the title's exposure; today's loader never read them from the pack |
| the Moon (low-resolution albedo, albedo 0-2, heights 0-1) | 4.97 | behind the Earth's tiles in view |
| the Earth's masks and night lights of level 3 | 3.55 | of no use before level 3's albedo and heights (46 MB) |

With the program (4.65 MB: page, the gate's entry, the program behind it, the reader worker and the tile worker)
and the definitions (0.78 MB) the title's set is 13.60 MB of the 25. THE BUDGET HAD COUNTED THE PROGRAM AS
0.04 MB: the entry (14 kB, named by a meta tag) starts the program with a dynamic import and `firstPaintBytes`
followed static imports only (corrected, tools/pack/boot.ts). The pack: `d5568d26a82417ffeb20846be8e907ec`,
8,171,669 bytes, in data/packs/boot with its manifest. NOT MEASURED: what a page's first frame reads beyond
the pack on a real flight (the index heads of three sets, the pack list; the view's own tiles at levels 2 and
finer arrive after it) - that is the app's cold-start run with the candidate.

THE EARTH'S SET IS REPACKED LOCALLY with its overlay (under the stack's and the bake's slots, 11 s): 71 packs,
1 written (the plain files' pack, 41.7 MB), 70 unchanged; index `f9c6391aebc4af461369b3a76b6e6383`; contentHash
2344143b520fd3c4, the bake's; `check` clean (750,486 tiles, 4 files, 10.72 GB, 0 mismatches, 53 s). The pointer
of before is out/scratch/cold-start/earth-current-before.json. A STACK SEES THE COVER ONLY WITH THE CANDIDATE
BOOT PACK (or with `&bootpack=0`): the boot pack answers `earth/manifest.json` itself, before the set's packs are
asked, and the deployed pack carries its own copy of the manifest, without `cloudCoverageCoarse` (the app's run
c9 on the deployed pack: "the key still waited 16.7 s for the full map"; builder 2 had first said every stack
run would see the cover, which was wrong). The deployed pack's manifest is also of ANOTHER BAKE than the tiles
(built from contentHash ab20fdfc579d4015; the set is 2344143b520fd3c4).

THE FILE SET OF A BUILD (tools/pack/buildSet.ts; request platform-delivery-4 item 1): `cli.ts files
--build=data/stack/client/<hash>` packs `assets-<hash>` from the build's own `assets/` directories (277 files,
152.0 MB on e1e67a26; `check` clean), named by the build, checked against the build byte for byte; the local
sets of builds that are gone are removed; the set `assets` of public/assets is no longer packed. No loader
reads the set (the files' delivery stays the client build's static files, section 5); a loader that does
names it `assets-<the endpoint document's build>` (src/render/terrain/materials.ts still says `assets`: the
terrain's file).

THE CANDIDATE ON THE LOCAL STACK (the lead's word; deploy/local/bootPackChoice.ts). The launcher serves the deploy
manifest's pack while that pack is local. `STACK_BOOT_PACK=<pack id>` makes the LOCAL stack serve a pack of
data/packs/boot instead, for measuring: the stack's first log line, its endpoint document (`bootPackIs`), its
state and `status` say `CANDIDATE BOOT PACK <id>, NOT THE DEPLOY MANIFEST'S`; nothing of deploy/*.json is read or
written; no role sees the variable; refused with `--compose`. FLOWN ONCE EACH WAY (--page=dev --shape=split):
with it, the shell served 8,171,669 bytes whose SHA-256 begins with the id; without it, 19,969,602 bytes of
`5b7c3d4f...`, no CANDIDATE word in the log, no `bootPackIs` key, the state's manifest deploy/boot-manifest.json.
THE COMMAND FOR A COLD START ON THE CANDIDATE: `STACK_NAME=<name> STACK_BOOT_PACK=d5568d26a82417ffeb20846be8e907ec
node tools/dev/heavy.mjs --class=gpu -- npm run stack -- --page=build --shape=split -- npx playwright test
tests/browser/app/coldstart.spec.ts --project=functional`.

WAITING FOR THE USER (cold-start wrote neither and uploaded nothing): deploy/boot-manifest.json would be the
manifest of `d5568d26...`; deploy/pack-sets.json would name the Earth's index `f9c6391a...` and drop `assets`
for `assets-<build>`. Request platform-delivery-5 has both, and one finding: the pack source reads a set's index
head before it answers even the boot pack's own files of that set.

## 12. THE COCKPIT'S DETAIL MAPS (builder 2; the lead's item of 2026-12-03)

src/render/cockpit/feature.ts read `detail.json` and the two strips (detail-n.png 4.06 MB, detail-m.png 3.98 MB)
at its start. Now the start reads the manifest alone (478 bytes: the materials are packed with its layers) and
binds neutral one-texel arrays; the two maps are asked for by the first frame that draws a cabin (`askDetail`:
a vessel with a cabin has a pose - a seated pilot's craft, a capsule on the turntable), decoded, written a
layer a frame (`writeDetail`; sixteen layers of 512 x 512) and then take the arrays' place. Until then the
cabin is shaded with its detail layers off - the state the shader has for it (`ABLATE.detailTextures`) - and
`isIdle()` is false; `stats().detailMaps` is `'none' | 'loading' | 'ready' | 'failed'`. Once in, nothing differs
from before: the same textures, the same mip chains, the ablation mask as the caller set it. Spec:
tests/browser/cold-start/cockpitMaps.spec.ts. State and results: section 0.

## 13. THE SKY: NOT WIRED (the brief's item 4)

src/render/sky/feature.ts and flare.ts hold another builder's uncommitted change: untouched. The thirty lines
are request sky-lighting-12's "Requested change", as builder 1 wrote them, with ONE CORRECTION for the candidate
boot pack of section 11: the coarse faces are no longer in the pack, so the coarse stage is six ranges of
349,524 bytes from the sky set (after the title's key, where the app holds the sky back), not "0 from the
network"; the manifest and the catalogue are the pack's as before.

## 14. PUBLIC API ADDED BY BUILDER 2

```ts
// src/render/core (mesh store)
ModelHandle.requestTextures(): void
MeshSystem.registerCoarseTexture(idOrUrl: string, coarse: string): void
MeshSystem.loads(): { pending: number; total: number; unseen: number }
MeshSystem.setTextureUploadBudget(ms: number): void                 // default 2
MeshSystem.textureUploads(): TextureUploadStats                     // { pieces, images, lastMs, maxMs, maxPieces, maxPieceMs, maxFinishMs }
// src/render/vehicle
VesselVisualFeature.askTextures(vehicleId?: string): void
SiteFeature.askTextures(siteId?: string, padId?: string): void
const COARSE_TEXTURE_DIVISOR = 4;  function coarseTextureFile(file: string): string
// src/render/atmosphere
interface CoverageFiles { sets(): Promise<readonly string[] | null>; manifest(tileset: string): Promise<TileManifest>; file(tileset: string, path: string): Promise<Uint8Array> }
function urlCoverageFiles(tilesUrl: string, fetchFn?): CoverageFiles
function packCoverageFiles(source: { sets(); manifest(tileset); file(tileset, relPath) }): CoverageFiles
function resolveCoverageMap(files: CoverageFiles, tileset: string, mapName: string): Promise<CoverageMapAddress | null>   // { path, global, coarse: { path, global } | null }
AtmosphereFeatureOptions.files?: CoverageFiles
AtmosphereStatus.coverage: { loaded: number; total: number; refining: number }
// src/render/cockpit
CockpitFrameStats.detailMaps: 'none' | 'loading' | 'ready' | 'failed'
// tools/pack
PackOptions.overlay?: string | null;  PackOptions.only?: (relPath: string) => boolean
deriveTileSet({ sourceDir, derivedDir, log? }): DerivedSet;  derivedProblems({ sourceDir, derivedDir }): string[];  reducePng(bytes, divisor)
buildSetName(build: string): string   // 'assets-<build>'
BootItem.after?: string               // measured, not packed
// deploy/local
const BOOT_PACK_SWITCH = 'STACK_BOOT_PACK';  chooseBootPack(repo, candidateId): BootPackChoice | null;  roleBaseEnv(env)
```

## 15. HOW TO RUN (builder 2)

- unit: `npx vitest run tests/unit/render-core/textureLoads.test.ts tests/unit/vehicle/textures.test.ts tools/vehicle/coarse.test.ts tests/unit/atmosphere/coverageSource.test.ts tools/pack tests/unit/platform/bootPackChoice.test.ts`
- the reduced copies of the vehicle's maps, from the baked files: `node tools/dev/heavy.mjs --class=bake -- npx tsx tools/vehicle/bake-textures.ts --coarse`
- the cover alone: `npx tsx tools/pack/cli.ts derive --sets=earth`; a set with it: `node tools/dev/heavy.mjs --class=stack -- node tools/dev/heavy.mjs --class=bake -- npx tsx tools/pack/cli.ts tiles --sets=earth` (THE STACK'S SLOT TOO: the stack's stand-in serves data/packs, and a pointer must not move under a running stack), then `... cli.ts check --sets=earth`
- the boot pack: `npx tsx tools/pack/cli.ts boot --build=data/stack/client/<hash>`; the file set of a build: `... cli.ts files --build=data/stack/client/<hash>`
- the browser, each by itself: `node tools/dev/heavy.mjs --class=gpu -- npx playwright test tests/browser/cold-start/vehicleTextures.spec.ts tests/browser/cold-start/cloudCover.spec.ts tests/browser/cold-start/cockpitMaps.spec.ts --project=functional`

## 16. THE COCKPIT'S START (builder 3; the lead's item 1 of 2026-12-03). State and numbers: section 0

WHAT THE START WAS: `init` built the interior of every layout of the library on the main thread
(`buildCockpitModel`: 0.7 to 1.2 s headless for the Kestrel's 330 thousand vertices - the app's one task of
742 ms), wrote its buffers, baked its occlusion, and created 22 pipelines synchronously.

WHAT IT IS NOW.
- NO CABIN IS BUILT AT THE START. A layout's cabin is asked for by the first frame that has a vessel with that
  cabin in the scene, or ahead by `CockpitFeature.askCabin(layoutId)` (resolves with the interior when its
  geometry is in). The geometry is built IN A WORKER: src/render/cockpit/cabinBuild.ts is the one pure function
  (`buildCabin`: the interior, the BVHs of the two reduced levels for the bake, the full level's chunks),
  cabinWorker.ts runs it and posts the answer with every array in the transfer list (`cabinTransfer`), the
  feature puts the definitions back (`cabinModel`: a region's opening crosses as its id, because an opening
  carries its outline as a function) and ends the worker. tests/unit/cockpit/cabinBuild.test.ts: the message
  that crosses is, byte for byte (vertices, indices, the assemblies, three BVHs) and field for field, what
  `buildCockpitModel` gives on the spot; every array of the message is in the transfer list and the sender
  keeps none.
- THE UPLOAD IS A STEP A FRAME (`uploadModel` is a generator; `stepCabins` in `prepare`): the vertex and index
  buffers; the occlusion bake's buffers and dispatch; the small buffers; the label atlas painted; the atlas
  written with its mip chain; the groups. The statements and their order are the ones of the old single call.
- EVERY PIPELINE GOES THROUGH A SET (`PipelineSet`, src/render/core/shaders/pipelineSet.ts: the ocean's
  `OceanPipelines` made general, for any feature): added in `init`, created ahead and asynchronously from the
  end of `init` on (`shaders.warm`), `ready()` asked by every frame before it uses one; a chunk replaced later
  starts the creation again, asynchronously, and the frames meanwhile draw no cabin. The probe's three filter
  pipelines, the displays' two and the bake's had `layout: 'auto'` and now have explicit layouts (a set's
  build runs for keeps after the asynchronous creation and must meet the device's cache: PipelineSet says
  why); `interiorSingle` (cost attribution only) is created ahead with the rest instead of at its first use.
  THE CORE'S MIP PIPELINE of the atlas's format was the 22nd synchronous one: `MipGenerator.prepare(format)`
  (src/render/core/util/gpu.ts) creates a format's pipeline ahead and asynchronously; the cockpit asks for
  'r8unorm' and 'rgba8unorm' at its start and steps no cabin, and ends no detail map, before they exist.
- NOTHING OF A CABIN IS DRAWN BEFORE ALL OF IT IS IN (its pipelines, its geometry, its bake), and `isIdle()`
  is false while the pipelines are being created or a cabin that was asked for is on its way.
  `stats().cabin` is 'none' | 'building' | 'uploading' | 'ready' | 'failed', `stats().pipelines` whether the
  set is ready. A cabin that cannot be built is reported once and is no cabin to draw.
- THE PAGES: labs/cockpit/main.ts asks at once and says ready when the cabin can be drawn (it keeps a
  `startLog` of the feature's words frame by frame); labs/integration/main.ts waits for the interior of the
  active vessel's cabin before it says ready (its cabin views read the windows). THE APP asks nowhere yet: a
  cabin first appears about a second after its craft (request app-integration-35).
- SPECS: tests/browser/cold-start/cockpitStart.spec.ts (functional: no synchronous pipeline in the start,
  every synchronous creation after the asynchronous one of the same pipeline, the worker, the frames' words,
  the bake against the CPU); featureStarts.perf.spec.ts (the tasks and what ran in them).

## 17. THE ATMOSPHERE'S START (builder 3; the lead's item 4). State and numbers: section 0

WHAT THE START WAS (the app's run c10: 1.61 s, two tasks of about 90 ms, 18 synchronous and 18 asynchronous
pipelines), read from the code:
- THE 1.6 s WERE A WAIT: `init` ended in `await core.shaders.warm([...])` - the pipelines were created
  asynchronously already (the 18), and the 18 "synchronous" ones are the library's builds for keeps after them,
  answered from the device's cache. Nothing held the main thread, but no other feature could start meanwhile.
- THE TABLES ARE MADE ON THE GPU, IN FRAMES (tables.ts `encode`: the static ones once, the sky view and the
  aerial volume every frame): they never held the start.
- THE TWO TASKS OF ABOUT 90 ms WERE THE CLOUD NOISE: `CloudSystem.generateNoise` generates the two volumes on
  the GPU, reads them back, and then decoded the half floats, equalised the channels, made the mip levels and
  their bytes ON THE MAIN THREAD, once for the base volume (128^3 x 4) and once for the detail volume.
- AND FOUND BESIDE THEM: the noise pass's pipeline was created synchronously in the constructor; every
  coverage map that arrived (the reduced cover, then the full map) created three pipelines synchronously with
  `layout: 'auto'` (the pack, the wide map's two passes) and the core's `mipgen.rg8unorm` at its first.

WHAT IT IS NOW.
- `init` DOES NOT WAIT. Every pipeline of the package is added to one `PipelineSet` (the march and the fine
  march through `addFullscreenPipeline`, the composites, the tables' five passes, the clouds' eight passes,
  the noise pass, the coverage pack's two and the wide map's two per far shadow depth of the library's cloud
  bodies) and created from the end of `init` on. A frame asks `pipes.ready()` in `prepare`: one that comes
  before they exist is not `active` (no air, no cloud, the neutral tables published - the state the feature
  has for "no atmosphere in range") and computes nothing; `isIdle()` is false until the set is settled.
  `renderer.warm()` waits for them as before, so a page that awaits it has its air in its first frame.
- THE NOISE VOLUMES: generated as soon as the noise pass's own pipeline exists (`shaders.warm` of that one
  item: not behind the march's compilation); what follows the read-back is `finishNoiseVolume`
  (src/render/atmosphere/noiseVolume.ts, pure; `equalise`, `downsampleVolume`, `channelStd` moved there and
  still exported by clouds.ts) IN A WORKER (noiseWorker.ts), the volume transferred in, the levels' bytes
  transferred out. tests/unit/atmosphere/noiseVolume.test.ts: byte for byte and number for number the steps
  as they stood. A noise that cannot be made is reported and is a stated state (`noiseFailed`: no cloud, not
  busy for ever).
- A COVERAGE MAP waits, outside any frame, for the set and for the core's mip pipeline of its format
  (`coveragePassesReady`), builds its wide map first and then changes its entry in one turn (so no frame has
  the new map with the old wide map); a supplied map (`coverageMaps`) goes the same way and is no longer in
  from the first `prepare`. Its WGSL is the text that stood inline; the group's layout is explicit.
- NOT FLOWN: any of it. The pictures are the image gate's (every view of the Earth's air and clouds);
  tests/browser/cold-start/cloudCover.spec.ts and tests/browser/atmosphere are its functional specs.

## 18. THE VEHICLE'S AND THE SITE'S STARTS (builder 3; the lead's item 2b). State and numbers: section 0

WHAT THE STARTS WERE: two synchronous `init`s that generated, on the page's main thread, every part of every
presentable vehicle (25 parts, 959,234 triangles, 54.9 MB of arrays: 487 ms headless on cold code; four parts
of 50 ms or more) and every structure of every pad (34 structures, 529,098 triangles, 46.9 MB: 276 ms; the
umbilical tower 101 ms) - for a menu whose orbit shows neither a craft nor a pad. In the app's run c10 both
are inside the one task booked to the terrain's window (the app's loop runs on through a synchronous `init`
by microtasks, and a long task is booked to the window it began in).

WHAT THEY ARE NOW.
- NOTHING IS GENERATED AT A START. The vessel feature's `init` makes its batches; the site feature's `init`
  works out each pad's frame on its body and nothing of its structures.
- WHEN: a part is asked for when the first vessel that has it is in the scene (`buildPlan` asks for every part
  of that vessel at once), a pad's structures when the pad is within its draw distance of the camera or of a
  vessel - the moments builder 2 chose for their textures - or AHEAD by the features' `askTextures`, which now
  asks for the geometry and the maps (the app calls both behind the title's key, game.ts `whileLoading`: no
  change of the app is needed).
- WHERE: IN A WORKER, shared by the two features (src/render/vehicle/modelSource.ts `sharedModelSource`: one
  worker a definition library, started by the first request with the definitions as a structured clone -
  4.7 ms headless -, ended when nothing is outstanding). src/render/vehicle/modelBuild.ts `buildModels` is the
  one pure function; modelWorker.ts runs it and answers with every array in the transfer list.
- THE FUNCTIONS A VISUAL CARRIES (`pose`, `lights`) cannot cross a message. The page gets them by running the
  SAME GENERATOR WITHOUT ITS GEOMETRY (`hollowPart`, `hollowStructure`: geom/builder.ts `withoutGeometry` sets
  `MeshBuilder.hollow`, under which a builder emits nothing and geom/prims.ts's primitives return before they
  compute anything; so do the generators' own helpers that emit by hand - lander.ts `foil`, `rcsQuad`,
  `ladder`; capsule.ts `shield`, `skin`, `door`, `placard`, `fittings`; site/ground.ts `stoneField`, `road`,
  `wheelTrack`, `berm`). Headless (out/scratch/cold-start/vehicleHollow.ts, logs/b3-h6-vehicleHollow4.log):
  ALL 25 PARTS IN 49 ms on cold code, the dearest 6.3 ms (meridian-m1); ALL 34 STRUCTURES IN 52 ms, the
  dearest 11 ms (the fence; the tower 9). Before the helpers returned early: 146 ms and 82 ms, with
  heron-descent-stage 45, kestrel-capsule 31, heron-ascent-stage 31 and the groundworks 38.
- THE STEPS: what the main thread still does - a hollow run, a part's or a structure's buffers
  (`createModel`) - is done in steps inside the frame's share (`ModelSource.step`: a frame begins another step
  only while its steps took under 3 ms, so the small ones go several a frame and a dear one alone; the two
  features share the frame through the shared source).
- NEVER HALF A CRAFT, NEVER HALF A PAD: a vessel is drawn when every part of it is in (`stats.waiting` counts
  the vessels that wait, `stats.building` the parts on their way), a pad when every structure of it is in
  (`SiteStats.building`); both features are busy (`isIdle()` false) meanwhile. A part or a pad that cannot be
  built is reported once and is not drawn.
- THE PROOF (tests/unit/vehicle/modelBuild.test.ts, 5 cases): for all 25 parts and all 34 structures the
  worker's models are, array for array, the bytes generated on the spot, and every array is in the transfer
  list and leaves the sender; the hollow run poses and lights every part as the whole run does in 36 states a
  part (its modules at rest and varied, three histories, a petal's sector) and every structure in six; the
  worker's own file takes the definitions once, answers by id, and answers a part it cannot build with the
  generator's word. tests/unit/vehicle/textures.test.ts is rewritten for the new order (nothing at a start;
  a craft and a pad drawn whole and not before; `askTextures` asks ahead for both).
- THE PAGES: labs/vehicle/main.ts and labs/integration/main.ts say ready when the craft and the pads of their
  scene stand whole (their textures still arrive behind, as before).
- WHAT A FIRST VIEW OF THE HANGAR WAITS FOR: the parts of the craft on the turntable - asked for behind the
  title's key with every other presentable vehicle's and the home pad's structures. From the asking: the
  worker's 0.8 s for all 25 parts and the home pad, and beside it about a hundred frames of steps on the page
  (headless figures; NOT MEASURED IN A BROWSER). A player who reaches the Hangar sooner sees the turntable
  without its craft until the craft is whole; the feature is busy meanwhile.
- NOT FLOWN IN A BROWSER: any of it.
