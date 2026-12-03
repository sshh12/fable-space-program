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
 *   STACK_NAME=fsp-app-integration-1 npm run stack -- --page=build -- node tools/dev/heavy.mjs --class=gpu -- npx playwright test tests/browser/app/coldstart.spec.ts --project=functional
 *
 * Without the stack (the dev server's unbundled modules cannot meet this budget and are not what a player gets)
 * the test is skipped and says so; `COLDSTART_ANYWHERE=1` runs it on whatever page the harness serves, for the
 * numbers only.
 */
import fs from 'node:fs';
import path from 'node:path';
import { appUrl, assertDiscreteGpu, expect, saveScreenshot, test } from '../harness';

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
  let query = 'mute=1';
  const kinds = await Promise.all(index.files.filter((f) => f.startsWith('scenarios/')).map(async (f) => ((await (await request.get(appUrl(`/defs/${f}`))).json()) as { start: { kind: string } }).start.kind));
  if (!kinds.includes('none')) {
    universe = 'lunar-direct by name (&menuscenario=): the definitions have no start of kind none yet';
    query = 'mute=1&menuscenario=lunar-direct';
  }
  done.length = 0;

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
  await page.waitForFunction(() => (window.__app?.frames() ?? 0) > 0, undefined, { timeout: 600_000, polling: 100 });
  marks['first frame of the scene'] = seconds();
  await page.waitForFunction(() => window.__boot?.().active === false, undefined, { timeout: 600_000, polling: 100 });
  marks['PLAY (the view is final)'] = seconds();
  await page.waitForFunction(() => window.__test !== undefined, undefined, { timeout: 60_000 });
  expect(await page.evaluate(() => window.__test!.ready), 'the page is ready with no error').toBe(true);
  await assertDiscreteGpu(page);
  await saveScreenshot(page, 'app-integration-1', 'coldstart-play');

  const bytesAt = (t: number): number => done.filter((d) => d.t <= t).reduce((a, d) => a + d.bytes, 0);
  const byKind = (t: number): Record<string, number> => {
    const out: Record<string, number> = {};
    for (const d of done) if (d.t <= t) out[kindOf(d.path)] = (out[kindOf(d.path)] ?? 0) + d.bytes;
    return Object.fromEntries(Object.entries(out).sort((a, b) => b[1] - a[1]));
  };
  const mb = (n: number): string => (n / 1e6).toFixed(2);
  const report = {
    page: process.env.STACK_URL ? 'the local stack (production build)' : 'the harness page (NOT the production build)',
    link: '50 Mbit/s, 20 ms',
    universe,
    marks: Object.fromEntries(Object.entries(marks).map(([k, t]) => [k, { seconds: Number(t.toFixed(2)), megabytes: Number(mb(bytesAt(t))), requests: done.filter((d) => d.t <= t).length }])),
    byKindAtTitle: Object.fromEntries(Object.entries(byKind(marks['THE TITLE (wordmark and status line)']!)).map(([k, v]) => [k, Number(mb(v))])),
    byKindAtPlay: Object.fromEntries(Object.entries(byKind(marks['PLAY (the view is final)']!)).map(([k, v]) => [k, Number(mb(v))])),
    boot: await page.evaluate(() => window.__boot!().steps.map((s) => ({ id: s.id, from: s.startMs === null ? null : Math.round(s.startMs) / 1000, to: s.endMs === null ? null : Math.round(s.endMs) / 1000, done: s.done, total: s.total }))),
    budget: { titleMegabytes: BUDGET.titleBytes / 1e6, titleSeconds: BUDGET.titleSeconds },
  };
  for (const [k, m] of Object.entries(report.marks)) console.log(`cold start: ${k}: ${m.seconds} s, ${m.megabytes} MB in ${m.requests} requests`);
  console.log(`cold start, by kind at the title (MB): ${JSON.stringify(report.byKindAtTitle)}`);
  console.log(`cold start, by kind at Play (MB): ${JSON.stringify(report.byKindAtPlay)}`);
  const out = path.resolve('out', 'app-integration-1');
  fs.mkdirSync(out, { recursive: true });
  fs.writeFileSync(path.join(out, process.env.STACK_URL ? 'coldstart.json' : 'coldstart-harness.json'), JSON.stringify(report, null, 2));

  // What this page holds today: the title (the wordmark, the status line with a step named) is on the page
  // before the first frame of the scene, and the picture of it is a real one. The budget's two numbers are
  // reported above and stated in the hand-off; they are not asserted until the title stands on the boot pack alone.
  expect(titleShot.stats.width).toBeGreaterThan(0);
  expect(marks['THE TITLE (wordmark and status line)']!).toBeLessThanOrEqual(marks['first frame of the scene']!);
});
