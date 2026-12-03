# lead-baseline-v2: hand-off

The lead's step before wave 3 of `docs/WORK_PACKAGES_V2.json` (MIGRATION_V2 step 3.0), with the lead's
amendments of 2026-11-11: five other agents were working in the tree, the reference images are deferred to
the visually signed-off tree, the document swap comes last. (The second amendment is superseded by the lead
decision of 2026-11-12: the reference images are recorded before sub-wave 3.2 on the tree as it stands;
section 21.)

It changed no behaviour: the suites give the results they gave before it (section 9). An independent review
followed (six majors, five minors); what it changed is in section 12, and sections 3, 4 and 5 below are
written for the state after it.

## Running log

- 2026-11-11 22:10 start. Tree at 6961d22 plus other agents' uncommitted work. Baseline suites run.
- 22:16 machine crash (third; GPU driver, two WebGPU browser runs). Resumed 22:24; nothing of this step was
  lost. The gate's GPU class is one slot since then (commit 23fdeb7).
- 22:35 mission baseline recorded (02cdfa8); `golden.json` tile hash refreshed (c079c0a).
- 22:50 contracts committed (85a8df4). While they were being written, another agent compiled against the
  uncommitted working tree and listed the v2 events in its table (35eeb0b): see section 2, "How the
  contracts were kept additive".
- 23:00 root configuration, tools, dependencies (37c5329). 23:10 terrain guard (1e69604). 23:20 harness:
  reference-image tooling and the frame clock (870d19e). 23:25 `MilestoneRuleDef.title` (95dac27).
- 23:25 the gate serves waiters in order of arrival (050b2b3): the two GPU specs of this step had been
  overtaken three times by later arrivals. 23:35 the documents swapped, PACKAGE_RULES with the v2 rules
  (1fa34fa, b2b219a). The renames of the swap (`git mv`) were staged for a minute and were carried by another
  agent's commit (7d9c765): the index is shared; rule 10 of PACKAGE_RULES now says how to commit.
- 23:54 the two GPU specs ran (frame clock; reference-image proof on two checkpoints): both green. The
  frame clock was 60 Hz in every case this time, so the cause was still only inferred.
- 2026-11-12 00:31 the display experiment (monitor switched off, then woken): 57.5 Hz off, 60.00 Hz on.
  Request app-integration-8 resolved.

## 1. What wave 3.1 can rely on (short form)

- `npm run typecheck` runs BOTH configurations (`tsconfig.json`, and `tsconfig.node.json` without the DOM
  library for `server/`, `bots/`, `deploy/`, `src/sim`, `src/universe`, `src/session`, `src/terrain`,
  `src/pilot`, `src/net`). `npm run typecheck:paths -- <paths>` does the same for your paths.
- `npx vitest run` collects `src/**`, `tests/unit/**`, `tests/universe/**`, `tests/load/**`, `tools/**`,
  `server/**`, `bots/**` (`*.test.ts`). `npm run test:net` (NET=1) collects `tests/net/**` and refuses to run
  outside a stack. `npx playwright test --project=acceptance` collects `tests/acceptance/**/*.spec.ts`.
- The v2 contracts exist (section 2). Everything new on an existing interface is OPTIONAL until its
  producers exist; section 2 lists what becomes required and when.
- `tests/mission/baseline-v1.json` is the tolerance reference for step 3.1 (section 4).
- The terrain guard is in the unit suite (section 5).
- `tools/dev/boundaries.test.ts` already has the rules for the directories you will create (section 7).
- `npm run stack`, `npm run stack:client`, `/endpoints.json`, `STACK_URL` in globalSetup, the `stack` class
  of the gate, the dependencies (section 6).
- Reference images: the tooling is complete, the set is NOT recorded yet (section 3).

## 2. Contracts (`src/core/contracts`, all additive)

### New files

| File | Exports |
|---|---|
| `session.ts` | `FlightSession` (`defs`, `advance`, `setControls`, `commands`, `snapshot`, `peek`, optional `universe`, `stores`, `planning`), `LocalSession` (adds `scenario`, `ready`, `terrainPending`, `step`, `advanceRails`, `needsIntegration`, `nextEventUt`, `cheatCounter`, `stateHash`, `debug`), `SessionDebug`, `UniverseCommands` (`spawn`, `attach`, `detach`, `subscribe`, `rename`, `abandon`) with `SpawnRequest`, `SpawnSlot`, `SeatResult`, `Subscriptions`, `ClientStores` (`census`, `pads`, `ships`, `assembly`, `roster`, `rules`, `presence`, `feed`, `prompts`, `link`) over `Store<T>`, `PlanningService` (`predictPatches`, `closestApproaches`, `proximityPlot`, `launchWindows`, `describeConic`) with `PlanningKey`, `ClosestApproach`, `ProximityPlot`, `LaunchWindow` |
| `net.ts` | `UniverseRules` + `DEFAULT_UNIVERSE_RULES` + `UNIVERSE_RULE_TIMERS` (below), `TICKS_PER_SECOND`, `TimerBase`, `PadClass`, `LendPolicy`, `TargetRef`, `ClockKind`, `ClockState`, `ClockMember`, `TimeProposal`, `TimeLimit`, `TimeLimitKind`, `TimeOffer`, `TimeView`, `Presence`, `CensusEntry`, `CensusPatch`, `CensusKind`, `Conjunction`, and the view models `LobbySummary`, `PadState`, `ShipRecord`, `ExpiryView`, `AssemblyView`, `AssemblyCraftView`, `RosterEntry`, `FeedEvent`, `Prompt`, `PresenceSummary`, `LinkState`, `CapabilityReport`. NO wire messages: the file ends with a marker line below which `wire-protocol` writes that section in wave 4. No chat flag |
| `vehicle.ts` | `VehicleCapabilities`, `StageCapability`, `PortCapability`, `ReachEntry`, `Issue` |
| `src/core/math/frame.ts` | `FrameRebase`, `FrameEpoch`, `IDENTITY_REBASE`, `rebasePoint`, `rebasePointInPlace`, `rebaseVelocity`, `rebaseVelocityInPlace`, `composeRebase`, `invertRebase`, `rebaseBetween`, `FrameEpochTracker` (`observe(frame)`, `current`, `reset()`); tests in `frame.test.ts` |

`UniverseRules` groups (durations in seconds; the base of every timer is in `UNIVERSE_RULE_TIMERS`, keyed
`group.field`, as `'ticks' | 'upTime' | 'wall'`): `time` (lead cap 250 y, guard band 20 y, advance limits
30 d / 6 y, `physicsWarpMax` 4, launch range 150 km / 100 km, encounter lead 10 s and margin 10 m, target
approach steps 50x at 60 s and 1x at 10 s, ready-check 15 s, one open proposal per clock, 30 s between
proposals, idle 120 s, stop window 0.5 s, round trip 0.25 s, jump arrival 50 m / 30 s, alternative 10 s,
advance retry 300 s, departure look-ahead 30 s and notice 10 s, 16 forecast patches, join cooldowns 60 s /
30 min, resume windows 30 s / 90 s, cohort bucket 5 min, horizon 14 d, offer after 60 s, `lagCap` 0);
`claim` (join distance 1 km + 2 s x closing speed, part factor 2, armed margin 200 m + 2 s, release 10 s,
materialise reach 30 s and clearance 5 m, clearing 15 s / 0.5 m/s^2 / 30 s); `disconnect` (ping 1 s, loss
3 s, solo latch 10 s, shared 0.25 s / 2 s, grace 120 s); `contact` (4 sub-steps, 8 iterations, restitution
0.2 above 0.3 m/s, friction 0.5, speculative fraction 0.25, nascent clearance 5 cm, hypervelocity 250 m/s
and 40 kJ/kg, explosion 150 N s/kg, 12 fragments, 50 kg / 60 s); `docking` (hard dock 3 mm / 0.1 deg /
3 mm/s for 0.5 s, soft clamp 0.5 s, link break 0.2 s, port cooldown 10 s or 1 m, helm request 30 s,
default lend policy, 32 craft and 600 parts per assembly, 64 vessels per island); `terrain` (2 km radar,
50 km / 200 m/s); `pads` (hold 90 s, stay 300 s + 120 s, up-time cap 600 s, disconnect grace 60 s, cleared
above 1,500 m and 1,000 m away, safing 20 s, keep-out 300 / 450 / 600 m, rest recovery 60 s, range safety
below 5 km); `expiry` (14 d, 10 slots, 48 h, 48 h, debris 2 h with 24 per account and 5,000 per SOI, wreck
2 h, lost beyond 100 AU, arcs 24 h, account 90 d, 50,000 objects, pressure from 70 % with floors 24 h and
72 h, sweep 60 s, outage extension above 1 h); `limits` (60 inputs/s, 20 commands/s, 6 Time messages per
10 s); `planning` (worker under 50 ms, `weakClientCpuScore` null until the calibration data of wave 4).
Port geometry and capture envelopes are part data (`DockingPortModuleDef`), not rules.
`sim-core-v2` writes `data/defs/rules/default.json` from `DEFAULT_UNIVERSE_RULES`.

### New fields on existing files (all optional; "tighten" = the lead makes it required)

| File | Added | Required from |
|---|---|---|
| `sim.ts` `SimSnapshot` | `revision?`, `frame?: SnapshotFrame` (`FrameOrigin`, `rebase`), `time?: TimeView` | tighten after 3.2 (World fills them at step 3.5, FakeSession in the sweep) |
| `sim.ts` `VesselSnapshot` | `crafts?: CraftSnapshot[]`, `links?: DockLinkSnapshot[]`, `helm?`, `presence?`, `timeOffset?`, `presentation?`, `revision?` | tighten after 3.2 (`presentation` stays optional) |
| `sim.ts` `PartSnapshot` | `craftId?`, `stageGroup?`, `stageLabel?` | tighten after 3.2 |
| `sim.ts` `Readouts` | `target?: TargetReadout \| null`, `docking?: DockingReadout \| null` | tighten after 3.2 |
| `sim.ts` `NavballMarkers` | `relativePrograde?`, `relativeRetrograde?` | tighten after 3.2 |
| `sim.ts` `Marker` | `otherVesselId?`, `otherBodyId?`, `otherR?`, `relSpeed?`, `onForecast?` | stay optional |
| `sim.ts` events | `SimEventV2` (12 events: `dockCapture`, `docked`, `captureLost`, `undocked`, `collision`, `helmChanged`, `commandResult`, `claimLost`, `proximityWarning`, `padReleased`, `clockChanged`, `rangeClearing`) ARE members of `SimEvent`; `provisional?` on every event; `partDestroyed.cause 'collision'`; `vesselRemoved.reason 'rolledBack' \| 'recovered' \| 'lost' \| 'pressure'`; `CaptureLimit` | - |
| `sim.ts` | `Sim = LocalSession` and `SimDebug = SessionDebug` are now aliases (deprecated) | removed at the tighten after 3.2 |
| `controls.ts` | `CommandResult.pending?`, `.cmdId?`; `InputFrame.context?: InputContext`; 19 optional v2 commands on `PlayerCommands` (`warpTo`, `jump`, `hold`, `link`, `unlink`, `follow`, `meet`, `replyProposal`, `askAdvance`, `armPort`, `undock`, `setControlPoint`, `requestHelm`, `grantHelm`, `releaseHelm`, `setLendPolicy`, `setAdvanceLimit`, `transfer`, `setCrossfeed`); `SAS_TARGET_MODES` | the commands: tighten after step 4.3 |
| `defs.ts` bodies | `KeplerOrbitDef.frame` pole variant, `.rates`, `.meanMotionDegPerDay`; `SunLowPrecisionOrbitDef.inverted`; `AtmosphereDef.floorAltitude`; `BodyDef.shape`, `.surface`, `.rings` (`RingDef`) | stay optional |
| `defs.ts` sites | `PadDef`, `SiteStructureDef`, `LaunchSiteDef.pads?`, `SiteLocationDef.pads?` | `pads`: tighten after 3.2 (written at step 3.6) |
| `defs.ts` parts, vehicles | attach-node `kind`, `rollStepDeg`; `surfaceAttach`, `symmetry`, `collision` (`CollisionShapeDef`), `crossfeed`, `crashTolerance`, `resources[].transferable`; categories `dock`, `habitat`; `command.remote`, `.cockpit`, `.sensorCamera`; `StageAction 'undock'`; `VehicleDef.uses` (`VehicleUseDef`), `.padInterface`; `VehiclePartPlacement.symmetry`; `AssemblyDef` | stay optional |
| `defs.ts` scenarios, library | `ScenarioDef.pad?`; `MilestoneRuleDef.title?` (request flight-ui-5); `DefLibrary.assemblies?`, `.rules?`; `RAILS_WARP_LEVEL_COUNT` | `assemblies`, `rules`: when the loader fills them |
| `simInternal.ts` | `VesselEnvironment.origin?` | stays optional |
| `render.ts` | `QualityProfile`, `QualityLevelName`, `FeatureQualityDecl`, `RenderFeature.quality?`, `Renderer.setQuality?`, `CameraState.exposureHint?`, `.lensShift?`, `VesselPose.presentation?`, `UI_SCRIM_SLOTS`, `UI_SCRIM_BYTES`, `UI_SCRIM_RECTS_KEY` | `setQuality`: wave 4.1 |
| `ui.ts` | `Hud.update(..., stores?)`, `MapView.update(..., census?: MapCensus)`, `MapFilter`, `MapUpdateResult.focus.siteId / .accountId`, `.filter`, `.previewTick`, `SettingsModel`, `MapElementInfo.kind 'census' \| 'site'` | - |
| `testApi.ts` | `sessionKind?`, `net?()`, `stores?()`, `NetProbe`, `StoresDump`; `setPaused` documented as local-only | waves 4.5 / 5.3 |
| `terrain.ts` | `TileSourceSpec` (`fs`, `fetch`, `pack`) | - |

### Deprecated, still filled (the sweep's list)

`SimSnapshot.tick` (use `revision`), `Readouts.targetBodyId` and `Readouts.targetClosestApproach` (use
`Readouts.target`), `LaunchSiteDef.pad`, `.padAzimuthDeg`, `.structures` (use `pads[]`), the `'pause'` button
action (becomes `'flightMenu'`), `Sim`, `SimDebug`, and `createSim` of `src/sim` (use `createSession` of
`src/session` from step 3.5), `QualitySettings` (becomes `QualityProfile` in wave 4.1). The lead removes
them at the tighten step after sub-wave 3.2, once a grep is clean.

### How the contracts were kept additive, and what is therefore still to do

The brief expected "new required snapshot fields with neutral producers in World and FakeSim". That is not
possible additively: snapshots are also built as typed literals by `src/map/testing/syntheticSnapshots.ts`,
`src/sim/vessel/facade.ts`, `src/sim/nav/navball.ts`, `labs/audio/scenes.ts`, `labs/vehicle/labSim.ts`,
`labs/vfx/labSim.ts` and several tests, none of which the lead may edit while their owners work. So every new
field is optional and documented with the value its absence means, and NOTHING was changed in
`src/sim/world` or `src/core/fakes`. Likewise:

| Brief item | State | Who finishes it, when |
|---|---|---|
| Union members with an exhaustive consumer | Declared beside the union, not joined: `SasTargetMode` (tables in `src/input/bindings.ts`, `src/ui/hud/hud.ts`), `NavballModeV2` (`src/camera/chaseRig.ts`), `ButtonActionV2` (`src/input/bindings.ts`), `MarkerKindV2` (`src/map/scene.ts`), `MfdPageV2` (`src/ui/mfd/mfdPainter.ts`), `AudioBusNameV2` (`AudioProbe.buses`, `src/audio`) | The lead joins each at the start of sub-wave 3.2 (the sweep owns those files then and adds the entries); `AudioBusNameV2` before wave 4.1 |
| `ModuleDef 'dockingPort'`, `ModuleState 'dockingPort'` | Declared as `DockingPortModuleDef` (defs.ts) and `DockingPortState` (sim.ts), not joined: `src/sim/vessel/assemble.ts` and `labs/audio/labVehicle.ts` switch over every module type | The lead joins both in the lead step before wave 4.1, with the two switch cases |
| `'ui.scrimRects'` in `SharedResourceMap` | Layout and key name are constants (`UI_SCRIM_*`); the key is not in the map, because `src/render/core/resources.ts` keeps one default per key | The lead adds the key at the start of 3.2 with the core's default |
| `PlayerCommands.setTarget(ref: TargetRef \| null)` | Unchanged (`bodyId`): implementations forward the argument as a body id (`src/core/fakes/fakeSim.ts`, `labs/map-view/main.ts`) | The lead changes the signature at the start of 3.2 with the call sites |
| `SimSnapshot.activeVesselId: string \| null`, `scenario` nullable | Documented on the fields; not changed (about 190 read sites) | Tighten after 3.2, once the sweep's consumers handle a missing vessel |
| `WARP_LEVELS` + 1,000,000x and 10,000,000x, `warpAltitudeLimits` optional | Not changed: `src/sim/bodies/bodySystem.ts` requires one limit per rails level and `earth.json` / `moon.json` list seven, so two more levels alone fail the library load. `RAILS_WARP_LEVEL_COUNT` is exported so no code states a count | The lead, together with `solar-system-sim`'s body-system change (wave 4.1c) |
| `VehicleDef.cameras.cockpit` optional | Documented; not changed (consumers read `.part`) | Tighten after 3.2 |

One event of working in a shared tree: while the contracts were uncommitted, the audio agent compiled against
them and committed the 12 v2 event types into `EVENT_TYPES` of `src/audio/config.ts` (35eeb0b). The v2
events were therefore made members of `SimEvent` at once (the only exhaustive consumer already has them).

### To be signed off by the lead before wave 4 (not written in this step)

- The island API: `src/sim/island/api.ts` (create, step in the two modes, structural operations as data,
  admit / reserve / commit inputs, the island codec), written by `island-core` against ARCHITECTURE 7.
- The navigation signatures the view calls (`src/sim/nav`): relative state of two vessels, LVLH components,
  port alignment (control port against target port), vessel-against-vessel closest approaches; they produce
  `TargetReadout` and `DockingReadout` exactly as typed in `sim.ts`.
- `universe.ts` (`UniverseHost`, record types, `UniverseStorage`, `WallClock`, up-time) is written by
  `universe-directory`; the wire-message section of `net.ts` by `wire-protocol`.

## 3. Reference images (ARCHITECTURE 31.3): tooling complete, recording DEFERRED

By the lead's amendment the set was NOT recorded in step 3.0: the visual close-out still changed pixels in
every rendering package. **Superseded by the lead decision of 2026-11-12 (section 21): the set is recorded
before sub-wave 3.2 on the tree AS IT STANDS, as the regression gate of the presentation sweep; later
changes that are meant to move pixels re-record what they touch with a lead note.**

What exists (`tests/browser/harness.ts`):

```ts
compareToBaseline(page: Page, name: string, opts?: { manifestFile?: string; capture?: Buffer }): Promise<BaselineComparison>
expectBaseline(page, name, opts?): Promise<BaselineComparison>            // throws with the numbers and the files to look at
recordBaseline(page, name, open: (page) => Promise<void>, opts: { manifestFile?: string; note: string })   // the lead's act
captureDeterministic(page: Page, frames = 64, timeoutMs = 180_000): Promise<Buffer>
imageDifference(a: Buffer, b: Buffer): ImageDifference & { diff: Buffer }
readBaselineManifest(store?), tileSnapshot(), describeComparison(c)
```

- Difference measure on 8-bit sRGB, alpha ignored: `meanAbs` = mean over pixels and channels of |a - b|;
  `p999` = 99.9th percentile over pixels of the largest channel difference. One changed row of 720 (0.139 %
  of the pixels) moves `p999`; a faint change everywhere moves `meanAbs`.
- Capture is FRAME-EXACT (review fix E): the page is opened with frozen presentation time
  (`deterministic=1&paused=1` on the labs); when `isIdle()` the harness calls
  `window.__test.renderExact(frames)`, a new optional hook of the contract: the page restarts every temporal
  sequence, renders exactly `frames` frames and holds the last one on screen, and the screenshot is of
  that held frame. `captureDeterministic` refuses a page without the hook. **The render core does not have it
  yet: request `docs/requests/lead-3.md` (open, for the shared-code maintainer and the app) states the exact
  semantics. Until it is in, no reference image can be recorded.** `captureSettled` is the old
  wait-and-shoot, for pictures that are not references.
- Recording: THREE or more fresh loads; the first capture is the reference; tolerance = max(floor, 3 x the
  largest difference between any two loads), floor `{ meanAbs: 0.02, p999: 1 }`. The manifest entry stores
  file, sha256, size, tolerance, that difference, the number of loads, commit, Chrome, adapter, the tile
  sets' content hashes and the lead's note.
- A comparison refuses a reference file whose sha256 is not the manifest's, names tile sets whose content
  hash differs from the recording's and a changed Chrome version or adapter, and on failure writes `out/screens/baselines/<name>.actual.png` and
  `.diff.png` (differences x 8).
- Manifest: `tests/browser/baselines.manifest.json` (tracked): `dir` (`data/baselines`, git-ignored),
  `viewport` 1280 x 720, `floor`, and 25 checkpoints, ALL `pending`: pad-noon, pad-sunset,
  ascent-cloud-deck, ascent-10km, ascent-40km, leo-day, leo-terminator, leo-night, leo-nadir-day,
  leo-nadir-night, translunar-earth, translunar-moon, lunar-terminator-20000km, lunar-terminator-5000km,
  lunar-orbit-low-sun, lunar-touchdown, lunar-surface-cockpit, reentry-peak-heating, parachute-descent,
  splashdown, shoreline, ocean-climb-2m / -200m / -20km / -400km. Eleven have a page (an integration-lab
  query taken from `tests/browser/integration/budget.perf.spec.ts`); fourteen have `page: null`: the lead
  frames them when recording (camera parameters of `labs/integration/main.ts`). (As of step 3.0. Since
  section 21: 33 checkpoints, every one framed, a checkpoint being its page plus setup steps.)
- Specs: `tests/browser/shell/baselines.record.spec.ts` (record with `BASELINE_RECORD="<signed note>"`,
  optional `BASELINE_ONLY=a,b`; without it: every recorded checkpoint is captured again and must compare
  clean); `tests/browser/shell/baseline-tooling.spec.ts` (the difference measure on synthetic images, always;
  the browser proof with `BASELINE_TOOLING_PROOF=1`).

Proof on two checkpoints WITH THE OLD CAPTURE (wait about 64 frames, then a screenshot; two loads), which
is what showed that capture to be inadequate (2026-11-11 23:55, RTX 5090, Chrome 157, on a PROOF manifest under
`out/qa/baseline-proof/`, not the tracked one; the captures were looked at):

| Checkpoint | Two recordings differ by | Tolerance (3 x, at least the floor) | Third capture | One pixel row changed by 48 levels |
|---|---|---|---|---|
| leo-day | mean 0.12825, p99.9 7, max 95, 18.3 % of pixels | mean 0.38475, p99.9 21 | mean 0.1140, p99.9 6: clean | p99.9 48: caught |
| translunar-earth | mean 0.00247, p99.9 0, max 112, 0.05 % of pixels | mean 0.02 and p99.9 1 (the floor) | mean 0.0024, p99.9 0: clean | p99.9 48, mean 0.0246: caught |

A reference file that is not the recorded one (sha256) is refused. `leo-day` differed in 18 % of its pixels
between two loads (the specular highlights of the vehicle, fine cloud and surface detail: whatever integrates
over frames was at another phase), and a tolerance of 21 levels at the 99.9th percentile would let a
130 x 130 pixel patch change by 21 levels and pass. That is why the capture is now frame-exact and the
tolerance comes from three loads. The proof has to be repeated with the lead once `renderExact` exists
(the command below); the acceptance is that the three loads of each checkpoint differ by no more than the
floor.

Commands:

```
BASELINE_RECORD="lead, <date>, <why>" node tools/dev/heavy.mjs --class=gpu -- npx playwright test tests/browser/shell/baselines.record.spec.ts --project=functional
node tools/dev/heavy.mjs --class=gpu -- npx playwright test tests/browser/shell/baselines.record.spec.ts --project=functional     # self-check of what is recorded
BASELINE_TOOLING_PROOF=1 node tools/dev/heavy.mjs --class=gpu -- npx playwright test tests/browser/shell/baseline-tooling.spec.ts --project=functional
```

The summed GPU budget table was not re-measured (amendment 2). The baseline is the latest measured table in
`docs/handoff/core-support.md` ("summed GPU budget", `tests/browser/integration/budget.perf.spec.ts`, written
to `out/core-support/budget.md`) and the browser mission's per-phase table in
`docs/handoff/app-integration-v1.md` ("Browser mission": GPU within 11 ms in every phase, worst window 8.4 ms
at lift-off, 2560 x 1440).

## 4. Mission baseline

- `tests/mission/baseline-v1.json` (format 2), the record of the v1 code on the v1 clock: state hash
  **3f3a131cdd88eba7**, 593,636 steps, 65,725 rails advances, 214,135 control ticks, 680,497.16 s of
  simulation, start 938240818.839663, tiles earth `ab20fdfc579d4015` / moon `597c5d666b132450`, Node v24.16.0;
  splashdown in "Central Pacific" at 15.337 deg N, -141.53 deg E.
- Per milestone (17: LIFTOFF ... SPLASHDOWN): `ut`, `captureUt`, `captureOffset` (how long after the event
  the state was taken: 0 for twelve, 1/60 to 1/40 s for MAX_Q, FAIRING_JETTISON, LUNAR_LIFTOFF,
  ENTRY_INTERFACE and SPLASHDOWN), MET, vessel, SOI body, situation, BCI position and velocity, classical
  elements, apoapsis and periapsis altitude, sub-point, altitude, speeds, mass, and the milestone's `data`.
- **It is not compared by a fixed tolerance** (review fix A; the 1e-6 / 50 m / 1 s of the first version is
  gone). The scripted pilot decides at 30 Hz, so a flight is a chaotic function of its start instant:
  sim-core-v2 measured that a 2 ms start shift of the unmodified v1 code moves EARTH_ORBIT by 4.8e-5 in da/a,
  TLI by 1.6e-3, the lunar touchdown by 47 s and the splashdown by 15 s, while the unshifted code reproduces
  the record bit for bit. Two comparisons (`tools/dev/mission-baseline.ts`, tested in
  `mission-baseline.test.ts`):
  - **EXACT**, for a step that must not change behaviour and starts at the bit-identical instant: every
    milestone's event time, capture time and state equal. It says at which milestone a difference starts.
  - **ENVELOPE**, for a step that legitimately moves time (the tick grid, later the session switch): per
    milestone, the difference from the baseline in event mission time and in da/a must be within twice the
    largest such difference among the control flights (the reference code with shifted starts only, recorded
    by the step's owner in a controls file), with floors of one control tick (1/30 s) and 1e-12; and the
    mission gates must pass.
  - In both: angles as wrapped absolute differences, `nu` never compared, the capture offset stated.
- Commands (the first two fly nothing):

```
npx tsx tools/dev/record-mission-baseline.ts --exact <record.json>
npx tsx tools/dev/record-mission-baseline.ts --envelope <record.json> --controls <controls.json>
node tools/dev/heavy.mjs --class=cpu -- npx tsx tools/dev/record-mission-baseline.ts --check                    # fly, EXACT against the baseline
node tools/dev/heavy.mjs --class=cpu -- npx tsx tools/dev/record-mission-baseline.ts --out <file> [--label x]   # fly, write a record
```

  `captureMilestones(label)` of that tool gives an owner the same record from its own `fly()` set-up (control
  flights with shifted starts); a controls file is `{ "controls": [ <record>, ... ] }`. Only the lead rewrites
  the baseline (`--record-baseline`). The format-2 file was derived from the first recording; nothing was
  re-flown for it.
- `tests/mission/golden.json`: its `tiles.moon` was stale (`d250015b4e1a23f8`): the Moon's albedo layer was
  re-baked on 2026-11-11 15:14 (request sky-lighting-6; 131,072 albedo tiles, no height tile), which changed
  the manifest's content hash and made the determinism test stop before comparing the state hash. The
  re-flown hash and step count were identical, so only that field was updated (c079c0a).

## 5. Terrain guard (`tests/unit/terrain-core/terrain-guard.*`)

- `terrain-guard.heights.json` holds THE DIRECTIONS THEMSELVES (bit patterns) and the heights there, per
  body, in groups: `uniform` (1,200 points over the sphere) and one group per named place (800 points in
  discs of 200 km, 20 km, 2 km and 200 m): today `site:ka-lae-lc1` on Earth and the landing target on the
  Moon, 2,000 points per body. A group is seeded from a hash of `<bodyId>:<group key>`, never from an index
  into the library. The test samples the stored directions, three ways (collision surface, band limits 25 m
  and 1,000 m), bit for bit. So thirty more bodies, a second site, the site's rename or a new scenario move
  no point (review fix B: the first version re-derived the directions from the library and would have been
  re-dealt by the Madrakah site).
- A new place is APPENDED as a group (`--add-place`); every existing point keeps its index, direction and
  height. A changed height is reported with its point, group, latitude and longitude, so a step that adds
  flatten discs can assert that only points inside the new discs changed (`heightDifferences`, `distanceTo`).
- `terrain-guard.tiles.json`: every tile directory (earth 8,380 directories, 697,349 files, 10.30 GB; moon
  2,344, 164,877, 3.39 GB): file count, name hash and bytes; and the content hash.
- Commands:

```
node tools/dev/heavy.mjs --class=cpu  -- npx vitest run tests/unit/terrain-core/terrain-guard.test.ts                        # 29 s: heights; every directory's count, names and bytes (by stat)
TERRAIN_GUARD_FULL=1 node tools/dev/heavy.mjs --class=bake -- npx vitest run tests/unit/terrain-core/terrain-guard.test.ts   # about a minute: also the content of every file
node tools/dev/heavy.mjs --class=cpu  -- npx tsx tests/unit/terrain-core/terrain-guard.record.ts --add-place <bodyId> <key> <latDeg> <lonDeg>   # the lead only
node tools/dev/heavy.mjs --class=cpu  -- npx tsx tests/unit/terrain-core/terrain-guard.record.ts --resample                  # the lead only: keep the directions, sample again
node tools/dev/heavy.mjs --class=bake -- npx tsx tests/unit/terrain-core/terrain-guard.record.ts --tiles                     # the lead only
```

- A bake that ADDS tiles to an existing tile set (`site-bake`: the Madrakah region into `earth`) makes the
  directories it adds to differ; the package states which, and the lead re-records the summaries after
  checking that no other directory changed, and appends the new site's group. New pads change the heights
  inside their flatten discs: the lead resamples after checking that only those points changed.

## 6. Root configuration

| Item | State |
|---|---|
| `vitest.config.ts` | Suites by switch: default (unit: `src`, `tests/unit`, `tests/universe`, `tests/load`, `tools`, `server`, `bots`), `MISSION=1` (`tests/mission`), `NET=1` (`tests/net`, timeout 600 s) |
| `playwright.config.ts` | Project `acceptance` (`testDir: tests/acceptance`, 60 min per test); `functional`, `perf`, `mission` unchanged |
| `tests/browser/globalSetup.ts` | `STACK_URL` set: no server is started, `E2E_BASE_URL = STACK_URL` for every project of the run. Without it: as before |
| `tsconfig.node.json` | No DOM library; `@webgpu/types` stays visible because the contracts name GPU object types |
| `package.json` scripts | `typecheck` (both configurations), `test:net`, `e2e:acceptance`, `stack`, `stack:client`, `build:ci`, `check:stubs`; `check` gains `check:stubs` |
| `npm run stack` | `tools/dev/stack.mjs`: runs `node tools/dev/heavy.mjs --class=stack -- node deploy/local/stack.mjs <args>`; `status` and `down` go to the launcher directly (no slot). Until `deploy/local/stack.mjs` exists (platform-delivery) it prints that and exits 3 |
| `npm run stack:client` | `tools/dev/build-client.mjs --target=stack` under `--class=cpu`: `vite.config.ts` unchanged, output `data/stack/client/<source hash>/` with a completion marker; a second run with unchanged sources is a no-op; the two most recent builds are kept. Measured: 0.6 s, 278 files, 146 MB (139 MB of it `public/assets`); second run `built: false`; `dist/` untouched |
| `npm run build:ci` | Typecheck, then the same build into `out/ci/client/` (CI only) |
| `/endpoints.json` | `tools/dev/stackEndpointsPlugin.ts` in `vite.config.ts` (dev and preview): the file named by `STACK_ENDPOINTS`, re-read per request, `no-store`; 404 with no body without it |
| `.gitignore` | `data/packs/`, `data/baselines/`, `data/stack/` |
| Dependencies | `pg ^8.23.1`, `@aws-sdk/client-s3 ^3.1167.0`, `@aws-sdk/s3-request-presigner ^3.1167.0` (dependencies); `embedded-postgres 18.6.0-beta.19` exact (PostgreSQL 18.6; every release of that package carries a `beta` tag) and `@types/pg ^8.23.1` (devDependencies). 45 packages added; `@embedded-postgres/windows-x64` is 108 MB |
| `tools/dev/typecheck-paths.mjs` | Runs both configurations |
| `tools/dev/rootConfig.test.ts` | Unit tests of the above (plugin, globalSetup, includes, projects, scripts, ignore entries) |

## 7. Guards and how to run them

| Guard | Command |
|---|---|
| Boundaries (import and determinism rules, every new rule proven on a planted violation: 62 tests) | `npx vitest run tools/dev/boundaries.test.ts` |
| Stub scan (TODO, FIXME, stub, placeholder; allow-list `tools/dev/check-stubs.allow.json`) | `node tools/dev/check-stubs.mjs` (`--list` shows what is allowed and why) |
| Secrets | `node tools/dev/check-secrets.mjs` |
| Terrain guard | section 5 |
| Mission baseline | section 4 |
| Reference images | section 3 (after the lead has recorded them) |
| Root configuration | `npx vitest run tools/dev/rootConfig.test.ts` |
| Frame clock of the harness | `node tools/dev/heavy.mjs --class=gpu -- npx playwright test tests/browser/shell/frame-clock.perf.spec.ts --project=perf` |

Boundary rules added: `src/universe` (imports `src/core`, `src/sim`), `src/session` (`src/core`, `src/sim`,
`src/universe`), `src/net` (`src/core`), `src/client` (`src/core`, `src/sim`, `src/net`; never
`src/universe`, `src/session`, `server/`), `src/shell` (`src/core`, `src/render/core`,
`src/sim/vessel/public`), `src/bench` (`src/core`, `src/render/core`), `src/gate` (nothing outside itself,
no package), `server/` (`src/core`, `src/sim`, `src/terrain`, `src/universe`, `src/net`; never the client,
the presentation, `bots/` or `deploy/`), `bots/` (never `src/render`, `src/ui`, `src/map`, `src/shell`,
`src/audio`, `server/`, `deploy/`), `src/sim` never `src/universe`, `src/session`, `src/client`; the client
bundle walk from `src/app/main.ts` over imports and worker entries (no `server/`, no `bots/`,
`src/universe` only behind `src/session`); headless list extended to `src/universe` and `src/session`, with
sockets, `fetch` and storage banned there (the tile I/O modules of `src/terrain` may `fetch` and use
`navigator.storage`); `pg`, `ws`, `embedded-postgres` and `@aws-sdk/*` only in `server/` and `bots/`.

The gate: `--class=stack`, ONE slot, no override; held by the wrapped launcher for the stack's whole life; a
second launcher waits (measured: first held 7.0 s, second started 7.75 s after it was issued); a dead
holder's slot is reclaimed; `--status` shows the holder. GPU stays at ONE slot.

## 8. Request app-integration-8 (the 57.5 Hz clock)

Resolved. Cause, fix and numbers are in `docs/requests/app-integration-8.md` ("Resolution") and
`docs/research/webgpu-harness.md` (section 3a). In short: while the monitor sleeps, Chrome on Windows paces
frames with a 17 ms sleep instead of the vertical blank, so every page runs at about 57.5 Hz, headless or
headed, at any size, whatever it draws. Measured on bare pages: display off 17.3-17.4 ms p50, 18.0 p95
(57.4-57.5 Hz); display on 16.70 p50, 16.80 p95 (60.00 Hz); the experiment switches the monitor off and on
and reads the display state back. `withGpuLock` now keeps the display awake (`keepDisplayAwake`);
`measureHarnessClock(page)` and `expectNominalClock(clock)` let a spec judge pacing only on a 60 Hz clock.
No budget was changed and no Chrome flag is involved. Still to do by app-integration: call the two helpers in
the mission and app perf specs (their rAF columns of 2026-11-11 were taken on the sleep-paced clock).

A side effect to know: a perf run now wakes the monitor and keeps it on while it measures.

## 9. Suites before and after

| Suite | Before (22:10) | After |
|---|---|---|
| `npm run typecheck` | passes (one configuration) | passes (two configurations) |
| Unit (`npx vitest run`) | 104 files, 1109 tests: 1107 pass, 2 fail | 113 files, 1263 tests: 1262 pass, 1 fail (the same `realData` pad test); 58 s |
| Headless mission (`npm run test:mission`) | 31 tests: 30 pass, 1 fail (stale tile hash in `golden.json`); state hash 3f3a131cdd88eba7 | 31 tests, all pass; state hash 3f3a131cdd88eba7, 593,636 steps (unchanged); 68 s |
| Browser, `tests/browser/shell` frame clock (perf: awake against as found, the helper, the display experiment) and reference-image tooling (functional) | - | 3 + 7 tests pass |

The unit suite grew by the tests of this step (boundaries 62, root configuration 11, rules 4, frame 9, terrain
guard 4) and by other agents' new tests. The whole functional browser project was not run (section 10).

The two unit failures before this step: `tests/unit/flight-ui/displays.test.ts` (the flight-ui agent's work
in progress at that minute; fixed by its commit 2bd0a88) and `tests/unit/terrain-core/realData.test.ts >
launch-site pads are flat within 5 cm over flatRadius` (worst 2.67 m: the site has a pad shape since request
terrain-render-6, exactly flat only inside the core and the slab areas, and the test still asserts the whole
disc; the terrain owner's to bring in line).

## 10. Not done, and why

- **Reference images and the GPU budget table re-run**: deferred by the lead's amendment (section 3).
- **`.wslconfig`**: NOT written. The session's permission system refused the action (writing
  `%UserProfile%\.wslconfig` and `wsl --shutdown`), and that refusal was not worked around. State found:
  WSL 2.7.3, distributions `Ubuntu` and `docker-desktop` both stopped, no `.wslconfig`, no Docker process.
  The user writes it (the agents do not). It is needed in sub-wave 3.1 already: `platform-delivery` has a
  docker compose suite (the pinned-image form of the local stack) and has been told not to start Docker
  until the user has written the file; everything else of waves 3 and 4 runs on the host stack without
  Docker. File content:

  ```
  [wsl2]
  memory=6GB
  processors=8
  swap=2GB

  [experimental]
  autoMemoryReclaim=dropCache
  ```

  then `wsl --shutdown`. It applies to every WSL 2 distribution of the account. OPEN_QUESTIONS, "Small
  things", says the same.
- **Contract items that could not be additive**: the table in section 2.
- **Functional browser project, whole**: not run (one GPU slot shared by six agents; the amendment limits
  this step's browser work to the frame clock and the two-checkpoint proof).
- **History of the swap**: the three renames are in commit 7d9c765 (another agent's, see the log), the
  content in 1fa34fa. The tree is as intended; nothing was amended.

## 11. Notes for the lead

- Other agents compile against the working tree, not the last commit. A contract edit is visible to them the
  moment it is saved, and they adapt to it at once (35eeb0b). Make contract changes in one save and commit
  them within minutes; never leave `src/core/contracts` in an intermediate state.
- With one GPU slot, a queued browser run waited 40 minutes at one point. The gate now keeps the order of
  arrival; the wait is still the sum of the runs ahead.
- `tests/unit/terrain-core/realData.test.ts > launch-site pads are flat within 5 cm over flatRadius` has been
  red since the pad shape of request terrain-render-6; it needs its owner (the test should assert the core
  and the slab areas, or the shape's relief share).

## 12. Review fixes (2026-11-12)

An independent reviewer found behaviour unchanged and the contracts and configuration complete, with six
majors and five minors. All were addressed; nothing was re-flown and nothing was recorded in a browser.

| # | Finding | What was done | Commit |
|---|---|---|---|
| A | One blanket tolerance in `baseline-v1.json` could not fit the milestones; then, from sim-core-v2's measurements, no tolerance can (a 2 ms start shift moves the flight) | The record is compared EXACT or by ENVELOPE (section 4); the file is format 2 with per-milestone `captureOffset` and no tolerance; `tools/dev/mission-baseline.ts` with 14 tests; MIGRATION_V2 principle 3, step 3.1 and section 8 describe the modes and sim-core-v2's same-start reference `tests/mission/reference-v1-aligned.json` | 431930f |
| B | The terrain guard's directions depended on the library (body index, the list of places) | Directions stored in the heights file, grouped, seeded by name; new places append; the present guard was confirmed green on the working tree first, then re-recorded; the every-commit form also compares bytes by stat (section 5) | cde7b30 |
| C | A gate slot read free while the wrapped command lived after its wrapper was killed | The slot file records the command's pid; a `node ...` command is started without a shell; when both pids are dead a waiter looks once at the process table for live processes they started (orphans) and the slot stays held until those are gone (`--status`: HELD BY ORPHANS); on a signal the wrapper kills the command's tree (`taskkill /T /F`). Measured: a killed wrapper takes its direct child with it, but `npx tsx script` behind it ran to its end, and so did a detached process; both now hold the slot. **For platform-delivery:** a process orphaned twice is not seen, so `deploy/local/stack.mjs` takes its own exclusive lock under `data/stack` as well | d01a8cc |
| D | Holes in `boundaries.test.ts` | No Node builtin in the headless directories or `src/net` except `src/terrain/fs*.ts` (a `*.node.ts` name is no excuse there); Node networking and threads nowhere outside `server/` and `bots/`; the headless ban gains `crypto.*`, `process.*`, `setImmediate`, `queueMicrotask`, `new Worker`, bare `Date(`; template-literal dynamic imports are imports and template interpolations are scanned; each proven on a planted violation (93 tests) | 2da43e5 |
| E | The reference capture was not frame-exact (18 % of leo-day's pixels differed between loads) | `TestApi.renderExact?(frames)` in the contract; `captureDeterministic` uses it and refuses a page without it; three or more loads; a comparison reports a changed Chrome or adapter. The render-core side is request `lead-3` (open). Nothing recorded; to be proven with the lead | 04a8231 |
| F | `.wslconfig` | Not written and not to be written by an agent; hand-off, STATUS and OPEN_QUESTIONS now say that `platform-delivery` (3.1) needs the Docker VM cap for its compose suite and does not start Docker until the user has written the file | a928b4c |
| 7 | Stub scan missed identifiers, lower-case comments, vitest's name, render sections | Identifier words (camelCase, snake_case); TODO / FIXME in any case inside comments; standing allow-list entries for `stubGlobal` / `stubEnv` and `data/defs/render` (Earth and Moon excepted) | 340ebbe |
| 8 | `build-client.mjs` could expose a half-written build, race, or prune a served build | Builds into `<hash>.tmp-<pid>` and renames; a lock per output (two callers at once: one build); a build with a live `data/stack/client/<hash>.use-<pid>` file beside it is never pruned (**the launcher writes that file before serving a build**) | 340ebbe |
| 9 | `FrameEpochTracker` mis-rebased a holder that skipped a snapshot | `SnapshotFrame.previous`: the origins of the last `FRAME_HISTORY_EPOCHS` (8) epochs in the current frame, in every snapshot; the tracker rebases from the epoch its consumer last observed and tells a holder older than the history to reset. **The producer of `frame` (sim-core-v2, step 3.5; later the view builders) fills `previous`** | a44b849 |
| 10 | Contract nits | `launchWindows` / `describeConic` take the target revision; `ClockState.untilTick`, `CensusEntry.horizonTick` / `.limitTick` are `number \| null` (no Infinity in JSON types; tested); `limits.subscriptionsPerSecond` 5 and `limits.accountsPerAddressPerHour` 10 (**the lead's choice**: section 26 gives no number), `contact.defaultCrashTolerance` 6 m/s; a test holds `data/defs/rules/default.json` equal to the defaults once it exists; `MarkerKindV2` comment; `SettingsModel.audio.buses` covers the v2 buses | 423a106 |
| 11 | The deferred joins lived only in this hand-off | Rows in MIGRATION_V2's lead-steps table (before 3.2, after 3.2, before 4.1, with 4.1c, after 4.3) and a LEAD NOTE in twelve briefs of WORK_PACKAGES_V2.json | 6f75c04 |

Rejected: nothing. Two findings were answered differently from the letter of the review, on evidence:
A (the coordinator's correction replaced tolerance classes by the two modes), and C (the command's pid alone
does not cover the reproduced case: through the shell that pid is `cmd.exe`, which dies with the wrapper
while the command lives, so the orphan search was added).

Suites after the fixes (2026-11-12 01:50, sub-wave 3.1 running in the tree with uncommitted work):

| Suite | Result |
|---|---|
| `npm run typecheck` (both configurations) | No error in the lead's paths or caused by a contract change. 9 errors, all in `tests/unit/bodies/*.test.ts` (untracked work in progress of `bodies-ephemeris`) |
| Unit (`npx vitest run`) | 131 files, 1424 tests: 1404 pass, 10 skipped, 10 fail in 6 files, all other packages' work in progress (`tests/unit/bodies` 2 files that do not compile + 3 tests, `tests/unit/planet-bake` 1, `tests/unit/site-bake` 5, `tests/unit/terrain-render/selection.test.ts` 1). The lead's suites pass: boundaries 93, root configuration 12, mission record 14, frame 14, rules 6, terrain guard 6 |
| Headless mission | NOT flown again: the tree holds sim-core-v2's uncommitted tick-grid work and the instruction was to derive from the existing records. `npx tsx tools/dev/record-mission-baseline.ts --exact tests/mission/baseline-v1.json` (no flight): all 17 milestones equal, state hash 3f3a131cdd88eba7 |
| Browser | None run (one GPU slot; nothing of the fixes needed one). The frame-exact proof waits for request lead-3 |
| `node tools/dev/check-stubs.mjs`, `check-secrets.mjs` | OK (20 allowed uses); OK |

## 13. Contract-owner work after the independent review of sim-core-v2 (2026-11-12, 03:45-04:00)

The lead's decisions on that review, as far as they are in the lead's paths. sim-core-v2 implements its side
and fills the new fields; nothing here touched its paths.

| # | Item | What was done | Commit |
|---|---|---|---|
| 1a | The cockpit of a craft | `CraftSnapshot.cockpit?: CraftCockpit \| null` with `CraftCockpit { id: string \| null; cameraSeat: string \| null; sensorMount: { pos; lookDir; upDir } \| null }` (part frame, the def's tuples): the three fields of sim-core-v2's `CommandRuntime`. null = no command part; absent = not produced yet. Required at the tighten step | 537da5f |
| 1b | Pad limits as rules data | `PadClassLimits { maxLiftoffMass; maxDiameter }`, `UniverseRules.pads.classLimits?: Record<PadClass, PadClassLimits>`, `DEFAULT_PAD_CLASS_LIMITS` (PROVISIONAL: heavy 3,000,000 kg / 9.5 m = LC-1's numbers, medium 700,000 / 7, light 70,000 / 2.5 from the research's sheets rounded up); `PadDef.maxLiftoffMass?` / `maxDiameter?` are optional overrides; "no Infinity" stated on both | 537da5f |
| 1c | `advanceRails` | The comment says where it lands: the first tick at or after the target, or at or after the next event when that comes earlier; never between two ticks | 537da5f |
| 1d | Id rules | Header of `sim.ts` ("Ids"), `CraftSnapshot.id`, `PartSnapshot.instanceId`, `VehiclePartPlacement.id`: craft ids are universe-unique; craft ids and instance ids contain neither '/' nor '~'. `SimEvent`: event part ids have two forms until the tighten step after 3.2, then the part key in one form | 537da5f |
| 2 | ENVELOPE | Fails on a body or situation mismatch at a milestone; e and i judged like the event time and da/a (floors 1e-12; twice the controls' spread); every reason named; a control that is about another body there leaves the milestone without an envelope ("controls file unusable"). The header states what each check can and cannot catch with the reviewer's numbers. 16 tests | 7bfbcd5 |
| 3 | ARCHITECTURE, MIGRATION_V2 | Tick-pure state (3, 5.2, 7.2's codec list: no clock base); craft identity (3 with the id table, 7.2, 7.5); pad class limits (9.3); rules files as overrides (12). MIGRATION: principle 3 (the envelope and what each check catches), principles 4 and 5 (one more re-record by lead authorisation: the golden is re-baselined five times in all), lead-steps rows "during sub-wave 3.1" and "with fleet-data", "after 3.2" (event part ids in one form, `CraftSnapshot.cockpit` required), section 4, section 8 (the pins). Request sim-core-v2-3 answered | b1a5f42 |
| 4 | Briefs | LEAD NOTE (after the independent review of sim-core-v2) in `island-core` (tick-pure state, no clock base, the pinned files), `contact-docking` (craft identity, the crew flag), `fleet-data` (the corpus path, the pad class limits, the id characters) | 5f18684 |

**Decisions taken here, and why.**

- **`classLimits` is optional and its defaults are a constant beside `DEFAULT_UNIVERSE_RULES`, not yet a
  field of it.** `validateRules` (src/core/defs/loader.ts, sim-core-v2's) holds every rules file to exactly
  the fields of the default document, so adding a field to that document fails the load of the whole
  library, for every agent and for the dev server, until the three files state it; those files are not the
  lead's. A reader takes `rules.pads.classLimits ?? DEFAULT_PAD_CLASS_LIMITS`. **Open lead step** (MIGRATION_V2,
  "during sub-wave 3.1"): once sim-core-v2's loader reads rules files as overrides of the default, move the
  constant into `DEFAULT_UNIVERSE_RULES.pads.classLimits` and make the field required; one commit,
  `net.test.ts` already holds the two equal. At 04:00 the loader was still the strict one.
- `net.test.ts`: the comparison of `data/defs/rules/default.json` with the default document is now "whatever
  the file states equals the default and is a field of `UniverseRules`", which holds for the full file of
  step 3.6 and for the override form.
- The envelope's floors for e and i are 1e-12, as for da/a. Checked on data, not assumed: no control flight
  has a body or situation mismatch at any milestone, and the present code (flown ONCE through the gate with
  `--out` into the scratchpad, about a minute; state hash 7da3ffe86c85228d = the golden) is inside at all 17
  milestones under the stricter comparison, so `tests/mission/full-mission.test.ts` ("envelope") still passes.
  Nothing was recorded or re-recorded.
- `tests/mission/baseline-v1.json` was NOT touched: its embedded `compare.envelope` text predates the e and
  i check (the field is documentation; the code is the authority). The file may be among the pinned ones.
- ARCHITECTURE and MIGRATION record the two decisions **as decided**: docs/handoff/sim-core-v2.md still
  carried the superseded note ("the clock base is state") when this was written. The form of a departing
  piece's new craft id and of its lineage record are not stated anywhere yet; the architecture names the
  hand-off as their source and its 7.2 sketch has a comment line, not a field.

**Open after this round.**

- `tools/dev/guard-pins.test.ts` had not landed at 04:00: **not reviewed.** When it lands: it is in the
  lead's path by the lead's authorisation; check that it pins by content hash, that a missing file fails,
  that it lists what MIGRATION_V2 names, and that `tools/dev/boundaries.test.ts` and the stub scan accept it.
- The wording of ARCHITECTURE 3 / 7.2 (craft identity: id form, lineage record, "command root") and of the
  tick-pure rule is to be aligned with sim-core-v2's hand-off once it is updated.
- **The corpus path.** The instruction and fleet-data's brief say `tests/unit/sim-vessel/corpus`; the tree
  has `tests/unit/sim-vessel/codec-corpus` (sim-core-v2, step 3.4). The note in fleet-data's brief names the
  former as the one path and tells the package what to do if it still finds the latter. If the decision
  was the other way round (the brief's path is wrong), that note needs one sentence changed.
- `CraftSnapshot` has no lineage field: not asked for; the presentation does not need it today.
- `src/core/fakes/fakeSim.ts`: its `advanceRails` lands on the float instant, not on a tick (not the lead's
  path; for whoever writes `FakeSession`'s conformance tests in sub-wave 3.2).
- sim-core-v2's side of 1b: `checkPad` still requires both pad limits and `singlePadOf` still writes
  `Infinity` in memory.

Suites (03:50, sim-core-v2 not yet at work in the tree): `npm run typecheck` (both configurations) clean on
the whole tree after each contract change; `src/core/contracts`, `src/core/defs/loader.test.ts`,
`tools/dev/boundaries.test.ts` 120 tests pass; mission record 16, root configuration 12 pass;
`check-secrets` OK. No browser run.

## 14. Second round after the review of sim-core-v2 (2026-11-12, 04:45-05:10)

sim-core-v2 finished its review fixes (972c8f8, ac2fb78, a643a8f, 6a08c06, 38cdfce, f757dc9; golden
`b8221b0fd316207e`). This round aligns the lead's paths with what it built and closes what section 13
left open.

| Item | What was done | Commit |
|---|---|---|
| `CraftSnapshot.parent` (request sim-core-v2-4) | `parent?: string \| null`: the craft this one separated from, null for a launched craft. Filled by `craftSnapshots` (`parent: c.parent`). Test `tests/unit/sim-vessel/craftParent.test.ts` (2). Request resolved | f134f8d |
| `pads.classLimits` | Required, and a field of `DEFAULT_UNIVERSE_RULES` (the override loader landed). `DEFAULT_PAD_CLASS_LIMITS` stays as the name of the same values for `padLimitsOf(pad)` without a rules document; `net.test.ts` holds the two equal and separate objects | f134f8d |
| Id rules in the contract | Header of `sim.ts`: three composing characters ('/', '.', '~'), the forms as built (piece craft `<parent>.<root part>`; vessel of a piece `<launched craft>~<root part>`, not its craft id), and "a consumer never takes an id apart". `CraftSnapshot.id`, `PartSnapshot.instanceId`, `VehiclePartPlacement.id` | f134f8d |
| `tools/dev/guard-pins.test.ts` reviewed | 27 pins checked against the COMMITTED blobs (not only the working copy): all equal, no CR in a committed text file. Text hashed with LF endings and `.gitattributes` sets `* text=auto eol=lf`, `*.bin binary`, so a pin is the same on every checkout. A missing file fails; a corpus blob without a pin fails; the three named files and the six fixtures must be pinned. Added: the pin of `tests/mission/baseline-v1.json` (the ENVELOPE's reference) and a paragraph on what is not pinned and why (`golden.json`, the terrain guard's files). Accepted by the boundary test and the stub scan | c415b7d |
| ARCHITECTURE | The two corrections (a piece's VESSEL id keeps its derived form; the lineage is the parent craft id, no tick) with the id table rewritten as built; the alphabet; the tick-pure rule as built (day base, `tick % 4`, `tick % 12`); the **launch sequence** (7.2 and 7.5) | 2ea7cf3 |
| MIGRATION_V2 | The row "during sub-wave 3.1" rewritten as built (four decisions, the re-record, the pins); step 3.11: no consumer takes an id apart, `rootOf` of `vesselFeature.ts` reads `CraftSnapshot.parent`; tighten step after 3.2: `CraftSnapshot.parent` required, the per-chute `envelope` module state nullable where there is no atmosphere with its producer, hand-built states and consumers named | 2ea7cf3 |
| Briefs | The three notes of section 13 rewritten as built (island-core, contact-docking, fleet-data: with the launch sequence in the last two) and a new one in presentation-sweep (ids, `CraftSnapshot.parent`, the chute envelope) | 857edd2 |

**Outside the lead's paths, and why.**

- `src/sim/vessel/facade.ts`, one line (`parent: c.parent`): the producer of the new snapshot field, by the
  lead's instruction. The craft snapshot is built there, not under `src/sim/world`.
- `src/core/defs/loader.ts`, the rules completion: its table of fields with a check of their own
  (`pads.classLimits`: stated whole, every class, positive) was asked only for fields the default document
  does not state. With the class limits IN the default, a file stating two of three classes was merged and
  a zero limit accepted, and `loader.test.ts` failed. The table is now asked first (renamed
  `RULE_FIELD_CHECKS`), in `completeRules` and in `validateRules`; a file is read exactly as before the
  move and sim-core-v2's tests pass unchanged. sim-core-v2 had finished and its paths were clean. One
  comment in `loader.test.ts` ("a field the default does not state yet") is now out of date; the test file
  was not touched.

**Decided here, for the lead to confirm.** fleet-data's note says that a package which adds a blob to the
corpus adds its pin line in `tools/dev/guard-pins.test.ts` in the same commit (the pin test fails on a
blob without a pin, and its header says "adding one is adding a pin"); changing or removing a line stays
the lead's act.

**Closed from section 13:** the class limits' move; the review of the pin test; the wording from
sim-core-v2's hand-off; the corpus path (it is `tests/unit/sim-vessel/corpus`: sim-core-v2 moved it);
the lineage field.

**Still open.**

- `rootOf` in `src/render/vehicle/vesselFeature.ts` parses the vessel id until the presentation sweep.
- The launch sequence is a rule on paper: the assembler does not compile it and the helm does not walk it
  (fleet-data, contact-docking). `test-tandem` cannot be flown through a session with `stage()` alone.
- The envelope at STAGE_SEP_1: the tick-pure flight is 0.042 s off in event time against the checker's
  0.033 s. The mission test allows the checker's allowance plus the pilot's lead (0.025 s) for a milestone
  that is outside by event time alone and records that rule as accepted by the lead; the checker in
  `tools/dev/mission-baseline.ts` is unchanged and still reports that row as outside.
- The pad class limits are provisional until fleet-data's table.
- **Request site-bake-1 (open, against the lead's records; filed 05:03, not acted on in this round).** The
  Madrakah region was swapped into the live `earth` tile set at 04:59: the manifest's content hash went
  from `ab20fdfc579d4015` to `f70a61d55dca902f`. (a) `tests/mission/golden.json` `tiles.earth` is out of
  date, so the determinism test stops at its precondition; the flight on the new tiles is the golden one
  (flown with the recorder at 05:05: `b8221b0fd316207e`, 596,933 steps), so the field can be changed
  without another flight. (b) The terrain guard's directory summary fails (the manifest's size and 840 new
  directories on face 2, levels 8-12; heights pass bit for bit): `terrain-guard.record.ts --tiles` reads
  every tile file and runs under the `bake` slot, so it was left for a moment the lead chooses. (c) The
  request also asks to change `tiles.earth` in `tests/mission/baseline-v1.json`: recommended NOT to, since
  that file is the record of the v1 flight on the tiles of its day, nothing compares the field, and the
  file is pinned. (d) `--add-place` for the new pads belongs to the lead step before 4.1 (the pads are
  staged, their flatten discs are not live).
- `src/core/fakes/fakeSim.ts`: `advanceRails` lands on the float instant (section 13).
- The reference images (section 3) and `.wslconfig` (the user's) as before.

Suites (05:00): `npm run typecheck` (both configurations, through the gate) clean on the whole tree.
`src/core/contracts`, `src/core/defs`, `src/core/fakes`, `tests/unit/sim-vessel`, `tests/unit/sim-world`,
`tools/dev`, `tests/unit/site-bake/pads.test.ts`: 43 files, 483 tests pass. `npx tsx tools/sim/writeRules.ts
--check`: the three files as derived. `check-stubs`, `check-secrets` OK. Headless mission (through the gate, 05:02): 35 of 36 pass; the one failure is the determinism test's precondition, not a result of this round: the Earth tile set was re-baked at 04:59 (site-bake's Madrakah region; content hash f70a61d55dca902f, golden.json still says ab20fdfc579d4015), so the test refuses to compare. Flown once more with the recorder: state hash b8221b0fd316207e, 596,933 steps on the new tiles, equal to the golden, so neither this round nor the re-bake changed the flight and only the tiles.earth field of tests/mission/golden.json is out of date (not edited: not the lead-baseline paths; reported to the coordinator). No browser run.

## 15. Request site-bake-1: the Madrakah region in the lead's records (2026-11-12, 05:10-05:30)

site-bake swapped the Madrakah region into the live `earth` tile set at 04:59 (manifest content hash
`ab20fdfc579d4015` -> `f70a61d55dca902f`). This closes the bullet on that request in section 14.

| Step | What was done | Commit |
|---|---|---|
| Golden | `tests/mission/golden.json` `tiles.earth` = `f70a61d55dca902f`. Not re-flown for it (the flight on the new tiles was flown in section 14: `b8221b0fd316207e`, 596,933 steps) | f072a36 |
| Audit, then the tile summary | `terrain-guard.record.ts --tiles-additions --changed earth/.` through the bake slot: every file of both tile sets read once (Earth 37 s, Moon 8 s) and held against the recording of 2026-11-11. Earth: 8,379 of 8,380 recorded directories byte-identical (files, names, bytes, content); the root changed as named (`manifest.json`, 15,109 -> 21,925 bytes); 840 directories added, 53,140 files, 0.461 GB. Moon: 2,344 of 2,344 byte-identical, nothing added. The added directories are exactly `{height,albedo,watermask,landcover}/2/{8..12}/{x}`, x 43..51, 87..102, 175..203, 352..404, 706..808: site-bake's table. No violation, so the run wrote the new summary (Earth 9,220 directories, 750,489 files, 10.76 GB). The whole audit: `out/terrain-guard/additions.json` | f072a36 |
| Heights | `--add-place earth site:madrakah 18.996043 57.793818`: 800 points about Madrakah's reference pad, sampled on `f70a61d55dca902f` (the group says so: `recordedOn`). Earth has 2,800 points. Checked against the committed file: the directions and the three height strings of the 2,000 earlier Earth points and of the 2,000 Moon points are prefixes of the new ones (index, direction and height of every existing point unchanged) | f072a36 |
| Not changed | `tests/mission/baseline-v1.json`: the record of the v1 flight on the tiles of its day; nothing compares its `tiles` field; pinned | - |
| Documents | Request site-bake-1 resolved with the audit's numbers. MIGRATION_V2: lead steps "before 4.1" and "with fleet-data", section 8. fleet-data's brief: a third LEAD NOTE (pad files, flatten radii heavy 450/900, medium 300/600, light 150/300 m with their two bounds, the guard, the Earth bake). Request `lead-4` (open): re-stamp the Ka Lae unit records without baking | 9d34177 |

**New in the guard** (the lead's files): `auditAdditions(recorded, current, expectChanged)` in
`terrain-guard.ts` and the recorder mode `--tiles-additions [--changed <tileset>/<dir> ...]`. It is how a
bake that ADDS tiles is re-recorded from now on: one pass over every file, and nothing is written unless
every recorded directory is byte-identical except the ones named (which must exist and must differ). A
unit test plants each violation (a rewritten tile of the same size, a file added to an existing directory,
a directory gone, an unnamed manifest change, a named change that is none, a summary without content
hashes). `--tiles` stays for a first recording. `GuardGroup.recordedOn`: the tile set a group was appended
on.

**Still to come, the lead's act.** The flatten discs of the fifteen new Ka Lae pads and the sixteen
Madrakah pads do not exist yet: they are derived from the site files, which fleet-data writes (wave 4.1).
From that commit the guard's height test fails at the points inside the new discs. The lead re-records
then (`terrain-guard.record.ts --resample`), under the rule **only points inside new flatten discs may
change**: the guard names every changed point with its group and place; each is held against the pad
centres and the flat and blend radii in fleet-data's hand-off; a changed point outside every new disc is a
defect, not a re-record. Ka Lae has no group of its own for the new pads (they lie in the 20 km and 200 km
discs of `site:ka-lae-lc1`, where the points are sparse: few of them will fall inside a disc of 900 m);
Madrakah's group has 200 points within 200 m and 200 within 2 km of its reference pad.

**Found on the way.** `heights.region_is_baked('earth-ka-lae')` is False on this machine (read-only question
of the bake tools; True for `earth-madrakah`): site-bake's remark is confirmed, the Ka Lae unit records do
not match the configuration since the site rename. Request `lead-4`.

Suites (05:25): the terrain guard 7 of 7 through the gate, in the every-commit form (cpu slot, 20 s) and
in the full form (`TERRAIN_GUARD_FULL=1`, bake slot, 54 s). `npm run test:mission`: 5 files, 36 of 36.
`npm run typecheck:paths -- tests/unit/terrain-core` (both configurations) clean. `check-stubs`,
`check-secrets` OK. No browser run.

## 16. Request site-bake-1, second time: the GLO-30 re-bake of Madrakah, replaced in place (2026-11-12, 10:25-10:50)

site-bake re-baked the Madrakah region on Copernicus GLO-30 and replaced its tiles in the live `earth` set
at 09:44 (manifest `f70a61d55dca902f` -> `f5e6ef420bda7cea`). Same procedure as section 15, with the audit
a replacing bake needs: audit first against the guard's OWN records, re-record only if clean.

**Audit: clean; site-bake's claim holds in every number.**

| | Recorded | Byte-identical | Changed | Added or removed |
|---|---|---|---|---|
| `earth` | 9,220 directories | 8,713 | 507: the root as named (`manifest.json`, 21,925 -> 22,126 bytes) and 506 of the footprint's 840 directories (30,989 files, 0.349 GB) | 0 |
| `moon` | 2,344 directories | 2,344 | 0 | 0 |

Replaced directories `{layer}/2/{level}/{x}`, as the audit printed them (they are site-bake's table, row for row):

| Layer | Level 8 | Level 9 | Level 10 | Level 11 | Level 12 |
|---|---|---|---|---|---|
| height | 4 (44-47) | 8 (88-95) | 15 (176-190) | 29 (353-381) | 56 (707-762) |
| albedo | 9 (43-51) | 13 (87-95, 99-102) | 20 (175-190, 199-202) | 36 (352-381, 398-403) | 67 (706-763, 797-805) |
| watermask | 8 (43-50) | 9 (88-95, 100) | 18 (176-190, 199-201) | 32 (352-380, 399-401) | 55 (706, 709-760, 799-800) |
| landcover | 8 (43-50) | 11 (87-95, 99-100) | 19 (175-190, 199-201) | 32 (352-380, 399-401) | 57 (706-760, 799-800) |

- The footprint the changed directories were held against is the guard's, not the builder's: the 840
  directories the recording of f072a36 has and its parent does not (from git; written to
  `out/terrain-guard/footprint-earth-madrakah.json`). All 506 replaced directories are inside it; every one
  keeps its file names; nothing was added or removed. The audit: `out/terrain-guard/replaced.json`.
- Heights, every stored direction of both bodies sampled on the new tiles: 497 of the 800 points of
  `site:madrakah` changed on the collision query, 525 on the 25 m band-limited one, 0 on the 1,000 m one;
  0 of the 1,200 uniform Earth points, 0 of the 800 of `site:ka-lae-lc1`, 0 of the Moon's 2,000.

**Re-recorded, and why.** The tile summary (the 506 directories and the root now hold the GLO-30 tiles) and
the heights of `site:madrakah` alone (the land heights under that place changed source; its `recordedOn`
is now `f5e6ef420bda7cea`); checked against the committed files: 507 Earth summary entries differ and no
key, and in the heights file every direction and every height outside the group is the same string. The
golden's `tiles.earth` is `f5e6ef420bda7cea`. No pin changed: none of the three files is pinned.
`tests/mission/baseline-v1.json` is not touched.

**New in the guard** (the lead's files): `auditTiles(recorded, current, { expectChanged, mayChange,
additions })` replaces the additions-only audit (`auditAdditions` is now its additive case);
`spliceGroup(body, key, sampled)`; the recorder modes `--tiles-replaced --footprint <file> [--changed ...]`
and `--resample-group <bodyId> <key> [--dry-run]`. Each writes only when its audit has no violation. Two
unit tests plant the violations (a directory outside the footprint changed by content alone, a new
directory, a file added inside the footprint, a directory gone, a footprint entry never recorded; a point
of another group or a uniform point that moved).

**For the lead.**

- **The mission's determinism test is red since 10:16, and not because of the tiles.** The state hash is
  `e7cdbc4b452f686d`, the golden `b8221b0fd316207e` (596,933 steps both). Commit 01c4d2f (cockpit round 6,
  request cockpit-18) changed `cameras.cockpit.seat` of `data/defs/vehicles/meridian-lunar.json` from
  `cdr` to `plt`. That field is in the hashed state twice: the codec's vehicle reference carries
  `vehicleHash` = the content hash of the WHOLE `VehicleDef` (`src/sim/vessel/codec.ts`), and the command
  part carries the camera seat (`CommandRuntime.cameraSeat`). Measured in two flights through the gate
  (scripts kept in the scratchpad, nothing written to the repository): (a) the flight as the tree is makes
  2,218 Earth tile requests, none of them inside the Madrakah footprint; (b) with that one field put back
  to `cdr` in memory and everything else as it is, GLO-30 tiles included, the flight ends at
  `b8221b0fd316207e`, 596,933 steps: the golden. So the re-bake did not change the flight, and the flight
  itself (steps, trajectory guard, the other 35 mission tests) is as it was. **The golden hash was not
  touched.** Either the lead authorises a re-baseline to `e7cdbc4b452f686d` (it would be the sixth;
  MIGRATION_V2 principle 5 counts five), or presentation fields are taken out of what the state hash
  covers (then any later edit of a camera, a name or a cockpit id in a vehicle file stops breaking it).
  Until then `npm run test:mission` is 35 of 36 for every package.
- **The group `site:madrakah` no longer sits on the pads.** It is centred on the first layout's reference
  point (18.996043 N 57.793818 E); the pads moved 9-41 km north (lc-1 now 19.078241 N 57.786868 E). Its 200 m
  and 2 km discs hold no pad; when fleet-data writes the site file, the rule "only points inside new
  flatten discs may change" will have almost nothing to hold at Madrakah. A group about the present
  reference pad (and one in the medium and light field further north) can be appended with `--add-place`
  before that. Not done here: the order was this group only.
- **Request lead-4 is not settled and now covers Madrakah**: `region_is_baked` is False for both regions
  (Madrakah's was True at 05:25; its region file was edited at 10:27, after the bake, uncommitted).
- **fleet-data's brief**: the note written after site-bake's first hand-off was out of date (Madrakah's
  reference pad and elevation, Ka Lae's withdrawn layout, the radii as resolved); it is rewritten to the
  follow-up round.
- **Before sub-wave 3.2** (MIGRATION_V2, lead steps): move `TilePackIndex` and `PackList` from
  `src/terrain/packIndex.ts` into the terrain contract (platform-delivery's request). Not now: the visual
  fixers compile against the tree.

Suites (10:45): the terrain guard 9 of 9 through the gate (the 7 of section 15 and the two new ones) and
`tools/dev/guard-pins.test.ts` 3 of 3. Mission through the gate: 35 of 36. The one failure is not of this step: the determinism test gets the state hash e7cdbc4b452f686d where the golden has b8221b0fd316207e (596,933 steps both), because commit 01c4d2f (10:16, cockpit round 6) changed a field of the vehicle file that is in the hashed state; with that field put back in memory the flight on the new tiles ends at the golden exactly, and it asks for no tile of the Madrakah footprint (hand-off of lead-baseline-v2, section 16). The golden hash was not touched. `npm run typecheck:paths -- tests/unit/terrain-core`
(both configurations) clean. The full form of the guard was not run a second time after the recording (the
recording IS a full-form pass, and the bake slot is planet-bake's most of the time). No browser run.

## 17. The sixth re-baseline of the golden, and two decisions recorded (2026-11-12, 10:50-11:00)

**Golden re-baselined by the lead's decision: `tests/mission/golden.json` `hash` = `e7cdbc4b452f686d`**
(before: `b8221b0fd316207e`). `steps` 596,933 and `tiles` are unchanged. The cause and the proof
(section 16 found it): commit 01c4d2f changed only `cameras.cockpit.seat`, `cdr` -> `plt`, in `data/defs/vehicles/meridian-lunar.json`, on the lead's decision for request cockpit-18. That field is in the hashed state (the codec's vehicle reference hashes the whole `VehicleDef`, and the command part carries the camera seat) and in nothing the flight computes. The proof that the flight is the same: with that one field put back in memory, and everything else as the tree was, the flight ends at `b8221b0fd316207e` in 596,933 steps; the record of the flight after the change equals the record made before it in every number (all 17 milestones in every field: event time, capture time, position, velocity, mass, elements, read-outs and data; 596,933 steps, 65,670 rails advances, 214,908 control ticks, the simulated time, the splash point); and the flight makes 2,218 Earth tile requests, none of them in the Madrakah footprint, whose re-bake the same morning therefore changed nothing either.

What was asserted before the field was changed, on three flights through the gate after the change of
01c4d2f (the mission suite at 10:43, the diagnostic flight at 10:44, the recorder at 10:50): the state hash
is `e7cdbc4b452f686d` every time, 596,933 steps. The recorder's record of 10:50 against the record of
05:05 (the golden flight then): `record-mission-baseline.ts --exact` says all 17 milestones equal, and
steps, rails advances (65,670), control ticks (214,908), simulated seconds, the start and the final state
(the splash point) are the same values. Only the state hash and the Earth tile set's content hash differ
between the two records. Mission through the gate on the re-baselined golden (10:52): 5 files, 36 of 36.

Not changed: `tests/mission/baseline-v1.json`, the trajectory guard, the fixtures, the corpus, and every
pin of `tools/dev/guard-pins.test.ts`.

**Recorded, not done (the tighten step after sub-wave 3.2).** Presentation-only definition fields (cameras
and seats, display names and labels, references to visuals and audio) leave the simulation projection of a
`VehicleDef` that the codec's vehicle reference hashes, and leave the state hash: MIGRATION_V2 (lead steps
"after 3.2", principle 5) and ARCHITECTURE 7.2 (the codec). It changes saved bytes: one codec version
step, the corpus recorded once, the golden re-baselined once more behind the same EXACT comparison. Until
then every edit of `meridian-lunar.json`, of any field, changes the golden hash: the comparison above
(`--out`, then `--exact <record> --reference <record before>`) is how to tell whether the flight changed.

**Place groups: decided, not done.** Once for both sites, when `ka-lae.pads.json` has landed and before
fleet-data writes the site files: one group per site covering the pad field as resolved (points at and
around every pad, inside and outside the future flatten discs). The recorder has no mode for a group laid
over a list of pads (`--add-place` makes discs about one centre): to be written then.

Suites (10:55): Mission through the gate on the re-baselined golden (10:52): 5 files, 36 of 36. The terrain guard and the pin test were not touched by this round (9 of 9 and
3 of 3 at 10:41).

## 18. Pad-field groups in the terrain guard (2026-11-12, 11:20-11:30)

site-bake closed (369b4f7) with `data/staged/sites/madrakah.pads.json` (16 pads: 4 heavy, 6 medium, 6 light)
and `data/staged/sites/ka-lae.pads.json` (9 pads: 2 heavy with LC-1, 2 medium, 5 light), both resolved on
tile set `f5e6ef420bda7cea`. The step deferred in section 17 is done: one pad-field group per site.

**The recorder mode** `terrain-guard.record.ts --add-pads <bodyId> <key> <pads.json>` (cpu slot) reads a
resolved layout (every pad's centre; the flat and blend radii of its class from `rule.padRadii`), refuses a
layout that was resolved on another tile set than the live one, and APPENDS a group `pads:<site>` with the
pads and radii stored in it. `PAD_LAYOUT` (56 points per pad, `PAD_POINTS`), with F the flat and B the
blend radius:

| Ring | Points | Radius | When the disc appears |
|---|---|---|---|
| centre | 1 | 0 | may change |
| flat | 11 | inside 0.95 F, uniform by area | may change |
| flatRimIn / flatRimOut | 4 + 4 | 0.98 F / 1.02 F, one per quarter | may change |
| blend | 12 | 1.05 F to 0.95 B | may change |
| outerRimIn | 4 | 0.98 B, one per quarter | may change |
| outerRimOut | 4 | 1.02 B, one per quarter | **must not change** |
| beyond, far | 12 + 4 | 1.05 B to 2 B, 2 B to 4 B | **must not change** (unless a neighbour's disc holds the point) |

No point lies ON a radius (2 % is 3 m at the smallest), so rounding never decides the side. A pad's points
are a function of the body id, the group key and that pad alone (seed `<body>:<key>:<pad id>`).
`padZoneOf(pads, point, radius)` says which pad's disc holds a point and in which zone: what the later rule
is decided with.

**Appended:** `pads:ka-lae` (504 points) and `pads:madrakah` (896). Earth has 4,200 points. Checked against
the committed file: the directions and the three height strings of the 2,800 earlier Earth points and of
the Moon's 2,000 are prefixes of the new ones, and the five earlier groups are unchanged; LC-1's group
`site:ka-lae-lc1` is not replaced.

| Group of Earth | Points | Inside a NEW pad's disc (flat, blend) | Inside LC-1's existing disc | Outside every disc |
|---|---|---|---|---|
| `uniform` | 1,200 | 0 | 0 | 1,200 |
| `site:ka-lae-lc1` | 800 | 0 | 249 | 551 |
| `site:madrakah` | 800 | 1 (0, 1) | 0 | 799 |
| `pads:ka-lae` (new) | 504 = 9 x 56 | 289 (128, 161) | 36 | 179 |
| `pads:madrakah` (new) | 896 = 16 x 56 | 594 (261, 333) | 0 | 302 |

(Counted with the radii as resolved; the 249 points of `site:ka-lae-lc1` and the 36 of `pads:ka-lae` about
LC-1 lie in a disc that exists today and must not move.)

**The re-record still to come** (the lead's, when fleet-data has written the site files): the height test
then names the changed points by group; every one must lie inside a new pad's disc by `padZoneOf` with the
radii the site files state; then `--resample`. Expect about 289 of `pads:ka-lae`, 594 of `pads:madrakah`
and one of `site:madrakah` (fewer where the ground already stands at the pad's level), and nothing else.

**fleet-data's brief**: the note after site-bake is rewritten to the final counts (Madrakah 16, Ka Lae 9;
the count per site is data; the class limits are the lead's to set from its table) and to the groups it
must expect to change, with those numbers.

**Not edited, for the lead.** ARCHITECTURE 9.3 still says sixteen pads at Ka Lae (4 heavy, 6 medium, 6
light) and "32 pads give 768" launches per universe hour; with 25 pads it is 600, and 16.3 reads its
capacity from there. Request lead-4 is still open: `region_is_baked` is False for both regions.

Suites (11:26): the terrain guard 10 of 10 through the gate (one new test: every pad of a pad-field group
has its 16 / 20 / 20 points against its own disc, four per quarter on each side of both rims, at least 16
in a flat disc and 12 outside every disc of the field; `padZoneOf`), `tools/dev/guard-pins.test.ts` 3 of 3.
`npm run typecheck:paths -- tests/unit/terrain-core` (both configurations) clean. The mission was not flown
(nothing it reads changed). No browser run.

## 19. The launch complex restated as resolved: 25 pads, 600 launches an hour (2026-11-12, documents only)

The lead's order: restate ARCHITECTURE 9.3 to the layouts as resolved and follow the number through.

| | As planned | As resolved |
|---|---|---|
| Pads | 32 (16 per site) | 25: Madrakah 16 (4 / 6 / 6), Ka Lae 9 (2 / 2 / 5); 6 heavy, 8 medium, 11 light |
| Sustained launch slots per wall hour (150 s cycle) | 768 | 600 |
| Reservoir (14 days) / first day | 258,000 / 276,000 | 201,600 / 216,000 |
| Slots in a 5-minute cohort | 64 | 50 |

**ARCHITECTURE**: decision 54 and carried decision 1; 5.9 (the formula's figures, the per-class figure, "no
literal anywhere"); 9.3 (rewritten: the layouts are what the resolve run placed, the gates and radii, Ka
Lae 9 and Madrakah 16 as resolved, 25 pads and 600 an hour, the count per site is data); 16.3 (the table
recomputed: the reservoir lasts 21 days / 59 hours and 6.0 days / 21 and 46 hours at 500 / 2,000 / 5,000
concurrent; a paragraph on classes; "more pads at a site" is what the ground takes); 28.7 (the release
complex, not "32 pads"; programme 3 also reports per class and the hour the horizon fills); 29.2 (the
launch-slot budget row; the stage-3 bottleneck list); 31.3; the two risk rows of 34.

**OPEN_QUESTIONS_V2**: rows Q8 and Q14 of the defaults the user let stand keep their wording and say what
is in force; a summary row and a new open item **L1** with the old and new figures, what no longer holds,
what still holds and four ways to restore the front-page day (16-day horizon, 135 s cycle, three more
pads, or accept 216,000). Nothing was chosen: "proceeding on" is the complex as it is.

**MIGRATION_V2**: steps 3.9 and 4.1d and the data table say "the pads as resolved (16 and 9)".

**Briefs** (a LEAD NOTE each, one shared opening with the figures and "no count or rate is a literal"):
`universe-directory` (its launch-slot acceptance asserts the formula against the data, per class),
`deploy-loadtest` (the release complex; programme 3 reports per class and the hour the horizon fills; no
tuning of a mix to make the day fit), `shell-menu` (the spawn flow takes counts and rates from data; a
full horizon is said plainly), `fleet-models-pads` and `final-gate`. `fleet-data` had its counts in
section 18.

**What no longer holds at 600** (all in L1): (1) a front-page day at the design load (5,000 concurrent
for 24 hours, one launch per 30-minute session: 240,000) no longer fits: 216,000 in the first day, the
reservoir empty after 21 hours; it fits at half a launch per session; (2) the menu's case "no slot inside
the cohort horizon" is now inside the design day and the architecture does not say what the menu shows;
(3) the heavy class has 6 pads, 144 launches an hour, a quarter of the total, and four of the eight
vehicles are heavy: the capacity statements never distinguished classes; (4) "up to about 48 pads per
100 km of coast" was optimistic: the ground took 9 at Ka Lae.

Not touched: the cost model (a front-page day does not cost more with fewer launches), the brief of
site-bake (closed), any code or test. No suite was run: documents only.

## 20. The sixth re-baseline taken back; the rule on hashed definition fields (2026-11-12, 13:10-13:30)

**Section 17 is reversed by the lead's decision.** The seat change of commit 01c4d2f (`cameras.cockpit.seat`
`cdr` -> `plt` in `data/defs/vehicles/meridian-lunar.json`) broke more than the golden: the corpus holds
vessel blobs written by earlier codec versions against the definition as it was, and with the changed field
`tests/unit/sim-vessel/codec.test.ts` failed twice ("every blob in the corpus decodes to the state it was
written from", "a blob written by the version before flies on exactly as the vessel it was written from").
The mission run of section 17 could not show that, and the unit suite was not run there: the re-baseline
was the wrong remedy.

One commit, by explicit paths:

| File | Change |
|---|---|
| `data/defs/vehicles/meridian-lunar.json` | `cameras.cockpit.seat` back to `cdr`. The file is now identical to its state before 01c4d2f (`git diff 01c4d2f^` is empty); that commit changed nothing else in it |
| `tests/unit/sim-vessel/data.test.ts` | the assertion on the vehicle's cockpit camera back to `cdr` (01c4d2f had changed it with the field; it would fail otherwise), with a comment on the rule |
| `tests/mission/golden.json` | `hash` back to `b8221b0fd316207e`; `steps` 596,933 and `tiles.earth` `f5e6ef420bda7cea` as they were |
| `docs/MIGRATION_V2.md` | principle 5: five re-baselines again, the episode in two sentences, the rule; the tighten step: the default cockpit seat becomes a free choice then |
| `docs/PACKAGE_RULES.md` | rule 7a: the same rule, in the same words |
| `docs/ARCHITECTURE.md` | 7.2, the codec: the edit was taken back; no hashed definition field changes before the tighten step |

**The rule** (MIGRATION_V2 principle 5, PACKAGE_RULES 7a): Until the tighten step after sub-wave 3.2, no field of a vehicle, part, body, site or rules definition that the state hash or the codec's vehicle reference covers may change; any edit under `data/defs/{vehicles,parts,bodies,sites,rules}` is followed, before its commit, by `npx vitest run tests/unit/sim-vessel/codec.test.ts tools/dev/guard-pins.test.ts` and `npm run test:mission` through the gate.

The tighten-step decision stands (presentation fields out of the simulation projection that the codec's
vehicle reference hashes and out of the state hash; one codec version step; the corpus recorded once).

**Left to the cockpit package** (it is being told): the rest of 01c4d2f (`labs/cockpit/main.ts`,
`tests/browser/cockpit/*`, `tests/unit/cockpit/*`, `docs/requests/cockpit-18.md`) still describes the
pilot's couch as the vehicle's cockpit seat; the cockpit takes its default eye point from its own layout
data instead.

Suites, through the gate, before the commit: `tests/unit/sim-vessel/codec.test.ts` 23 of 23 (the two that failed pass), `tools/dev/guard-pins.test.ts` 3 of 3, the terrain guard 10 of 10, `tests/unit/sim-vessel/data.test.ts` 14 of 14; `npm run test:mission` 5 files, 36 of 36 on the golden `b8221b0fd316207e`. Also run to see what else the seat touches: `tests/unit/cockpit`, `sim-vessel`, `sim-world` and `vehicle`, 47 files, 393 tests, all pass.

## 21. Lead step before sub-wave 3.2, phase 1: code and documents, no browser run (2026-11-12, finished 16:35)

**Lead decision.** The reference images are recorded NOW, on the tree as it stands, not on a visually
signed-off tree: they are the regression gate of the presentation sweep (a refactor that must not move a
pixel). The visual close-out goes on after the sweep, the display curve changes right after it (request
ocean-10), and each such change re-records the affected checkpoints with a lead note (ARCHITECTURE 31.3).
Written into MIGRATION_V2 (lead steps "before 3.2", section 8), STATUS, PACKAGE_RULES 15a, and as a LEAD
NOTE at the end of `presentation-sweep`'s brief (how the sweep runs its two gates: the record spec without
BASELINE_RECORD after each subsystem commit, `BUDGET_COMPARE=1` at the end; the manifest and the budget
baseline are the lead's files; the test handles a setup step names stay working).

| Item | What is ready | Commit |
|---|---|---|
| 1. First-capture rule (request core-7) | `tests/browser/baselineLogic.ts`: `captureFrameExact` (a lead-in capture thrown away, two more that must be identical to the bit, the second returned), `exactPairVerdict`, `NotFrameExactError` with the number of differing pixels. `harness.ts`: `captureReference`; `compareToBaseline` / `expectBaseline` and `recordBaseline` use it (a recording that is not frame-exact writes nothing; the lead-in's differing pixels are logged and stored per load). The tolerance against the stored image is unchanged (three loads, three times their largest difference, the floor) | 73fc7b3 |
| 2. Checkpoints framed | All 33 of `tests/browser/baselines.manifest.json` have a page, a scene, a camera, an exposure rule and frames; none is recorded. A checkpoint is its page plus `setup` steps on the page's test handles (`openCheckpoint`; `runBaselineSteps`): calls with JSON arguments, `repeat` for frames stepped with the loop stopped, waits. `manifestProblems` validates a manifest (a lab page frozen by its query, an app page by its setup, a stepped lab handed back paused with its loop running, recorded entries complete) | 73fc7b3 |
| 3. Budget table (request terrain-render-10) | Three whole-frame rows asserted on the frame total under 11 ms; one printed line per package and row with its budget and its named lead waivers (the terrain's four ceilings, the ocean's four); `BUDGET_RECORD` writes `tests/browser/budget.baseline.json`, `BUDGET_COMPARE=1` asserts the sweep's 3 % | 77063e5 |
| 4. Suites | `npm run typecheck` (both configurations, through the gate) clean; `tools/dev`: 6 files, 148 tests pass (`baseline-logic.test.ts` 12, `budget-table.test.ts` 12); the whole unit suite through the gate (16:31): 1,952 pass, 11 skipped, 1 fails, which is the known one of request site-bake-2 (`tests/unit/terrain-core/realData.test.ts`, the coverage-edge check pins the boundary tiles of two regions past its provider's 384 MiB cache; not this step's, not the lead's file); stub and secrets scans OK | - |

**The checkpoints.** The 25 of ARCHITECTURE 31.3 in the integration lab on the FakeSim (frozen from the
first frame by `deterministic=1&paused=1`): the eleven that had pages keep them; the fourteen others are
framed by query (nadir views over the Nile delta by day and night, the shoreline east-south-east of LC-1,
the four ocean stations at 8 N 140 W) or by a setup call (`watchVesselFrom` for the ascent under the cloud
deck, `setSunInVesselFrame` for the terminator and the night side, `viewBodyAtPhase` for the Moon at 60
and 90 degrees of phase, `sitAtWindowBelow` for the cockpit on the lunar surface). Eight `sweep-*`
checkpoints are what the presentation sweep can break, all with the snapshot of the REAL simulation:

| Checkpoint | Page | What consumes the snapshot there |
|---|---|---|
| `sweep-hud-leo` | lab, `sim=real&scenario=qa-leo&flighthud=1` | the flight HUD: resources, staging, read-outs, navball; the chase view |
| `sweep-map-translunar` | lab, `qa-translunar&map=1&flighthud=1`, `mapCamera` | the map: patches across the SOI change, markers, bodies |
| `sweep-cockpit-leo` | lab, `qa-leo`, `sitInCockpit` | the cockpit rig and the three displays |
| `sweep-separation-debris` | lab, `qa-leo`: the next stage fired, 180 frames of 1/60 s stepped, frozen | a second vessel (the third stage), the staging read-out after the event |
| `sweep-lunar-orbit` | lab, `qa-lunar-orbit&flighthud=1` | the render frame with its origin at the Moon |
| `sweep-rails-warp` | lab, `qa-translunar`: 120 frames at 1,000x, back to 1x, frozen | the clock and warp read-outs, the state after rails |
| `sweep-app-pad` | the app, `scenario=lunar-direct`, frozen by its setup | the app shell's own wiring: chase rig, HUD, the site |
| `sweep-app-cockpit` | the app, `view=cockpit` | the app's cockpit rig and displays |

**What only a browser can settle** (phase 2; nothing below has been seen):

1. Whether each framing shows what its `what` says: the cloud deck over the pad at the lab's frozen cloud
   clock, the FakeSim's axes for the pinned sun (terminator, night), the field of view at the Moon, the
   shoreline's heading, the map camera's distance, whether the third stage is in frame three seconds after
   the separation. A framing that misses is corrected in the manifest before its recording counts.
2. Whether the lab runs the real simulation frozen (`sim=real&scenario=qa-*&paused=1`) and its commands
   (`stage`, `setWarpLevel`) act through stepped frames as the setup assumes.
3. Whether the pages with DOM over the canvas (the flight HUD, the map's labels, the app) are frame-exact:
   a blinking element, a CSS transition or a clock read-out would fail the two-captures rule, which is
   then a finding against that element, not a reason to relax the rule.
4. The app's two checkpoints: the simulation runs from the reveal until the setup pauses it; on the pad
   that should change nothing, and three loads will show whether it does.
5. Every number of the budget table: the three whole-frame rows have never been measured, and whether the
   ocean is over its lines at the pad and the splashdown in the table's method decides whether its waivers
   are printed as needed or as not needed.
6. The lead-in itself: how many pixels it differs by, per checkpoint (stored with each recording).

**Phase 2, on the coordinator's word** (after the browser mission): record all checkpoints in ONE gate run
with the BASELINE_RECORD note; Read every PNG and list any that shows a fault, with the package; commit the
manifest; then the budget table in one run on a quiet machine with BUDGET_RECORD, committed as the pre-sweep
baseline. After it, the lead step of sub-wave 3.2 (union joins, `setTarget(TargetRef)`, `'ui.scrimRects'`,
`TilePackIndex` and `PackList` into the terrain contract).

## 22. Lead step before sub-wave 3.2, phase 2: the reference images and the budget baseline recorded (2026-11-12, 16:35-19:00)

**Result.** 30 of the 33 checkpoints are recorded (`data/baselines`, 30 PNGs, 20 MB, git-ignored;
`tests/browser/baselines.manifest.json`). The three cockpit views are NOT recorded: the cockpit package does
not take part in the frame-exact capture (request lead-5). The gate the sweep will run (the record spec
without BASELINE_RECORD) compared all 30 against their references from a fresh load: clean. The budget table
is recorded as the pre-sweep baseline (`tests/browser/budget.baseline.json`).

**The runs** (every one through the gate, one at a time; the tree was quiet throughout: the only source
files that changed after the first run began are the app shell's `src/app/framing.ts` and `testHooks.ts`
at 17:02, while a lab page that does not import them was being captured, 33 minutes before the app's
checkpoints):

| Run | What | Result |
|---|---|---|
| record 1, 16:58-17:37 (after 22 minutes behind the browser mission) | all 33 checkpoints, three loads each | 28 recorded, 5 NOT FRAME-EXACT |
| probes | the five that failed; the framings to be corrected, looked at before they count | what moves and where (below); nine framings corrected |
| record 2 | the eleven corrected checkpoints (BASELINE_ONLY) | 11 recorded |
| self-check 1 | all 30 recorded, each from a fresh load | 30 clean; `ascent-cloud-deck` at the edge (1.72 % of its pixels differed) |
| probe, record 3, self-check 2 | `ascent-cloud-deck`: four loads; framed without the sea; recorded; compared | four loads identical; recorded; clean |
| budget table | ten rows, BUDGET_RECORD, every gate slot free | all ten rows recorded; every frame under 11 ms (3.0 to 6.7 ms); four rows fail lines of their own (below) |

**Framings corrected before their recording counted** (each back to `pending`, re-recorded in one batch):

| Checkpoint | What the first recording showed | Now |
|---|---|---|
| `ascent-cloud-deck`, `ascent-10km`, `ascent-40km` | the vehicle with dark engines: with `paused=1` in the query the FakeSim never steps, and its engines light only while it steps | started 1,050 m lower, then exactly 180 frames of 1/60 s stepped with the loop stopped, then frozen: the plume is in the picture |
| `ascent-cloud-deck`, a second time | with the simulation stepped, the near sea at the bottom of the frame came out in two or three different states from load to load (37,000 to 54,000 pixels; request lead-7, ocean) | a ground camera 1.2 km north of the pad looking up at the vehicle: sky, clouds, vehicle and plume; four loads identical |
| `lunar-touchdown` | the lander hovering at 12 m with a dark engine | 180 frames stepped: the dust sheet lies on the ground (the engine's own plume cannot be seen: see the faults) |
| `translunar-earth` | a black frame with the vessel 35 pixels long and no Earth | the Earth at 50 degrees of phase from the vessel's distance, 10 degree field of view |
| `lunar-orbit-low-sun` | the scene's own high sun: no relief | the sun pinned 8 degrees above the horizon ahead of the vessel |
| `parachute-descent` | a uniform grey: at 2,500 m the capsule is inside the overcast | 900 m, below the cloud base |
| `ocean-climb-2m`, `ocean-climb-200m` | a nearly black sea: the two low stations lie under an overcast and were pinned to the ev 14 of the upper two | the core's meter |
| `leo-night`, `reentry-peak-heating` | not frame-exact: the capsule's cabin windows change by a level (below) | framed from a side without a cabin window (orbit yaw 210; yaw 20) |

**Not frame-exact: what moves, and whose it is.** No DOM element moved: the flight HUD, the map with its
labels and the app's HUD are identical to the bit between captures. All five failures are the cabin's
interior, drawn by the cockpit package (`src/render/cockpit`), which has no `resetTemporal`, runs a clock of
its own on `frame.realDt` (lamps, vibration, plasma, display pacing) and lets its interior probe converge
while it reports idle (request **lead-5**, with the numbers and the code lines):

| Checkpoint | Consecutive captures differ in | State |
|---|---|---|
| `lunar-surface-cockpit` | 11,500 to 11,700 pixels, up to 21 levels, scattered over every interior surface | pending |
| `sweep-cockpit-leo` | 16,000 to 18,000 pixels, up to 57 levels: the caution and warning lamps, the panel's surfaces | pending |
| `sweep-app-cockpit` | 771,000 falling to 76,000 pixels over twelve captures; and the picture moves by about 9 and 6 pixels after the first capture (request **lead-6**, the app shell) | pending |
| `leo-night` (orbit yaw 30) | 1 to 11 pixels by one or two levels, all in the lit cabin windows | re-framed, recorded |
| `reentry-peak-heating` (orbit yaw 160) | 4 to 10 pixels by one level, all in the cabin window that faces the camera | re-framed, recorded |

So the sweep has NO reference image of a cockpit view. The fix asked of the cockpit is small and does not
change the running picture; when it is in, the lead records the three (one gate run of a few minutes).

**The lead-in** (request core-7; the numbers are in that request and in the manifest): 0 pixels in all
three loads for 24 checkpoints (the 22 lab pages that are frozen from their first frame and never stepped,
and two of the stepped ones, `lunar-touchdown` and `sweep-rails-warp`); 2, 2, 1 for `leo-night`
(a lit point of the cabin, request lead-5); 4, 5, 3 for the separation; 51 to 158 for the three stepped ascents;
413, 624, 367 for the app on the pad. The cabin's light apart, the first capture differs only where the
simulation has moved before it.

**Tolerances.** 25 of the 30 recordings are the same picture to the bit in all three loads
(`selfDifference.meanAbs` is exactly 0 in the manifest) and stand at the floor (mean 0.02, 99.9th
percentile 1). Five are not: `leo-terminator` and `sweep-lunar-orbit` differ between loads by one and by
five channel levels in single pixels (the floor); `shoreline` and `lunar-touchdown` by a 99.9th percentile
of one level (tolerance 3; about 0.2 % of the pixels by up to 3 and 8 levels in the self-checks);
`sweep-app-pad` in about 100,000 pixels by up to 31 levels, because the app runs from its reveal until the
test hooks freeze it (tolerance mean 0.253, 99.9th percentile 21; request **lead-6** asks the app for a
frozen start).

**For the lead to decide (DECIDED: section 23, the `exact` flag): the floor is loose for "must not move a pixel".** The pass rule is mean and
99.9th percentile, as it was. A change confined to fewer than 0.1 % of the pixels (about 920: a small
vessel, a marker, a HUD digit) passes the floor however large it is. The gate prints, for every
checkpoint, the share of pixels that differ and the largest difference; the 25 checkpoints whose loads
are identical print "0.000 % of pixels differ, max 0" on the tree as recorded. The sweep can be held to that
line on those 25 without any change to the harness; an `exact` flag in the manifest would make it an
assertion.

**Tools added in this phase** (`tests/browser`): `exactProbe.ts` (where two captures differ: box, grid
cells, sample pixels; a picture with the differing pixels marked; `tools/dev/exact-probe.test.ts`, 6 tests)
and `shell/baseline-exact-probe.spec.ts` (BASELINE_EXACT_PROBE: several captures and several loads of a
checkpoint, which pair differs where; also the way to look at a framing before it is recorded). The
self-check of `shell/baselines.record.spec.ts` now compares every recorded checkpoint whatever the one
before it did, fails at the end with the whole list, and honours BASELINE_ONLY.

**The budget table, as recorded** (`tests/browser/budget.baseline.json`; p99 GPU ms per package, the frame
is the sum of the packages' p99s; 2560 x 1440 internal, ballast to about 9 ms):

| Row | core | terrain | vehicle | cockpit | atmosphere | ocean | sky | vfx | Sum of the p99s (11) | Median frame |
|---|---|---|---|---|---|---|---|---|---|---|
| pad lift-off | 0.863 / 3.00 | **2.348** / 2.15 | 0.113 / 1.70 | 0.077 / 0.00 | 1.519 / 1.70 | 0.362 / 0.80 | 0.045 / 0.20 | 0.829 / 1.30 | **6.17** | 5.14 |
| ascent 10-40 km | 0.524 / 3.00 | 0.811 / 2.00 | 0.009 / 1.30 | 0.071 / 0.00 | 1.634 / 2.20 | 0.000 / 0.30 | 0.047 / 0.20 | 0.288 / 1.00 | **3.40** | 2.86 |
| LEO | 0.683 / 3.00 | 0.671 / 1.90 | 0.014 / 0.90 | 0.097 / 0.00 | 1.505 / 2.20 | 0.000 / 0.10 | 0.040 / 0.30 | 0.005 / 0.60 | **3.04** | 2.44 |
| LEO cockpit | 1.024 / 3.00 | 1.056 / 1.30 | 0.035 / 0.60 | 0.644 / 1.20 | 0.759 / 2.20 | 0.000 / 0.10 | 0.031 / 0.30 | 0.005 / 0.60 | **3.57** | 2.73 |
| lunar descent | 0.870 / 3.00 | 2.148 / 2.70 | 0.015 / 0.80 | **0.104** / 0.00 | 0.000 / 0.00 | 0.000 / 0.00 | 0.037 / 0.30 | 0.228 / 0.90 | **3.42** | 2.84 |
| reentry | 0.863 / 3.00 | 0.276 / 1.60 | 0.006 / 0.50 | **0.108** / 0.00 | 1.425 / 2.20 | 0.000 / 0.10 | 0.040 / 0.20 | 0.284 / 1.20 | **3.02** | 2.40 |
| splashdown | 0.888 / 3.00 | 1.639 / 1.90 | 0.003 / 0.50 | **0.101** / 0.00 | 1.397 / 2.00 | **1.309** / 0.90 | 0.045 / 0.20 | 0.259 / 0.90 | **5.66** | 4.34 |
| stony ground (whole frame) | 0.850 | 3.580 | 0.005 | 0.074 | 1.515 | 0.162 | 0.046 | 0.005 | **6.26** | 5.25 |
| among kiawe (whole frame) | 0.729 | 2.616 | 0.005 | 0.069 | 1.814 | 0.262 | 0.078 | 0.005 | **5.60** | 4.61 |
| thickets from 120 m (whole frame) | 0.967 | 3.737 | 0.008 | 0.074 | 1.607 | 0.189 | 0.040 | 0.005 | **6.65** | 5.59 |

Measured / budget (the sum of the package's lines at that checkpoint); bold: over. Recorded 18:42-18:53 on
the tree at 9a873e0, every gate slot free. What it says:

- **Every frame is far under 11 ms**: 3.0 to 6.2 ms at the seven checkpoints, 5.6 to 6.7 ms at the three
  ground views of request terrain-render-10, which had never been measured as whole frames.
- **Four rows fail their own lines** (the table without BUDGET_COMPARE is as strict as it was):
  the pad's terrain at 2.348 ms against 2.15 (terrain-render); and the cockpit package at 0.104, 0.108 and
  0.101 ms at the lunar descent, the reentry and the splashdown, where it has no line and may cost 0.1 ms
  (cockpit: it costs 0.07 to 0.11 ms in every outside view). Both are for the lead to decide: a line, a
  waiver, or a fix.
- **The ocean at the splashdown** is over the sum of its lines (1.309 ms against 0.90) and is reported with
  its two named waivers, as agreed; at the pad it is within them (0.362 against 0.80).
- **The sweep's gate** is the same spec with BUDGET_COMPARE=1: no row's sum more than 3 % above these, and
  no line over that was not over, at the same cost, in this recording (a package's time counts as unchanged
  within 3 % or 0.02 ms). Without that rule the gate would be red on the four rows above before the sweep
  had changed a line.

**Visible faults in the recorded pictures** (recorded as they are: the gate is "unchanged", not "good"):

| Picture | What shows | Package |
|---|---|---|
| `pad-noon`, `pad-sunset` | the stone row along the access road is a chain of dark dots (the app shell saw the same in its frame-exact pad capture) | terrain-render |
| `leo-nadir-day`, `leo-nadir-night` | a closed cloud sheet lies over all the land of Lower Egypt and follows the coastline; the sea, the Gulf of Suez and the lakes are clear and the sand shows at the shore under its edge. It hides the Nile delta by day and its lights by night (only coastal lights show) | atmosphere-clouds (the cloud coverage over bright land) |
| `translunar-moon`, `lunar-terminator-20000km`, `lunar-terminator-5000km` | the Moon's terminator is a hard straight cut with black, blobby teeth where crater shadows run together; the lit side does not darken towards it | terrain-render (the Moon from afar) |
| `shoreline` | concentric arcs and a diagonal streak on the sea beyond the shore, a dark smear band at the left | ocean |
| `ocean-climb-200m` | two long curved bands across the sea to the horizon (the ring that ARCHITECTURE 31.3 says must not show); whitecaps as stark white blobs | ocean |
| `ocean-climb-20km`, `reentry-peak-heating` | thin concentric arcs on the sea in the cloud gaps and in the sun's glitter | ocean |
| `leo-night` | a green cast over the whole night side and a thick green band at the limb | atmosphere-clouds (airglow) |
| `lunar-touchdown` | with the descent engine burning 12 m up, no plume shows at the engine; the dust is a faint sheet | vfx (to be judged: a vacuum plume may be this faint) |
| `leo-day`, `sweep-hud-leo`, `ocean-climb-400km` | the cloud field from orbit is an even scatter of blobs (LEO) and soft at 400 km | atmosphere-clouds (minor) |
| `sweep-map-translunar` | the map shows neither the stage list nor the resources panel of the flight HUD | flight-ui / map-view (a question: by design?) |
| not recorded: `sweep-app-cockpit` | the text of the display pages is smeared in the app's cockpit view | cockpit / the app shell |
| not recorded: `lunar-surface-cockpit` | `sitAtWindowBelow` shows the cabin on its side and a window with no lunar surface in it | cockpit / the lab |

**Open.**
- Requests lead-5 (cockpit, blocking for the cockpit checkpoints), lead-6 (app shell), lead-7 (ocean);
  core-7 stays open with the measured lead-ins.
- `data/baselines` is the only copy of the 30 PNGs on this machine. The record spec asks for a copy
  outside the working tree; where it should live is the lead's to say (nothing was written outside the
  repository).
- The app shell's two files of 17:02 did not disturb a capture. If a later fix of the app changes a
  recorded picture, the lead names the checkpoints and they are re-recorded with BASELINE_ONLY.

## 23. The lead's decisions on phase 2 (2026-11-12, 19:00-19:30): the exact flag, two lines of the budget table

**1. `exact` in the manifest.** A recorded checkpoint whose three loads were one picture to the bit carries
`exact: true`, and a comparison of it (`compareToBaseline`, `expectBaseline`, the gate run) passes only
when NO pixel differs: "must not move a pixel" is an assertion, the tolerance is not consulted. 25 of the
30 are exact. The other five keep their tolerance and carry `notExact`: the reason in one line and the
request to the owner whose fix would make them exact:

| Checkpoint | Why its loads differ | Request |
|---|---|---|
| `leo-terminator` | one pixel on the capsule's hull differs by one level in one load of four | core-7 (sky-lighting) |
| `sweep-lunar-orbit` | two pixels on the vessel's hull differ by one level in two loads of four | core-7 (sky-lighting) |
| `shoreline` | the near sea and the surf: about 0.2 % of the pixels by up to 3 levels | lead-7 (ocean) |
| `lunar-touchdown` | the dust particles under the burning descent engine fall differently: about 0.2 %, up to 8 levels (new request, with the probe's picture) | lead-8 (vfx) |
| `sweep-app-pad` | the app runs from its reveal until the hooks freeze it: about 100,000 pixels, up to 31 levels | lead-6 (app shell) |

The manifest's validation (`manifestProblems`, unit-tested; the tracked manifest is held to it by
`tools/dev/baseline-logic.test.ts`) asks every recorded checkpoint for one of the two, refuses `exact` on
loads that differ and `notExact` on loads that do not, and asks the request to exist in `docs/requests`.
The recorder sets `exact` itself; where the loads differ it keeps the lead's reason, or leaves an empty
one that the validation rejects until the lead has written it.

The whole self-check was NOT run again for this: the cockpit and the ocean packages were editing
`src/render` in the working tree at that hour, so a run would have compared their work in progress with
the recordings. What stands for the 25: the self-check of 18:2x on the quiet tree printed "max 0" for every
one of them from a fresh load. The assertion's own path was run on three exact checkpoints that show
neither the sea nor a cabin (translunar-moon, lunar-terminator-5000km, sweep-map-translunar at 19:25: each "EXACT (no pixel may differ): 0 pixels differ", passed). The full gate run follows the re-recordings below.

**2. The budget table's two lines** (ARCHITECTURE 29.1, "Lead additions of 2026-11-12"):

- **The cabin seen from outside** is a line of the table: 0.15 ms for the cockpit package wherever the
  vessel's cabin is in an outside view (ascent, LEO, lunar descent, reentry, splashdown), from the frame's
  unallocated remainder. **None at the pad lift-off**: that column sums to 10.95 ms, so only 0.05 ms is
  unallocated there, and a line of 0.15 would put the column over 11.0 on paper. The cockpit stays at the
  pad under the 0.1 ms that a package without a line may cost (0.077 ms recorded). If the lead wants the
  line at the pad as well, it has to come out of another line of that column.
- **The pad's terrain** (2.348 ms against 2.15) stands under a lead waiver on the table's own line,
  ceiling 2.47 ms, until the terrain material cache (`TABLE_WAIVERS` in `budgetTable.ts`). Unlike the
  waivers of the packages' own specs, its ceiling is asserted by the table, since nothing else holds it;
  it goes stale (and fails) if the line it was granted on changes.
- **The baseline was not re-recorded.** The two edits change what the table ASSERTS at six rows (the
  cockpit's line at five, a ceiling instead of a line for the pad's terrain), and with them all ten rows pass on the recorded numbers (a unit test judges the recorded
  rows against the table as it now stands). They change nothing that is MEASURED, and the baseline is
  compared on the measured p99s and their sums alone; its rows keep the budgets of the hour they were
  recorded in, as information. A re-recording would be a second measurement of the same thing on a machine
  that three packages are using tonight.

**What remains, on the lead's word** (the cockpit is fixing lead-5, the app shell lead-6, the ocean lead-7;
each reports to the lead first):

1. Cockpit: probe `lunar-surface-cockpit`, `sweep-cockpit-leo`, `sweep-app-cockpit`; record the three;
   put `leo-night` and `reentry-peak-heating` back to framings with a cabin window in view if the probe
   shows them identical (orbit yaw 30 and yaw 160 were the first framings).
2. App shell: re-record `sweep-app-pad` (and frame `sweep-app-cockpit`) with the app's switch for a
   frozen start in the page's query; `manifestProblems` then accepts an app page that is frozen by its
   query instead of by its setup; the tolerance should fall to the floor or the checkpoint become exact.
3. Ocean: probe the first framing of `ascent-cloud-deck` (the near sea in the foreground, request lead-7)
   with four loads; if identical, put a near-sea view back (or add a near-sea checkpoint), and re-record
   `shoreline`, which should become exact. A change of the wave phase moves every picture with the sea in
   it: those are re-recorded with the lead's note, and the lead names them.
4. Then ONE full gate run (the self-check of all recorded checkpoints) on the quiet tree, and the manifest
   committed. The lead pushes `data/baselines` to the private repository on an orphan branch after the last
   re-recording.

## 24. The reference images finished: all 33 recorded, 30 exact (2026-11-16, 22:10-23:50)

After the three determinism fixes (request lead-5: cockpit 327a9a4 and 19ab596; lead-6: app shell 8c0f2cb;
lead-7: ocean 39dacd5; then ocean cff94bd). The tree was quiet (only `wire-protocol` was working, in
`src/net` and its tests).

**1. What the fixes moved.** The self-check of the 29 lab recordings of 2026-11-12 against the tree with
the fixes: every one of the 25 exact checkpoints matched its recording to the bit (0 pixels), so neither
the cockpit's nor the ocean's work, nor cff94bd, moved an exact picture. One tolerance checkpoint had
moved inside its tolerance: `leo-terminator`, 48 pixels by up to 28 levels, every one of them in the
capsule's three cabin windows: the cockpit's work on lead-5 (327a9a4 restarts the cabin's clock and far
light in a capture, 19ab596 set the sunlit shoulder's key). It was RE-RECORDED with that note, not left
inside a tolerance; its three loads, and eight more in a probe, are now one picture, so it is exact (the
one hull pixel of 2026-11-12 has not shown again).

**2. Recorded today** (three loads each, the lead-in 0 pixels in every load, every one exact):

| Checkpoint | Framing | Note |
|---|---|---|
| `lunar-surface-cockpit` | NEW framing: the head 30 cm inside the left side window, looking 8 degrees down along its well, head-up along the nose; the sun pinned in the vessel's frame (the cockpit's recipe `world-moon-horizon`) | the first framing (`sitAtWindowBelow`) showed the cabin on its side and a sliver of ground in a window of sky, at every lean: the lab's seat views keep the couch's up |
| `sweep-cockpit-leo` | unchanged (the seat's own view of the panel, the real simulation at `qa-leo`) | the three display pages, the caution and warning lamps, the mission clock |
| `sweep-app-cockpit` | page `/?scenario=lunar-direct&view=cockpit&governor=off&mute=1&capturepill=0&deterministic=1&paused=1`, setup `[waitIdle]` | the app's frozen start; the head sway is at rest within the first frame |
| `sweep-app-pad` | page `/?scenario=lunar-direct&governor=off&mute=1&capturepill=0&deterministic=1&paused=1`, setup `[waitIdle]` | was tolerance mean 0.253 / p99.9 21 (the app ran until the hooks froze it); now exact |
| `leo-night` | back to orbit yaw 30: the capsule's lit cabin windows in view | exact there now (three loads in a probe, three in the recording) |
| `reentry-peak-heating` | back to orbit yaw 160: the capsule from its side, a cabin window facing the camera | exact there now |
| `leo-terminator` | unchanged | re-recorded (item 1) |

**3. A FINDING in the full self-check: the far sea under the horizon has more than one state.** The first
full run over all 33 failed on `pad-noon`, an exact checkpoint: 1,440 pixels by up to 3 levels, a thin
sloped line across the far sea just under the horizon (x 0-623, y 206-238). The second full run failed on
`ocean-climb-200m`, also exact: 652 pixels by up to 2 levels, two segments of such a line (the open
Pacific, no land). No commit moved either: both had matched to the bit in every load before, and nothing
of the presentation changed in between. A probe of sixteen loads of `pad-noon`: fourteen are the recorded
picture, one differs in those 1,440 pixels, one in 276 of them (the right part of the line); every load is
steady in itself. It is the second state the ocean reports for `shoreline` in its resolution of lead-7:
request **lead-9** (ocean, with terrain-render if it is the tiles). With some nine pictures of the sea to
the horizon in the set, a gate that asks every FIRST load to match fails two runs in three with nothing
changed, which is what happened. So **the gate gives an exact checkpoint up to three fresh loads** and
passes it when one of them is its reference to the bit; a load that was another state is printed as OTHER
STATE and listed at the end for the lead (`BASELINE_EXACT_TRIES=1` is the gate as it was). The pixel
rule is not loosened: a change in the code moves every load. `pad-noon` and `ocean-climb-200m` stay
exact (their recording is the common state); `shoreline`, whose other states are frequent, stays within
a tolerance and names lead-9. For that, `notExact` became the lead's statement: it may stand on a
checkpoint whose recorded loads agree, and the recorder keeps it until the lead removes it.

**4. The set.** 33 recorded; **30 exact** (a comparison fails when no load of three is the reference to
the bit); 3 within a tolerance:

| Checkpoint | Tolerance | Why it is not exact | Request |
|---|---|---|---|
| `shoreline` | mean 0.02, p99.9 3 | the far sea under the horizon: many loads end in another state, up to 0.2 % of the pixels by up to 3 levels | lead-9 (ocean; open) |
| `lunar-touchdown` | mean 0.02, p99.9 3 | the dust particles under the burning descent engine fall differently from load to load: about 0.2 % of the pixels, up to 11 levels | lead-8 (vfx; open) |
| `sweep-lunar-orbit` | mean 0.02, p99.9 1 | two pixels on the vessel's hull differ by one level in some loads | core-7 (sky-lighting; open) |

**5. The full self-check of all 33** (the gate the sweep runs), under the manifest and the gate as
committed: PASSED (23:37 to 23:49, 12.3 minutes): all 30 exact checkpoints matched their reference to the bit, every one on its first load; `shoreline` (0.183 % of the pixels, up to 3 levels), `lunar-touchdown` (0.909 %, up to 10 levels; a 99.9th percentile of 2 against 3) and `sweep-lunar-orbit` (one level in a pixel or two) are within their tolerance. The two full runs before it, which asked every first load to match, each failed on one exact checkpoint of the far sea (item 3).

**6. What changed in the code.**
- `labs/integration/main.ts` (core-support's file; one additive handle, by the lead's order to fix the
  framing): `__integration.cabinView(eyePart, lookPart, up, fovDeg)`, a free interior camera with the eye
  and the point looked at in the command part's frame and the head up along the seat or along the nose. It
  is what the cockpit's recipe computes in the page; a checkpoint's setup can only call handles.
- `tests/browser/baselineLogic.ts`: an app page may be frozen by its query (`deterministic=1&paused=1`,
  request lead-6) as well as by its setup; `notExact` may stand on a checkpoint whose recorded loads agree.
- `tests/browser/harness.ts`: a recorded checkpoint can be re-recorded (the recorder judged its framing
  together with the `exact` / `notExact` of the earlier recording and refused; found when
  `leo-terminator` was re-recorded); the recorder keeps a lead's `notExact`.
- `tests/browser/shell/baselines.record.spec.ts`: the gate's three loads for an exact checkpoint (item 3).

**7. Corrections to section 22 and request lead-7.** The near sea of the first corrected framing of
`ascent-cloud-deck` differed from load to load, and I put that on the ocean. The ocean took it apart
(lead-7, "Resolution"): without the atmosphere package that page is identical on every load, with it and
without the ocean it still differs, from the top row down. It is the ATMOSPHERE's state after a stepped
simulation (request ocean-12, open); the pixels gathered at the bottom because the sun's glitter on the
near sea makes a small change of the light large. So no near-sea view goes back into `ascent-cloud-deck`
yet, and no near-sea checkpoint with a stepped simulation is added: it would not be exact until ocean-12
is done. The present framing (looking up at the vehicle among the clouds, stepped) has been one picture in
every load so far, but it is a stepped page with clouds in it: if it ever fails on all three loads with
nothing changed, ocean-12 is where to look.

**8. For the baselines branch.** New PNGs in `data/baselines` on 2026-11-16 (the other 26 are those of
2026-11-12): `leo-night.png`, `leo-terminator.png`, `lunar-surface-cockpit.png`,
`reentry-peak-heating.png`, `sweep-app-cockpit.png`, `sweep-app-pad.png`, `sweep-cockpit-leo.png`. The
manifest holds the sha256 of all 33.

## 25. The lead step of sub-wave 3.2: the contract changes that could not be additive (2026-11-16 23:50 to 2026-11-17 00:05; commit 31e67fa)

**What changed, by contract file** (`src/core/contracts`; `net.ts` is not touched):

| File | Change |
|---|---|
| `controls.ts` | `SasMode` gains `target`, `antiTarget`, `portAlign` (`SAS_MODES` stays the eight without a target; `SAS_TARGET_MODES` the three); `NavballMode` gains `target`; `ButtonAction` gains `flightMenu`, `cycleTarget`, `toggleRoster`, `dockingView`, `openQuickComms`, `acceptPrompt` (and with `SasMode`, `sas:target` and the two others); `PlayerCommands.setTarget(ref: TargetRef \| null)`. The names `SasTargetMode`, `NavballModeV2`, `ButtonActionV2` stay, as names of the subsets (`src/net/codec/common.ts` uses the first) |
| `sim.ts` | `MarkerKind` gains `targetApproach` (`MarkerKindV2` stays as its name) |
| `ui.ts` | `MfdPage` gains `target` and `docking` (`MfdPageV2` stays) |
| `render.ts` | `'ui.scrimRects': GPUBuffer` in `SharedResourceMap` (the layout constants `UI_SCRIM_SLOTS`, `UI_SCRIM_BYTES`, `UI_SCRIM_RECTS_KEY` were there) |
| `terrain.ts` | `PACK_FORMAT_VERSION`, `PackRef`, `PackKind`, `PackSection`, `PackFileEntry`, `TilePackIndex`, `PackListMirror`, `PackList`, lifted from `src/terrain/packIndex.ts` (platform-delivery's request); that module imports and re-exports them and keeps the codec, so its eleven importers are unchanged |
| `session.ts` | the visible launch queue (request wire-protocol-2; user decision of 2026-11-13): `LaunchQueueEntry`, `ClientStores.launchQueue`, `UniverseCommands.cancelSpawn`; `spawn` stays one promise, pending while the request waits. No implementation of `ClientStores` or `UniverseCommands` exists yet, so the members are required |

**Not in this step, as the migration lists them:** `SimSnapshot.activeVesselId: string | null` and
`scenario` nullable are the tighten AFTER sub-wave 3.2 (the sweep makes its 123 reads cope first); the two
warp levels and `warpAltitudeLimits` optional come with wave 4.1c, in the commit that defaults absent
limits in the body system (the two levels alone fail the library load, and a body file may not change
before the tighten: rule 7a).

**The headless side.**
- `src/sim/world/sim.ts`: `setTarget` takes a `TargetRef`; a body target is what it was (the state hash
  still covers `targetBodyId`); a vessel or a port target is REFUSED by name and the target that was
  selected stays. `setSasMode` refuses the three target modes and `setNavballMode` refuses `target`
  ("No vessel or port target"): the World has neither, and the navigation that would give them
  (the relative state of two vessels, `Readouts.target`) is wave 4's. Nothing was invented.
- `src/pilot/runner.ts`: the logged command keeps `{ name: 'setTarget', bodyId }` for a body target (the
  form of every recorded log) and carries `ref` for the two other kinds; the replay takes both.
  `src/pilot/missionPilot.ts` and `src/core/fakes/fakeSim.ts` follow (the fake has body targets only).
- No definition file changed (rule 7a).

| Check | Result |
|---|---|
| `tsc --noEmit -p tsconfig.node.json` (server, bots, deploy, src/sim, src/universe, src/session, src/terrain, src/pilot, src/net) | clean |
| Headless unit suites (src/sim, src/session, src/terrain, src/pilot, src/net, src/core, tools; tests/unit/sim-*, terrain-core, platform, net) | 86 files pass, 2 skipped; 951 tests pass, 13 skipped |
| Codec corpus (`tests/unit/sim-vessel/codec.test.ts`) | 23 of 23 |
| Pins (`tools/dev/guard-pins.test.ts`) | 3 of 3 |
| Terrain guard | 10 of 10 |
| `npm run test:mission` | 36 of 36, golden b8221b0fd316207e |
| The whole unit suite (`npx vitest run`) | 2,073 pass, 15 skipped, 2 fail: both in `tests/unit/map-view/controller.test.ts` (presentation) |

**The presentation side is red, by design.** `tsc --noEmit -p tsconfig.json`: 21 errors in 11 files:

| Directory | Errors | Files |
|---|---|---|
| `src/ui` | 7 | `hud/hud.ts` 4, `mfd/mfdPainter.ts` 3 |
| `src/map` | 4 | `labels.ts` 2, `scene.ts` 1, `controller.ts` 1 |
| `src/input` | 3 | `bindings.ts` 3 |
| `src/camera` | 3 | `chaseRig.ts` 3 |
| `src/render` | 1 | `core/resources.ts` 1 (the default of `'ui.scrimRects'`) |
| `labs` | 2 | `flight-ui/main.ts` 1, `map-view/main.ts` 1 |
| `tests/unit/map-view` | 1 | `controller.test.ts` 1 (and its two failing tests) |

The list with line numbers and what each asks for is the LEAD NOTE at the end of `presentation-sweep`'s
brief, with the deprecated fields the sweep stops reading and their counts. Nothing of it was fixed here.

**For the lead.**
1. `Readouts.target` is filled by NO session. The contract tells a consumer to derive it from
   `targetBodyId` / `targetClosestApproach` while it is absent, and the sweep's note asks for that in one
   helper. The tighten cannot remove the two deprecated fields until a producer fills `target` for body
   targets (it needs the relative speed at a closest approach, which no navigation function returns
   today): solar-system-sim's, or a lead decision to keep the two fields until then.
2. The launch queue's semantics that the wire leaves open were decided in the contract: the place belongs
   to the session; a second tab that takes the account over does NOT inherit it; while the link is
   reconnecting the store keeps the last entry.
3. `package.json` does not list `ws`, `@types/ws` or `fflate`, and none of them is in `node_modules`
   (request wire-protocol-1).

## 26. Snapshot members for the presentation sweep, and small lead items (2026-11-17, 01:00-01:40; commit 7df28d3 and the one after it)

**Requests presentation-sweep-2 and -3** (both resolved in the contract and the simulation; the read sites
and the fakes are the sweep's, and the two request files state the members and how each read site uses
them).

| Member (`src/core/contracts/sim.ts`, all optional until the tighten) | What it states | Producer |
|---|---|---|
| `PartSnapshot.panel?: { index, count, of } \| null` | a jettisoned fairing petal: its sector, of how many, and the instance id of the fairing it was a petal of; null for every other part | `vesselPartSnapshots` (`src/sim/vessel/facade.ts`), from `PartRuntime.panel` and `fairingOfPanel` (`ids.ts`) |
| `StageInfo.burnLabel?: string \| null` | what the stage burns ("Meridian M-3") | `stagingInfo`, from `describeStages` |
| `StageInfo.thrustVac?`, `weightFlowVac?: number` | of the engines the stage ignites: thrust in vacuum, N, and the sum of thrust / Isp, N/s | the same |
| `StageInfo.actionChutes?: ('drogue' \| 'main' \| null)[]` | parallel to `actionKinds`: what a deploy action deploys and what a cut action releases | the same |
| `StageInfo.chuteEnvelopes?: { safe, destroy } \| null` | the envelopes of the canopy the stage's first deploy action puts out | the same |
| `CraftCockpit.crew?: { seat, name }[]` | the crew by seat, as the vehicle the craft was built from lists them | `craftSnapshots`, from `craft.vehicle.crew` |

- **One derivation for every producer**: `describeStages(vehicle, partDef)` in
  `src/core/defs/stageWords.ts` (pure, shared code). The simulation calls it once per vehicle object where a
  craft is made from its vehicle with the library at hand (`buildVehicle`, `decodeVessel`:
  `rememberStages`, a WeakMap by vehicle object) and `stagingInfo` copies the result. The fakes call the
  same function. A networked client derives them the same way from the definitions it holds: nothing of
  this needs to travel on the wire.
- **To the letter and to the bit what the HUD computes today** (`src/ui/model.ts`: `stageBurnLabel`,
  `stageActionWords`, `stageAcceleration`, `describeChuteEnvelope`): the same iteration orders and the
  same sums in the same order. That is why the engine figures are thrust and WEIGHT flow (the HUD's
  `thrust` and `flow`, so `ve = G0 * thrustVac / weightFlowVac` is the HUD's own expression) and not a
  mass flow, and why the chute words are an array beside `actionKinds` and not one deploy and one release
  per stage. `tests/unit/sim-vessel/snapshotWords.test.ts` (9 tests) holds the HUD's computation, written
  out against the definitions, against the snapshot's fields for every stage of `meridian-lunar`
  (`Object.is` on the two sums).
- **Nothing entered the state**: derived when the snapshot is built; `stateHash` and the encoded bytes are
  the same before and after (tested); no definition file changed (rule 7a); the petal's instance id is
  what it was (`panelInstanceId` in `ids.ts` is the one place that makes it, `fairingOfPanel` the one
  place that reads it).
- `tests/unit/sim-world/snapshotV2.test.ts` follows (the cockpit block now has `crew`) and asserts that the
  session's whole path carries the stage words.

**Small lead items.**
- `LinkState.queueEtaSeconds?: number | null` (`net.ts`, the lead's section; request wire-protocol-3
  resolved): the ADMISSION queue's estimated wait. Optional until the tighten, because the two builders of
  a `LinkState` are not the lead's files: `src/net/session/client.ts:701` gains one line beside
  `queuePosition` (from `admissionQueue.etaSeconds`), and the fake's link store states null.
- `wire-protocol` brief, PROVIDED BY THE LEAD: `ws` 8.23 and its types (installed); fflate dropped.
- ARCHITECTURE 19 and the comment in `controls.ts`: `dockingView` is on the `Equal` key, V is the next couch.
- ARCHITECTURE 13.1 (the list-like view models are latest-wins), 13.3 (`IslandDelta`: adaptive, 30 Hz
  down to a floor of 10 Hz, 60 Hz for a contact pair out of the burst), 13.4 (the key's acceleration term
  for a thrusting vessel), 13.6 (6 kB/s is the sustained average; 24 kB/s for at most 60 s in any 600 s),
  14 (names are not in census documents; 809 kB for 10,000 objects), 23 (the admission queue and the launch
  queue are two different queues), 26 (the wire layer's bounds are rule fields, with their defaults),
  29.2 (the downstream line).
- MIGRATION_V2, the tighten step: the default rules document receives the 24 wire-layer rule fields of
  `docs/handoff/wire-protocol.md` 0.1 and 0.6, each named with its default; `LinkState.queueEtaSeconds`
  and the six snapshot members above become required.

| Check | Result |
|---|---|
| `npm run typecheck` (both configurations, the sweep's uncommitted work included) | clean |
| Headless unit suites (src/sim, src/session, src/terrain, src/pilot, src/net, src/core, tools; tests/unit/sim-*, terrain-core, platform, net) | 88 files pass, 2 skipped; 969 tests pass, 13 skipped |
| Codec corpus (`tests/unit/sim-vessel/codec.test.ts`) | 23 of 23 |
| Pins (`tools/dev/guard-pins.test.ts`) | 3 of 3 |
| `npm run test:mission` | 36 of 36, golden b8221b0fd316207e (`tests/mission/golden.json` untouched) |
| The whole unit suite (`npx vitest run`) | 177 files, 2,138 tests: 2,115 pass, 15 skipped, 8 fail, all in `tests/unit/fakes/fakeSession.test.ts` (the conformance of the eight flight scenes: item 1 below) |

**For the lead.**
1. `tests/unit/fakes/fakeSession.test.ts` is RED in its eight flight scenes from this commit until the
   fake states the members (its field comparison lists what the real session has and the fake has not:
   the five `StageInfo` members, then `cockpit.crew`, then `panel`). The fakes are the sweep's; the
   requests say how (`describeStages` spread into the fake's stages, `crew` from the vehicle, `panel: null`).
2. The cost lines still multiply by 6 kB/s (ARCHITECTURE 16.2's socket row, the egress row of 29.2, the
   two "at the 6 kB/s cap" rows of 30). With the burst allowance a client can average 7.8 kB/s over any
   ten minutes for as long as its island keeps records waiting, which is 30 % over those rows. Not
   changed here: whether the cost model is restated at 7.8 or the burst is argued to be rare is a decision.
3. `Readouts.target` is still filled by no session (section 25, item 1).

## 27. The tighten step after sub-wave 3.2 (2026-11-24, 10:40-12:00; commits 29cbf3a contracts and headless, c6942d8 codec, 6bd50cd rules, d0af519 presentation, and the documents after them)

MIGRATION_V2's row "after 3.2" lists the step and, under AS MADE, what it came to. In short:

**Removed.** `SimSnapshot.tick`; `Readouts.targetBodyId`, `.targetClosestApproach`; the aliases `Sim`,
`SimDebug`; `LaunchSiteDef.pad`, `.padAzimuthDeg`, `.structures` (with `SINGLE_PAD_ID`, `singlePadOf`, and
the loader's reading of a v1 site file: refused by name); the button action `pause`; the `createSim` export
(`src/sim/index.ts` exports no session; `createWorld(..., { renderRoot: 'rootBody' })` is what it was, used
by `tools/audio/entryProfile.ts` and `deploy/bench/derating.ts`).

**Required.** `SimSnapshot.revision`, `.frame`, `.time`; `VesselSnapshot.crafts`, `.links`, `.helm`,
`.presence`, `.timeOffset`, `.revision`; `PartSnapshot.craftId`, `.stageGroup`, `.stageLabel`, `.panel`,
and the new `.stageOrder` (request presentation-sweep-10); `CraftSnapshot.parent`, `.cockpit`;
`CraftCockpit.crew`; the five `StageInfo` words; `Readouts.target`, `.docking`;
`NavballMarkers.relativePrograde`, `.relativeRetrograde`; `LaunchSiteDef.pads`; the 24 wire limits of
`UniverseRules.limits`; `LinkState.queueEtaSeconds`. **Nullable:** `activeVesselId`, `scenario`, the
parachute state's `envelope`. **Optional now:** `VehicleDef.cameras.cockpit`. **Still optional, each with
its reason in the contract:** `VesselSnapshot.presentation`, `EventBase.provisional`,
`SnapshotFrame.previous`.

**Decisions made in the step, each with its reason.**
1. `Readouts.target` HAS A PRODUCER for a body target (`bodyTargetReadout`, `closestApproachToBody` in
   `src/sim/nav/readouts.ts`): range and range rate to the body's centre, the relative inclination, and
   ONE closest approach, the one `targetClosestApproach` stated, with the speed relative to the body at it
   (the vessel's velocity on the patch at the marker less the body's; for a periapsis about the target the
   speed at periapsis). One entry and not the contract's "up to three in time order": the HUD reads entry 0
   as THE approach, and the least distance is what it showed. `tests/unit/sim-world/targetReadout.test.ts`
   holds every number against a second computation (ROOT states; vis-viva).
2. The chute `envelope` is null in the SNAPSHOT, not in the vessel's state. The state's judgement is what
   the step fails a canopy by (above its altitude limit, also without air), and a blob of an earlier
   version could not have been upgraded (the codec does not know the air). `vesselPartSnapshots(vessel,
   inAir)` states null without air, and World passes the air at the vessel now, which is the rule of
   `Readouts.chuteEnvelope` and holds on rails and on the ground too. No saved byte changed for it.
3. A v1 site file is REFUSED, not converted: the repository's site states `pads`, and a second way to
   state a pad is a second thing to keep. The terrain fixture states its pad in the list (id `pad`, the
   values the single pad had): the terrain guard is unchanged.
4. The wire keeps the LAYOUT of protocol 2 for the rules document: the 24 limits were optional members
   with presence bits when it was frozen; they are required in the contract and the bits are always set
   (`statedLimits` in `src/net/codec/common.ts`; a document without one is refused as `badValue`). No
   protocol version step and no recorded file of the wire layer changed.
5. The default rules document "receives" its fields in `DEFAULT_UNIVERSE_RULES.limits`: a rules FILE is the
   default with its own values over it (`completeRules`), so every document has the 24 fields and no file
   under `data/defs/rules` changed. `WIRE_LIMIT_DEFAULTS` reads them from the default document.

**The codec step: version 4.**
- `src/core/defs/simProjection.ts` is the simulation projection (what is OUT: a vehicle's `name`,
  `cameras`, `cockpit`, the labels of its stage groups, the label and icon of a stage, the names of its
  crew; a command module's `cockpit`, `sensorCamera` and each seat's `lookDir` / `upDir`; an engine's
  `plume` and `sound`). A seat's POSITION stays in: `structure.ts` takes the crew's g dose at it. Not
  taken out, because the decision does not name them and nothing was measured: `hatch`, a parachute's
  `canopyDiameter` and `lineLength`, the `params` of lights and antennas, `padInterface`.
- `vehicleHash` and `partFingerprint` are taken of the projection; a command part's record is seats and g
  dose; names are in the LABELS block (tag 7), which `encodeVessel` writes and `stateHash` leaves out.
- Versions 1 to 3 are read through `src/sim/vessel/migrations/legacyV3.ts`, recorded once (25 parts, 1
  vehicle; 11 parts and the vehicle have another value than before, the 14 parts without an engine or a
  command module the same). A blob of an old version written now (two tests do) is recognised by the
  old-kind value of the definition as it stands.
- Corpus: six version 4 blobs added (24); the recorder decoded all 18 earlier blobs to the state of their
  scenes under the new hash before it wrote the list. Pins: 7 added (the six blobs, the table), none
  replaced. Codec tests: 29 (23 + 6: a restyled library gives the same hash in every regime and reads
  every blob of the corpus without a migration; a name is carried and not hashed; a simulated field is not
  free).
- **The golden: `72c0893583aa427d`, it was `b8221b0fd316207e`; 596,933 steps both.** The proof: the
  mission record flown before the step, after the contract changes and after the codec step
  (`out/lead-baseline-v2/tighten/record-{before,mid,after}.json`); `--exact after --reference before`: all 17
  milestones equal; the before and after files differ in two lines, the label and the hash. The record
  after the contract changes alone still had the old hash (the event part ids and the readouts are not
  state).

**Gates.**

| Gate | Result |
|---|---|
| `npm run typecheck` | clean, both configurations |
| Headless suites, codec corpus (29), pins (3), terrain guard | 87 files pass, 2 skipped; 945 tests pass, 13 skipped (src/sim, src/session, src/terrain, src/pilot, src/net, src/core/defs, math and contracts, tools; tests/unit/sim-*, terrain-core, platform, net) |
| `npm run test:mission` | 36 of 36 at the new golden `72c0893583aa427d` |
| The whole unit suite | 190 files pass, 2 skipped; 2,333 tests pass, 15 skipped, 0 fail |
| The deprecation test (`tests/unit/fakes/deprecated.test.ts`) | passes; the rules `tick`, `target`, `pad`, `createSim` and `Sim` are taken out with their exceptions and self-test lines (their members left the contracts); `vehicles`, `cockpitCamera`, `origin`, `pause` and `html` stay; 27 per-line exceptions of 35 remain (pause 1, vehicles 14, cockpitCamera 5, origin 7), each a producer, a list of every vehicle, or a word that is another thing |
| Reference images (33; the 30 exact at 0 pixels) | 33 of 33; the 30 exact at 0 pixels, each on its first load; `shoreline`, `lunar-touchdown` and `sweep-lunar-orbit` inside their tolerances (12.8 minutes) |
| Budget compare | 10 of 10; every row under its recorded sum (-0.9 % to -8.8 %) |

**Presentation (half B).** 49 files (21 under `src`, 11 under `labs`, 16 under `tests`, `data/defs/audio/ui.json`), commit d0af519. The access module lost `revisionOf`, `targetOf`, the derived target view and every fallback for a missing block; `eventPartOf` / `findEventPart` take part keys only; the producers (the fakes, the labs' vessels and simulations, the map's synthetic snapshot) state the required members with the value they had or the value the removed fallback gave, and their events by part key; `describeResources` orders by `stageOrder`. Not pictures, and changed: the one-shot audio variant and rate of an event are seeded with its `partId` string, which is a key now (`stageFired`, `rcsPulse`, `decoupled`, `chuteInflated`, `partDestroyed`, `explosion` sound as another variant of the same set); the click watch of `ui.json` is `readouts.target` (decision D14 of the sweep), so it also clicks on a change of a vessel or port target; the MFD's target page (outside the page cycle) shows range, range rate and the speed at the approach for a body target in a real session, because the session states them. `docs/handoff/presentation-sweep.md` section 4 still names `revisionOf`, `targetOf` and the two-argument `targetNameOf`: they are gone.

**Left for the lead's decision.** (1) `src/app/game.ts`, the unload guard (`inFlight`): a session WITHOUT A SCENARIO counts as a flight under way, so the page asks before it is left unless the mission failed; with a scenario it is what it was. Whether a lobby or a menu session should arm that guard is a decision about behaviour. No site needed a decision about a missing active vessel: every use in `src` was a comparison or a lookup that already returned null. (2) The cost of presentation freedom was drawn narrowly: `hatch`, a parachute's `canopyDiameter` and `lineLength`, the `params` of lights and antennas and `padInterface` are still inside the projection (frozen), because the decision names cameras, seats, names, labels and references to visuals and audio, and nothing else was measured; each can be named in `simProjection.ts` later, but that is a hash change of its own (a codec step and a golden). (3) The fake states `targetRelativeInclination` for a VESSEL target; the contract's comment says the field is about a body. One line in `src/core/fakes/fakeSession.ts` if it should conform. (4) The three `.fspw` recordings of the wire layer (`tests/unit/net/fixtures`) were recorded when a vessel of one craft named an event's part by its instance id; they still decode and re-encode (their test passes), and a re-record would differ in those ids: for whoever records them next. (5) `tools/vehicle/site-ground.ts` surveys the first pad only; a second pad with structures needs its own survey before `fleet-data` adds one.

**For the next packages.** The LEAD NOTES of 2026-11-24 on `island-core`, `solar-system-sim`, `fleet-data`,
`shell-menu` and `capability-settings` say what changed under each. PACKAGE_RULES 7a is rewritten.

## 28. After the tighten: four lead items, and the look-2 re-recording HELD (2026-11-24, 12:30-14:00)

**Lead items (each its own commit).**
- **The terrain guard's pad groups, re-recorded after an audit** (d1b6aac). fleet-data's site files
  (c441308) gave the 24 new pads their flatten discs. Audit with the guard's own sampling and the terrain
  code's own discs: 884 heights changed (`pads:ka-lae` 289, `pads:madrakah` 594, `site:madrakah` 1), every
  one inside a new pad's disc, none in LC-1's; the Earth's `uniform` group, `site:ka-lae-lc1` and the Moon
  equal to the string; point for point and bit for bit the list fleet-data wrote. Scratch of the audit:
  `out/lead-baseline-v2/terrain-guard/`.
- **The docking port in the module unions** (d4d6d61, request fleet-data-1).
- **Pad class limits** (efc708f, request fleet-data-4 accepted): light 70 t / 2.5 m, medium 700 t / 8.5 m,
  heavy 3,000 t / 9.56 m; ARCHITECTURE 9.3 has the launches per hour by vehicle class (144 / 336 / 600).
  LC-1 still states its own 9.5 m in the site file (fleet-data's to drop).
- **The two warp levels (MIGRATION_V2 4.1c, request solar-system-sim-2): PROVEN AND HELD** (60c2da1 is the
  note only). With nine rails levels the mission flies 36 of 36 at the golden; but the clock block of every
  snapshot states the warp table, so island-core's snapshot reference
  (`tests/unit/sim-world/viewReference.test.ts`) differs in every state, and island-core holds that
  recording as the proof of its refactor. It goes in, in one commit, with that reference's re-record; two
  warp tests restate "the top level" (the request's note names the lines).
- **How the mission was verified while the shared tree's World was in flight** (island-core's uncommitted
  work gives the shared tree another hash): a clean worktree of HEAD outside the repository
  (`git worktree add --detach <dir> HEAD`), with `node_modules` and `data/tiles` linked by directory
  junctions, the change applied by the same script as in the shared tree, and the gate called by its
  path in the main tree (its locks are shared). REMOVE THE JUNCTIONS FIRST (`cmd /c rmdir <link>`), then
  `git worktree remove --force`: a recursive delete through a junction would empty the main tree's
  directory.

**The reference images under look 2: NOT RECORDED. The proof that the tree still draws the look-1 pictures
failed twice, both times on a tree that moved under the run.**
- Custody tool: `tests/browser/shell/baseline-look.spec.ts` (run in the same invocation as the gate, with
  `BASELINE_EXPECT_LOOK=<1|2>`): it reads the look the renderer says it runs on the first checkpoint of
  each page of the manifest. With `VITE_CORE_LOOK=1` both pages (the integration lab and the app) ran look 1.
- The look-1 set and its manifest are copied aside:
  `C:\Users\Shriv\AppData\Local\Temp\claude\27587f90db9339a2\ba338de1-7e7d-4ce7-bfa7-dd716f0b858a\scratchpad\baselines-look1\` (33 PNGs, `baselines.manifest.look1.json`).
- Run 1 (12:30-12:57): 12 of 33 the same (11 exact at 0), exactly the checkpoints with no vessel in view.
  Cause: `labs/integration/main.ts:461` takes the FIRST vehicle of the library when the address names none,
  and since fleet-data's 7ebd5ee that is `azimuth-pathfinder`, whose parts have no visuals: no vessel was
  drawn, the camera framed another radius, and `cabinView` had no cabin. The two app pages did not open
  (the vessel feature reports every library part without a visual: request fleet-data-2).
- THE MANIFEST NOW STATES THE VEHICLE: the 31 checkpoints of the integration lab carry
  `&vehicle=meridian-lunar` (a checkpoint must not depend on which vehicle the library lists first).
- Run 2 (13:01-13:36, with that): 19 the same (17 exact at 0), 14 differ; the app pages open
  (`sweep-app-pad` differs in 188 pixels by up to 7 levels). The vessel pictures still differ: `leo-day`
  shows a small black cone where the M-3 stack is. The vessel feature was being changed during that run
  (the fix for fleet-data-2 in `src/render/vehicle`), so nothing more can be said from it.
- NEXT, on the lead's word (the vessel feature's fix committed, the tree quiet): the look-1 gate once more
  (33 of 33, the 30 exact at 0; the pad checkpoints may legitimately show the new pads of Ka Lae: list
  them), THEN the recording of all 33 under look 2 with `BASELINE_ONLY=<all names>` and a note naming the
  decision and 1d91c88, the look at every PNG beside its look-1 predecessor
  (`C:\Users\Shriv\AppData\Local\Temp\claude\27587f90db9339a2\ba338de1-7e7d-4ce7-bfa7-dd716f0b858a\scratchpad\look-compare.cjs <look-1 dir> <look-2 dir> <out dir>` writes half-size sheets and the
  clipped-white and mean-level numbers), rule 15a, STATUS, the LEAD NOTES of `shell-menu` and
  `capability-settings`. The budget baseline is NOT re-recorded (it predates the flip; look 2 adds 0.007 ms
  to the tonemap and exposure line).

**Correction to this section (2026-11-24, 14:10).** Where the lead items above say the mission flew at "the
golden" on the clean worktree of 06b05ba, the hash was reported to the lead and written into three commit
messages and three request files as `72c0893583aa427d`. It was `f6efbe54f52a40de`: that HEAD's
`golden.json` already held island-core's re-baseline of 91119ab, and the hash had been written from memory
instead of read from the run. The request files are corrected; the commit messages cannot be. RULE FOR
THE NEXT RUN: a reported hash is read from `tests/mission/golden.json` of the tree that flew, in the same
command as the run.

**Later the same day.** Rule fields: `pads.meanCycle` (request shell-menu-1) and the island's eight
constants (request island-core-2), each with today's value; the wire's rules document carries them, and
request `lead-10` asks wire-protocol for the wire form of the SAS velocity reference and for its word on
the longer rules message. MIGRATION_V2 principle 5 counts island-core's re-baseline (seven in all). The
shared tree's mission stood at 35 of 37 at that time with golden `f0c0855ea40d8c59`: the two failures are
the trajectory guard's clamp and debris entries under formation by the join distance (island-core-1,
accepted), which the lead re-records when island-core's successor reports with its table.

**The trajectory guard after island-core's formation (2026-11-24, 15:00-15:40): AUDITED, A FINDING, NOT
RE-RECORDED.** Flown on a clean worktree of HEAD 55995c5: the mission is 35 of 37 at the golden
`f0c0855ea40d8c59` (read from that tree's golden.json); the two failures are the guard's.
- The attended craft: bit-identical to the pinned guard at 400 of 400 samples, and equal to island-core's
  own record at every vessel and every fate.
- The clamps (`samples[7..11].firstShed`, r up to 8 ulp, v 5, q 17): explained and clean. A held vessel is
  placed on the rotating Earth by one of two expressions of the same rotation, one inside the island and
  one outside; the clamps now leave the island 33 s after lift-off instead of at 27 km.
- Fairing panel 3 (511.9 m) and the Kestrel apex cover (695.8 m): the Reduced tier takes them over earlier
  than the recording did; clean.
- THE HERON ASCENT STAGE (8.6 s, 57.9 km): NOT clean. A Reduced piece is tested for the join distance and
  admitted on a position up to 59 ticks old (`src/sim/island/far.ts`, `joinInto` / `advanceReduced` /
  `release`): the stage is re-admitted at an apparent 947 m when it is 2,263 m away, displaced 1.83 km, and
  flies its entry in the Full tier that the design would not have given it. Request `lead-12`.
- Prepared and NOT installed (`out/lead-baseline-v2/trajectory-guard/candidates/`): `candidate-all.json`
  (44 leaf values in 8 entries; would give 37 of 37 but pins a value the defect produced) and
  `candidate-without-ascent-stage.json` (41 values in 7 entries; 36 of 37 until the fix). The pin of the
  guard is unchanged. `tools/dev/guard-pins.test.ts` carried another package's uncommitted pin edits at
  that time.
- MIGRATION_V2 principle 5 counts eight re-baselines, island-core's two among them, and says that the
  second one's unattended entries wait for lead-12.

**Step 4.1c, the two warp levels: IN** (c56ea35). The view reference differs in the clock block of 6 of
200 states (two numbers each), not in every state as the earlier note said; six by-design entries, the
recording untouched (request lead-11).

**From the lead and the independent review of island-core, the same evening.** The review found the same
defect as the audit above (a Reduced object re-joins with a state up to 0.49 s old); island-core's fix
round has started, and the debris fates and the golden move once more. Therefore: NOTHING of the guard is
re-recorded now (neither the clamps' five samples nor a debris entry: the audit had stopped before any);
the three debris entries are recorded only from island-core's NEW table, on the lead's word; MIGRATION_V2
principle 5 counts SEVEN and holds formation open (the hash `f0c0855ea40d8c59` is provisional). Two more
things from that review that concern the lead's own tools: (1) `sampleDifference` in
`tools/sim/trajectoryGuard.ts` returns at the first difference, so while a clamp row is red the suite
checks the attended craft only up to that sample (island-core is changing it to report all; the audit
above compared all 400 samples with its own script); (2) one read-out of the mission record did not
reproduce between a committed record and a re-flight of identical state (`LUNAR_ORBIT.data.radarAltitude`
104688.159 against 104688.063): until island-core reports the cause, an EXACT comparison of two records
is evidence for the states and the elements, and NOT for the read-outs.

**The harness's page server is frozen at the start of a run (2026-11-24, 15:00).** It had no watcher and no
hot reload since 2026-11-11 (`watch: null`, `hmr: false`): it never reloaded a page. What ruined runs was
that it transformed a module at its FIRST REQUEST and read the definition files from disk at EVERY page
load, so a run on a tree that others were saving in saw part of one state and part of another (the lead's
own look-1 gate saw fleet-data's new vehicles arrive that way). Now `tests/browser/globalSetup.ts`
transforms every module the pages can load before the first test (the module scripts of index.html and of
every labs/<name>/index.html, then everything they import, also by a literal dynamic import), the data
plugin serves /defs from a copy made when the server starts (`FSP_FREEZE_DEFS`,
`tools/server/dataPlugin.ts`), and at the end of the run the harness prints the files saved and the commits
made under it. NOT frozen: the HTML files, tile and sky data, a module only a non-literal dynamic import
reaches, the spec files. Proof: `tests/browser/shell/harness-freeze.spec.ts` saves `labs/harness/probe.ts`
during the run and gets the module as it was, from a request and from two fresh page loads; the unit test
of the data plugin does the same for definitions in a temporary directory. The proof run's line:
`page server frozen at the start of the run: 503 modules from 18 pages in 861 ms`. PACKAGE_RULES 14a says what a runner may rely on.
- The harness keeps the frozen text ITSELF and answers every request for such a module in front of the
  server's own handling (`freezeModules`): the server's own cache alone gave the probe module in its saved
  form in one of the first proof runs (two spec files in the run, a page of another spec loading at the
  same time), so it is not relied on. The freeze takes under a second (about 500 modules of 18 pages).
  Three runs after that change, each with the template lab's spec beside the proof: all pass.
- Seen on the way, not the lead's: `tests/unit/fakes/deprecated.test.ts` is red on `labs/shell/main.ts:160`
  and `tests/unit/fakes/menuStores.test.ts:77` (a vehicle looked up by a value: shell-menu) and on
  `index.html:106` (a module script written into the page, `data-fsp-gate`: capability-settings).

**The look-1 proof, third run (2026-11-24, 15:22-15:50; the frozen page server; HEAD 89b78c6 at its start).**
Custody: look 1 on both pages. 39 files were saved and 6 commits made under the run; the pages saw none.
24 of 33 the same (the 21 exact ones at 0 pixels, the three tolerance ones inside theirs). Nine differ:
- KA LAE'S GROUND (fleet-data's pad list, c441308): `pad-noon` (5,073 px by up to 55 levels, the band of
  ground toward the horizon right of the pad), `pad-sunset` (6,381 px by up to 29, the same band),
  `ascent-10km` (5 px by 1 level at the lower edge) and 188 px at the left edge of `sweep-app-pad`.
- THE HUD'S WARP LADDER (step 4.1c, c56ea35: two more chevrons; a strip at x 43-159, y 62-69 of 595 to 633
  px): `sweep-hud-leo`, `sweep-separation-debris`, `sweep-rails-warp`, `sweep-app-cockpit`, `sweep-app-pad`
  and 625 px of `sweep-map-translunar`.
- A THIRD CAUSE, WHICH HOLDS THE RECORDING: `sweep-map-translunar`, about 21,600 px in the map. The
  prediction draws an encounter on a later revolution (a second "Enter Moon" 28 days ahead, an apoapsis of
  671.5 Mm, one more outer patch, "+4" where it said "+2"): solar-system-sim's three-period encounter
  search (commit 9346808, request solar-system-sim-1 item 1; the same change the view reference lists as
  by design for the `patches` block of twelve qa-translunar states). No vessel, sky, Moon or sea moved
  in any checkpoint.
The recording under look 2 waits for the lead's word on that third cause. Tools: `diff-where.cjs` (count,
box and grid of the differing pixels, and a half-size sheet) beside `look-compare.cjs` in the scratchpad.

**The trajectory guard (the lead, 15:40): do not re-record and do not count yet.** island-core's fix round
moved the golden to `27dd19a26303c181` (b9f1e8d) and a third builder moves it once more; island-core hands
over a FINAL debris table when it closes, and the audit and the one re-record are made from that tree. To
ask in that audit: why the Lyra-A engine no longer exists as a piece (the tier, or a lost break-up). The
EXACT comparison of mission records excludes `LUNAR_ORBIT.data.radarAltitude` until request island-core-3
(the band-limited terrain height depends on the resident tiles) is answered.

## 29. The reference images under look 2 (recorded 2026-11-24 16:05-16:41; verified and committed 2026-11-30)

**Recorded.** All 33, in one gate run of 37.8 minutes on the frozen page server (the pages were served the
tree as it stood at the run's start, HEAD aab1622; 30 files were saved and 7 commits made under the run,
island-core's 5c9b853 among them, and the pages saw none). The custody spec read look 2 from the renderer
of both pages in the same run. Three loads each; every load met the two-identical-captures rule (the
discarded lead-in capture differed from the capture used in up to 167 pixels in the stepped scenes, as
under look 1). 30 are `exact`; the three that are not keep their reasons and owners (`lunar-touchdown`
lead-8, `shoreline` lead-9, `sweep-lunar-orbit` core-7; none changed its kind). Every note names the
decision and commit 1d91c88 and says which tree was served; nine notes name a second cause (the pad list
of fleet-data: `pad-noon`, `pad-sunset`, `ascent-10km`, `sweep-app-pad`; the warp levels of step 4.1c:
`sweep-hud-leo`, `sweep-separation-debris`, `sweep-rails-warp`, `sweep-app-cockpit`, `sweep-app-pad`,
`sweep-map-translunar`; the three-period encounter search: `sweep-map-translunar`). The `commit` field of a
record is the HEAD when the picture was written, which moved during the run (8d552bb to d904064).
**Verified on 2026-11-30** (the session had been cut off after the run): every PNG on disk is the one its
manifest entry names (sha256), all from the one run; `tools/dev/baseline-logic.test.ts` 14 of 14; THE
SELF-CHECK UNDER LOOK 2 on the tree as it is (HEAD d904064 with twelve uncommitted files of shell-menu's
served): 33 of 33, the 30 exact ones at 0 pixels on the first load, the three others at 0 as well. So
island-core's Armed-tier commits moved no checkpoint of the real simulation.
**The PNGs for the baselines branch: all 33 files of data/baselines are new.** The look-1 set is in
`C:\Users\Shriv\AppData\Local\Temp\claude\27587f90db9339a2\ba338de1-7e7d-4ce7-bfa7-dd716f0b858a\scratchpad\baselines-look1\` with its manifest, and on `baselines/2026-11-17`.
**The budget baseline is not re-recorded**: it predates the flip (look 2 adds 0.007 ms to the tonemap and
exposure line); PACKAGE_RULES 15a says so.

**What is NOT simply the same picture through the new curve, per package** (every picture was looked at
beside its look-1 predecessor; numbers are of the 1280 x 720 picture: mean display level, share of pure
white, share with a clipped channel):
- **Core (the meter's sky hold) with the ocean**: `ocean-climb-2m` and `ocean-climb-200m`, the sea under
  an overcast sky, are much darker: mean level 137 to 57 and 115 to 64. The sky keeps its detail (it was
  white); the sea is near black. A camera would not give a sea that dark at midday overcast.
  (`splashdown` and `parachute-descent`, also overcast, did not move: 71 to 72, 83 to 84.)
- **Core (the meter's sky hold) with the atmosphere**: `pad-sunset`: mean 119 to 62. The sky is held and
  the ground and the stack are near black; 2.3 % of the frame has a clipped channel in the glow beside
  the sun.
- **Atmosphere (cloud tops)**: `ocean-climb-400km`: 22.6 % of the frame is pure white (0 before): the cloud
  deck from orbit is one white shape, its relief gone. `ocean-climb-20km`: the cloud bank in the
  foreground is near white with little relief left (clipped channel 0.94 %). In `leo-day`,
  `leo-nadir-day` and the HUD views the cloud tops are whiter and keep their relief.
- **Cockpit**: `sweep-cockpit-leo`: the attitude display of the left screen is washed out to white and
  yellow (the sky half of the ball is gone) and two annunciator lamps are white where they had a colour;
  4.6 % of the frame is pure white (0.1 % before). `sweep-app-cockpit`: the sky in the cabin's window
  clips (4.3 % of the frame with a clipped channel, 0.06 % before). `lunar-surface-cockpit` is fine.
- **vfx**: `reentry-peak-heating`: the bow of the sheath has a white core where it had a pink and orange
  gradient (pure white 0.05 to 0.22 %). The plumes of the ascent views and the canopies are the same
  picture.
- **Sky / planet**: on the night side the city lights have slightly larger white cores (`leo-night` pure
  white 0.06 to 0.32 %, `leo-terminator` clipped 0.71 %). Minor.
- **Vehicle, terrain, the Moon, the map, the HUD**: the same pictures through the new curve (white
  hardware and the lit Moon brighter, with their detail).
Tools: `C:\Users\Shriv\AppData\Local\Temp\claude\27587f90db9339a2\ba338de1-7e7d-4ce7-bfa7-dd716f0b858a\scratchpad\look-compare.cjs` (numbers and half-size sheets, look 1 left and look 2 right),
`stack-sheets.cjs` (three to a page), `diff-where.cjs`, `p0-verify.cjs` (the recording against its files).
TOUCH-UPS: a checkpoint that a package legitimately moves is re-recorded alone with
`BASELINE_RECORD="<note>" BASELINE_ONLY=<name> BASELINE_EXPECT_LOOK=2 ... baseline-look.spec.ts baselines.record.spec.ts`.

**2026-11-30, after the recording.** `UniverseRules.claim.seatReach` (27,000 m; request island-core-5,
part 1), with the wire's rules document; ARCHITECTURE 6.2 and 13.4 and MIGRATION_V2's row 4.1a record the
lead decisions of island-core's fix round (the Reduced tier for debris only; the Armed tier event-driven;
threshold outcomes and a pose correction as operations, at most one per member per control tick).
**THE TRAJECTORY GUARD IS STILL NOT RE-RECORDED, on the lead's order.** island-core's golden stands at
`eed7f024d2b5831e` (5c9b853) and moves once more with its last change: the live altitude read-out becomes
a deterministic function of state, the scripted pilot reads it, so the ATTENDED flight moves and is
proven by the ENVELOPE comparison, not the exact one. On the lead's word, once: audit and re-record the
WHOLE guard (attended samples and debris entries together), update its pin, and count every re-baseline
of island-core's in MIGRATION_V2 principle 5 with its proof. The debris table to audit is in
`docs/handoff/island-core.md` section 6 (clamps at samples 7 to 11 by up to 8 / 5 / 17 ulp; fairing panel
3 +0.100 s and 511.9 m; the Heron ascent stage -28.633 s and 262,838 m; the Kestrel apex cover -1.567 s
and 695.8 m; the Lyra-A ascent engine's row removed). TO FIND OUT in that audit: why the Lyra-A engine no
longer exists as a piece (the tier, or a break-up that is lost). The audit of 2026-11-24 and its tools
are in `out/lead-baseline-v2/trajectory-guard/`; fly on a clean worktree of HEAD (junctions for
`node_modules` and `data/tiles`; remove the junctions first), and read every hash from the tree's
`golden.json` in the command that flew.

## 30. The trajectory guard re-recorded once, the count of principle 5, STAGE_SEP_1, the QA scenarios (2026-11-30)

**The whole guard, re-recorded once** (request island-core-6; island-core finished at fcc609c, golden
`d534fd6218d2189d`, 596,915 steps). Audit first, on clean worktrees (scratch and tables:
`out/lead-baseline-v2/trajectory-guard-2/`; open `f-analysis-new.txt` and `d-compare-old-new.txt` first):
- THE ATTENDED CRAFT: samples 0 to 202 of the old guard are equal to the bit; the flight's state is equal
  through control tick 108,676 and parts at 108,677, on the first unsaturated pitch command of the braking
  turn (0.9068829031 before, 0.9068829762 now). The pilot's `landingState` filters the altitude read-out
  into the height its braking guidance points by; the read-out is the stable surface since the lead's
  decision on island-core-5 (`IslandEnv.terrainHeight`). The read-out already differed at 18,861 earlier
  control ticks with the state equal, because no earlier phase reads it. 214,903 control ticks now.
- THE HERON ASCENT STAGE, -28.492 s and 262,774.6 m: the Reduced tier flies it whole from the top of the
  air (139.99 km) as a point mass with one lumped temperature and removes it at 88.9 km after 94 half-second
  steps; the old recording flew its entry at full fidelity, where the tank failed 13.6 s later and the
  recorded row timed the 80 kg remnant. Shares: the tier -28.633 s / 262.9 km (of which -8.567 s / 57.9 km
  came with formation and its stale re-join, the rest with the fix b9f1e8d); the stable surface and the
  hand-over instant nothing; the capsule's own later flight +0.142 s / 236 m. The same kind of event on
  the same entry pass. (island-core's table prints 262,756 m; the guard's formula and island-core's own
  record give 262,774.6 m.)
- THE LYRA-A ENGINE HAS NO ROW, AND THAT IS INTENDED: the stage only ever entered the island through the
  stale re-join (on the state of the tick it stays 2,254 to 2,353 m from the capsule for all 1,410
  formation passes; the join distance is 1,000 m), broke up there, and the engine was a product of that
  break-up. The Reduced tier has no structural model (v1's, unchanged). Commit b9f1e8d says so; request
  lead-12 foresaw it; the lead ruled it on 2026-11-30 with the second review's probe, whose numbers the
  audit's own probe reproduced one for one.
- THE KESTREL APEX COVER, -1.767 s and 3,597.9 m: the capsule's own moved flight (shed 2,978.7 m away and
  0.233 s earlier); its tier history is unchanged and the tier's share is still 695 m.
- MERIDIAN M-3, +0.067 s and 167.5 m, inside the guard: its conic meets the stable surface of the Moon.
- THE CLAMPS: every sample is one of the two expressions of one rotation; against the old recording they
  differ at its samples 7 to 11 only (up to 8 / 5 / 17 ulp).
Recorded with `tools/sim/trajectoryGuard.ts --record`: 400 samples at control ticks 0 to 214,902, nine
fates, three survivors; pin `86b9d81bece46de0f760c90ae9455eb3c3a055b4716dae0bad299980b60b0569`.
**The mission: 39 of 39** on a clean worktree of HEAD ffb3be9 with the new guard and the re-captured
scenarios; golden `d534fd6218d2189d`, 596,915 steps, read from that tree's `golden.json` in the command
that flew.

**The four QA scenarios** (6a92d60): the same situations a little later or elsewhere (qa-lunar-surface 51 g
lighter; qa-trans-earth +0.200 s, 1.68 km; qa-entry +0.142 s, 0.52 km; qa-drogues -0.233 s, 3.08 km). No
reference image reads them. The wave-3 view reference drives the starts of its recording from frozen
copies. Browser specs that open those four files (app, cockpit, chase framing, curve A/B, pad pools,
atmosphere integrated, ocean warp-splash, vehicle game) will show other screenshots on their next run;
the wire fixture `entry-chutes` was recorded from the old qa-drogues and still passes.

**Principle 5 counts twelve re-baselines, ten of them made** (MIGRATION_V2): the tick grid, the id and
codec change, tick-pure state, the tighten, and island-core's six: 91119ab `f6efbe54f52a40de` (Armed
tier; exact 17 of 17), 2e23f69 `f0c0855ea40d8c59` (formation; exact 17 of 17), b9f1e8d `27dd19a26303c181`
(Reduced re-join at the tick; 17 of 17 but the one read-out `LUNAR_ORBIT.data.radarAltitude`, on which the
tool exits 1), 5c9b853 `eed7f024d2b5831e` (Armed event-driven; exact 17 of 17), 96f5a9d `dc750893aa3070a2`
(the read-out a function of state; nine milestones exact, then the envelope against the flight before:
17 of 17), fcc609c `d534fd6218d2189d` (every query of a step on the stable surface; the same). Each
comparison was re-run on the record files of `tests/mission/rebaseline/` on 2026-11-30. For the last two
the envelope against the flight before is a sanity bound only (its allowance contains the offset between
v1 and tick-pure); their proof is the nine exact milestones, the small size of what moved, and the gates.
The exclusion of that one read-out is a ruling of this hand-off, NOT in the tool: `compareExact` compares
every field. Seen and not explained: `LUNAR_TOUCHDOWN.data.gLoad` differs in the 16th digit between the two
records of hash `b8221b0fd316207e` (2026-11-12 and 2026-11-24).

**THE STAGE_SEP_1 LINE: not red in the mission, and not a fault; the lead decides what follows.**
- What is "red" is the checker's exit code: `record-mission-baseline.ts --envelope` against the v1 baseline
  prints "OUTSIDE: event time differs by 0.042 s, allowed 0.033 s". The mission's own assertion
  (`tests/mission/full-mission.test.ts` 409-444) allows a row that is outside by event time alone the
  pilot's lead of 3 ticks more, and passes: "THE RULE (accepted by the lead, 2026-11-12)".
- It dates from tick-pure state (ac2fb78, 2026-11-12), not from island-core: control ticks became due at
  whole multiples of four ticks and the start tick is 1 mod 4, so the pilot acts 3 ticks after the start
  and every ascent milestone moved by exactly 3 ticks (STAGE_SEP_1 from +2 to +5 ticks against v1).
  That re-baseline's proof table had the row and reported it outside by event time alone; every exact
  comparison since has the milestone equal (761.925 s in every record from 2026-11-12 to today).
- "Allowed 0.033 s" is twice the controls' largest difference there (0.0333335 s), which coincides with
  the floor of one control tick. The flight is at 5.002 ticks of 1/120 s against 4: 2 that the v1 controls
  contain plus the 3 of the pilot's lead, exactly. The v1 controls shift the start and not the control
  phase, so they cannot contain that lead.
- RECOMMENDATION (the research's, passed to the lead): do not re-anchor now and widen nothing; keep the
  v1 anchor with the rule of 2026-11-12, and if the line should stop being reported, give the CHECKER the
  same optional lead the test has (event time only), so that tool and test agree. A re-anchor would need
  a new reference from the final tree and four control flights shifted by 1 to 4 ticks, and the two
  re-baselines still planned (4.3 bit-exact, 4.4 at 1e-9) do not use the envelope.

**The image gate on the final tree (2026-12-01, HEAD 86bd452 at the run's start; look 2 read from both
pages; 17.9 minutes).** 30 of 33 the same: 27 exact at 0 pixels and the three tolerance ones inside
theirs. THREE DIFFER ON EVERY LOAD, in the whole frame: `pad-sunset`, `ocean-climb-2m` and `ocean-climb-200m` (mean difference 71, 60 and 56 levels).
They are the three frames that look 2 had made much darker, and the cause is commit 7a33550 of 2026-11-30
("the sky rule of look 2 holds the sky at the cost of one stop at most", lead decision): the meter's
tuning, not the flight. NO checkpoint moved with island-core's final flight or with the four re-captured
scenarios: the six on the real simulation (`sweep-hud-leo`, `sweep-cockpit-leo`, `sweep-separation-debris`,
`sweep-lunar-orbit`, `sweep-map-translunar`, `sweep-rails-warp`) and the two app pages are at 0 pixels, and
no checkpoint reads a scenario file that changed. NOT re-recorded, on the lead's order: the shared-code
maintainer is still tuning and names the checkpoints that move with it; ONE re-record of that list
follows on the lead's word (`BASELINE_RECORD="<note>" BASELINE_ONLY=<names> BASELINE_EXPECT_LOOK=2` with
`baseline-look.spec.ts` and `baselines.record.spec.ts` in one invocation). STATUS and PACKAGE_RULES 15a
name the three so that the gate's users do not take them for theirs. The page server served 7 uncommitted
files at that run's start (the render core's quality code and two files of universe-directory's among
them), and 83 files were saved and 14 commits made under the run; the pages saw none of those.

## 31. A terrain refusal must not hang a runner (2026-12-01; request universe-directory-3, item 1)

- THE SCRATCH DIRECTORY IS NOW `C:\dev\fable-space-game\out\scratch\lead-records\` (git-ignored). The old one
  under the user's temp directory is gone, with the look-1 copies and the tools that were in it; the look-1
  reference set survives on the branch `baselines/2026-11-17`.
- The contract: `LocalSession.held`, `LocalSession.terrainRefusal()`; `TerrainRefusal` and
  `terrainRefusalText` in the terrain contract; the rule "ask for a refusal after every call of
  `terrainPending()`" in the terrain protocol, right whether a refusal leaves the pending promise open or
  settles it (a builder is changing the terrain policy to the second).
- The runners: `awaitSessionTerrain` (src/pilot/runner.ts); the headless loop stops with the reason
  `'terrainRefused'` and the sentence; `tools/sim/flyFrames.ts` throws.
  `tests/unit/pilot/terrainRefusal.test.ts` (11 tests) flies both behaviours.
- NOT edited: `src/sim/island/terrainPolicy.ts` (the request's resolution says what its owner can make one).
- HOW IT WAS COMMITTED: three of the files also carried other packages' uncommitted hunks (the terrain
  contract, the fake session, the sim-world helpers), so the two commits were built as patches of the
  lead's hunks only (`r8-patches.cjs` in the scratch directory), applied to a clean worktree of HEAD for the
  proof and to the index for the commit: what was flown is what was committed.
- A WORKTREE INSIDE THE REPOSITORY (`out/scratch/lead-records/<name>`) needs no `node_modules` link: modules
  resolve from the parent directories; call the main tree's binaries by path
  (`node <repo>/node_modules/vitest/vitest.mjs run` with `MISSION=1` for the mission,
  `<repo>/node_modules/.bin/tsc`). It still needs the `data/tiles` junction: remove it with
  `cmd /c rmdir` BEFORE `git worktree remove`.
- The mission on that worktree (HEAD bba27c2 plus the two patches): 39 of 39, golden `d534fd6218d2189d`,
  596,915 steps, read from that tree's golden.json in the run's command; both configurations typecheck.
- STILL WAITING on the lead's word: ONE re-record of the stale reference images (`pad-sunset`,
  `ocean-climb-2m`, `ocean-climb-200m` and whatever the display-curve candidate moves).

## 32. The flip to look 3 and the one re-record (2026-12-01, 20:10 to the end of the evening)

(Read with section 33: since 2026-12-02 the shipped curve is called look 3 and is `corelook=3`, the core's
renaming. Where this section says "3c", `corelook=6` or `DEFAULT_LOOK` 6 it uses the names of its day.)

The lead's order: a pre-audit under look 2 on today's tree with every difference traced to a commit; the
flip of the default (`DEFAULT_LOOK` 6, the maintainer's candidate "3c") by the recipe of
`docs/handoff/core-support.md` section 19; the two pinned pages unpinned; all 33 recorded once under the new
default with the re-baked tiles; the budget baseline re-recorded with a row statistic that can carry a 3 %
line. The golden file's two tile-identity lines are NOT touched (the user's consent; MIGRATION_V2 principle 5
says since e066e828 that they record the data's identity and are not a re-baseline of the flight).

### 32.1 The pre-audit under look 2 (the gate, 20:48 to 21:14)

`BASELINE_EXPECT_LOOK=2 node tools/dev/heavy.mjs --class=gpu -- npx playwright test
tests/browser/shell/baseline-look.spec.ts tests/browser/shell/baselines.record.spec.ts --project=functional`
(log `out/scratch/lead-records/preaudit-look2.log`). Pages frozen at HEAD f3a3aee with five uncommitted files
in what pages load (`data/defs/render/quality.json`: the calibration's two CPU reference numbers; four files
of `src/universe`); both pages ran look 2; tiles on disk during the whole run: Earth `2344143b520fd3c4`,
Moon `76a83c421fcae8c9` (both steps of the re-bake). 26 of 33 the same, 7 differ on every one of three loads:

| Checkpoint | Result | Where | Cause |
|---|---|---|---|
| `pad-sunset` | 921,600 px, up to 138 | the whole frame (exposure) | the meter of look 2: the sky rule 7a33550, and ff09ca5 (the rule's stop counts from the frame's own target), which took part of it back (it was up to 173 at 7a33550 alone) |
| `ocean-climb-2m` | 921,600 px, up to 121 | the whole frame | the same two commits |
| `ocean-climb-200m` | 921,600 px, up to 115 | the whole frame | the same two commits |
| `translunar-earth` | 264 px, up to 6 | one patch of the disc, x 530-559, y 279-324 | the re-baked tiles: the Earth's resident levels (terrain-artefacts befaad27, from the repair 62cb2260) |
| `translunar-moon` | 2,933 px, up to 10 (mean 1.1) | single pixels all over the disc, dense at the south cap | the Moon's re-bake: the polar caps 0f49bf72 and the resident levels befaad27 |
| `lunar-terminator-20000km` | 909 px, up to 15 | x 554-644, y 197-572: the limb at the caps, nearly all at the south | the same |
| `lunar-terminator-5000km` | 681 px, up to 23 | x 521-648, y 596-677: the south cap | the same |
| `pad-noon` | SAME on load 2; load 1 another state: 1,527 px, up to 4, x 0-605, y 206-259 | a thin line across the far sea | no commit: request lead-9 (the far sea's second state) |
| `lunar-touchdown`, `shoreline`, `sweep-lunar-orbit` (not exact) | same within their tolerances (0.763 %, 0.209 %, 0 % of the pixels) | | |
| the other 22, the LEO views and `sweep-app-pad` among them | same, 0 pixels on the first load | | |

Not as the terrain builder expected: the LEO views (`leo-*`, `sweep-hud-leo`, `sweep-cockpit-leo`,
`sweep-separation-debris`) show NO changed pixel. For the terrain builder to say: in `translunar-moon` the
changed pixels are not only at the caps but single pixels by one level across the whole disc (0.32 %);
either a quantity of the whole body moved or the resident patches reach further than the caps. To the eye
the Moon is the same picture.

### 32.2 `sweep-app-pad`'s 279 pixels: no commit, no HUD panel - the far sea's second state (lead-9)

The maintainer's sheet batch of 20:05 reported 279 pixels in one box at the right edge (x 1109-1279,
y 227-265) and took it for a HUD panel. It is neither a wanted change nor a new fault:

- The gate of 20:48 drew the reference TO THE BIT on its first load, with every candidate commit in the tree
  (804ade40 the menu's shade, 72e5f709 / 5a182ba2 the shown altitudes, b414a4b4 the bound by place, 6fd04a8c
  LC-1's limit, 1c4ebd58).
- The same 279-pixel picture, to the bit (sha256 `d2d25fbd39e943d6`), was already drawn at 00:20 that day,
  before any of those commits, by a gate run of the maintainer's on a page server frozen at c773848: "OTHER
  STATE OR MOVED (load 1 of 3): 279 pixels differ, by up to 6", then "same on load 2"
  (`out/core-support/meter2-after.log`). One tree, two pictures; the batch of 20:05 was one load and landed on
  the second.
- Where: two thin, slightly sloped bands of the far sea in the sun's glitter (y 227-233 and y 255-265, out to
  the frame's edge). 233 of the pixels are bare sea between and beside two HUD boxes (up to 6 levels), 46 lie
  under the slightly translucent body of the RESOURCES panel (1 or 2 levels). Between the bands nothing
  differs, in the sea or under the panel; the panel's opaque title, its text and the stage tile are identical.

It is the line across the far sea of request lead-9 (open since 2026-11-16; owner: the ocean, with
terrain-render's far water sheet), which had not shown in the app's page before; the request has the note.
Consequence for everyone who compares ONE load of a far-sea view (a sheet batch, an A/B): a difference of a
few hundred pixels just under the horizon is repeated before it is believed. The gate's three loads for an
exact checkpoint exist for this.

### 32.3 The flip (commit 92a7368d, 21:16)

Prepared in a worktree and applied as one patch (`out/scratch/lead-records/flip.patch`, six files): the one
line (`DEFAULT_LOOK = 6`; the switch numbers stay, the renaming of 3c to "look 3" in the shader's text
generator is NOT made: `corelook=3` is still a rejected candidate, so the documents say "look 3c" where a
switch number could be meant), RENDER_API 13.1 (the head, the greys row, "The curve of look 3c", the
candidates as history), NOTICE-core-7 ("The flip to look 3c"), and the expectations that name the default or
hold a level above sunlit white: `tests/unit/render-core/tonemap.test.ts` (the default is 6; equal to look 2
to the bit at and under sunlit white, never brighter above), `exposureGovernor.test.ts` (the cabin's 5 % sun
patch: over 254.9 with look 2 pinned, 252.2 with the default) and the render core's browser spec
`tests/browser/render-core/scrim.spec.ts` (the page's look is 6; not run in this session). NOTHING ELSE
moved: the render core's and every feature's unit suites on the flipped tree, 100 files, 1,075 tests pass
(1 skipped as before); typecheck clean in both configurations. Greys of look 3c, of 255: 117 / 161 / 190 /
224 / 241 / 245 at 0.18 / 0.36 / 0.52 / 0.75 / 0.93 / 1.0 pre-exposed as look 2, then 247 / 249 / 250 / 253 /
254 / 255 at 1.3 / 1.86 / 2.33 / 4 / 8 / 16 (look 2: 253, then 255).

### 32.4 Pinned exposures

`ocean-climb-20km` and `ocean-climb-400km` lost `&ev=14` (script `m1-unpin.cjs`; their `exposure` line says
the meter chooses since this recording). Three other pages pin an exposure; NOT changed, for the lead:

| Checkpoint | Pin | The meter's own target | |
|---|---|---|---|
| `lunar-terminator-20000km` | 13 | 14.26 | 1.3 stops darker if unpinned; the pin is "as the terrain's terminator specs" and keeps the two distances at one exposure |
| `lunar-terminator-5000km` | 13 | 13.15 | the meter would choose nearly this |
| `shoreline` | 14 | 14.58 | 0.6 stop darker if unpinned; "as the water specs"; not exact (lead-9) |

### 32.5 The recording (22:14 to 23:01) and the self-check (23:03 to 23:18)

The window in which the gate was red for everyone: from the flip (21:16:49) to the commit of the manifest
with STATUS and rule 15a (a5ee3037, 23:02:59); 55 minutes of it were the queue for the one GPU slot behind
another package's bench run.

`BASELINE_RECORD="<note>" BASELINE_ONLY=<all 33> BASELINE_EXPECT_LOOK=6 node tools/dev/heavy.mjs --class=gpu
-- npx playwright test tests/browser/shell/baseline-look.spec.ts tests/browser/shell/baselines.record.spec.ts
--project=functional` (log `out/scratch/lead-records/record-look3.log`; the note is in
`record-note.txt` and in every entry). Pages frozen at HEAD 99db0ef, no uncommitted file in what pages
load; both pages' renderers read look 6; tiles Earth `2344143b520fd3c4`, Moon `76a83c421fcae8c9` before and
after, and in every entry's tile snapshot. Between the pre-audit's tree and this one the presentation paths
moved only in the menu's shell, the bench lab and the terrain's rock level, which capability-settings took
out again (dfd95c65: a factor that was 1 at full quality); the check below shows that no picture moved
with them. Every checkpoint: a lead-in capture thrown away, two that must agree, three fresh loads.

- 32 of 33 came out as before: 29 exact at the first attempt, `lunar-touchdown` (lead-8), `shoreline`
  (lead-9) and `sweep-lunar-orbit` (core-7) on their tolerances with their reasons kept.
- `pad-sunset`: its three loads were NOT one picture (0.109 % of the pixels by up to 8 levels: the far sea's
  second state, request lead-9). Recorded again twice by itself (`record-pad-sunset-2.log`, `-3.log`; the
  empty `notExact` the recorder had written taken out of the manifest between them): six loads in a row one
  picture, sha256 `ebfb2837502bacf5`: EXACT. So 30 exact, 3 not, as in the look-2 set.
- The self-check under look 6 on HEAD a5ee303 (`selfcheck-look3.log`, 15.4 minutes): 33 of 33. 32 on the
  first load (the 29 exact ones at 0 pixels; `lunar-touchdown` 0.160 % of its pixels, within its tolerance;
  `shoreline` and `sweep-lunar-orbit` at 0). `ocean-climb-2m` on its SECOND load: its first was another
  state, 83,779 pixels by up to 8 levels, a speckle of one level over the whole frame, sky included. That
  is new in size and it has a reason: the page meters, the meter's overcast rule follows the frame's mean,
  and the scene's second state moves the exposure by a hair, which flips the rounding of one pixel in
  eleven. The cause is still lead-9's (the request has the note); what it means for the gate is that a
  metered sea view's second state is no longer "a few hundred pixels under the horizon".

What moved against the look-2 set, measured on the PNGs (`sheets.cjs`: old | new at half size under
`out/scratch/lead-records/sheets/`, with the count of pixels that differ WHERE THE OLD PICTURE STOOD UNDER
SUNLIT WHITE, every channel under 245: the new curve is the old one there):

| Checkpoints | Pixels that differ | Of them under white | Why |
|---|---|---|---|
| `leo-nadir-day`, `sweep-map-translunar` | 0 | 0 | nothing over white: the same file, the same hash |
| `pad-noon`, `ascent-cloud-deck`, `ascent-10km`, `ascent-40km`, `leo-day`, `leo-terminator`, `leo-night`, `leo-nadir-night`, `lunar-orbit-low-sun`, `lunar-surface-cockpit`, `reentry-peak-heating`, `parachute-descent`, `splashdown`, `shoreline`, `sweep-hud-leo`, `sweep-separation-debris`, `sweep-lunar-orbit`, `sweep-rails-warp`, `sweep-app-cockpit` (19) | 0.004 to 4.7 %, none brighter | 0 | the curve alone |
| `sweep-cockpit-leo` | 9.5 % | 1 pixel by 1 level | the curve (the one pixel: at 1225,105; not looked into) |
| `sweep-app-pad` | 0.53 % | 1,248, x 1081-1233, y 218-275 | the curve under the HUD's translucent boxes over the sun's glitter (the scene is over white there, the composite under it) |
| `lunar-touchdown` | 0.41 % | 1,479 by up to 5 | the curve, and its dust (not exact, lead-8) |
| `translunar-earth`, `translunar-moon`, `lunar-terminator-20000km`, `-5000km` | 0.03 / 0.32 / 0.10 / 0.09 % | 263 / 2,933 / 909 / 681: the pre-audit's pixels | the re-baked tiles (and nothing of the curve but a few limb pixels in the terminators) |
| `pad-sunset`, `ocean-climb-2m`, `ocean-climb-200m` | 100 %, brighter (mean level 62 to 115, 57 to 115, 64 to 118) | nearly all | the meter's sky rule, and the curve in the sky |
| `ocean-climb-20km`, `ocean-climb-400km` | 100 % and 52 %, darker (mean 172 to 123, 106 to 74) | most | the meter instead of the pin (EV100 15.11 and 15.58 where it was 14), and the curve |

(The commit message of a5ee3037 says "to the bit in 24 checkpoints"; the count is 21: the two identical ones
and the nineteen of the second row.)

### 32.6 What the pictures show that is not simply the same picture through the new curve

Looked at every one beside its look-2 predecessor (the half-size sheets; the details at full size:
`sheets/detail-*.png`). The items of the look-2 list (section 29), each better, same or worse:

- **Cockpit: the attitude display** (`sweep-cockpit-leo`): BETTER. It was a white and yellow ball with the sky
  half and the ladder gone; it is pale blue over pale orange with the ladder and the horizon readable. Still
  pale (the display stands over sunlit white in that cabin exposure: the cockpit's own finding stays). The
  lit annunciator lamps have a colour again. Pure white 3.35 to 0.12 % of the frame.
- **Cockpit: the window** (`sweep-app-cockpit`): BETTER. The sky in the window keeps its blue to the top
  where it ran to white-cyan. `lunar-surface-cockpit`: the same, the sunlit ground a little less flat.
- **vfx: the sheath's core** (`reentry-peak-heating`): SAME, a little better: still a white core in a pink
  edge (pure white 0.18 to 0.06 %); the pink and orange gradient of look 1 is not back. The plume
  (`ascent-10km`): a cream gradient in the core where it was blank white; its yellow and orange edge as it
  was. Canopies: the same.
- **Sky / planet: city lights** (`leo-night`, `leo-nadir-night`): slightly BETTER: smaller white cores
  (0.27 to 0.10 %), the warm colour runs further in.
- **Atmosphere: cloud decks.** `ocean-climb-400km` and `ocean-climb-20km`, now exposed by the meter: BETTER in
  relief (pure white 8.7 % to 0; every part of the deck has shape) but the deck reads LIGHT GREY, not white:
  from 400 km its median is 179 of 255 and its brightest pixel 209; from 20 km median 147, brightest 218.
  The meter leaves a stop of room over a frame that is mostly sunlit cloud. `leo-day`: the cloud tops the
  same, a few less blank. `ascent-*`: the same.
- **Core (the meter) with the ocean**: `ocean-climb-2m`, `ocean-climb-200m`: the sea is readable again (it was
  near black in the look-2 set), and THE OVERCAST SKY IS A NEARLY BLANK PALE BAND: the whole sky between
  levels 244 and 254 at 2 m (median 247), 237 to 253 at 200 m; its clouds can barely be made out. Not
  clipped (a channel at 255 in 0.15 % and 0.01 % of the frame), which is the curve's doing; the level is the
  meter's (the overcast rule of ff09ca5; request core-9 says the overcast's brightness is the scene's).
  Against the look-2 reference: the sea better, the sky worse.
- **Core (the meter) with the atmosphere**: `pad-sunset`: the ground and the vehicle are readable (mean 62 to
  115), the sky is pale cream with its clouds faint (the top quarter of the frame between 237 and 254); the
  warm side holds near the horizon; no pure white (it was 10.5 % under look 2 at this exposure, by the
  maintainer's sheets), a channel at 255 in 5.2 %. Against the look-2 reference (which was a stop and more
  darker): the scene better, the sky's colour worse.
- **Terrain data**: the re-baked tiles change nothing the eye finds at these framings (the Moon from afar and
  at the terminator, the Earth from translunar distance).
- **Vehicle, terrain, the Moon, the map, the HUD**: the same pictures.

Not a fault of a picture, and for the lead: three pages still pin an exposure (32.4); the far sea's second
state showed four times this evening (`pad-noon`, `pad-sunset`, `ocean-climb-2m`, and `sweep-app-pad` in the
maintainer's runs).

### 32.7 The budget baseline, re-recorded with a row statistic that can carry a 3 % line (23:19 to 00:13)

What was chosen, and why. The maintainer's proposal (`docs/handoff/core-support.md` section 16) has two
cures and both are taken, with one amendment:

1. **The 3 % line is held on the FRAME'S MEDIAN** (`frame.typical`: the median over six windows of 240 frames
   of the frame's median GPU time, less the lab's own passes), not on the sum of the packages' p99s. A p99 of
   240 frames is its third largest sample. The p99s stay what they are good for: the budget's lines and the
   11 ms, which have room.
2. **A recorded row is the MEDIAN LOAD of five fresh page loads** (by the frame's median; the row is that one
   load whole, not a mix), and every load's two frame numbers are kept beside it (`rows[*].loads`). The gate
   reads: the frame's median now may not stand more than 3 % over the LARGEST recorded load. A row whose
   recorded loads spread by more than the line says so (TWO STATES) and names the passes that differ between
   its cheapest and its dearest load.
3. **The amendment: a compare measures ONE load, and four more only when that one is over the line**, then
   judges the median load. Five loads of ten rows are 54 minutes of the one GPU slot; a builder's gate run
   should cost that only when a row is in doubt. `BUDGET_LOADS=<n>` sets the loads by hand (an A/B: five per
   arm, load by load, and the two arms' ranges must not overlap).

Code: `tests/browser/integration/budgetTable.ts` (`RECORD_LOADS`, `medianLoad`, `loadSpread`, `RowLoads`,
`compareWithBaseline` on the median with `largest`, `twoStates` and the sum as information; the baseline's
version is 2), `budget.perf.spec.ts` (the loads, the lines `[budget loads]`), `tools/dev/budget-table.test.ts`
(22 tests; the recorded file must hold five loads a row and be its own median load). A baseline of version 1
still reads (one load: the largest load is the row).

The recording (`out/scratch/lead-records/budget-record.log`; HEAD a09e3135; 10 rows, every one within its
lines and waivers as before; other agents' CPU jobs were running, the GPU slot was the run's alone):

| Row | Frame median, ms (the five loads) | Spread | Sum of the p99s, ms (the five loads) | Spread | Against the baseline of 2026-11-13: median / sum |
|---|---|---|---|---|---|
| pad lift-off | 5.095 (5.080 to 5.106) | 0.5 % | 5.530 (5.354 to 5.605) | 4.7 % | -0.9 % / -10.4 % |
| ascent 10-40 km | 2.858 (2.850 to 2.863) | 0.5 % | 3.107 (3.080 to 3.119) | 1.3 % | 0.0 % / -8.7 % |
| LEO | 2.442 (2.431 to 2.449) | 0.8 % | 2.618 (2.618 to 2.625) | 0.3 % | +0.1 % / -13.8 % |
| LEO cockpit | 2.741 (2.736 to 2.743) | 0.2 % | 3.004 (2.898 to 3.009) | 3.8 % | +0.5 % / -16.0 % |
| lunar descent | 2.838 (2.833 to 2.844) | 0.4 % | 2.954 (2.954 to 2.962) | 0.3 % | 0.0 % / -13.7 % |
| reentry | 2.391 (2.390 to 2.394) | 0.2 % | 2.611 (2.595 to 2.611) | 0.6 % | -0.2 % / -13.7 % |
| splashdown | 4.370 (4.313 to 4.373) | 1.4 % | 4.519 (4.467 to 4.519) | 1.2 % | +0.6 % / -20.2 % |
| stony ground | 5.249 (5.239 to 5.257) | 0.3 % | 5.604 (5.544 to 5.604) | 1.1 % | -0.1 % / -10.4 % |
| among kiawe | 4.588 (4.562 to 4.594) | 0.7 % | 5.007 (4.846 to 5.007) | 3.3 % | -0.5 % / -10.6 % |
| thickets from 120 m | 5.566 (5.554 to 5.582) | 0.5 % | 5.940 (5.848 to 5.940) | 1.6 % | -0.4 % / -10.6 % |

What the table says about the choice. (a) The frame's median repeats within 1.4 % from load to load in
every row; the sum of the p99s does not within 3 % in three of ten (pad lift-off 4.7 %, LEO cockpit 3.8 %,
among kiawe 3.3 %): the old gate could fail by the draw. (b) Against the baseline of three weeks ago the
frame's MEDIAN is where it was in every row (-0.9 to +0.6 %), after the scrim, the quality levels and the
flip, while the SUM OF THE P99S is 9 to 20 % LOWER in every row, in every package: the first recording's
p99s carried a tail that this one does not, and a gate held on them would have said "faster" for a frame
that costs the same. (c) No row has two states by the frame's median today. Two rows have TWO VALUES of the
sum: `LEO cockpit` at 2.90 or 3.00 (0.1 ms; three loads and two) and `splashdown`'s median at 4.31 to 4.33
or 4.37 (0.05 ms); neither reaches its line, and the spec names the passes when one does. The LEO row's
two states of the graphics-settings review (finding 13: one line at 0.59 or 0.76 to 0.79 ms) did not come
up in five loads here.

### 32.8 State, and what is open

Commits of this section: 92a7368d (the flip), e066e828 (principle 5: the golden's tile lines), a5ee3037 (the
manifest, STATUS, rule 15a, the first note of lead-9), and the commit of this text (the budget statistic and
its baseline, this section, the second note of lead-9).

The PNGs for the branch `baselines/2026-12-01-look3` (the lead pushes it): all 33 under `data/baselines`;
31 are new bytes, `leo-nadir-day.png` and `sweep-map-translunar.png` are the files of the look-2 branch. The
look-2 set is kept at `out/scratch/lead-records/look2-set/` until the branch is pushed.

Open, none of it mine to decide:
- The golden's two tile-identity lines (the user's consent; the suite reads 38 of 39).
- Three pinned exposures (32.4).
- lead-9: the far sea's second state now moves a metered view's whole frame by one level (its second note).
- For the terrain builder: the single pixels over the whole lunar disc in `translunar-moon` (32.1), and that
  no LEO view shows a changed tile.
- For the lead's eye: the overcast sky at the sea stations and the sky at sunset stand in the top fifteen
  levels of the scale; the cloud deck from 400 km reads light grey (32.6).
- The renaming of 3c to "look 3" in the core (its recipe: core-support's hand-off section 19), after which
  RENDER_API, NOTICE-core-7, the scrim spec and the two unit tests say 3 where they say 6 or 3c.
- `tests/browser/render-core/scrim.spec.ts` states the page's look as 6 and was not run in this session.

Scratch (`out/scratch/lead-records/`): the logs named above; `flip.patch` and the scripts `f1` to `f4`; the
picture tools `diff-where.cjs` (where two pictures differ), `diff-map.cjs` (an enlarged map of a box),
`strip.cjs`, `sheets.cjs` (old | new with the under-white count), `pair.cjs`, `contact.cjs`.

## 33. The follow-up of 2026-12-02: the incident-light bound on by default, the last three pins off, nine checkpoints re-recorded

The lead's order after the maintainer's round (`docs/handoff/core-support.md` section 20, last commit
45ecd585): the shipped curve is now NAMED look 3 (`corelook=3`, `DEFAULT_LOOK = 3`; the core's renaming,
c5485f4a, no pixel moved), and the meter's candidate bound by the incident light becomes the default.

### 33.1 The bound as the default (commit d620f1fc, 04:34)

The one place its default is set: `src/render/core/renderer.ts` asks the meter through
`incidentBoundAsked(option, switch)` of `post/exposure.ts`, whose `INCIDENT_BOUND_DEFAULT` is `true`. The
switch stays and its OFF value is documented: `coreincident=0` in a page's address, `VITE_CORE_INCIDENT=0`
in the env of a run's page server, `RendererOptions.incidentBound: false` (the meter as it was, kept for one
round); `coreincident=1` still means on; `__core.setIncidentBound` as before. A `MeterInput` states the
bound itself and one without the member is the meter without it: that was the maintainer's design and I
kept it, so NO unit test of the meter moved; the default is named by one new test in
`tests/unit/render-core/exposureIncident.test.ts` (the option decides over the switch, '0' is off, an
unknown value is the default). Suites on that tree through the cpu gate: the render core's and every
feature's, 105 files, 1,133 pass; one failure, `tests/unit/terrain-render/selection.test.ts` "covers the
sphere without cracks: narrow field of view", was its 30 s timeout under the machine's load (other agents'
jobs) and passed when run again; it has nothing of the meter in it. Typecheck clean in both configurations.
RENDER_API 13.1 (the bound's paragraph) and NOTICE-core-7 ("The incident-light bound is the default").

The custody spec (`tests/browser/shell/baseline-look.spec.ts`) now also reads `__core.incidentBound` from
each page and prints it; `BASELINE_EXPECT_INCIDENT=on|off` asserts it. A custody run of the default is
`BASELINE_EXPECT_LOOK=3 BASELINE_EXPECT_INCIDENT=on`.

### 33.2 The pins and the notes

`m2-unpin3-notes.cjs`: `lunar-terminator-20000km` and `lunar-terminator-5000km` lost `&ev=13`, `shoreline`
`&ev=14`; their `exposure` lines say the meter chooses since the recording of 2026-12-02. NO PAGE OF THE
MANIFEST PINS AN EXPOSURE NOW. The 33 notes of 2026-12-01 said "(the candidate 3c; corelook=6 on the
switch)"; they say "(corelook=3; on the day of this recording it was called 3c and was 6 on the switch)".
A note is words: no picture was recorded for it.

### 33.3 The gate first, then the recording, then the self-check

- **The gate on the tree with the bound on and the pins off** (`g2-gate-incident.log`; pages frozen at
  01ea84d; both pages: look 3, the bound on; 20.5 minutes): 24 of 33 the same ON THEIR FIRST LOAD (22 exact
  ones at 0 pixels, `lunar-touchdown` and `sweep-lunar-orbit` within their tolerances), nine differ on every
  load, and they are the nine expected, no other: the maintainer's six for the bound and the three unpinned.
- **The recording** (`g3-record-incident.log`; pages frozen at 3fb79dd; tiles Earth `2344143b520fd3c4`,
  Moon `76a83c421fcae8c9` before and after; `BASELINE_ONLY=<the nine>`): eight came out at once, seven exact
  and `shoreline` on its tolerance with its reason kept (lead-9). `sweep-app-pad`'s three loads were not one
  picture, in the first attempt and in a second by itself (0.025 % of the pixels by up to 5 levels each
  time: the far sea's second state). A probe of eight fresh loads (`g4-probe-app-pad.log`) gave the recorded
  picture eight times, and a third attempt three times: EXACT, on the common state (sha256
  `4a19946e4fa2abaf`, which is also what the gate had captured). 30 exact, 3 on a tolerance, as before.
- Every one of the nine recorded pictures is, to the bit, the capture the gate had made of it and that I
  had looked at beside its predecessor; the other 24 files are untouched (checked by hash against the set
  of 2026-12-01, kept at `out/scratch/lead-records/look3-set-1201/`).

### 33.4 What each of the nine shows now, beside its predecessor (looked at: `out/scratch/lead-records/g2-sheets/`)

| Checkpoint | Exposure, EV100 | In numbers | |
|---|---|---|---|
| `ocean-climb-400km` | 15.58 to 15.18 | the deck's median 186 to 210 of 255, its brightest 209 to 235, nothing clipped | BETTER: the deck reads white, its relief kept |
| `leo-nadir-day` | 15.58 to 15.18 | median 177 to 200, brightest 216 to 241, nothing clipped | BETTER: the grey sheet is cloud |
| `translunar-earth` | 15.33 to 15.18 | the bright part's median 178 to 182, its 98th percentile 231 to 239 | a little BETTER: the Earth's clouds whiter |
| `sweep-hud-leo` | 15.27 to 15.14 | mean level 59.9 to 62.1; the clipped share 0.20 % as it was | SAME, the Earth and the hull a little brighter |
| `sweep-separation-debris` | 15.36 to 15.14 | mean 54.0 to 57.3; clipped 0.19 % as it was | SAME, a little brighter |
| `sweep-app-pad` | 15.15 to 15.12 | one level in 79 % of the pixels | SAME, nothing to see |
| `lunar-terminator-5000km` | pinned 13 to the meter's 13.15 | the lit disc's median 147 to 140 | SAME |
| `shoreline` | pinned 14 to the meter's 14.58 | the frame's median 98 to 80; the surf and the clouds from 176 up to 247 | SAME picture 0.6 stop darker: the sky and the sea deeper, the black lava heavier; I would not call it better |
| `lunar-terminator-20000km` | pinned 13 to the meter's 14.26 | the lit disc's median 153 to 103, its brightest pixel 245 to 176 | WORSE to look at: the half Moon is a dim dark grey; the terminator's relief is still there |

For the lead and the core's maintainer, from the last row: the meter exposes THE SAME SURFACE UNDER THE SAME
SUN 1.1 stops apart in the two terminator views (13.15 from 5,000 km, where the Moon fills a third of the
frame; 14.26 from 20,000 km, where it is a small disc in black). The bound does not reach it (it has one
side and regolith stands under it). A player flying away from the Moon sees it dim as it shrinks.

### 33.5 State

Commits: d620f1fc (the bound's default), 8e6960b0 (the manifest with the nine, the notes, STATUS, rule 15a),
and the commit of this section (the self-check's and the budget compare's results are in its message and in
33.6).

The PNGs for the branch `baselines/2026-12-02-look3`: the nine new files `ocean-climb-400km.png`,
`leo-nadir-day.png`, `translunar-earth.png`, `sweep-hud-leo.png`, `sweep-separation-debris.png`,
`sweep-app-pad.png`, `lunar-terminator-20000km.png`, `lunar-terminator-5000km.png`, `shoreline.png`; the
other 24 are the files of `baselines/2026-12-01-look3`.

Section 32 above is the log of 2026-12-01: where it says "3c", `corelook=6` or `DEFAULT_LOOK` 6 it uses that
day's names; its open item "the renaming of 3c to look 3" is done by the core (c5485f4a), and
`tests/browser/render-core/scrim.spec.ts` is the maintainer's again (its suite ran 48 of 48 on 18be2f9c).

Open: the golden's two tile-identity lines (the user's consent); lead-9 (it cost two extra recordings of
`sweep-app-pad` today); the Moon's exposure with distance (33.4); the horizontal variant of the bound that
the maintainer names for the deck from 20 km (not built).

### 33.6 The self-check and the budget table

- **The self-check** (`g5-selfcheck.log`; pages frozen at 7610549; both pages: look 3, the bound on; 15.0
  minutes): 33 of 33, EVERY ONE ON ITS FIRST LOAD: the 30 exact ones at 0 pixels, `lunar-touchdown` in 0.155 %
  of its pixels (within its tolerance), `shoreline` and `sweep-lunar-orbit` at 0.
- **The budget table against its baseline** (`BUDGET_COMPARE=1`, one load a row, the first run of the new
  compare in a browser; `g6-budget-compare.log`, 13.0 minutes): 10 of 10. The frame's median stands between
  -0.8 % and +0.6 % of the recorded row in every row (pad lift-off 5.12 against 5.09 ms, LEO 2.44 against
  2.44, splashdown 4.38 against 4.37, thickets 5.57 against 5.57), no row went to its second load, so NO ROW
  MOVED BEYOND ITS LINE and the baseline of 2026-12-01 stands. The bound costs no GPU, as expected. (The sums
  of the p99s moved by -4.1 to +0.8 % in the same run: LEO cockpit 2.88 against 3.00, among kiawe 4.83
  against 5.01, pad lift-off 5.37 against 5.53; the old line would have had nothing to say about a change
  that is not there.)
- The red window: from the commit of the bound's default (04:34) to the commit of the manifest (06:19), of
  which about an hour and a quarter was the queue for the one GPU slot.

## 34. The sea views re-recorded after the ocean's visual round (2026-12-02; a successor records agent)

**DONE (18:40 local on 2026-12-02; 02:40 UTC on 12-03). In short:**
- 26 OF THE 33 REFERENCE IMAGES ARE RE-RECORDED, for two causes: the 20 views of the daylit sea after the
  ocean's round (34.1, 34.2), and nine views with the HUD or a cabin display (three of them sea views)
  because CHROME UPDATED ITSELF FROM 157 TO 158 with the machine's restart (34.3). The set has 29 EXACT and
  4 on a tolerance; `shoreline` is exact; the far sea has no second state (34.5). The self-check: 33 of 33,
  every one on its first load, the 29 exact ones at 0 pixels (34.6).
- The order of events: the lead's order (the sea stable at c7d90fa4); the reading of step (a) on the ocean
  builder's gate pictures of that commit (34.1, 34.2); the recording HELD from 14:40 while the ocean's
  builder cured its splashdown budget row (49b7a5b9); the lead's word of 16:45 with a condition (record if
  the gate's pictures of HEAD are c7d90fa4's to the bit or differ by single levels in sea pixels: its text
  is `out/scratch/lead-records-2/lead-word.txt`); THE MACHINE BUGCHECKED AT 16:47 (0x4E), two minutes into
  the batch, nothing recorded; the batch started again at 17:09, waiting for the agent before each long
  step; its gate found the Chrome update, the recording STOPPED by the condition, the lead was told; the
  lead's word of 17:30 for all three groups; the recording 17:48 to 18:25 in five groups, each committed.
- The budget table: `splashdown` is over the 3 % line after the ocean's cure, NOT re-recorded (34.7). The
  wire's Chrome round trip at protocol 6: 33 of 33 (34.8). `ClientStores.movedShips`: 109ee170 (34.8).

### 34.0 The step log of the evening (each line was written and committed BEFORE its step started; times to about two minutes, the commits carry the exact ones)

After the bugcheck the batch waits for the agent before each long step (`markers/<step>.ready`, then
`markers/<step>.go`): the agent writes the step's line here and commits it, and commits the manifest after
each recorded group. Before the restart nothing had been recorded: the 33 reference PNGs were the
manifest's, the 20 kept pictures the ocean builder's (sha256), the scratch whole.

- 17:10 local: the batch is queued; nothing has run yet.
- 17:10: THE GATE IS STARTING (the batch has the slot since 17:09:36; pages a snapshot of HEAD c35c6340,
  which holds 49b7a5b9; one load a checkpoint, about 20 minutes; it records nothing).
- 17:27: the gate ended (13.7 minutes; pages of 17943005; look 3, the bound on): 7 the same, 26 DIFFER.
  THE 17 SEA VIEWS WITHOUT A HUD ARE c7d90fa4's KEPT PICTURES TO THE BIT (the ocean's cure moved no pixel:
  the views under cloud among them). NINE MORE DIFFER, AND NOT BY THE SEA: CHROME UPDATED ITSELF WITH THE
  RESTART (157.0.8103.78 to 158.0.8127.107, the gate's own line "ENVIRONMENT CHANGED") and every view with
  the HUD's text or a cabin display differs by up to 159 levels: `sweep-hud-leo`, `sweep-map-translunar`,
  `sweep-separation-debris`, `sweep-lunar-orbit`, `sweep-rails-warp`, `sweep-app-pad`, `lunar-surface-cockpit`,
  `sweep-cockpit-leo`, `sweep-app-cockpit`. BY THE LEAD'S CONDITION THE RECORDING IS STOPPED (the batch's
  record step refuses: `gate.cureStop`); the pictures are kept in `gate-actuals/`; the lead is told.
  THE EXPOSURE PROBES ARE STARTING (they record nothing; about 9 minutes), then the budget comparison and
  the wire's round trip (they record nothing either).
- 17:34: the probes ended (pages of 76105494 and of bc3956ed, both under Chrome 158; the old commit draws
  the six references to the bit, HEAD the gate's captures to the bit). `ocean-climb-20km` IS EXPLAINED: its
  exposure moves from EV100 15.10600 to 15.10649, and WITH THE EXPOSURE PINNED on both commits the cloud
  banks are one picture (0 of 66,000 and 0 of 22,446 pixels differ where 32,875 and 8,773 did) and the sky
  too (1 of 167,680 where 12,486 did). `ocean-climb-2m` EV100 10.84 to 12.12, `ocean-climb-200m` 11.23 to
  12.18 (pinned, their skies differ in 0.6 and 0.5 % of the pixels by one level: the veil); `splashdown`,
  `parachute-descent` and `ocean-climb-400km` keep their exposure to the last digit. THE LEAD'S WORD OF
  17:30: ALL THREE GROUPS ARE RECORDED (the 17 sea views; the 3 sea views with the HUD; the six others as
  an environment re-record under Chrome 158), in a second batch after this one. THE BUDGET COMPARISON IS
  STARTING in this batch (about 20 minutes), then the wire's round trip; nothing is recorded by either.
- 17:49: the first batch ended (17:47:57). The budget comparison under Chrome 158 (pages of 06adf04d): 9 rows
  within the 3 % line of the frame's median (+0.3 to +2.3 %), `splashdown` OVER IT after the ocean's cure:
  4.54 ms against 4.37 (+3.9 %; five loads 4.518 to 4.561; it was +10.3 % on c7d90fa4). The wire's Chrome
  round trip at protocol 6: 33 cases, 0 failed (HeadlessChrome 158). THE RECORDING BATCH HAS THE SLOT
  (`batch2.mjs`, since 17:48:15) AND ITS FIRST GROUP IS STARTING: `pad-noon`, `ocean-climb-2m`, `shoreline`,
  five loads each (about 8 minutes). NOTHING IS RECORDED BEFORE THIS LINE.
- 17:57: GROUP 1 IS RECORDED AND COMMITTED WITH THIS LINE (pages of 2ec87ddc; 7.6 minutes): `pad-noon`,
  `ocean-climb-2m`, `shoreline`, each EXACT on five loads that were one picture, each the gate's capture and
  c7d90fa4's kept picture to the bit. GROUP 2 IS STARTING: `ocean-climb-200m`, `splashdown`,
  `parachute-descent`, `pad-sunset`, `ocean-climb-400km`, `ocean-climb-20km`, three loads each (about 9
  minutes).
- 18:05: GROUP 2 IS RECORDED AND COMMITTED WITH THIS LINE (pages of fd4b305b; 7.3 minutes): the six, each
  EXACT on three loads, each the gate's capture and c7d90fa4's kept picture to the bit. GROUP 3 IS STARTING:
  `ascent-10km`, `ascent-40km`, `leo-day`, `leo-terminator`, `leo-nadir-day`, `reentry-peak-heating`,
  `translunar-earth`, `lunar-terminator-5000km`, three loads each (about 11 minutes).
- 18:13: GROUP 3 IS RECORDED AND COMMITTED WITH THIS LINE (pages of e9445157; 8.4 minutes): the eight, each
  EXACT on three loads, each the gate's capture and c7d90fa4's kept picture to the bit. THE 17 SEA VIEWS
  WITHOUT A HUD ARE DONE. GROUP 4 IS STARTING, the three sea views with the HUD (the sea's and Chrome 158's
  note): `sweep-app-pad` with five loads, then `sweep-hud-leo` and `sweep-separation-debris` with three
  (about 7 minutes).
- 18:20: GROUP 4 IS RECORDED AND COMMITTED WITH THIS LINE (pages of 2797d74e; 2.8 and 2.1 minutes):
  `sweep-hud-leo` and `sweep-separation-debris` EXACT on three loads, each the gate's capture.
  `sweep-app-pad` IS NOT EXACT: its five loads differ in 12 pixels by up to 18 levels, the rounded corners of
  the HUD's "TARGET Moon" chip (three pixels a corner), which Chrome 158 rasterises in one of two ways from
  load to load; the recorded first load is one state, the gate's capture was the other, and nothing else of
  the frame differs between them: THE SEA WAS ONE PICTURE ON ALL FIVE LOADS. It is recorded with that
  reason and the new request `lead-13` (flight-ui), on its tolerance. GROUP 5 IS STARTING, the environment
  re-record under Chrome 158: `sweep-map-translunar`, `sweep-rails-warp`, `sweep-lunar-orbit`,
  `lunar-surface-cockpit`, `sweep-cockpit-leo`, `sweep-app-cockpit`, three loads each (about 8 minutes).
- 18:28: GROUP 5 IS RECORDED AND COMMITTED WITH THIS LINE (pages of e05a6efa; 6.7 minutes): `sweep-rails-warp`,
  `lunar-surface-cockpit`, `sweep-cockpit-leo`, `sweep-app-cockpit` EXACT on three loads, each the gate's
  capture; `sweep-lunar-orbit` on its tolerance as before (core-7; its three loads agreed and are the gate's
  capture); `sweep-map-translunar` NOT EXACT: ONE pixel of the HUD's lower gauge panel (811, 691) differs
  by one level in blue between loads under Chrome 158 (its reason, request `lead-13`). ALL 26 ARE RECORDED
  (the other 7 are untouched): THE SET HAS 29 EXACT AND 4 ON A TOLERANCE (`lunar-touchdown` lead-8,
  `sweep-lunar-orbit` core-7, `sweep-app-pad` and `sweep-map-translunar` lead-13). THE SELF-CHECK IS
  STARTING (all 33, about 15 minutes).
- 18:40: THE SELF-CHECK ENDED (18:26:35 to 18:39:06; pages of a02713ce): 33 of 33, every one on its first
  load. The batch has ended and the slot is free. STATUS's first bullets and PACKAGE_RULES 15a were
  committed at 18:28 (ba41eee7), while it ran.

### 34.1 The reading of step (a): what differs on c7d90fa4, and why (before any recording)

Read from the ocean builder's gate on the snapshot of c7d90fa4 (`out/scratch/ocean/batch3.log`, 13:05 to
13:23 local, one load a checkpoint; its 20 captures are kept at `out/scratch/lead-records-2/ocean-run-actuals/`
with their hashes). THE COUNT IS 20 AND 13, not the builder's 21 and 12: twenty differ (the twenty names of
its table 17.8), thirteen are their references (eleven exact ones at 0 pixels: `ascent-cloud-deck`,
`leo-night`, `leo-nadir-night`, `translunar-moon`, `lunar-terminator-20000km`, `lunar-orbit-low-sun`,
`lunar-surface-cockpit`, `sweep-map-translunar`, `sweep-cockpit-leo`, `sweep-rails-warp`, `sweep-app-cockpit`;
and the two on a tolerance, `lunar-touchdown` in 0.222 % of its pixels and `sweep-lunar-orbit` at 0). No
name is missing from the builder's list of those that differ.

Every one of the twenty shows the daylit sea, and in every one the pixels that differ are of three kinds
(tools: `explain.cjs` marks every differing pixel on the dimmed reference by the size of its difference,
`veil.cjs` counts what differs by its distance from the changed sea, `count.cjs` and `chan.cjs` count a box):

1. **The sea itself**: wherever water is drawn, open sea, the sea in cloud gaps, the Gulf of Suez and the
   lakes under `leo-nadir-day`'s cloud sheet, the pools in the lava shelf behind `shoreline`'s shore, the sea
   seen through the HUD's translucent panels (`sweep-hud-leo`: 1,757 pixels under the lower panels;
   `sweep-app-pad`: under RESOURCES). Clouds, land, the vessel, the Moon, space and the HUD's opaque parts are
   not marked.
2. **Single levels around the changed sea: the veil of the core's bloom.** The bloom is a linear glare spread
   over the whole frame (`src/render/core/post/postProcess.ts`), so a sea that became brighter adds a hair to
   every pixel near it, and where a pixel stood at a rounding edge it flips. It is one level, of the sea's
   sign, and it thins with the distance. `pad-sunset`, whose sea strip rose by 24 levels: of the pixels 4 to
   8 px from the changed sea 23 % differ, at 16 to 32 px 6.5 %, at 64 to 128 px 0.64 %, at 128 to 256 px
   0.05 %, beyond 256 px none; from 16 px on never by more than one level, 98 % of them brighter. The same
   shape in `pad-noon` (651 such pixels beyond 16 px, none beyond 256), `sweep-app-pad` (3,824), `shoreline`
   (899), and in the two chute views, where the sky over the horizon holds it: `splashdown` 2,727 pixels of
   the 249,600 above the horizon, `parachute-descent` 1,129, all by one level, 96 and 92 % brighter. In the
   views from altitude it is a handful: `ascent-10km` 12 pixels in the sky, `ascent-40km` 47,
   `reentry-peak-heating` 29, a few on each hull.
3. **The whole frame, through the meter: `ocean-climb-2m` and `ocean-climb-200m` only.** 99.99 and 99.98 %
   of their pixels differ. Under their overcast the incident-light bound does not hold the exposure, the
   meter follows the frame, and the brighter sea stops it down: the sky's mean level falls from 247 to 213
   and from 244 to 206 while the far sea still rises (141 to 154, 142 to 156) and the near sea, which
   mirrors little, falls with the exposure (53 to 42, 57 to 49). The builder's log has the exposure of
   `ocean-climb-2m` on c7d90fa4 at EV100 12.12 (its hand-off: 10.84 before the round), so the stop is about
   1.3 EV, not the 0.8 of the round's second form. THE OTHER OVERCAST VIEWS DO NOT MOVE WITH THE METER:
   in `splashdown` and `parachute-descent` the sky is the same picture but for the veil (`splashdown`'s sky:
   mean level 138.2 before and after).

Where nothing but the sea differs, in numbers (pixels that differ in a box that holds no sea): `leo-day`
space 0 of 372,480; `leo-terminator` space 0; `leo-nadir-day` the cloud sheet 0 of 176,421;
`translunar-earth` space on both sides of the disc 0; `lunar-terminator-5000km` everything above the Earth,
the Moon included, 0 of 762,880 (431 pixels differ, all of the Earth and a few beside it);
`ocean-climb-400km` space 0; `sweep-hud-leo` and `sweep-separation-debris` space and the HUD's upper panels
0 of 289,280 and of 385,280; `pad-noon` the top of the sky and the pad with the ground below y 430: 0;
`pad-sunset` the ground below y 500: 0; `sweep-app-pad` the HUD's upper left panels and everything below
y 530: 0.

| Checkpoint | Pixels that differ | By up to | What differs |
|---|---|---|---|
| `ocean-climb-2m` | 921,550 (99.99 %) | 91 | the whole frame: the sea, and the meter |
| `ocean-climb-200m` | 921,428 (99.98 %) | 79 | the whole frame: the sea, and the meter |
| `ocean-climb-20km` | 327,755 (35.6 %) | 80 | the sea in the gaps (the filaments in the glint by up to 80); AND single levels on clouds and sky: see below |
| `ocean-climb-400km` | 83,876 (9.1 %) | 17 | the sea in the cloud gaps |
| `splashdown` | 672,441 (73.0 %) | 130 | the whole sea; the veil over the horizon |
| `parachute-descent` | 660,356 (71.7 %) | 32 | the whole sea; the veil over the horizon |
| `shoreline` | 259,921 (28.2 %) | 148 | the sea and the pools behind the shore; the veil |
| `pad-noon` | 43,187 (4.7 %) | 22 | the sea strip under the horizon; the veil |
| `pad-sunset` | 54,510 (5.9 %) | 67 | the sea strip; the veil, dense below it |
| `sweep-app-pad` | 57,944 (6.3 %) | 164 | the sea strip with the sun's glitter, also through the RESOURCES panel; the veil |
| `ascent-10km` | 369,903 (40.1 %) | 40 | the sea below, 98 % of it by one level; cloud shadows on the sea by up to 40 |
| `ascent-40km` | 315,407 (34.2 %) | 14 | the same |
| `leo-day` | 82,887 (9.0 %) | 10 | the sunlit open sea on the right of the disc |
| `leo-terminator` | 119,681 (13.0 %) | 8 | the day side's sea |
| `leo-nadir-day` | 66,401 (7.2 %) | 14 | the Mediterranean, the Gulf of Suez, the lakes |
| `translunar-earth` | 25,548 (2.8 %) | 14 | the disc's sea |
| `lunar-terminator-5000km` | 431 (0.05 %) | 10 | the Earth in the Moon's sky |
| `reentry-peak-heating` | 230,743 (25.0 %) | 11 | the sea below |
| `sweep-hud-leo` | 223,159 (24.2 %) | 10 | the Earth's sea, also through the HUD's lower panels |
| `sweep-separation-debris` | 161,688 (17.5 %) | 11 | the Earth's sea |

**The session switch (74525ac1), confirmed on that gate.** Of the six checkpoints on the real simulation and
the two app pages, `sweep-map-translunar`, `sweep-cockpit-leo`, `sweep-rails-warp` and `sweep-app-cockpit`
are their references at 0 pixels and `sweep-lunar-orbit` at 0.000 % within its tolerance; `sweep-hud-leo`,
`sweep-separation-debris` and `sweep-app-pad` differ in the sea alone (the boxes above; the vessel of
`sweep-separation-debris` 6 pixels by one level, the hull of `sweep-hud-leo` a handful). The new session
moved no pixel.

**OPEN, one checkpoint: `ocean-climb-20km` differs in pixels that are not sea.** Besides the sea (the
hairline ovals in the glint are gone: up to 80 levels) single levels flip on its CLOUD BANKS and in its SKY,
and BOTH WAYS: inside the right bank (x 950-1279, y 520-719, no sea) 49.8 % of the pixels differ, each
channel about 14 % one level down and 11 % one level up, 967 pixels by 2 to 4 levels; inside the left bank
39 %; the sky above the horizon 7.4 %, three down for one up. This is neither the veil (one sign, thinning
with distance) nor a plain change of exposure (one sign). The mean falls by the same hair everywhere that
holds no sea (0.01 to 0.035 % of the level in the sky and in both banks), which is what an exposure about a
thousandth of an EV darker would do; the two-way flips would then be the frame's temporal accumulation
answering that hair (request lead-9's note of 2026-12-01 saw "a speckle of one level over the whole frame,
the sky included" in `ocean-climb-2m` for the same reason). It is the one view of the twenty where the bound
does not hold the exposure and the sky is not overcast. That was a reading, not a proof; THE PROOF IS IN
34.4 (the exposure read on both commits, and the picture with the exposure pinned on both: the banks and
the sky are then one picture), and the checkpoint was recorded on it.

### 34.2 The reading of step (a): each picture beside its predecessor (the pictures of c7d90fa4)

Looked at as half-size sheets, reference left and c7d90fa4 right (`out/scratch/lead-records-2/preview/
<name>.sheet.png`), with the marks beside them and details at full size where a line below names one. The
builder's verdict is its table 17.8; mine is an independent look. Mean levels are of the 8-bit picture.

| Checkpoint | The builder | My look |
|---|---|---|
| `ocean-climb-2m` | better | BETTER. The sky is a cloud deck over a bright band at the horizon where it was a blank pale band (mean 247 to 213); the sea is slate with a light sheen on the wave faces towards the horizon (far sea 141 to 154) where it was a flat warm grey. Agreed |
| `ocean-climb-200m` | better; "the slick hairlines are faint streaks" | BETTER as a whole (the sky as above; the two long curved bands are gone). NOT AS THE BUILDER SAYS in one place: under the horizon at the left the slicks are two or three PALE BLUE FILMS WITH DRAWN EDGES (the largest about 250 px wide and 30 high, at the frame's left edge) and one pale upright streak ahead (x 505, y 180-260): they read as puddles, not as faint streaks. The whitecaps are still stark white blobs (the fault of section 22) |
| `ocean-climb-20km` | better | BETTER: the hairline ovals in the sun's glint are gone, two or three faint wisps are left. See 34.1 for what else differs |
| `ocean-climb-400km` | same | SAME |
| `splashdown` | better | BETTER. The sea is a slate grey with wave texture that lightens to the horizon (far sea 80 to 103, near sea 27 to 33) where it was near black; the capsule stands among waves, the smooth dark patch around it is gone. Agreed |
| `parachute-descent` | better | SAME, A SHADE LIGHTER: the far sea 102 to 114, the near sea 41 to 46, a little less blue. I would not call the picture better or worse; nothing in it reads differently |
| `shoreline` | better | BETTER. The dark smear at the left, the concentric arcs and the diagonal streak (the faults of section 22) are gone; the glitter on the right as it was. Agreed |
| `pad-noon` | better | BETTER, slightly: the two pale straight lines across the far sea are gone (seen at full size), the strip a shade lighter (97 to 102) |
| `pad-sunset` | better, for the lead's eye | BETTER: the strip mirrors the evening sky, an evenly graded light blue-grey (120 to 144) where it was a dark grey with pale lines. It is flat (no texture or glitter at that distance) and its edge against the dark coast is hard; the largest change of a clear-sky view, as the builder says |
| `sweep-app-pad` | better: "the glitter brighter and wider" | SAME TO SLIGHTLY BETTER: the glitter path is wider and more even, with less sparkle and no pale lines; the strip 78 to 84. Nothing a player would notice |
| `ascent-10km`, `ascent-40km` | same | SAME. What moves by more than a level are the cloud shadows on the sea (by up to 40 and 14): they are lighter, the shaded sea mirrors the sky now |
| `leo-day`, `leo-terminator`, `reentry-peak-heating`, `sweep-separation-debris` | same | SAME |
| `leo-nadir-day`, `translunar-earth`, `lunar-terminator-5000km`, `sweep-hud-leo` | same (by the numbers, not looked at) | SAME (looked at: `leo-nadir-day` and `sweep-hud-leo` as sheets, the two discs as details) |

Where I disagree with the builder: `ocean-climb-200m`'s slicks under the horizon (pale films with edges,
for the ocean's next look), `parachute-descent` (same, not better), `sweep-app-pad` (hardly better). No
picture is worse.

### 34.3 The gate on HEAD, and what it found: Chrome 158 (17:10 to 17:23)

`batch.mjs`, step `gate`: `BASELINE_EXPECT_LOOK=3 BASELINE_EXPECT_INCIDENT=on BASELINE_EXACT_TRIES=1 npx
playwright test tests/browser/shell/baseline-look.spec.ts tests/browser/shell/baselines.record.spec.ts
--project=functional` inside the batch's hold of the slot (`gate.log`; pages a snapshot of 17943005, which
holds 49b7a5b9; both pages: look 3, the bound on; 13.7 minutes; the 26 captures are kept in
`gate-actuals/`). 7 THE SAME, 26 DIFFER:

- **The 17 sea views without a HUD are the kept pictures of c7d90fa4 TO THE BIT** (sha256 against
  `ocean-run-actuals/`, which are the ocean builder's `out/scratch/ocean/gate-c7d90fa4/` files to the bit):
  the ocean's cure 49b7a5b9 moved no pixel, the five views under cloud among them, and 34.1 and 34.2 are a
  reading of exactly the pictures that were recorded.
- **Seven are their references**: `ascent-cloud-deck`, `leo-night`, `leo-nadir-night`, `translunar-moon`,
  `lunar-terminator-20000km`, `lunar-orbit-low-sun` at 0 pixels, `lunar-touchdown` in 0.189 % (its
  tolerance). None of them has a HUD or a cabin display.
- **Nine differ for another cause, and every line of the gate names it: "ENVIRONMENT CHANGED since the
  recording: chrome 157.0.8103.78 -> 158.0.8127.107".** The machine's Chrome updated itself with the restart
  after the bugcheck. No commit did it: the six below that are not sea views were at 0 pixels on c7d90fa4
  under Chrome 157 at 13:05 to 13:23 the same day, and WebGPU draws the same under 158 (the seven above;
  the 17; and 34.4: the commit 76105494 draws six references to the bit under 158).

| Checkpoint | Pixels that differ | By up to | Against | What moved (looked at: `chrome158/<name>.marks.png`, `d-*.png`) |
|---|---|---|---|---|
| `sweep-hud-leo` | 12,733 | 159 | c7d90fa4's kept picture | the HUD only: see below. The Earth, the sea, the vessel and all between the panels: to the bit |
| `sweep-separation-debris` | 13,002 | 159 | the kept picture | the same |
| `sweep-app-pad` | 13,364 | 105 | the kept picture | the same, in the app's HUD |
| `sweep-map-translunar` | 7,730 | 159 | its reference | the HUD only; the map's lines, markers and labels are untouched |
| `sweep-rails-warp` | 10,474 | 159 | its reference | the HUD only |
| `sweep-lunar-orbit` | 12,721 (1.38 %) | 159 | its reference | the HUD only (outside its tolerance) |
| `sweep-cockpit-leo` | 148,856 | 69 | its reference | the cabin: see below |
| `sweep-app-cockpit` | 52,501 | 73 | its reference | the cabin, and the app's HUD as above |
| `lunar-surface-cockpit` | 25,926 | 32 | its reference | the cabin (no display in the frame) |

**The HUD views.** What Chrome 158 draws differently is the HUD's VECTOR WORK: the rounded corners of the
panel borders, the stage and switch icons, the warp ladder's chevrons, the navball's ring, ticks and
markers, the frames of the gauges, and a soft band of one level along some panel edges (their shadow, and
the fade under the stage list). NO TEXT GLYPH IS TOUCHED in any of the six (so no font fell back and
nothing shifted), no element is missing, no colour moved. Nothing that is not a border, an icon or line
work.

**The cabin views.** The display pages and the lamp legends are drawn with canvas 2D: their line work (the
attitude ball's outline, the tapes, the orbit ring) and the glyph edges of their legends differ by up to
69 and 73 levels on an edge. Around them the cabin shows a ZERO-MEAN SPECKLE OF SINGLE LEVELS, as many up
as down: on the panel face under the displays of `sweep-cockpit-leo` 3.4 % of the pixels one level down
and 2.9 % one level up, mean change 0.002 of a level. Nothing a viewer sees: the three displays' mean
levels are 82.6, 149.6 and 144.9 before and 82.6, 149.7 and 144.9 after, the frame's mean 128.0 both; the
same words, the same lamps lit. `lunar-surface-cockpit` shows no display; its interior has the same
speckle (2 % of the pixels), and the glossy trim strip above the window, whose highlight mirrors the cabin,
a speckle of up to 32 levels (1,256 pixels by more than one); the frame's mean is 58.3 both.
`sweep-app-cockpit`: frame mean 60.6 both. No display's brightness or content changed.

By the lead's condition the recording was STOPPED (the three sea views with the HUD differ from the kept
pictures by more than single levels, outside the sea) and the lead was told; the lead's word of 17:30:
record all three groups, the six others as an environment re-record with its own note.

### 34.4 The exposure probes: `ocean-climb-20km` explained (17:25 to 17:32)

A scratch spec with the harness's own page server on a named commit (`control/playwright.config.ts`,
`controlSetup.ts`, `specs/ev-probe.spec.ts`; `ev-old.log` on 76105494, the commit of the last self-check of
the old set, `ev-new.log` on HEAD bc3956ed; both under Chrome 158). Each checkpoint is opened and captured
as the gate does it, the exposure read from `__lab.renderer.exposureInfo()`, and three of them captured
again from a fresh load with `&ev=<value>` pinned. Controls: the old commit draws all six references to the
bit, HEAD the gate's captures to the bit.

| Checkpoint | EV100 on 76105494 | on HEAD | With the exposure pinned on both, what holds no sea |
|---|---|---|---|
| `ocean-climb-2m` | 10.8357 | 12.1215 (+1.286) | at 11: the sky differs in 943 of 154,880 pixels, by one level (the veil) |
| `ocean-climb-200m` | 11.2259 | 12.1787 (+0.953) | at 11: the sky in 803 of 161,280, by one level |
| `ocean-climb-20km` | 15.106004 | 15.106490 (+0.00049) | at 15.1: inside the right cloud bank 0 of 66,000 (metered: 32,875), inside the left 0 of 22,446 (8,773), the sky 1 of 167,680 (12,486) |
| `ocean-climb-400km` | 15.17589 | 15.17589 | |
| `splashdown` | 13.42049 | 13.42049 | |
| `parachute-descent` | 13.42049 | 13.42049 | |

So the reading of 34.1 holds, with numbers: the whole frame of the two overcast ocean stations is the
meter's answer to the brighter sea (1.29 and 0.95 EV, not 0.8); `splashdown`, `parachute-descent` and the
view from 400 km keep their exposure to the last digit; and `ocean-climb-20km`'s flips on its clouds and
its sky are the meter moving by HALF A THOUSANDTH OF AN EV: with the exposure pinned they are gone to the
pixel. (The batch's own verdict said "not explained": its box for the right bank reached into broken cloud
over sea and its limit was two levels. Counted again with `count.cjs` in boxes that hold no sea: the
numbers above.) FOR THE CORE'S MAINTAINER, not a fault of a picture: a move of 0.0005 EV flips single
levels BOTH WAYS on half of a cloud bank's pixels, where a plain scaling would flip a few one way; the
frame's accumulation over the capture's frames answers the exposure. The cabin's speckle of 34.3 has the
same signature.

### 34.5 The recording (17:48 to 18:25): 26 checkpoints in five groups, each committed

`out/scratch/lead-records-2/batch2.mjs` in one hold of the slot; a group is `BASELINE_RECORD="<note>"
BASELINE_ONLY=<names> [BASELINE_LOADS=5] BASELINE_EXPECT_LOOK=3 BASELINE_EXPECT_INCIDENT=on npx playwright
test tests/browser/shell/baseline-look.spec.ts tests/browser/shell/baselines.record.spec.ts
--project=functional` (`record-<n>.log`; the custody check passed in every group: look 3, the bound on, in
both pages; Chrome 158.0.8127.107; tiles Earth `2344143b520fd3c4`, Moon `76a83c421fcae8c9` as before). The
recorder takes `BASELINE_LOADS` since 19f941b4.

| Group | Pages of | Checkpoints | Loads | Result | Manifest |
|---|---|---|---|---|---|
| 1 | 2ec87ddc | `pad-noon`, `ocean-climb-2m`, `shoreline` | 5 | EXACT, each | fd4b305b |
| 2 | fd4b305b | `ocean-climb-200m`, `splashdown`, `parachute-descent`, `pad-sunset`, `ocean-climb-400km`, `ocean-climb-20km` | 3 | EXACT, each | e9445157 |
| 3 | e9445157 | `ascent-10km`, `ascent-40km`, `leo-day`, `leo-terminator`, `leo-nadir-day`, `reentry-peak-heating`, `translunar-earth`, `lunar-terminator-5000km` | 3 | EXACT, each | 2797d74e |
| 4 | 2797d74e | `sweep-app-pad` | 5 | NOT EXACT: 12 pixels (below) | e05a6efa |
| 4 | 2797d74e | `sweep-hud-leo`, `sweep-separation-debris` | 3 | EXACT, each | e05a6efa |
| 5 | e05a6efa | `sweep-rails-warp`, `lunar-surface-cockpit`, `sweep-cockpit-leo`, `sweep-app-cockpit` | 3 | EXACT, each | a02713ce |
| 5 | e05a6efa | `sweep-lunar-orbit` | 3 | its loads agreed; on its tolerance as before (core-7) | a02713ce |
| 5 | e05a6efa | `sweep-map-translunar` | 3 | NOT EXACT: one pixel (below) | a02713ce |

- **Three notes.** The 17 sea views without a HUD carry the sea's note (the round, its commits and the
  cure, the lead's approval, what differs and why, the exposures of 34.4; and that Chrome 158 does not
  touch them). The three sea views with the HUD carry a note of two causes (the sea; Chrome 158's HUD).
  The six others carry the ENVIRONMENT note (Chrome 157.0.8103.78 to 158.0.8127.107 with the restart; no
  commit; what Chrome rasterises differently; looked at beside the predecessor). The full texts are in the
  manifest and in `batch2.mjs`.
- **Custody of the pictures.** 24 of the 26 recorded files are, to the bit, the capture the gate made of
  them half an hour to an hour earlier, and the 17 are the kept pictures of c7d90fa4 (`summary2.json`). So the
  commits that landed between the gate (17943005) and the recordings moved no pixel, the session switch's
  deletion of the old host (ee8aca7c) among them. The two exceptions are the two pictures that are not
  the same on every load:
- **`sweep-app-pad`, five loads: 12 pixels by up to 18 levels**, three at each rounded corner of the HUD's
  "TARGET Moon" chip (x 99-185, y 89-105), which Chrome 158 rasterises in one of two ways from load to
  load. The recorded first load is one state, the gate's capture the other; nothing else differs between
  them. Under Chrome 157 it was one picture (three loads, eight in a probe, ten in the ocean's proof).
- **`sweep-map-translunar`, three loads: ONE pixel by one level of blue** (811, 691; the body of the lower
  right gauge panel: 28/42/56 or 28/42/55). The other four views with the lab's HUD and the three cabin
  views were one picture on three loads each and equal to the gate's capture.
  Both are recorded as not exact with their reasons and the new request `docs/requests/lead-13.md` to
  flight-ui (the two cases with their pixels, and the acceptance: sixteen loads of the probe identical).
- **The far sea (request lead-9).** Five loads each of `pad-noon`, `ocean-climb-2m` and `shoreline` were one
  picture; `sweep-app-pad`'s five loads differ only in the chip's 12 pixels, so its sea was one picture on
  all five. With the ocean's twenty loads each this is the lead's condition: `shoreline` IS EXACT (its
  `notExact` was taken out of the manifest before the recording, on the lead's word), the rule "compare a
  far-sea view twice" is out of PACKAGE_RULES 15a, and request lead-9 is closed in its file with the note
  that what can still differ from load to load is the terrain where it is seen (request ocean-15). The
  gate keeps its three loads for an exact checkpoint.
- **The set now: 29 exact, 4 on a tolerance** (`lunar-touchdown` lead-8, `sweep-lunar-orbit` core-7,
  `sweep-app-pad` and `sweep-map-translunar` lead-13). Seven entries are untouched and still name Chrome
  157 in `recorded.chrome`: `ascent-cloud-deck`, `leo-night`, `leo-nadir-night`, `translunar-moon`,
  `lunar-terminator-20000km`, `lunar-orbit-low-sun`, `lunar-touchdown`. They are their references under
  158, and the gate prints its ENVIRONMENT line for them until the lead has them recorded again (no pixel
  would change; not done: no word for it).
- The red window: from the first recorded checkpoint (17:51) to STATUS's line (18:28:34, ba41eee7).

### 34.6 The self-check (18:26 to 18:39)

`selfcheck.log`: the gate with its usual three loads for an exact checkpoint; pages a snapshot of a02713ce,
no uncommitted file in what pages load; look 3, the bound on; 12.5 minutes. 33 OF 33, EVERY ONE ON ITS
FIRST LOAD: the 29 exact ones at 0 pixels; `sweep-lunar-orbit` and `sweep-app-pad` at 0;
`sweep-map-translunar` in its one pixel by one level; `lunar-touchdown` in 0.937 % of its pixels (mean
0.0072 against 0.02, 99.9th percentile 2 against 3: within its tolerance, and more than the 0.19 % of the
gate an hour before: its dust, request lead-8). No other state came up in any of the 33.

### 34.7 The budget table against its baseline (17:33 to 17:47; Chrome 158; pages of 06adf04d)

`BUDGET_COMPARE=1 npx playwright test tests/browser/integration/budget.perf.spec.ts --project=perf` in the
first batch (`budget.log`; one load a row, five for a row over the line). THE BASELINE IS NOT RE-RECORDED.

| Row | Frame median, ms | Recorded (largest load) | | Sum of the p99s against the recorded |
|---|---|---|---|---|
| pad lift-off | 5.165 | 5.095 (5.106) | +1.4 % | 6.48 against 5.53 (+17 %) |
| ascent 10-40 km | 2.894 | 2.858 (2.863) | +1.3 % | +18 % |
| LEO | 2.486 | 2.442 (2.449) | +1.8 % | +23 % |
| LEO cockpit | 2.748 | 2.741 (2.743) | +0.3 % | +25 % |
| lunar descent | 2.857 | 2.838 (2.844) | +0.7 % | +20 % |
| reentry | 2.432 | 2.391 (2.394) | +1.7 % | +23 % |
| **splashdown** | **4.542** (five loads 4.518 to 4.561) | 4.370 (4.373) | **+3.9 %: OVER THE LINE** | 5.82 against 4.52 (+29 %) |
| stony ground | 5.367 | 5.249 (5.257) | +2.2 % | +16 % |
| among kiawe | 4.696 | 4.588 (4.594) | +2.3 % | +15 % |
| thickets from 120 m | 5.692 | 5.566 (5.582) | +2.3 % | +15 % |

- **`splashdown`, the row over the line** (it was +10.3 % on c7d90fa4 in the ocean's own run; 49b7a5b9 is
  its cure). The one pass whose median moved by more than 0.02 ms against the table of the compare run
  before the round (`budget.before.json`, the run of 33.6): `ocean.water` 0.993 to 1.084 ms. The ocean's
  p99 in the row: 1.105 recorded, 1.464 now (its line is 0.9 with its two waivers). Of the +0.172 ms on
  the frame's median the near pass is +0.09; the rest is what every row carries tonight.
- **The rows without the sea: Chrome 158 (or the restart) by itself.** Their frame medians stand +0.3 to
  +1.8 % over the recorded rows (they were -0.8 to +0.6 % on 2026-12-02 morning), no pass median moved by
  0.02 ms, and THE SUMS OF THE P99S ROSE 18 TO 25 % in every one of them (core 0.53 to 0.76 at the ascent,
  terrain 1.89 to 2.27 at the lunar descent, the cockpit 0.42 to 0.67): the tail grew, the typical frame
  did not. The three ground rows with a little sea are at +2.2 to +2.3 %, close to the line. Which of the
  two it is (the browser, or the machine after a bugcheck) one more run on another day would tell; the
  baseline is tied to the browser as the pictures are.

### 34.8 Jobs 2 and 3

- **The wire's Chrome round trip at protocol 6** (`net.log`, 17:47; `npx playwright test tests/browser/net
  --project=functional` in the first batch; pages of 06adf04d): HeadlessChrome 158, 33 cases, 0 failed,
  1,229 ms (1 Playwright test passed). It was 33 of 33 at protocol 5. Nothing in `src/net` was touched.
- **`ClientStores.movedShips`** (109ee170): the twin of `removedShips` for the wire's `ships.moved`
  (protocol 6), optional for the same reason, with its doc comment (who fills it, when it empties); the
  fake session states it (always empty), the menu fixture states it (`stores.movedShips` is the settable
  `MenuFixture.movedShips`; `MenuStoresOptions.moved`; `menuMovedFixture`); the shell's line is in request
  shell-menu-8's second resolution (`newestFirst` of the shell is keyed on `removedWallMs`: the moved list
  needs a twin or a key). Typecheck clean in both configurations; 26 files, 284 tests pass. No tracked
  test was edited: `tests/unit/fakes` is not in this agent's paths.

### 34.9 The page error, a pinned browser, the PNGs, what is open

**"[test-api] terrain tile worker: Failed to fetch": NOT MET** in this agent's runs (no such line in any
log of the two batches: about 200 page loads, 20 of them of the app's page). The one occurrence known is
the ocean's: load 11 of `sweep-app-pad` in its `states.spec.ts`, 13:33:51 local, pages a snapshot of
c7d90fa4, Chrome 157 (`out/scratch/ocean/batch3.log`). What this agent was running on the machine in that
minute: an ungated `npx tsx out/scratch/lead-records-2/j3-check.ts` (it loads the definition library;
about ten seconds) and at 13:34 a `git commit`; its vitest run through the cpu gate (26 files) had ended at
13:32:35, its typecheck before that. Nothing else of this agent's was running, and no GPU job but the
ocean's.

**A pinned browser for the image gate (a proposal, not a change).**
1. Today the harness launches the machine's own Chrome (`channel: 'chrome'`, playwright.config.ts), which
   updates itself; tonight that moved nine reference images and probably the budget's p99s.
2. Pin it: a Chrome for Testing build of one named version in a git-ignored directory (Google publishes
   one per Chrome version; `npx @puppeteer/browsers install chrome@<version>` fetches it), launched through
   `launchOptions.executablePath` with the same `chromeArgs()`; the harness reads `browser.version()` at
   setup and the lead's gates refuse another version, as they refuse `HARNESS_SERVE=worktree`.
3. To be proved before it counts: WebGPU on the discrete adapter in new headless with that binary
   (`assertDiscreteGpu`, the timestamp queries of the perf specs); `docs/research/webgpu-harness.md` found
   Playwright's bundled headless shell without an adapter, which is why `channel` was chosen.
4. The pictures: one gate run with the pinned build tells. Pinned at 158.0.8127.x the 24 views that only
   WebGPU draws should be at 0 (they survived 157 to 158 to the bit); the nine that Chrome itself
   rasterises may differ, because Chrome for Testing is another build than branded Chrome (no field
   trials), and would then be recorded once more as an environment re-record. After that an update of the
   pin is a lead decision with its own re-record, not something a restart does.
5. Cost: a download of about 170 MB that is not `npm install` (the user's consent; platform-delivery or
   the lead's tooling agent), one constant, one rule in PACKAGE_RULES 14, and the budget baseline recorded
   again under the pinned build.

**The PNGs for the branch `baselines/2026-12-03-ocean`** (26 new files under `data/baselines`; the other
seven are those of `baselines/2026-12-01-look3` and `baselines/2026-12-02-look3`): `pad-noon.png`,
`pad-sunset.png`, `ascent-10km.png`, `ascent-40km.png`, `leo-day.png`, `leo-terminator.png`,
`leo-nadir-day.png`, `translunar-earth.png`, `lunar-terminator-5000km.png`, `reentry-peak-heating.png`,
`parachute-descent.png`, `splashdown.png`, `shoreline.png`, `ocean-climb-2m.png`, `ocean-climb-200m.png`,
`ocean-climb-20km.png`, `ocean-climb-400km.png`, `sweep-hud-leo.png`, `sweep-separation-debris.png`,
`sweep-app-pad.png` (the sea, 20); `sweep-map-translunar.png`, `sweep-rails-warp.png`,
`sweep-lunar-orbit.png`, `lunar-surface-cockpit.png`, `sweep-cockpit-leo.png`, `sweep-app-cockpit.png`
(Chrome 158, 6). The set as it was before the recording is kept at `out/scratch/lead-records-2/set-before/`
with `manifest.before.json` until the branch is pushed.

**Commits of this section**: 109ee170 (the contract member), 19f941b4 (the recorder's loads), fd4b305b,
e9445157, 2797d74e, e05a6efa, a02713ce (the manifest, group by group; lead-13 with the fourth), ba41eee7
(STATUS, rule 15a, lead-9 closed), the step log's commits between them, and the commit of this text.

**Open, none of it mine to decide:**
- Request lead-13 (flight-ui): two HUD views are not the same picture on every load under Chrome 158.
- The seven entries that still name Chrome 157 (34.5); whether the browser is pinned (above).
- The budget: `splashdown` at +3.9 % (the ocean's near pass); the p99 sums of every row under Chrome 158.
- For the ocean's next look: the slicks of `ocean-climb-200m` under the horizon (34.2).
- For the core's maintainer: the two-way flips at 0.0005 EV (34.4).
- The golden's two tile-identity lines (the user's consent; not touched; `MISSION_UPDATE_GOLDEN` not run).

**Scratch** (`out/scratch/lead-records-2/`): `batch.mjs` (gate, probes, budget, round trip) and `batch2.mjs`
(the recording, the self-check) with their logs, `summary.json` and `summary2.json`; `lead-word.txt`;
`ocean-run-actuals/` (the 20 kept pictures), `gate-actuals/` (the gate's 26), `set-before/`; `preview/`
(sheets, marks and details of the sea views), `chrome158/` (the nine); `ev/` (the probes' pictures);
`control/` (the scratch configuration that serves a named commit); the picture tools `explain.cjs`,
`veil.cjs`, `count.cjs`, `chan.cjs`, `level.cjs`, `detail.cjs`; `budget-diff.cjs` with `budget.before.json`
and `budget.after.json`.
