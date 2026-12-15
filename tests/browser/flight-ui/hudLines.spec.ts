/**
 * Flight-view round 2 on the flight-ui lab (pictures to out/screens/flight-view/, each looked at by the builder):
 *  - item 2, THE TWO LINES THAT SAID SOMETHING FALSE, again at the mission's states: (a) the end of the translunar
 *    injection with the node's residual 0.4 m/s and its planned start 2:56 ago, the throttle at 0 (it read
 *    "BURNING T+ 2:56"; now "Burn done"), beside it the same node overdue and burning; (b) standing on the Moon with
 *    the Moon targeted (it read "LAUNCH · Moon"; now "No target" and the way to pick one);
 *  - item 1, THE FREE AREA OF THE PICTURE the HUD states (`HudImpl.freeArea`, what the chase camera fits its subject
 *    in), measured at 1280 x 720 and 2560 x 1440 and at a UI scale of 1.5: the same share of the picture, clear of
 *    the altimeter plate, the bottom housing and the side columns.
 *
 *   node tools/dev/heavy.mjs --class=gpu-shared -- npx playwright test tests/browser/flight-ui/hudLines.spec.ts --project=functional
 */
import fs from 'node:fs';
import path from 'node:path';
import { chromium, type Page } from '@playwright/test';
import { chromeArgs } from '../chromeArgs';
import { assertDiscreteGpu, expect, openPage, saveScreenshot, test } from '../harness';

const SHOTS = 'flight-view';
test.describe.configure({ mode: 'serial' });
test.setTimeout(6 * 60_000);

async function open(page: Page, url: string): Promise<void> {
  await openPage(page, url, { timeoutMs: 240_000 });
  await assertDiscreteGpu(page);
  await page.waitForFunction(() => window.__flightUi!.frameCount() >= 60, undefined, { timeout: 120_000 });
}

const text = (page: Page, sel: string): Promise<string> => page.evaluate((s) => (document.querySelector(s) as HTMLElement | null)?.innerText.replace(/\s+/g, ' ').trim() ?? '', sel);
const shown = (page: Page, sel: string): Promise<boolean> => page.evaluate((s) => { const e = document.querySelector(s) as HTMLElement | null; return !!e && e.getClientRects().length > 0; }, sel);

test.describe('item 2: the two lines', () => {
  test.use({ viewport: { width: 2560, height: 1440 }, deviceScaleFactor: 1 });

  const BURNS: [name: string, query: string, word: string][] = [
    ['hud-2a-tli-burn-done', 'variant=tli&node=1&burn=0.4,176', 'Burn done'],
    ['hud-2a-tli-overdue', 'variant=tli&node=1&burn=120,30', 'Overdue'],
    ['hud-2a-tli-burning', 'variant=tli&node=1&burn=80,40&throttle=1', 'Burning'],
  ];
  for (const [name, query, word] of BURNS) {
    test(`the burn panel: ${word}`, async ({ page }) => {
      await open(page, `/labs/flight-ui/?${query}&view=chase`);
      const node = await text(page, '.hud:not(.hud-warm) .node');
      await saveScreenshot(page, SHOTS, name);
      console.log(`[hud-lines] ${name}: the burn panel reads "${node}"; THR ${await text(page, '.hud:not(.hud-warm) .gauge.thr .gv')}`);
      expect(node.toLowerCase()).toContain(word.toLowerCase());
    });
  }

  test('the launch panel on the Moon with the Moon targeted: no target, the way to pick one', async ({ page }) => {
    await open(page, '/labs/flight-ui/?scene=lunarSurface&target=moon&view=chase');
    const pad = await text(page, '.hud:not(.hud-warm) .pad');
    await saveScreenshot(page, SHOTS, 'hud-2b-lunar-touchdown-launch');
    console.log(`[hud-lines] hud-2b-lunar-touchdown-launch: the launch panel reads "${pad}"`);
    expect(await shown(page, '.hud:not(.hud-warm) .pad')).toBe(true);
    // (innerText carries the plates' uppercase.)
    expect(pad).toMatch(/no target/i);
    expect(pad).not.toMatch(/Launch\s*Moon/i);
    expect(pad).toMatch(/in the map/i);
    expect(pad, 'no launch rows for the body underfoot').not.toMatch(/inclination|plane crossing|azimuth/i);
  });
});

/**
 * Item 4, request flight-ui-11's B18 (the RECOVERY line flipped between two zones once a second during an entry, in
 * the trailer's scenario trailer-entry-dawn, which this tree does not have): the game's own entry (qa-entry), the
 * landing-target panel's name and line read every 15 displayed frames, 60 times; the sequence printed, and how often it changed.
 */
test.describe('item 4: the recovery line in an entry', () => {
  test.use({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
  test('B18: the recovery line read through an entry (qa-entry)', async ({ page }) => {
    await openPage(page, '/?scenario=qa-entry&view=chase&governor=off', { timeoutMs: 240_000 });
    await assertDiscreteGpu(page);
    await page.waitForFunction(() => window.__app!.viewMode() === 'chase', undefined, { polling: 100, timeout: 120_000 });
    const seen: string[] = [];
    for (let i = 0; i < 60; i++) {
      seen.push(await page.evaluate(() => {
        const lt = document.querySelector('.hud:not(.hud-warm) .lt') as HTMLElement | null;
        const name = (lt?.querySelector('.ptitle .pname') as HTMLElement | null)?.innerText ?? '';
        const line = (lt?.querySelector('.ltline') as HTMLElement | null)?.innerText ?? '';
        return `${window.__test!.state()!.ut.toFixed(1)} ${name} | ${line}`.replace(/\s+/g, ' ');
      }));
      await page.evaluate(() => window.__test!.waitFrames(15));
    }
    const names = seen.map((x) => x.split(' | ')[0]!.split(' ').slice(1).join(' '));
    const changes = names.filter((n, i) => i > 0 && n !== names[i - 1]).length;
    console.log(`[hud-lines] B18 on qa-entry: ${changes} change(s) of the zone in ${seen.length} readings over 15 s; zones seen: ${[...new Set(names)].join(' / ')}`);
    for (const x of seen.filter((_, i) => i % 4 === 0)) console.log(`[hud-lines]   ${x}`);
  });
});

test('item 1: the free area the HUD states, at 1280 x 720, 2560 x 1440 and a UI scale of 1.5', async () => {
  const browser = await chromium.launch({ channel: process.env.E2E_CHANNEL ?? 'chrome', headless: !process.env.E2E_HEADED, args: chromeArgs() });
  const out: Record<string, unknown> = {};
  try {
    for (const [w, h, scale] of [[1280, 720, 1], [2560, 1440, 1], [1280, 720, 1.5]] as const) {
      const context = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: scale });
      const page = await context.newPage();
      await open(page, '/labs/flight-ui/?scene=chutes&view=chase');
      const m = await page.evaluate(() => {
        const a = window.__flightUi!.freeArea();
        const rect = (sel: string): DOMRect | null => (document.querySelector(sel) as HTMLElement | null)?.getBoundingClientRect() ?? null;
        return { a, alt: rect('.hud:not(.hud-warm) .alt'), bottom: rect('.hud:not(.hud-warm) .bottom'), lcol: rect('.hud:not(.hud-warm) .lcol'), rcol: rect('.hud:not(.hud-warm) .rcol') };
      });
      const key = `${w}x${h}@${scale}`;
      out[key] = m.a;
      // (Item 3's warm copies at this size: what of them has no part in their frame.)
      await page.waitForFunction(() => window.__flightUi!.hudWarm().state === 'done', undefined, { timeout: 60_000 });
      const warm = await page.evaluate(() => window.__flightUi!.hudWarm());
      console.log(`[hud-lines] warm copies at ${key}: ${warm.outside} box(es) with no part in the frame${warm.outsideWhat.length ? `: ${warm.outsideWhat.join(' | ')}` : ''}`);
      await saveScreenshot(page, SHOTS, `free-area-${w}x${h}-scale${scale}`);
      expect(m.a, key).not.toBeNull();
      const a = m.a!;
      console.log(`[hud-lines] free area ${key}: x ${a.x0.toFixed(1)}..${a.x1.toFixed(1)} of ${a.width}, y ${a.y0.toFixed(1)}..${a.y1.toFixed(1)} of ${a.height} (shares: x ${(a.x0 / a.width).toFixed(4)}..${(a.x1 / a.width).toFixed(4)}, y ${(a.y0 / a.height).toFixed(4)}..${(a.y1 / a.height).toFixed(4)})`);
      expect(a.y0, `${key}: below the altimeter plate`).toBeGreaterThanOrEqual(m.alt!.bottom - 0.5);
      expect(a.y1, `${key}: above the bottom housing`).toBeLessThanOrEqual(m.bottom!.top + 0.5);
      expect(a.x0, `${key}: right of the left column`).toBeGreaterThanOrEqual(m.lcol!.right - 0.5);
      expect(a.x1, `${key}: left of the right column`).toBeLessThanOrEqual(m.rcol!.left + 0.5);
      await context.close();
    }
  } finally {
    await browser.close();
  }
  fs.mkdirSync(path.resolve('out', 'screens', SHOTS), { recursive: true });
  fs.writeFileSync(path.resolve('out', 'screens', SHOTS, 'free-area.json'), JSON.stringify(out, null, 2));
});
