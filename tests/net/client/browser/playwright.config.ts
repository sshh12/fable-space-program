import { defineConfig } from '@playwright/test';
import { chromeArgs } from '../../../browser/chromeArgs';

/**
 * THE CLIENT'S BROWSER LINE (brief `netcode-client`: "the same client bundle runs in Node (bots) and in Chrome").
 * The package owns no directory under tests/browser (the root configuration's `testDir`), so its spec lives
 * beside its Node suites and runs with this configuration, which is the root one pointed at this directory:
 * the same installed Chrome with the same arguments, the lead's `globalSetup` (the pages are a SNAPSHOT OF
 * HEAD: PACKAGE_RULES 14a; commit before a run), one worker.
 *
 *   node tools/dev/heavy.mjs --class=gpu -- npx playwright test -c tests/net/client/browser/playwright.config.ts
 */
const runId = (process.env.E2E_RUN_ID ??= `${Date.now()}-${process.pid}`);

export default defineConfig({
  testDir: '.',
  globalSetup: '../../../browser/globalSetup.ts',
  outputDir: `../../../../test-results/${runId}`,
  timeout: 240_000,
  expect: { timeout: 15_000 },
  fullyParallel: false,
  workers: 1,
  retries: 0,
  forbidOnly: true,
  reporter: [['list']],
  use: {
    channel: process.env.E2E_CHANNEL ?? 'chrome',
    headless: process.env.E2E_HEADED ? false : true,
    viewport: { width: 1280, height: 720 },
    deviceScaleFactor: 1,
    launchOptions: { args: chromeArgs() },
    trace: 'off',
    video: 'off',
  },
});
