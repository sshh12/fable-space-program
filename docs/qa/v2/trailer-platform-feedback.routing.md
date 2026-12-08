# Trailer platform feedback: routing (the lead, 2026-12-07)

The feedback itself is `docs/qa/v2/trailer-platform-feedback.md` (verbatim from the trailer capture effort in the
git worktree `C:\dev\fable-trailer`, base `54fc4b81`; about 160 real-time takes of the real app). Its patch bundle
is `C:\dev\fable-trailer\out\trailer\upstream\` (git-ignored there; regenerate with `make_bundle.py`).

## What is merged, and by whom

| Bundle group | Decision | Owner |
|---|---|---|
| `bugfixes.diff` (B01 chase camera over an unloaded body, B02 milestone titles on the menu path, B36 orbit panel at extreme warp) | MERGE, each with a unit test; B02 REWORKED (the mission's scenario id is published in the snapshot beside `milestones`; no guessing by vehicle) | builder `trailer-upstream` |
| `assets.diff` (docking hardware: `dock.port`, `rcs.quad`, `module.service`, `module.hab`; seven visual files) | MERGE as its own change, with the definitions' hash pins moved once, the bounds test decided for the petals, a browser look at the Kestrel LF and the Atoll | builder `trailer-upstream` |
| `footage-hooks.diff` (`__test.setCinema`, `&pilotwarp=0`, `&fov`, `&chasemax`, `&mapmax`, `&mapflare`) | MERGE as test API and photo-mode backend: presentation only, never the simulation; stale test fixed; `flareGain` typed. THE SKY HUNK WAITS (src/render/sky/feature.ts holds the change that waits for the user) | builder `trailer-upstream` |
| `tooling.diff` (`tools/footage/trailer.mjs`, `trailerCam.js`, `qa_scan.py`, `cards.mjs`, `trailer_edit.py`) | MERGE as the footage toolchain; `trailerCam` defaults fixed (`geoEveryMs: 0`; a key with no rig field); `footageBots.test.ts` moved under tools/footage or skipped unless `FOOTAGE_BOTS=1`, with its hash expectation kept | builder `trailer-upstream` |
| `prototypes.diff` (`footageMp.ts`, `footageDock.ts`, `giantPlanet.ts`, `footageGrade.ts`) | NOT MERGED as product code. They stay in the worktree as proofs for planet-render, flight-hud-multiplayer, map-multiplayer | - |
| `data.diff` (25 `trailer-*` scenarios, two surface files) | NOT MERGED (every scenario file moves the definitions' hash) | - |

## Bugs, by owner (each owner's request file names its rows)

| Bug | Severity | Owner | Request |
|---|---|---|---|
| B04 flare: black disc at sunrise; B05 flare visibility samples jittered depth (30 Hz strobe); B10 the Moon a glare ball 1 frame in 12 | high / high / medium | sky | sky-lighting-13 |
| B06 flare normaliser freeze 0.3 to 0.6 s | high | sky | THE UNCOMMITTED CURE THAT WAITS FOR THE USER |
| B07 meter uses the mean sphere (white-out at sunrise); B08 exposure surge before orbital sunrise; B09 entry plasma blown out; B12 specular glints and bloom blobs strobe | high | render core | core-12 |
| B11 far plumes flash on alternate frames; B31 one pad-smoke volume for the whole world; B27 one dropped frame after LIFTOFF | medium | vfx | vfx-13 |
| B21 clouds blocky from 20 to 400 km, speckle under a telephoto track; B30 atmosphere status never done on bodies without one | medium / low | atmosphere | atmosphere-clouds-15 |
| B20 ink-blot speckle on the lunar terminator; B23 shore surf checkerboard | medium / low | terrain (B23 with the ocean) | terrain-render-12 |
| B24 first-use hitches 450 to 550 ms; B25 title to first launch; B26 dawn dive near-black; B28 `pilot=1` throws without a target body; B29 briefing's start view not applied; B33 pad board keeps "Taken"; B22 cockpit-to-chase blend clips the hull | high to low | app (and src/camera) | app-integration-37 |
| B18 RECOVERY line flips zones; B19 "Loading terrain" pill flashes; B34 "Limited to x4" note; B35 HUD toggle drops a frame; B32 shell lab fixtures look live | low-medium | flight UI / shell | flight-ui-11 |
| B15 renderer ghost of the base vessel at hard dock; B14 cut canopies with teal stripes; B13 pad floodlights as fixed-size orbs (shell-menu-9) | medium | vehicle and pad | vehicle-pad-15 |
| B16 the docking pilot stalls or diverges off-axis; B17 a craft placed inside the join distance passes through (document, or an "as approached" placement for tools); after soft capture the pair turns at 0.23 deg/s | medium / low | contact-docking | contact-docking-4 |

## Content gaps (section 3), and where they are planned

- 33 of 58 parts have no visual file: 7 of 8 vehicles cannot be drawn (3.2). THIS IS THE v2 FLEET: package
  `fleet-models-pads`, started after `assets.diff` is in (it shares `src/render/vehicle/parts`).
- 24 of 25 pads have no structures (3.3; request fleet-data-6): the same package.
- No `render.surface` beyond Earth and the Moon, no giant renderer, no atmosphere off Earth (3.4): package
  `planet-render`; the worktree's Mars / Phobos surface files and `giantPlanet.ts` are its proofs of concept.
- Weather, ring waves at splashdown, missing sounds, photo mode (3.5): not planned; the footage hooks are the
  photo-mode backend.

## Licences (section 4): with the user

Sentinel-2 cloudless (CC BY-NC-SA) and the matteason cloud map (no licence stated) block a commercial release and
a promotional trailer. Decided earlier: the cloud map is replaced by a procedural cover (no new dataset). The
Sentinel-2 question stays on the user's list. HYG (CC BY-SA): the derived star tables are share-alike.

## Process (2.8)

- Unfinished work in the shared working tree reached the footage (the ocean did not typecheck on 2026-12-05). RULE
  RESTATED: nothing that does not typecheck stands in the working tree when a builder stops; a successor's first
  act is to finish or take back its predecessor's uncommitted work.
- A new file under `data/defs/scenarios` or `data/defs/visuals/parts` moves the definitions' hash: such a commit
  says so in its first line and moves the pins in the same commit.
