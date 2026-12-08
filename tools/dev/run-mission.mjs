#!/usr/bin/env node
/**
 * Runs the headless full-mission suite (tests/mission/**) with the MISSION switch that vitest.config.ts
 * reads. Kept out of `npm test` because it flies the whole Earth-Moon-Earth mission (minutes of CPU).
 * Extra arguments are passed to vitest, e.g. `npm run test:mission -- -t "reaches orbit"`.
 *
 * ON AN EXPORT OF A COMMIT TOO (`node tools/dev/at-head.mjs -- npm run test:mission`): vitest is found by the
 * ordinary walk up the directories from this file, as every import of an export is, so the golden flight can be
 * flown on what is COMMITTED and not on a working tree that a dozen builders save into (2026-12-07: twice in
 * one day a builder's golden flight was red by another builder's uncommitted src/sim).
 */
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const vitest = path.join(path.dirname(createRequire(import.meta.url).resolve('vitest/package.json')), 'vitest.mjs');
const res = spawnSync(process.execPath, [vitest, 'run', ...process.argv.slice(2)], {
  cwd: repoRoot,
  stdio: 'inherit',
  env: { ...process.env, MISSION: '1' },
});
process.exit(res.status ?? 1);
