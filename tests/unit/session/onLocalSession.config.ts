/**
 * THE GATE OF session-switch ON `LocalSession`, BEFORE THE SWITCH (MIGRATION_V2 step 4.3): the repository's
 * vitest configuration with one set-up file that makes `createSession` return the session over the in-process
 * universe. Any suite that flies on `createSession` runs on `LocalSession` with it, unchanged:
 *
 *   npx vitest run --config tests/unit/session/onLocalSession.config.ts tests/unit/fakes/fakeSession.test.ts
 *   npx vitest run --config tests/unit/session/onLocalSession.config.ts tests/unit/fleet/flights-beyond.test.ts
 *   MISSION=1 npx vitest run --config tests/unit/session/onLocalSession.config.ts          (tests/mission)
 *
 * (each through `node tools/dev/heavy.mjs --class=cpu --`). Without `--config` the same commands fly on the
 * single-clock host, which is what `createSession` returns until the switch.
 */
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { mergeConfig } from 'vitest/config';
import base from '../../../vitest.config.ts';

const here = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(here, '..', '..', '..');

export default mergeConfig(base, { root: repoRoot, test: { setupFiles: [path.join(here, 'onLocalSession.setup.ts')] } });
