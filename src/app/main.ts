/**
 * Application entry point. The capability gate (src/gate, inlined in index.html) has passed before this module is
 * requested. There are two paths (settings.ts `isDirectPath`):
 *
 * THE MENU PATH (the game; ARCHITECTURE 23): no loading screen.
 *   1. install window.__test (error capture starts before anything can fail)
 *   2. acquire the high-performance WebGPU adapter and device, load the definitions and the menu's type faces
 *   3. build the game (game.ts) on the page's local universe (the scenario whose start enters no craft): height
 *      authority and session, renderer with every feature, input, HUD, cameras, audio, and the shell over the
 *      live scene (menu.ts), which shows the boot's steps on its status line
 *   4. the frame loop runs with the simulation held until the opening move is over (the view has looked along
 *      the home pad's bearing and come round to the menu orbit) and the scene is final there; then the title
 *      offers its key. window.__test.ready resolves three presented frames later.
 *
 * THE DIRECT PATH (`?scenario=`, `&pilot=1`: the tests, the reference images, the browser mission by URL):
 *   2. as above, behind the loading screen (loading.ts)
 *   3. the game on the scenario asked for (default with `&pilot=1` alone: the definitions' mission)
 *   4. the frame loop runs under the loading screen until the view at the start position is final, then fades.
 *
 * Every subsystem is attached through its contract (src/core/contracts); see docs/handoff/app-integration-1.md.
 */
import type { DefSource } from '@/core/defs/loader';
import { fetchDefSource } from '@/core/defs/fetchSource';
import { loadDefs } from '@/core/defs/loader';
import { acquireGpu } from '@/core/gpu/device';
import { installTestApi } from '@/core/testing/testApi';
import { loadShellFonts, type SettingsHost } from '@/shell';
import { createBootProgress } from './bootProgress';
import { createGame, type Game } from './game';
import { createLoadingScreen, type LoadingReport, type LoadingScreen } from './loading';
import { isDirectPath, menuScenario, readSettings, resolveScenario } from './settings';
import { installGameTestHooks } from './testHooks';

declare global {
  interface Window {
    /** The boot's state, from the first moment of the page (the specs read it before `__app` exists). */
    __boot?: () => LoadingReport;
  }
}

const query = new URLSearchParams(location.search);
const settings = readSettings(query);
const direct = isDirectPath(settings);
const testApi = installTestApi({ kind: 'app', name: 'main', scenarioId: settings.scenarioId });
const bootProgress = direct ? null : createBootProgress();
const loading: LoadingScreen = bootProgress ?? createLoadingScreen(document.body);
window.__boot = () => loading.report();
let game: Game | null = null;

function showFatal(message: string): void {
  loading.abort();
  document.getElementById('boot-splash')?.remove();
  const box = document.getElementById('fatal');
  const text = document.getElementById('fatal-message');
  if (text) text.textContent = message;
  box?.classList.add('visible');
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

async function boot(): Promise<void> {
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

  loading.begin('defs', { detail: 'bodies, sites, parts, vehicles, scenarios' });
  const defs = await loadDefs(countedDefSource(fetchDefSource('/defs'), (read, listed) => loading.update('defs', { detail: 'files read', done: read, total: listed })));
  document.documentElement.dataset['bodies'] = Object.keys(defs.bodies).sort().join(',');
  const scenarioId = direct ? resolveScenario(defs, settings.scenarioId) : menuScenario(defs, settings.menuScenarioId);
  document.documentElement.dataset['scenario'] = scenarioId;
  document.documentElement.dataset['path'] = direct ? 'direct' : 'menu';
  const scenario = defs.scenarios[scenarioId]!;
  loading.finish('defs', { detail: `${Object.keys(defs.bodies).length} bodies, ${Object.keys(defs.parts).length} parts, ${Object.keys(defs.vehicles).length} vehicles, ${Object.keys(defs.scenarios).length} scenarios` });
  loading.setHeading(scenario.name, scenario.start.kind === 'pad' ? (defs.sites[scenario.site]?.name ?? '') : (defs.vehicles[scenario.vehicle]?.name ?? ''));
  await fonts;

  // Settings > Graphics: the model is put in place when the features have declared their settings.
  const settingsHost: SettingsHost = { graphics: null };
  game = await createGame({
    canvas,
    uiRoot,
    gpu,
    defs,
    scenarioId,
    settings,
    loading,
    reportError: testApi.reportError,
    onFrameDone: () => testApi.frameDone(),
    onFatal: showFatal,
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
  canvas.focus();
  await game.revealed;
  await testApi.api.waitFrames(3);
}

// The session is let go with the page (`FlightSession.dispose`: its terrain holds, timers and workers).
window.addEventListener('pagehide', (e) => {
  if (!e.persisted) game?.stop();
});

boot().then(
  () => testApi.markReady(testApi.api.errors.length === 0),
  (err: unknown) => {
    const message = err instanceof Error ? err.message : String(err);
    testApi.reportError(message);
    showFatal(message);
    testApi.markReady(false);
  },
);
