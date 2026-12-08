/**
 * Page-side helper of tools/footage/trailer.mjs (the shot-list recorder), injected after the page is ready, like
 * director.js. Installs `window.__trailer` with four parts:
 *
 *  - rec: the tab recorder. F9 (unbound in the game; not an "any key" on the menu's title) is the user gesture
 *    for getDisplayMedia({ preferCurrentTab }) and resumes the AudioContext. `begin(file, opts)` opens ONE
 *    MediaRecorder (HEVC in MP4 where Chrome has it, else H.264) whose chunks are POSTed once a second to the
 *    recorder's own Vite route; it resolves with the page time of the recorder's start, at which moment the
 *    camera clock and the frame-interval window start too (no round trip through node). `end()` resolves when
 *    the recorder has stopped and every chunk is uploaded.
 *  - cam: the camera path. Keys are eased per frame on requestAnimationFrame and written with
 *    `__test.setCameraOrbit` (it snaps, so every frame): chase keys {t, az, el, dist} (deg, m, in the chase rig's
 *    own frame: up = the local vertical, azimuth 0 = north in the navball's surface mode or the horizontal
 *    velocity in orbit mode, Y = up x X), or {t, look: 'sun'|'earth'|'moon'|<bodyId>|'prograde'|'retrograde'|
 *    'nadir'|'zenith', dazDeg, delDeg, dist} which puts the eye on the far side of the vessel from the named
 *    direction (it lies BEHIND the vessel in the frame), re-solved live from `__test.state()` (every frame by
 *    default: `geoEveryMs` 0; a re-solve every 200 ms was a 5 Hz sawtooth of 0.4-1.5 px in the takes);
 *    map keys {t, mapAz, mapEl, mapDist} (ROOT axes, distance from the focus surface). Optional per key: `fov`
 *    (deg; through `__test.setCinema` where the tree has it) and `ease` (the segment that ends at the key).
 *    GROUND keys (a camera on a tripod or a tracking mount; needs `setCinema({ anchor })`, src/app/cinema.ts):
 *    the path names `origin: { latDeg, lonDeg, alt, bodyId }` (a pad: alt = its elevation above the datum) and
 *    each key {t, ground: {east, north, height, asl?}, aim: 'vessel' | {east, north, up}, share, tilt, pan, fov}:
 *    the eye east/north of the origin (m) and `height` above the ground under it; the aim a place relative to the
 *    origin (up above its alt), `share` of the vessel's centre of mass in the aim (0 = the place, 1 = the vessel;
 *    default 1 for 'vessel' or no aim, else 0), `tilt` / `pan` the view turned up / right from the aim (deg).
 *    What a key leaves out it inherits; every number is eased (or splined) like the others. cam.stop() or a
 *    chase/map path lets the ground camera go (the orbit resumes).
 *  - raf: the display's frame intervals over the recording (or any window): count, hz, p50/p99/max, over 20/33/50 ms.
 *  - cursor: a visible DOM cursor that follows the page's mouse events (tab capture never shows the real one).
 *
 * The helper never touches the simulation: it writes only the camera (what the arrow keys and the wheel do) and
 * the cinema overrides of the footage flags.
 */
(() => {
  if (window.__trailer) return;
  const T = window.__test;
  const A = window.__app; // undefined on lab pages
  const DEG = Math.PI / 180;

  // ------------------------------------------------------------------------------------------ vectors
  const V = (x, y, z) => ({ x, y, z });
  const add = (a, b) => V(a.x + b.x, a.y + b.y, a.z + b.z);
  const sub = (a, b) => V(a.x - b.x, a.y - b.y, a.z - b.z);
  const mul = (a, k) => V(a.x * k, a.y * k, a.z * k);
  const dot = (a, b) => a.x * b.x + a.y * b.y + a.z * b.z;
  const cross = (a, b) => V(a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x);
  const len = (a) => Math.hypot(a.x, a.y, a.z);
  const norm = (a) => {
    const l = len(a);
    return l > 0 ? mul(a, 1 / l) : V(0, 0, 1);
  };
  const anyOrth = (a) => (Math.abs(a.x) < 0.9 ? norm(cross(a, V(1, 0, 0))) : norm(cross(a, V(0, 1, 0))));
  const rej = (a, n) => sub(a, mul(n, dot(a, n)));
  const clamp = (x, lo, hi) => (x < lo ? lo : x > hi ? hi : x);
  const wrapPi = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  const qrot = (q, v) => {
    const tx = 2 * (q.y * v.z - q.z * v.y);
    const ty = 2 * (q.z * v.x - q.x * v.z);
    const tz = 2 * (q.x * v.y - q.y * v.x);
    return V(v.x + q.w * tx + (q.y * tz - q.z * ty), v.y + q.w * ty + (q.z * tx - q.x * tz), v.z + q.w * tz + (q.x * ty - q.y * tx));
  };

  const TR = (window.__trailer = { version: 2, events: [], errors: [], warnings: [], radii: { earth: 6371000, moon: 1737400 } });
  const log = (type, data) => {
    if (TR.events.length < 5000) TR.events.push({ at: performance.now(), type, ...(data ?? {}) });
  };
  const warnOnce = new Set();
  const warn = (msg) => {
    if (warnOnce.has(msg)) return;
    warnOnce.add(msg);
    TR.warnings.push(msg);
  };
  const fail = (e) => {
    if (TR.errors.length < 50) TR.errors.push(String(e && e.stack ? e.stack : e));
  };
  TR.drain = () => {
    const e = TR.events;
    TR.events = [];
    return e;
  };
  TR.hasCinema = () => typeof T.setCinema === 'function';

  // ------------------------------------------------------------------------------------------ recorder
  const R = (TR.rec = { state: 'idle', mimeType: null, mbps: 24, bitrateMode: 'constant', supported: [], settings: null, errors: [], pending: 0, bytes: 0, chunks: 0, file: null, t0: 0, t1: 0, w: 2560, h: 1440 });
  let stream = null;
  let recorder = null;
  let queue = Promise.resolve();
  R.configure = ({ codec = 'auto', mbps = null, w = 2560, h = 1440, bitrateMode = 'constant' } = {}) => {
    const hevc = ['video/mp4;codecs=hvc1.1.6.L153.B0,opus', 'video/mp4;codecs=hvc1.1.6.L156.B0,opus', 'video/mp4;codecs=hvc1,opus', 'video/mp4;codecs=hev1.1.6.L153.B0,opus', 'video/mp4;codecs=hvc1.1.6.L153.B0,mp4a.40.2'];
    const h264 = ['video/mp4;codecs=avc1.640034,opus', 'video/mp4;codecs=avc1.640034,mp4a.40.2', 'video/mp4;codecs=avc1.640033,opus', 'video/mp4;codecs=avc1,opus', 'video/webm;codecs=h264,opus'];
    const other = ['video/mp4;codecs=av01.0.12M.08,opus', 'video/webm;codecs=av1,opus', 'video/webm;codecs=vp9,opus'];
    const all = [...hevc, ...h264, ...other];
    R.supported = all.filter((c) => MediaRecorder.isTypeSupported(c));
    const order = codec === 'h264' ? [...h264, ...other] : codec === 'hevc' ? hevc : all;
    R.mimeType = order.find((c) => R.supported.includes(c)) ?? null;
    const isHevc = /hvc1|hev1/.test(R.mimeType ?? '');
    // Chrome's hardware encoders land at about twice the request (record.mjs header): 24 HEVC -> ~45-65 Mbps.
    R.mbps = mbps !== null && mbps !== undefined ? Number(mbps) : isHevc ? 24 : 30;
    R.bitrateMode = bitrateMode;
    R.w = w;
    R.h = h;
    return { mimeType: R.mimeType, mbps: R.mbps, supported: R.supported.length };
  };
  window.addEventListener(
    'keydown',
    async (e) => {
      if (e.code !== 'F9' || R.state !== 'idle') return;
      R.state = 'requesting';
      try {
        stream = await navigator.mediaDevices.getDisplayMedia({
          video: { frameRate: { ideal: 60, max: 60 }, width: { ideal: R.w }, height: { ideal: R.h }, cursor: 'never' },
          audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false, suppressLocalAudioPlayback: true, channelCount: 2, sampleRate: 48000 },
          preferCurrentTab: true,
          selfBrowserSurface: 'include',
          surfaceSwitching: 'exclude',
          systemAudio: 'exclude',
        });
        const vt = stream.getVideoTracks()[0];
        const at = stream.getAudioTracks()[0];
        if (vt) vt.contentHint = 'detail';
        R.settings = { video: vt ? vt.getSettings() : null, audio: at ? at.getSettings() : null, label: vt ? vt.label : null };
        R.state = 'capturing';
      } catch (err) {
        R.state = 'error';
        R.errors.push(String(err));
      }
    },
    true,
  );
  const send = (file, blob) => {
    R.pending++;
    queue = queue
      .then(() => fetch(`/__trailer/chunk?file=${encodeURIComponent(file)}`, { method: 'POST', body: blob }))
      .then((r) => {
        if (!r.ok) throw new Error(`upload ${r.status}`);
      })
      .catch((e) => R.errors.push(String(e)))
      .finally(() => R.pending--);
  };
  /**
   * Open the file and start the recorder; at its start (page time t0) the camera clock starts at t0 + preroll
   * and the frame-interval window opens. Resolves with { t0, camT0, now }.
   */
  R.begin = (file, opts = {}) =>
    new Promise((resolve, reject) => {
      if (R.state !== 'capturing') return reject(new Error(`capture is ${R.state}`));
      if (!R.mimeType) return reject(new Error('no recorder format'));
      R.file = file;
      R.bytes = 0;
      R.chunks = 0;
      R.t0 = 0;
      R.t1 = 0;
      const preroll = Number(opts.preroll ?? 0);
      let rec;
      try {
        rec = new MediaRecorder(stream, { mimeType: R.mimeType, videoBitsPerSecond: R.mbps * 1e6, audioBitsPerSecond: 256000, videoKeyFrameIntervalDuration: 2000, videoBitrateMode: R.bitrateMode });
      } catch (e) {
        return reject(e);
      }
      recorder = rec;
      const timer = setTimeout(() => reject(new Error('the recorder did not start in 10 s')), 10000);
      rec.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          R.bytes += ev.data.size;
          R.chunks++;
          send(file, ev.data);
        }
      };
      rec.onstart = () => {
        clearTimeout(timer);
        const now = performance.now();
        R.t0 = now;
        R.state = 'recording';
        TR.raf.start(now);
        const camT0 = now + preroll * 1000;
        if (opts.startCam !== false) C.play(camT0);
        log('recStart', { file });
        resolve({ t0: now, camT0, now: performance.now() });
      };
      rec.onerror = (ev) => R.errors.push(`recorder: ${ev.error ? ev.error.name + ' ' + ev.error.message : ev}`);
      rec.onstop = () => {
        R.t1 = performance.now();
        R.state = 'capturing';
        log('recStop', { file });
        if (R.onStopped) R.onStopped();
      };
      rec.start(1000);
    });
  /** Stop the recorder and wait for every chunk to be uploaded. */
  R.end = () =>
    new Promise((resolve) => {
      const done = async () => {
        await queue;
        // (a chunk queued by the last dataavailable after the stop is in `queue` too)
        await queue;
        resolve({ bytes: R.bytes, chunks: R.chunks, t0: R.t0, t1: R.t1, pending: R.pending, errors: R.errors.slice() });
      };
      if (!recorder || recorder.state === 'inactive') return done();
      R.onStopped = () => {
        R.onStopped = null;
        done();
      };
      try {
        recorder.stop();
      } catch (e) {
        R.errors.push(String(e));
        done();
      }
    });

  // ------------------------------------------------------------------------------------------ frame intervals
  const F = (TR.raf = { measuring: false, ts: [], from: 0 });
  F.start = (from) => {
    F.ts = [];
    F.from = from ?? performance.now();
    F.measuring = true;
  };
  F.stats = () => {
    const ts = F.ts;
    const d = ts.slice(1).map((x, i) => x - ts[i]);
    const s = d.slice().sort((a, b) => a - b);
    const q = (p) => (s.length ? s[Math.min(s.length - 1, Math.floor(p * s.length))] : 0);
    const long = [];
    for (let i = 0; i < d.length; i++) if (d[i] > 20) long.push({ t: +((ts[i + 1] - F.from) / 1000).toFixed(3), ms: +d[i].toFixed(1) });
    return {
      frames: ts.length,
      hz: ts.length > 1 ? 1000 / ((ts[ts.length - 1] - ts[0]) / (ts.length - 1)) : 0,
      p50: q(0.5),
      p99: q(0.99),
      max: s.length ? s[s.length - 1] : 0,
      over20: d.filter((x) => x > 20).length,
      // (a missed vsync is a 33.3 ms interval)
      over33: d.filter((x) => x > 30).length,
      over50: d.filter((x) => x > 50).length,
      long: long.slice(0, 60),
    };
  };
  F.stop = () => {
    F.measuring = false;
    return F.stats();
  };
  /** 2 s (n frames) of the frame clock, outside any window: { hz, p50, max }. */
  F.clock = (n = 120) =>
    new Promise((res) => {
      const ts = [];
      const f = (t) => {
        ts.push(t);
        if (ts.length < n + 1) requestAnimationFrame(f);
        else {
          const d = ts.slice(1).map((x, i) => x - ts[i]).sort((a, b) => a - b);
          res({ hz: 1000 / ((ts[ts.length - 1] - ts[0]) / (ts.length - 1)), p50: d[d.length >> 1], max: d[d.length - 1], over20: d.filter((x) => x > 20).length });
        }
      };
      requestAnimationFrame(f);
    });

  // ------------------------------------------------------------------------------------------ geometry
  let geo = null;
  let geoAt = -1e9;
  /** The vessel the chase rig follows and the directions a 'look' key names (ROOT), from one state(). */
  function sample() {
    const s = T.state();
    if (!s) return null;
    const vid = s.followedVesselId ?? s.activeVesselId;
    const av = s.vessels.find((x) => x.id === vid) ?? s.vessels.find((x) => x.id === s.activeVesselId);
    if (!av) return null;
    const B = {};
    for (const b of s.bodies) B[b.id] = b;
    const body = B[av.bodyId];
    if (!body) return null;
    const com = add(av.rRoot, qrot(av.q, av.comLocal ?? V(0, 0, 0)));
    const up = norm(av.r);
    const pole = qrot(body.qFixedToRoot, V(0, 0, 1));
    const spin = body.spinRoot ?? V(0, 0, 0);
    return { ut: s.ut, mode: s.navball ? s.navball.mode : 'surface', bodyId: av.bodyId, starId: s.starId, B, com, up, pole, v: av.v, ground: sub(av.v, cross(spin, av.r)) };
  }
  /** The chase rig's reference frame (chaseReferenceFrame, src/camera/chaseRig.ts). */
  function rigFrame(g) {
    const u = g.up;
    if (g.mode !== 'surface') {
      const h = rej(g.v, u);
      const sp = len(h);
      if (sp > 1e-3 && sp > 1e-6 * len(g.v)) {
        const X = mul(h, 1 / sp);
        return { X, Y: cross(u, X), Z: u };
      }
    }
    let e = cross(g.pole, u);
    e = len(e) < 1e-9 ? anyOrth(u) : norm(e);
    const n = cross(u, e);
    return { X: n, Y: cross(u, n), Z: u };
  }
  /** Unit direction (ROOT) from the vessel toward what a 'look' key names; null when it cannot be resolved. */
  function lookDir(g, what) {
    switch (what) {
      case 'sun':
      case 'star':
        return g.B[g.starId] ? norm(sub(g.B[g.starId].rRoot, g.com)) : null;
      case 'prograde':
        return norm(g.v);
      case 'retrograde':
        return mul(norm(g.v), -1);
      case 'surfacePrograde':
        return norm(g.ground);
      case 'nadir':
      case 'down':
        return mul(g.up, -1);
      case 'zenith':
      case 'up':
        return g.up;
      default:
        return g.B[what] ? norm(sub(g.B[what].rRoot, g.com)) : null;
    }
  }
  TR.geo = () => {
    const g = sample();
    if (!g) return null;
    const fr = rigFrame(g);
    const out = { ut: g.ut, mode: g.mode, bodyId: g.bodyId, looks: {} };
    for (const w of ['sun', 'earth', 'moon', 'prograde', 'nadir']) {
      const d = lookDir(g, w);
      if (!d) continue;
      // The look direction in the rig frame (the eye goes opposite it), deg.
      out.looks[w] = { az: +(Math.atan2(dot(d, fr.Y), dot(d, fr.X)) / DEG).toFixed(2), el: +(Math.asin(clamp(dot(d, fr.Z), -1, 1)) / DEG).toFixed(2) };
    }
    // How far the Sun stands from the vessel's body's disc (deg; negative = behind it, eclipsed).
    const star = g.B[g.starId];
    const body = g.B[g.bodyId];
    if (star && body) {
      const toBody = sub(body.rRoot, g.com);
      const dB = len(toBody);
      const R = Number(TR.radii[g.bodyId] ?? 6371000);
      const ang = Math.acos(clamp(dot(norm(sub(star.rRoot, g.com)), norm(toBody)), -1, 1)) / DEG;
      out.sunFromLimbDeg = +(ang - Math.asin(clamp(R / dB, 0, 1)) / DEG).toFixed(2);
    }
    return out;
  };

  // ------------------------------------------------------------------------------------------ camera path
  const EASE = {
    linear: (u) => u,
    smoothstep: (u) => u * u * (3 - 2 * u),
    inOutSine: (u) => 0.5 - 0.5 * Math.cos(Math.PI * u),
    inSine: (u) => 1 - Math.cos((Math.PI * u) / 2),
    outSine: (u) => Math.sin((Math.PI * u) / 2),
    inOutQuad: (u) => (u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2),
    inOutCubic: (u) => (u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2),
    inOutQuint: (u) => (u < 0.5 ? 16 * u ** 5 : 1 - Math.pow(-2 * u + 2, 5) / 2),
    outCubic: (u) => 1 - Math.pow(1 - u, 3),
    inCubic: (u) => u * u * u,
  };
  const easeOf = (name) => EASE[name] ?? EASE.inOutSine;
  const C = (TR.cam = { mode: 'off', keys: [], ease: 'inOutSine', interp: 'eased', smooth: 0, t0: 0, last: null, applied: 0, skipped: 0, lastFov: null, geoEveryMs: 0 });
  /**
   * Load a camera spec { keys, ease, interp: 'eased'|'spline', smooth (s), geoEveryMs }. `geoEveryMs`: how often a
   * look key's directions are solved again, ms (default 0: every frame).
   */
  C.load = (spec) => {
    const keys = (spec.keys ?? []).map((k) => ({ ...k })).sort((a, b) => (a.t ?? 0) - (b.t ?? 0));
    if (!keys.length) throw new Error('camera: no keys');
    let kind = null;
    const ground = spec.origin !== undefined || keys.some((k) => k.ground !== undefined);
    for (const k of keys) {
      k.t = Number(k.t ?? 0);
      // The rig a key names by its fields; a key with none of them ({t}, {t, fov}) names no rig and takes the
      // path's (a map path may begin with {t: 0}).
      const map = k.mapAz !== undefined || k.mapEl !== undefined || k.mapDist !== undefined;
      const chase = k.az !== undefined || k.el !== undefined || k.dist !== undefined || k.look !== undefined || k.rel !== undefined;
      const kk = ground ? 'ground' : map ? 'map' : chase ? 'chase' : null;
      if (kk === null) continue;
      if (kind && kk !== kind) throw new Error('camera: chase and map keys cannot be mixed in one path');
      kind = kk;
    }
    // (A path none of whose keys names a rig is a chase path: it holds the chase camera where it stands.)
    kind = kind ?? 'chase';
    for (const k of keys) k.kind = kind;
    // A ground camera in force is let go by a path of another kind (the orbit resumes under it).
    if (kind !== 'ground') releaseAnchor();
    if (kind === 'ground') return loadGround(spec, keys);
    // The camera as it stands now, in the chase rig's frame (deg, m): what `rel` keys turn from (the game's
    // default framing, unless the setup moved the camera), and what the first key inherits.
    C.start = null;
    if (kind === 'chase') {
      try {
        const g = sample();
        const c = T.camera();
        if (g && c && c.positionRoot) {
          const rel = sub(c.positionRoot, g.com);
          const dir = norm(rel);
          const fr = rigFrame(g);
          C.start = { az: Math.atan2(dot(dir, fr.Y), dot(dir, fr.X)) / DEG, el: Math.asin(clamp(dot(dir, fr.Z), -1, 1)) / DEG, dist: len(rel), mode: g.mode };
        }
      } catch (e) {
        fail(e);
      }
      if (keys.some((k) => k.rel) && !C.start) throw new Error('camera: rel keys need the camera and the vessel (state() / camera() gave none)');
    }
    // Inherit what a key leaves out from the key before it (the first from the camera as it is).
    let prev = null;
    if (kind === 'chase') {
      const fr = A ? A.chaseFraming() : null;
      prev = C.start ? { az: C.start.az, el: C.start.el, dist: C.start.dist } : { el: 10, dist: fr ? fr.distance : 140 };
    } else {
      // The map eye about the vessel's body (the map's focus by default): ROOT azimuth, elevation, height.
      prev = { mapEl: 20, mapDist: 2e7, mapAz: 0 };
      try {
        const g = sample();
        const c = T.camera();
        if (g && c && c.positionRoot && g.B[g.bodyId]) {
          const rel = sub(c.positionRoot, g.B[g.bodyId].rRoot);
          const l = len(rel);
          prev = { mapAz: Math.atan2(rel.y, rel.x) / DEG, mapEl: Math.asin(clamp(rel.z / l, -1, 1)) / DEG, mapDist: Math.max(1e5, l - Number(TR.radii[g.bodyId] ?? 6371000)) };
          C.start = { ...prev };
        }
      } catch (e) {
        fail(e);
      }
    }
    for (const k of keys) {
      if (k.rel && kind === 'chase') {
        // Azimuth turned from the camera's at load; elevation and distance absolute (else the start's).
        k.az = C.start.az + Number(k.az ?? 0);
        if (k.el === undefined) k.el = C.start.el;
        if (k.dist === undefined) k.dist = C.start.dist;
      }
      if (kind === 'chase') {
        if (k.look === undefined && k.az === undefined) k.az = prev.az ?? 0;
        if (k.look === undefined && k.el === undefined) k.el = prev.el;
        if (k.dist === undefined) k.dist = prev.dist;
      } else {
        if (k.mapAz === undefined) k.mapAz = prev.mapAz;
        if (k.mapEl === undefined) k.mapEl = prev.mapEl;
        if (k.mapDist === undefined) k.mapDist = prev.mapDist;
      }
      if (k.fov === undefined && prev.fov !== undefined) k.fov = prev.fov;
      prev = k;
    }
    if (keys.some((k) => k.fov !== undefined) && !TR.hasCinema()) warn('camera: fov keys need __test.setCinema (not in this tree); fov ignored');
    C.keys = keys;
    C.kind = kind;
    C.ease = spec.ease ?? 'inOutSine';
    C.interp = spec.interp ?? 'eased';
    C.smooth = Number(spec.smooth ?? 0);
    C.geoEveryMs = Number(spec.geoEveryMs ?? 0);
    C.needsGeo = keys.some((k) => k.look !== undefined);
    geo = C.needsGeo ? sample() : geo;
    geoAt = performance.now();
    C.mode = 'off';
    C.cur = null;
    C.applied = 0;
    C.skipped = 0;
    C.lastFov = null;
    // A chase path beyond the stock 3 km limit asks the cinema overrides for room (where the tree has them).
    const maxDist = Math.max(...keys.map((k) => (kind === 'chase' ? Number(k.dist) : 0)));
    if (kind === 'chase' && maxDist > 3000) {
      if (TR.hasCinema()) {
        try {
          T.setCinema({ chaseMax: Math.ceil(maxDist * 1.05) });
          log('cinema', { chaseMax: Math.ceil(maxDist * 1.05) });
        } catch (e) {
          fail(e);
        }
      } else warn(`camera: dist ${maxDist} m is past the chase rig's 3000 m and the tree has no setCinema (clamped)`);
    }
    return { kind, keys: keys.length, needsGeo: C.needsGeo, span: keys[keys.length - 1].t - keys[0].t, start: C.start, resolved: keys.map((k) => ({ t: k.t, az: k.az, el: k.el, dist: k.dist, look: k.look, mapAz: k.mapAz, mapEl: k.mapEl, mapDist: k.mapDist, fov: k.fov })) };
  };
  C.hold = () => {
    C.mode = 'hold';
  };
  C.play = (t0) => {
    C.t0 = t0 ?? performance.now();
    C.mode = C.keys.length ? 'play' : 'off';
  };
  C.stop = () => {
    C.mode = 'off';
    releaseAnchor();
  };
  /** Let a ground camera go (setCinema anchor null): the chase orbit resumes. */
  function releaseAnchor() {
    if (!C.anchorOn) return;
    C.anchorOn = false;
    try {
      T.setCinema({ anchor: null });
      log('cinema', { anchor: null });
    } catch (e) {
      fail(e);
    }
  }
  // ---- ground paths: G = [east, north, height, aimEast, aimNorth, aimUp, share, tilt, pan] (m, m, m, m, m, m, 0..1, deg, deg)
  const G_FIELDS = ['east', 'north', 'height', 'aimEast', 'aimNorth', 'aimUp', 'share', 'tilt', 'pan'];
  function loadGround(spec, keys) {
    const o = spec.origin;
    if (!o || !Number.isFinite(Number(o.latDeg)) || !Number.isFinite(Number(o.lonDeg))) throw new Error('camera: a ground path needs origin { latDeg, lonDeg, alt }');
    if (!TR.hasCinema()) throw new Error('camera: ground keys need __test.setCinema (not in this tree)');
    C.origin = { latDeg: Number(o.latDeg), lonDeg: Number(o.lonDeg), alt: Number(o.alt ?? 0), bodyId: String(o.bodyId ?? 'earth') };
    let prev = { east: 0, north: -2000, height: 2, asl: false, aimEast: 0, aimNorth: 0, aimUp: 0, share: 1, tilt: 0, pan: 0, fov: undefined };
    for (const k of keys) {
      const g = { ...prev };
      if (k.ground) {
        for (const f of ['east', 'north', 'height']) if (k.ground[f] !== undefined) g[f] = Number(k.ground[f]);
        if (k.ground.asl !== undefined) g.asl = !!k.ground.asl;
      }
      if (k.aim === 'vessel') g.share = 1;
      else if (k.aim && typeof k.aim === 'object') {
        g.aimEast = Number(k.aim.east ?? g.aimEast);
        g.aimNorth = Number(k.aim.north ?? g.aimNorth);
        g.aimUp = Number(k.aim.up ?? g.aimUp);
        if (k.share === undefined) g.share = 0;
      }
      if (k.share !== undefined) g.share = Number(k.share);
      if (k.tilt !== undefined) g.tilt = Number(k.tilt);
      if (k.pan !== undefined) g.pan = Number(k.pan);
      if (k.fov !== undefined) g.fov = Number(k.fov);
      if (G_FIELDS.some((f) => !Number.isFinite(g[f]))) throw new Error(`camera: ground key at t ${k.t} has a field that is not a number`);
      k.G = G_FIELDS.map((f) => g[f]);
      k.asl = g.asl;
      k.fov = g.fov;
      prev = g;
    }
    C.keys = keys;
    C.kind = 'ground';
    C.ease = spec.ease ?? 'inOutSine';
    C.interp = spec.interp ?? 'eased';
    C.smooth = Number(spec.smooth ?? 0);
    C.geoEveryMs = Number(spec.geoEveryMs ?? 0);
    C.needsGeo = false;
    C.mode = 'off';
    C.cur = null;
    C.applied = 0;
    C.skipped = 0;
    C.lastFov = null;
    C.start = null;
    return { kind: 'ground', keys: keys.length, needsGeo: false, span: keys[keys.length - 1].t - keys[0].t, origin: C.origin, resolved: keys.map((k) => ({ t: k.t, ...Object.fromEntries(G_FIELDS.map((f, i) => [f, k.G[i]])), asl: k.asl, fov: k.fov })) };
  }
  /** The ground path's vector and fov at camera time t (eased segments or the time-eased Hermite spline). */
  function evaluateGround(t) {
    const ks = C.keys;
    const n = G_FIELDS.length;
    if (ks.length === 1 || t <= ks[0].t) return { G: ks[0].G.slice(), fov: ks[0].fov, asl: ks[0].asl };
    if (t >= ks[ks.length - 1].t) return { G: ks[ks.length - 1].G.slice(), fov: ks[ks.length - 1].fov, asl: ks[ks.length - 1].asl };
    const fovOf = (k) => (k.fov === undefined ? NaN : k.fov);
    if (C.interp === 'spline' && ks.length > 2) {
      const tf = ks[0].t;
      const tl = ks[ks.length - 1].t;
      const tt = tf + easeOf(C.ease)((t - tf) / (tl - tf)) * (tl - tf);
      let i = 0;
      while (i < ks.length - 2 && tt > ks[i + 1].t) i++;
      const h = ks[i + 1].t - ks[i].t;
      const u = h > 0 ? (tt - ks[i].t) / h : 1;
      const h00 = 2 * u ** 3 - 3 * u ** 2 + 1;
      const h10 = u ** 3 - 2 * u ** 2 + u;
      const h01 = -2 * u ** 3 + 3 * u ** 2;
      const h11 = u ** 3 - u ** 2;
      const tan = (j, f) => (j === 0 || j === ks.length - 1 ? 0 : (f(ks[j + 1]) - f(ks[j - 1])) / (ks[j + 1].t - ks[j - 1].t));
      const herm = (f) => h00 * f(ks[i]) + h10 * h * tan(i, f) + h01 * f(ks[i + 1]) + h11 * h * tan(i + 1, f);
      const G = [];
      for (let j = 0; j < n; j++) G.push(herm((k) => k.G[j]));
      const fv = herm(fovOf);
      return { G, fov: Number.isFinite(fv) ? fv : ks[i + 1].fov, asl: ks[i + 1].asl };
    }
    let i = 0;
    while (i < ks.length - 2 && t > ks[i + 1].t) i++;
    const a = ks[i];
    const b = ks[i + 1];
    const span = b.t - a.t;
    const u = span > 0 ? easeOf(b.ease ?? C.ease)(clamp((t - a.t) / span, 0, 1)) : 1;
    const G = a.G.map((x, j) => x + (b.G[j] - x) * u);
    const fov = a.fov !== undefined && b.fov !== undefined ? a.fov + (b.fov - a.fov) * u : b.fov;
    return { G, fov, asl: b.asl };
  }
  /** Write the ground camera for one evaluated value (setCinema anchor, and the fov when it has moved). */
  function applyGround(v) {
    const o = C.origin;
    const R = Number(TR.radii[o.bodyId] ?? 6371000);
    const lat = (north) => o.latDeg + north / R / DEG;
    const lon = (east) => o.lonDeg + east / (R * Math.cos(o.latDeg * DEG)) / DEG;
    const [east, north, height, aimEast, aimNorth, aimUp, share, tilt, pan] = v.G;
    const anchor = {
      bodyId: o.bodyId,
      latDeg: lat(north),
      lonDeg: lon(east),
      height,
      asl: !!v.asl,
      aim: { latDeg: lat(aimNorth), lonDeg: lon(aimEast), alt: o.alt + aimUp },
      vesselShare: clamp(share, 0, 1),
      tiltDeg: tilt,
      panDeg: pan,
    };
    const opts = { anchor };
    if (v.fov !== undefined && Number.isFinite(v.fov) && (C.lastFov === null || Math.abs(v.fov - C.lastFov) > 0.002)) {
      opts.fov = v.fov;
      C.lastFov = v.fov;
    }
    T.setCinema(opts);
    if (!C.anchorOn) log('cinema', { anchor: 'on' });
    C.anchorOn = true;
  }
  /** One key resolved to { az, el, logd, fov } (rad, m), live for 'look' keys. */
  function resolveKey(k) {
    if (k.kind === 'map') return { az: k.mapAz * DEG, el: k.mapEl * DEG, logd: Math.log(Math.max(1, k.mapDist)), fov: k.fov };
    if (k.look !== undefined) {
      if (!geo) return null;
      const d = lookDir(geo, k.look);
      if (!d) {
        warn(`camera: look '${k.look}' is not a body or direction of this page`);
        return null;
      }
      const eye = mul(d, -1);
      const fr = rigFrame(geo);
      const az = Math.atan2(dot(eye, fr.Y), dot(eye, fr.X)) + Number(k.dazDeg ?? 0) * DEG;
      const el = clamp(Math.asin(clamp(dot(eye, fr.Z), -1, 1)) + Number(k.delDeg ?? 0) * DEG, -89 * DEG, 89 * DEG);
      return { az, el, logd: Math.log(Math.max(0.1, k.dist)), fov: k.fov, look: true };
    }
    return { az: k.az * DEG, el: k.el * DEG, logd: Math.log(Math.max(0.1, k.dist)), fov: k.fov };
  }
  /** The path's value at camera time t (s): eased segments, or a time-eased Hermite spline through the keys. */
  function evaluate(t) {
    const ks = C.keys;
    const rs = ks.map(resolveKey);
    if (rs.some((r) => r === null)) return null;
    // Unwrap: 'look' keys take the turn nearest to the key before; az keys keep the turns given (360 = a full orbit).
    for (let i = 1; i < rs.length; i++) if (rs[i].look || rs[i - 1].look) rs[i].az = rs[i - 1].az + wrapPi(rs[i].az - rs[i - 1].az);
    if (rs.length === 1 || t <= ks[0].t) return rs[0];
    if (t >= ks[ks.length - 1].t) return rs[rs.length - 1];
    const tf = ks[0].t;
    const tl = ks[ks.length - 1].t;
    if (C.interp === 'spline' && ks.length > 2) {
      const tt = tf + easeOf(C.ease)((t - tf) / (tl - tf)) * (tl - tf);
      let i = 0;
      while (i < ks.length - 2 && tt > ks[i + 1].t) i++;
      const h = ks[i + 1].t - ks[i].t;
      const u = h > 0 ? (tt - ks[i].t) / h : 1;
      const h00 = 2 * u ** 3 - 3 * u ** 2 + 1;
      const h10 = u ** 3 - 2 * u ** 2 + u;
      const h01 = -2 * u ** 3 + 3 * u ** 2;
      const h11 = u ** 3 - u ** 2;
      const tan = (j, f) => {
        if (j === 0 || j === ks.length - 1) return 0;
        return (f(rs[j + 1]) - f(rs[j - 1])) / (ks[j + 1].t - ks[j - 1].t);
      };
      const herm = (f) => h00 * f(rs[i]) + h10 * h * tan(i, f) + h01 * f(rs[i + 1]) + h11 * h * tan(i + 1, f);
      const out = { az: herm((r) => r.az), el: herm((r) => r.el), logd: herm((r) => r.logd) };
      if (rs[i].fov !== undefined && rs[i + 1].fov !== undefined) out.fov = herm((r) => r.fov);
      return out;
    }
    let i = 0;
    while (i < ks.length - 2 && t > ks[i + 1].t) i++;
    const a = rs[i];
    const b = rs[i + 1];
    const span = ks[i + 1].t - ks[i].t;
    const u = span > 0 ? easeOf(ks[i + 1].ease ?? C.ease)(clamp((t - ks[i].t) / span, 0, 1)) : 1;
    const out = { az: a.az + (b.az - a.az) * u, el: a.el + (b.el - a.el) * u, logd: a.logd + (b.logd - a.logd) * u };
    if (a.fov !== undefined && b.fov !== undefined) out.fov = a.fov + (b.fov - a.fov) * u;
    else if (b.fov !== undefined) out.fov = b.fov;
    return out;
  }
  let lastTick = performance.now();
  function camTick(now) {
    const dt = Math.min(0.1, Math.max(0, (now - lastTick) / 1000));
    lastTick = now;
    if (C.mode === 'off' || !C.keys.length) return;
    if (C.needsGeo && now - geoAt > C.geoEveryMs) {
      geo = sample();
      geoAt = now;
    }
    const t = C.mode === 'hold' ? C.keys[0].t : Math.max(0, (now - C.t0) / 1000);
    if (C.kind === 'ground') {
      const gv = evaluateGround(t);
      if (C.smooth > 0 && C.cur && C.cur.G && C.mode === 'play') {
        const k = 1 - Math.exp(-dt / C.smooth);
        gv.G = C.cur.G.map((x, j) => x + (gv.G[j] - x) * k);
      }
      C.cur = gv;
      if ((A ? A.viewMode() : 'chase') !== 'chase') {
        C.skipped++;
        return;
      }
      applyGround(gv);
      C.applied++;
      C.last = { t: +t.toFixed(3), ...Object.fromEntries(G_FIELDS.map((f, i) => [f, +gv.G[i].toFixed(3)])), fov: gv.fov };
      return;
    }
    const target = evaluate(t);
    if (!target) {
      C.skipped++;
      return;
    }
    let cur = target;
    if (C.smooth > 0 && C.cur && C.mode === 'play') {
      const k = 1 - Math.exp(-dt / C.smooth);
      cur = { az: C.cur.az + (target.az - C.cur.az) * k, el: C.cur.el + (target.el - C.cur.el) * k, logd: C.cur.logd + (target.logd - C.cur.logd) * k, fov: target.fov };
    }
    C.cur = cur;
    // Only the rig the path is for: a chase path does nothing in the map or the cockpit, and the other way round.
    const view = A ? A.viewMode() : 'chase';
    if (view !== C.kind) {
      C.skipped++;
      return;
    }
    T.setCameraOrbit(cur.az, cur.el, Math.exp(cur.logd));
    C.applied++;
    C.last = { t: +t.toFixed(3), az: +(cur.az / DEG).toFixed(3), el: +(cur.el / DEG).toFixed(3), dist: +Math.exp(cur.logd).toFixed(2), fov: cur.fov };
    if (cur.fov !== undefined && TR.hasCinema() && (C.lastFov === null || Math.abs(cur.fov - C.lastFov) > 0.005)) {
      try {
        T.setCinema({ fov: cur.fov });
        C.lastFov = cur.fov;
      } catch (e) {
        fail(e);
      }
    }
  }

  // ------------------------------------------------------------------------------------------ cursor
  const K = (TR.cursor = { installed: false, x: 0, y: 0 });
  K.install = (opts = {}) => {
    if (K.installed) return;
    K.installed = true;
    const el = document.createElement('div');
    el.setAttribute('data-trailer-cursor', '');
    const size = Number(opts.size ?? 30);
    el.style.cssText = `position:fixed;left:0;top:0;width:${size}px;height:${size}px;z-index:2147483647;pointer-events:none;transform:translate(-100px,-100px);will-change:transform;filter:drop-shadow(0 1px 2px rgba(0,0,0,.65));`;
    el.innerHTML = `<svg viewBox="0 0 24 24" width="${size}" height="${size}"><path d="M3 2 L3 19.5 L7.6 15.4 L10.6 22 L13.6 20.7 L10.7 14.2 L17 14.2 Z" fill="#fff" stroke="#111" stroke-width="1.3" stroke-linejoin="round"/></svg>`;
    const ring = document.createElement('div');
    ring.style.cssText = 'position:fixed;left:0;top:0;width:34px;height:34px;margin:-17px 0 0 -17px;border-radius:50%;border:2px solid rgba(255,255,255,.9);z-index:2147483646;pointer-events:none;opacity:0;transform:translate(-100px,-100px) scale(.4);';
    (document.documentElement || document.body).appendChild(ring);
    (document.documentElement || document.body).appendChild(el);
    const move = (x, y) => {
      K.x = x;
      K.y = y;
      el.style.transform = `translate(${x - 3}px,${y - 2}px)`;
    };
    const pulse = () => {
      ring.animate(
        [
          { opacity: 0.95, transform: `translate(${K.x}px,${K.y}px) scale(.35)` },
          { opacity: 0, transform: `translate(${K.x}px,${K.y}px) scale(1.25)` },
        ],
        { duration: 420, easing: 'ease-out' },
      );
    };
    document.addEventListener('mousemove', (e) => move(e.clientX, e.clientY), true);
    document.addEventListener('mousedown', pulse, true);
    if (opts.x !== undefined) move(opts.x, opts.y);
    else move(innerWidth * 0.5, innerHeight * 0.62);
  };

  // ------------------------------------------------------------------------------------------ the frame loop
  let lastMilestones = A ? A.brief().milestones.length : 0;
  let lastHud = A ? A.hudVisible() : null;
  let lastView = A ? A.viewMode() : null;
  function tick(now) {
    requestAnimationFrame(tick);
    if (F.measuring) F.ts.push(now);
    try {
      camTick(now);
      if (A && R.state === 'recording') {
        const b = A.brief();
        if (b.milestones.length !== lastMilestones) {
          for (const id of b.milestones.slice(lastMilestones)) log('milestone', { id, met: b.met, alt: b.altitudeAsl });
          lastMilestones = b.milestones.length;
        }
        const h = A.hudVisible();
        if (h !== lastHud) {
          log('hud', { on: h });
          lastHud = h;
        }
        if (b.viewMode !== lastView) {
          log('view', { mode: b.viewMode });
          lastView = b.viewMode;
        }
      }
    } catch (e) {
      fail(e);
    }
  }
  requestAnimationFrame(tick);
})();
