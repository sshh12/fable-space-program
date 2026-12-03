/**
 * The program's boot (the large chunk: the renderer and its features, the simulation and the session, the shell,
 * the HUD, the map, audio). `main.ts`, the page's small entry, has installed window.__test and put the boot's
 * progress on the page before this module is requested, so the first paint after the capability gate does not
 * wait for it; `bootGame` does the rest, on either path (settings.ts `isDirectPath`):
 *
 * THE MENU PATH (the game; ARCHITECTURE 23): no loading screen.
 *   1. acquire the high-performance WebGPU adapter and device, load the definitions and the menu's type faces
 *   2. build the game (game.ts) on the page's local universe (the scenario whose start enters no craft): height
 *      authority and session, the shell over the live scene (menu.ts: its title carries the boot's steps on its
 *      status line), renderer with every feature, the graphics profile of this adapter, input, HUD, cameras, audio
 *   3. the frame loop runs with the simulation held until the opening move is over (the view has looked along
 *      the home pad's bearing and come round to the menu orbit) and the scene is final there; then the title
 *      offers its key.
 *
 * THE DIRECT PATH (`?scenario=`, `&pilot=1`: the tests, the reference images, the browser mission by URL):
 *   1. as above, behind the loading screen (loading.ts)
 *   2. the game on the scenario asked for (default with `&pilot=1` alone: the definitions' mission)
 *   3. the frame loop runs under the loading screen until the view at the start position is final, then fades.
 *
 * Every subsystem is attached through its contract (src/core/contracts); see docs/handoff/app-integration-1.md.
 */
import type { DefSource } from '@/core/defs/loader';
import { fetchDefSource } from '@/core/defs/fetchSource';
import { loadDefs } from '@/core/defs/loader';
import { acquireGpu } from '@/core/gpu/device';
import type { TestApiController } from '@/core/testing/testApi';
import { loadShellFonts, type SettingsHost } from '@/shell';
import type { BootProgressTracker } from './bootProgress';
import { resolveDelivery, type DeliveryReport } from './delivery';
import { createGame, type Game } from './game';
import type { LoadingScreen } from './loading';
import { menuScenario, resolveScenario, type AppSettings } from './settings';
import { installGameTestHooks } from './testHooks';

declare global {
  interface Window {
    /** Where this page reads its baked data from, and what it has read (delivery.ts; the cold-start spec reads it). */
    __delivery?: () => DeliveryReport;
  }
}

export interface BootDeps {
  settings: AppSettings;
  /** True: the direct path (a scenario flown at once behind the loading screen); false: the menu path. */
  direct: boolean;
  testApi: TestApiController;
  /** Where the boot's steps are reported: the loading screen (direct path) or the boot's progress without a screen (menu path). */
  loading: LoadingScreen;
  /** The menu path's progress (the same object as `loading` there); null on the direct path. */
  bootProgress: BootProgressTracker | null;
  onFatal(message: string): void;
}

/** True on the dev server's unbundled page (Vite states it at build time: a production build has `DEV` false). */
function servedByDevServer(): boolean {
  return (import.meta as ImportMeta & { env?: { DEV?: boolean } }).env?.DEV === true;
}

/** The definitions' source with a count of the files read against the files listed (the boot's numbers). */
function countedDefSource(source: DefSource, onProgress: (read: number, listed: number) => void): DefSource {
  const seen = new Set<string>();
  let listed = 0;
  return {
    async list() {
      const files = await source.list();
      listed = files.length;
      onProgress(seen.size, listed);
      return files;
    },
    async read(path) {
      const value = await source.read(path);
      if (value !== undefined) seen.add(path);
      onProgress(seen.size, listed);
      return value;
    },
  };
}

/**
 * The definitions' source with every listed file asked for AT ONCE. The loader reads its files one after the
 * other (each `read` awaited before the next: about 250 of them), which on a real link is one round trip a
 * file: measured on the production build at 50 Mbit/s and 20 ms of latency, 11.0 s for 0.83 MB (1.38 s to
 * 12.42 s of the cold start, a file every 50 ms). Here the whole list is in flight when it is known, and the
 * loader's reads are answered from those requests, in the loader's own order and with its own errors.
 */
function prefetchedDefSource(source: DefSource): DefSource {
  const ahead = new Map<string, Promise<unknown | undefined>>();
  return {
    async list() {
      const files = await source.list();
      for (const file of files) {
        if (ahead.has(file)) continue;
        const read = source.read(file);
        // (A read the loader never comes to, after an earlier file failed, must not be an unhandled rejection; the loader's own await of it still rejects.)
        read.catch(() => undefined);
        ahead.set(file, read);
      }
      return files;
    },
    read: (path) => ahead.get(path) ?? source.read(path),
  };
}

/** The cards' pictures (renders of the game itself; public/assets/ui/cards/cards.json names them): `id -> URL`. A page without them shows none. */
async function loadCards(): Promise<Record<string, string>> {
  const cards: Record<string, string> = {};
  try {
    const res = await fetch('/assets/ui/cards/cards.json');
    if (res.ok) for (const c of ((await res.json()) as { cards: { id: string; file: string }[] }).cards) cards[c.id] = `/assets/ui/cards/${c.file}`;
  } catch (err) {
    console.info(`[app] no card pictures on this page: ${err instanceof Error ? err.message : String(err)}`);
  }
  return cards;
}

/** Boot the game; resolves when the view is revealed (the title offers its key, or the loading screen has gone). */
export async function bootGame(deps: BootDeps): Promise<Game> {
  const { settings, direct, testApi, loading, bootProgress } = deps;
  const canvas = document.getElementById('viewport') as HTMLCanvasElement;
  const uiRoot = document.getElementById('ui-root') as HTMLElement;
  loading.begin('gpu', { detail: 'WebGPU adapter and device' });
  const gpu = await acquireGpu({ onError: testApi.reportError });
  testApi.setAdapter(gpu.report);
  loading.finish('gpu', { detail: gpu.report.description || `${gpu.report.vendor} ${gpu.report.architecture}`.trim() });

  // The menu's type faces and card pictures load beside the definitions (7 faces, 155 kB): the title is set in them.
  const type = bootProgress?.extra('Loading the type');
  const fonts = bootProgress ? loadShellFonts('/assets/ui/fonts/', testApi.reportError).then(() => type?.done()) : Promise.resolve();
  const cards = bootProgress ? loadCards() : Promise.resolve({});

  // Where the baked data comes from (delivery.ts): the endpoint document and the pack list are two small requests
  // beside the definitions; the boot pack itself is asked for with the first read, behind the title.
  const firstData = bootProgress?.extra('Loading the first data');
  const deliveryMade = resolveDelivery({
    // (The platform's own `fetch`, bound before the file-set bridge takes the page's.)
    fetch: window.fetch.bind(window),
    pageUrl: location.href,
    // A built page is served by a deployment's shell role, which has the document; the dev server's has it only inside a stack.
    askEndpoints: settings.endpoints ?? !servedByDevServer(),
    bootPack: settings.bootPack,
    cache: settings.packCache,
    // The menu path offers its key before the sky's faces are needed: the bridge holds them back until the game releases them.
    holdBack: !direct,
    onBootPack: (received, total, done) => (done ? firstData?.done() : firstData?.progress(received, total)),
  });
  // (Awaited below the definitions; a failure of theirs must not leave this one unhandled.)
  deliveryMade.catch(() => undefined);

  loading.begin('defs', { detail: 'bodies, sites, parts, vehicles, scenarios' });
  const defs = await loadDefs(countedDefSource(prefetchedDefSource(fetchDefSource('/defs')), (read, listed) => loading.update('defs', { detail: 'files read', done: read, total: listed })));
  document.documentElement.dataset['bodies'] = Object.keys(defs.bodies).sort().join(',');
  const scenarioId = direct ? resolveScenario(defs, settings.scenarioId) : menuScenario(defs, settings.menuScenarioId);
  document.documentElement.dataset['scenario'] = scenarioId;
  const scenario = defs.scenarios[scenarioId]!;
  loading.finish('defs', { detail: `${Object.keys(defs.bodies).length} bodies, ${Object.keys(defs.parts).length} parts, ${Object.keys(defs.vehicles).length} vehicles, ${Object.keys(defs.scenarios).length} scenarios` });
  // The loading screen's heading: the scenario, and where it starts (a pad start: its site; any other: the craft's
  // own name, which the game states from the session's snapshot when the craft is in: game.ts).
  loading.setHeading(scenario.name, scenario.start.kind === 'pad' ? (defs.sites[scenario.site]?.name ?? '') : '');
  await fonts;
  const delivery = await deliveryMade;
  // A page that reads plain files has no boot pack to wait for: its step is done.
  if (delivery.boot.done) firstData?.done();
  window.__delivery = () => delivery.report();

  // Settings > Graphics: the model is put in place when the features have declared their settings (game.ts).
  const settingsHost: SettingsHost = { graphics: null };
  const game = await createGame({
    canvas,
    uiRoot,
    gpu,
    defs,
    scenarioId,
    settings,
    delivery,
    loading,
    reportError: testApi.reportError,
    onFrameDone: () => testApi.frameDone(),
    onFatal: deps.onFatal,
    ...(bootProgress
      ? {
          menu: {
            boot: () => ({ steps: bootProgress.steps(), playReady: !bootProgress.active }),
            settings: settingsHost,
            cards: await cards,
            mounting: () => bootProgress.mounting(),
            ...(settings.reducedMotion !== null ? { reducedMotion: settings.reducedMotion } : {}),
            ...(settings.uiScale !== null ? { uiScale: settings.uiScale } : {}),
          },
        }
      : {}),
  });
  installGameTestHooks(testApi, game);
  // The session is let go with the page (`FlightSession.dispose`: its terrain holds, timers and workers).
  window.addEventListener('pagehide', (e) => {
    if (!e.persisted) game.stop();
  });
  canvas.focus();
  await game.revealed;
  await testApi.api.waitFrames(3);
  return game;
}
