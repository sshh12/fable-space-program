/**
 * THE COLD START of the game (ARCHITECTURE 23, 29.2; app-integration-1's budget): from a clean profile, at
 * 50 Mbit/s, ON THE PRODUCTION CLIENT BUILD served by the local stack, the bytes and the seconds
 *   - to the first paint of the boot screen,
 *   - to THE TITLE (the shell's wordmark and status line on the page),
 *   - to the first frame of the live scene behind it,
 *   - to PLAY (the view from the menu orbit is final: the title offers its key),
 * against the budget of 25 MB and 8 s to the title, with what was fetched by kind. Reported; the lines that
 * are asserted are the ones this page can hold today (the title is on the page before the scene's data is in).
 *
 *   STACK_NAME=fsp-app-integration-1 npm run stack -- --page=build --shape=split -- node tools/dev/heavy.mjs --class=gpu -- npx playwright test tests/browser/app/coldstart.spec.ts --project=functional
 *
 * THE SHAPE: `split` (or `launch`), because the page reads PACKS only where an API candidate of the endpoint
 * document serves the pack list, and in the combined shape the game role does not serve one yet (the page then
 * reads plain tile files, which the stack's built page does not have, and says both in its fatal word).
 *
 * Without the stack (the dev server's unbundled modules cannot meet this budget and are not what a player gets)
 * the test is skipped and says so; `COLDSTART_ANYWHERE=1` runs it on whatever page the harness serves, for the
 * numbers only.
 */
import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { appUrl, assertDiscreteGpu, expect, saveScreenshot, test } from '../harness';
import { recordGpuMade } from './menuDriver';

test.setTimeout(15 * 60_000);

/** 50 Mbit/s down and up, 20 ms of latency. */
const LINK = { downloadThroughput: (50e6 / 8) | 0, uploadThroughput: (50e6 / 8) | 0, latency: 20 };
const BUDGET = { titleBytes: 25e6, titleSeconds: 8 };

const kindOf = (pathname: string): string => {
  if (pathname.startsWith('/tiles/')) return `tiles/${pathname.split('/')[2] ?? ''}`;
  if (pathname.startsWith('/sky/')) return 'sky';
  if (pathname.startsWith('/defs/')) return 'defs';
  if (pathname.startsWith('/assets/audio/')) return 'audio';
  if (pathname.startsWith('/assets/ui/')) return 'ui (type, cards)';
  if (pathname.startsWith('/assets/terrain/')) return 'terrain materials';
  if (pathname.startsWith('/assets/')) return pathname.endsWith('.js') || pathname.endsWith('.css') ? 'program' : `assets/${pathname.split('/')[2] ?? ''}`;
  if (pathname.startsWith('/boot/')) return 'the boot pack';
  if (pathname.startsWith('/p/')) return 'packs (the mirror)';
  if (pathname === '/endpoints.json' || pathname === '/packs.json') return 'the endpoint document and the pack list';
  if (pathname.startsWith('/packs/') || pathname.includes('pack')) return 'packs';
  if (pathname === '/' || pathname.endsWith('.html')) return 'page';
  if (pathname.endsWith('.js') || pathname.endsWith('.ts') || pathname.endsWith('.css') || pathname.startsWith('/src/') || pathname.startsWith('/node_modules/') || pathname.startsWith('/@')) return 'program';
  return 'other';
};

test('cold start at 50 Mbit/s from a clean profile: bytes and seconds to the title and to Play', async ({ page, request }) => {
  test.skip(!process.env.STACK_URL && process.env.COLDSTART_ANYWHERE !== '1', 'the cold start is measured on the production build the local stack serves (npm run stack -- --page=build -- ...); COLDSTART_ANYWHERE=1 runs it on the harness page for the numbers only');
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Network.enable');
  await cdp.send('Network.setCacheDisabled', { cacheDisabled: true });
  await cdp.send('Network.emulateNetworkConditions', { offline: false, ...LINK });

  // Every response's bytes on the wire, by the time it finished (seconds since the navigation began).
  const urls = new Map<string, string>();
  const done: { t: number; bytes: number; path: string }[] = [];
  let t0 = 0;
  cdp.on('Network.requestWillBeSent', (e) => {
    urls.set(e.requestId, e.request.url);
  });
  cdp.on('Network.loadingFinished', (e) => {
    const url = urls.get(e.requestId);
    if (url === undefined || url.startsWith('data:') || url.startsWith('blob:')) return;
    done.push({ t: (Date.now() - t0) / 1000, bytes: e.encodedDataLength, path: new URL(url).pathname });
  });

  // The menu's universe is the definitions' scenario whose start enters no craft; a library that has none yet is
  // opened on its mission scenario by name, and the report says so (its craft and pad are loaded with the title).
  const index = (await (await request.get(appUrl('/defs/index.json'))).json()) as { files: string[] };
  let universe = 'the scenario whose start enters no craft';
  // COLDSTART_QUERY adds switches of the page to a measurement (`packcache=1`, `bootpack=0`: src/app/settings.ts);
  // its report is then written beside the plain one, under the switches' name.
  const extra = process.env.COLDSTART_QUERY ?? '';
  let query = `mute=1${extra ? `&${extra}` : ''}`;
  const kinds = await Promise.all(index.files.filter((f) => f.startsWith('scenarios/')).map(async (f) => ((await (await request.get(appUrl(`/defs/${f}`))).json()) as { start: { kind: string } }).start.kind));
  if (!kinds.includes('none')) {
    universe = 'lunar-direct by name (&menuscenario=): the definitions have no start of kind none yet';
    query = `mute=1&menuscenario=lunar-direct${extra ? `&${extra}` : ''}`;
  }
  done.length = 0;
  // THE PAGE'S OWN WORK BEFORE THE FIRST FRAME (the lead's word after run c9: it is the whole of T1 now and is
  // measured before anyone cuts it): everything the device is asked to make, with its label and moment
  // (menuDriver.ts `recordGpuMade`), and every task of 50 ms or more of the main thread from the navigation on.
  await recordGpuMade(page);
  await page.addInitScript(() => {
    const all: { at: number; ms: number }[] = [];
    (window as unknown as { __allLongTasks: typeof all }).__allLongTasks = all;
    new PerformanceObserver((list) => {
      for (const e of list.getEntries()) all.push({ at: e.startTime, ms: e.duration });
    }).observe({ type: 'longtask', buffered: true });
  });

  t0 = Date.now();
  const seconds = (): number => (Date.now() - t0) / 1000;
  const marks: Record<string, number> = {};
  await page.goto(appUrl(`/?${query}`), { waitUntil: 'commit' });
  await page.waitForSelector('#boot-splash, [data-shell]', { state: 'attached', timeout: 60_000 });
  marks['first paint (the boot screen)'] = seconds();
  // The program runs: the boot screen's status line names the boot's first step (or the shell, or the page's fatal word, is already there).
  await page.waitForFunction(() => document.querySelector('[data-shell], #fatal.visible') !== null || (document.getElementById('boot-status')?.textContent ?? 'Loading the program') !== 'Loading the program', undefined, { timeout: 120_000, polling: 20 });
  marks['the status line reports the boot (the program runs)'] = seconds();
  // The title, or the page's own word that it cannot start (then the run ends with that word and with what was reached, not with a timeout).
  await page.waitForSelector('[data-shell] [data-testid="boot-progress"], [data-shell] [data-testid="begin"], #fatal.visible', { state: 'attached', timeout: 300_000 });
  if ((await page.locator('#fatal.visible').count()) > 0) {
    const word = (await page.locator('#fatal-message').textContent()) ?? '';
    const stoppedAt = seconds();
    const reached = Object.fromEntries(Object.entries(marks).map(([k, t]) => [k, { seconds: Number(t.toFixed(2)), megabytes: Number((done.filter((d) => d.t <= t).reduce((a, d) => a + d.bytes, 0) / 1e6).toFixed(3)), requests: done.filter((d) => d.t <= t).length }]));
    const stopped = { page: process.env.STACK_URL ? 'the local stack (production build)' : 'the harness page (NOT the production build)', link: '50 Mbit/s, 20 ms', universe, reached, stoppedBy: word, stoppedAtSeconds: Number(stoppedAt.toFixed(2)), megabytesThen: Number((done.reduce((a, d) => a + d.bytes, 0) / 1e6).toFixed(3)), files: done.map((d) => `${d.t.toFixed(2)} s ${d.bytes} B ${d.path}`) };
    for (const [k, m] of Object.entries(reached)) console.log(`cold start: ${k}: ${m.seconds} s, ${m.megabytes} MB in ${m.requests} requests`);
    console.log(`cold start: THE PAGE STOPPED at ${stopped.stoppedAtSeconds} s after ${stopped.megabytesThen} MB with its own word: ${word}`);
    const dir = path.resolve('out', 'app-integration-1');
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, process.env.STACK_URL ? 'coldstart-stopped.json' : 'coldstart-harness-stopped.json'), JSON.stringify(stopped, null, 2));
    await saveScreenshot(page, 'app-integration-1', 'coldstart-stopped');
  }
  expect(await page.locator('#fatal.visible').count(), `the page could not start: ${await page.locator('#fatal-message').textContent()}`).toBe(0);
  marks['THE TITLE (wordmark and status line)'] = seconds();
  const titleShot = await saveScreenshot(page, 'app-integration-1', 'coldstart-title');
  // The status line while the scene's data loads behind the title: its words every two seconds (real progress,
  // not a spinner: the line must name more than one step and its count must move).
  const statusLine: { t: number; words: string }[] = [];
  // THE READER'S BYTES (request app-integration-26, item 5): the page's one reader of packs is a worker; the
  // page's emulated link throttles its requests (tests/browser/cold-start/ranges.spec.ts measured it) but the
  // page's network events do not have them. Its own counters are sampled with the status line and added to the
  // megabytes of every mark.
  const reader: { t: number; requests: number; bytes: number }[] = [];
  const sample = async (): Promise<void> => {
    const words = ((await page.locator('[data-shell] [data-testid="boot-progress"]').first().textContent({ timeout: 2000 }).catch(() => null)) ?? '').replace(/\s+/g, ' ').trim();
    if (words !== '' && statusLine[statusLine.length - 1]?.words !== words) statusLine.push({ t: Number(seconds().toFixed(1)), words });
    const readers = await page.evaluate(() => (window as unknown as { __packReaders?: () => Promise<{ stats: { requests: Record<string, number>; bytesReceived: Record<string, number> } }[]> }).__packReaders?.() ?? []).catch(() => []);
    const sum = (rec: Record<string, number>): number => Object.values(rec).reduce((a, n) => a + n, 0);
    reader.push({ t: seconds(), requests: readers.reduce((a, r) => a + sum(r.stats.requests), 0), bytes: readers.reduce((a, r) => a + sum(r.stats.bytesReceived), 0) });
    // Who asked the reader for what (the page's own counters, delivery.ts): the height authority, and the two
    // bridged prefixes (the sky's files; the cloud map and the other global maps). What is left of the reader's
    // bytes is the terrain feature's tiles (and, after the key, the calibration's).
    const d = await page.evaluate(() => window.__delivery?.() ?? null).catch(() => null);
    if (d) askers.push({ t: seconds(), heights: d.heights.bytes, sky: d.bridge.find((b) => b.prefix === '/sky/')?.bytes ?? 0, globals: d.bridge.find((b) => b.prefix === '/tiles/')?.bytes ?? 0 });
  };
  const askers: { t: number; heights: number; sky: number; globals: number }[] = [];
  const until = async (what: () => boolean, label: string): Promise<void> => {
    const deadline = Date.now() + 600_000;
    for (;;) {
      await sample();
      if (await page.evaluate(what)) return;
      expect(await page.locator('#fatal.visible').count(), `the page stopped before ${label}: ${await page.locator('#fatal-message').textContent()}`).toBe(0);
      if (Date.now() > deadline) throw new Error(`cold start: ${label} was not reached in 600 s; the status line said: ${statusLine[statusLine.length - 1]?.words ?? '(nothing)'}`);
      await page.waitForTimeout(250);
    }
  };
  await until(() => (window.__app?.frames() ?? 0) > 0, 'the first frame of the scene');
  marks['first frame of the scene'] = seconds();
  // What the first frame was drawn without (the home bodies' heights wait for nobody: "ground heights 0 of 2"
  // here is the planet drawn from its tiles with no height loaded).
  const arrivingAtFirstFrame = await page.evaluate(() => window.__app!.arriving());
  console.log(`cold start, still arriving at the first frame of the scene: ${arrivingAtFirstFrame.join(', ') || 'nothing'}`);
  await saveScreenshot(page, 'app-integration-1', 'coldstart-first-frame');
  await until(() => window.__boot?.().active === false, 'Play');
  marks['PLAY (the view is final)'] = seconds();
  await page.waitForFunction(() => window.__test !== undefined, undefined, { timeout: 60_000 });
  expect(await page.evaluate(() => window.__test!.ready), 'the page is ready with no error').toBe(true);
  await assertDiscreteGpu(page);
  await saveScreenshot(page, 'app-integration-1', 'coldstart-play');
  await sample();

  // TO THE END OF CALIBRATION (the brief's line): the title's key, then the page's own first calibration, begun
  // when the shots' data is resident and the scene has nothing left to load. A page that begins none in ten
  // minutes says what it waited for; the marks before it stand.
  type Cal = { due: boolean; running: boolean; resident: boolean; needs: { have: number; total: number; failed: string[]; absent: string[] }; last: { outcome: string; preset: string; wallMs: number | null; notes: string[] } | null };
  const cal = (): Promise<Cal | null> => page.evaluate(() => (window.__calibration?.() ?? null) as unknown as Cal | null);
  let calibration: { began: number | null; ended: number | null; waitedFor: string; last: Cal['last'] } = { began: null, ended: null, waitedFor: '', last: null };
  if ((await cal())?.due) {
    await page.keyboard.press('Enter');
    marks["the title's key (the hub)"] = seconds();
    const deadline = Date.now() + 600_000;
    for (;;) {
      await sample();
      const c = (await cal())!;
      if (c.running && calibration.began === null) calibration.began = seconds();
      if (!c.running && calibration.began !== null) {
        calibration = { ...calibration, ended: seconds(), last: c.last };
        break;
      }
      calibration.waitedFor = `data ${c.needs.have} of ${c.needs.total}, ${c.needs.failed.length} failed, ${c.needs.absent.length} not on this page; still arriving: ${(await page.evaluate(() => window.__app!.arriving())).join(', ') || 'nothing'}`;
      if (Date.now() > deadline) break;
      await page.waitForTimeout(250);
    }
    if (calibration.began !== null) marks['the calibration begins (its data is resident)'] = calibration.began;
    if (calibration.ended !== null) marks['THE END OF CALIBRATION'] = calibration.ended;
    await sample();
    console.log(`cold start, calibration: ${calibration.ended !== null ? `${calibration.last?.outcome} ${calibration.last?.preset} in ${((calibration.last?.wallMs ?? 0) / 1000).toFixed(1)} s, begun at ${calibration.began?.toFixed(1)} s, over at ${calibration.ended.toFixed(1)} s` : `NOT ${calibration.began === null ? 'BEGUN' : 'ENDED'} within ten minutes of the key (${calibration.waitedFor})`}`);
  }

  // THE BOOT'S TIMELINE BY FEATURE AND BY KIND: each step's window on the page's clock, what the device was asked
  // to make in it (shader modules; pipelines made synchronously, which compile where they are made; pipelines
  // made asynchronously), the shader modules still compiling at its end, and the main thread's long tasks in it.
  // (What a feature's start does inside its window - tables computed, textures decoded - is not separated here:
  // the window's length and its long tasks are what the page can see of it.)
  const raw = await page.evaluate(() => ({
    timeline: window.__app!.bootTimeline(),
    made: (window as unknown as { __gpuMade?: { kind: string; label: string; at: number }[] }).__gpuMade ?? [],
    tasks: (window as unknown as { __allLongTasks?: { at: number; ms: number }[] }).__allLongTasks ?? [],
  }));
  /** The features whose passes draw the title's picture (the planet from the menu's orbit): GPU time at the title of run k2 - core 1.09, atmosphere 1.52, terrain 0.44, sky 0.05 ms; every other feature 0.00 to 0.01. */
  const TITLE_PICTURE = new Set(['terrain', 'atmosphere', 'sky']);
  const tl = raw.timeline;
  const windowOf = (name: string, pkg: string, from: number, to: number, extra: Record<string, unknown> = {}) => {
    const made = raw.made.filter((m) => m.at >= from && m.at < to);
    const tasks = raw.tasks.filter((x) => x.at >= from && x.at < to);
    return {
      step: name,
      package: pkg,
      fromS: Number((from / 1000).toFixed(2)),
      toS: Number((to / 1000).toFixed(2)),
      seconds: Number(((to - from) / 1000).toFixed(2)),
      shaderModules: made.filter((m) => m.kind === 'createShaderModule').length,
      pipelinesSync: made.filter((m) => m.kind === 'createRenderPipeline' || m.kind === 'createComputePipeline').length,
      pipelinesAsync: made.filter((m) => m.kind === 'createRenderPipelineAsync' || m.kind === 'createComputePipelineAsync').length,
      longTasks: tasks.length,
      longTaskMs: Math.round(tasks.reduce((a, x) => a + x.ms, 0)),
      longestTaskMs: Math.round(tasks.reduce((a, x) => Math.max(a, x.ms), 0)),
      ...extra,
    };
  };
  const firstFrameMs = tl.firstFrame ?? 0;
  const playMs = tl.play ?? firstFrameMs;
  const bootWindows = [
    windowOf('before the render core (the program, the GPU, the definitions, the type, the shell)', '', 0, tl.core.from),
    windowOf('the render core', 'core', tl.core.from, tl.core.to, { inTitlePicture: true }),
    ...tl.features.map((f) => windowOf(`start of ${f.id}`, f.package, f.from, f.to, { compilingAtEnd: f.compilingAtEnd, inTitlePicture: TITLE_PICTURE.has(f.package) && f.id !== 'site' })),
    ...(tl.graphics ? [windowOf('the graphics profile (the table, the canvas settled, setQuality)', 'app', tl.graphics.from, tl.graphics.to)] : []),
    ...(tl.warm ? [windowOf('the wait for the pipelines made ahead (renderer.warm)', 'core', tl.warm.from, tl.warm.to)] : []),
    windowOf('from there to the first frame', 'app', tl.warm?.to ?? tl.core.to, firstFrameMs),
    windowOf('the first frame to the key', '', firstFrameMs, playMs),
    windowOf('the three seconds after the key is offered (the home heights are asked for here)', '', playMs, playMs + 3000),
  ];
  const compiling = (ms: number): number => [...tl.compilations].reverse().find((c) => c[0] <= ms)?.[2] ?? 0;
  const bootTimeline = {
    windows: bootWindows,
    compilationsOverTime: tl.compilations.map(([ms, total, pending]) => [Number((ms / 1000).toFixed(2)), total, pending]),
    compilingAtTheFirstFrame: compiling(firstFrameMs),
    startsOfFeaturesNotInTheTitlePictureS: Number((tl.features.filter((f) => !(TITLE_PICTURE.has(f.package) && f.id !== 'site')).reduce((a, f) => a + (f.to - f.from), 0) / 1000).toFixed(2)),
    startsOfFeaturesInTheTitlePictureS: Number((tl.features.filter((f) => TITLE_PICTURE.has(f.package) && f.id !== 'site').reduce((a, f) => a + (f.to - f.from), 0) / 1000).toFixed(2)),
  };
  console.log('cold start, THE BOOT BY STEP (s on the page\'s clock; shader modules, pipelines made synchronously / asynchronously; long tasks):');
  for (const w of bootWindows) console.log(`  ${w.fromS.toFixed(2)} -> ${w.toS.toFixed(2)} (${w.seconds.toFixed(2)} s) ${w.step}${'inTitlePicture' in w ? (w.inTitlePicture ? ' [IN THE TITLE\'S PICTURE]' : ' [not in the title\'s picture]') : ''}: ${w.shaderModules} modules, ${w.pipelinesSync} sync / ${w.pipelinesAsync} async pipelines${'compilingAtEnd' in w ? `, ${String(w.compilingAtEnd)} modules still compiling at its end` : ''}; ${w.longTasks} long task(s), ${w.longTaskMs} ms in all, the longest ${w.longestTaskMs} ms`);
  console.log(`cold start, the features' starts: ${bootTimeline.startsOfFeaturesInTheTitlePictureS} s of features the title's picture shows, ${bootTimeline.startsOfFeaturesNotInTheTitlePictureS} s of features it does not; ${bootTimeline.compilingAtTheFirstFrame} shader modules still compiling at the first frame`);

  const readerAt = (t: number): { requests: number; bytes: number } => [...reader].reverse().find((r) => r.t <= t + 0.5) ?? { requests: 0, bytes: 0 };
  const bytesAt = (t: number): number => done.filter((d) => d.t <= t).reduce((a, d) => a + d.bytes, 0) + readerAt(t).bytes;
  const byKind = (t: number): Record<string, number> => {
    const out: Record<string, number> = {};
    for (const d of done) if (d.t <= t) out[kindOf(d.path)] = (out[kindOf(d.path)] ?? 0) + d.bytes;
    return Object.fromEntries(Object.entries(out).sort((a, b) => b[1] - a[1]));
  };
  const mb = (n: number): string => (n / 1e6).toFixed(2);
  const bySet = (t: number): Record<string, number> => {
    const a = [...askers].reverse().find((x) => x.t <= t + 0.5) ?? { heights: 0, sky: 0, globals: 0 };
    const all = readerAt(t).bytes;
    return {
      ...Object.fromEntries(Object.entries(byKind(t)).map(([k, v]) => [k, Number(mb(v))])),
      'reader: the sky': Number(mb(a.sky)),
      'reader: the cloud map and the global maps': Number(mb(a.globals)),
      // (The terrain feature's tiles and the height authority's are the same height tiles where both want them:
      // the reader fetches each once and answers the second asker from its memory. Run c9: 62 MB were answered
      // to the authority in the half second after the key was offered, with no byte on the wire.)
      'reader: tiles (the terrain feature and the height authority)': Number(mb(Math.max(0, all - a.sky - a.globals))),
      'reader: all (on the wire)': Number(mb(all)),
      'answered to the height authority so far (the reader\'s memory and the boot pack included)': Number(mb(a.heights)),
    };
  };
  const report = {
    page: process.env.STACK_URL ? 'the local stack (production build)' : 'the harness page (NOT the production build)',
    link: '50 Mbit/s, 20 ms',
    universe,
    // (megabytes = the page's own requests + the reader's; `readerMegabytes` is the reader's share.)
    marks: Object.fromEntries(Object.entries(marks).map(([k, t]) => [k, { seconds: Number(t.toFixed(2)), megabytes: Number(mb(bytesAt(t))), readerMegabytes: Number(mb(readerAt(t).bytes)), requests: done.filter((d) => d.t <= t).length + readerAt(t).requests }])),
    calibration,
    bootTimeline,
    // By file set at the two marks the targets are stated for: the page's own files by kind, and the reader's
    // megabytes by who asked (the heights and the bridged files as the page counted their bytes: a read the boot
    // pack answered is in them and not in the reader's network bytes, so "tiles" is a floor).
    bySetAtFirstFrame: bySet(marks['first frame of the scene']!),
    bySetAtPlay: bySet(marks['PLAY (the view is final)']!),
    arrivingAtFirstFrame,
    arrivingAtPlay: await page.evaluate(() => window.__boot!().reveal?.busy ?? []),
    byKindAtTitle: Object.fromEntries(Object.entries(byKind(marks['THE TITLE (wordmark and status line)']!)).map(([k, v]) => [k, Number(mb(v))])),
    byKindAtPlay: Object.fromEntries(Object.entries(byKind(marks['PLAY (the view is final)']!)).map(([k, v]) => [k, Number(mb(v))])),
    boot: await page.evaluate(() => window.__boot!().steps.map((s) => ({ id: s.id, from: s.startMs === null ? null : Math.round(s.startMs) / 1000, to: s.endMs === null ? null : Math.round(s.endMs) / 1000, done: s.done, total: s.total }))),
    budget: { titleMegabytes: BUDGET.titleBytes / 1e6, titleSeconds: BUDGET.titleSeconds },
    statusLine,
    // Where the page read its data from (src/app/delivery.ts), and what the features' plain addresses cost
    // through the bridge. (The terrain feature's workers hold pack sources of their own: their reads are not in
    // `packs`, and a page's network emulation and byte count do not reach a worker's requests.)
    delivery: await page.evaluate(() => {
      const d = window.__delivery?.() ?? null;
      return d === null ? null : { ...d, bridgedFiles: [...d.bridgedFiles].sort((a, b) => b.bytes - a.bytes).slice(0, 16) };
    }),
    errors: await page.evaluate(() => [...window.__test!.errors]),
  };
  console.log(`cold start, the status line: ${statusLine.map((s) => `${s.t} s "${s.words}"`).join(' | ')}`);
  if (report.delivery) {
    const d = report.delivery;
    console.log(`cold start, delivery: ${d.kind}${d.reason ? ` (${d.reason})` : ''}; boot pack ${d.bootPack ? `${mb(d.bootPack.bytes)} MB in ${(d.bootPack.ms / 1000).toFixed(2)} s` : 'none'}; heights ${d.heights.answered} of ${d.heights.asked} reads, ${mb(d.heights.bytes)} MB; reads from the boot pack ${d.packs?.fromBoot ?? 0}, the cache ${d.packs?.fromCache ?? 0}, the network ${d.packs?.fromNetwork ?? 0}`);
    for (const b of d.bridge) console.log(`cold start, bridged ${b.prefix}: ${b.requests} requests, ${mb(b.bytes)} MB, ${b.notFound} not in the packs`);
    for (const f of d.bridgedFiles) console.log(`cold start, bridged file ${f.url}: ${mb(f.bytes)} MB in ${(f.ms / 1000).toFixed(2)} s`);
  }
  for (const [k, m] of Object.entries(report.marks)) console.log(`cold start: ${k}: ${m.seconds} s, ${m.megabytes} MB (the reader's ${m.readerMegabytes}) in ${m.requests} requests`);
  console.log(`cold start, still arriving when Play was offered: ${report.arrivingAtPlay.join(', ') || 'nothing'}`);
  console.log(`cold start, BY FILE SET BEFORE THE FIRST FRAME (MB): ${JSON.stringify(report.bySetAtFirstFrame)}`);
  console.log(`cold start, BY FILE SET BEFORE THE KEY (MB): ${JSON.stringify(report.bySetAtPlay)}`);
  console.log(`cold start, by kind at the title (MB): ${JSON.stringify(report.byKindAtTitle)}`);
  console.log(`cold start, by kind at Play (MB): ${JSON.stringify(report.byKindAtPlay)}`);
  const out = path.resolve('out', 'app-integration-1');
  fs.mkdirSync(out, { recursive: true });
  // WHICH BOOT PACK THE STACK SERVED (the lead's word: never one number without its heading). `STACK_BOOT_PACK`
  // names a candidate pack of data/packs/boot that is not the deploy manifest's: its numbers are "with the
  // candidate boot pack, not deployed", and they are written beside the others, never over them.
  const candidate = process.env.STACK_BOOT_PACK ?? '';
  const heading = candidate ? `WITH THE CANDIDATE BOOT PACK, NOT DEPLOYED (${candidate})` : "THE DEPLOY MANIFEST'S BOOT PACK";
  console.log(`cold start, the boot pack: ${heading}`);
  // THE TREE THE STACK BUILT ITS CLIENT FROM (the stack's build is of the working tree): the commit it stood at,
  // and what was saved in it beyond that commit.
  const git = (args: string): string => {
    try {
      return execSync(`git ${args}`, { encoding: 'utf8' }).trim();
    } catch {
      return '';
    }
  };
  const tree = { commit: git('rev-parse --short=8 HEAD'), modified: git('status --short --untracked-files=no').split('\n').filter((l) => l.trim() !== '').map((l) => l.trim()) };
  console.log(`cold start, the tree: ${tree.commit}${tree.modified.length > 0 ? ` with ${tree.modified.length} tracked file(s) modified beyond it: ${tree.modified.join(', ')}` : ', nothing modified beyond it'}`);
  const tag = `${extra ? `-${extra.replace(/[^A-Za-z0-9]+/g, '-')}` : ''}${candidate ? '-candidate-boot-pack' : ''}`;
  fs.writeFileSync(path.join(out, process.env.STACK_URL ? `coldstart${tag}.json` : `coldstart-harness${tag}.json`), JSON.stringify({ heading, tree, ...report, query }, null, 2));

  // What this page holds: the title (the wordmark, the status line with a step named) is on the page before
  // the first frame of the scene, and the picture of it is a real one; the status line moved while the data
  // loaded behind it. On the stack's production page the budget's two numbers are the title's (ARCHITECTURE
  // 29.2): the shell's title with its status line, NOT the planet behind it, which the report times apart.
  expect(titleShot.stats.width).toBeGreaterThan(0);
  expect(marks['THE TITLE (wordmark and status line)']!).toBeLessThanOrEqual(marks['first frame of the scene']!);
  expect(statusLine.length, 'the status line named more than one state while the scene loaded').toBeGreaterThan(1);
  if (process.env.STACK_URL) {
    const title = report.marks['THE TITLE (wordmark and status line)']!;
    expect.soft(title.seconds, 'seconds to the title').toBeLessThanOrEqual(BUDGET.titleSeconds);
    expect.soft(title.megabytes, 'megabytes to the title').toBeLessThanOrEqual(BUDGET.titleBytes / 1e6);
    expect.soft(report.delivery?.kind, 'the production page reads packs').toBe('pack');
  }
  expect.soft(report.errors, 'no error on the page').toEqual([]);
});
