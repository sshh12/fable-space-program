# Rules for every work package

Binding for every package in `docs/WORK_PACKAGES_V2.json` (waves 3-7), and for the packages still closing
out wave 2. The package brief adds scope and acceptance; where a brief is stricter, the brief wins. The
RULES paragraph at the end of every v2 brief is this document in short.

## Which documents bind whom (2026-11-11: the v2 design is swapped in)

- `PROMPT.txt` binds everyone, both halves (the original scope and the section headed `--- expansion ---`).
- `docs/ARCHITECTURE.md` is the v2 architecture. It binds every package of `docs/WORK_PACKAGES_V2.json` and
  wins over the research documents and proposals. `docs/MIGRATION_V2.md` says how the code moves to it.
- The wave-2 close-out (the visual close-out of the rendering packages, app integration v1 and their
  maintainers) keeps its own briefs and v1: `docs/research/ARCHITECTURE_V1.md`, with the briefs in
  `docs/research/WORK_PACKAGES_V1.json`. Section numbers in code comments written before the swap refer to
  that file. Close-out packages do not implement expansion features and do not report their absence as a
  finding; they make no choice that would block the expansion where the generic choice costs the same (no
  code that assumes exactly two bodies, one vessel, one player, one launch pad or one vehicle).
- The user's decisions (`docs/research/v2/user-decisions.md`) override any research recommendation.

## Before coding

Read in full: `PROMPT.txt`, `docs/ARCHITECTURE.md` (or `docs/research/ARCHITECTURE_V1.md` for a wave-2
close-out package), `src/core/contracts/*.ts`, `docs/requests/README.md`, and the documents your brief lists.

## Ownership

1. Edit only the paths your brief lists as owned; an entry starting with `!` is excluded. Everything else
   is read-only. The lead owns `src/core/contracts` (except the parts a brief names), the root
   configuration (`package.json`, the lockfile, `tsconfig*.json`, `vite.config.ts`, `vitest.config.ts`,
   `playwright.config.ts`, `.gitignore`), `tools/dev`, `src/core/math`, `src/core/testing`, `labs/template`,
   `tests/browser/{harness,globalSetup,chromeArgs}.ts`, `tests/browser/shell`,
   `tests/browser/baselines.manifest.json`, `tests/unit/terrain-core/terrain-guard.*`,
   `tests/mission/baseline-v1.json` and `docs/` outside hand-offs and capacity reports.
   **Never run `npm install`**: the dependencies and configuration entries you need are listed under
   PROVIDED BY THE LEAD in your brief, or are a request.
2. A change you need elsewhere is a request file (`docs/requests/README.md`). The lead answers contract and
   configuration requests during a wave; work within your own paths meanwhile.
3. Before writing your hand-off, look in `docs/requests/` for open requests against YOUR paths and resolve
   them (same status/resolution format).

## Quality

4. No placeholders, stubs, TODO comments, "simplified for now", silent fallbacks or dead code paths. If
   something cannot be finished, say so plainly in the hand-off instead of leaving a marker in the code.
   `node tools/dev/check-stubs.mjs` scans for `TODO`, `FIXME`, `stub` and `placeholder` (CI runs it); its
   allow-list `tools/dev/check-stubs.allow.json` is the lead's, and a legitimate use of one of the words
   (the simple bodies' permitted placeholder visuals, the HTML attribute) is a request to add an entry.
5. Conventions (units, frames, quaternions, precision, ticks, ids) per ARCHITECTURE sections 3 and 4.
6. Import and determinism rules per ARCHITECTURE section 2, enforced by
   `npx vitest run tools/dev/boundaries.test.ts`: it must pass before every commit. Headless packages
   (`src/sim`, `src/universe`, `src/session`, `src/terrain`, `src/pilot`) use no DOM, no WebGPU, no timers,
   no `Math.random`, `Date`, `performance`, no sockets and no storage (the tile I/O modules of `src/terrain`
   may fetch and use the origin-private file system); avoid naming a local variable `window`, `document` or
   `navigator` there. `server/`, `bots/`, `deploy/` and the headless directories are also type-checked
   without the DOM library (`tsconfig.node.json`).
7. Engine code never mentions a specific body, vehicle, part, site, scenario, milestone or rule value.
   Tunables and content live in `data/defs` (sections under `audio/` and `visuals/` reach you through
   `DefLibrary.sections`). Every number of the time model, contact, docking, pads, expiry and the rate
   limits is a field of `UniverseRules` (`src/core/contracts/net.ts`), read from the rules document in
   force, never written into code.
7a. What is frozen in a definition is its hashed SIMULATION PROJECTION; its presentation fields are free
    (rewritten at the tighten step after sub-wave 3.2, 2026-11-24; until then every hashed field was
    frozen, and the whole vehicle was hashed).
    - FREE, without the lead, without a migration and without a codec or mission run: of a vehicle its
      `name`, `cameras` (the cockpit camera's part and seat, the chase distances), `cockpit`, the `label` of
      a stage group, the `label` and `icon` of a stage, the `name` of a crew member; of a part its `name`,
      `visual`, and in its modules a command module's `cockpit`, `sensorCamera` and each seat's `lookDir`
      and `upDir`, an engine's `plume` and `sound`. `src/core/defs/simProjection.ts` is the list in force:
      what it does not name as outside is inside, a field added later included.
    - FROZEN (the lead's decision; for a part an entry in the migration registry): every other field of a
      vehicle and of a part's modules, a part's mass and resources, a seat's position (the crew's g dose is
      taken at it). Such an edit changes the state hash of every state that uses the definition; before its
      commit run `npx vitest run tests/unit/sim-vessel/codec.test.ts tools/dev/guard-pins.test.ts` and
      `npm run test:mission` through the gate. THE GOLDEN FLIGHT IS A PROOF OF A COMMIT AND IS FLOWN ON
      ITS EXPORT (from b5a23fe1): `node tools/dev/heavy.mjs --class=cpu -- node tools/dev/at-head.mjs --
      npm run -s test:mission` (38 of 39, state hash d534fd6218d2189d at 596,915 steps; the one red is
      the tile-identity line that waits for the user). On the shared working tree it reads whatever other
      builders have saved in src/sim and proves nothing about your commit.
    - NEW definitions freeze nothing that exists: a new vehicle, a new part, a new site, a new pad of an
      existing site, a new rules file. A new pad changes the terrain inside its own flatten disc and
      nowhere else, and the terrain guard's `pads:*` groups are the check (only points inside a new disc may
      change; re-recording the guard's two files is the lead's).
    - Bodies, sites and rules are not in a vessel's hash, but a field of theirs that the simulation reads
      (gravity, rotation, the atmosphere's physical model, a pad's position, disc or mount height, a rule a
      session applies) changes the FLIGHT, and the golden mission hash with it: that is a change of
      behaviour and the lead's decision, as before. Their looks (colours, clouds, the sea's appearance,
      structures of a pad that nothing collides with) are free.
    (The corpus of `tests/unit/sim-vessel/corpus` holds vessel blobs written by earlier codec versions;
    they cannot be re-written. Blobs of versions 1 to 3 are read through the table recorded at the step,
    `src/sim/vessel/migrations/legacyV3.ts`, which is pinned and never edited. MIGRATION_V2 principle 5 has
    the episode that led here.)

## Shared working tree

8. Other agents work in the same tree at the same time, and they compile against the working tree as it
   is, not against the last commit: never leave a shared or exported file in a state that does not compile,
   and commit working states often. Verify with scoped commands only:
   - `npm run typecheck:paths -- <your paths>` (both TypeScript configurations);
   - `npx vitest run <your paths>`. The unit suite collects `*.test.ts` under `src/`, `tests/unit/`,
     `tests/universe/`, `tests/load/`, `tools/`, `server/` and `bots/`; `tests/mission/` runs only as
     `npm run test:mission`; `tests/net/` only as `npm run test:net`, inside a stack (rule 9);
   - `npx playwright test tests/browser/<dir> --project=functional`; perf specs are named
     `*.perf.spec.ts`, run with `--project=perf` and measure only inside `withGpuLock`; `tests/acceptance/`
     is the project `acceptance`, run inside a stack; `tests/browser/mission/` is the project `mission`.
9. Never run `npm run build` or `npm run check` (they write the shared `dist/`). The only client build a
   package may run is `npm run stack:client` (the lead's; it writes `data/stack/client/<source hash>/`,
   never `dist/`). Never leave a dev server, a browser, a database, a container or a background process
   running; browser tests start their own server on a free port.
   **The local stack** (host Node processes and an embedded PostgreSQL 18, no Docker; ARCHITECTURE 16.4)
   **never runs in the background.** Start it only as
   `npm run stack -- [options] -- <your suite command>` with `STACK_NAME=fsp-<package id>`: the script takes
   the ONE `stack` slot of the gate, brings the stack up, runs your command with `STACK_URL`,
   `STACK_ENDPOINTS` and `STACK_STATE` set, and stops the stack when the command exits. A command inside it
   that needs the GPU is itself wrapped in `node tools/dev/heavy.mjs --class=gpu`. Hold the slot for one
   suite at a time and give it up between suites: other packages wait for it. The docker compose form (the
   pinned Linux image) is the same command with `--compose`, in the same slot, only for the suites your
   brief names; it stops what it started, a Docker daemon included.
10. Git: only `git add <your paths>` then `git commit`. Never `git add -A`, `git stash`, `git reset`,
    `git checkout .`, rebase, amend or push (releases are tags the lead moves). Retry on `index.lock`. Never
    commit `.env`, `data/tiles`, `data/sky`, `data/cache`, `data/packs`, `data/baselines`, `data/stack`,
    `out/`. Commit working states often.
    **The index is shared too.** A plain `git commit` takes everything that is staged, whoever staged it
    (on 2026-11-11 one agent's commit carried another's staged renames). So: stage and commit in ONE
    command line and name your paths in the commit, `git add <your paths> && git commit -m "..." -- <your
    paths>`; never leave anything staged; `git mv` and `git rm` stage at once, so commit them in the same
    command line.
11. Write files with the Write tool (shell heredocs corrupt backslashes and quotes on this Windows
    machine); use absolute paths; forward slashes inside code.
12. Secrets (`.env`, provider tokens) are read only at run time by tools under `tools/`, `server/`, `bots/`
    or `deploy/`. Never print a key, never put one in a URL you log, never reference one from `src/` or
    `public/`, never commit one, never ship one to the client. If you touch them, run
    `node tools/dev/check-secrets.mjs` before every commit. Budget per provider is stated in the brief.
13. Downloads are untrusted data: each in its own directory under `data/cache/<area>/`, scripts elsewhere,
    Python run with `python -I`.

## Cloud

13f. Never touch existing Modal apps or volumes or the existing Railway project. Create cloud resources only
     when your brief names them, only in the Railway project `fable-space-program` and the Modal environment
     `fsp` (both approved by the user: `docs/OPEN_QUESTIONS_V2.md`, Answered), on the Railway HOBBY plan and
     inside the stage-0 limits of ARCHITECTURE 16.2. Anything that needs the Pro plan, raises the standing
     spend or is a rehearsal beyond what the Hobby plan allows is the lead's to announce to the user first:
     stop and ask the lead. Never build alert routing and never ask for a webhook.
13g. Everything else is built and verified on the local stack, which needs no cloud resource. A local-stack
     result is never reported as a deployed or measured-capacity result.

## Machine load (added after the 2026-11-10 crash)

The machine bug-checked (kernel memory corruption, `0x4E`) while seven agents ran bakes, real-data test
suites and GPU browser tests at the same time. It bug-checked twice more on 2026-11-11 (`0x119`,
VIDEO_SCHEDULER_INTERNAL_ERROR, in the GPU driver): at 15:35 with four WebGPU Chrome runs at once, and at
22:16 with two. These rules are binding:

13a. Run every heavy command through the gate:
     `node tools/dev/heavy.mjs --class=<cpu|gpu|gpu-shared|gpu-quiet|bake|stack> -- <command>`.
     `cpu` (3 slots): vitest over more than a couple of files, benchmarks, profilers, headless mission runs,
     the client build. `gpu` (**ONE slot** since the third crash; do not raise it without a new NVIDIA
     driver): every Playwright / Chrome run. `bake` (1 slot): every data bake or other multi-process job.
     `stack` (ONE slot, no override): the local stack and the docker compose suites; the launcher is the
     wrapped command and holds the slot for as long as a stack is up (rule 9).
     `gpu-shared` (2 slots, never beside a `gpu` job, one line with it): browser runs that assert NO time
     and write only into a directory of their own (byte proofs, exact comparisons, the image gate with
     `BASELINE_ACTUAL_DIR`, a lab's pictures).
     `gpu-quiet` (1 slot; from 2026-12-07): A TIME OF THE PRODUCT'S OWN LINES - the cold start, a
     pipeline's creation time, the legs' frame intervals on the production page, a calibration. It runs
     alone on the GPU AND on a quiet machine: no cpu, bake, gpu, gpu-shared or other stack job beside it
     (shader compilation is CPU work: the lighting pipeline took 12.2 s under three vitest runs where it
     takes 3.7 to 4.6 s). It waits for every such slot; a job that comes after it waits behind it. Inside
     a stack: the stack outside, `--class=gpu-quiet` inside. EVERYTHING ELSE STANDS STILL WHILE IT RUNS:
     under ten minutes a job, and only for a number that is reported against one of those lines - a perf
     spec's frame cost stays in `gpu`. A number of those lines measured in class `gpu` says so.
     The gate waits for a slot and for free memory; with one GPU slot shared by every agent a browser run
     may wait many minutes: start it in the background and wait for it rather than bypassing the gate.
     `node tools/dev/heavy.mjs --status` shows the slots and their holders.
13b. One heavy command at a time per agent. Never start a second while the first runs.
13c. Worker pools: at most 6 processes per bake; vitest is capped at 6 workers by `vitest.config.ts` (do
     not raise it). Do not load a whole global raster into every worker: window the reads.
13d. Disk: keep the baked data under `data/` (tiles, sky, staged, defs) under 22 GB, `data/packs` under
     20 GB in its own directory, and at least 25 GB of the disk free; delete intermediates you no longer
     need (the page file needs room). `data/stack` holds only the current stack's state and the two most
     recent client builds.
13e. After a crash or restart, treat files written in the last minutes before it as suspect: check baked
     outputs for zero-length or truncated files before trusting a resumed job.

## Browser work

14. Follow `labs/template` and `tests/browser/shell/lab-template.spec.ts`: `openPage`, `assertDiscreteGpu`,
    `expectNoErrors`, `saveScreenshot` into `out/screens/<package>/`. Real Chrome, real GPU; assert the
    adapter. Close loops on state with `waitForFunction`, never sleep. Then LOOK at every PNG you save (Read
    it) and iterate until it is convincing; a screenshot nobody looked at proves nothing.
14a. THE PAGES OF A BROWSER RUN ARE THE LATEST COMMIT, NOT THE WORKING TREE (since commit 67552968 of
     2026-12-02; `tests/browser/globalSetup.ts`, `tests/browser/snapshot.ts`). At its start a run exports
     the commit that HEAD names into `out/scratch/harness/<run id>/tree`, links into it what the page
     server reads and git ignores (`node_modules`, `data/tiles`, `data/sky`, `out/screens`), and roots its
     page server there; at its end it removes that directory again.
     - WHAT YOU MAY RELY ON: every page, module, asset and definition file a browser gets in the run is
       that commit's. Nobody's unsaved or uncommitted work is in the page: not another builder's and NOT
       YOUR OWN, whatever anyone saves or commits while the run is under way. What the run shows, it shows
       of the commit its header names.
     - THE ONE THING YOU MUST STILL DO: COMMIT BEFORE YOU RUN. A change of yours that is saved and not
       committed is not in the page; the run passes or fails without it.
     - NOT the commit's: your spec files, their helpers and the reference images run and are read from
       the working tree as they are on disk (the spec you have just saved is the spec that runs); the
       tile and sky data are read through the links at each request; a `VITE_...` setting reaches a page
       only from the environment of your own command (the working tree's `.env` files are not read). A
       run INSIDE A LOCAL STACK (rule 9) loads the stack's own page, as before: the harness starts no
       server there. THE STACK'S PRODUCTION PAGE (`--page=build`) IS THE BUILD OF THE COMMIT ITS SERVER
       PROCESSES RUN (from 73cc5fc6; until then it was the working tree's, and a cold start's number
       carried other builders' uncommitted files): the stack's header says `THE PAGE: the build of
       commit <sha>` - quote it with every number; `STACK_SERVE=worktree` serves the working tree's
       bundle AND page, for iteration only, never for a number that is reported.
     - THE HEADER every run prints before its first test, each line beginning `[harness] `:
       `PAGES SERVED: commit <full sha> "<subject>" - a snapshot of HEAD, not the working tree`;
       `SNAPSHOT: out/scratch/harness/<run id>/tree (the <n> files of the commit; linked, not copied:
       node_modules, data/tiles, data/sky, out/screens), made in <s> s, removed when the run ends`;
       `specs from the working tree: the spec files, their helpers and the reference images are read
       from disk as they are, uncommitted changes included`; then
       `NOT SERVED (uncommitted): <n> file(s) that pages load differ between the working tree and the
       commit. The pages have the commit's: a change of yours in this list is NOT in this run until you
       commit it`, followed by one line a file, `NOT SERVED (uncommitted): modified <path>` (or
       `deleted`, `untracked`, `added`), or the one line `NOT SERVED (uncommitted): nothing - no file
       that pages load differs between the working tree and the commit`. IF A CHANGE OF YOURS IS MISSING
       FROM THE PAGE, YOUR FILE IS IN THAT LIST. "Files that pages load" are `index.html`, `src/`,
       `labs/`, `public/`, `data/defs/`, the wire layer's test page with its cases and fixtures, the
       page server's own configuration, and any other file a page imports as a module. At its end the
       run prints, as before, every file that was saved and every commit that was made under it (the
       pages saw none of them; your specs and the data may have), so a failure may be discounted only
       after a look at that list.
     - THE ESCAPE: `HARNESS_SERVE=worktree` in the environment of the command serves the working tree,
       as every run did until this rule: frozen at the start of the run, with every builder's saved and
       uncommitted work in it. It is legitimate for ONE thing: looking at your own uncommitted lab or
       feature code between two commits, when nothing you see leaves your desk. The header then begins
       `PAGES SERVED: THE WORKING TREE, NOT A COMMIT (HARNESS_SERVE=worktree)` and lists the uncommitted
       files that ARE in the pages, one a line, as `SERVED UNCOMMITTED: modified <path>`. No number,
       picture or verdict of such a run goes into a hand-off, a request, a review or a commit message,
       and THE LEAD'S GATES REFUSE IT: the reference images' gate and recorder
       (`tests/browser/shell/baselines.record.spec.ts`), their custody check (`baseline-look.spec.ts`)
       and the budget table under `BUDGET_COMPARE` or `BUDGET_RECORD` fail at once with `REFUSED: ...`.
     - Never delete anything under `out/scratch/harness/` yourself: a snapshot holds links to
       `node_modules` and to the baked data, and a recursive delete goes through them. The harness
       removes the links first, as links; the snapshot of a run that was killed is removed by the next
       run's setup.
15. Photometric rendering: luminance in cd/m^2 times `frame.exposure`, written through `writeHdr()`.
15a. Reference images (ARCHITECTURE 31.3): where your brief names them, open a checkpoint with
     `openCheckpoint(page, name)` (its page and its setup steps, at the manifest's viewport) and compare with
     `expectBaseline` / `compareToBaseline` of `tests/browser/harness.ts`; never re-record one yourself:
     re-recording needs a note signed by the lead. The comparison captures a lead-in frame and then two
     that must be identical to the bit (request core-7): a `NotFrameExactError` means your page still
     changes when every feature reports idle, which is a finding, not a tolerance to raise. A checkpoint
     marked `exact` in the manifest (most are) passes only when NO pixel differs from its reference; the
     few that are not exact say why and name the request that would make them so. They were
     re-recorded on 2026-12-01 under LOOK 3, the render core's default since commit 92a7368d
     (`corelook=3`: look 2 at and under sunlit white to the bit, a long shoulder above it; lead decision
     of 2026-12-01), with the meter's sky rule and the re-baked Earth and Moon tiles; and nine of them
     again on 2026-12-02: six that the meter's INCIDENT-LIGHT BOUND moves (on by default since commit
     d620f1fc: by day the exposure is never darker than sunny 16 for the sun at the camera plus 0.1 EV;
     `ocean-climb-400km`, `leo-nadir-day`, `translunar-earth`, `sweep-hud-leo`,
     `sweep-separation-debris`, `sweep-app-pad`) and three whose pages no longer pin an exposure
     (`lunar-terminator-20000km`, `lunar-terminator-5000km`, `shoreline`). No page of the manifest pins
     an exposure now: every reference image is exposed by the meter (each note says so). And 26
     of them on the evening of 2026-12-02, for two causes: the 20 views of the DAYLIT SEA after the
     ocean's visual round (the sea stable at c7d90fa4; STATUS's first bullets name them), and nine
     views with the HUD or a cabin display (three of them sea views) because CHROME UPDATED ITSELF from
     157 to 158 and rasterises borders, icons and the cabin's display pages differently. THE
     REFERENCE IMAGES ARE TIED TO THE CHROME VERSION: each entry records the Chrome it was drawn with,
     and when the machine's Chrome is another the gate prints `ENVIRONMENT CHANGED since the recording:
     chrome <a> -> <b>` on every line. WebGPU's pixels survived that update to the bit; what Chrome
     itself draws (the DOM HUD, canvas 2D) did not. On a run that prints the line, a difference in a
     view with the HUD or a cabin display is the browser's until shown otherwise: tell the lead, do
     not explain it away and do not re-record. 29 of the 33 are exact; `lunar-touchdown` (lead-8),
     `sweep-lunar-orbit` (core-7), `sweep-app-pad` and `sweep-map-translunar` (lead-13: a HUD chip's
     corners and one pixel of a gauge panel are not the same on every load under Chrome 158) are
     compared within a tolerance. From then on the gate is yours to use: at full quality and with no
     menu open NOT ONE PIXEL of an exact checkpoint may move. A change that is MEANT to move pixels says
     which checkpoints it moves and asks the lead to re-record them; while a package's visual round
     runs, the checkpoints that show its feature are stale by that round (STATUS names them). To tell
     your change from the new curve, open the page with `corelook=2` (the look as it was until the
     flip; kept for one round); from the incident-light bound, with `coreincident=0` (the meter as it
     was; also one round). A change of the SEA'S BRIGHTNESS moves more than the sea: single levels
     around it, thinning with the distance and gone within some 250 px (the veil of the core's bloom),
     and the whole frame wherever the meter is free (under an overcast; over a cloud deck from 20 km,
     where a move of 0.0005 EV flips single levels on the clouds): count those to the sea. The FAR SEA
     has no second state any more (request lead-9, closed on 2026-12-02: deep water no longer reads
     the seabed under it); what can still differ from load to load is the TERRAIN where it is seen,
     on land and under water shallower than about 200 m (request ocean-15), and for that the gate
     still gives an exact checkpoint up to three loads.
     (The budget baseline, `tests/browser/budget.baseline.json`, was re-recorded in the same session,
     and its gate changed: every row is the MEDIAN LOAD OF FIVE FRESH PAGE LOADS, and `BUDGET_COMPARE=1`
     holds the FRAME'S MEDIAN within 3 % of the largest recorded load; it measures one load and four
     more only when that one is over the line. The p99s remain the statistic of the budget's lines and
     of the 11 ms. For an A/B of your own: `BUDGET_LOADS=5` per arm, and the arms' ranges must not
     overlap.) To find WHAT moves in a page that is not
     frame-exact: `BASELINE_EXACT_PROBE=<checkpoint>` with `tests/browser/shell/baseline-exact-probe.spec.ts`
     (several captures, where each pair differs, a picture with the pixels marked). A feature with a clock,
     a history or a phase of its own restarts it in `resetTemporal()` (RENDER_API section 13).
15b. Frame pacing: perf numbers are taken inside `withGpuLock`, which also keeps the display awake (Chrome
     paces frames at about 57.5 Hz while the monitor sleeps). A spec that asserts a requestAnimationFrame
     line measures the harness clock (`measureHarnessClock`) and asserts on a nominal one
     (`expectNominalClock`); a pacing line is never judged against a slower clock with a wider number.

## Measurements

16. CPU timings and perf-spec numbers taken while other heavy jobs run are provisional. Record them with
    the machine load noted; do not loosen a budget or redesign around a load-induced miss. The lead
    re-measures on a quiet machine. GPU budgets are the lines of ARCHITECTURE section 29.1 (v1: 17.1).

## Hand-off

17. Finish with `docs/handoff/<package id>.md`: public API with exact signatures, how to run and verify,
    measured numbers against each acceptance criterion (say plainly which were not met and why), known
    limits, data notes, and every contract change you requested. The next wave builds on this note
    without reading your internals.
