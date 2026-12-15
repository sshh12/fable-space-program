/**
 * WHAT OF THE TERRAIN KEEPS A CHECKPOINT's PAGE FROM IDLE (request terrain-render-17: ascent-cloud-deck's terrain busy
 * 34 to 74 s after the page's start, one gate run in three timed out at 180 s). A diagnosis, not a gate: the checkpoint's
 * page and its setup steps as the gate runs them (tests/browser/baselines.manifest.json); every wait for idle is a poll
 * that logs, once a second while the page is not idle, the terrain's own report - which of its parts is at work (the
 * streamer's queue and uploads, the rock field's and the ground cover's chunks not yet built or still fading, the tree's
 * fading tiles, K against its target, the material scales shown against those needed, the leaf atlas) and the frames
 * drawn meanwhile - and at the end the time to idle. DIAG_LOADS loads (default 3), each a fresh page.
 *
 *   DIAG_CHECKPOINT=ascent-cloud-deck DIAG_LOADS=3 node tools/dev/heavy.mjs --class=gpu-shared -- \
 *     npx playwright test tests/browser/terrain/idle.diag.spec.ts --project=functional
 */
import type { Page } from '@playwright/test';
import { assertDiscreteGpu, openPage, readBaselineManifest, test } from '../harness';

const NAME = process.env.DIAG_CHECKPOINT ?? 'ascent-cloud-deck';
const LOADS = Number(process.env.DIAG_LOADS ?? 3);
const IDLE_S = Number(process.env.DIAG_IDLE_S ?? 200);
const TAG = process.env.AT_COMMIT ?? 'head';

test.setTimeout(LOADS * 6 * 60_000);
const m = readBaselineManifest();
test.use({ viewport: { width: m.viewport[0], height: m.viewport[1] }, deviceScaleFactor: 1 });

type Loose = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

/** The terrain's own report: what is at work. */
async function terrainReport(page: Page): Promise<Loose | null> {
  return page.evaluate(() => {
    const w = window as unknown as { __integration?: { handles: Record<string, Loose> }; __test?: Loose };
    const t = w.__integration?.handles['terrain.createTerrainFeature'];
    if (!t?.debug) return null;
    const s = t.debug.stats();
    const bodies: Loose = {};
    for (const [id, b] of Object.entries(s.bodies as Loose)) bodies[id] = { fading: b.fading, K: b.K, selected: b.selected, cap: b.cap, deepestLevel: b.deepestLevel };
    return {
      idle: t.isIdle?.() ?? null,
      stream: s.stream,
      rocks: { unbuilt: s.rocks.unbuilt, chunks: s.rocks.chunks },
      cover: { unbuilt: s.cover.unbuilt, fading: s.cover.fading, chunks: s.cover.chunks, instances: s.cover.instances },
      materials: t.debug.materials?.() ?? null,
      bodies,
    };
  });
}

/** Animation frames the page has run since the counter was installed (how many frames the carried work had). */
const frames = (page: Page): Promise<number> =>
  page.evaluate(() => {
    const w = window as unknown as { __idleFrames?: number };
    if (w.__idleFrames === undefined) {
      w.__idleFrames = 0;
      const tick = (): void => {
        w.__idleFrames! += 1;
        requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    }
    return w.__idleFrames;
  });

async function waitIdle(page: Page, load: number, what: string): Promise<number | null> {
  const t0 = Date.now();
  const f0 = await frames(page);
  let last = -1;
  for (;;) {
    const s = (Date.now() - t0) / 1000;
    if (await page.evaluate(() => window.__test !== undefined && window.__test.isIdle())) {
      console.log(`[idle] ${TAG} ${NAME} load ${load}: ${what}: IDLE after ${s.toFixed(1)} s (${(await frames(page)) - f0} animation frames)`);
      return s;
    }
    if (Math.floor(s) !== last) {
      last = Math.floor(s);
      console.log(`[idle] ${TAG} ${NAME} load ${load}: ${what}: busy at ${s.toFixed(1)} s (${(await frames(page)) - f0} animation frames): ${JSON.stringify(await terrainReport(page))}`);
    }
    if (s > IDLE_S) return null;
    await page.waitForTimeout(250);
  }
}

test(`what of the terrain keeps the page of checkpoint ${NAME} from idle`, async ({ page }) => {
  const entry = m.checkpoints[NAME];
  if (!entry?.page) throw new Error(`no checkpoint ${NAME} with a page in the manifest`);
  const times: (number | null)[] = [];
  for (let load = 1; load <= LOADS; load++) {
    const t0 = Date.now();
    await openPage(page, entry.page, { timeoutMs: 180_000 });
    await assertDiscreteGpu(page);
    console.log(`[idle] ${TAG} ${NAME} load ${load}: page open after ${((Date.now() - t0) / 1000).toFixed(1)} s`);
    let n = 0;
    let gave = false;
    for (const step of entry.setup ?? []) {
      n++;
      if ('waitIdle' in step) {
        const s = await waitIdle(page, load, `setup step ${n} (waitIdle)`);
        if (s === null) {
          gave = true;
          break;
        }
      } else if ('waitFrames' in step) {
        await page.evaluate((f) => window.__test!.waitFrames(f), step.waitFrames);
      } else {
        await page.evaluate(async ({ dotted, args, repeat }) => {
          const parts = dotted.split('.');
          let owner: unknown = window;
          for (const part of parts.slice(0, -1)) owner = (owner as Record<string, unknown>)[part];
          const fn = (owner as Record<string, (...a: unknown[]) => unknown>)[parts[parts.length - 1]!]!;
          for (let i = 0; i < repeat; i++) await fn.apply(owner, args);
        }, { dotted: step.call, args: step.args ?? [], repeat: step.repeat ?? 1 });
      }
    }
    const s = gave ? null : await waitIdle(page, load, 'before the capture');
    const total = (Date.now() - t0) / 1000;
    times.push(s === null ? null : total);
    console.log(`[idle] ${TAG} ${NAME} load ${load}: ${s === null ? `GAVE UP after ${IDLE_S} s` : `the page idle ${total.toFixed(1)} s after it was asked for`}`);
  }
  console.log(`[idle] ${TAG} ${NAME}: ${LOADS} loads, idle after ${times.map((t) => (t === null ? 'never' : `${t.toFixed(1)} s`)).join(', ')}`);
});
