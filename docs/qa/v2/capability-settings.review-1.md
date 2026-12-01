# Review of `capability-settings` (wave 4.1)

Nothing on the package's paths has changed since 2026-11-24. The render side holds up; the gate, the calibration's guards, the stored-settings key and the Intel table do not.

## What I ran

- **Unit and static:** the package's 72 tests pass (the solver fixture is present), typecheck of its paths is clean, boundaries 93 of 93, placeholder scan clean. `tests/unit/fakes/deprecated.test.ts` fails (finding 1).
- **Browser batch 1** (10 of 10 pass, through the GPU gate): gate 4, settings 2, calibration 3, the LEO A/B.
- **Browser batch 2:** every reference image with the top profile applied, through a scratch spec over the repo's harness.
- **Probes:** gate, store, controller and solver on fakes and the recorded shots; the production build made in memory (nothing written), with and without the plugin.

All my perf numbers are provisional under rule 16: other agents' CPU jobs ran and commits landed under the frozen page server. I edited nothing in the repository, restored the builder's files under `out/` that the specs overwrite, deleted my scratch directory and left no process.

## What holds

- **Ultra is today's picture.** 31 of 33 reference checkpoints show 0 differing pixels with the top profile applied, each on its first load, and 0 again after Low was really rendered and the top re-applied. The two app pages cannot take a profile (the app exposes no `setQuality`); the lead's self-check covers them at the default.
- **Nothing is lowered at Ultra.** The diff since the tag keeps 8 px per quad, 2048 shadow maps, 96 and 24 steps, AO 2x6 and effects at 1; no caller ever overrode them.
- **Settings change cleanly.** Every setting through every level: no GPU error, 238 textures before and after.
- **The calibration is stable on this machine.** 23.1 s, Ultra, predicted worst 6.24 ms, confirmation p95 6.44 ms; the builder's two runs gave 6.41 / 6.57 and 6.50 / 6.59.
- **A blocked visitor fetches no main bundle and no tiles.** The dev spec shows it. In the build the page is 2.6 kB plus a 16.1 kB entry chunk (6.5 kB gzip), and the 2.66 MB main chunk is named only by the dynamic import.
- **The copy-report is harmless.** It holds vendor, architecture, features, nine limits, browser, window pixels, dpr and a hash; the gate reads no storage and sends nothing.
- **The step-down terminates.**

## Findings

1. **Blocker: a unit gate is red.** `index.html:106`; rule `html` of `tests/unit/fakes/deprecated.test.ts`.
   - Problem: the gate's inline module script is "code written into the page". Neither the hand-off nor request capability-settings-1 mentions it, and registering the plugin does not cure it.
   - Evidence: ran it, 1 of 17 fails on exactly that line.
   - Fix: `<script type="module" src>` pointing at a two-line boot module that the plugin inlines at build, or one exception line from the lead.

2. **Major: the gate cannot fail open on a hang or a failed load.** `src/gate/index.ts:50,65`; `checks.ts:83,119`.
   - Problem: no timeout on `requestAdapter` or `requestDevice`, `await loadMain()` is unguarded, and the page has no fallback. The visitor stays on "Loading the program" for good.
   - Evidence: with a fake adapter that never settles, `runGate` is still pending after 3 s. In the build the gate is started by an external module chunk in both variants (16.1 kB without the plugin, 2.4 kB with it), so "no request before the checks" is not achieved.
   - Fix: race each await against about 8 s into the `deviceFailed` page; catch `loadMain` into a page with Reload; let the inlined script start the checks itself.

3. **Major: the calibration stores a result from shots with no frames.** `src/bench/calibration.ts:115-145`; `costModel.ts:68-72,104`; `labs/bench/main.ts:196-206`.
   - Problem: a hidden, minimised or occluded tab renders nothing while the wall-clock waits still elapse. Zero frames reduce to p95 0, the no-timestamps branch is taken, and Ultra is "confirmed". The test flags disable backgrounding, so no test sees it.
   - Evidence: `runCalibration` with a fake host 10 times slower than the 5090 and empty shots returns Ultra, confirmation p95 0, held, cpuScore 8282.5.
   - Fix: a shot with too few frames, or a document not visible, aborts without storing; a score from it is never sent.

4. **Major: the settings key drops the player's own choices.** `src/gate/report.ts:157-167`; `checks.ts:51`; `src/bench/boot.ts:40-63`.
   - Problem: the key holds the browser's major version, the window's inner size at load (not the display) and dpr. A calibration clears overrides, and a benchVersion bump shows the seed preset until the re-run.
   - Evidence: on one 1440p machine the fingerprint differs between maximised and F11, at 110 % zoom, and from Chrome 142 to 143. A stored custom profile (1.6 MP, clouds Low) came back as High at 2.4 MP with a calibration due. frontend-ux 9.6 lists these fields; the consequence is the finding.
   - Fix: key on the adapter only; treat browser and screen as "calibration stale"; always start on the stored profile and re-apply overrides onto a new result.

5. **Major: the Intel class table does not match what Chrome reports.** `report.ts:66-67`; `src/core/gpu/device.ts:106-107`.
   - Problem: none of the table's discrete patterns is a name Dawn has, and `^gen-?\d` catches the Arc A-series. The acceptance line holds only on the test's invented strings.
   - Evidence: Dawn's `gpu_info.json` (fetched today) has Gen 12 LP, Gen 12 HP (ids 0x4F00 and 0x5600, the Arc A-series), Xe LPG, Xe 2 LPG, Xe 2 HPG, Xe 3 LPG. `gateClassify('intel','gen-12hp','')` gives integrated, so the seed is Low, and it stays Low if the player skips. `xe-2hpg` and `xe-2lpg` give unknown.
   - Caveat: the hyphenated spellings follow the rule that yields the known `gen-12lp`; one look at a real adapter report would confirm them.
   - Fix: take the names from that file and the fixtures from real reports.

6. **Major: the confirmation cannot tell a profile that holds from one the governor is holding, and a pessimistic model is never corrected.** `calibration.ts:126-159`; `labs/bench/main.ts:191,221`.
   - The confirmation runs with the governor on and reads only p95. With the real `governorStep` and a simple cost model, profiles 5 to 118 % over budget at Ultra on 1440p all report 9 to 10 ms "held".
   - The ballast run, reproduced: the solver says "even the lowest settings are predicted over the frame budget" and picks all-Low at 0.9 MP, predicted 12.84 ms. The confirmation measures 8.12 ms and nothing steps up. The builder's earlier table held 8.61 ms at the same resolution with four settings at Ultra.
   - On the reference GPU the model is 12 % optimistic at lift-off at the Low preset (2.31 predicted, 2.63 measured).
   - The eight missed cells are at most 0.27 ms in non-binding shots and cannot break a budget.
   - Fix: confirm with the governor off, or require quality scale 1 and scale at the cap; refit the pixel exponents from the confirmation and re-solve once upward.

7. **Major: the pixel cap and the floor.** `src/render/core/renderer.ts:599-609`; `src/bench/settings.ts:70-74`.
   - Ultra is 3.7 MP: 2565 x 1443 on 4K and 2973 x 1245 on 3440 x 1440. `setPixelCap` refuses anything above it. Before this package the renderer drew native and the governor decided.
   - The floor is `min(renderScaleMin, cap)` in display units. Low on 1440p, and Low, Medium and High on 4K, have no dynamic resolution at all. Hand-off section 7 says "0.5 of the cap", which the code does not do.
   - A "time at the floor" measure is then always 100 % for those players.
   - Fix: a native step, a floor relative to the cap with an absolute minimum, and a definition of "at the floor". These need the lead's decision.

8. **Major: at Low the cockpit's instruments cannot be read.**
   - Evidence: `levels-cockpit-low.png` against `-ultra.png` at 1440p. The changing values on the MFD (speed, altitude, vertical speed, clock) are smears. The app's cockpit view has no DOM duplicate of them (`sweep-app-cockpit`).
   - Fix: composite the MFD glass at display resolution, or raise the cap in interior view.

9. **Major: the first minute on a slower machine.**
   - Every adapter flies four shots at Ultra at up to 1440p (`calibration.ts:106`). On an integrated GPU that is 20 s at a few frames per second, ending in a warning.
   - Reach, on the recorded shots scaled by k: Ultra holds to 1.3; 2.4 MP at 2; 1.2 MP at 2.5; 0.9 MP at 3; all-Low and over budget at 4. Low passes 33 ms near 13. Resolution is shed before settings because settings alone save about 25 %.
   - The needs list is 6,203 literal paths and 489 MB on disk, all required before the calibration may start. It is the lab page's network log, not what the shots draw: 134 MB Milky Way faces, about 69 MB Moon, 39 MB Earth globals, 102 MB Earth height.
   - The measuring path does not wait for renderer idle (`main.ts:196-197`).
   - Fix: a 1 s probe at the seed preset first; split the boot set from the shots' needs; wait for idle, bounded.

10. **Major: the CPU score cannot carry a threshold yet.** `src/bench/cpuScore.ts`; `main.ts:216,224-232`.
    - Evidence: one machine scores 100.7 (builder), 75.2 and 83.9 (my runs, with another agent's vitest on a CPU slot), and 123.7 to 130.8 on the path without timestamps. The first sim probe of a page is 13 to 15 % slower than later ones, and the calibration runs exactly one.
    - The reference was recorded in the lab's `frame` zone, not the app's.
    - `weakClientCpuScore` = 40 rests on one machine and arithmetic. Below it the server plans for the client, and census and near-tier rates halve.
    - Fix: best of several warm probes, one statistic on both paths, a reference recorded in the app, and recordings from slower machines before the field is set.

11. **Minor: a level changes brightness, not only noise.** With Low applied at the same paused instant, `splashdown` differs from its reference by a mean of 13.2 of 255 over every pixel; other scenes differ by 0.04 to 3.6. The builder's pictures show the overcast sky at 140 / 124 / 134 / 131 from Low to Ultra, so "decks keep their look" is not true there. Shadows and AO have a High equal to Ultra. Outside this package: every splashdown picture, Ultra included, shows a dark box in the water under the capsule.

12. **Minor: rows of the brief missing or narrowed.** Other-craft detail and texture budget are stated as not built. The dropped ocean setting was a near-range knob; the brief's FFT size and cascades were never measured, although `ocean.fft` is a timed pass. Cloud and effect march resolution, aerial slices and rock density are absent and not listed.

13. **Minor: the LEO row is noise, not the package.** In one paused page, no profile reads 2.753 and 2.760 ms and Ultra 2.755 and 2.778 (+0.4 %), with the core at 0.591 throughout. In the builder's run the core's p99 took two values, about 0.59 and 0.76 to 0.79, in both arms. By reading, Ultra with a pinned scale adds no pass, uniform or pipeline. The row's p99 statistic cannot carry a 3 % criterion. I did not make the commit-against-commit comparison (it needs a second checkout).

14. **Minor: a pending `setQuality` is invisible to captures.** `isIdle()` and `busy()` (`renderer.ts:730,1384`) ignore it, and a rebuild timer can land inside a capture started without awaiting. The leak test counts textures only, over one cycle.

15. **Minor: the plugin.** `inlineGate` passes the code as a replacement string (`tools/server/gatePlugin.ts:49`), so `$'` or `$&` in a future gate would corrupt it (a probe: 44 bytes became 876; today's bundle has none). No CSP exists anywhere; the inline script and the injected style will need one.

16. **Minor: block-page copy and the mobile rule.** The laptop step is Windows-only on every OS. Linux Chrome and non-secure origins get "update Chrome". A missing feature in an untested browser never says "try Chrome". `?safe=1` is not linked and the app ignores it. A Windows 2-in-1 without its keyboard is told it is a phone.

17. **Minor: evidence hygiene.** `levels-liftoff-*.png` (non-check) show no engines lit; the `-check` set is the valid one. There are no per-setting pictures, only presets. `out/capability-settings/calibration.json` holds only the no-timestamps run. `quality.json` ships 273 kB of paths.

18. **Minor: robustness.** A host error in a shot rejects the calibration instead of falling to the safe preset. A stored profile is not validated before use. The seven limits above WebGPU's defaults were never checked on any adapter but the 5090.

## Acceptance

| Line | Status | Note |
|---|---|---|
| Ultra: wave-2 perf lines within 3 % | not done | not run by the package or by me |
| Ultra: budget table within 3 % | claimed | 9 of 10, provisional; LEO per finding 13 |
| Ultra: every reference image | proven | 31 of 33 with the profile applied; 2 at the default by the lead |
| Unit: each feature and limit gives its reason | proven | |
| Unit: mobile and iPadOS | proven | plus my fixtures |
| Unit: Intel never integrated by default | claimed | false for `gen-12hp` |
| Unit: solver Ultra at 1440p, x3 valid, step-down ends | proven | |
| Browser: three block pages, no main bundle | proven | dev spec and build |
| Browser: calibration under 30 s, Ultra | proven | three runs |
| Browser: ballast gives a lower profile that holds | proven as worded | finding 6 |
| Browser: every level, no error, no leaked texture | proven | textures only |
| Title on the hint preset; refuses until resident | claimed | bench lab only |
| Predicted cost within 25 % | not met, stated | 64 of 72; my count 62 of 70 |
| Gate inlined by a registered plugin | not done | request open; finding 1 |
| Player count; `?safe=1` | claimed | never seen; flag only |
| Path without timestamp queries | proven in function | High on the 5090, 9.83 ms |
| cpuScore and the threshold | claimed | finding 10 |
| Stored per fingerprint, re-run triggers, below minimum | unit only | finding 4 |
| Needs list and `resident()` | proven | 99.9 % coverage; 489 MB against 150 MB, stated |
| First minute in the app | not done | app-integration-1; the app reads none of it |

**Verdict:** the quality plumbing is sound (Ultra is today's picture to the bit and costs the same), but the package is not ready to wire into the app: one unit gate is red, and findings 2 to 5 need a fix round, while 6 to 10 need decisions from the lead.

---

## Appendix: what a fix-round builder needs to reproduce the findings

The report above is as delivered on 2026-11-30. This appendix adds the inputs behind it. My scratch scripts were deleted with the scratch directory, so the inputs are written out here in full; every one of them calls the package's own exported functions.

### A.0 Runs, commits and commands

| Run | Tree | Command |
|---|---|---|
| Unit | HEAD 5c9b853 (package paths unchanged since) | `node tools/dev/heavy.mjs --class=cpu -- npx vitest run src/gate src/bench tests/unit/bench tests/unit/gate tests/unit/render-core/quality.test.ts` (6 files, 72 tests) |
| Deprecation test | HEAD d904064 | `node tools/dev/heavy.mjs --class=cpu -- npx vitest run tests/unit/fakes/deprecated.test.ts` (1 failed of 17: `index.html:106: <script type="module" data-fsp-gate>`, "code written into the page") |
| Browser batch 1 | page server frozen at HEAD 770a9cb | `node tools/dev/heavy.mjs --class=gpu -- npx playwright test tests/browser/gate tests/browser/bench tests/browser/integration/quality-ab.perf.spec.ts --project=functional --project=perf` (10 passed, 7.3 min) |
| Browser batch 2 | page server frozen at HEAD 3f903c0 | a scratch Playwright configuration (the repo's `globalSetup`, `chromeArgs`, 1280 x 720) with one scratch spec; see A.7 (33 passed, 16.1 min) |

Both browser runs carry the harness's note "the working tree changed during this run" (other packages' commits and saves; none on this package's paths).

Numbers of batch 1 not in the report body:

- Gate: pass in 103 ms (`nvidia blackwell`, Chrome 157).
- Settings: `pad-noon` Ultra against no profile 0 pixels, back from Low 0 pixels, Low against no profile 86.3 % of pixels (mean 2.39); shadow rebuilds 1,006 to 1,009 ms, every live setting 1 to 2 ms; render scale at 1600 x 900: Low 0.791, Medium, High and Ultra 1.000.
- Calibration: needs recorded 4,897 / 586 / 540 / 189 files, 99.9 % in the table; warm-up 2.7 s for 6,203 files; explicit CPU probes 53.5, 46.5, 46.2 ms; shots p95 5.89 (pad dawn), 6.24 (lift-off), 1.91 (LEO), 2.33 (cockpit) ms; cpuScore 75.2.
- Ballast: 5,606 iterations (7.00 ms measured at the seed preset); result Low at 0.9 MP; cpuScore 83.9.
- Without timestamps: High, one step, confirmation p95 9.83 ms; shots read 10.6 / 17.1 / 5.4 / 6.8 ms p95 by queue latency; cpuScore 123.7.

### A.1 Finding 2: the fake adapter and the build

The environment handed to `runGate` (`src/gate/checks.ts`):

```ts
const desktop = {
  userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Safari/537.36',
  uaDataMobile: false, platform: 'Win32', maxTouchPoints: 0, coarsePointer: false, anyFinePointer: true,
};
const features = new Set(['float32-filterable', 'depth-clip-control', 'texture-compression-bc']);
const adapter = {
  features: { has: (n) => features.has(n), forEach: (cb) => features.forEach((f) => cb(f)) },
  limits: { ...GATE_MIN_LIMITS },
  info: { vendor: 'nvidia', architecture: 'blackwell', description: '' },
  requestDevice: () => new Promise(() => {}),          // never settles
};
const env = {
  mobile: desktop,
  gpu: { requestAdapter: async () => adapter },
  brands: [{ brand: 'Google Chrome', version: '142' }],
  windowCss: [2560, 1305], dpr: 1,
  apis: { offscreenCanvas: true, worker: true, indexedDb: true, webSocket: true, audio: true },
};
```

- `Promise.race([runGate(env), <3 s timer>])` resolves with the timer: the gate is still pending.
- The same with `gpu: { requestAdapter: () => new Promise(() => {}) }`: still pending.
- Two related cases that pass and are worth a test each: an adapter with `limits: {}` passes (an absent limit is not checked), and an adapter with `info: undefined` passes with class unknown.
- An adapter whose only fallback flag is `adapter.isFallbackAdapter: true` (no `info.isFallbackAdapter`) is correctly blocked as `fallbackAdapter`.

The build, made in memory with Vite's API from a script outside the repository:

```ts
build({ root, configFile: 'vite.config.ts', logLevel: 'error',
        plugins: withPlugin ? [gatePlugin(root)] : [],
        build: { write: false, sourcemap: false, reportCompressedSize: false } })
```

| | Without the plugin (HEAD) | With `gatePlugin(repoRoot)` |
|---|---|---|
| `index.html` | 2,597 B (gzip 1,282) | 16,574 B (gzip 6,667) |
| Inline gate script | none | 13,932 B (gzip 5,642), `<script data-fsp-gate-inline>` |
| Script tag that starts the gate | `<script type="module" crossorigin src="/assets/main-*.js">` | the same tag, another hash |
| That entry chunk | 16,137 B (gzip 6,524): the gate, Vite's modulepreload polyfill and preload helper | 2,357 B (gzip 1,134): the polyfill, the helper and the call |
| Main bundle | 2.66 MB, a dynamic chunk named only by the entry's dynamic import | the same |
| CSS assets | none | none |

- `bundleGate` output contains arrow functions, `async`, `catch{` and template literals, and no `?.` or `??`.
- The entry chunk (Vite's helper, target es2023) matched my pattern for optional chaining and holds a `csp-nonce` lookup. I did not isolate the matching text, so treat "the entry chunk needs a 2020 browser" as likely, not shown.
- `data/defs/render/quality.json` ships in the build at 272,986 B (gzip 20,816).

### A.2 Finding 3: the fake calibration host

Inputs:

- `table` = `parseQualityTable(data/defs/render/quality.json)`.
- `settings` = the declared settings of `CORE_QUALITY`, `ATMOSPHERE_QUALITY`, `TERRAIN_QUALITY`, `VFX_QUALITY`, in that order.
- `recorded` = `out/capability-settings/calibration-run4.json`, member `calibration.result.shots` (the four shots of the builder's run: lift-off p95 6.569, mean 6.104 ms).
- `scaled(k)` = each shot with `gpuP95`, `gpuMean` and every group multiplied by `k`.

The host, for `k = 10`:

```ts
const PASS = { shadows: 'vehicle.shadow', ambientOcclusion: 'core.ao', clouds: 'atmosphere.cloudMarch',
               atmosphere: 'atmosphere.march', terrain: 'terrain.gbuffer', effects: 'vfx.transparent', fixed: 'core.lighting' };
const host = {
  settings: () => settings,
  displayPx: () => [2560, 1440],
  resident: () => true,
  async runShot(shot, profile, o) {
    const m = scaled(10).find((s) => s.shotId === shot.id);
    const ms = predictShot(m, settings, profile, [2560, 1440], table.attribution.fixedExponent);
    const count = framesFor(callIndex++, o.governor);       // 0 = the tab was hidden; 60 = visible
    const frames = Array.from({ length: count }, () => ({
      total: ms,
      passes: Object.fromEntries(Object.entries(m.groups).map(([g, v]) => [PASS[g], (v * ms) / m.gpuMean])),
    }));
    return { frames, cpuFrameMs: frames.map(() => 4), pixels: m.pixels, lost: false };
  },
  cpuProbe: async () => 43.7,
};
runCalibration(host, table, { now: () => 0, cpuReference: table.cpuReference });
```

Results:

| `framesFor` | Preset | Confirmation p95 | held | Steps | cpuScore | Notes |
|---|---|---|---|---|---|---|
| 0 in every run (hidden throughout) | ultra, 3.7 MP | 0 | true | 0 | 8282.5 | "This browser gives no per-pass GPU timings: the presets were measured whole." |
| 0 in the second shot only (lift-off) | low, 0.9 MP | 25.24 ms | false | 4 | 8282.5 | the same note, and "Internal resolution 0.90 MP." |
| 60 in the shots, 0 in the confirmation | low, 0.9 MP | 0 | true | 0 | 131 | "Even the lowest settings are predicted over the frame budget." |
| 60 everywhere (the honest answer) | low, 0.9 MP | 25.24 ms | false | 0 | 131 | the same |

`belowMinimum` is null in all four (25.24 ms is under 33.3).

### A.3 Finding 4: the fingerprints and the store

`fingerprintOf` with `vendor: 'nvidia'`, `architecture: 'blackwell'`, `features: ['a']`, `limits: { ...GATE_MIN_LIMITS }`, and `displayPx` = the window's CSS size times dpr, rounded:

| Case | browser | Window (CSS px) | dpr | Fingerprint | Against the first |
|---|---|---|---|---|---|
| 1440p, maximised | Chrome 142 | 2560 x 1305 | 1 | `0460088524488723` | reference |
| F11 full screen | Chrome 142 | 2560 x 1440 | 1 | `7b78d62eaddaa0d4` | different |
| Bookmarks bar shown | Chrome 142 | 2560 x 1272 | 1 | `0460088524488723` | same |
| Window snapped to half | Chrome 142 | 1280 x 1305 | 1 | `c344213f059ba681` | different |
| Page zoom 110 % | Chrome 142 | 2327 x 1186 | 1.1 | `fe5dc07cee50fdf1` | different |
| Page zoom 90 % | Chrome 142 | 2844 x 1450 | 0.9 | `b04f8f919180f48e` | different |
| Next browser version | Chrome 143 | 2560 x 1305 | 1 | `0819596e62540e3b` | different |
| The same machine in Edge | Edge 142 | 2560 x 1305 | 1 | `c76fb95e7998b414` | different |

The pixel bucket is `round(2 x log2(pixels))`: 2560 x 1305 gives 43, 2560 x 1440 gives 44. On a 1080p or a 4K display maximised and full screen fall in one bucket; on 1440p they do not.

The store sequence, on a `Map`-backed `{ getItem, setItem }` and `input(fp) = { table, fingerprint: fp, adapterClass: 'discrete', safe: false, storage, settingIds }`:

1. `rec = storeCalibration(input(ref), { profile: presetProfile(table, 'ultra', ids), preset: 'ultra', predicted: {}, predictedWorstMs: 6.5, limitMs: 9.35, shots: recorded, confirm: { measuredP95: 6.5, budgetMs: 11, steps: 0, held: true }, belowMinimum: null, cpuScore: 100, notes: [], wallMs: 23000 }, 1)`.
2. `storeManual(input(ref), rec, { ...rec.profile, pixelCap: 1.6, levels: { ...rec.profile.levels, clouds: 'low', shadows: 'low' } }, 'custom', 4)`.
3. `startGraphics(input(ref))`: custom, 1.6 MP, clouds low, `calibrationDue: 'none'`.
4. `startGraphics(input(<the Chrome 143 fingerprint>))`: high, 2.4 MP, clouds high, `calibrationDue: 'firstRun'`, `stored: null`.
5. `startGraphics({ ...input(ref), table: { ...table, benchVersion: 2 } })`: high, 2.4 MP, clouds high, `calibrationDue: 'benchVersion'` (the stored record exists and is not used for the profile).

### A.4 Finding 5: Dawn's table

- File: `src/dawn/gpu_info.json` of the Dawn repository, branch `main`, read through `https://raw.githubusercontent.com/google/dawn/main/src/dawn/gpu_info.json` on 2026-11-30. I did not record the commit hash; pin one when the table is copied.
- I read it through a fetch tool that returns a summary of the page, not its bytes. The lists below are as that summary gave them; check them against the file before copying.

Intel (vendor id 0x8086, device mask 0xFF00):

| Key in the file | Device ids | Expected `adapter.info.architecture` | Today's class (the gate and `classifyAdapter`) | Should be |
|---|---|---|---|---|
| Gen 7 | 0x0100, 0x0400, 0x0A00, 0x0C00, 0x0D00, 0x0F00 | `gen-7` | integrated (by the pattern; not run) | integrated |
| Gen 8 | 0x1600, 0x2200 | `gen-8` | integrated (by the pattern; not run) | integrated |
| Gen 9 | 0x1900, 0x3100, 0x3E00, 0x5A00, 0x5900, 0x8700, 0x9B00 | `gen-9` | integrated (run) | integrated |
| Gen 11 | 0x8A00, 0x4500, 0x4E00, 0x9800 | `gen-11` | integrated (by the pattern; not run) | integrated |
| Gen 12 LP | 0x4600, 0x4C00, 0x4900, 0x9A00, 0xA700 | `gen-12lp` | integrated (run) | integrated |
| Gen 12 HP | 0x4F00, 0x5600 | `gen-12hp` | **integrated (run)** | discrete (Arc A-series) |
| Xe LPG | 0x7D00, 0xB600 | `xe-lpg` | integrated (run) | integrated |
| Xe 2 LPG | 0x6400 | `xe-2lpg` | **unknown (run)** | integrated |
| Xe 2 HPG | 0xE200 | `xe-2hpg` | **unknown (run)** | discrete (Arc B-series) |
| Xe 3 LPG | 0xB000 | `xe-3lpg` | **unknown (run)** | integrated |
| Xe 3 LPG XS | 0xFD00 | `xe-3lpg-xs` | unknown (by the pattern; not run) | integrated |

- The expected spellings are my reading of Dawn's generator: lower case, a hyphen between words except after a digit. That rule reproduces the strings already known in this repository (`gen-12lp`, `rdna-3`, `blackwell`). I have not seen an Arc or a Lunar Lake adapter report; confirm `gen-12hp`, `xe-2lpg` and `xe-2hpg` on one before relying on the exact text.
- The table's own spellings `xe-hpg`, `xe2-hpg`, `xe2-lpg`, `alchemist`, `battlemage` and `dg2` are not keys of the file.

Other vendors, as the summary listed them:

- AMD (0x1002): TeraScale 2, GCN 1 to GCN 5, RDNA 1 to RDNA 4, CDNA 1. Desktop cards and APUs share names, so "unknown" stands.
- NVIDIA (0x10DE): Fermi, Kepler, Maxwell, Pascal, Turing, Ampere, Lovelace, Blackwell; a second set for Tegra with Kepler, Maxwell, Pascal, Ampere, Volta. The RTX 40 series is `lovelace`, not `ada` as frontend-ux 9.2 writes.
- Apple (0x106b): no architecture table in the file.
- Qualcomm: Adreno 4xx to 8xx. ARM: Midgard, Bifrost, Valhall, Gen 5.

Seeds my probe produced with the table as committed: `amd / rdna-3`, `rdna-2`, `gcn-5` unknown (Medium); `nvidia / maxwell` discrete (High); `apple / metal-3` integrated (Low).

### A.5 Finding 6: the governed confirmation, the ballast and the model

**The simulation.** `governorStep` and `initialGovernorState` of `src/render/core/post/governor.ts` with `{ ...DEFAULT_GOVERNOR, budgetMs: 11, renderScaleMin: floor, renderScaleMax: cap }`. The frame's cost is my assumption, not a measurement:

```
ms = P x (0.62 + 0.38 x qualityScale) x ((renderScale / cap)^2)^0.8
```

- `P` is the ungoverned lift-off frame of the profile.
- 0.38 is the marched share of the recorded lift-off (clouds, atmosphere and effects: 2.3 of 6.1 ms).
- A frame's GPU time reaches the governor two frames later; frames advance by `max(1000 / 60, ms / 0.66)` ms; frames from 1 s to 4 s are measured (1 s settle, 3 s measured, as the confirmation does).

| P (ms) | Over budget | Ultra on 1440p (cap 1, floor 0.6): p95, held, quality scale, render scale | Low on 1440p (cap = floor = 0.494): p95, held |
|---|---|---|---|
| 11.5 | 5 % | 10.09, held, 0.68, 1.000 | 10.09, held |
| 12.5 | 14 % | 9.13, held, 0.50, 0.938 | 10.13, held |
| 13.5 | 23 % | 9.86, held, 0.50, 0.938 | 10.94, held |
| 14.5 | 32 % | 9.49, held, 0.50, 0.875 | 11.75, not held |
| 16.0 | 45 % | 9.30, held, 0.50, 0.813 | 12.96, not held |
| 18.0 | 64 % | 9.20, held, 0.50, 0.750 | 14.58, not held |
| 20.0 | 82 % | 8.90, held, 0.50, 0.688 | 16.20, not held |
| 24.0 | 118 % | 9.16, held, 0.50, 0.625 | 19.44, not held |

Where the profile has dynamic resolution the step-down loop cannot fire. Where it has none (finding 7) it fires above about 30 %.

**The ballast runs.**

| | Builder (`calibration-run4.json`) | Mine (batch 1) |
|---|---|---|
| Ballast | 5,605 iterations, 7.00 ms at the seed preset | 5,606 iterations, 7.00 ms |
| Ultra shots p95 (pad, lift-off, LEO, cockpit) | 27.1 / 27.5 / 23.2 / 23.6 ms | 27.1 / 27.4 / 23.2 / 23.6 ms |
| Fixed group in those shots | 21.05 to 21.49 ms (0.99 to 1.15 without the ballast) | not re-read |
| Chosen | Low preset, 0.9 MP, every setting Low | the same |
| Predicted worst | 12.86 ms | 12.84 ms |
| Confirmation p95 | 8.17 ms, 0 steps, held | 8.12 ms, 0 steps, held |
| Notes | "Even the lowest settings are predicted over the frame budget." | the same |

The ballast pass costs about 20 ms at Ultra on 3.7 MP and follows the pixels by an exponent of 1; the table gives the fixed group 0.5. The hand-off records the earlier table (fixed exponent 0.8) choosing 0.9 MP with shadows Medium, terrain Low and the rest Ultra, confirmed at 8.61 ms.

**The model against the builder's own measurements** (`out/capability-settings/levels-check.json`). Each scene's Ultra preset is taken as the measurement; every group is predicted at the other presets by the declared ratio and exponent, the fixed group by `fixedExponent` 0.5.

| Scene | Preset | Measured mean (ms) | Predicted mean (ms) | Error | Fixed: measured / predicted |
|---|---|---|---|---|---|
| pad | high | 4.267 | 4.305 | +0.9 % | 0.820 / 0.825 |
| pad | medium | 3.093 | 3.011 | -2.6 % | 0.711 / 0.673 |
| pad | low | 2.322 | 1.991 | -14.3 % | 0.616 / 0.505 |
| lift-off | high | 4.887 | 4.992 | +2.1 % | 0.915 / 0.925 |
| lift-off | medium | 3.529 | 3.504 | -0.7 % | 0.776 / 0.756 |
| lift-off | low | 2.629 | 2.310 | -12.1 % | 0.670 / 0.567 |
| LEO | high | 1.664 | 1.683 | +1.1 % | 0.578 / 0.572 |
| LEO | medium | 1.101 | 1.339 | +21.5 % | 0.493 / 0.467 |
| LEO | low | 0.884 | 1.003 | +13.5 % | 0.421 / 0.350 |
| lunar | high | 1.999 | 2.049 | +2.5 % | 0.518 / 0.515 |
| lunar | medium | 1.407 | 1.364 | -3.1 % | 0.446 / 0.420 |
| lunar | low | 1.024 | 0.833 | -18.6 % | 0.381 / 0.315 |
| splashdown | high | 3.366 | 3.556 | +5.6 % | 1.430 / 1.524 |
| splashdown | medium | 2.538 | 2.672 | +5.3 % | 1.126 / 1.244 |
| splashdown | low | 1.942 | 1.878 | -3.3 % | 0.843 / 0.933 |
| cockpit | high | 1.544 | 1.466 | -5.1 % | 0.861 / 0.887 |
| cockpit | medium | 1.310 | 1.168 | -10.9 % | 0.717 / 0.724 |
| cockpit | low | 1.111 | 0.866 | -22.0 % | 0.585 / 0.543 |

Cells within 25 %: 79 of 105 in all; 62 of 70 among those of at least 0.05 ms (my settings list has no ocean group, hence 70 against the hand-off's 72). The eight that miss:

| Cell | Predicted | Measured | Error |
|---|---|---|---|
| LEO, clouds, medium | 0.492 | 0.221 | +123 % |
| LEO, clouds, low | 0.422 | 0.161 | +163 % |
| LEO, terrain, low | 0.044 | 0.068 | -35 % |
| lunar, shadows, low | 0.077 | 0.115 | -34 % |
| splashdown, shadows, low | 0.030 | 0.050 | -40 % |
| cockpit, clouds, medium | 0.253 | 0.352 | -28 % |
| cockpit, clouds, low | 0.217 | 0.346 | -37 % |
| cockpit, atmosphere, low | 0.063 | 0.096 | -34 % |

### A.6 Finding 9: the reach table's scale factors and the needs

**Method.** `solve({ table, settings, shots: scaled(k), displayPx })` with `scaled(k)` as in A.2, on the builder's recorded shots of `calibration-run4.json`. The limit is 9.35 ms (0.85 of 11). Levels are written in the order shadows, ambient occlusion, clouds, atmosphere, terrain, effects.

At 2560 x 1440 (3440 x 1440 and 3840 x 2160 give the same caps and levels, within 0.02 ms):

| k | Chosen | Pixel cap | Levels | Predicted worst (ms) |
|---|---|---|---|---|
| 1 | ultra | 3.7 MP | all ultra | 6.57 |
| 1.3 | ultra | 3.7 MP | all ultra | 8.54 |
| 1.45 | custom | 3.7 MP | shadows medium, the rest ultra | 9.06 |
| 1.6 | custom | 3.7 MP | shadows low, terrain medium, the rest ultra | 9.28 |
| 2 | custom | 2.4 MP | shadows low, terrain medium, the rest ultra | 9.25 |
| 2.5 | custom | 1.2 MP | shadows medium, the rest ultra | 8.88 |
| 3 | custom | 0.9 MP | shadows low, the rest ultra | 8.96 |
| 4 | low | 0.9 MP | all low | 10.10, over budget |
| 5 | low | 0.9 MP | all low | 12.62, over budget |

At 1920 x 1080:

| k | Chosen | Pixel cap | Levels | Predicted worst (ms) |
|---|---|---|---|---|
| 1 | ultra | 3.7 MP (native) | all ultra | 4.88 |
| 1.3 | ultra | 3.7 MP | all ultra | 6.34 |
| 1.45 | ultra | 3.7 MP | all ultra | 7.07 |
| 1.6 | ultra | 3.7 MP | all ultra | 7.80 |
| 2 | custom | 3.7 MP | shadows medium, the rest ultra | 9.23 |
| 2.5 | custom | 1.2 MP | shadows medium, the rest ultra | 8.88 |
| 3 | custom | 0.9 MP | shadows low, the rest ultra | 8.96 |
| 4 | low | 0.9 MP | all low | 10.10, over budget |
| 5 | low | 0.9 MP | all low | 12.62, over budget |

- The Low preset's lift-off is predicted at 2.525 ms x k. It passes the solver's limit at k = 3.7, the 11 ms budget at k = 4.4 and the 33.3 ms minimum at k = 13.2.
- The builder's own scan (`out/capability-settings/scan.txt`, on the unit fixture's shots) has 2.34 ms x k: Low at the limit at k = 4, over budget at 5. The two differ by the shots used.
- Which cards sit at which k is my estimate, not a measurement: about 1.3 for an RTX 4090, about 2.5 for an RTX 4070 or 3080, 4 to 5 for an RTX 4060 or 3060, 20 to 50 for integrated graphics.
- These are the model's predictions. Finding 6 shows it pessimistic on pixel-bound load, so real mid-range cards may do better than the table and are never stepped up to find out.

**The pixel cap per display and preset** (`renderScaleCap` and `min(renderScaleMin, cap)`):

| Display | Low | Medium | High | Ultra |
|---|---|---|---|---|
| 1920 x 1080 | 1265 x 712, floor 0.500 of 0.659 | 1687 x 949, floor 0.500 of 0.878 | native, floor 0.600 | native, floor 0.600 |
| 2560 x 1440 | 1265 x 712, **floor = cap 0.494** | 1687 x 949, floor 0.500 of 0.659 | 2066 x 1162, floor 0.600 of 0.807 | native, floor 0.600 |
| 3440 x 1440 | 1466 x 614, **floor = cap 0.426** | 1955 x 818, floor 0.500 of 0.568 | 2394 x 1002, floor 0.600 of 0.696 | 2973 x 1245, floor 0.600 of 0.864 |
| 3840 x 2160 | 1265 x 712, **floor = cap 0.329** | 1687 x 949, **floor = cap 0.439** | 2066 x 1162, **floor = cap 0.538** | 2565 x 1443, floor 0.600 of 0.668 |
| 5120 x 1440 | 1789 x 503, **floor = cap 0.349** | 2385 x 671, **floor = cap 0.466** | 2921 x 822, **floor = cap 0.571** | 3627 x 1020, floor 0.600 of 0.708 |
| 5120 x 2880 | 1265 x 712, **floor = cap 0.247** | 1687 x 949, **floor = cap 0.329** | 2066 x 1162, **floor = cap 0.403** | 2565 x 1443, **floor = cap 0.501** |

**The needs list on disk** (every path of `needs` in `quality.json`, sized under `data/`): 489.1 MB in all (pad dawn 460.7, lift-off 12.0, LEO 11.7, cockpit 4.6).

| What | Files | MB |
|---|---|---|
| `sky/milkyway-{nx,ny,nz,px,py,pz}.rgb9e5` | 6 | 134.4 |
| `tiles/earth/height` | 1,338 | 102.4 (levels 1 to 3, the whole globe: 47.3; levels 4 to 12 around the pad: 54.5) |
| `tiles/moon/height` | 510 | 50.4 (level 3 alone 37.2) |
| `tiles/earth/globals` | 2 | 38.7 |
| `tiles/earth/albedo` | 960 | 22.4 |
| `assets/terrain/lunar-regolith` | 33 | 17.1 |
| `assets/terrain/earth-volcanic-coast` | 50 | 12.1 |
| Vehicle, site and cockpit textures, the other layers | the rest | about 112 |

### A.7 The image run with the top profile

A scratch spec over `tests/browser/harness.ts`, one test per recorded checkpoint of `tests/browser/baselines.manifest.json`, at 1280 x 720:

1. `openCheckpoint(page, name)`.
2. `setQuality({ pixelCap: 3.7, renderScaleMin: 0.6, targetFps: 60, levels: every registered setting 'ultra' })` on `window.__lab.renderer`, then `compareToBaseline(page, name)`.
3. `setQuality({ pixelCap: 0.9, renderScaleMin: 0.5, targetFps: 60, levels: every setting 'low' })`, then `captureDeterministic(page, frames)` so that Low is really rendered; its difference from the reference is recorded.
4. The top profile again, then `compareToBaseline` again.
5. Up to three fresh loads were allowed, as the lead's gate allows; none was needed.

Results:

- 31 checkpoints (every one on `/labs/integration/`): step 2 and step 4 both at 0 differing pixels, on the first load, the three tolerance checkpoints included; no page error.
- `sweep-app-pad` and `sweep-app-cockpit` (the app's page): not compared, the page exposes no renderer with `setQuality`.
- Low against the reference, largest first (mean absolute difference of 255, share of pixels): `splashdown` 13.20, 100 %; `pad-sunset` 3.64, 98 %; `parachute-descent` 3.03, 100 %; `ocean-climb-20km` 2.93, 71 %; `pad-noon` 2.39, 86 %; `shoreline` 2.17, 83 %. At this viewport Low's pixel cap leaves the scale at 0.988, so these differences are almost wholly the levels, not the resolution.

A spec of this shape under `tests/browser/bench/` would make "Ultra is the picture of before" a standing gate for every checkpoint instead of `pad-noon` alone.

### A.8 The LEO row, every round

`tests/browser/integration/quality-ab.perf.spec.ts`, simulation paused, per round the median of six windows' p99 per package (ms):

| Run | Round | Sum | core | terrain | atmosphere |
|---|---|---|---|---|---|
| Builder, 2026-11-24 | no profile | 2.721 | 0.594 | 0.469 | 1.503 |
| Builder | no profile | 2.923 | 0.787 | 0.468 | 1.513 |
| Builder | Ultra | 3.072 | 0.757 | 0.648 | 1.512 |
| Builder | Ultra | 2.729 | 0.593 | 0.469 | 1.513 |
| Mine, 2026-11-30 | no profile | 2.753 | 0.591 | 0.468 | 1.541 |
| Mine | no profile | 2.760 | 0.592 | 0.470 | 1.546 |
| Mine | Ultra | 2.755 | 0.591 | 0.471 | 1.540 |
| Mine | Ultra | 2.778 | 0.591 | 0.471 | 1.563 |

The recorded baseline row (`tests/browser/budget.baseline.json`, 2026-11-13, flying, look 1): sum 3.036, core 0.683, terrain 0.671, atmosphere 1.505.

### A.9 The other probe inputs

**The mobile rule** (`isMobile`), on signal sets I wrote from the platforms' known behaviour, not captured from devices:

| Case | Result |
|---|---|
| iPadOS Safari 26 with a desktop user agent (`MacIntel`, 5 touch points) | mobile |
| The same with a trackpad attached (fine pointer present) | mobile |
| A real Mac in Safari (`MacIntel`, 0 touch points) | desktop |
| Android Chrome in desktop-site mode, touch only | mobile |
| Android tablet in desktop-site mode with a mouse | desktop (then blocked for the missing BC format, with the Windows laptop advice) |
| Chromebook, clamshell with trackpad | desktop |
| Chromebook, tablet mode | mobile |
| Windows 2-in-1 with the keyboard detached | mobile |
| Windows all-in-one, touch screen and mouse | desktop |
| Firefox desktop; Steam Deck desktop Chrome; Quest browser (desktop user agent) | desktop |
| Firefox Android | mobile |

**The browser family** (`browserOf`): Chrome, Vivaldi and bare Chromium read as "Chrome 142", tested; Opera and Brave read by their own brand, untested; Safari 26 and Firefox 145 untested; Edge without client hints reads as "Chrome 142".

**`inlineGate`** with the code `var a='costs $'+1;var b="x$&y";var c=/^\d+$/;` (44 bytes) returns an inline script of 876 bytes: `String.prototype.replace` expands `$'` and `$&` in a replacement string. A function as the replacement fixes it.

**The CPU score on one machine:**

| Run | Path | cpuScore | Lift-off main-thread p95 | Sim probes (ms) |
|---|---|---|---|---|
| Builder, run 4 | timestamps | 100.7 | 6.73 ms | 49.3, 43.6, 43.6 before the calibration |
| Builder, last file | no timestamps | 130.8 | 3.89 ms (a p50 is pushed) | not recorded |
| Mine | timestamps | 75.2 | 7.65 ms | 53.5, 46.5, 46.2 before; about 69 implied inside the calibration |
| Mine, with ballast | timestamps | 83.9 | not read | |
| Mine | no timestamps | 123.7 | not read | |

During my runs another agent's `vitest` job held a CPU slot; that is the load the score reacted to.
