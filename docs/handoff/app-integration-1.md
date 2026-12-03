# app-integration-1 (wave 4.5): the app on LocalSession - hand-off, kept as a RUNNING STATE

Builder 1, 2026-12-03. The brief: `docs/WORK_PACKAGES_V2.json`, id `app-integration-1`. Paths: `src/app/**`,
`index.html`, `tests/browser/app/**`, `tests/browser/mission/**`, `tests/unit/app/**`, this file.

## 0. STATE (read first; the newest line is the truth)

- 2026-12-03 11:40 UTC, builder 1. THE MENU PATH HAS BEEN SEEN IN A BROWSER (batch 1, pages of c043c9f1, real
  Chrome 158 on the RTX 5090, 1280 x 720): the page without a scenario boots with no loading screen to the
  shell's title over the live planet at the dawn line in 33.3 s on the dev server (GPU 0.7 s; definitions
  0.9 s; the session ready 2.8 s; the sound 2.9 s; render pipelines 2.4 to 26.8 s, 157 shader modules; sky,
  atmosphere, models 22.4 to 27.0 / 27.2 / 30.1 s; the ground 31.4 s; the opening move and the final view
  33.2 s), the graphics profile of the adapter is in force before the title (clean profile: the starting
  preset High at 2.4 MP, origin 'seed', a calibration due), a key opens the hub on Play ("Launch", "Resume",
  "Practice"; the top bar says OFFLINE: the link is 'local'). LOOKED AT: `menu-title.png`, `menu-hub-play.png`
  (out/screens/app-integration-1). The run's menu test then stopped in the Hangar (its wait asked for an idle
  renderer under a turning turntable: the spec's fault, mended; batch 2 is in the queue with the tabs, the ten
  direct-path tests and the two specs of request -15). On that run five direct-path tests of app.spec.ts were
  red for one reason: they opened the page without a scenario (mended in the spec: a048d371).
  SINCE THE FIRST JOIN: the graphics profile (src/app/graphics.ts, 4aada2e2); the title's first frames do not
  wait for the sound (12f14d73); THE ENTRY IS A SMALL CHUNK (580d7564: the built page's `fsp-main` is
  `main-*.js` of 14,088 B, the program `boot-*.js` of 3,764,740 B is asked for with import() once the boot's
  progress is on the page; before the split the entry was one chunk of 3,775,429 B); request
  app-integration-16 (nothing makes or honours a presentation vessel: the Hangar has no craft to show in the
  empty universe); the cold-start spec for the production build (written, not yet flown: it needs the stack
  slot and the GPU slot).

- 2026-12-03, builder 1, FIRST JOIN COMMITTED (not yet seen in a browser when this line was written: the batch
  that looks at it is queued behind this commit; section 3 gets its result). THE PAGE HAS TWO PATHS
  (`src/app/settings.ts` `isDirectPath`): without `?scenario=` it is THE GAME (no loading screen: the shell's
  title over the live scene from the boot on, the hub, a flight where the transit hands it over: `src/app/menu.ts`
  over `src/shell`, on one `LocalSession` for the page's life, which is the shell's `lobby` AND `practice`); with
  `?scenario=<id>` (or `&pilot=1` alone) it is THE DIRECT PATH, unchanged (loading screen, the scenario flown
  at once): the image gate, the budget, every integration spec and the browser mission by URL keep their pages.
  WAITING FOR THE SESSION (the lead's decision of this morning, section 2): a scenario whose start enters no
  craft (kind 'none') and the mission riding on the spawn. Until its commit, the menu path is opened with
  `&menuscenario=<a scenario id>` (the spec does it and says so); without it the page says which scenario is
  missing.

## 1. THE APP AS IT STOOD ON HEAD BEFORE THIS PACKAGE (3d15c221, measured before any change)

| What | State on 3d15c221 | How it was seen |
|---|---|---|
| What boots | The v1 game on `createSession` (LocalSession over the universe): `/` flies the definitions' mission scenario behind the loading screen; the capability gate runs first (index.html, src/gate); NO shell, NO menu, NO graphics profile from a calibration (the renderer runs at its defaults), Esc / P is a local pause, `Game.stop()` has no caller | reading src/app/main.ts, game.ts |
| tests/browser/app, functional | 9 of 10 passed in 14.0 min. THE ONE RED: "frozen start ... a second load gives the same picture": chase, load 1 against load 2, max 18 of 255 on 0.001 % of the values (the class of request lead-13: a view with the HUD is not one picture on every load under Chrome 158; not this package's change: the pages were HEAD's) | `node tools/dev/heavy.mjs --class=gpu -- npx playwright test tests/browser/app --project=functional` (out/scratch/app-integration-1/logs/a-head-functional.log) |
| Seconds to the revealed view, dev server, 1280 x 720, cold | 72.4 s to the pad's final view (GPU 0.8 to 0.9 s; definitions to 1.2 s, 222 files; simulation ready 4.1 s; render pipelines 3.4 to 55.1 s, 161 shader modules; sky, atmosphere, models 32.6 to 55.1 / 55.9 / 59.2 s; sound 4.3 s; terrain at the start to 71.8 s, 447 tiles, level 20; first frames 72.0 s). Lunar surface cockpit 47.1 s, trans-Earth coast 36.3 s. Three CPU jobs of other builders ran beside it | the same run, test 1 and 2 |
| A short flight | lift-off, 4.08 km at MET 45.3 s, 201 m/s up; the display's frame interval in that climb at 1280 x 720 p50 17.4 ms (the harness's own clock, not the 60 Hz line) | the same run, test 5 |
| The frame per phase (existing instruments), the bytes and seconds to the title on the production build | NOT YET MEASURED on HEAD by this builder (section 6 says what is left); the lead's numbers of this morning stand meanwhile: CPU frame at lift-off 6.88 / 10.98 ms median / p95 (15.4 / 25.9 at half speed); 321.6 MB fetched before flight | docs/STATUS.md |

## 2. DECISIONS

- THE MENU'S UNIVERSE (the lead, 2026-12-03, on this builder's question): a `LocalSession` always entered its
  scenario's craft, seated and counted flown on its pad, so a menu launch to that pad was moved silently to the
  next pad. NOT an adapter in src/app. The session's builder gives: (1) a scenario whose start enters no craft
  (start kind 'none', the default mission's instant): nobody seated, every pad free, the clock running: this is
  what the menu path holds for its life, as `lobby` and `practice` (link 'local': the title says Offline;
  app-integration-2 hands the NetSession in as `lobby`, `src/app/menu.ts` `createShell({ lobby, practice })`);
  (2) `SpawnRequest.mission`: the id of a scenario whose objectives apply to the spawned craft. A craft launched
  through the menu lifts off later than the scenario's instant: the menu-started mission is not the golden
  flight to the bit; its acceptance is all milestones, cheatCounter 0, no errors.
- `src/app/settings.ts` `menuScenario`: the first scenario in id order whose start is of kind 'none'; no
  scenario id is named in code and there is no other default (a library without one cannot open the menu and
  the error says so; `&menuscenario=<id>` names one for a test).
- Two specs of other packages loaded the page without a scenario and expected the pad: request
  `docs/requests/app-integration-15.md` (pad-pools.spec.ts:74, shell/shell.spec.ts:8).

## 3. THE JOINS MADE (each with its spec)

| Join | Where | Spec | State |
|---|---|---|---|
| Two paths; the direct path unchanged | settings.ts `isDirectPath`, main.ts | tests/browser/app/app.spec.ts (the ten of section 1) | built; browser run queued |
| The boot without a loading screen: the steps of the direct path's loading screen, kept without a screen and reported by the title's status line; the first paint's boot screen (index.html) carries the step until the shell is on the page | bootProgress.ts, main.ts, index.html | menu.spec.ts, first test | built; browser run queued |
| The shell over the live scene: made before the renderer (its title stands while the scene is built), ticked by its own loop until the frame loop exists; `booted()` and `gatePassed()` when the scene exists; Play opens when the view is final | game.ts `makeMenu`, menu.ts | menu.spec.ts, first test | built; browser run queued |
| The opening move (shell-menu 0c (e)): the boot's last frames look along the bearing a dive to the home pad begins with until the scene there is final, then come round to the menu orbit | menu.ts `opening`, game.ts `whileLoading` | menu.spec.ts (`opening === 'done'` before the title offers its key) | built; browser run queued |
| The menu's camera per screen (planet from the menu orbit with `menuFraming`, turntable, site, pad), glides, lens shift, exposure hints | menu.ts | menu.spec.ts (screens of every tab) | built; browser run queued. The turntable shows a craft only when one of that vehicle stands in the scene (an empty universe has none: section 6) |
| Input contexts (menu, transit, flight) from the shell's intent; the flight menu on Esc / P over the live flight (no pause on the menu path) | game.ts, menu.ts `intent` | to write | built, unseen |
| The transit with its gates (the launch acknowledged, the simulation's ground in, the craft's models in), the holding drift with its words, the hand-over into the chase rig (a blend about the craft in log distance) | menu.ts `transitFrame`, game.ts `handedOver` | to write, when the session's commit is in | built, unseen |
| Leaving (detach, the rise back, `left()`), a resume (attach, a log-distance arc to the ship), a lost craft ("Back to the menu" on the HUD's failure card) | menu.ts `riseToMenu`, `resume`, game.ts | to write | built, unseen |
| The leave guard by the shell's rule (request shell-menu-2) | game.ts `inFlight` = `shouldGuardUnload` | unit: tests/unit/shell/model.test.ts (the shell's) | built |
| The menu's type faces before the title (request shell-menu-4, item 2, for the menu; the HUD's family is the lead's `UI_FONT_FAMILY`) | main.ts `loadShellFonts` | menu.spec.ts | built |
| The session is let go with the page | main.ts `pagehide` -> `Game.stop()` -> `sim.dispose()` | none | built |
| `window.__test.sessionKind` ('local'), `stores()`; `window.__menu` (the shell's hooks with the host's) | testHooks.ts | menu.spec.ts | built |

## 4. PUBLIC API (src/app)

```ts
// settings.ts
isDirectPath(settings: Pick<AppSettings, 'scenarioId' | 'pilot' | 'menu'>): boolean
menuScenario(defs: DefLibrary, requested: string | null): string        // throws when no start of kind 'none' is defined
AppSettings += menu, menuScenarioId, reducedMotion, uiScale             // &menu=1, &menuscenario=, &reduced=1, &uiscale=
// bootProgress.ts
createBootProgress(): BootProgressTracker        // a LoadingScreen without a screen; steps(): BootStep[]; extra(label); mounting()
// menu.ts
createMenuHost(deps: MenuDeps): MenuHost         // shell, owns, opened, viewSettled(), frame(snapshot, dt, frameMs): CameraState | null,
                                                 // update(dt, flightMenuPressed), endFlight(end), hooks(), dispose()
MENU_FOV_Y, RESUME_BLEND_S, HAND_OVER_BLEND_S
// game.ts
GameDeps.menu?: { boot(): BootProgress; settings: SettingsHost; cards; mounting(); reducedMotion?; uiScale? }
Game.menu: MenuHost | null
// pilot.ts
PilotDriver.start(mission?: ScenarioDef)         // the menu path names the mission the launched craft carries
// timing.ts
FRAME_STAGES += 'shell'                          // the shell's update is inside the CPU frame line
// window
window.__menu: { hooks(), action(action), endFlight(end) }     window.__test.sessionKind, stores()
```

URL: `/` the game; `/?scenario=<id>[&pilot=1]` the direct path; `/?pilot=1` the direct path on the definitions'
mission; `/?menu=1&pilot=1` the menu path with the scripted pilot taking the craft at the hand-over.

## 5. HOW TO RUN AND VERIFY

- `npx vitest run src/app tests/unit/app tools/dev/boundaries.test.ts`; `npm run typecheck:paths -- src/app tests/browser/app tests/browser/mission`
- `node tools/dev/heavy.mjs --class=gpu -- npx playwright test tests/browser/app --project=functional`
- the mission: `node tools/dev/heavy.mjs --class=gpu -- npx playwright test --project=mission` (alone in the GPU slot, about 45 minutes)

## 6. WHAT IS LEFT, IN ORDER (the successor's list; nothing below is done unless section 0 says so)

1. LOOK at the first join in a browser (the queued batch): the title, the hub's tabs, no error; the direct
   path's ten specs still as in section 1.
2. Graphics: `window.__fspGate`, the quality table, `startGraphics` after the canvas has settled,
   `renderer.setQuality(boot.profile)` before the title, the resize rule, `announceDrawing`, the Settings
   screen's `GraphicsHost` (labs/shell/settingsHost.ts is the reference; capability-settings 10 and 10b), the
   profile read back in flight; then the calibration host over the app's session and cameras (labs/bench/main.ts
   is the reference) and the first Play's probe.
3. The Deploy flow when the session's commit is in (the scenario of kind 'none', `SpawnRequest.mission`):
   by keyboard and by mouse to the pad; leave and resume a parked ship; Practice with the network blocked;
   Credits; the block pages still do not request the main bundle (the gate's specs hold that today).
4. The turntable's display vessel in an empty universe (`VesselSnapshot.presentation`: the contract names it;
   the app adds the craft to the snapshot it renders) and the exploded stage view.
5. The browser mission by URL (one run, alone in the GPU slot), then through the menu by keyboard
   (`/?menu=1&pilot=1`), with the per-phase lines.
6. The budgets: the frame per phase (app.perf.spec.ts and the mission's lines), the v2 columns (menu and
   turntable, transit, low Mars orbit, map), the cold start on the production build against 25 MB and 8 s
   (`npm run stack:client`; `STACK_NAME=fsp-app-integration-1 npm run stack -- --page=build -- ...`), the gate's
   entry chunk in the first paint (request bodies-activation-3), "the page never stalls" from the title to
   control on the pad.

## 7. NOT MET (said plainly; this list is the truth until a line above says otherwise)

Everything of the brief's ACCEPTANCE is unproven at this commit: no browser has seen the menu path yet.
