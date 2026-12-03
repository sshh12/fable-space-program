/**
 * The game's graphics profile (ARCHITECTURE 24; docs/handoff/capability-settings.md section 10 and 10b): what
 * the capability gate found is read from `window.__fspGate`, the record of this adapter from `localStorage`
 * (src/bench `startGraphics`, fitted to the canvas at its settled size), the profile is applied through
 * `Renderer.setQuality` before the title, and the Settings screen's graphics page is capability-settings' own
 * model over this page's renderer (`GraphicsHost`: a change is applied at once, the scene behind the menu is
 * the live preview, and stored as the player's own choice).
 *
 * Also here, per the same list: the page says that it draws while it is visible (`announceDrawing`: a
 * calibration in another tab is refused meanwhile); a canvas that has grown past what the record was solved for
 * is solved again when it has settled (`fitToCanvas`); the share of the session spent at the governor's floor
 * is written to the record when the page goes (`FloorMeter`).
 *
 * MENU PATH ONLY. The direct path (`?scenario=`) draws at the renderer's defaults: its pages are the reference
 * images' and the budget's, which are stated without a profile. A page that pins the renderer for a measurement
 * (`&governor=off`, `&scale=`) takes no profile either.
 *
 * NOT BUILT HERE (docs/handoff/app-integration-1.md says so): the calibration's host over the app's session and
 * cameras (the four shots, the first Play's probe and the probe check). The Settings screen states that the
 * check cannot be run on this page, in the player's words; nothing is measured, so a fresh profile is the
 * starting preset of the adapter's class.
 */
import {
  announceDrawing,
  fitToCanvas,
  FloorMeter,
  GraphicsSettings,
  parseQualityTable,
  presetOf,
  PRESET_NAMES,
  presetProfile,
  readGraphics,
  sameProfile,
  seedPreset,
  staleNow,
  startGraphics,
  storeManual,
  whenCanvasSettled,
  withFloorShare,
  writeGraphics,
  type GraphicsBoot,
  type GraphicsBootInput,
  type GraphicsChange as ModelChange,
  type KeyValueStore,
  type QualityTable,
  type StoredGraphics,
} from '@/bench';
import type { QualityLevelName } from '@/core/contracts/render';
import type { GpuHandle } from '@/core/gpu/device';
import { adapterKeyOf, contextOf } from '@/gate/report';
import { coreOf, type CoreRenderer } from '@/render/core';
import type { ResolutionProfile } from '@/render/core/quality';
import type { GraphicsChange, GraphicsHost, GraphicsView } from '@/shell';

export interface AppGraphicsDeps {
  gpu: GpuHandle;
  canvas: HTMLCanvasElement;
  renderer: CoreRenderer;
  reportError(message: string): void;
}

export interface AppGraphics {
  /** The Settings screen's graphics page. */
  readonly host: GraphicsHost;
  /** What the start found: the profile, its preset, the stored record, whether a calibration is due or stale. */
  readonly boot: GraphicsBoot;
  /** The profile the renderer has in force (read back from the render core; null before the first `setQuality`). */
  applied(): ResolutionProfile | null;
  /** The preset in force ('custom' after a change by hand) and where the record came from. */
  state(): { preset: string; origin: string; stale: readonly string[]; overrides: readonly string[]; calibrationDue: string; adapterKey: string };
  /** Once per presented frame: the share of the session at the governor's floor. */
  frame(realDt: number): void;
  dispose(): void;
}

const VENDOR_WORDS: Record<string, string> = { nvidia: 'NVIDIA', amd: 'AMD', intel: 'Intel', apple: 'Apple', qualcomm: 'Qualcomm', arm: 'Arm' };
const cap = (s: string): string => (s.length > 0 ? s.charAt(0).toUpperCase() + s.slice(1) : s);
/** The adapter in words: its own description where the browser gives one, else the vendor and the architecture. */
export function adapterWords(report: { vendor: string; architecture: string; description: string }): string {
  if (report.description.trim() !== '') return report.description.trim();
  const vendor = VENDOR_WORDS[report.vendor.toLowerCase()] ?? cap(report.vendor);
  if (vendor === '' && report.architecture === '') return 'This graphics card';
  return report.architecture !== '' ? `${vendor} · ${cap(report.architecture)}` : vendor;
}

/** The page's storage; null where the browser refuses it (the profile is then the starting preset every time, and nothing is kept). */
function pageStorage(): KeyValueStore | null {
  try {
    const s = window.localStorage;
    return { getItem: (k) => s.getItem(k), setItem: (k, v) => s.setItem(k, v) };
  } catch {
    return null;
  }
}

export async function startAppGraphics(deps: AppGraphicsDeps): Promise<AppGraphics> {
  const { canvas, renderer } = deps;
  const quality = coreOf(renderer.context).quality;
  const table: QualityTable = parseQualityTable(await (await fetch('/defs/render/quality.json')).json());
  const settings = (): ReturnType<typeof quality.settings> => quality.settings();
  const setQuality = (profile: ResolutionProfile): Promise<void> => {
    if (!renderer.setQuality) throw new Error('graphics: this renderer takes no quality profile');
    return renderer.setQuality(profile);
  };
  // The final canvas size first: a profile is solved for a canvas, and a record made for a smaller one is solved again inside `startGraphics`.
  const clock = { now: () => performance.now(), wait: (ms: number) => new Promise<void>((r) => setTimeout(r, ms)) };
  let displayPx = await whenCanvasSettled(() => [canvas.width, canvas.height], table.canvas, clock);

  // What the gate found (the adapter's key, its traits, its class, the browser and the display, `?safe=1`). A page
  // that was loaded without the gate's script states the same from the device it has.
  const gate = window.__fspGate;
  const report = deps.gpu.report;
  const adapterKey = gate?.report.fingerprint ?? adapterKeyOf({ vendor: report.vendor, architecture: report.architecture, description: report.description });
  const context = gate?.context ?? contextOf({ browser: /Chrom(?:e|ium)\/(\d+)/.exec(navigator.userAgent)?.[0]?.toLowerCase().replace('/', ' ') ?? 'unknown', displayPx: [window.screen.width * window.devicePixelRatio, window.screen.height * window.devicePixelRatio], dpr: window.devicePixelRatio });
  const traits = gate && gate.traits !== '' ? gate.traits : null;
  const storage = pageStorage();
  const input = (): GraphicsBootInput => ({
    table,
    adapterKey,
    adapterTraits: traits,
    adapterClass: gate?.report.adapterClass ?? deps.gpu.adapterClass,
    context,
    safe: gate?.safe ?? false,
    storage,
    settingIds: settings().map((s) => s.setting.id),
    presetOf: (profile) => presetOf({ table, settings: settings(), displayPx }, profile),
    canvas: { settings: settings(), displayPx },
  });

  const boot = startGraphics(input());
  let record: StoredGraphics | null = boot.stored;
  const seed = seedPreset(table, input().adapterClass, input().safe);
  // The model over a profile: from the record when there is one (its shots, its date and the cost model its
  // calibration ended with: the milliseconds after a reload are those of right after the run).
  const make = (profile: ResolutionProfile): GraphicsSettings => (record ? GraphicsSettings.fromRecord(table, settings(), displayPx, { ...record, profile }) : new GraphicsSettings(table, settings(), displayPx, profile));
  let gs = make(boot.profile);
  await setQuality(boot.profile);

  /** The shell's change in the model's own types: a preset the table does not have is refused here, a level or a cap by the model. */
  const modelChange = (c: GraphicsChange): ModelChange => {
    if ('preset' in c) {
      if (!(PRESET_NAMES as readonly string[]).includes(c.preset)) throw new Error(`graphics: no preset "${c.preset}"`);
      return { preset: c.preset as (typeof PRESET_NAMES)[number] };
    }
    return 'pixelCap' in c ? { pixelCap: c.pixelCap } : { settingId: c.settingId, level: c.level as QualityLevelName };
  };
  /** Store the model's profile as the player's own choice on the record that is in the storage NOW, and apply the record's profile. */
  const storeAndApply = async (): Promise<void> => {
    record = storeManual(input(), record, gs.profile(), gs.model().estimate.gpuMs);
    await setQuality(record.profile);
  };

  // A canvas that has grown (the window maximised, full screen, another monitor): once it has settled, the record
  // is fitted to it; nothing happens unless it has more than `table.canvas.regrow` times the pixels it was solved for.
  let refit = 0;
  const onResize = (): void => {
    const mine = ++refit;
    void whenCanvasSettled(() => [canvas.width, canvas.height], table.canvas, clock).then(async (px) => {
      if (mine !== refit || (px[0] === displayPx[0] && px[1] === displayPx[1])) return;
      displayPx = px;
      const fitted = fitToCanvas(input());
      if (!fitted) return;
      record = fitted;
      gs = make(fitted.profile);
      if (!sameProfile(fitted.profile, quality.profile())) await setQuality(fitted.profile);
    }, deps.reportError);
  };
  const resizeObserver = new ResizeObserver(onResize);
  resizeObserver.observe(canvas);

  // The page draws while it is visible: a calibration in another tab is refused meanwhile, and this tab's while another draws.
  let stopDrawing: (() => void) | null = document.visibilityState === 'visible' ? announceDrawing(navigator.locks) : null;
  const onVisibility = (): void => {
    if (document.visibilityState === 'visible') stopDrawing ??= announceDrawing(navigator.locks);
    else {
      stopDrawing?.();
      stopDrawing = null;
    }
  };
  document.addEventListener('visibilitychange', onVisibility);

  // The share of the session at the governor's floor goes to the record when the page goes (re-read first: a
  // copy held since the start is refused when a newer measurement was stored meanwhile).
  const meter = new FloorMeter();
  const onHide = (): void => {
    const now = readGraphics(storage, adapterKey, traits);
    if (now) writeGraphics(storage, withFloorShare(now, meter.share()), { table });
  };
  window.addEventListener('pagehide', onHide);

  const host: GraphicsHost = {
    view: (): GraphicsView => gs.model(),
    preview: (c) => gs.preview(modelChange(c)),
    presets: PRESET_NAMES,
    apply: async (c) => {
      const m = modelChange(c);
      if ('preset' in m) gs.setPreset(m.preset);
      else if ('pixelCap' in m) gs.setPixelCap(m.pixelCap);
      else if ('settingId' in m) gs.setLevel(m.settingId, m.level);
      await storeAndApply();
    },
    reset: async () => {
      gs = make(record ? record.base.profile : presetProfile(table, seed, settings().map((s) => s.setting.id)));
      await storeAndApply();
    },
    adapter: adapterWords(report),
    origin: () => record?.origin ?? 'seed',
    stale: () => (record ? staleNow(record, table.benchVersion, context, traits) : ['notCalibrated']),
    overrides: () => (record ? [...Object.keys(record.overrides.levels), ...(record.overrides.pixelCap !== undefined ? ['pixelCap'] : [])] : []),
    calibration: {
      shots: table.shots.map((s) => s.label),
      seconds: record?.runMs != null ? record.runMs / 1000 : table.calibration.nominalSeconds,
      run: null,
      unavailable: 'The pre-flight check cannot be run from this page yet. The graphics start from the preset for this graphics card, and every setting here can be changed by hand.',
    },
  };

  return {
    host,
    boot,
    applied: () => quality.profile(),
    state: () => ({ preset: gs.model().preset, origin: host.origin(), stale: host.stale(), overrides: host.overrides(), calibrationDue: boot.calibrationDue, adapterKey }),
    frame(realDt) {
      meter.sample(realDt, renderer.governorState().atFloor);
    },
    dispose() {
      resizeObserver.disconnect();
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pagehide', onHide);
      stopDrawing?.();
    },
  };
}
