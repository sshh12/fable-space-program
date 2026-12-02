/**
 * The flows the review of 2026-11-24 found broken (docs/qa/v2/shell-menu.review-1.md, Part B), each as the
 * browser test that would have caught it, over stores that TICK:
 *   blocker 1  the recovery code cannot be left by any key, tab or the browser's Back until it is confirmed;
 *   blocker 2  Abandon asks first and states the rule's effect; Rename has a real field; failures are shown;
 *   blocker 3  a waiting launch request follows the player as a chip, its seat leads to the pad through the
 *              "Your pad is ready" card, Practice while it waits asks first, and a request withdrawn in a held
 *              transit never answers the next launch;
 *   finding 6  the host ends a flight and the menu explains it; a refused resume is explained;
 *   finding 7  an unreachable universe closes the live flow, shows no stale number, and the banner's key acts;
 *   finding 8  live stores patch the text in place: no rebuild at rest, and a slow click is not lost;
 *   finding 11 a row that cannot act still takes the focus and shows its reason.
 *
 *   node tools/dev/heavy.mjs --class=gpu -- npx playwright test tests/browser/menu/flows.spec.ts --project=functional
 */
import { expect, expectNoErrors, test } from '../harness';
import { clipped, heroSettled, hooks, openLab, press, settle, shot, waitFocus, waitMain, waitModal, waitState } from './menuPage';

test.setTimeout(15 * 60_000);

const toBriefing = async (page: Parameters<typeof openLab>[0]): Promise<void> => {
  await press(page, 'Enter', 'hub/play');
  await press(page, 'Enter', 'deploy/vehicle', 'vehicle-*');
  await press(page, 'Enter', 'deploy/pad', 'pad-*');
  await press(page, 'Enter', 'deploy/briefing');
};

test('blocker 1: the recovery code cannot be left by a key, a tab or Back, and is gone from the page once confirmed', async ({ page, pageLog }) => {
  await openLab(page, '&queue=free&identity=new');
  await press(page, 'Enter', 'hub/play', 'launch');
  await press(page, 'Enter', 'hub/play/identity', 'callsign');
  // No tab bar on the identity screen: nothing to click away by.
  expect(await page.locator('.sh-topbar [data-focus^="tab-"]').count()).toBe(0);
  await page.keyboard.type('kestrel-41');
  await expect(page.locator('[data-testid="callsign-verdict"]')).toContainText('is taken');
  await expect(page.locator('[data-testid="callsign-verdict"] [data-suggestion]').first()).toHaveText('KESTREL-41-2');
  await page.keyboard.press('Enter');
  expect((await hooks(page)).state).toBe('hub/play/identity');
  await page.locator('[data-focus="callsign"]').fill('a!');
  await expect(page.locator('[data-testid="callsign-verdict"]')).toContainText('A callsign is');
  // F, R, Q, E, W and Space TYPE in the field (the bar states no key that would not act).
  await page.locator('[data-focus="callsign"]').fill('');
  await page.keyboard.type('freq-we');
  expect(await page.locator('[data-focus="callsign"]').inputValue()).toBe('freq-we');
  await page.locator('[data-focus="callsign"]').fill('');
  await page.keyboard.type('heron-9');
  await expect(page.locator('[data-testid="callsign-verdict"]')).toContainText('HERON-9 is free');
  await shot(page, 'identity-callsign-1280');
  expect(await clipped(page)).toEqual([]);
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => document.querySelector('[data-testid="recovery-code"]') !== null, undefined, { timeout: 30_000 });
  await waitFocus(page, 'recovery-saved');
  expect((await hooks(page)).lock).toBe('identity');
  const code = (await page.locator('[data-testid="recovery-code"]').textContent())!;
  expect(code).toMatch(/^([2-9A-HJ-NP-Z]{4}-){4}[2-9A-HJ-NP-Z]{4}$/);
  await shot(page, 'identity-recovery-1280');
  expect(await clipped(page)).toEqual([]);
  // Every way out the review found, and the others: none leaves the card, and the code stays.
  for (const key of ['Escape', 'Backspace', 'KeyQ', 'KeyE', 'KeyF', 'KeyR', 'Delete', 'Tab']) await page.keyboard.press(key);
  await page.goBack();
  await settle(page, 10);
  const sent = await page.evaluate(() => [{ type: 'tab', tab: 'credits' }, { type: 'back' }, { type: 'overlay', overlay: null }, { type: 'launch' }].map((e) => window.__shell!.shell.machine.send(e)));
  expect(sent).toEqual([false, false, false, false]);
  expect((await hooks(page)).state).toBe('hub/play/identity');
  await expect(page.locator('[data-testid="recovery-code"]')).toHaveText(code);
  // The explicit confirmation is the only way on; after it the code is nowhere in the page.
  await page.locator('[data-focus="recovery-saved"]').focus();
  await press(page, 'Enter', 'deploy/vehicle', 'vehicle-*');
  expect((await hooks(page)).lock).toBeNull();
  expect(await page.evaluate((c) => document.documentElement.innerHTML.includes(c), code)).toBe(false);
  await expect(page.locator('.sh-who')).toContainText('HERON-9');
  await expectNoErrors(page, pageLog);
});

test('blocker 2 and finding 11: Abandon asks first and states the rule; Rename has a field; a failure is shown; every row takes the focus', async ({ page, pageLog }) => {
  await openLab(page, '&queue=free');
  await press(page, 'Enter', 'hub/play', 'launch');
  await press(page, 'KeyE', 'hub/hangar');
  await press(page, 'KeyE', 'hub/ships', 'ship-ship-1');
  // Down the list by key: the third ship is flown elsewhere and cannot be resumed, and still takes the focus with its reason.
  await press(page, 'ArrowDown', undefined, 'ship-ship-2');
  await press(page, 'ArrowDown', undefined, 'ship-ship-3');
  await expect(page.locator('[data-testid="ship-detail"]')).toContainText('another tab or device');
  await expect(page.locator('.sh-prompts')).not.toContainText('Resume');
  await shot(page, 'hub-ships-flown-elsewhere-1280');
  await press(page, 'ArrowUp', undefined, 'ship-ship-2');
  await press(page, 'ArrowUp', undefined, 'ship-ship-1');
  await shot(page, 'hub-ships-1280');
  const count = (): Promise<number> => page.evaluate(() => window.__shell!.fixture.stores.ships.get().length);
  const n = await count();
  // Delete does NOT abandon: it asks, and says what the rule does.
  await page.keyboard.press('Delete');
  await waitModal(page, 'abandon');
  expect(await count()).toBe(n);
  await expect(page.locator('[data-testid="modal-abandon"]')).toContainText('unowned');
  await expect(page.locator('[data-testid="modal-abandon"]')).toContainText(/removed 2\sdays later/);
  await expect(page.locator('[data-testid="modal-abandon"]')).toContainText('Nobody can take it back');
  await shot(page, 'modal-abandon-1280');
  // Under the card no menu key reaches the screen.
  for (const key of ['KeyE', 'KeyQ', 'KeyR']) await page.keyboard.press(key);
  expect((await hooks(page)).state).toBe('hub/ships');
  await page.keyboard.press('Escape');
  await waitModal(page, null);
  expect(await count()).toBe(n);
  // A refused command is shown in the card, and the ship stays.
  await page.evaluate(() => window.__shell!.fixture.failNextCommand('The universe is saving. Try again in a moment.'));
  await page.keyboard.press('Delete');
  await waitModal(page, 'abandon');
  await page.keyboard.press('Enter');
  await expect(page.locator('[data-testid="modal-abandon"] .sh-error')).toContainText('The universe is saving');
  expect(await count()).toBe(n);
  await page.keyboard.press('Enter');
  await waitModal(page, null);
  expect(await count()).toBe(n - 1);
  await expect(page.locator('.sh-status')).toContainText('is abandoned');
  // Rename: a real field with the name in it; the new name is sent and shown.
  await waitFocus(page, 'ship-ship-2');
  await page.keyboard.press('KeyR');
  await waitModal(page, 'rename');
  const field = page.locator('[data-focus="modal-field"]');
  await expect(field).toHaveValue('Lander A');
  await shot(page, 'modal-rename-1280');
  await field.fill('Lander of the Sea of Rains');
  await page.keyboard.press('Enter');
  await waitModal(page, null);
  await expect(page.locator('[data-focus="ship-ship-2"]')).toContainText('Lander of the Sea of Rains');
  expect(await page.evaluate(() => window.__shell!.fixture.stores.ships.get().map((s) => s.name))).toContain('Lander of the Sea of Rains');
  await expectNoErrors(page, pageLog);
});

test('blocker 3: a waiting request follows the player as a chip; its seat leads to the pad through the ready card', async ({ page, pageLog }) => {
  await openLab(page, '&queue=full');
  await toBriefing(page);
  await expect(page.locator('[data-testid="class-outlook"]')).toHaveCount(0);
  await heroSettled(page);
  await press(page, 'Enter');
  // The class is full: the camera rises back and the briefing's primary action IS the queue.
  await waitState(page, 'deploy/briefing');
  await page.waitForFunction(() => window.__shell!.hooks().spawn === 'queued');
  const queue = page.locator('[data-testid="launch-queue"]');
  await expect(queue).toContainText('in line');
  await expect(queue).toContainText('it can grow as well as shrink');
  await expect(queue).toContainText('Launch Complex');
  await expect(page.locator('[data-focus="launch-commit"]')).toHaveCount(0);
  await expect(page.locator('.sh-prompts')).not.toContainText('Launch');
  await expect(page.locator('.sh-prompts')).toContainText('Leave the queue');
  expect((await hooks(page)).chip).toBe(false);
  await shot(page, 'launch-queue-1280');
  expect(await clipped(page)).toEqual([]);
  // The link drops: the place is the last one known, and says so; Leave is still in view.
  await page.evaluate(() => window.__shell!.fixture.setLink('reconnecting', 'The server is not answering.'));
  await expect(queue).toContainText('last place we know');
  await expect(page.locator('.sh-who')).not.toContainText('ms');
  await expect(page.locator('.sh-who')).not.toContainText('online');
  await expect(page.locator('[data-focus="leave-queue"]')).toBeInViewport({ ratio: 1 });
  await shot(page, 'launch-queue-reconnecting-1280');
  expect(await clipped(page)).toEqual([]);
  await page.evaluate(() => window.__shell!.fixture.setLink('online'));
  // Back three times: the request is NOT orphaned. It follows as a chip that names it, with the way out.
  await press(page, 'Escape', 'deploy/pad');
  await page.waitForFunction(() => window.__shell!.hooks().chip === true);
  const chip = page.locator('[data-testid="request-chip"]');
  await expect(chip).toContainText('in line');
  await expect(chip).toContainText('Launch Complex');
  await shot(page, 'request-chip-pad-1280');
  await press(page, 'Escape', 'deploy/vehicle');
  await press(page, 'Escape', 'hub/play');
  await expect(chip).toBeVisible();
  await press(page, 'KeyE', 'hub/hangar');
  await press(page, 'KeyE', 'hub/ships');
  await press(page, 'KeyE', 'hub/universe');
  await expect(chip).toBeVisible();
  await shot(page, 'request-chip-universe-1280');
  expect(await clipped(page)).toEqual([]);
  expect((await hooks(page)).spawn).toBe('queued');
  // The seat arrives while the player reads the rules: the ready card takes the primary action.
  await page.evaluate(() => window.__shell!.fixture.advance(120));
  await waitModal(page, 'padReady');
  await expect(page.locator('[data-testid="modal-padReady"]')).toContainText('Your pad is ready');
  await expect(page.locator('[data-testid="modal-padReady"]')).toContainText('held for you for about');
  await shot(page, 'modal-pad-ready-1280');
  // The card holds the menu: no tab leaves it.
  await page.keyboard.press('KeyE');
  await page.keyboard.press('Escape');
  expect((await hooks(page)).state).toBe('hub/universe');
  await press(page, 'Enter', 'transit');
  await waitMain(page, 'flight');
  const flown = (await page.evaluate(() => window.__shell!.lastTransit()))!;
  expect(await page.evaluate(() => window.__shell!.fixture.requests.map((r) => r.pad))).toEqual([flown.pad]);
  await expectNoErrors(page, pageLog);
});

test('blocker 3: leaving the queue says so; Practice while a request waits asks first, and the pad that is given up is released', async ({ page, pageLog }) => {
  await openLab(page, '&queue=full');
  await toBriefing(page);
  await press(page, 'Enter');
  await page.waitForFunction(() => window.__shell!.hooks().spawn === 'queued' && window.__shell!.hooks().state === 'deploy/briefing');
  // R leaves the queue: said once, calmly, with Launch back in its place.
  await page.keyboard.press('KeyR');
  await expect(page.locator('[data-testid="spawn-refused"]')).toContainText('You called off this launch');
  await expect(page.locator('[data-focus="launch-commit"]')).toBeVisible();
  expect(await page.evaluate(() => window.__shell!.fixture.stores.launchQueue.get())).toBeNull();
  await shot(page, 'launch-queue-left-1280');
  // Queue again, go back to the hub, and choose Practice: a one-line confirmation names the waiting request.
  await press(page, 'Enter');
  await page.waitForFunction(() => window.__shell!.hooks().spawn === 'queued' && window.__shell!.hooks().state === 'deploy/briefing');
  await press(page, 'Escape', 'deploy/pad');
  await press(page, 'Escape', 'deploy/vehicle');
  await press(page, 'Escape', 'hub/play');
  await page.locator('[data-focus="practice"]').hover();
  await waitFocus(page, 'practice');
  await page.keyboard.press('Enter');
  await waitModal(page, 'practiceLeavesRequest');
  await expect(page.locator('[data-testid="modal-practiceLeavesRequest"]')).toContainText('Launch Complex');
  await expect(page.locator('[data-testid="modal-practiceLeavesRequest"]')).toContainText('in line');
  await shot(page, 'modal-practice-leaves-request-1280');
  // Keep my place: nothing changes.
  await page.keyboard.press('Escape');
  await waitModal(page, null);
  expect((await hooks(page)).spawn).toBe('queued');
  expect((await hooks(page)).practice).toBe(false);
  // Give it up: the request is withdrawn FIRST, then Practice begins.
  await page.keyboard.press('Enter');
  await waitModal(page, 'practiceLeavesRequest');
  await page.keyboard.press('Enter');
  await waitState(page, 'deploy/vehicle');
  expect((await hooks(page)).practice).toBe(true);
  expect(await page.evaluate(() => window.__shell!.fixture.stores.launchQueue.get())).toBeNull();
  await expect(page.locator('[data-testid="request-chip"]')).toHaveCount(0);
  await expectNoErrors(page, pageLog);
});

test('blocker 3: a seat that is not taken is held for the reservation hold; then the pad goes to the next launch, and it is said once', async ({ page, pageLog }) => {
  await openLab(page, '&queue=full');
  await toBriefing(page);
  await press(page, 'Enter');
  await page.waitForFunction(() => window.__shell!.hooks().spawn === 'queued' && window.__shell!.hooks().state === 'deploy/briefing');
  await press(page, 'Escape', 'deploy/pad');
  await press(page, 'Escape', 'deploy/vehicle');
  await press(page, 'Escape', 'hub/play');
  await page.evaluate(() => window.__shell!.fixture.advance(120));
  await waitModal(page, 'padReady');
  const card = page.locator('[data-testid="modal-padReady"]');
  // The hold is the rules' RESERVATION hold, counted from the seat (lead decision of 2026-11-30), not the longest stay.
  const rules = await page.evaluate(() => ({ pads: { reservationHold: window.__shell!.fixture.stores.rules.get().pads.reservationHold, maxStay: window.__shell!.fixture.stores.rules.get().pads.maxStay } }));
  expect(rules.pads.reservationHold).not.toBe(rules.pads.maxStay);
  await expect(card).toContainText(/held for you for about [\d.,\s]+(s|min) more/);
  // The hold ends at the directory: it rolls the craft back and tells the session. The card goes and says so, once.
  await page.evaluate((hold) => window.__shell!.fixture.advance(hold + 1), rules.pads.reservationHold);
  await waitModal(page, 'padLapsed');
  const lapsed = page.locator('[data-testid="modal-padLapsed"]');
  await expect(lapsed).toContainText('The pad went to the next launch');
  await expect(lapsed).toContainText('Nobody came');
  await expect(lapsed).toContainText('Nothing is lost');
  await expect(lapsed).toContainText('Launch Complex');
  await shot(page, 'modal-pad-lapsed-1280');
  expect((await hooks(page)).spawn).toBe('idle');
  await page.keyboard.press('Enter');
  await waitModal(page, null);
  expect((await hooks(page)).state).toBe('hub/play');
  const again = async (): Promise<void> => {
    await page.locator('[data-focus="launch"]').hover();
    await waitFocus(page, 'launch');
    await press(page, 'Enter', 'deploy/vehicle', 'vehicle-*');
    await press(page, 'Enter', 'deploy/pad', 'pad-*');
    await press(page, 'Enter', 'deploy/briefing');
    await press(page, 'Enter');
    await page.waitForFunction(() => window.__shell!.hooks().spawn === 'queued' && window.__shell!.hooks().state === 'deploy/briefing');
    await press(page, 'Escape', 'deploy/pad');
    await page.evaluate(() => window.__shell!.fixture.advance(120));
    await waitModal(page, 'padReady');
  };
  // The menu's own count of the hold runs out before the directory's word arrives: the same card, and the word that follows is not said twice.
  await again();
  await page.evaluate((hold) => window.__shell!.shell.update(hold - 5), rules.pads.reservationHold);
  expect((await hooks(page)).modal).toBe('padReady');
  await page.evaluate(() => window.__shell!.shell.update(10));
  await waitModal(page, 'padLapsed');
  await page.keyboard.press('Enter');
  await waitModal(page, null);
  await page.evaluate((hold) => window.__shell!.fixture.advance(hold + 1), rules.pads.reservationHold);
  await settle(page, 20);
  expect((await hooks(page)).modal).toBeNull();
  // Seated once more: Delete gives the pad up at once, and nothing is rolled back later.
  await press(page, 'Escape', 'deploy/vehicle');
  await press(page, 'Escape', 'hub/play');
  await again();
  await page.keyboard.press('Delete');
  await waitModal(page, null);
  await expect(page.locator('.sh-status')).toContainText('You gave up the pad');
  expect((await hooks(page)).spawn).toBe('idle');
  await page.evaluate((hold) => window.__shell!.fixture.advance(hold + 1), rules.pads.reservationHold);
  await settle(page, 20);
  expect((await hooks(page)).modal).toBeNull();
  await expectNoErrors(page, pageLog);
});

test('blocker 3c: a request withdrawn in a held transit never answers the next launch', async ({ page, pageLog }) => {
  await openLab(page, '&queue=free&ack=600');
  await toBriefing(page);
  await heroSettled(page);
  const first = await page.evaluate(() => window.__shell!.hero());
  await press(page, 'Enter', 'transit');
  await page.waitForFunction(() => window.__shell!.transit()?.holding === true, undefined, { timeout: 60_000 });
  // After the hold has lasted, the way back is offered; Esc takes it and WITHDRAWS the request.
  await expect(page.locator('.sh-prompts')).toContainText('Back to the menu', { timeout: 60_000 });
  await press(page, 'Escape', 'deploy/pad');
  await expect(page.locator('[data-testid="spawn-refused"]')).toContainText('You called off this launch');
  expect((await hooks(page)).spawn).toBe('refused');
  // Another pad, answered at once: the flight goes to THAT pad on its own request.
  await page.evaluate(() => window.__shell!.fixture.setAckDelay(0));
  const other = await page.locator('[data-focus^="pad-"]').evaluateAll((rows, taken) => rows.map((r) => (r as HTMLElement).dataset['focus']!).find((id) => !id.endsWith(`-${taken}`)) ?? null, first.padId);
  expect(other).not.toBeNull();
  await page.locator(`[data-focus="${other}"]`).click();
  await waitState(page, 'deploy/briefing');
  await press(page, 'Enter', 'transit');
  await waitMain(page, 'flight');
  const flown = (await page.evaluate(() => window.__shell!.lastTransit()))!;
  expect(other!.endsWith(`-${flown.pad}`)).toBe(true);
  expect(flown.pad).not.toBe(first.padId);
  expect(await page.evaluate(() => window.__shell!.fixture.requests.length)).toBe(2);
  await expectNoErrors(page, pageLog);
});

test('finding 6: the host ends a flight and the menu explains it with the rule; a refused resume is explained', async ({ page, pageLog }) => {
  await openLab(page, '&queue=free');
  await toBriefing(page);
  await press(page, 'Enter', 'transit');
  await waitMain(page, 'flight');
  // The longest stay on the pad passed: the server rolled the craft back. The player did not leave.
  await page.evaluate(() => window.__shell!.endFlight('rolledBack'));
  await waitState(page, 'leaving');
  await waitState(page, 'hub/play');
  await waitModal(page, 'flightEnded');
  const card = page.locator('[data-testid="modal-flightEnded"]');
  await expect(card).toContainText('Back in the hangar');
  await expect(card).toContainText('5 min');
  await expect(card).toContainText('Nothing is lost');
  await shot(page, 'modal-flight-ended-rolled-back-1280');
  await page.keyboard.press('Enter');
  await waitModal(page, null);
  // From the flight menu too, with the server's own words.
  await toBriefingFromHub(page);
  await press(page, 'Enter', 'transit');
  await waitMain(page, 'flight');
  await press(page, 'Escape', 'flightMenu');
  await page.evaluate(() => window.__shell!.endFlight('takenOver', 'Attached from Chrome on another device.'));
  await waitState(page, 'hub/play');
  await waitModal(page, 'flightEnded');
  await expect(card).toContainText('Flown from somewhere else');
  await expect(card).toContainText('Attached from Chrome on another device.');
  await page.keyboard.press('Enter');
  await waitModal(page, null);
  // A resume this page cannot fly is refused, and the reason is shown where the player is.
  await press(page, 'KeyE', 'hub/hangar');
  await press(page, 'KeyE', 'hub/ships', 'ship-ship-1');
  await press(page, 'Enter', 'transit');
  await waitState(page, 'hub/ships');
  await waitModal(page, 'flightEnded');
  await expect(card).toContainText('This ship cannot be resumed now');
  await shot(page, 'modal-resume-refused-1280');
  await page.keyboard.press('Enter');
  await waitModal(page, null);
  await expectNoErrors(page, pageLog);
});

const toBriefingFromHub = async (page: Parameters<typeof openLab>[0]): Promise<void> => {
  await press(page, 'Enter', 'deploy/vehicle', 'vehicle-*');
  await press(page, 'Enter', 'deploy/pad', 'pad-*');
  await press(page, 'Enter', 'deploy/briefing');
};

test('finding 7: an unreachable universe closes the live flow, shows no stale number, and the banner\'s key does what it says', async ({ page, pageLog }) => {
  await openLab(page, '&queue=free&link=offline');
  // No head count on the title either.
  await expect(page.locator('.sh-title-who')).toBeHidden();
  await press(page, 'Enter', 'hub/play', 'practice');
  await expect(page.locator('[data-testid="link-banner"]')).toContainText('cannot be reached');
  await expect(page.locator('[data-focus="launch"]')).toHaveAttribute('aria-disabled', 'true');
  await expect(page.locator('[data-focus="launch"]')).toContainText('cannot be reached');
  await expect(page.locator('.sh-who')).toContainText('Offline');
  await expect(page.locator('.sh-who')).not.toContainText('ms');
  await expect(page.locator('.sh-who')).not.toContainText('online');
  await expect(page.locator('[data-focus^="lobby-"]')).toContainText('Not reachable now');
  await shot(page, 'offline-banner-1280');
  expect(await clipped(page)).toEqual([]);
  // Enter on the closed Launch card launches nothing.
  await page.locator('[data-focus="launch"]').hover();
  await waitFocus(page, 'launch');
  await page.keyboard.press('Enter');
  expect((await hooks(page)).state).toBe('hub/play');
  // The banner states F: F is Practice.
  await expect(page.locator('[data-focus="banner-practice"] .sh-key')).toHaveText('F');
  await press(page, 'KeyF', 'deploy/vehicle', 'vehicle-*');
  expect((await hooks(page)).practice).toBe(true);
  await press(page, 'Enter', 'deploy/pad');
  await press(page, 'Enter', 'deploy/briefing', 'launch-commit');
  await press(page, 'Enter', 'transit');
  await waitMain(page, 'flight');
  expect(await page.evaluate(() => ({ lobby: window.__shell!.fixture.requests.length, practice: window.__shell!.practice.requests.length }))).toEqual({ lobby: 0, practice: 1 });
  await expectNoErrors(page, pageLog);
});

test('finding 7: the link drops on the briefing: Launch closes with its reason and opens again when the link is back', async ({ page, pageLog }) => {
  await openLab(page, '&queue=free');
  await toBriefing(page);
  await expect(page.locator('[data-focus="launch-commit"]')).not.toHaveAttribute('aria-disabled', 'true');
  await page.evaluate(() => window.__shell!.fixture.setLink('reconnecting', 'The server is not answering.'));
  await expect(page.locator('[data-focus="launch-commit"]')).toHaveAttribute('aria-disabled', 'true');
  await expect(page.locator('[data-focus="launch-commit"]')).toContainText('Reconnecting');
  await page.keyboard.press('Enter');
  expect((await hooks(page)).state).toBe('deploy/briefing');
  expect(await page.evaluate(() => window.__shell!.fixture.requests.length)).toBe(0);
  await shot(page, 'briefing-reconnecting-1280');
  await page.evaluate(() => window.__shell!.fixture.setLink('online'));
  await expect(page.locator('[data-focus="launch-commit"]')).not.toHaveAttribute('aria-disabled', 'true');
  await expectNoErrors(page, pageLog);
});

test('finding 8: live stores patch the text in place (no rebuild at rest), and a slow click is not lost', async ({ page, pageLog }) => {
  await openLab(page, '&queue=busy');
  await press(page, 'Enter', 'hub/play');
  await press(page, 'Enter', 'deploy/vehicle', 'vehicle-*');
  await press(page, 'Enter', 'deploy/pad', 'pad-*');
  await heroSettled(page);
  const online = (): Promise<string | null> => page.evaluate(() => document.querySelector('.sh-who .sh-num')?.textContent ?? null);
  const before = await hooks(page);
  const row = await page.evaluate(() => document.querySelector('[data-focus^="pad-"]'));
  expect(row).not.toBeNull();
  const first = await online();
  // Ten seconds of a live lobby: the head count moves, the pads restate themselves every second.
  await page.waitForFunction((v) => document.querySelector('.sh-who .sh-num')?.textContent !== v, first, { timeout: 30_000 });
  await settle(page, 600);
  const after = await hooks(page);
  expect(after.textRefreshes).toBeGreaterThan(before.textRefreshes + 50);
  expect(after.rebuilds).toBe(before.rebuilds);
  expect(after.screenChanges).toBe(before.screenChanges);
  // The same DOM node is still the row: nothing was replaced under the pointer.
  const focusId = (await hooks(page)).focus!;
  const target = page.locator(`[data-focus="${focusId}"]`);
  const handle = await target.elementHandle();
  await target.hover();
  await page.mouse.down();
  await settle(page, 90);
  expect(await handle!.evaluate((e) => e.isConnected)).toBe(true);
  await page.mouse.up();
  await waitState(page, 'deploy/briefing');
  await expectNoErrors(page, pageLog);
});

test('finding 4: another pad while a request waits asks first, names the waiting request, and is cancel-then-spawn', async ({ page, pageLog }) => {
  await openLab(page, '&queue=full');
  await toBriefing(page);
  await press(page, 'Enter');
  await page.waitForFunction(() => window.__shell!.hooks().spawn === 'queued' && window.__shell!.hooks().state === 'deploy/briefing');
  const waiting = await page.evaluate(() => window.__shell!.fixture.requests[0]!.pad);
  await press(page, 'Escape', 'deploy/pad');
  // Another pad of the site: its briefing shows Launch (this pad is not the one that waits) and the chip beside it.
  const other = await page.locator('[data-focus^="pad-"]').evaluateAll((rows, taken) => rows.map((r) => (r as HTMLElement).dataset['focus']!).find((id) => !id.endsWith(`-${taken}`)) ?? null, waiting);
  expect(other).not.toBeNull();
  await page.locator(`[data-focus="${other}"]`).click();
  await waitState(page, 'deploy/briefing');
  await expect(page.locator('[data-focus="launch-commit"]')).toBeVisible();
  await expect(page.locator('[data-testid="request-chip"]')).toBeVisible();
  await page.locator('[data-focus="launch-commit"]').click();
  await waitModal(page, 'replaceRequest');
  await expect(page.locator('[data-testid="modal-replaceRequest"]')).toContainText('Launch Complex 1');
  await expect(page.locator('[data-testid="modal-replaceRequest"]')).toContainText('in line');
  await shot(page, 'modal-replace-request-1280');
  // Keep my place: nothing is sent, the old request still waits.
  await page.keyboard.press('Escape');
  await waitModal(page, null);
  expect(await page.evaluate(() => window.__shell!.fixture.requests.length)).toBe(1);
  expect((await hooks(page)).spawn).toBe('queued');
  // Give it up: the old request is withdrawn, then the new one is asked for (and waits in its turn: every pad is taken).
  await page.locator('[data-focus="launch-commit"]').click();
  await waitModal(page, 'replaceRequest');
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => window.__shell!.fixture.requests.length === 2 && window.__shell!.hooks().spawn === 'queued' && window.__shell!.hooks().state === 'deploy/briefing', undefined, { timeout: 30_000 });
  const asked = await page.evaluate(() => window.__shell!.fixture.requests.map((r) => r.pad));
  expect(asked[0]).toBe(waiting);
  expect(asked[1]).not.toBe(waiting);
  expect(other!.endsWith(`-${asked[1]}`)).toBe(true);
  await expect(page.locator('[data-testid="launch-queue"]')).toContainText('in line');
  await expect(page.locator('[data-testid="request-chip"]')).toHaveCount(0);
  await expectNoErrors(page, pageLog);
});

test('finding 21: a new screen under a resting pointer does not take the focus from the keys', async ({ page, pageLog }) => {
  await openLab(page, '&queue=free');
  await press(page, 'Enter', 'hub/play', 'launch');
  // The pointer comes to rest on the Launch card; from here on only keys are used.
  await page.locator('[data-focus="launch"]').hover();
  await waitFocus(page, 'launch');
  await press(page, 'Enter', 'deploy/vehicle', 'vehicle-*');
  await settle(page, 30);
  expect((await hooks(page)).focus).toMatch(/^vehicle-/);
  // On the pad screen a site card lies where the pointer rests: the focus stays on the pad the keys chose.
  await press(page, 'Enter', 'deploy/pad', 'pad-*');
  await settle(page, 60);
  expect((await hooks(page)).focus).toMatch(/^pad-/);
  await press(page, 'Enter', 'deploy/briefing', 'launch-commit');
  // The pointer moves again: it takes the focus as before.
  await page.locator('[data-focus="craft-name"]').hover();
  await waitFocus(page, 'craft-name');
  await expectNoErrors(page, pageLog);
});

test('finding 13: a callsign check that fails is made once for that name, never again every tick; another name is checked anew', async ({ page, pageLog }) => {
  await openLab(page, '&queue=free&identity=new');
  await press(page, 'Enter', 'hub/play', 'launch');
  await press(page, 'Enter', 'hub/play/identity', 'callsign');
  const checks = (): Promise<number> => page.evaluate(() => window.__shell!.identity.checks);
  // The service fails the next check (rate-limited, or down for a moment).
  await page.evaluate(() => window.__shell!.identity.failNextCheck('The service is busy'));
  await page.keyboard.type('heron-9');
  await expect(page.locator('[data-testid="callsign-verdict"]')).toContainText('could not be checked (The service is busy). Change it to try again.');
  const after = await checks();
  expect(after).toBe(1);
  // Three seconds of text ticks: the name has its answer (a failure), and the service is not asked again.
  await settle(page, 180);
  expect(await checks()).toBe(after);
  // The callsign cannot be confirmed on a check that failed.
  await expect(page.locator('[data-focus="callsign-confirm"]')).toHaveAttribute('aria-disabled', 'true');
  // A changed name is a new question: one more check, and its answer.
  await page.keyboard.type('1');
  await expect(page.locator('[data-testid="callsign-verdict"]')).toContainText('is free');
  expect(await checks()).toBe(after + 1);
  await settle(page, 120);
  expect(await checks()).toBe(after + 1);
  await expectNoErrors(page, pageLog);
});

test('finding 18: the Enter that commits an input method composition is the text field own, never Launch', async ({ page, pageLog }) => {
  await openLab(page, '&queue=free');
  await toBriefing(page);
  await page.locator('[data-focus="craft-name"]').click();
  await waitFocus(page, 'craft-name');
  // The two forms a browser reports a composition's key in: `isComposing`, and the legacy key code 229.
  await page.evaluate(() => {
    const field = document.querySelector<HTMLInputElement>('[data-focus="craft-name"]')!;
    field.dispatchEvent(new KeyboardEvent('keydown', { code: 'Enter', key: 'Enter', bubbles: true, cancelable: true, isComposing: true }));
    field.dispatchEvent(new KeyboardEvent('keydown', { code: 'Enter', key: 'Process', bubbles: true, cancelable: true, keyCode: 229 } as KeyboardEventInit));
    field.dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape', key: 'Escape', bubbles: true, cancelable: true, isComposing: true }));
  });
  await settle(page, 30);
  expect((await hooks(page)).state).toBe('deploy/briefing');
  expect(await page.evaluate(() => window.__shell!.fixture.requests.length)).toBe(0);
  // The same key outside a composition is the screen's primary action.
  await page.evaluate(() => {
    const field = document.querySelector<HTMLInputElement>('[data-focus="craft-name"]')!;
    field.dispatchEvent(new KeyboardEvent('keydown', { code: 'Enter', key: 'Enter', bubbles: true, cancelable: true }));
  });
  await waitMain(page, 'transit');
  expect(await page.evaluate(() => window.__shell!.fixture.requests.length)).toBe(1);
  await waitMain(page, 'flight');
  await expectNoErrors(page, pageLog);
});

test('the briefing of a pad whose structures are not modelled yet shows its SITE: the coast, the neighbouring pads, the pad marked', async ({ page, pageLog }) => {
  await openLab(page, '&queue=free');
  await press(page, 'Enter', 'hub/play');
  await press(page, 'Enter', 'deploy/vehicle', 'vehicle-*');
  await press(page, 'Enter', 'deploy/pad', 'pad-*');
  const site = (await page.evaluate(() => window.__shell!.sites[0]!))!;
  const [modelled, bare] = [site.pads[0]!, site.pads[1]!];
  // The second heavy pad has no model yet: from the transit's hold it is a bare slab, so its briefing frames the site.
  await page.locator(`[data-focus="pad-${site.id}-${bare.id}"]`).hover();
  await waitFocus(page, `pad-${site.id}-${bare.id}`);
  await press(page, 'Enter', 'deploy/briefing', 'launch-commit');
  await heroSettled(page, 40);
  const hero = await page.evaluate(() => window.__shell!.hero());
  expect(hero.subject).toBe('site');
  await expect(page.locator('.sh-stage .sh-marker')).toHaveCount(site.pads.length);
  const marked = page.locator('.sh-stage .sh-marker[data-on="true"]');
  await expect(marked).toHaveCount(1);
  await expect(marked.locator('span')).toHaveText(bare.name);
  // The marked pad stands in the free area.
  const box = (await marked.locator('i').boundingBox())!;
  expect(box.x).toBeGreaterThan(hero.free.x0);
  expect(box.x + box.width).toBeLessThan(hero.free.x1);
  expect(box.y).toBeGreaterThan(hero.free.y0);
  expect(box.y + box.height).toBeLessThan(hero.free.y1);
  expect(await clipped(page)).toEqual([]);
  await shot(page, 'briefing-bare-pad-1280');
  // The pad that has its model is its own hero: the pad from the hold, no markers.
  await press(page, 'Escape', 'deploy/pad');
  await page.locator(`[data-focus="pad-${site.id}-${modelled.id}"]`).hover();
  await waitFocus(page, `pad-${site.id}-${modelled.id}`);
  await press(page, 'Enter', 'deploy/briefing', 'launch-commit');
  await heroSettled(page, 40);
  expect((await page.evaluate(() => window.__shell!.hero())).subject).toBe('pad');
  await expect(page.locator('.sh-stage .sh-marker')).toHaveCount(0);
  await expectNoErrors(page, pageLog);
});

test('finding 17: the input context follows the shell, a held key does not cross a switch, and the link side states follow the link', async ({ page, pageLog }) => {
  await openLab(page, '&queue=free');
  const input = (): Promise<{ context: string; held: string[] }> => page.evaluate(() => window.__shell!.input());
  await press(page, 'Enter', 'hub/play', 'launch');
  // In the menu the keys are the shell's: the flight's input system holds none of them.
  expect((await input()).context).toBe('menu');
  await page.keyboard.down('KeyW');
  await settle(page, 5);
  expect((await input()).held).toEqual([]);
  await page.keyboard.up('KeyW');
  await page.locator('[data-focus="launch"]').hover();
  await waitFocus(page, 'launch');
  await press(page, 'Enter', 'deploy/vehicle', 'vehicle-*');
  await press(page, 'Enter', 'deploy/pad', 'pad-*');
  await press(page, 'Enter', 'deploy/briefing', 'launch-commit');
  await press(page, 'Enter', 'transit');
  expect((await input()).context).toBe('transit');
  await waitMain(page, 'flight');
  expect((await input()).context).toBe('flight');
  // In flight a held key is the flight's; the flight table's own key opens the menu, and the switch releases what was held.
  await page.keyboard.down('KeyW');
  await page.waitForFunction(() => window.__shell!.input().held.includes('KeyW'));
  await page.keyboard.press('KeyP');
  await waitMain(page, 'flightMenu');
  expect(await input()).toEqual({ context: 'menu', held: [] });
  await page.keyboard.up('KeyW');
  // Esc closes the menu and is NOT read as the flight's key a moment later (the menu stays closed).
  await press(page, 'Escape', 'flight');
  await settle(page, 30);
  expect((await hooks(page)).main).toBe('flight');
  expect((await input()).context).toBe('flight');
  await press(page, 'Escape', 'flightMenu', 'fm-resume');
  // The side states of the link: set by the link store, cleared with it; they overlay the screen and rebuild nothing.
  const before = (await hooks(page)).rebuilds;
  await page.evaluate(() => window.__shell!.fixture.setLink('reconnecting', 'The server is not answering.'));
  await page.waitForFunction(() => window.__shell!.hooks().side.includes('reconnecting'));
  await page.evaluate(() => window.__shell!.fixture.setLink('online'));
  await page.waitForFunction(() => !window.__shell!.hooks().side.includes('reconnecting'));
  expect((await hooks(page)).main).toBe('flightMenu');
  expect((await hooks(page)).rebuilds).toBe(before);
  await expectNoErrors(page, pageLog);
});
