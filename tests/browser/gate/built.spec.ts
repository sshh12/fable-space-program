/**
 * The BUILT page in real Chrome (review findings 1, 2 and 15; lead decision 1). The production client is
 * built in memory (builtPage.ts: nothing is written) and served to the browser by fulfilling its requests
 * from that build: the page and its chunks from memory, everything else (the definitions, the tiles, the
 * static assets) from the harness's page server.
 *  - a pass: the checks start with NO request (the first request after the document is the program's chunk,
 *    named only by the gate after it passed) and the program boots;
 *  - a phone: the block page, and not one request under /assets/;
 *  - a graphics process that never answers: the deviceFailed page with Reload;
 *  - the program's chunk does not arrive: "the game could not be loaded" with Reload.
 * Pictures: out/screens/capability-settings/gate-built-*.png (looked at).
 */
import path from 'node:path';
import { devices, type BrowserContext } from '@playwright/test';
import { appUrl, expect, saveScreenshot, test } from '../harness';
import { buildClientInMemory, contentTypeOf, FORBIDDEN, type BuiltClient } from './builtPage';

const ROOT = path.resolve(import.meta.dirname, '..', '..', '..');
const ISOLATION = { 'Cross-Origin-Opener-Policy': 'same-origin', 'Cross-Origin-Embedder-Policy': 'require-corp', 'Cross-Origin-Resource-Policy': 'same-origin' };

let built: BuiltClient;
test.beforeAll(async () => {
  built = await buildClientInMemory(ROOT);
});

/** Serve the build to this context; `fail` names files of the build that do not arrive. Returns the paths asked for, in order. */
async function serveBuild(context: BrowserContext, fail: (file: string) => boolean = () => false): Promise<string[]> {
  const asked: string[] = [];
  const origin = new URL(appUrl('/')).origin;
  await context.route(`${origin}/**`, async (route) => {
    const url = new URL(route.request().url());
    asked.push(url.pathname);
    const name = url.pathname === '/' ? 'index.html' : url.pathname.slice(1);
    const file = built.files.get(name);
    if (!file) return route.continue();
    if (fail(name)) return route.abort('failed');
    return route.fulfill({ status: 200, headers: { ...ISOLATION, 'Content-Type': contentTypeOf(name), 'Cache-Control': 'no-store' }, body: typeof file.body === 'string' ? file.body : Buffer.from(file.body) });
  });
  return asked;
}

const mainChunk = (): string => /<meta name="fsp-main" content="([^"]+)"/.exec(built.html)![1]!;

test('the built page passes with no request before the checks, then loads the program', async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  const asked = await serveBuild(context);
  const page = await context.newPage();
  await page.goto(appUrl('/?governor=off&mute=1&capturepill=0'));
  await page.waitForFunction(() => window.__test !== undefined, undefined, { timeout: 90_000 });
  const handoff = await page.evaluate(() => window.__fspGate!);
  expect(handoff.report.pass).toBe(true);
  expect(handoff.ms).toBeLessThan(2000);
  // The document, then the program: the gate itself asked for nothing.
  expect(asked[0]).toBe('/');
  expect(asked[1]).toBe(mainChunk());
  expect(asked.filter((p) => p.includes('/src/'))).toEqual([]);
  expect(await page.locator('#fsp-gate').count()).toBe(0);
  expect(await page.locator('script[data-fsp-gate]').evaluate((s) => [(s as HTMLScriptElement).src, (s as HTMLScriptElement).type, s.textContent!.length > 4000])).toEqual(['', '', true]);
  console.log(`[gate built] build ${built.seconds.toFixed(1)} s; pass in ${handoff.ms.toFixed(0)} ms; first requests: ${asked.slice(0, 4).join(', ')}`);
  await context.close();
});

test('the built page blocks a phone without one request for the program', async ({ browser }) => {
  const context = await browser.newContext({ ...devices['Pixel 7'] });
  const asked = await serveBuild(context);
  const page = await context.newPage();
  await page.goto(appUrl('/'));
  await page.waitForSelector('#fsp-gate[data-reason="mobile"]', { timeout: 30_000 });
  await page.waitForLoadState('networkidle');
  expect(asked.filter((p) => FORBIDDEN.test(p))).toEqual([]);
  expect(asked.filter((p) => p !== '/' && p !== '/status.json')).toEqual([]);
  await expect(page.locator('#fsp-gate h1')).toHaveText(/desktop computer/i);
  await saveScreenshot(page, 'capability-settings', 'gate-built-mobile');
  await context.close();
});

test('the built page ends on deviceFailed with Reload when the graphics process never answers', async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  await context.addInitScript(() => {
    navigator.gpu.requestAdapter = () => new Promise<GPUAdapter | null>(() => {});
  });
  const asked = await serveBuild(context);
  const page = await context.newPage();
  const t0 = Date.now();
  await page.goto(appUrl('/'));
  await page.waitForSelector('#fsp-gate[data-reason="deviceFailed"]', { timeout: 30_000 });
  const waited = (Date.now() - t0) / 1000;
  expect(waited).toBeGreaterThan(7.5);
  expect(waited).toBeLessThan(14);
  await expect(page.locator('#fsp-gate')).toContainText('did not answer the request for a graphics adapter within 8 seconds');
  await expect(page.locator('#fsp-gate button[data-action="reload"]')).toBeVisible();
  await page.waitForLoadState('networkidle');
  expect(asked.filter((p) => FORBIDDEN.test(p))).toEqual([]);
  await saveScreenshot(page, 'capability-settings', 'gate-built-deviceFailed');
  await context.close();
});

test('the built page says the game could not be loaded when the program chunk does not arrive', async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  const asked = await serveBuild(context, (file) => `/${file}` === mainChunk());
  const page = await context.newPage();
  await page.goto(appUrl('/'));
  await page.waitForSelector('#fsp-gate[data-reason="loadFailed"]', { timeout: 30_000 });
  await expect(page.locator('#fsp-gate h1')).toHaveText(/could not be loaded/i);
  await expect(page.locator('#fsp-gate button[data-action="reload"]')).toBeVisible();
  expect(asked.filter((p) => p === mainChunk())).toHaveLength(1);
  expect(await page.evaluate(() => window.__test === undefined)).toBe(true);
  await saveScreenshot(page, 'capability-settings', 'gate-built-loadFailed');
  await context.close();
});
