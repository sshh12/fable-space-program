/**
 * THE CRAFT SCREEN NEVER OFFERS WHAT IS NOT THERE (menu-round, item 3; the lead's finding of 2026-12-08:
 * out/screens/app-integration-1/legs-fl1-production-1-craft.png - "Choose a craft" a moment after it opened on the
 * production page, the planet from orbit, no craft, and TAKE APART [X], TURN [J], ZOOM [I] and the stages' card
 * offered). In the shell's lab with a host that delays the craft (`&herodelay=<s>`: the home pad stands empty and
 * the host says the craft's parts are arriving, as pieces): BEFORE the arrival the stage's strip says what is
 * arriving and how far (a share that never goes back), the keys and the STAGES card of the craft are not offered and
 * X takes nothing apart, a screen reader is told once (a polite status); choosing goes on to the pad without waiting.
 * AFTER it the keys and the card are there and X takes the craft apart. The frames on either side of the arrival
 * are taken: the change is the HOST'S (the lab's host draws the craft whole in one frame, as the app's does:
 * src/app/menu.ts `displayCraft`), and the cross-fade it should be is the request's.
 *
 * No time is asserted (class gpu-shared):
 *   node tools/dev/heavy.mjs --class=gpu-shared -- npx playwright test tests/browser/menu/heroArrival.spec.ts --project=functional
 * Pictures: out/screens/shell-menu/arrival-*.png (looked at).
 */
import type { Page } from '@playwright/test';
import { expect, expectNoErrors, saveScreenshot, test } from '../harness';
import { openLab, press, settle, textContrast, waitState } from './menuPage';

test.setTimeout(10 * 60_000);

// (Long enough for the line's contrast to be measured and for several shares to be read before the craft comes.)
const DELAY_S = 20;

/** What the craft screen offers now: the prompt bar's words, the strip's cells and focus ids, the arrival line and the polite status. */
const offered = (page: Page) =>
  page.evaluate(() => {
    const strip = document.querySelector<HTMLElement>('[data-testid="stage-strip"]');
    const line = document.querySelector<HTMLElement>('[data-testid="hero-arrival"]');
    return {
      prompts: Array.from(document.querySelectorAll<HTMLElement>('.sh-prompts .sh-prompt')).map((e) => e.innerText.replace(/\s+/g, ' ').trim()),
      // The cells shown (a hidden card is not offered; an inert cell is not a control).
      cells: strip ? Array.from(strip.children as HTMLCollectionOf<HTMLElement>).filter((c) => !c.hidden).map((c) => `${c.dataset['focus'] ?? c.dataset['testid'] ?? c.className}${c.inert ? ' (inert)' : ''}`) : [],
      line: line && line.isConnected ? line.innerText.replace(/\s+/g, ' ').trim() : null,
      status: document.querySelector<HTMLElement>('[data-testid="hero-arrival-status"]')?.textContent ?? null,
      hero: window.__shell!.hero(),
    };
  });

test('the craft screen while its craft arrives: the stage says what is arriving and how far, no key or card of the craft until it is drawn, a polite status once; then the keys, and X takes it apart', async ({ page, pageLog }) => {
  await openLab(page, `&herodelay=${DELAY_S}&queue=free`);
  // Every text the polite status is given, from here on (it must be given once an arrival).
  await page.evaluate(() => {
    const status = document.querySelector<HTMLElement>('[data-testid="hero-arrival-status"]')!;
    const said: string[] = [];
    (window as unknown as { __said: string[] }).__said = said;
    new MutationObserver(() => {
      const t = status.textContent ?? '';
      if (t !== '') said.push(t);
    }).observe(status, { childList: true, characterData: true, subtree: true });
  });
  await press(page, 'Enter', 'hub/play');
  await press(page, 'Enter', 'deploy/vehicle');
  await page.waitForFunction(() => window.__shell!.hero().gliding === false && window.__shell!.hero().held, undefined, { timeout: 60_000 });
  await settle(page, 20);

  const before = await offered(page);
  console.log(`arrival: before - craft ${before.hero.shown} held ${before.hero.held}; prompts ${JSON.stringify(before.prompts)}; strip ${JSON.stringify(before.cells)}; line "${before.line}"; status "${before.status}"`);
  expect(before.hero.held, 'the lab holds the craft back').toBe(true);
  expect(before.line, 'the stage says what is arriving').toMatch(/^ARRIVING AZIMUTH 1 \/ PATHFINDER( \d+ %)?$/i);
  expect(before.status).toBe('Azimuth 1 / Pathfinder is on its way.');
  expect(before.cells[0], "the arrival line takes the STAGES card's place in the strip").toBe('hero-arrival');
  expect(before.cells, 'no STAGES card and no switch').not.toContain('stages-apart');
  expect(before.cells.slice(1).every((c) => c.endsWith('(inert)')), 'the burn cells draw nothing apart').toBe(true);
  // (The prompt bar's words are drawn in capitals: compared without case.)
  const promptsBefore = before.prompts.join(' | ').toLowerCase();
  for (const k of ['take apart', 'turn', 'zoom']) expect(promptsBefore, `no ${k} offered`).not.toContain(k);
  expect(promptsBefore).toContain('choose');
  await saveScreenshot(page, 'shell-menu', 'arrival-1-before');
  // The line is read as every text of the menu is (legibility.spec's measure: 4.5:1 over what is behind it).
  const line = (await textContrast(page, { save: 'backdrop-arrival-before' })).filter((t) => /arriving|pathfinder|%/i.test(t.text) && !t.disabled);
  console.log(`arrival: the line's contrast ${JSON.stringify(line.map((t) => [t.text, Number(t.p2.toFixed(2))]))}`);
  expect(line.length, 'the line was measured').toBeGreaterThan(0);
  for (const t of line) expect(t.p2, `"${t.text}" over its backdrop`).toBeGreaterThanOrEqual(4.5);
  // X takes nothing apart while nothing is drawn.
  await page.keyboard.press('KeyX');
  await settle(page, 30);
  expect((await offered(page)).hero.explode, 'X took nothing apart').toBe(0);

  // The share never goes back while it arrives; the frame just before the arrival is taken.
  const shares: number[] = [];
  for (;;) {
    const o = await offered(page);
    if (!o.hero.held) break;
    const pct = /(\d+) %/.exec(o.line ?? '');
    if (pct) shares.push(Number(pct[1]));
    if (o.hero.heldFor < 0.8) break;
    await settle(page, 10);
  }
  await saveScreenshot(page, 'shell-menu', 'arrival-2-last-before');
  console.log(`arrival: the shares shown ${shares.join(', ')}`);
  expect(shares.length, 'the share was shown').toBeGreaterThan(3);
  for (let i = 1; i < shares.length; i++) expect(shares[i]!, 'the share never goes back').toBeGreaterThanOrEqual(shares[i - 1]!);
  expect(Math.max(...shares), 'never 100 % before the craft is drawn').toBeLessThan(100);

  // The arrival: the first frames after it, then the keys.
  await page.waitForFunction(() => !window.__shell!.hero().held, undefined, { timeout: (DELAY_S + 30) * 1000 });
  await saveScreenshot(page, 'shell-menu', 'arrival-3-first-after');
  await page.waitForFunction(() => Array.from(document.querySelectorAll<HTMLElement>('.sh-prompts .sh-prompt')).some((e) => /Take apart/i.test(e.innerText)), undefined, { timeout: 5_000 });
  await settle(page, 20);
  const after = await offered(page);
  console.log(`arrival: after - prompts ${JSON.stringify(after.prompts)}; strip ${JSON.stringify(after.cells)}; line ${JSON.stringify(after.line)}; status "${after.status}"`);
  expect(after.line, 'the line is gone').toBeNull();
  expect(after.cells[0]).toBe('stages-apart');
  expect(after.cells.some((c) => c.endsWith('(inert)')), 'every cell a control again').toBe(false);
  for (const k of ['take apart', 'turn', 'zoom']) expect(after.prompts.join(' | ').toLowerCase()).toContain(k);
  await saveScreenshot(page, 'shell-menu', 'arrival-4-after');
  await page.keyboard.press('KeyX');
  await page.waitForFunction(() => window.__shell!.hero().explode === 1, undefined, { timeout: 15_000 });
  await settle(page, 20);
  await saveScreenshot(page, 'shell-menu', 'arrival-5-apart');
  const said = await page.evaluate(() => (window as unknown as { __said: string[] }).__said);
  console.log(`arrival: the polite status was given ${JSON.stringify(said)}`);
  expect(said, 'a screen reader is told once').toEqual(['Azimuth 1 / Pathfinder is on its way.']);

  // Choosing goes on while another craft arrives: the next craft is arriving, and Enter goes on to the pad at once.
  await page.keyboard.press('KeyX');
  await press(page, 'ArrowDown');
  await page.waitForFunction(() => window.__shell!.hero().held, undefined, { timeout: 10_000 });
  await settle(page, 10);
  const next = await offered(page);
  console.log(`arrival: the next craft ${next.hero.shown} - line "${next.line}"; prompts ${JSON.stringify(next.prompts)}`);
  expect(next.line ?? '').toMatch(/^ARRIVING /i);
  await saveScreenshot(page, 'shell-menu', 'arrival-6-next-craft');
  await press(page, 'Enter');
  await waitState(page, 'deploy/pad', 10_000);
  expect((await offered(page)).hero.held, 'the pad screen came while the craft was still arriving').toBe(true);
  await expectNoErrors(page, pageLog);
});
