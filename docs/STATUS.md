# Project status and how to resume

Living checkpoint, kept current by the lead. Read this first when picking the work up in a new session.
Last updated: 2026-11-12, about 20:30 Pacific, by the lead, at the user's request to stop at a checkpoint
(the model credit is nearly spent). **The section below is the current state; where a later section of this
file differs from it, the section below is right.**

## CHECKPOINT 2026-11-12 (evening): start here

**Progress since that checkpoint (2026-11-16 to 12-01; this paragraph is newer than the lists below it)**
- WHERE WAVE 4.1 AND 4.2 STAND (the lead, 2026-12-01 16:00; the account's spend limit cut every agent off three times in this stretch, the last at about 00:30 on 12-01; each was resumed from its committed state). Reviews are files under `docs/qa/v2/`. To resume anything: `git status --short`, `git log --oneline -30`, the package's hand-off (each keeps a running state), then its review file.
  - `island-core`: FINISHED AND SIGNED. Two independent reviews (`island-core.review-2.md`): hand-off section 1 is the API for universe-directory, server-persistence, contact-docking and (since the replica round e190bed, d66ecaf, 9a2347e: operations by vessel id, one stamp convention, a late operation refused) netcode-client. Golden `d534fd6218d2189d`; no query of a step or a read-out depends on tile residency (invariant 12). IN FLIGHT (fifth builder, uncommitted work in `src/sim/island` at the cut-off): the island's side of the lazy-terrain blocker below, and the proof that the mission flies to the golden's hash on the activated library.
  - `solar-system-sim`: foundations REVIEWED (`solar-system-sim.review-1.md`: frames, bodies, predictor and encounter search sound; universe-directory may build on them). TWO BLOCKERS BEFORE ANY BODY IS ACTIVATED: (1) the ground of a lazily loaded body did not exist for the physics - provider's side fixed (5d4dbc8: an unloaded body has no heights, only its elevation range; level-2 pyramids, 16 MiB a body), island's side in flight; a per-body PROVEN bound of ground above the stable surface is being added (Venus: 3,863 m, above the rules' 2 km trigger); (2) the activated library failed the mission while the dry run passed - fixed (75f2172 the dry run flies the mission; a2b470e the two root-body conditions). Also fixed: the giants' solid sphere (a2b470e), the closest-approach scan's ends, the atmosphere event and warp limit above the spheroid. In flight (second foundations builder): the proven bounds, the shown spheroid altitudes (request solar-system-sim-6, granted), findings 7, 9, 13, 15; a fix that moves the golden is held for the lead's word. THE TRANSFER PILOT'S LINE IS MET BY FLIGHT: Mars x3, Venus, Phobos, Callisto (finite escape and capture: losses 1.7 % and 0.24 %), MERCURY on three depot flights (1,217 m/s left) and DIONE (af918e5: 966 m/s left, the arrival at the planet planned for the moon); its builder is closing the hand-off. BODIES-ACTIVATION (4.4) MAY NOT START before the island's side of blocker 1 is verified.
  - `fleet-data`: reach table corrected from the flights (9ce1acb, 11bb48b): a row's margin is the margin of its own depot count; every body closes within six depot flights; Enceladus, Io and Mimas close only with depots kept docked as drop tanks (transferred from in a coast at the port's 40 kg/s, never an engine feed) and their proof by flight is in contact-docking's brief (LEAD NOTES of 2026-11-30 and 12-01; requests fleet-data-8, universe-directory-1).
  - `wire-protocol`: in a short round (uncommitted in `src/net` and `src/core/contracts/net.ts` at the cut-off): `IslandOpMessage.vesselId`, `rebase.tick` (request island-core-7), the canonical pose enforced by the encoder, the cost table at 6 kB/s with measured sizes, the next protocol version.
  - `shell-menu`: REVIEWED (`shell-menu.review-1.md`: 3 blockers, 15 majors, front end 4 of 10); fix round in flight (8e6e827 the rebuilt shell, 491bf4e the specs, 5ff6224 the lab's heroes, 2989596 card pictures, a2e92f3): the blockers and majors are fixed in code with unit tests; NOT YET PROVEN IN A BROWSER, the screens not yet judged at five sizes. Contract: `cancelSpawn` withdraws any pending spawn; an unflown seat is held for `pads.reservationHold` (673d92f).
  - `capability-settings`: REVIEWED (`capability-settings.review-1.md`: the render side sound - Ultra is today's picture to the bit; one unit gate red and nine majors in the gate, the calibration, the stored key, the adapter table, the pixel cap, legibility at Low); fix round in flight (ec44f13, d3a9273, fad4b4f, cd011ca, 410b1b1) under thirteen lead decisions recorded in its hand-off.
  - `universe-directory` (4.2): first builder done at half (6dc9ef1: directory, clocks, U1-U19 and U8b at directory level, chains and screening, pads with the visible queue, expiry, a fuzzer of 10,000 sequences); second builder in flight (b5302a9 the scheduler interface; then the host on real islands, UniverseHost, the observer, LocalSession with the mission on it, a mutation check of every rule's test).
  - Display: the meter of look 2 is tuned (7a33550: the sky is held at the cost of one stop at most); the maintainer's report and the ONE re-record of the three stale reference images are pending. Then the visual rounds (cockpit, vfx, clouds and ocean first; the global cloud map is to be replaced by a public-domain source in the clouds' round: it states no licence).
  - LATER ON 2026-12-01 (see `git log`; each item has its hand-off): THE BODIES MAY BE SWITCHED ON (`docs/qa/v2/solar-system-sim.review-2.md`; the mission flies to the golden's hash on the activated library; an island holds its away body's terrain; the ground trigger follows a PROVEN bound by place, `stableSurfaceBoundAt`, on all 27 bodies, the Earth and the Moon included; the HUD and the map show spheroid-based altitudes, 72e5f70; LEAD NOTES in the briefs of bodies-activation, contact-docking and server-persistence). The transfer pilot's line is closed (15 flights with the island holding terrain; f695ac0). `LocalSession` is complete for the headless gate of session-switch (f051592: mission 39 of 39, 15 transfer and 10 fleet flights equal to World, conformance 72 of 72); the host has typed messages, merging by predicted approach and a mutation check of every rule (e61febcb); builder 3C is closing universe-directory (no `islandEnter` on another pilot's input; the pressure rule visible before it acts); then its independent review, then session-switch. Wire: protocol 4 final for this wave (near tier at 10 Hz by priority, a structure reserve in the burst; capacity 16 near docking or 11 at 3 g per link). IN FLIGHT: terrain-artefacts (oceanic islands kilometres too high in the Earth's global levels and a square pattern at the Moon's poles, re-baked from the existing sources; the resident tiles as a second step that is reverted and held if the mission's hash moves; the BUCKET is behind the local packs until the deploy step), shell-menu's front-end round 2 (night screens, Settings on the graphics model, every picture looked at), capability-settings' second fix round, the display curve (a per-channel long shoulder and two meter rules behind switches for the lead's A/B: the default is still look 2; the reference images are re-recorded ONCE after that decision).
  - TWO RISKS MEASURED ON 2026-12-01, NOT YET OWNED BY A PACKAGE: (1) THE CLIENT'S CPU FRAME: at lift-off the app's main thread takes 12.9 ms (p95) on this machine and 26.7 ms at half its CPU speed (capability-settings' throttle runs): a mid-range CPU misses 60 fps there; a breakdown by zone is being measured by capability-settings' second round; the fix belongs with app-integration-1 and the packages the breakdown names. (2) THE COLD START: the page needs 321.6 MB resident before anything runs (request capability-settings-6: coarse-first loaders, compressed vehicle textures); it needs its own budget in the briefs of app-integration-1, planet-render, fleet-models-pads and deploy-loadtest before a public launch (egress and the first minute).
  - OPEN FOR THE USER: whether the game will ever be commercial (the regional Earth imagery, Sentinel-2 cloudless, is CC BY-NC-SA 4.0).
  - Scratch: the session's old scratch directory is gone; agents use `out/scratch/<package>/` (git-ignored). The look-1 reference set survives on the branch `baselines/2026-11-17`; look 2 on `baselines/2026-11-24-look2`.
- STATE OF THE HEADLESS RECORDINGS (2026-11-30, the lead's records agent; hand-off lead-baseline-v2 section 30): island-core is finished (fcc609c, golden `d534fd6218d2189d`, 596,915 steps). THE WHOLE TRAJECTORY GUARD IS RE-RECORDED ONCE after an audit (7790f70; request island-core-6): every moved entry traced to a decided rule (the pilot flies the lunar descent on the stable-surface read-out; the Heron ascent stage burns up whole in the Reduced tier; the Lyra-A engine no longer comes into being because the stage only ever broke up through the stale re-join that was fixed). The four QA scenarios after the lunar descent are captured again (6a92d60). `npm run test:mission`: 39 of 39 on a clean worktree. MIGRATION_V2 principle 5 counts twelve re-baselines, ten made, island-core's six each with its proof re-run. THE STAGE_SEP_1 LINE of the envelope checker (0.042 s against 0.033 s) dates from tick-pure state of 2026-11-12, is allowed by the mission's own assertion since that day and is not a fault: the lead decides whether the checker gets the same rule.
- THREE REFERENCE IMAGES ARE STALE AND NOT YET RE-RECORDED (gate run of 2026-12-01 on HEAD 86bd452: 30 of 33 the same, 27 exact at 0 pixels): `pad-sunset`, `ocean-climb-2m` and `ocean-climb-200m` differ in the whole frame since commit 7a33550, the meter's tuning of look 2 (the sky rule may cost at most one stop). No checkpoint moved with island-core's final flight or with the re-captured scenarios (the six on the real simulation are at 0 pixels; no checkpoint reads the four scenario files). The gate's users (shell-menu, the capability-settings review) do not count those three as theirs (PACKAGE_RULES 15a). ONE re-record of the meter's list follows on the lead's word, when the shared-code maintainer has named the checkpoints its tuning moves.
- REFERENCE IMAGES RE-RECORDED UNDER LOOK 2 (recorded 2026-11-24 16:05-16:41 on the frozen page server, pages served the tree of aab1622; verified and committed 2026-11-30; hand-off lead-baseline-v2 section 28): all 33, 30 exact, the three non-exact ones with their reasons and owners as before (`lunar-touchdown` lead-8, `shoreline` lead-9, `sweep-lunar-orbit` core-7). Look 2 is the render core's default since 1d91c88 (lead decision, docs/requests/ocean-10.md). Chain of custody: the look-1 set was compared on the same tree immediately before (24 of 33 the same; the nine others moved only by the pad list of fleet-data c441308, the warp levels of step 4.1c c56ea35 and the three-period encounter search 9346808, each named in its checkpoint's note); the look each page ran was read from its renderer in the same run; the self-check under look 2 on 2026-11-30 (HEAD d904064, with island-core's Armed-tier commits and shell-menu's uncommitted work): 33 of 33, every exact one at 0 pixels on its first load. THE IMAGE GATE IS USABLE AGAIN by shell-menu, capability-settings and every presentation package: at full quality and with no menu open not one pixel may move (PACKAGE_RULES 15a). The look-1 set is kept in the lead's scratch directory and on the branch `baselines/2026-11-17`; all 33 PNGs under data/baselines are new and go to a baselines branch. The budget baseline is NOT re-recorded (it predates the flip; look 2 adds 0.007 ms to one core line). What the pictures show that is not simply the same picture through the new curve is listed per package in the hand-off (the overcast sea and the sunset pad much darker; cloud decks from high altitude white; the cabin's attitude display and window clipped).
- The browser tests' page server is FROZEN AT THE START OF A RUN (39276bd; PACKAGE_RULES 14a): modules and definitions as they were when the run began, and at the end the list of files saved and commits made under it. Lead items of 2026-11-24, all committed: the terrain guard's pad groups (d1b6aac), the docking port in the module unions (d4d6d61), the pad class limits (efc708f), the two warp levels of step 4.1c (c56ea35), rule fields for the pad cycle and the island's constants (bb28212). OPEN FOR THE LEAD'S RECORDS AGENT: the trajectory guard's unattended entries and the count in MIGRATION_V2 principle 5 wait for island-core's FINAL debris table (request lead-12; the golden moved with b9f1e8d and 5c9b853).
- THE TIGHTEN STEP AFTER SUB-WAVE 3.2 IS DONE (2026-11-24; commits 29cbf3a contracts and headless, c6942d8 codec, 6bd50cd rules, d0af519 presentation, and the documents after them; hand-off lead-baseline-v2 section 27; MIGRATION_V2 row "after 3.2", AS MADE). Deprecated members removed (`SimSnapshot.tick`, the v1 target readouts, the single pad of a site, `pause`, `createSim`, the aliases `Sim` / `SimDebug`), the optional v2 members required, `activeVesselId` and `scenario` nullable, event part ids in one form (the part key), `Readouts.target` produced for a body target, `PartSnapshot.stageOrder`. CODEC VERSION 4: the vehicle reference and the part fingerprint hash the simulation projection (`src/core/defs/simProjection.ts`); names travel outside the state hash; earlier blobs read through a recorded table. GOLDEN `72c0893583aa427d` (it was `b8221b0fd316207e`), on the proof of an equal flight record (17 of 17 milestones, 596,933 steps). PACKAGE_RULES 7a is rewritten: presentation fields of a definition are free, and fleet-data may write site files with pads (the terrain guard's `pads:*` groups are the check). Gates: typecheck clean, both configurations; unit 190 files pass, 2 skipped; 2,333 tests pass, 15 skipped, 0 fail; mission 36 of 36; reference images 33 of 33; the 30 exact at 0 pixels, each on its first load; `shoreline`, `lunar-touchdown` and `sweep-lunar-orbit` inside their tolerances (12.8 minutes); budget compare 10 of 10; every row under its recorded sum (-0.9 % to -8.8 %). The LEAD NOTES of the wave-4.1 briefs (`island-core`, `solar-system-sim`, `fleet-data`, `shell-menu`, `capability-settings`) say what changed under each. NEXT: the reference images are re-recorded only now (after the step), with the look switch; then wave 4.1.
- `presentation-sweep` is BUILT, independently REVIEWED (no blocker) and its fix round FINISHED (0ed52e1; hand-off `docs/handoff/presentation-sweep.md` sections 6 and 9); the whole browser mission flew on the swept tree (`docs/qa/mission/browser-mission-2026-11-17.json`). The bullet below about it is as it stood on 2026-11-17.
- Reference images COMPLETE: 33 recorded, 30 exact (an exact checkpoint gets up to three fresh loads: the far sea under the horizon has a rare second state on an unchanged tree, request `lead-9` to the ocean), 3 on a tolerance with owners; copy on the branch `baselines/2026-11-17`. The commit before the contract step is tagged `pre-sweep-2026-11-16`; a frozen playable snapshot of it is in `out/play-snapshot/2026-11-16` (served with `npx vite preview --outDir out/play-snapshot/2026-11-16 --port 5174 --strictPort`).
- The lead step of sub-wave 3.2 is DONE (31e67fa, 3ca5d87; hand-off lead-baseline-v2 sections 24 and 25): union members joined, `setTarget(TargetRef | null)`, `ui.scrimRects`, the pack index types in the terrain contract, the launch queue in the session contract. Headless green (mission 36 of 36 at b8221b0fd316207e). Left to their scheduled steps: the nullable active vessel (tighten), the two warp levels (4.1c).
- `presentation-sweep` is RUNNING (started 2026-11-17; its first work order was 21 compile errors in 11 files). It keeps a running state in `docs/handoff/presentation-sweep.md`; if it stopped, continue it from that hand-off and `git log`. No visual fix round may run until it is finished, reviewed, and the browser mission re-flown.
- `wire-protocol` is BUILT, independently REVIEWED (2 blockers, 9 majors) and FIXED (hand-off `docs/handoff/wire-protocol.md`; protocol version 2; 189 tests in Node, 30 of 30 in Chrome, tested against a real `ws` server). Lead decisions recorded there: 6 kB/s downstream is the sustained average with a burst allowance (24 kB/s for at most 60 s in any 600 s), the delta rate adapts between 30 and 10 Hz, names leave the census documents (809 kB for 10,000 objects), an acceleration term in the key. Done by the lead on 2026-11-17 (hand-off lead-baseline-v2 section 26): `LinkState.queueEtaSeconds` (request wire-protocol-3 resolved; `src/net/session/client.ts` still has to fill it), the rule fields the default rules document receives at the tighten step (MIGRATION_V2, the tighten step), the fflate line of its brief, and these decisions in ARCHITECTURE 13, 14, 23, 26 and 29.2.
- Snapshot members for the sweep (requests presentation-sweep-2 and -3, 2026-11-17; hand-off lead-baseline-v2 section 26): `PartSnapshot.panel`, `StageInfo.burnLabel` / `thrustVac` / `weightFlowVac` / `actionChutes` / `chuteEnvelopes`, `CraftCockpit.crew`, filled by the simulation from the definitions the craft was built from (`describeStages` in `src/core/defs/stageWords.ts`, shared with the fakes). Headless green (mission 36 of 36 at b8221b0fd316207e). The fake session's conformance test is red in its eight flight scenes until the sweep states the members in `src/core/fakes`.
- `platform-delivery`: the Docker forms pass (`--db=docker` 9 of 9, the refusal, `--compose` 13 of 13; the VM peaks at 5.94 GiB of its 6 GB cap during an image build); the 72 h idle reading is taken (U + 5 = 7.60 USD a month). Only the large bucket measurement is left, for `deploy-loadtest`.
- User decisions of 2026-11-13 (`docs/research/v2/user-decisions.md`): no new elevation datasets (procedural instead); a visible queue when the pads are full.
- After the sweep, in this order: independent review of the sweep and its fixes; the browser mission re-flown; the display curve and the exposure meter under a low sun (`ocean-10`, `ocean-13`: the sea goes black for about eight seconds after the splashdown because the meter stops down four stops with the sunlit canopies in frame); the tighten step; then wave 4.1 and the visual rounds in parallel.

**What works, verified today**
- The original mission flies end to end in real Chrome on today's tree: pad to splashdown, all 17 milestones,
  `cheatCounter` 0, 45.6 minutes (`docs/qa/mission/browser-mission-2026-11-12.json`, 40 milestone pictures in
  `out/screens/mission/`, each with a one-line reading in the record). Main-thread p99 over 6 ms in 6 of 80
  phases (24 on 2026-11-11); worst GPU p99 7.0 ms against 11.
- Headless: `npm run test:mission` 36 of 36 at golden `72c0893583aa427d` since the tighten step of 2026-11-24 (`b8221b0fd316207e` before it); the unit suite green (1,952+); terrain
  guard 10 of 10; CI on `main` green (GitHub Actions, main and pull requests only).
- v2 sub-wave 3.1 is CLOSED: `sim-core-v2`, `bodies-ephemeris`, `planet-bake` (25 bodies, verify 838 of 838),
  `site-bake` (Madrakah 16 pads, Ka Lae 9 with LC-1 fixed; 25 pads in all), `platform-delivery` (built,
  independently reviewed, all 13 findings fixed, redeployed). Each has a hand-off in `docs/handoff/`.
- Deployed (Railway project `fable-space-program`, Hobby): stand-in `game` and `shell` roles, Postgres, an
  hourly dump job, buckets `packs` (17.8 GB: Earth with Madrakah, Moon, sky, 25 bodies; byte-verified) and
  `dumps`; no source maps public; secrets sealed. Idle cost about 7.7 USD a month against the 30 USD ceiling
  (readings in `docs/capacity/railway-usage.jsonl`; the 72 h reading is due 2026-11-15: `node
  deploy/railway/usage.mjs snapshot`, then `report`).
- Reference images for the presentation sweep: 30 of 33 recorded in `data/baselines` (git-ignored; a copy is
  on the orphan branch `baselines/2026-11-12` of the GitHub repository if the lead's last step ran - check
  `git ls-remote origin "baselines/*"`), 25 of them `exact` (any differing pixel fails); the budget table is
  recorded as the pre-sweep baseline (`tests/browser/budget.baseline.json`; every frame under 6.7 ms of 11).

**What was in flight when the session stopped** (look at `git log --oneline -30` and `git status --short`)
- Three small determinism fixes are DONE and committed (2026-11-12, about 21:20): `lead-5` (cockpit, `19ab596`:
  `resetTemporal`; `lunar-surface-cockpit` and `sweep-cockpit-leo` now give 0 differing pixels in the lead's
  probe), `lead-6` (app shell, `8c0f2cb`: the page switch `?deterministic=1&paused=1` holds the simulation and
  the camera from the first frame; both app checkpoints 0 pixels over three loads with it), `lead-7` (ocean,
  `39dacd5`: `resetTemporal`, wave phase on simulation time; near sea and splashdown 0 pixels).
  **NOT YET DONE, the first thing to do next (about 15 minutes of GPU):** the lead records
  `lunar-surface-cockpit`, `sweep-cockpit-leo` and `sweep-app-cockpit`, and re-records `sweep-app-pad` - the
  two app checkpoints with the page `/?scenario=lunar-direct&governor=off&mute=1&capturepill=0&deterministic=1&paused=1`
  (the cockpit one with `&view=cockpit`) and setup `[{ "waitIdle": true }]`, which also puts the cockpit rig's
  head sway at rest (request `cockpit-22` is then moot for the checkpoint) - marks them `exact` where three
  loads agree, runs the full self-check and pushes the new PNGs to a `baselines/<date>` branch
  (`docs/handoff/lead-baseline-v2.md` sections 22 and 23 have the commands and the order).
  Still open from these fixes: the atmosphere is not frame-exact after a STEPPED simulation (`ocean-12`; no
  recorded checkpoint steps it over the sea); `shoreline` lands in a second state on some loads (tolerance
  stays); the first capture of a cold browser context differs in the cockpit lab's seat views (discarded by
  the rule); the cockpit's turning-vessel perf line failed in two of six runs by a sun-map spike (0.94 / 0.97
  against 0.8; cause not found).
- The updated gameplay video is DONE: `C:\Users\Shriv\Desktop\fable-space-program-mission-2026-11-12.mp4`
  (9:40, 2560x1440 at a constant 60 fps, H.264, game audio; one flight, all 17 milestones, `cheatCounter` 0;
  tooling in `tools/footage`, commits 1b9707b, 5ad2db2, 324d7c7).
- **The sea going black after the splashdown (seen in the video flight) is NOT an ocean regression** (corrected 2026-11-16 after reproduction: tests/browser/ocean/warp-splash.spec.ts; it is also in the afternoon flight's picture 17-splashdown-splash-plus-10s). Cause: with the two sunlit canopies in the frame at a low sun, the render core's exposure meter stops down about four stops (EV100 8.65 to 12.5) within three seconds of contact and the dawn sea falls into the display curve's toe, for about eight seconds. Request `ocean-13` (render core, blocking for that scene): bound the meter under a low sun; it goes with the display-curve work right after the presentation sweep (`ocean-10`), with this scene added to the A/B set. The ocean's own share is fixed (cff94bd: wake foam follows the hull's speed, so a capsule lying in the water no longer sits in a white patch that held the camera two stops down).

**Next steps, in order**
1. Finish the item above (three recordings, the self-check), then the lead step of sub-wave 3.2
   (MIGRATION_V2: join the v2 union members, `setTarget(TargetRef)`, `'ui.scrimRects'`, `TilePackIndex` and
   `PackList` into the terrain contract) and `presentation-sweep` (brief in `docs/WORK_PACKAGES_V2.json`, with
   two LEAD NOTES on its gates). The sweep needs the presentation code to itself: NO visual fix round runs
   during it. `wire-protocol` may run beside it (it owns only `src/net` and the net contract); `island-core`
   and `solar-system-sim` may not (they change the simulation the sweep stands on).
2. After the sweep, before visual rounds resume: the display curve (`docs/requests/ocean-10.md`, lead
   decision: sunlit white at about 0.9 of display white with a shoulder, judged by an A/B of eight scenes);
   then the tighten step (deprecated fields out; presentation fields out of the hashed projection of a vehicle
   definition, one codec version step, corpus re-recorded once; PACKAGE_RULES rule 7a holds until then: no
   hashed definition field may change).
3. Then wave 4.1 (`island-core`, `solar-system-sim`, `fleet-data`, `shell-menu`, `capability-settings`) in
   parallel with the visual rounds below. Before `shell-menu` and `universe-directory`: decide lead item L1 of
   OPEN_QUESTIONS_V2 (25 pads give 600 launches an hour, not 768; the lead's leaning: a 16-day cohort horizon,
   a private-clock launch offered when the horizon is full, launches per hour shown per class).
4. Visual rounds (table under "Visual close-out"): every package gets a fresh fixer that first regenerates
   its pictures, then works its latest critique list plus the faults in today's mission pictures and in the
   reference images (`docs/handoff/lead-baseline-v2.md` section 22, "visible faults"). The most serious, by
   package: vfx - no dust or plume at the lunar landing and lift-off, the collapsed canopy standing on the
   water like a fan, dust particles not deterministic (`lead-8`), vent vapour (`vehicle-pad-9`), beams
   (`vehicle-pad-12`), entry streaks (`cockpit-19`); ocean - a box-shaped dark patch round the floating
   capsule, slicks as line art, arcs and bands, the near-pass pipeline (waiver); terrain - the material cache
   (design note in its hand-off, section 14; three waived ground views), the Moon's terminator from afar, the
   stone row as dots, the two-state ground-cover cost at the pad; atmosphere - soft cloud edges, the planet
   dimming with distance (`sky-lighting-11`), a cloud sheet following Egypt's coast, the green night side,
   the cloud clock (it must follow simulation time for multiplayer); cockpit - flat grey panes with the Sun or
   plasma in them, night pooling, the hatch area; sky - `core-7` (probe convergence at the first capture),
   `core-3` (flare of a hidden sun), and its critique r2; map-view - critique r5; flight-ui - critique r7, the
   recovery panel flipping to "Central Atlantic" at peak heating; camera - open chutes never in frame.
5. Hosting, later: the bucket measurement redone by `deploy-loadtest` (the first one was inconclusive); the
   Docker compose suites once the user has written `C:\Users\Shriv\.wslconfig`; the stale `assets` pack set.

**Nothing is waiting on the user.** The Docker VM cap is in place since 2026-11-13 (the user wrote the 6 GB .wslconfig in their home directory and shut WSL down; verified: the file reads as specified and no distribution is running), so the Docker compose suites of platform-delivery may now be run (the launcher refused them without the cap): one at a time, through the stack slot.
**Decided by the user on 2026-11-13** (verbatim in `docs/research/v2/user-decisions.md`): no new elevation datasets - procedural wherever more relief is needed; a VISIBLE QUEUE in the lobby when the pads are full at launch time (settles L1).
**The empty bucket `packs-orphan-undeployed`** (id 4dad6994-31d6-47e2-865c-1521299558d6) is still there: it is in no environment, so the dashboard does not show it, `railway bucket delete` refuses it, and Railway's API has no bucket-delete mutation (deletion is an environment change). It is empty and costs nothing; removing it would mean attaching it to production through an undocumented environment patch first, which the lead did not do without the user's word.

## Where the project is

| Stage | State |
|---|---|
| Design v1 (`docs/research/ARCHITECTURE_V1.md`, `docs/research/WORK_PACKAGES_V1.json`; moved there on 2026-11-11) | Done; binding for everything built so far and for the wave-2 close-out |
| Wave 1 (9 packages: render-core, terrain-core, bake-earth, bake-moon-sky, sim-orbits, sim-vessel, audio, flight-ui, map-view) | Done: built, independently reviewed, fixed. Hand-offs in `docs/handoff/` |
| Wave 2 (8 feature packages + core-support) | Built, reviewed and fixed. The headless mission flies pad to splashdown under real physics (`npm run test:mission`, about 77 s wall; touchdown 1.19 m from the lunar target, splashdown inside the recovery zone; `docs/handoff/sim-world-pilot.md`) |
| Visual close-out of wave 2 | **In progress** (see below). First critique scored every rendering package 3-5/10 against real photographs |
| App integration v1 (`src/app` wired against `createSim`, browser mission in real Chrome) | **Wired: the game is playable in the browser** (`npm run dev`, then `/`; the scripted test pilot flies inside the page at `/?pilot=1`). `docs/handoff/app-integration-v1.md` has the keys, the frame-time table and the pictures. **Browser mission flown** (commit 4917a66): the in-page test pilot flew lunar-direct pad to splashdown in real Chrome on the RTX 5090 through the player's controls in 44.9 minutes, all 17 milestones in order, every milestone gate met, `cheatCounter` 0, no page errors (touchdown 1.94 m from the target on level 12 of 12, 1.00 m/s down, tilt 0.35 deg; entry 11.0 km/s, peak 5.93 g; splashdown on water inside the Central Pacific zone, upright). GPU frame time within the 11 ms line in every phase (worst window 8.4 ms at lift-off, 2560x1440). The spec is still red on soft budget lines: rAF (the headless clock runs at about 57.5 Hz: request app-integration-8, blocking for those lines), main-thread p99 above 6 ms in 24 of 80 phase rows (near terrain: app-integration-7; during burns: not yet attributed), 2 frames of 33 ms or more in 153,167. Record: `docs/qa/mission/browser-mission-2026-11-11.json`; pictures in `out/screens/mission/` |
| Lead data change: eight-component swell (requests ocean-5/6) | Done: `docs/handoff/lead-swell.md`; headless mission re-passes, new golden `3f3a131cdd88eba7` |
| Design v2 for the expanded scope (`docs/ARCHITECTURE.md` since the swap of 2026-11-11, `MIGRATION_V2.md`, `WORK_PACKAGES_V2.json`, `OPEN_QUESTIONS_V2.md`, `PACKAGE_RULES.md` with the v2 rules) | Done, critiqued and revised twice (cost floor, local stack); swapped in. 28 packages in waves 3-7 not started |
| v2 lead step `lead-baseline-v2` (MIGRATION_V2 step 3.0) | **Done; the reference images and the budget baseline are recorded, except three cockpit views** (`docs/handoff/lead-baseline-v2.md`, sections 21 and 22). The v2 contracts are in, additive (`session.ts`, `net.ts` with `UniverseRules`, `vehicle.ts`, `src/core/math/frame.ts`, optional fields everywhere else); the root configuration, the dependencies, the boundary rules, the stub scan, the `stack` class of the gate, the terrain guard and the mission baseline (`tests/mission/baseline-v1.json`, state hash `3f3a131cdd88eba7`) exist; typecheck (two configurations), the unit suite and the headless mission give the results they gave before. **Still to do by the lead:** record the three cockpit checkpoints once the cockpit package takes part in the frame-exact capture (request lead-5); the reference images were recorded on the tree AS IT STOOD (lead decision of 2026-11-12, superseding "on the visually signed-off tree": they are the regression gate of the presentation sweep; see the end of this row). The step was reviewed and its six majors and five minors fixed (hand-off section 12): the mission record is compared EXACT or by ENVELOPE against control flights, never by a fixed tolerance; the terrain guard's directions are stored; the gate's slots survive a killed wrapper; the contract items that cannot be additive (hand-off section 2: union members, `setTarget(TargetRef)`, nullable active vessel, the two warp levels) at the start of 3.2 and before wave 4; `%UserProfile%\.wslconfig` is the USER's to write (the agent's permission system refused it; OPEN_QUESTIONS, "Small things"): `platform-delivery` (3.1) needs the Docker VM cap for its compose suite and does not start Docker until the file exists. **After the independent review of `sim-core-v2`** (hand-off sections 13 and 14, 2026-11-12 05:10): the contracts carry `CraftSnapshot.cockpit` and `.parent` (the lineage of a craft: no consumer takes a vessel id or a craft id apart), the pad class limits as rules data (`UniverseRules.pads.classLimits`, a field of the default rules document; provisional numbers, the lead's to set from `fleet-data`'s table) and the id rules (an issued craft id, a vehicle id and an instance id contain none of `/`, `~`, `.`); the mission record's ENVELOPE also fails on a body or situation mismatch and judges e and i; the recorded files are pinned in `tools/dev/guard-pins.test.ts` (reviewed; only the lead changes a pin); ARCHITECTURE and MIGRATION_V2 record, as built, tick-pure state (no clock base), craft identity and the launch sequence of a vehicle that launches pre-docked. **Open:** the launch sequence is not implemented (`fleet-data` compiles it, `contact-docking` walks it); `rootOf` in `src/render/vehicle/vesselFeature.ts` parses the vessel id until the presentation sweep; the per-chute `envelope` state becomes nullable at the tighten step after 3.2. **Request site-bake-1** (hand-off section 15, 05:30): the Madrakah region is in the lead's records: the golden's Earth tile hash is `f70a61d55dca902f` (flight unchanged), the terrain guard's tile summary was re-recorded after a full-form audit (8,379 of 8,380 recorded Earth directories and all 2,344 of the Moon byte-identical, the manifest and 840 new directories the only changes) and the place group `site:madrakah` appended (Earth 2,800 points, every earlier point unchanged); mission 36 of 36. **The guard's heights are re-recorded once more, by the lead, when `fleet-data` writes the site files** (only points inside new flatten discs may change). Request `lead-4` (open): the unit records of the Earth bake do not match the present configuration of either region; nobody runs the Earth bake or edits a region file without the lead's word. **site-bake-1, second time** (hand-off section 16, 10:50): the GLO-30 re-bake replaced the Madrakah region in place (Earth tile hash `f5e6ef420bda7cea`); audited against the guard's own footprint of the region: 506 of its 840 directories and the manifest changed, nothing outside it, nothing added or removed, the Moon identical; heights changed only in `site:madrakah` (497 of 800 on the collision query), no other point; the tile summary and that group alone were re-recorded and the golden's tile hash updated. **The mission is 35 of 36 since 10:16, not because of the tiles:** commit 01c4d2f (cockpit round 6) changed `cameras.cockpit.seat` in `meridian-lunar.json`, which is in the hashed state (the vehicle's content hash and the command part's camera seat): state hash `e7cdbc4b452f686d` against the golden `b8221b0fd316207e`; with that field put back in memory the flight on the new tiles ends at the golden exactly. **The re-baseline of the golden to `e7cdbc4b452f686d` (hand-off section 17) was taken back (section 20, 13:30):** the seat change of commit 01c4d2f also broke the decoding of the corpus's earlier blobs (`tests/unit/sim-vessel/codec.test.ts`), so `cameras.cockpit.seat` is `cdr` again and the golden is `b8221b0fd316207e`; five re-baselines, as before. **The rule (PACKAGE_RULES 7a, MIGRATION_V2 principle 5):** until the tighten step after sub-wave 3.2 no hashed field of a vehicle, part, body, site or rules definition changes, and any edit under `data/defs/{vehicles,parts,bodies,sites,rules}` is followed, before its commit, by the codec test, the pin test and the mission through the gate. **Decided, for the tighten step after 3.2:** presentation-only definition fields leave the codec's vehicle reference and the state hash (one codec version step); the default cockpit seat becomes a free choice then. **Pad fields in the terrain guard** (hand-off section 18, 11:30): site-bake closed with 16 pads at Madrakah and 9 at Ka Lae; one pad-field group per site appended, `pads:madrakah` (896 points) and `pads:ka-lae` (504): 56 points about every pad, inside its future flatten disc, either side of both rims and beyond; every earlier point unchanged; guard 10 of 10. When `fleet-data` writes the site files the lead re-records under "only points inside new flatten discs may change" (expected: 289 points of `pads:ka-lae`, 594 of `pads:madrakah`, one of `site:madrakah`, nothing else). **The launch complex restated as resolved** (hand-off section 19): 25 pads (Madrakah 16, Ka Lae 9; 6 heavy, 8 medium, 11 light), 600 launch slots per wall hour, 216,000 in the first day, in ARCHITECTURE (decision 54, 5.9, 9.3, 16.3, 28.7, 29.2, 31.3, 34), MIGRATION_V2 and the briefs of `universe-directory`, `deploy-loadtest`, `shell-menu`, `fleet-models-pads` and `final-gate`; no count or rate is a literal. **Open, OPEN_QUESTIONS_V2 lead item L1:** a front-page day at one launch per session (240,000) no longer fits (the reservoir is empty after 21 hours), the menu has no stated answer for a full horizon, and the heavy class has 6 pads (144 launches an hour). **Lead step before sub-wave 3.2, phase 1** (hand-off section 21, 2026-11-12 16:35; code and documents, nothing run in a browser): **the reference images are recorded NOW, on the tree as it stands**, not on a visually signed-off tree: their job is to be the regression gate of the presentation sweep (a refactor that must not move a pixel); the visual close-out continues after the sweep, the display curve changes right after it (request ocean-10), and each such change re-records the checkpoints it touches with a lead note (ARCHITECTURE 31.3). Ready: the first-capture rule of request core-7 in the harness (a lead-in capture thrown away, then two that must be identical to the bit, the second used; a page that is not frame-exact fails as such with the number of differing pixels and is never recorded); every checkpoint framed (the 25 of ARCHITECTURE 31.3 and eight `sweep-*` views on the real simulation and in the app: flight HUD, map, cockpit, a separation with debris, lunar orbit, a rails warp, the pad), a checkpoint being its page plus setup steps (`openCheckpoint`); the budget table with three whole-frame rows asserted on the frame total under 11 ms (request terrain-render-10), one line per package beside its budget and its named lead waivers, and a recorded baseline (`tests/browser/budget.baseline.json`, `BUDGET_RECORD` / `BUDGET_COMPARE=1`) for the sweep's "summed GPU budget unchanged within 3 %". `tools/dev`: 148 tests pass; typecheck clean in both configurations. **Phase 2** (hand-off section 22, 2026-11-12 16:58-19:00): **30 of the 33 reference images are recorded** (`data/baselines`, git-ignored; `tests/browser/baselines.manifest.json`), every PNG looked at, and all 30 compare clean against themselves from a fresh load (the sweep's gate: `tests/browser/shell/baselines.record.spec.ts` without BASELINE_RECORD). Eleven framings were corrected before their recording counted (the FakeSim lights its engines only while it steps; a black frame without the Earth; a capsule inside a cloud; a high sun; an exposure pinned under an overcast; two outside views turned away from the cabin windows; one view taken off the near sea). **Not recorded: `lunar-surface-cockpit`, `sweep-cockpit-leo`, `sweep-app-cockpit`**: two consecutive frame-exact captures of a cockpit view differ in 11,000 to 770,000 pixels, because `src/render/cockpit` has no `resetTemporal`, runs a clock of its own and lets its interior probe converge while it reports idle (request **lead-5**, blocking for those three): until then the sweep has no reference image of a cockpit view. No DOM element moves: the flight HUD, the map and the app's HUD are identical between captures. Requests **lead-6** (the app is not frozen from its first frame: its pad checkpoint differs from load to load and has a wide tolerance) and **lead-7** (the near sea after a stepped simulation differs from load to load). The lead-in of request core-7 is 0 pixels for 24 checkpoints and up to 624 for the app. **The budget baseline is recorded** (`tests/browser/budget.baseline.json`, a quiet machine): every frame 3.0 to 6.7 ms against 11, the three ground views of terrain-render-10 at 6.26, 5.60 and 6.65 ms; four rows fail lines of their own (the pad's terrain 2.348 ms against 2.15; the cockpit 0.10 to 0.11 ms at three checkpoints where it has no line), which are the lead's to decide; with BUDGET_COMPARE=1 (the sweep's gate) a line that is over as it was recorded is reported, not failed. **The frame-interval line** of ARCHITECTURE 29 (and v1 17, 18.2) is restated by the lead (median within 1 % of the measured harness clock's period, dropped frames at most 0.5 %, no frame of 33 ms or more). **The lead's decisions on it** (hand-off section 23): 25 of the 30 recorded checkpoints are marked `exact` in the manifest and a comparison of them fails on ANY differing pixel; the five others keep a tolerance and name why and whose request (core-7 twice, lead-6, lead-7, and a new lead-8 to vfx: the dust under a burning descent engine falls differently from load to load); the budget table has a line of 0.15 ms for the cabin seen from outside (not at the pad, whose column has 0.05 ms unallocated) and the pad's terrain stands under a lead waiver with a ceiling of 2.47 ms until the material cache, so all ten recorded rows pass the table as it stands; the baseline was not re-recorded (nothing measured changed). The cockpit, the app shell and the ocean are fixing lead-5, lead-6 and lead-7; the re-recordings and one full gate run follow on the lead's word. **Visible faults seen in the recorded pictures** are listed in hand-off section 22 (the stone row along the pad's access road as a chain of dots; a cloud sheet over all of Lower Egypt that follows the coastline; the Moon's terminator as a hard cut with blobby teeth; arcs and bands on the sea; a green night side) |
| v2 sub-wave 3.1: `sim-core-v2` | **Done, reviewed, fixed** (`docs/handoff/sim-core-v2.md`): vessels as craft trees joined by dock links, tick-pure state on the 1/120 s tick grid, codec v3 with migrations and corpus, `createSession` (`src/session`). Headless mission 36 of 36; golden `b8221b0fd316207e`; `tests/mission/baseline-v1.json` stays pinned |
| v2 sub-wave 3.1: `bodies-ephemeris` | **Done, reviewed, fixed**: 32 bodies in `data/staged/bodies`, orbits fitted to Horizons (planets 0.1 deg / 0.2 %, moons 1 deg / 2 %; approved exceptions Mimas and Miranda). **Open:** regenerate terrain sections, mean colours and credits from the planet bake's manifests (request `planet-bake-1`) once the soft-knee re-bake is verified |
| v2 sub-wave 3.1: `planet-bake` | **Built, reviewed, all eleven findings fixed and re-baked** (25 bodies in `data/tiles/<body>`; `verify.py --all` 812 of 814, the two failures clear with `planet-bake-1`). **In progress:** the lead's soft highlight knee (each body's level-0 mean albedo equals its target within 2 %, at most 0.5 % at the ceiling), about 13 bodies to re-bake. Lead decision: the DLR/ESA Phobos DEM ("no access or use constraints", credited) is an accepted third licence class |
| v2 sub-wave 3.1: `site-bake` | **Built, reviewed; review fixes in progress**: second site Madrakah (Oman), pads re-resolved on GLO-30 with built-up and launch-corridor gates (16 pads on the coastal plain 19.08-19.37 N), replace-mode swap, shallow-sea fix. **Then, by the lead:** audit, terrain-guard re-record, Earth tile hash in the golden |
| v2 sub-wave 3.1: `platform-delivery` | **Built** (`docs/handoff/platform-delivery.md`, `docs/capacity/2026-11-12-platform.md`); **independent review in progress**. Packs (content-addressed, range-readable; 862,220 tiles swept with 0 mismatches), the tile-source seam (`createTileSource`), a 22.4 MB boot set (cold load 4.05 s at 50 Mbit/s), the local stack (`npm run stack`, embedded Postgres 18), CI (green, about 4 runner-minutes a push), one image. **Deployed:** Railway project `fable-space-program` (services `game` and `shell` as hello roles, `postgres`, hourly `dump`; buckets `packs` and `dumps`), Modal environment `fsp`. Idle cost so far U + 5 USD = about 7.5 USD a month against the 30 USD ceiling. **Not done:** the 6 h and 72 h idle readings (`node deploy/railway/usage.mjs snapshot`; a reading was taken 2026-11-12 18:13 UTC, the next are due at +6 h and +72 h, then `report`); the compose suites (need the user's `.wslconfig`); two browser tests on the local stack; the client does not use the boot pack or the pack source yet (`presentation-sweep`). **Findings for the user:** the packs bucket FAILS the 2,000-concurrent-fetcher thresholds (2.74 % errors, p95 553 ms, 1.40 Gbit/s; passes at 500) - the front-page-traffic escalation of OPEN_QUESTIONS, not a stage-0 problem; a first session downloads 577 MB (461 MB with the OPFS cache) against the 300 MB the cost model assumed; an empty bucket `packs-orphan-undeployed` has to be deleted in the Railway dashboard |

User decisions that bind v2 are in `docs/research/v2/user-decisions.md` (anonymous identity, Railway Hobby at
about 50 USD/month for 5 players and about 30 USD idle, local end-to-end stack, Docker allowed, no alerts, GitHub
App and the larger load tests later). Lead decisions on escalated requests are recorded in the request files
themselves (`docs/requests/*.md`, "Lead decision" sections).

## Visual close-out

Every rendering package goes through fix round -> one independent critic judging two lenses (photograph and
artifact; `out/qa/wave2/<package>.r<n>.combined.json`) -> next fix round, until both lenses give 8/10 with no
blocker. Since 2026-11-12 the rounds run as background agents (one fixer per package, resumed with the critic's
list), not as a workflow script. A fixer's own score has run 0.5 to 1 above the critic's every time: only the
critic's score counts. The one GPU slot is the bottleneck (a browser run waits 1 to 1.5 hours): fixers batch
everything into as few runs as possible.

- Real reference photographs: `out/qa/ref/` (144 images, 12 subjects) with `out/qa/ref/INDEX.md` (sources,
  licences, what to learn, measured ratios). `out/` is git-ignored; the index is copied to `docs/qa/` at each
  checkpoint so the library can be rebuilt.
- Critique lists: `out/qa/wave2/<package>.md` (first critique) and `out/qa/wave2/<package>.r<n>.<lens>.json`
  (later rounds); copied to `docs/qa/wave2/` at each checkpoint.
- Scores so far (photo / artifact, out of 10):

| Package | Round 0 | Latest critique | State at the checkpoint (next step) |
|---|---|---|---|
| (state on 2026-11-12, evening; the nine rows that follow are from the morning) | | | |
| flight-ui | 5.5 / 6.5 | r6: 7.3 / 7.6 | round 7 committed (own 8 / 8), plus the Home and V keys; critique r7 next on today's mission pictures |
| map-view | 4 / 4.5 | r4: 6.5 / 7 | round 5 partly committed; critique r5, then a fix round |
| atmosphere-clouds | 4 / 4 | r1: 5.5 / 5.5 | round 2 committed (own 6.5 / 7; frame-exact; streaks, popcorn, pad cumulus, night side fixed); perf red by a spike (p99 0.807 / 0.826 against 0.8); critique r2 next |
| ocean | 4 / 4 | r2: 5.5 / 6 (1 blocker) | round 3 (narrow) committed: the blocker (sea brighter than an overcast sky) fixed at the cause, splash patch ages, terraces fixed; near pass under a lead waiver; own 6.5 / 7; critique r3 next |
| vfx | 3.5 / 3.5 | r3: 6 / 6.5 (0 blockers, 13 majors) | list saved; round 4 next |
| sky-lighting | 4.5 / 5 | r1: 6 / 6.5 | round 2 committed; critique r2, then a fix round |
| cockpit | 3 / 3.5 | r5: 6 / 6.5 (0 blockers, 17 majors) | round 6 committed (own 6.5 / 7): default eye in the centre couch through layout data, sun patch, harness, moire; interior inside its line; critique r6 next |
| terrain-render | 5 / 4.5 | r1: 5.5 / 5.5 | round 2 and its continuation committed (own 7 / 7): trees, imagery, lava, lunar ground, the ink blot's cause, the pop detector; pad inside its line, three ground views under lead waivers; critique r2 next |
| vehicle-pad | 4 / 4 | r3: 6.5 / 6.5 (0 blockers, 5 majors) | list saved; round 4 next (flown capsule, hatch-rail shadow, pad hardware, stickers on fairing and boost cover, lander blankets) |
| (morning rows) | | | |
| flight-ui | 5.5 / 6.5 | r6: 7.3 / 7.6 | round 7 fixes committed (fixer's own 8 / 8); critique r7 next, on real-game pictures from the mission re-flight |
| map-view | 4 / 4.5 | r4: 6.5 / 7 (0 blockers, 2 + 2 majors) | round 5 fixes partly committed; critique r5, then a fix round |
| atmosphere-clouds | 4 / 4 | r1: 5.5 / 5.5 (0 blockers, 8 + 8 majors) | fix round 2 running (also request `core-4`: cloud sequences keyed to the absolute frame index, which blocks the reference images); critique r2 next |
| ocean | 4 / 4 | r1: 5 / 5.5 (1 blocker, 10 + 10 majors) | fix round 2 running: pictures done (fixer's own 6.5), closing three red specs (hand-over at fade start, near-pass cost 1.2-1.4 ms against 0.6, foam repetition); critique r2 next |
| vfx | 3.5 / 3.5 | r2: 5.5 / 6 | fix round 3 running; critique r3 next. Owes: vent vapour and falling ice (`vehicle-pad-9`), entry streaks through the cockpit panes (`cockpit-19`) |
| sky-lighting | 4.5 / 5 | r1: 6 / 6.5 | round 2 fixes committed; critique r2, then a fix round (request `core-3`) |
| cockpit | 3 / 3.5 | r5: 6 / 6.5 (0 blockers, 17 majors) | fix round 6 running: default seat becomes the pilot's centre couch (lead decision on `cockpit-18`), sun patch, harness penetration, fabric moire, night pooling. Interior GPU line met (p99 0.733 ms against 0.8). No crew figures (lead decision) |
| terrain-render | 5 / 4.5 | r1: 5.5 / 5.5 | round 2 committed (wood-framed trees, one imagery treatment, lava albedo, lunar rocks and craters; fixer's own 7 / 6.5); continuation running on three reds: Earth ground-view GPU lines (1.66-3.66 ms against 1.5; shadows 0.99-2.39 against 0.5), the pop detector's control, the lunar ink-blot slope; critique r2 after |
| vehicle-pad | 4 / 4 | r2: 6 / 6 (0 blockers, 7 majors) | fix round 3 running: frost, flown capsule, markings as stickers, hatch rails, night stack lighting, tower detail, berm. The site sits on a ground survey of the real terrain (`tools/vehicle/site-ground.ts survey` must be re-run when terrain inside a site changes) |

Shared-code maintainer (render core, harness): working `cockpit-10` (grain on sunlit window wells, the shared
shadow filter) and `vehicle-pad-10` (contact shadows of thin fittings).

The critique lists of every round are in git under `docs/qa/wave2/` (copies of `out/qa/wave2/`); the reference
library's index is `docs/qa/ref/INDEX.md` (the images themselves are only in `out/qa/ref/`, 51 MB, rebuildable
from the URLs in the index).

## What the browser mission showed (for the visual close-out)

From the milestone pictures (`docs/handoff/app-integration-v1.md`, "Browser mission"): ascent views look right
(max-q, separations, orbit with the limb); splashdown looks good (swell, foam ring, dawn clouds); the lunar touchdown
ground is believable. Biggest gaps: from TLI to entry no picture shows the Earth or the Moon (the vehicle is a few
pixels in black, or beside a frame-filling sun starburst) - the chase framing and the far bodies need work; both
cockpit pictures are nearly black; no flame at the nozzles at lift-off; separation particles are hard white
rectangles; the lander casts no visible shadow; at boot the land around the pad is drawn as sea for about 40 s at
1440p; the chute view has no horizon; HUD wording (title-cased banners "Tli Complete", resources "M-2 0 %" while
it holds 95 %, chute envelope "RISKY" while inside it, Mach shown in vacuum).

## Next steps, in order

0. **Order agreed with the user (2026-11-12):** critics for every running fix round -> re-fly the browser
   mission (app shell first adds `await renderer.warm()`, the `renderExact` hook of request `lead-3`, the
   atmosphere loading row and the camera-reset binding of `app-integration-14`) -> record the reference images
   (needs `core-4`) -> the lead step before sub-wave 3.2 and `presentation-sweep` -> wave 4.1 (`island-core`,
   `wire-protocol`, `solar-system-sim`, `fleet-data`, `shell-menu`, `capability-settings`) in parallel with
   further visual rounds. Data side: `planet-bake` knee re-bake -> `bodies-ephemeris` regenerates
   (`planet-bake-1`); `site-bake` fixes -> lead audit and guard re-record; `platform-delivery` review -> fixes.
   Of the user's feedback in item 3, the loading screen, opt-in capture and the cockpit overlap (penetration
   check at zero) are done; the audio drop during entry and the footage labels' switches are done or routed.
1. Visual close-out to 8/8 for every package (table above), now also against the browser-mission pictures.
2. App integration: request app-integration-7 (main-thread cost near terrain); request -8 is RESOLVED (the
   57.5 Hz clock was the monitor asleep: `withGpuLock` now keeps the display awake, and the mission and app perf
   specs are to call `measureHarnessClock` / `expectNominalClock` before they judge rAF lines:
   `docs/requests/app-integration-8.md`); attribute the main-thread cost during burns (the spec now records per-feature
   CPU; not yet run), and the boot-time sea around the pad; then the browser mission green on every line.
3. User feedback from playing the build (2026-11-11), for the next batch:
   - **Loading progress.** Entering the game takes a while (terrain tiles, LODs, the Milky Way cube, the sky probe)
     and the screen gives no sense of progress; for about 40 s at 1440p the land around the pad is even drawn as
     sea. Show a clear, honest progress indicator (what is loading, how far along) until the view at the pad is
     final, and do not show the scene before the ground under the camera is resident. In v2 this belongs to the
     shell's spawn flow (ARCHITECTURE section 23) and the boot pack (10.4); until then to `src/app`.
   - **Keyboard capture and automatic fullscreen are disorienting.** Today the first key or click requests
     fullscreen and the keyboard lock (`src/app/settings.ts`; `?capture=0` turns it off). Make it opt-in: start
     windowed and uncaptured, and offer fullscreen / keyboard lock as an explicit control (and a setting), with the
     key bindings working without it (the bindings already avoid Ctrl/Alt/Meta). Reflect it in the v2 menu and
     settings design.
   - **Cockpit geometry overlaps.** Parts of the cabin interpenetrate: the console (dash) runs into the side of the
     craft (the hull wall), besides the seat and harness overlaps the critiques found. Request
     `docs/requests/cockpit-lead-1.md` (fit to the hull, plus an automated penetration check).
   - **From the mission video** (`tools/footage/`, video on the user's desktop): the sound drops to near silence
     during entry from about 66 km and Mach 16 right after the plasma (audio package); "TEST PILOT" and "Capture
     keyboard" labels should be hideable for footage; the headless 57.5 Hz clock causes slight judder.
4. v2: the lead step `lead-baseline-v2` is done except for the reference images
   (`docs/handoff/lead-baseline-v2.md`). In order:
   a. Review that step, then start sub-wave 3.1 (`sim-core-v2`, `bodies-ephemeris`, `planet-bake`,
      `site-bake`, `platform-delivery`): they need nothing that is still open. They compile against the
      working tree, so the wave-2 fixers and the wave-3 packages must both keep it compiling.
   b. DONE on 2026-11-16 (hand-off sections 22 to 24): all 33 reference images are recorded, 30 of them
      `exact` (a comparison fails on any differing pixel), 3 within a tolerance with the reason and the
      owner's request in the manifest (`shoreline` lead-9, `lunar-touchdown` lead-8, `sweep-lunar-orbit`
      core-7). A finding of the last runs: a picture with the far sea under the horizon ends, about one
      load in eight, with a thin line of that sea drawn differently (request lead-9, open), so the gate
      gives an exact checkpoint up to three fresh loads. The three cockpit views and the app's two are in
      the gate; the budget table is recorded as the pre-sweep baseline. The gate:
      `node tools/dev/heavy.mjs --class=gpu -- npx playwright test tests/browser/shell/baselines.record.spec.ts --project=functional`
      (12 minutes; BASELINE_ONLY=a,b narrows it). Left: the lead pushes `data/baselines` to a baselines
      branch (seven PNGs are new on 2026-11-16: hand-off section 24, item 8).
   c. DONE on 2026-11-17 (commit 31e67fa; hand-off section 25): the lead step of sub-wave 3.2. The v2
      union members are joined, `setTarget` takes a `TargetRef`, `'ui.scrimRects'` is a key, the pack types
      are in the terrain contract, and the session contract has the visible launch queue (request
      wire-protocol-2). Headless: compiles and passes (the mission 36 of 36 at the golden). Presentation:
      RED BY DESIGN, 21 compile errors in 11 files and two tests of `tests/unit/map-view`: the list is in
      the brief of `presentation-sweep` as its first work order, with the deprecated fields it stops
      reading. Until the sweep has worked it off, `npm run typecheck` fails in its first half and the app,
      the labs and the browser specs are built by Vite without a type check.
   d. Then waves 4-7 as in `MIGRATION_V2.md` section 3.

## The 2026-11-11 15:35 crash and the git recovery

Bugcheck 0x119 (VIDEO_SCHEDULER_INTERNAL_ERROR, GPU scheduler/driver) while four WebGPU Chrome test runs ran at
once (373 W; memory was fine). The heavy gate went back to two GPU slots then, and to **ONE GPU slot** after
the third crash (2026-11-11 22:16, the same bugcheck with only two WebGPU runs at once; commit 23fdeb7): keep it
at one, or update the NVIDIA driver (610.88) before raising it. Waiters of a class are now served first come,
first served (050b2b3), and the gate has the class `stack` (one slot) for the local stack. The crash zeroed `.git/refs/heads/main`, the index and two
working files; main was restored to the last intact commit from the reflog (3762197), `git fsck --full` passed,
the index was rebuilt, and the two files were restored from HEAD. A copy of the damaged `.git` is in the session
scratchpad. Uncommitted work of the interrupted agents (atmosphere, vfx, flight-ui, app tests, two hand-offs) is
still in the working tree and also on the branch `wip/2026-11-11-crash` on GitHub: the next agent for each
package takes it over.

## How to resume

1. **Look at the tree first.** `git status --short`, `git log --oneline -30`, `node tools/dev/heavy.mjs --status`.
   Uncommitted changes under a package's paths are an interrupted agent's work in progress: the next agent for
   that package takes them over (keep what is right, finish what is half done). Never `git add -A`.
2. **Start the resource logger** for the session: `node tools/dev/sysmon.mjs` in the background (logs to
   `out/sysmon/`). All heavy commands go through `node tools/dev/heavy.mjs --class=cpu|gpu|bake -- <cmd>`
   (`docs/PACKAGE_RULES.md`, "Machine load"): the machine bug-checked once under unthrottled agent load.
3. **Finish the visual close-out** for every package below 8/8 or with blockers. Since 2026-11-12: one
   background agent per package, briefed with the package's hand-off (its last "Visual close-out, round n"
   section), the latest `docs/qa/wave2/<package>.r<n>.combined.json` and `docs/PACKAGE_RULES.md`; a separate
   critic agent afterwards (it changes nothing, looks at every picture in `out/screens/<package>/` against
   `out/qa/ref/`). Every agent keeps scratch files in a subdirectory of its own and never deletes by wildcard
   (a reviewer's cleanup once emptied the shared scratch directory). The earlier workflow script was `~/.claude/projects/C--dev-fable-space-game/<session>/workflows/scripts/spacesim-visual-closeout-resume-*.js`
   (args: per package `start` = `takeover` | `critique`, `nextRound`, `list` = the latest critique files, and
   the score history). Open requests: `grep -l "^Status: open" docs/requests/*.md`.
4. **Finish app integration v1** if it is not done: `docs/handoff/app-integration-v1.md` says where it stands.
   Done means: a human can fly the original mission in the browser, and the Playwright `mission` project flies it
   end to end through the controls API (about 45 minutes).
5. **Then v2.** The lead step `lead-baseline-v2` of `docs/WORK_PACKAGES_V2.json` is done except for the
   reference images (next steps, item 4); then waves 3-7.
   The design-critical v2 packages (`suggestedModel: fable`) were written for the strongest model: keep the
   designs as written; do not simplify them to fit a weaker model.

## Machine and accounts

- Windows 11, RTX 5090, 62 GB RAM, Ryzen 9950X3D. One kernel bugcheck (0x4E, 2026-11-10) under seven agents'
  unthrottled load; one Windows Update restart (2026-11-11 00:29). Pause updates during long runs.
- GitHub: `sshh12/fable-space-program` (private), remote `origin`; push at every checkpoint after
  `node tools/dev/check-secrets.mjs`.
- Railway (Hobby, logged in), Modal (logged in; never touch existing apps), Docker Desktop installed (may be used
  for the local stack). `.env` holds OpenAI, Hugging Face and ElevenLabs keys: never print, commit or ship them.
- Three bugchecks in all (0x4E on 2026-11-10; 0x119 in the GPU scheduler twice on 2026-11-11): ONE GPU slot
  since. Disk: about 26 GB free on 2026-11-12 against the 25 GB floor; `data/packs` (14 GB) is mirrored,
  SHA-verified, on the Modal volume `fsp-packs` and rebuilds from `data/tiles` in about 70 s, so it is the
  first thing to delete when space is needed.
- Waiting on the user: `C:\Users\Shriv\.wslconfig` (6 GB cap) and `wsl --shutdown` before any Docker compose
  suite; the orphan bucket in the Railway dashboard; a decision on tile delivery beyond Railway's bucket
  before a front-page launch.
- Model budget: the week's Fable allowance ran out on 2026-11-11 (resets 2026-11-16); work continued on Opus 5.5.
  The user then added credit for Fable/Opus workloads (about 2,000 USD on 2026-11-12): stop launching new
  agents at about 85 % of it and leave this file current.
