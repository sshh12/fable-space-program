/**
 * An engine's nozzle after cut-off (fleet-pads builder 4, item 1): what a nozzle shows N seconds after its engine
 * stopped. Not an acceptance run: skipped unless NOZZLE_COOL names the parts to run (`flight`, `lab`, or both,
 * comma-separated). Pictures to out/screens/fleet-pads/<NOZZLE_DIR, default b4-nozzle>/; one line a picture.
 *
 * FLIGHT - the game's own state: the integration lab on the real session, scenario qa-trans-earth (the lunar
 * stack's ascent stage and capsule coasting home, as at the mission's coastFromMoon). The Lyra-A burns at full
 * throttle for 10 s and is cut; the seconds after the cut then pass AT x1, UNDER PHYSICS WARP x4, or ON RAILS
 * (warp asked for the moment the engine has shut down, as the mission pilot does: x10, then x1000 to an hour, then
 * x10000 to a day). At each time the clock is held, a picture is taken from behind the nozzle, and the line says
 * the engine's module state as the session states it (throttleActual, thrust, ignitionAge, shutdownAge), the
 * warp, the vessel feature's nozzle temperature and the effects' plume instances. NOZZLE_FLIGHT_WITHOUT=vfx flies
 * it without the effects package (`-novfx` in the names): what of the picture is the effects'.
 * NOZZLE_FLIGHT_ARMS=x1,physics,rails,still (default the first three; `still`: the burn flown with SAS off, rails asked at once).
 *
 * LAB - every engine on its own, no session and no effects: the vehicle lab in space, each engine of the list
 * below at the bottom of its stage, burnt at full throttle for 30 s, cut, the clock held; then the lab's clock is
 * moved on by advanceRails to 5 s, 60 s, an hour and two days after the cut (the vessel feature takes each jump
 * in one frame, as on rails). At each time BEFORE (the law as it was before f823d98b, `oldLawAfterCut`, its
 * temperature set into the feature with the clock held) and AFTER (the feature's own law over the jump), each in two
 * suns: ahead of the nose (the nozzle in its stage's own shadow, the view of the mission's picture) and behind the
 * camera (the nozzle's inside lit). NOZZLE_ENGINES=<id,...> picks entries of the list.
 *
 *   NOZZLE_COOL=flight,lab node tools/dev/heavy.mjs --class=gpu-shared -- \
 *     npx playwright test tests/browser/vehicle/nozzle-cool.spec.ts --project=functional
 */
import type { Page } from '@playwright/test';
import { assertDiscreteGpu, openPage, saveScreenshot, test, waitIdle } from '../harness';
import { LAB } from './lab';

const parts = (process.env.NOZZLE_COOL ?? '').split(',').filter(Boolean);
const DIR = `fleet-pads/${process.env.NOZZLE_DIR ?? 'b4-nozzle'}`;

test.skip(parts.length === 0, 'set NOZZLE_COOL=flight,lab');

/** The two suns of the lab's pictures, in the vessel's frame (+Y the nose). */
const SUNS: { name: string; dir: [number, number, number] }[] = [
  { name: 'shadow', dir: [0.25, 1, 0.35] },
  { name: 'sun', dir: [0.45, -1, 0.6] },
];

interface LabEngine {
  /** Name of the pictures. */
  name: string;
  vehicle: string;
  /** Stages fired: the engine at the bottom of the vessel. */
  stage: number;
  /** The part definition of the engines that burn. */
  def: string;
  /** Eye and look-at point in the vessel's frame (+Y the nose). */
  eye: [number, number, number];
  at: [number, number, number];
  fov: number;
}

const LAB_ENGINES: LabEngine[] = [
  { name: 'lunar-lyra-a', vehicle: 'meridian-lunar', stage: 7, def: 'lyra-a', eye: [0.5, -13.5, 0.8], at: [0, -2.5, 0], fov: 32 },
  { name: 'lunar-lyra-d', vehicle: 'meridian-lunar', stage: 5, def: 'lyra-d', eye: [0.6, -19, 1.0], at: [0, -6, 0], fov: 36 },
  { name: 'lunar-vela-2v', vehicle: 'meridian-lunar', stage: 4, def: 'vela-2v', eye: [0.9, -38, 1.4], at: [0, -18, 0], fov: 30 },
  { name: 'azimuth-wren-1v', vehicle: 'azimuth-pathfinder', stage: 2, def: 'wren-1v', eye: [0.4, -16, 0.6], at: [0, -5.5, 0], fov: 30 },
  { name: 'albatross-canopus-n', vehicle: 'meridian-albatross', stage: 4, def: 'canopus-n', eye: [1.2, -92, 2], at: [0, -58, 0], fov: 34 },
];

/** Seconds after the cut of the lab's pictures. */
const LAB_TIMES = [0, 5, 60, 3600, 2 * 86400];

const label = (s: number): string => (s >= 86400 ? `${s / 86400}d` : s >= 3600 ? `${s / 3600}h` : `${s}s`);

type Loose = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

// ------------------------------------------------------------------------------------------------- the lab

/**
 * THE LAW BEFORE f823d98b (src/render/vehicle/vesselFeature.ts `stepNozzleTemp` as it was, the engine off): radiative
 * cooling toward 260 K with a time constant of 6 (1400 / T)^3 s, stepped in quarters of it. Its steady full-thrust
 * burn stood at 560 + 900 = 1460 K. The engine's glow of a temperature is the same function before and after
 * (above 300 K: 260 + (T - 260) x hotScale; below, no light either way), so the old law's temperature set into the
 * feature with the clock held draws what the old law drew.
 */
function oldLawAfterCut(seconds: number): number {
  const ambient = 260;
  let t = 1460;
  let left = seconds;
  while (left > 1e-6 && t > ambient + 1) {
    const tau = 6 * Math.pow(1400 / t, 3);
    const h = Math.min(left, tau * 0.25);
    t = ambient + (t - ambient) * Math.exp(-h / tau);
    left -= h;
  }
  return t;
}

async function labEngine(page: Page, e: LabEngine): Promise<void> {
  const q = `scene=translunar&place=space&vehicle=${e.vehicle}&stage=${e.stage}&eye=${e.eye.join(',')}&at=${e.at.join(',')}&fov=${e.fov}&sunv=${SUNS[0]!.dir.join(',')}`;
  await openPage(page, `${LAB}?hud=0&governor=off&${q}`, { timeoutMs: 180_000 });
  await page.waitForFunction(() => (window as Loose).__veh !== undefined);
  await assertDiscreteGpu(page);
  // Full throttle for 30 s of the lab's clock (the wall at its burn's equilibrium under either law), then cut and
  // hold the clock at once.
  const n = await page.evaluate((def) => (window as Loose).__veh.sim.setEngines(1, (p: Loose) => p.def === def), e.def);
  if (n === 0) throw new Error(`${e.name}: no engine "${e.def}" on the vessel`);
  const t0 = await page.evaluate(() => (window as Loose).__test.state().ut as number);
  await page.waitForFunction((t) => (window as Loose).__test.state().ut >= t + 30, t0, { timeout: 120_000, polling: 'raf' });
  const cut = await page.evaluate((def) => {
    const w = window as Loose;
    w.__veh.sim.setEngines(0, (p: Loose) => p.def === def);
    w.__test.setPaused(true);
    return w.__test.state().ut as number;
  }, e.def);
  const temps = (): Promise<string[]> =>
    page.evaluate((def) => {
      const w = window as Loose;
      const snap = w.__test.state();
      const v = snap.vessels.find((x: Loose) => x.id === snap.activeVesselId);
      return v.parts.filter((p: Loose) => p.def === def).map((p: Loose) => (w.__veh.vehicle.anim(p.craftId, p.instanceId).nozzleTemp as number).toFixed(1));
    }, e.def);
  const setTemp = (T: number): Promise<void> =>
    page.evaluate(
      ([def, t]) => {
        const w = window as Loose;
        const snap = w.__test.state();
        const v = snap.vessels.find((x: Loose) => x.id === snap.activeVesselId);
        for (const p of v.parts.filter((x: Loose) => x.def === def)) w.__veh.vehicle.anim(p.craftId, p.instanceId).nozzleTemp = t;
      },
      [e.def, T] as const,
    );
  for (const s of LAB_TIMES) {
    // AFTER: the clock moved on to s after the cut, the feature's own law over the jump.
    await page.evaluate((ut) => (window as Loose).__veh.sim.advanceRails(ut), cut + s);
    await page.evaluate(() => (window as Loose).__test.waitFrames(2));
    const after = await temps();
    for (const [law, T] of [['before', oldLawAfterCut(s)], ['after', null]] as const) {
      if (T !== null) await setTemp(T);
      else await setTemp(Number(after[0]));
      for (const sun of SUNS) {
        await page.evaluate((dir) => (window as Loose).__veh.setSun({ kind: 'vessel', dir }), sun.dir);
        await waitIdle(page, 40);
        const shot = await saveScreenshot(page, DIR, `lab-${e.name}-${label(s)}-${sun.name}-${law}`);
        const info = await page.evaluate(() => {
          const w = window as Loose;
          return { ut: w.__test.state().ut as number, ev: w.__lab.renderer.exposureInfo().ev100 as number, errors: w.__test.errors as string[] };
        });
        console.log(
          `[nozzle] lab ${e.name} ${label(s)} ${sun.name} ${law}: ${shot.file} mean ${shot.stats.meanLuma.toFixed(1)}; after cut ${(info.ut - cut).toFixed(2)} s; nozzleTemp ${(await temps()).join(' ')} K (the new law's ${after.join(' ')}); ev100 ${info.ev.toFixed(2)}${info.errors.length ? `; ERRORS ${info.errors.join(' | ')}` : ''}`,
        );
      }
    }
  }
}

// ---------------------------------------------------------------------------------------------- the flight

interface FlightState {
  ut: number;
  warp: { index: number; factor: number; onRails: boolean };
  throttleActual: number;
  thrust: number;
  ignitionAge: number;
  shutdownAge: number;
  active: boolean;
  nozzleTemp: number | null;
  plumes: number | null;
  clusters: string;
  ev: number;
  errors: string[];
}

const flightState = (page: Page): Promise<FlightState> =>
  page.evaluate(() => {
    const w = window as Loose;
    const snap = w.__test.state();
    const v = snap.vessels.find((x: Loose) => x.id === snap.activeVesselId);
    const p = v.parts.find((q: Loose) => q.def === 'lyra-a');
    const m = p.modules.find((x: Loose) => x.type === 'engine');
    const veh = w.__integration.handles['vehicle.createVesselVisualFeature'];
    const vfx = w.__integration.handles['vfx.createVfxFeature'];
    const clusters = vfx ? (vfx.debug.clusters() as Loose[]).map((c) => `${c.kind}:${c.lookId}:${c.nozzles.map((z: Loose) => z.throttle.toFixed(3)).join('/')}`).join(' ') : '';
    return {
      ut: snap.ut,
      warp: { index: snap.warp.index, factor: snap.warp.factor, onRails: snap.warp.onRails },
      throttleActual: m.throttleActual,
      thrust: m.thrust,
      ignitionAge: m.ignitionAge,
      shutdownAge: m.shutdownAge,
      active: m.active,
      nozzleTemp: veh ? veh.anim(p.craftId, p.instanceId).nozzleTemp : null,
      plumes: vfx ? vfx.debug.stats().plumeInstances : null,
      clusters,
      ev: w.__lab.renderer.exposureInfo().ev100,
      errors: w.__test.errors,
    };
  });

/** Run until the clock has passed `ut` (polled a frame at a time), then hold it. */
async function runTo(page: Page, ut: number, timeoutMs: number): Promise<void> {
  await page.evaluate(() => (window as Loose).__test.setPaused(false));
  await page.waitForFunction((t) => (window as Loose).__test.state().ut >= t, ut, { timeout: timeoutMs, polling: 'raf' });
  await page.evaluate(() => (window as Loose).__test.setPaused(true));
}

async function flightShot(page: Page, name: string, cutUt: number): Promise<void> {
  await waitIdle(page, 48);
  const shot = await saveScreenshot(page, DIR, name);
  const s = await flightState(page);
  console.log(
    `[nozzle] flight ${name}: ${shot.file} mean ${shot.stats.meanLuma.toFixed(1)}; after cut ${(s.ut - cutUt).toFixed(3)} s; warp x${s.warp.factor}${s.warp.onRails ? ' RAILS' : ''}; ` +
      `engine active ${s.active} throttleActual ${s.throttleActual} thrust ${s.thrust.toFixed(1)} N ignitionAge ${s.ignitionAge.toFixed(3)} shutdownAge ${s.shutdownAge.toFixed(4)}; ` +
      `nozzleTemp ${s.nozzleTemp === null ? '-' : s.nozzleTemp.toFixed(1)} K; plume instances ${s.plumes ?? '-'} [${s.clusters}]; ev100 ${s.ev.toFixed(2)}${s.errors.length ? `; ERRORS ${s.errors.join(' | ')}` : ''}`,
  );
}

/** Burn the Lyra-A at full throttle for `seconds` of the clock at x1, cut, and wait for the shutdown; returns the cut's time. */
async function burnAndCut(page: Page, seconds: number): Promise<number> {
  const t0 = await page.evaluate(() => {
    const w = window as Loose;
    w.__test.commands.setWarpLevel(0);
    w.__test.setPaused(false);
    w.__test.setControls({ throttle: 1 });
    return w.__test.state().ut as number;
  });
  await page.waitForFunction((t) => (window as Loose).__test.state().ut >= t, t0 + seconds, { timeout: 120_000, polling: 'raf' });
  await page.evaluate(() => (window as Loose).__test.setControls({ throttle: 0 }));
  // The engine spools down (spoolDown) and shuts down: thrust 0, throttleActual 0, shutdownAge from 0.
  await page.waitForFunction(
    () => {
      const w = window as Loose;
      const snap = w.__test.state();
      const v = snap.vessels.find((x: Loose) => x.id === snap.activeVesselId);
      const m = v.parts.find((q: Loose) => q.def === 'lyra-a').modules.find((x: Loose) => x.type === 'engine');
      return m.throttleActual === 0 && m.thrust === 0 && m.shutdownAge >= 0;
    },
    undefined,
    { timeout: 30_000, polling: 'raf' },
  );
  return page.evaluate(() => {
    const w = window as Loose;
    const snap = w.__test.state();
    const v = snap.vessels.find((x: Loose) => x.id === snap.activeVesselId);
    const m = v.parts.find((q: Loose) => q.def === 'lyra-a').modules.find((x: Loose) => x.type === 'engine');
    return (snap.ut as number) - (m.shutdownAge as number);
  });
}

/**
 * Ask for warp level `index` AS THE MISSION PILOT DOES (src/pilot/core.ts `setWarp`): again every second of the clock
 * while the session refuses it or clamps it (a craft still turning after its burn is held under physics warp), the
 * clock running meanwhile; then hold it. Returns the reasons the session gave and the clock's seconds it took.
 */
async function setWarp(page: Page, index: number, rails: boolean): Promise<string> {
  const t0 = await page.evaluate(() => (window as Loose).__test.state().ut as number);
  const reasons = new Set<string>();
  await page.evaluate(() => (window as Loose).__test.setPaused(false));
  for (;;) {
    const r = await page.evaluate((i) => {
      const w = window as Loose;
      const res = w.__test.commands.setWarpLevel(i);
      const s = w.__test.state();
      return { ok: res.ok as boolean, reason: (res.reason ?? s.warp.limitedBy ?? '') as string, index: s.warp.index as number, onRails: s.warp.onRails as boolean, ut: s.ut as number };
    }, index);
    if (r.reason) reasons.add(r.reason);
    if (r.onRails === rails && r.index === index) break;
    if (r.ut - t0 > 120) throw new Error(`warp ${index}: not granted in 120 s of the clock (${[...reasons].join('; ')})`);
    const ut = r.ut;
    await page.waitForFunction((t) => (window as Loose).__test.state().ut >= t + 1 || (window as Loose).__test.state().warp.onRails, ut, { timeout: 60_000, polling: 'raf' });
  }
  await page.evaluate(() => (window as Loose).__test.setPaused(true));
  const t1 = await page.evaluate(() => (window as Loose).__test.state().ut as number);
  const line = `warp ${index} after ${(t1 - t0).toFixed(2)} s of the clock${reasons.size ? ` (${[...reasons].join('; ')})` : ''}`;
  console.log(`[nozzle] ${line}`);
  return line;
}

async function flight(page: Page, without: string): Promise<void> {
  const tag = without.includes('vfx') ? '-novfx' : '';
  await openPage(page, `/labs/integration/?hud=0&governor=off&without=${without}&sim=real&scenario=qa-trans-earth`, { timeoutMs: 240_000 });
  await assertDiscreteGpu(page);
  await page.evaluate(() => {
    const w = window as Loose;
    // From behind the nozzle, a little off its axis (the mission's chase view of 12-moon-soi-exit), in the
    // vessel's frame: the Lyra-A's exit is 4.2 m under the capsule's origin.
    w.__lab.camera.spec = { type: 'vessel', vesselId: 'active', offset: [0.5, -13.5, 0.8], lookAt: [0, -2.5, 0] };
    w.__lab.camera.settings.fovY = (32 * Math.PI) / 180;
    w.__test.commands.setSasEnabled(true);
  });
  await waitIdle(page, 30, 240_000);
  const arms = (process.env.NOZZLE_FLIGHT_ARMS ?? 'x1,physics,rails').split(',');
  if (arms.includes('backlit')) {
    // THE MISSION'S LIGHT: the engine cold (never fired in this page), the Sun pinned AHEAD OF THE NOSE - beyond the
    // craft, seen from behind it, as in out/screens/mission-menu/12-moon-soi-exit-chase.png - and, for the
    // difference, behind the camera.
    for (const [name, d] of [['ahead', [0.25, 1, 0.35]], ['behind', [0.45, -1, 0.6]]] as const) {
      await page.evaluate((v) => {
        const n = Math.hypot(v[0], v[1], v[2]);
        (window as Loose).__integration.setSunInVesselFrame({ x: v[0] / n, y: v[1] / n, z: v[2] / n });
        (window as Loose).__test.setPaused(true);
      }, d);
      const ut = await page.evaluate(() => (window as Loose).__test.state().ut as number);
      await flightShot(page, `flight${tag}-backlit-sun-${name}`, ut);
    }
    await page.evaluate(() => {
      (window as Loose).__integration.setSun(null);
      (window as Loose).__test.setPaused(false);
    });
  }
  if (arms.includes('still')) {
    // THE CRAFT HOLDING STILL AT ITS CUT (a burn flown on a steady attitude, as a maneuver node's): SAS off, the burn
    // through the centre of mass turns nothing, and the session grants rails the moment the engine has shut down.
    await page.evaluate(() => (window as Loose).__test.commands.setSasEnabled(false));
    const cut = await burnAndCut(page, 10);
    await setWarp(page, 5, true);
    await flightShot(page, `flight${tag}-still-rails-0s`, cut);
    await runTo(page, cut + 60, 60_000);
    await flightShot(page, `flight${tag}-still-rails-60s`, cut);
    await setWarp(page, 8, true);
    await runTo(page, cut + 3600, 60_000);
    await flightShot(page, `flight${tag}-still-rails-1h`, cut);
    await setWarp(page, 0, false);
    await page.evaluate(() => (window as Loose).__test.commands.setSasEnabled(true));
  }
  if (arms.includes('rails')) {
    const cut = await burnAndCut(page, 10);
    // At once onto rails, as the pilot warps the moment a burn is over.
    await setWarp(page, 5, true);
    await flightShot(page, `flight${tag}-rails-0s`, cut);
    await runTo(page, cut + 5, 60_000);
    await flightShot(page, `flight${tag}-rails-5s`, cut);
    await runTo(page, cut + 60, 60_000);
    await flightShot(page, `flight${tag}-rails-60s`, cut);
    await setWarp(page, 8, true);
    await runTo(page, cut + 3600, 60_000);
    await flightShot(page, `flight${tag}-rails-1h`, cut);
    await setWarp(page, 9, true);
    await runTo(page, cut + 86400, 120_000);
    await flightShot(page, `flight${tag}-rails-1d`, cut);
    await setWarp(page, 0, false);
  }
  if (arms.includes('x1')) {
    const cut = await burnAndCut(page, 10);
    await page.evaluate(() => (window as Loose).__test.setPaused(true));
    await flightShot(page, `flight${tag}-x1-0s`, cut);
    await runTo(page, cut + 5, 60_000);
    await flightShot(page, `flight${tag}-x1-5s`, cut);
    await runTo(page, cut + 60, 120_000);
    await flightShot(page, `flight${tag}-x1-60s`, cut);
  }
  if (arms.includes('physics')) {
    const cut = await burnAndCut(page, 10);
    await setWarp(page, 3, false);
    await flightShot(page, `flight${tag}-physics-0s`, cut);
    await runTo(page, cut + 5, 60_000);
    await flightShot(page, `flight${tag}-physics-5s`, cut);
    await runTo(page, cut + 60, 60_000);
    await flightShot(page, `flight${tag}-physics-60s`, cut);
    await setWarp(page, 0, false);
  }
}

test('a nozzle after cut-off: the flight and the lab', async ({ page }) => {
  test.setTimeout(19 * 60_000);
  // (The lab first: a flight arm that the session refuses does not cost the lab's pictures.)
  if (parts.includes('lab')) {
    const pick = process.env.NOZZLE_ENGINES?.split(',') ?? null;
    for (const e of LAB_ENGINES) if (!pick || pick.includes(e.name)) await labEngine(page, e);
  }
  if (parts.includes('flight')) {
    await flight(page, 'cockpit');
    if (process.env.NOZZLE_FLIGHT_WITHOUT) await flight(page, `cockpit,${process.env.NOZZLE_FLIGHT_WITHOUT}`);
  }
});
