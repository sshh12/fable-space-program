/**
 * Giants lab (planet-render): a camera at a chosen distance, phase angle and tilt about any body, the
 * universe's time frozen and settable. The frame's origin is put at the body (as a vessel in its sphere of
 * influence has it), so the body and its system are the frame's bodies. Features: the solid bodies as the lab
 * planet's spheres, the sky (stars, sun, far images), the atmosphere (the giants' shells) and the giants (decks,
 * rings).
 *
 *   ?giant=<body id>          the body (default jupiter)
 *   &radii=<n>                camera distance from the centre in equatorial radii (default 20)
 *   &alt=<m>                  ... or the camera's height over the deck (m): then it looks at the limb
 *   &phase=<deg>              phase angle (angle between the Sun and the camera seen from the body; default 0)
 *   &tilt=<deg>               the camera turned about the Sun's direction towards the body's north (default 0)
 *   &ut=<s>                   the universe's time (seconds since J2000; default the fake's)
 *   &giants=0 &atmosphere=0 &sky=0    switch a feature off (A/B)
 * plus every parameter of createLabApp (paused=1 freezes the time, deterministic, ev, fov, scale, governor, perf).
 * Specs drive the rest through window.__giants.
 */
import type { DefLibrary } from '@/core/contracts/defs';
import type { RenderFeature } from '@/core/contracts/render';
import type { SimSnapshot } from '@/core/contracts/sim';
import { createFakeSession, type FakeSession } from '@/core/fakes/fakeSession';
import { DEG, quat, v3, type Vec3 } from '@/core/math';
import { createAtmosphereFeature, type AtmosphereFeature } from '@/render/atmosphere';
import { createGiantsFeature, limbOutline, spheroidOf, type GiantsFeature } from '@/render/giants';
import { createLabApp, createLabPlanetFeature, lookRotation, type LabApp } from '@/render/core/lab';
import { createSkyFeature, type SkyFeature } from '@/render/sky';
import { createLabHeavy, type LabHeavy } from '../atmosphere/probes';

export interface GiantView {
  /** Distance from the centre in equatorial radii, or `altitude` (m over the deck's equator) for a view of the limb. */
  radii?: number;
  altitude?: number;
  phaseDeg: number;
  tiltDeg?: number;
  /**
   * Instead of phase and tilt: the camera at this elevation above the body's equatorial plane (deg; the ring
   * plane of a ringed body) and this azimuth from the Sun's meridian (deg, eastward).
   */
  ring?: { elevationDeg: number; azimuthDeg: number };
  fovDeg?: number;
  /** Where the camera looks: the body's centre (default), its limb (with `altitude`), or a point given by its offset from the centre in radii along the camera's right / up. */
  look?: 'centre' | 'limb';
  /** Turn the view from the centre (deg, right / up). */
  aimDeg?: [number, number];
}

export interface GiantsLab {
  app: LabApp;
  giants: GiantsFeature;
  atmosphere: AtmosphereFeature;
  sky: SkyFeature | null;
  heavy: LabHeavy;
  bodyId: string;
  view(v: GiantView): void;
  /** The limb of the deck in render pixels (x right, y down) under the unjittered projection of the last frame. */
  outline(n: number): { x: number; y: number }[];
  /** Luminance (cd/m^2) of render pixels: the HDR target before TAA, divided by the exposure. */
  readLuminance(rect: { x: number; y: number; width: number; height: number }, target?: 'hdr' | 'resolved'): Promise<{ width: number; height: number; data: Float32Array }>;
}

declare global {
  interface Window {
    __giants?: GiantsLab;
  }
}

const query = new URLSearchParams(location.search);
const num = (key: string, fallback: number): number => {
  const v = Number(query.get(key));
  return query.has(key) && Number.isFinite(v) ? v : fallback;
};

async function boot(): Promise<void> {
  const canvas = document.getElementById('viewport') as HTMLCanvasElement;
  const info = document.getElementById('info') as HTMLDivElement;
  const bodyId = query.get('giant') ?? 'jupiter';
  let giants!: GiantsFeature;
  let atmosphere!: AtmosphereFeature;
  let sky: SkyFeature | null = null;
  let heavy!: LabHeavy;
  let session!: FakeSession;

  const app = await createLabApp({
    canvas,
    name: 'giants',
    autoReady: false,
    sim: (defs: DefLibrary) => {
      if (!defs.bodies[bodyId]) throw new Error(`giants lab: no body "${bodyId}"`);
      session = createFakeSession(defs, { scene: 'lowOrbit', ...(query.has('ut') ? { ut: num('ut', 0) } : {}) });
      // The frame's origin at the body: it and its system are the frame's bodies (render core, frame/bodies.ts).
      session.setRenderRoot(bodyId);
      return session;
    },
    features: (defs) => {
      const list: RenderFeature[] = [];
      // Every body with a surface as a lab sphere (a backdrop); the bodies without one are the giants feature's.
      const solid = Object.values(defs.bodies).filter((b) => b.surface !== 'none' && !b.emission).map((b) => b.id);
      list.push(createLabPlanetFeature({ bodies: solid }));
      if (query.get('sky') !== '0') {
        // (stars=0: no stars and no Milky Way, for measures of a body's light against a black sky.)
        sky = query.get('stars') === '0' ? createSkyFeature({ stars: false, milkyWay: false }) : createSkyFeature();
        list.push(sky);
      }
      atmosphere = createAtmosphereFeature();
      if (query.get('atmosphere') !== '0') list.push(atmosphere);
      // The browser tests' page server serves only the JSON files under /defs/: the maps are read from the page
      // server's own path to data/defs (request lead-*, planet-render round 1).
      giants = createGiantsFeature({ mapsUrl: '/data/defs' });
      if (query.get('giants') !== '0') list.push(giants);
      // Ballast for perf specs (a GPU at the clock of a real frame; RENDER_API section 14).
      heavy = createLabHeavy(num('heavy', 0));
      list.push(heavy.feature);
      return list;
    },
    camera: { type: 'free', positionRoot: { x: 1e9, y: 0, z: 0 }, qViewToRoot: quat.identity() },
  });

  const place = (v: GiantView) => (snapshot: SimSnapshot): void => {
    const b = snapshot.bodies.find((x) => x.id === bodyId)!;
    const def = app.defs.bodies[bodyId]!;
    const a = def.shape?.equatorialRadius ?? def.radius;
    const axis = quat.rotate(b.qFixedToRoot, { x: 0, y: 0, z: 1 });
    const sun = b.sunDir;
    // A direction across the Sun's, as near to the equatorial plane as it gets; the phase turns the camera from the
    // Sun towards it, the tilt turns it about the Sun's direction towards the north.
    let across = v3.cross(axis, sun);
    if (v3.len(across) < 1e-6) across = v3.cross({ x: 1, y: 0, z: 0 }, sun);
    across = v3.normalize(across);
    const north = v3.cross(sun, across);
    const tilt = (v.tiltDeg ?? 0) * DEG;
    const side = v3.add(v3.scale(across, Math.cos(tilt)), v3.scale(north, Math.sin(tilt)));
    const ph = v.phaseDeg * DEG;
    let out = v3.normalize(v3.add(v3.scale(sun, Math.cos(ph)), v3.scale(side, Math.sin(ph))));
    if (v.ring) {
      const meridian = v3.normalize(v3.sub(sun, v3.scale(axis, v3.dot(sun, axis))));
      const east = v3.cross(axis, meridian);
      const el = v.ring.elevationDeg * DEG;
      const az = v.ring.azimuthDeg * DEG;
      out = v3.normalize(v3.add(v3.scale(v3.add(v3.scale(meridian, Math.cos(az)), v3.scale(east, Math.sin(az))), Math.cos(el)), v3.scale(axis, Math.sin(el))));
    }
    const dist = v.altitude !== undefined ? a + v.altitude : (v.radii ?? 20) * a;
    const eye = v3.addScaled(b.rRoot, out, dist);
    let forward = v3.neg(out);
    if (v.look === 'limb') {
      // Towards the deck's horizon, across the line to the Sun.
      const dip = Math.asin(Math.min(a / dist, 1));
      const level = v3.normalize(v3.sub(side, v3.scale(out, v3.dot(side, out))));
      forward = v3.normalize(v3.add(v3.scale(v3.neg(out), Math.cos(dip)), v3.scale(level, Math.sin(dip))));
    }
    // (Over the limb the local vertical is up: the horizon lies across the picture.)
    const upHint = v.look === 'limb' ? out : Math.abs(v3.dot(forward, axis)) > 0.98 ? side : axis;
    let q = lookRotation(forward, upHint);
    if (v.aimDeg) {
      const right = quat.rotate(q, { x: 1, y: 0, z: 0 });
      const up = quat.rotate(q, { x: 0, y: 1, z: 0 });
      const turned = quat.rotate(quat.mul(quat.fromAxisAngle(up, -v.aimDeg[0] * DEG), quat.fromAxisAngle(right, v.aimDeg[1] * DEG)), forward);
      q = lookRotation(turned, upHint);
    }
    app.camera.spec = { type: 'free', positionRoot: eye, qViewToRoot: q };
  };

  const lab: GiantsLab = {
    app,
    giants,
    atmosphere,
    sky,
    heavy,
    bodyId,
    view(v) {
      if (v.fovDeg) app.camera.settings.fovY = v.fovDeg * DEG;
      const at = place(v);
      at(app.snapshot());
      app.onFrame(at);
    },
    outline(n) {
      const f = app.renderer.frameContext!;
      const pose = f.bodyPose(bodyId);
      const pts = limbOutline(pose, spheroidOf(app.defs.bodies[bodyId]!), n);
      // Project with the frame's unjittered matrices (column-major; the view is a rotation of camera-relative points).
      const mul = (m: ArrayLike<number>, p: [number, number, number, number]): [number, number, number, number] => [0, 1, 2, 3].map((r) => m[r]! * p[0] + m[4 + r]! * p[1] + m[8 + r]! * p[2] + m[12 + r]! * p[3]) as [number, number, number, number];
      return pts.map((p: Vec3) => {
        const c = mul(f.projUnjittered, mul(f.view, [p.x, p.y, p.z, 1]));
        return { x: ((c[0] / c[3]) * 0.5 + 0.5) * f.renderSize[0], y: (0.5 - (c[1] / c[3]) * 0.5) * f.renderSize[1] };
      });
    },
    async readLuminance(rect, target = 'hdr') {
      const px = await app.renderer.readHdrPixels(target, rect);
      const e = app.renderer.exposureInfo().exposure;
      const data = new Float32Array(px.data.length);
      for (let i = 0; i < data.length; i++) data[i] = (i & 3) === 3 ? px.data[i]! : px.data[i]! / e;
      return { width: px.width, height: px.height, data };
    },
  };
  window.__giants = lab;
  lab.view({ radii: query.has('alt') ? undefined : num('radii', 20), altitude: query.has('alt') ? num('alt', 3e6) : undefined, phaseDeg: num('phase', 0), tiltDeg: num('tilt', 0), look: query.has('alt') ? 'limb' : 'centre' });

  if (query.get('hud') !== '0') {
    setInterval(() => {
      const p = app.renderer.perfSnapshot();
      const e = app.renderer.exposureInfo();
      const st = giants.status().find((s) => s.bodyId === bodyId);
      info.textContent =
        `giants lab   ${bodyId}   EV100 ${e.ev100.toFixed(2)}   gpu ${p.gpu.p50.toFixed(2)} ms\n` +
        `deck: ${st ? `${st.state}${st.error ? ` (${st.error})` : ''}, k ${st.normalisation?.factor.toFixed(3) ?? '-'} (rule ${st.normalisation?.ruleFactor.toFixed(3) ?? '-'})` : 'not a frame body'}`;
    }, 250);
  }
  await app.testApi.api.waitFrames(3);
  app.testApi.markReady(app.testApi.api.errors.length === 0);
}

boot().catch((err: unknown) => {
  console.error(err);
  window.__test?.errors.push(`giants lab boot: ${err instanceof Error ? err.message : String(err)}`);
});
