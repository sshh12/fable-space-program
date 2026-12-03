/**
 * The repository's Playwright configuration with ONE difference: the pages are the snapshot of the commit
 * object of the activated layout, HEAD + the activation (BA_SERVE_COMMIT; activatedSetup.ts). Everything else is
 * playwright.config.ts as it stands, taken from it and not copied: the browser, its arguments, the projects, one
 * worker. The specs, their helpers and the reference images are the working tree's, as in every run.
 *
 *   node tools/bodies/activated-commit.mjs                                   (prints ACTIVATED-COMMIT <object> = <HEAD> + activation)
 *   BA_SERVE_COMMIT=<object> node tools/dev/heavy.mjs --class=gpu -- npx playwright test -c tools/bodies/browser/pw.activated.config.ts <specs> --project=functional
 */
import path from 'node:path';
import { defineConfig } from '@playwright/test';
import base from '../../../playwright.config';

const ROOT = path.resolve(import.meta.dirname, '..', '..', '..');
/** A path of the repository's configuration, which is relative to the repository's root. */
const fromRoot = (p: string): string => (path.isAbsolute(p) ? p : path.join(ROOT, p));

export default defineConfig({
  ...base,
  testDir: fromRoot(base.testDir ?? 'tests/browser'),
  outputDir: fromRoot(base.outputDir ?? 'test-results'),
  globalSetup: path.join(import.meta.dirname, 'activatedSetup.ts'),
  projects: (base.projects ?? []).map((p) => (p.testDir ? { ...p, testDir: fromRoot(p.testDir) } : p)),
});
