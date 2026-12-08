# Platform feedback from the trailer capture effort

For the platform owner (lead of `C:\dev\fable-space-game`, branch `main`). Everything below was produced in the git
worktree `C:\dev\fable-trailer` at base `54fc4b81`. Nothing is committed. Snapshot taken 2026-12-06 about 15:00
local time, updated after the docking hardware and the HUD orbit-panel fix (B36) landed; `pending.diff` is now empty.

**Patch bundle:** `C:\dev\fable-trailer\out\trailer\upstream\` (`bugfixes.diff`, `assets.diff`, `footage-hooks.diff`,
`prototypes.diff`, `data.diff`, `tooling.diff`, `docs.diff`, `all.diff`, `all-with-new.diff`, `report.json`; regenerate
with `python out/trailer/upstream/make_bundle.py` from `C:\dev\fable-trailer`). Section 6 says how to apply it.

Line numbers are those of `54fc4b81` unless a line says "worktree". Evidence paths starting `out/trailer/` are under
`C:\dev\fable-trailer` (git-ignored, so they are not part of any patch). Every claim here comes from a capture report,
a review report or a check run in this worktree. Claims that are only hypotheses are marked "hypothesis".

## 1. Summary

### 1.1 What the effort exercised

- **The real app, captured in real time.** About 160 MP4 takes, 15 GB, in `out/trailer/shots/`. They were recorded at
  2560x1440 and 60 Hz in headless Chrome 158 with WebGPU on an RTX 5090, through `tools/footage/trailer.mjs`.
  - Rendering settings: `scale=1&governor=off&calibrate=0`.
  - Camera paths ran page-side (`tools/footage/trailerCam.js`).
  - GPU work went through `tools/dev/heavy.mjs`.
- **Flights covered:**
  - LC-1 pad at four times of day. Ignition and lift-off seen from close, from the ground, and from 5-14 km away.
  - The ascent: staging, a picture-stop, and fairing jettison.
  - SECO, orbit and the map. Rails warp up to x1e7, with the map pulled back to 67 AU.
  - TLI, lunar orbit, powered descent to touchdown, and lunar ascent.
  - Entry at peak heating, then drogues, mains and splashdown.
- **The menu path:** title, hub, deploy, transit and hand-over, on `?menu=1`.
- **The shell lab fed by the real local stack,** with 5 wire-level bot pilots (`npm run stack`, combined shape, HEAD
  export).
- **Roadmap scenes behind flags:**
  - Another player's craft: a rendezvous, nameplates, and the map with other players.
  - Concurrent launches from neighbouring pads.
  - Docking with soft and hard capture.
  - Collisions, both a bump and a crash.
  - Mars and Phobos terrain.
  - Jupiter and Saturn with rings.
- **The edit:** several trailer cuts (5:00, 3:00 and 3:03 versions) with QA scans and reviews (visual, edit, audio,
  honesty). Their findings feed section 2.

### 1.2 Top 10 issues by impact

| # | Issue | Severity | Where | Fix status |
|---|---|---|---|---|
| 1 | Imagery licences block commercial use: Sentinel-2 cloudless (CC BY-NC-SA) and the matteason cloud map (no licence) are in most Earth shots | blocker for release | `tools/bake/earth/sources.json:38,76` | open (section 4) |
| 2 | 7 of 8 vehicles cannot be drawn. 33 of 58 parts have no visual file, including every docking part | high | `data/defs/visuals/parts/` | docking hardware in progress in the worktree (3.1) |
| 3 | The chase camera crashes the boot near any body the terrain provider holds unloaded (Mars etc.) | critical | `src/camera/chaseRig.ts:427-429` | **fixed in worktree** (`bugfixes.diff`) |
| 4 | Sunrise flare: a black disc inside the starburst, plus a 30 Hz strobe and twinkle of the flare | high | `src/render/sky/shaders.ts:533,579,634` and `:399-408` | open (B04, B05) |
| 5 | Exposure: a white-out at space sunrise over low terrain, a surge before orbital sunrise, and the entry plasma blown out | high | `src/render/core/frame/math.ts:198`, `src/render/core/post/exposure.ts` | open; only footage workarounds (B07-B09) |
| 6 | Single-frame strobing: specular glints, cockpit bloom blobs, far plume glow balls, a Moon impostor flash, lamp orbs | high | several (B10-B13) | open; the trailer hid them with `tmedian` |
| 7 | Title to first launch feels rough: hitches, a near-black dip in the dawn dive, blocky mid-altitude clouds | high (first impression) | B25, B26, B21 | open; `a8eb8f6d` not yet flown |
| 8 | First-use hitches of 450-617 ms, and the flare normaliser freeze | high | B06, B24 | normaliser fix uncommitted in the **main** working tree |
| 9 | Docking chain: a renderer ghost at hard dock, the docking pilot stalls or diverges, and craft placed inside 1 km pass through | medium | `vesselFeature.ts:207-217`, `dockingPilot.ts:324`, `claims.ts:151-160` | footage workaround only (B15-B17) |
| 10 | Nothing beyond Earth-Moon is drawable: no `render.surface` for 25 baked bodies, no giant renderer, no atmosphere off Earth, 24 of 25 pads bare | medium (content) | section 3 | prototypes behind flags (5.3) |

Also fixed in the worktree: the menu-path milestone toasts that read "Milestone reached" (B02).

## 2. Bugs found in the game

Severity: **critical** = crash or page never boots. **high** = visible in normal play at hero moments.
**medium** = visible or functional but avoidable. **low** = cosmetic, tooling or test only.

The usual repro URL base is
`/?scale=1&governor=off&calibrate=0&view=chase&hud=0&scenario=<id>`. Scenarios named `trailer-*` are in
`data.diff`. Evidence `.mp4` files are in `out/trailer/shots/`.

### 2.1 Crashes and functional bugs

**B01 - The chase camera crashes the boot near a body that is not loaded** - critical - **fixed in worktree**
- Symptom: the page never boots. It throws `terrain: body "mars" is not loaded, so heightAt has no answer for it`.
- Repro: `?scenario=trailer-mars-orbit&view=chase`, which puts `meridian-lunar` in a 400 km orbit of Mars.
  - It was seen with Mars' surface switched in (`out/trailer/groups/mars-probe-run.sh`, run 1, `mars-probe.run1.log`).
  - The code path tests only `def.terrain`, not `render.surface`, so any chase view of a craft whose body the
    provider holds lazily should hit it.
- Root cause: `groundRadius` in `src/camera/chaseRig.ts:427-429` calls `terrain.heightAt` without
  `terrain.bodyLoaded`.
- Fix: when the body is not loaded, use `elevationRange(id).max` (the pattern `camera/listener.ts` already uses).
  - This is about 8 lines, in `bugfixes.diff`. tsc passes.
  - No unit test was added. One is recommended: a chase rig update over a body with `bodyLoaded=false`.

**B02 - Milestone toasts on the menu path read "Milestone reached"** - medium - **fixed in worktree, not flown in a browser**
- Symptom: the toasts read "Milestone reached" instead of "Lift-off", "Earth orbit reached" or "Moon encounter
  predicted". Evidence: `C:\dev\fable-space-game\out\screens\mission-menu\07-tli-complete-map.png`.
- Repro: `/?menu=1&pilot=1`, then launch the lunar stack from the hub.
- Root cause: `milestoneTitle` (`src/ui/model.ts:877`) looks the rule up in `snapshot.scenario`.
  - On the menu path that is the universe scenario (`local-universe`), which has no milestones.
  - The milestones ride on the active craft's mission (`src/session/local.ts:1477-1488`, `this.mission`).
- Fix in the worktree: when the scenario has no such rule, `missionRuleOf` falls back to the first pad-start scenario,
  in id order, that flies the active craft's vehicle.
- Review note: this guesses the mission. With several pad scenarios for one vehicle, including the `trailer-*` copies,
  it can pick another scenario's titles.
  - Better: publish the mission's scenario id in the snapshot block (`local.ts:1484`, next to `milestones`) and look
    the rule up there.
  - Add a unit test either way.

**B28 - `pilot=1` throws for scenarios without a target body** - medium (test API)
- Symptom: `createMissionPilot: scenario "..." has no target body`, thrown inside the frame loop, and the page can
  stall.
- Repro: `?scenario=<any fleet-*, transfer-*, bench-*>&pilot=1`. On the menu path, `__test.pilot.start()` throws too.
- Root cause: `src/pilot/missionPilot.ts:146` throws, and it is called from `src/app/game.ts:1205` in the loop.
- Fix: guard the call and report the error through `__test.errors`. Offer a target-less ascent pilot for pad
  scenarios.

**B29 - The briefing's "YOU START: OUTSIDE | CABIN" choice is stored but not applied** - low (confirm intent)
- The hand-over always goes to chase (`src/app/game.ts:555-557`, commented "the lever is closed"). If this is
  intended, hide the choice.

**B30 - The boot settle never calms around bodies without an atmosphere render** - low (tests and tools)
- The atmosphere status never reports done for Mars or the giants. Settles run to their maximum (45-75 s per shot).
- Source: the Mars and giants reports in `out/trailer/groups/mars2*.run*.log`.

**B33 - The pad board keeps "Taken · by a briefing" after a never-flown craft is left** - low (confirm intent)
- Repro: title > Launch > transit > Esc > Leave, without flying.
- The next launch from LC-1 rolls the craft back and takes the pad. Seen in `op1b-menu-real`.

### 2.2 Sun, lens flare and exposure

**B04 - The flare skips the whole solar disc even where terrain hides it (black disc at sunrise)** - high
- Symptom: a rising Sun shows a black disc ringed by rays until about 5% of the disc is visible.
  - `c01x8-lunar-sunrise`: frames 1039-1042 are black and 1043-1046 grey.
  - The 5:00 cut showed it on the TUTTI1 hit (review5, visual lens, blocker).
- Repro: `?scenario=trailer-odyssey&fov=25&chasemax=125000`, at the orbit-4 sunrise (spec in
  `out/trailer/groups/gx-exposure.json`).
- Root cause: `onDisc()` in FLARE_WGSL, `src/render/sky/shaders.ts:533`, discards the disc unconditionally at `:579`
  and `:634`.
- Suggested fix: draw the starburst core where scene depth shows the disc is occluded, instead of discarding the disc
  region regardless of depth. Or weight the disc mask by the per-pixel depth test FLARE_VIS_CS already does.

**B05 - The flare's visibility test samples jittered depth at unjittered positions** - high
- Symptom: at first light the starburst and its veil strobe at 30 Hz for 2-7 frames (c01 takes). The Sun twinkles
  at the Earth's limb (`c13x-tli-burn` 0.9-6 s). With a low flare gain the core glow shimmers at 30 Hz
  (`c13y-tli-burn` 8.1-10.85 s).
- Root cause: FLARE_VIS_CS projects with `frame.viewProjUnjittered` (`src/render/sky/shaders.ts:399`) but reads the
  TAA-jittered `sceneDepthTex` (`:408`). The 64-sample visible fraction toggles while the disc grazes a skyline.
- Suggested fix: sample depth with the jittered projection, or use a resolved, unjittered depth. Smooth the visible
  fraction over a few frames.

**B06 - Flare normalisation freezes the display for 0.3-0.6 s** - high - **fix exists uncommitted in the MAIN working tree**
- Symptom: 617 ms at the Moon's arrival (request `app-integration-20`). It happens whenever the Sun's apparent radius
  drifts more than 0.1% with the Sun near the frame.
- The cure is in `C:\dev\fable-space-game`, uncommitted and not in this worktree:
  - `src/render/sky/flare.ts` and `feature.ts`;
  - `tests/unit/sky/flareNormaliser.test.ts`;
  - `tests/browser/sky/flareNormaliser.spec.ts`.
- Merge note: the footage `flareGain` hook touches the same function (6.3).

**B07 - The exposure meter uses the mean sphere for the Sun; the image uses terrain (white-out at sunrise)** - high
- Symptom: c01 pass 1 showed a full-white frame from 17.017 to 19.85 s, then a 2 s fade.
  - The disc and glare render while the meter still sits at its dark floor (EV -6).
  - This happens wherever the terrain limb is lower than the sphere.
- Root cause: `sunVisibilityAt` (`src/render/core/frame/math.ts:198`) tests the body's mean sphere. The flare and the
  image use terrain depth.
- Suggested fix: floor the meter with the flare's depth-measured visible fraction (FLARE_VIS_CS `flareState`).
- Footage workaround: an operator's iris, `__test.setCinema({minEv})`, ridden 10 to 13
  (`out/trailer/groups/gx-exposure.report.json`).

**B08 - The exposure surges before orbital sunrise** - medium-high
- Symptom: while the disc crosses the geometric limb but is still hidden by the rendered atmosphere (sunFromLimb
  -0.27 to 0), the meter's target drops to `EV_MIN` -7 (`exposure.ts:32`). The frame over-exposes for about 3 s, then
  snaps back.
  - c09 events: EV 4.55 at 16.0 s, -2.35 at 19.0, 3.68 at 20.0, 11.6 at 27.0.
  - The starburst also switches on in one frame (+7 luma).
- Repro: `?scenario=trailer-orbit-sunrise&fov=50` (spec `c09` in `out/trailer/groups/g3-orbit.json`).
- Root cause: not located. It is in the meter's sun or low-sun handling when the sun is geometrically visible but
  extinct (hypothesis).

**B09 - Bright emitters (the entry plasma) blow out** - high for the entry
- Symptom: once plasma reaches 1.0 and heat flux passes about 1.1 MW/m2, every view from 16-120 m saturates into a
  white fireball. Peak heating is unreadable at any distance under 1.5 km.
  - The meter's own target falls to EV 5.9-7.5.
  - Even `ev -3.5` leaves the sheath about 5 EV too hot.
- Root cause, from `out/trailer/groups/g6-return.report.json` c22: METER2 rule 4 in `src/render/core/post/exposure.ts`
  releases the under-the-Sun bound when an emitter covers 10-20% of the frame, and the target falls by about 7 EV.
  The plasma's emissive hint luminance compounds it.
- Suggested fix: do not let a large emitter pull the target below the emitter's own exposure. Cap the EV drop by
  the emitter's luminance.
- Footage workaround: an iris floor `minEv = 1.3*log2(flux/1 MW) - H` (`out/trailer/groups/g6x-c22xb.json`).
- Rate limits matter here: raising the floor is followed at only 0.5 EV/s (METER2 rule 5), and lowering it has a
  time constant of about 1.25 s.

### 2.3 Temporal artefacts (single-frame strobing)

These were the most visible renderer defects in the cut. The trailer hid them with a per-segment ffmpeg
`tmedian=radius=2`, which cut strong single-frame blinks to 0-5 per segment (review5, visual lens). Players see them
unfiltered.

**B10 - The Moon is drawn as a glare ball on single frames** - medium
- From LEO in Earth's shadow, the 12%-lit crescent Moon (about 11 px) is a large glare ball for exactly 1 frame in 12
  (61 of 702 frames).
  - Exposure is flat.
  - The eye-to-craft distance makes no difference.
  - Evidence: `c08-planets-dusk-moonflash.mp4`, `out/trailer/groups/g3-qc/c08*-moon-lum.txt`.
  - Repro: `?scenario=bench-leo-terminator&fov=62&chasemax=22000`, at start + about 500 s.
- Before an orbital sunrise, the Moon also strobes between a crescent and a glow ball frame to frame, with the flare
  off (`m03c-rdv-sunrise` 3-24 s).
- Root cause: the period equals `PROBE_CYCLE` = 12 (`src/render/sky/probe.ts:22`, 6+1+5). The likely site is the
  far-body impostor's star-wing term: `prepareImpostors`, `src/render/sky/feature.ts:363`, and IMPOSTOR_WGSL
  (hypothesis).

**B11 - Far rocket plumes flash a glow ball on alternate frames while low** - medium (matters for multiplayer launches)
- Seen from 6-14 km during the first ~20 s of flight, with the flare off.
- Takes: `m02c-launches-ne-tele`; `dl1-race-chase` (105 one-frame events at 0-13.5 s); `dl2b-pads-tele-sea5`.
- With the flare on (gain 0.12), lift-offs also produce single-frame glare balls (`m02`).
- Root cause: not located.

**B12 - Specular glints and cockpit bloom blobs strobe** - high (hero shots)
- Strong single-frame blinks per segment, from review5:
  - lunar footpads and antenna: 29, 49 and 10 (E35-E37);
  - cockpit caution-and-warning lights: 119 (E18);
  - floodlit stack: 61 (E05);
  - floodlight beads at ignition: 33 (E00);
  - escape tower: 14 (E17).
- Also seen: the partner Kestrel's skin (`m07b`/`m07d`), VEGA-7's foil (`cx1`) and the Meridian interstage band
  (`dl4`).
- Root cause: not located. Candidates (hypotheses):
  - specular aliasing under TAA jitter, with no specular anti-aliasing or roughness filtering;
  - the exposure meter's lit-fraction thresholds flipping with the jitter, suggested by the 30 Hz bloom shimmer during
    fast exposure ramps (g1 report).

**B13 - Pad floodlights render as fixed-size white orbs** - medium
- Symptom: about 110 px orbs, the same size at EV 0, -1, -2 and -3. The lamp lenses clip at any exposure
  (`c00x3-pad-blue-dawn`).
- `src/camera/menuRigs.ts:319-323` already notes the lamps blooming into flat white discs while the camera moves,
  under request `shell-menu-9` (open).

**B14 - Cut parachute canopies on the water render with teal and cyan stripes** - low-medium
- Takes: `c23-chutes-splash`, both attempts, afloat framings. Root cause: not located.

**B20 - Ink-blot speckle on the lunar terminator** - medium
- Ragged black blotches along the terminator at low Sun, visible at 1:1 for the whole take.
- Repro: `?scenario=qa-lunar-orbit` with the subsolar Sun below 8.5 degrees (`c17-lunar-orbit`). Root cause: not
  located.

**B21 - Clouds look blocky from 20-400 km and speckle under a telephoto track** - medium
- Blocky in the transit dive (`op2b-menu-dive` 7.5-8.8 s; `out/screens/app-integration-1/transit-mid.png`).
- Stippled at cloud edges when a long lens tracks a rocket (`lf2`, `dl3`).
- Root cause of the speckle: the cloud resolve keeps about one march of history for a moving pixel
  (`src/render/atmosphere/shaders/clouds.ts:1201-1203`, `kept`/`cut` by motion).
- Suggested fix: keep history under pure camera rotation.

**B22 - The cockpit-to-chase view blend clips through the hull and swings past the Sun** - low-medium
- One frame of the cabin hull, then about 20 near-white frames (mean luma 233/255). Seen in `c11-onetake-pad`
  3.13-3.43 s.
- The blend is the 0.6 s log-polar blend in `src/camera/viewManager.ts:32`.

**B23 - Ka Lae shore surf shows blocky checkerboard squares that shimmer during a climb** - low
- Take: `c11-onetake-pad` 6.6-7.4 s. Root cause: not located.

### 2.4 Hitches, and the title-to-first-launch path

The trailer's opener is the real title, a click, and the dive to the pad (the user asked for this to be smoother).
After a warm-up pass every recorded take ran at 60.00 Hz with no frame over 20 ms (`op2b`, `op2c`, `op1b`). The
problems below are what a first visit meets.

**B25 - Hitches between the title and the first launch** - high (first impression)
- Production page: frames of 183 and 317 ms, 5.8-6.3 s into the dive, while the craft and cabin textures arrive.
  - Source: `docs/handoff/app-integration-1.md`, state 2.
  - `a8eb8f6d` (ask textures at the title's key) targets this. It is **unflown**: fly it with a cold cache.
- Dev server: a 517 ms display freeze 0.32 s after the title's Enter, plus frames of 66 and 100 ms. Turntable
  textures arrive reduced first, then at full resolution.
- First transits in a fresh tab: in `op-menu2` the warm-up passes had 14-15 frames of 33 ms; the recorded passes after
  them had none.
- Shell lab: freezes of 180-470 ms after the title's click and as the hub's hero arrives, in every take, rehearsed or
  not (`tools/footage/trailer.mjs:38-39`, worktree).
- Suggested fixes:
  - Use the title's idle time to pre-create the transit, flight, cockpit and flare pipelines and upload the home
    craft's textures. The WebGPU pipeline cache helps only on a second visit.
  - Measure the menu path in the production build with a cold profile, the way `tools/footage/trailer.mjs` measures
    takes (`__test.perf().raf.over33ms`, capture timestamp gaps).

**B26 - The dawn dive goes near-black for about 1.4 s before its hold** - medium
- Repro: `?menu=1&menuscenario=trailer-menu-dawn` (Sun 3.7 degrees at Ka Lae), then Play > Launch.
  - Take `op2-menu-dive`, 8.4-9.8 s.
  - With the Sun at 9.4 or 14 degrees there is no dip (`op2b`, `op2c`).
- Root cause: `transitExposure` holds the pad's sunlit prior until the metered EV is within `dayFollowEv` (3 EV) of it
  (`src/camera/menuRigs.ts:266, 311-312`). At sunrise the ground meters about 10-11 against a pad prior of about 14.
- Suggested fix: blend from the prior toward the meter over altitude or time instead of switching. Or derive `padEv`
  from the Sun's elevation.

**B24 - First-use hitches of 450-550 ms** - high
- `c11-onetake-pad`: 483-550 ms at the first switch to an exterior view. It is deterministic, and a pre-warm
  (`view:chase` 4 s, then `view:cockpit`) removes it.
- `c18b-powered-descent-backlit`: 450 ms at the camera hand-over, the session's first view with the Sun in frame.
- `c23-chutes-splash`: 450 ms, deterministic, 4.9 s after a look-at-Sun camera step (99.96-100.39 s).
- `c29-burnup-attempt`: 450 ms at 78.17 s.
- Root cause: not located. Common thread: the first Sun in frame or the first exterior view. Possibly the flare
  normalisation (B06) or pipeline creation; STATUS reports 927 ms of GPU-process time in pipeline creation
  (hypothesis). Re-measure after B06 lands.

**B27 - One dropped capture frame about 70 ms after LIFTOFF in every take** - low
- A 26-32 ms gap in the capture timestamps; rAF stays at 60 Hz (`tools/footage/trailer.mjs:37-38`, worktree).
  Root cause: not located.

### 2.5 Docking, contact and the simulation

**B15 - A renderer ghost of the base vessel at hard dock** - medium
- Symptom: at hard dock the base vessel fades out over 1.2 s, flying off in a straight line.
  - Takes: `dk1-wide-plate` and `dk2-close-latch`, 65.3-66.6 s.
- Root cause:
  - `departedVessels` (`src/render/vehicle/vesselFeature.ts:207-217`) spares only `docked.absorbedVesselId` its
    fading copy.
  - In the browser take, the vessel id the snapshots knew the base by left the snapshot at the dock, so it was faded
    as a departed vessel.
  - `src/core/contracts/sim.ts:866` says the event's `vesselId` is the merged vessel. Check whether the merged
    vessel keeps the base's id in the snapshot.
- Footage workaround: `src/app/footageMp.ts:613-623` (worktree) reports every vessel that left at a dock as
  absorbed.
- Real fix: in `departedVessels`, also spare any vessel that left in the same snapshot as a `docked` event whose
  parts are in the merged vessel.

**B16 - The docking pilot stalls or diverges off-axis** - medium
- Symptoms:
  - With a lateral offset, the align loop diverges (headless: 0.26 m grows to 4.6 m).
  - With a 30 degree roll, the craft holds about 0.09 m lateral and waits forever at the 2.5 m near gate.
    `dk-run3.log:64` shows lateral 0.0904 m at axial 2.27 m and closing 0.004 m/s; that take is `dk0-wide-roll-stall`.
  - On-axis with no roll it docks cleanly: capture at 0.10 m/s, lateral 0.02 m, hard dock 8.1 s later.
- Root cause: `src/pilot/dockingPilot.ts:324`. Near the port it closes only if `offset <= 0.08` m and every instrument
  flag is green. The lateral loop does not drive the offset below the gate under roll.
- Suggested fix: a lateral controller with an integral term or roll-compensated axes, hysteresis on the gate, and a
  back-off-and-retry with a reported failure after a timeout.
- Headless repro: `out/trailer/groups/dk-tools/dock.test.ts` with `vitest.dock.config.ts`.

**B17 - A craft placed inside the 1 km join distance passes through** - low (by design, undocumented for tools)
- `LocalUniverseSession.addVessel` inside the join distance creates a U5 pair: contact and capture stay off until the
  craft are clear (`src/universe/claims.ts:151-160`; `src/sim/island/api.ts:520`).
- Collision scenes had to send the interceptor from beyond 1 km with a Clohessy-Wiltshire solve (`footageDock.ts`
  `placeInterceptor`), which needed about 2 minutes of x4 warp in setup.
- Suggested: document it, or give the test API an "as approached" placement.

**B31 - One pad-smoke volume for the whole world** - low now, medium once multiplayer launches exist
- `src/render/vfx/smoke.ts` anchors one volume to the first pad where anything burns and keeps it for 240 s
  (`plumes.json` `padSmoke.linger`).
- VFX ground effects are computed for the active vessel only. A second launch from another pad gets no steam.
- On pads without hardware (lc-2 and up), the ignition flame points into the ground until lift-off (`dl2b`).

### 2.6 HUD and UI

**B18 - The HUD RECOVERY line flips between two zones once a second during entry** - low-medium
- It alternates "Central Atlantic 14.00 Mm / 076 deg" and "Central Pacific 3.405 km / 160 deg".
  - Take `c22xb-entry-dawn`: flips at 42.89, 43.89, 44.89 s and so on.
  - Repro: `?scenario=trailer-entry-dawn&pilotwarp=0` with the HUD on.
- Root cause: not located. The zones are in `data/defs/sites/ka-lae.json`; the HUD line is at
  `src/ui/hud/hud.ts:547`.

**B19 - The "Loading terrain..." pill flashes for single frames** - low
- During the lunar powered descent, at 167.944, 169.745, 174.512, 180.513 and 190.080 s of `c18-powered-descent`
  (`?scenario=qa-powered-descent`).
- The pill is `src/ui/hud/hud.ts:431`. Suggested: show it only after work has been pending for 250 ms or more.

**B32 - The shell lab's fixture numbers look like live data** - low (honesty)
- "1,284 online", "312 flying" and the ORION / ATLAS-1 / KESTREL feed come from `src/core/fakes/menuStores.ts:4,
  224-242`. Footage of the lab must be captioned or bridged to the real stack (the trailer bridged it).

**B34 - The orange "Limited to x4..." note stays on for the whole pilot flight near surfaces** - low (UX)
- In c05, E12, E21 and E34 it is on from ignition. "Limited to x50" and "Limited to x10k" appear in other shots.

**B35 - The HUD toggle drops a frame** - low
- F2 always drops one frame about 0.08 s after the key (c14). F2 with a camera cut gives one 50 ms frame (c18
  166.088 s).

**B36 - The orbit panel's apsis countdowns churn and the row reflows at extreme time warp** - medium (visible in any
high-warp footage; the product owner flagged it as "broken UI") - **fixed in the worktree**
- Symptom: at x1,000,000 and x10,000,000 the APOAPSIS/PERIAPSIS countdowns change every frame (a 15-day orbit passes in
  1.3 s at x1M, 0.13 s at x10M), and whenever a countdown drops under a day its string switches to `T- hh:mm:ss`, wider
  than `T- 2d 15h`, so the value column jumps left ("250.0 Mm T- 16:28:04" overprints its own value).
- Repro: `?scenario=trailer-highorbit&view=map` (a 250,000 km circular Earth orbit), warp to x1M/x10M with the HUD on
  (takes `c15-earthmoon-x1m`, `c16-orrery-x10m`).
- Root cause: `describeOrbit` (`src/ui/model.ts`) formats the countdowns every frame whatever the warp; the HUD row
  `.hud .orbit .apsis` is a grid `auto 1fr auto` whose countdown column only had `min-width: 4.2em`
  (`src/ui/hud/hudStyles.ts:446`), so a longer string widens it and shifts the value.
- Fix (worktree, in `bugfixes.diff`): `ORBIT_COUNTDOWN_MIN_REAL_SECONDS = 4` in `src/ui/model.ts`: while one orbit
  passes in under 4 real seconds at the current warp the countdowns read '—'; and the countdown slot is a fixed
  `min-width: 6.6em` (also in the `.wide` layout). `tsc` clean; `tests/unit/flight-ui` 107/107 pass. Re-shot as
  `c15f-earthmoon-x1m` / `c16f-orrery-x10m` (panel steady). Suggested follow-up: a unit test for the racing rule.

### 2.7 Test API and tooling defects (no player impact)

- `__test.setCameraOrbit` snaps on chase and map (`chaseRig.ts:456`, `mapRig.ts:110`). A recorder must ease
  it every frame (trailerCam does).
- There is no hook to change the map's focus: double-click only (`game.ts:1159`).
- Two presses of one key within a frame count once.
- `&deterministic=1` sets `frame.animate=false` and freezes `realTime` (`src/render/core/renderer.ts:1033-1034`):
  clouds and TAA look worse. It is unusable for live footage.
- MediaRecorder bitrate cannot be controlled: Chrome 158 ignores `videoBitsPerSecond`. Its hardware HEVC and H.264
  encoders run constant-quality: about 14-15 Mbps on game scenes, about 105 Mbps on noise
  (`tools/footage/trailer.mjs:17-19`, worktree). Master quality comes from that, not from the request.
- `tools/footage/trailerCam.js` (worktree):
  - Look keys re-solve every 200 ms by default (`:352, :433, :514`). That gives a 5 Hz sawtooth judder of 0.4-1.5 px.
    The takes set `geoEveryMs: 0` on look paths, at no measurable cost. **Make 0 the default.**
  - In `C.load` (`:361-362`), a key with no rig field is classed `chase`, so a map path that starts with `{t:0}`
    throws "chase and map keys cannot be mixed".
  - Look keys degenerate when the target is the rig's nadir or zenith.
- Unit tests in this worktree, run 2026-12-06 through the CPU gate:
  - `tsc --noEmit -p tsconfig.json` passes.
  - `tests/unit/app/cinema.test.ts`: 3 of 10 fail. The expected objects lack the later `minEv`, `ev` and `flareGain`
    fields. The test is stale, not the code.
  - `tests/unit/app/startStages.test.ts`: 4 fail because of the prototype `giants` package in `src/app/features.ts`
    ("has no source directory in this test: add it to SOURCES").
  - The other 661 tests of tests/unit/{app,camera,flight-ui,map-view,docking,sky}, src/{ui,app,camera} and
    `tools/dev/boundaries.test.ts` pass. Logs: `out/trailer/groups/upstream-vitest*.log`, `upstream-tsc.log`.

### 2.8 Shared-tree hazards seen during the effort (process, not code)

- **Unfinished work in the main repo's working tree reached the footage.** The private Vite server serves the working
  tree live, and `record.mjs:87-96` refuses a dirty tree.
  - On 2026-12-05 the main tree's ocean work did not typecheck: 37 errors in `oceanFeature.ts`. FFT spectra were
    never uploaded, and foam sigma `[]` wrote NaN in `foamMap.ts:282`.
  - The footage was therefore filmed from this worktree at `54fc4b81`.
- **Data files change the defs hash.** Any new file under `data/defs/scenarios` changes `hashLibrary`, because
  `scenarios` is part of the hash (`src/core/defs/hash.ts:44-58`). A client then becomes incompatible with the stack:
  - `tests/net/server/five.test.ts:52` fails;
  - the bot script `footageBots.test.ts` drops that expect for this reason.

## 3. Missing assets and data gaps

### 3.1 Docking hardware had no visuals. Built in the worktree (`assets.diff`)

- These parts have no `data/defs/visuals/parts/<id>.json`, so their `visual` is null and any vehicle that carries
  them is not presentable (`src/core/access/presentable.ts`):
  - `dock-port-c`, `dock-port-h` and `dock-adapter-h-c`;
  - their carriers `plover-sm`, `rcs-quad-220`, `rcs-quad-440` and `atoll-core`.
- `solstice-kestrel` and `solstice-atoll` are therefore invisible. The first docking takes (Kestrel LF to Atoll)
  docked correctly and filmed empty space.
- Stand-in used for the trailer: `ensureFootagePorts` (`src/app/footageDock.ts:453-466`, worktree).
  - It builds an in-memory part `kestrel-apex-port`: the Kestrel apex cover's model, mass and nodes, with its top node
    made a type-C dock node and the `dockingPort` module of `dock-port-c`.
  - It builds the vehicle `footage-meridian-dock` (`meridian-lunar` with that part).
  - Neither is written to `data/defs`.
- **Built (now in `assets.diff`):** plausible docking hardware, used for the trailer's docking shots (`dk5a`-`dk5d`: the
  real Kestrel LF flown by the game's docking pilot 20 m onto the Atoll's type C port; contact/soft capture, hard dock
  8.5 s later, lamps out). `tsc` clean; vehicle, sim-vessel, docking and fakes suites 349/350 (the one failure,
  `tests/unit/fakes/deprecated.test.ts`, predates it: it flags the untracked `src/app/footageDock.ts` and
  `src/app/menu.ts:894`). The files:
  - **`src/render/vehicle/parts/dock.ts`** (new, 499 lines): procedural part generators.
    - `dock.port`: an androgynous mechanism in the manner of NASA's NDS/IDSS. It has a housing on a base flange, a
      hard-capture collar with latch hooks and seal, and a soft-capture ring. Its guide petals number 3 on type C
      and 4 on type H, phased so that two mated ports interleave. The open bore has a docking target on the hatch,
      and indicator lamps are lit while the port is armed or in soft capture.
    - `rcs.quad`: one thruster per thruster of the part's RCS module.
    - `module.service` and `module.hab`: a station module with blankets, radiators, solar panels, handrails,
      windows, a dish and a floodlight.
  - **`src/render/vehicle/parts/index.ts`** (+5): registers the four generators.
  - **New visual files** in `data/defs/visuals/parts/`: `atoll-core`, `avionics-ring-4`, `dock-port-c`, `dock-port-h`,
    `plover-sm`, `rcs-quad-220`, `rcs-quad-440`.
  - Not built: `dock-adapter-h-c`, and the other non-docking parts of 3.2 (Solstice launcher parts, `adapter-4m-6m6`,
    `kestrel-sm-fairing`, `fairing-6m6-ogive`), so `solstice-kestrel` with its launcher is still not presentable;
    the Kestrel LF after launcher separation and the Atoll after module separation now draw.
  - Issues found while filming it:
    - After soft capture the docked pair turns at about 0.23 deg/s: the soft-capture pull acts at the side port, 3.8 m
      from the station's centre of mass, and nothing holds the combined craft's attitude afterwards. Plausible
      physics, but a station would normally hold attitude after docking.
    - The nameplate overlay (footage prototype) updates one frame after the sim's capture event.
    - The petals reach past the port's defined height (+0.26 m type C, +0.38 m type H) by design. The model-vs-bounds
      unit test only covers presentable vehicles; once the Kestrel LF is presentable it will fail for `dock-port-c`
      unless the part height includes the petals or the test exempts them.
    - The Kestrel LF's launch escape tower sits on the port face; the petals would poke 0.26 m into its base. Check
      when the Solstice launcher gets models.
    - Side effect: `trailer-dock-day`'s own Kestrel LF now draws (it was invisible), about 100 m behind the earlier
      `dk1b` staging.
  - Note: every new file under `data/defs/visuals/parts/` gives a part a non-null `visual`, so it changes `defsHash`
    as scenario files do (2.8). Land it with the hash pin updated.
- A production version needs:
  - visual files and models for `dock-port-c`, `dock-port-h` and `dock-adapter-h-c`, and for the carriers listed
    above;
  - a docking HUD instrument (only the cockpit MFD DCK page exists);
  - the docking view key `=` and target cycling `B`, which are deferred actions with no handler
    (`src/input/bindings.ts:136`);
  - the open majors of the contact-docking review (STATUS 2026-12-04).

### 3.2 Vehicles that cannot be shown

- Only `meridian-lunar` is presentable. These are not, all because of parts without visual files:
  `azimuth-pathfinder`, `meridian-albatross`, `meridian-egret`, `meridian-pelican-heavy`, `solstice-atoll`,
  `solstice-kestrel` and `solstice-pelican`.
- 33 of 58 part definitions have no visual file. The list was checked against `data/defs/parts` and
  `data/defs/visuals/parts`:
  - adapters and structure: `adapter-4m-6m6`, `adapter-9m`, `avionics-ring-4`, `nose-cap-9m`, `thrust-structure-9m`,
    `truss-9m`, `launch-clamp-s`;
  - tanks: `egret-tank`, `pelican-tank`, `tank-lh2-9m`;
  - modules, cabins and buses: `albatross-hab`, `atoll-core`, `egret-cabin`, `pathfinder-bus`, `plover-sm`;
  - docking: `dock-adapter-h-c`, `dock-port-c`, `dock-port-h`;
  - Azimuth launcher: `azimuth-fairing`, `azimuth-interstage`, `azimuth-payload-adapter`, `azimuth-s1`, `azimuth-s2`;
  - Solstice launcher: `solstice-interstage`, `solstice-s1`;
  - fairings: `fairing-6m6-ogive`, `kestrel-sm-fairing`;
  - engines and RCS: `canopus-n`, `lyra-k`, `rcs-quad-220`, `rcs-quad-440`, `wren-1`, `wren-1v`.
- Effect seen: `c40-mars-orbit` with the Albatross rendered no craft at all. The menu offers one craft.

### 3.3 Pads without structures

- Ka Lae `lc-2`..`lc-9` and Madrakah `lc-1`..`lc-16` have `structures: []`. That is 24 of 25 pads (request
  `fleet-data-6`, open).
- Vessels are still placed at `padElevation + mountHeight`, so they very likely float (`src/sim/island/scenarioStart.ts:47-49`).
- The Madrakah night pad has no floodlights. A launch from these pads gets no steam (B31).

### 3.4 Bodies other than Earth and the Moon

- Only Earth and the Moon have `render.surface`. 25 other bodies have baked terrain but no surface section, so the
  terrain feature never takes them (`src/render/terrain/feature.ts:1351`). A craft arriving there sees an empty
  starfield.
  - Enabling one is one line in its body file plus a surface file. Mars and Phobos were proven this way (5.3c).
  - Mars data stops at level 5 for height and level 6 for colour; Phobos stops at level 3. Close views below about
    100 km are soft.
- Only Earth has an atmosphere render. Mars, Venus and Titan have `render.atmosphere = null`: a hard limb on a black
  sky and a pure-black night side.
- Giants: there is no renderer.
  - `data/defs/render/<giant>/cloudTop.webp` and `saturn-rings.png` have no consumer in `src`.
  - The far image is a uniform mean-albedo disc (`photometry.ts`) and is skipped within 4 radii
    (`sky/feature.ts:389`).
  - A prototype exists (5.3c).
- `MAX_BODIES = 4` frame bodies (`src/render/core/shaders/chunksFrame.ts:8`). In a giant's system only 2 moons get
  geometry.
- The production build ships only JSON under `defs/`, so the giant images would 404 there (per the solar-system
  mapping report).
- The Mars Viking colour mosaic as baked has blue-violet dark regions: `data/tiles/mars/globals/albedo-lowres.png`,
  dark mean sRGB 84/71/87. Regrade the bake; the footage used a shader grade (`&marsgrade=1`).
- Phobos has pure-black cast shadows with hard edges (Stickney), and a faint bright north-south line that moves with
  the surface (bake stitch columns or a groove).

### 3.5 Other content gaps that affected shots

- Weather is static: no rain, lightning, aurora or storm seas. There are no ring waves at splashdown.
- Missing sounds: no chute snap, and no UI or cabin sound on several menu and cockpit beats. `game.wav` is under
  -70 LUFS there.
- Every vehicle has `cameras.chase.maxDistance` 3000 m, the chase FOV is fixed at 55 degrees
  (`chaseRig.ts:295`) and the map is capped at 2e9 m (`mapRig.ts:25`). There is no photo mode or free camera.
  The footage hooks in 5.2 cover this for capture only.

## 4. Licensing and credits to clear

| Source | Where it shows | Licence | Status |
|---|---|---|---|
| Sentinel-2 cloudless, EOX IT Services (s2maps.eu) | Ka Lae close-range ground imagery, z14: `data/defs/regions/earth-ka-lae.json` `sources.albedo` `s2cloudless` | **CC BY-NC-SA 4.0**. The bake says "NON-COMMERCIAL: replace before any commercial release" (`tools/bake/earth/sources.json:38`) | Credited in-game (`data/defs/visuals/credits.json`) and on the trailer's credit card (`out/trailer/cards4.json` C7). **NonCommercial and ShareAlike conflict with a promotional trailer and a commercial game.** Get a commercial licence or swap the source and re-bake. |
| clouds.matteason.co.uk (from EUMETSAT, NOAA and JMA geostationary data) | Global cloud cover below 55 degrees latitude: most Earth shots | **No licence stated.** The bake says "treat as unlicensed for redistribution; swap ... before shipping" (`sources.json:76`) | Credited as "No licence stated by the service". **Clear the rights or swap** for the fallback or a GIBS/GOES composite, then re-capture the affected shots. |
| Solar System Scope Earth clouds | Polar clouds | CC BY 4.0 | Credited in-game and on the trailer card. |
| ESA WorldCover 2021; Mapzen/AWS Terrain Tiles | Land cover and water mask; elevation | CC BY 4.0; attribution requested | Credited in-game and on the trailer card. |
| HYG v4.1 star database | Star tables | **CC BY-SA 4.0** (ShareAlike applies to the derived tables) | Credited. Confirm ShareAlike is acceptable for the shipped tables. |
| ElevenLabs sound effects | Engine, wind and UI sounds | ElevenLabs terms of service | Credited. Keep the subscription records. |
| Mars, Phobos, Jupiter, Saturn, Uranus and Neptune data | Prototype shots only | NASA, USGS and PDS public domain; DLR HRSC "no constraints"; HST OPAL CC BY 4.0 | In `credits.json` and the trailer card. |
| Trailer music (not shipped with the game) | Trailer only | Also sprach Zarathustra (cond. Philip Milman) CC BY 3.0; Mars (TMO Orchestra / TOWMOO) CC BY 3.0; Blue Danube (U.S. Marine Band) and Saint-Saëns 3 (USAF Academy Band, Stellar Brass) public domain | Credited on the trailer card (C7). Licence pages are in `out/trailer/music/license/`. |

Disclosures the trailer needs, also relevant to marketing claims:
- E25 and E30 use camera ranges a player cannot reach: chase to 160 km where the game allows 3 km, map to 1e13 m
  where it allows 2e9 m. They must carry "Camera and map range extended for capture" (review5, honesty lens,
  blocker).
- The multiplayer, docking, Mars and giant beats use flag-gated prototypes. The v4 cut watermarks them
  "IN-ENGINE · RENDERED IN REAL TIME · FEATURE IN DEVELOPMENT".

## 5. What is in the worktree, and how to upstream it

All changes are relative to `54fc4b81`. The groups below match the patch files in section 6. In the "Lines" column,
"new" means a new file.

### 5.1 (a) Bug fixes - merge as-is, after review (`bugfixes.diff`)

| File | Lines | What |
|---|---|---|
| `src/camera/chaseRig.ts` (groundRadius block only) | +11 -3 | B01: no `heightAt` on an unloaded body |
| `src/ui/model.ts` | +31 -4 | B02: milestone titles on the menu path (`missionRuleOf`). **Also, added by another agent during this snapshot:** `describeOrbit` hides apsis countdowns ('—') when one orbit takes under 4 real seconds at the current warp (`ORBIT_COUNTDOWN_MIN_REAL_SECONDS`). Not reviewed here. Its doc comment sits between `describeOrbit`'s comment and the function, so it takes over that comment. |

Recommendation: merge both, with unit tests added (B01, B02), and the B02 lookup reworked as described.

### 5.1b Assets - merge as their own change (`assets.diff`)

- The docking hardware of 3.1: `src/render/vehicle/parts/dock.ts` (procedural generators `dock.port`, `rcs.quad`,
  `module.service`, `module.hab`), its registration in `src/render/vehicle/parts/index.ts`, and the visual files
  `data/defs/visuals/parts/{atoll-core,avionics-ring-4,dock-port-c,dock-port-h,plover-sm,rcs-quad-220,rcs-quad-440}.json`.
- No flags: it only gives parts that had no model a model; existing presentable craft render unchanged.
- Land it with the defs-hash pin update (new visual files change `defsHash`), a browser check of the Kestrel LF and
  the Atoll, and the bounds-test decision for the petals (3.1).

### 5.2 (b) Footage and test hooks, flag-gated (`footage-hooks.diff`)

Absent flags and calls, behaviour is unchanged: the patches were verified with tsc, unit suites and
`out/trailer/patch-check/report.json`.

| File | Lines | What |
|---|---|---|
| `src/app/settings.ts` | +37 | URL flags `&pilotwarp=0`, `&mapmax=<m>`, `&mapflare=0\|1`, `&chasemax=<m>`, `&fov=<deg>`, documented in the header |
| `src/app/cinema.ts` | new +93 | Applies the flags and `setCinema` to the chase rig, the map rig and the sky's flare switch and gain; `beforeRender(camera)` |
| `src/core/contracts/testApi.ts` | +66 | `TestApi.setCinema?(CinemaOptions): CinemaState`. Fields: `fov`, `chaseMax`, `mapMax`, `flare`, `mapFlare`, `minEv`, `ev`, `flareGain`, `anchor` (`CinemaAnchor`: a ground camera with lat/lon/height, aim, `vesselShare`, tilt, pan). A value sets a field, null resets it, absent leaves it. |
| `src/camera/chaseRig.ts` (other hunks) | +108 -9 | `setCinema`: lens, max distance override, exposure floor and compensation, ground anchor (`anchoredView`) |
| `src/camera/mapRig.ts`, `src/camera/index.ts` | +43 -9, +2 -1 | Map `setCinema`: lens, max distance, exposure; type exports |
| `src/app/game.ts` | +12 -3 | Builds `cinema`, calls `cinema.beforeRender` before `renderer.render`, `Game.setCinema`, pilot `physicsWarp:false` for `&pilotwarp=0` |
| `src/app/pilot.ts` | +7 -3 | `createPilotDriver(defs, sim, options?)` passes `MissionPilotOptions.physicsWarp` |
| `src/app/testHooks.ts` (setCinema hunk) | +2 | `__test.setCinema` |
| `src/render/sky/feature.ts` | +3 -1 | `flareGain` scales the whole flare (read via a cast from `parts`) |
| `tests/unit/app/cinema.test.ts` | new +185 | 10 cases; **3 are stale** (2.7). Add `minEv: null, ev: null, flareGain: 1` to the expected states. |

Recommendation: **keep as test API**, with these changes first:
1. Fix the stale test.
2. Add `flareGain` to the sky parts type instead of the cast.
3. Note that `window.__test` is installed on every page, production included (`src/app/boot.ts:193`), so the URL
   flags are reachable by players. They are presentation-only and single-player today. Before `NetSession` lands,
   decide whether `chasemax`/`mapmax`/`anchor` may stay player-reachable or move behind a test-build check.
4. `&pilotwarp=0` is useful beyond footage: 1x pilot flights for visual QA.

The anchor (ground camera), `minEv`/`ev` (an operator's iris) and `fov` are effectively a photo-mode backend.

### 5.3 (c) Roadmap prototypes, flag-gated (`prototypes.diff`)

| File | Lines | What it proves | What a production version needs |
|---|---|---|---|
| `src/app/footageMp.ts` | new +915 | Loaded only with `&footagemp=1` (dynamic import, `testHooks.ts` hunk 2). `partner()`: another player's ship as a real vessel of the local universe (physics, map, target, cockpit TGT page). `nameplates()`: callsign, craft, range, range rate and dock status in the shell's style, projected per frame from the drawn camera. `approach()`: an RCS station-keeping approach. `mirrors()`: other players' launches replayed from the snapshot, standing on their pads. `cam()`: a free LVLH camera. Dock-ghost workaround (B15). | Real remote craft from `NetSession` near-tier streaming (`src/client/net/near.ts`); nameplates as a HUD feature (flight-hud-multiplayer); map-multiplayer labels (only about half survive the map's declutter); per-pad smoke and ground effects for non-active vessels (B31). Never let `partner()`/`addVessel` exist in a net session. |
| `src/app/footageDock.ts` | new +507 | `placeStation` (a port ARMED and facing ours), `DockRun` (the game's own docking pilot run frame by frame), `placeCraft`, a CW-solve `placeInterceptor` (B17), `ensureFootagePorts` (stand-in port, 3.1). Real capture, soft and hard dock, restitution and crash regimes all ran in the page and headless. | Docking hardware visuals (3.1), the B15/B16 fixes, a docking HUD instrument, and docking view and target keys. |
| `src/render/core/lab/giantPlanet.ts` | new +423 | With `&giants=1` (`src/app/features.ts` +8): ray-traced oblate Jupiter and Saturn with exact depth and motion vectors, cloudTop albedo with band contrast, limb darkening, Saturn's rings (Cassini UVIS optical depth) depth-tested both sides, the planet's shadow on the rings and the rings' shadow on the planet, ring map sampled one mip soft (fixed gap-line flicker). Takes `c48*` and `c49` are clean at 60 Hz. | No haze or limb glow, no ringshine, no zonal motion, no moon shadows; Uranus' rings not drawn; the camera must stay within 4 radii (the far-image disc shows past the poles beyond that). `features.ts` imports it **statically**, so the lab code is in the main bundle even without the flag. It **breaks `startStages.test.ts`** (2.7). Production: a planet-render package (wave 5) registered in `startStages` `SOURCES`, loaded lazily. |
| `src/render/terrain/footageGrade.ts`, `src/render/terrain/feature.ts` | new +37, +2 -1 | With `&marsgrade=1`: a WGSL grade that turns the Viking mosaic's blue-violet darks into dark ochre at equal luminance. The default WGSL is returned unchanged. | Regrade the bake instead (3.4); drop this module. |
| `data/defs/render/mars.surface.json`, `phobos.surface.json` (in `data.diff`) | new 73 each | Copies of `moon.surface.json` (Hapke, lunar regolith material set) with `imagerySaturation` 1, Mars with Hapke `b0` 1.0. Switched in by one `"surface": {"$ref": ...}` line in the body file. The body files are **not** changed in the worktree: `out/trailer/groups/mars-probe-run.sh`, `mars2-run.sh` and `giants-run.sh` swap them in inside the GPU gate and restore HEAD on exit. Mars and Phobos render from orbit with real relief at 60 Hz with no pops. | A Mars material set and BRDF. Hapke gives a flat, cut-off terminator; the Lambert variant is better on the disc but makes canyon walls pure black. A Mars atmosphere. Deeper bake levels. |

Recommendation: do **not** merge the prototypes as product code. Merge them to a `footage/` or `labs/` location only
if the footage toolchain is merged too. Before any merge, fix `startStages.test.ts` and make the giants import
dynamic.

### 5.4 (d) Data files (`data.diff`) - keep out of `main`

25 scenario files, `data/defs/scenarios/trailer-*.json`. All are data-only copies of existing scenarios with a
different `startUt`, orbit or vehicle state:

- Pad, time of day: `trailer-pad-{blue,blue-dawn,golden,night}`, `trailer-pilot-dawn`.
- Menu universe: `trailer-menu-{dawn,morning10,morning14}` (used via `&menuscenario=`).
- Orbit and sunrise: `trailer-orbit-sunrise`, `trailer-planets-dusk`, `trailer-highorbit`.
- Moon: `trailer-odyssey`, `trailer-odyssey-film`, `trailer-lunar-earthrise`.
- Entry and recovery: `trailer-entry-{dawn,day,dusk}`, `trailer-drogues-golden`.
- Rendezvous: `trailer-rendezvous-{sunrise,day,noon}`.
- Docking and collision: `trailer-dock-day`, `trailer-collide-day`.
- Mars: `trailer-mars-orbit`, `trailer-phobos-flyby`.

The two surface files are described in 5.3.

Recommendation: keep them out of `main`. Every scenario changes `defsHash` (2.8), which breaks the net suites'
hash expectation and the compatibility of any client with a running stack. If some are wanted (`trailer-menu-dawn`
is a good QA case for B26, and `trailer-mars-orbit` for B01), commit them deliberately with the hash change and the
net-suite pin updated.

### 5.5 (e) Tooling (`tooling.diff`) - recommend merging as the footage toolchain

| File | Lines | What |
|---|---|---|
| `tools/footage/trailer.mjs` | new +1141 | The shot-list recorder. JSON shots with params, settle (terrain, stream, shaders, atmosphere, exposure calm), setup, camera, timeline and record. One headless Chrome with a persistent profile (warm pipeline cache), a fresh tab per shot, `--rehearse`, `--retake-on-hitch`, per-shot meta, events, stills and contact sheets, ffprobe and black-frame scans. Holds the GPU mutex and keeps the display awake. |
| `tools/footage/trailerCam.js` | new +766 | Page-side recorder (`__trailer.rec`), camera paths (chase, look-at, map and ground keys, eased or splined), rAF stats and a visible DOM cursor. Fix the two defaults in 2.7 when merging. |
| `tools/footage/qa_scan.py` | new +163 | NVDEC frame scan with flags WHITEOUT, GLARE, PUMP, BLACK and HOTSPOT, plus a worst-frame strip. Useful as a renderer regression gate on captured video. |
| `tools/footage/cards.mjs` | new +132 | Title cards and watermark PNGs in the game's own fonts and "Dawn Line" palette. |
| `tools/footage/trailer_edit.py` | new +560 | EDL to finished MP4: frame-exact NVENC pieces, cards, ASS overlays, music cues, sidechain ducking, two-pass loudnorm. It was still being edited by another agent at snapshot time. |
| `tests/net/server/footageBots.test.ts` | new +125 | Five wire-level bot pilots for the shell-lab live shots. **Do not merge as-is.** It sits in a test directory, drops the `defsHash` expect, and waits on files under `out/trailer/groups/` for up to 250 s plus 900 s. Gate it behind an env var (skip unless `FOOTAGE_BOTS=1`) or move it under `tools/footage/`. |

Not in the diff: `tools/footage/record.mjs`, `director.js` and `edit.mjs` are already tracked and unchanged.
`tools/footage/__pycache__/` is git-ignored.

## 6. How to apply

### 6.1 The bundle

The bundle is in `C:\dev\fable-trailer\out\trailer\upstream\`. All diffs are against `54fc4b81`, with LF line ends.

| Patch | Content |
|---|---|
| `all.diff` | `git -C C:\dev\fable-trailer diff`: tracked files only (14 at the last regeneration) |
| `all-with-new.diff` | all.diff plus every untracked file as a new-file patch: the whole worktree change |
| `bugfixes.diff` | 5.1 |
| `footage-hooks.diff` | 5.2 |
| `prototypes.diff` | 5.3, code only |
| `data.diff` | 5.4, plus the two surface files |
| `tooling.diff` | 5.5 |
| `docs.diff` | this file |
| `pending.diff` | anything changed that no rule claims (6.4) |
| `report.json` | manifest (group, file, +/- lines) and the results of every check |
| `make_bundle.py` | regenerates all of the above and re-runs the checks |

### 6.2 Checks run

`make_bundle.py` does the following:

1. Makes a detached worktree of `54fc4b81` in the session scratchpad (`git worktree add --detach`).
2. Runs `git apply --check` for each patch on a clean tree.
3. Applies all groups in order: bugfixes, footage-hooks, prototypes, data, tooling, docs, pending.
4. Compares the result byte for byte with this worktree.
5. Removes the check worktree (`git worktree remove`, then `prune`).

Results at the snapshot, in `report.json`:
- Every patch applies cleanly to `54fc4b81`.
- The sequential result equals the worktree. A few files written by Windows tools differ only in CRLF line ends
  (`report.json` `crlfInWorktreeOnly`: `footageDock.ts`, `footageMp.ts`, `trailer_edit.py` and the in-progress dock
  files). `.gitattributes` `* text=auto eol=lf` normalises them on commit.
- **Against the main repo's uncommitted working tree:** `footage-hooks.diff` does not apply to
  `src/render/sky/feature.ts`. The flare-normaliser work (B06) rewrote the code around the hunk.
  - The hook is one line. Re-apply it by hand in that tree's `f.set([hood, STARBURST.haloAngle, ...], 4)` (about line
    533 there), as `f.set([hood * flareGain, ...], 4)`, with `const flareGain = (parts as { flareGain?: number })
    .flareGain ?? 1;` above it.
  - No other file overlaps with the main tree's uncommitted changes.
- Also checked: `tsc --noEmit` passes. Unit results are in 2.7.

### 6.3 Suggested order

```sh
# from a clean checkout of main at (or rebased onto) 54fc4b81
git apply --check out/trailer/upstream/bugfixes.diff && git apply out/trailer/upstream/bugfixes.diff
# add unit tests for B01/B02 (and rework B02 as in 2.1), commit
git apply out/trailer/upstream/tooling.diff         # after gating footageBots.test.ts and fixing trailerCam defaults
git apply out/trailer/upstream/footage-hooks.diff   # then fix cinema.test.ts and the flareGain type; after B06 lands, re-apply the sky hunk by hand
# prototypes.diff and data.diff: only if wanted (5.3, 5.4); prototypes need startStages SOURCES + a dynamic giants import
```

`prototypes.diff` has no compile dependency on `footage-hooks.diff`. The footage tooling uses both.

### 6.4 Pending, and other agents' in-progress work

At the last regeneration, `pending.diff` held 10 files, all from agents still at work:

- (resolved) `src/ui/hud/hudStyles.ts` now belongs to `bugfixes.diff` with the `describeOrbit` change (B36).
- (resolved) The docking hardware (3.1) is its own group, `assets.diff`: `src/render/vehicle/parts/dock.ts`,
  `src/render/vehicle/parts/index.ts`, and the seven `data/defs/visuals/parts/*.json`. Merge it as its own change, with
  a browser check and the defs-hash pin update.

`src/app/footageMp.ts`, `src/app/footageDock.ts` and `tools/footage/trailer_edit.py` were also being edited during
the snapshot.
- Before applying, regenerate the bundle so it matches the worktree as it then stands, then read `report.json`
  `groups.pending`:

```sh
cd C:/dev/fable-trailer && python out/trailer/upstream/make_bundle.py
```

### 6.5 Evidence index

All paths are under `C:\dev\fable-trailer\out\trailer\` unless noted.

- **Capture reports:** `groups/g1-odyssey.report.json` through `g8-mp.report.json`, `gx-exposure.report.json`,
  `dl-doublelaunch.report.json` and `audit.json`. Run logs: `groups/*.log`.
- **QA:** `qa/`, `groups/*-qa/`.
- **Specs per take:** `shots/<id>.json`, which holds the URL, flags, timings and frame intervals.
- **Footage-flag browser check:** `patch-check/report.json` with its PNGs.
- **Edit plans and reviews:** `edit/editplan_v4.md`, `edit/editplan_3m.md` and `review/`.
- **Session notes** (temporary, may be cleared): the scratchpad `map/*.json` subsystem mapping, `capture.json`,
  `retakes.json`, `flare_mars.json`, `v2round.json`, `v4round.json` and `review5.json` in
  `C:\Users\Shriv\AppData\Local\Temp\claude\s\045870676531\scratchpad\`.
