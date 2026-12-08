#!/usr/bin/env node
/**
 * The trailer's shot-list recorder: films a JSON list of shots of the REAL game, one MP4 per shot, in the
 * installed Chrome (headless, real WebGPU on the discrete GPU), capturing the whole tab (canvas + DOM HUD) and
 * its audio with getDisplayMedia({ preferCurrentTab }) + MediaRecorder, as tools/footage/record.mjs does.
 *
 *   node tools/dev/heavy.mjs --class=gpu -- node tools/footage/trailer.mjs --shots=out/trailer/test-shots.json
 *   node tools/dev/heavy.mjs --class=gpu -- node tools/footage/trailer.mjs --shots=list.json --only=s07-liftoff-low --rehearse --retake-on-hitch=2
 *
 * Options:
 *   --shots=<file.json>        the list: an array of shots, or { "defaults": {...}, "shots": [...] } (required)
 *   --only=id1,id2             only these shots            --from=<id>   start at this shot (list order)
 *   --rehearse                 run each shot once unrecorded first (warms shaders and pipelines), then record it
 *   --retake-on-hitch[=N]      record again (up to N times, default 2) while any frame interval of the recording
 *                              is over --hitch-ms (30: a missed vsync is 33.3 ms); the take with the fewest hitches becomes <id>.mp4
 *   --retries=N                attempts again after an error (default 1)
 *   --mbps=24                  the recorder's REQUEST; --codec=auto|hevc|h264; --bitrate-mode=constant|variable.
 *                              (Chrome 158 on this machine IGNORES the request: its hardware HEVC/H.264 encode is
 *                              constant-quality - ~14-15 Mbps on game scenes, ~105 Mbps on noise, for 8, 24 or 80.)
 *   --width=2560 --height=1440 --out=out/trailer/shots   --profile=out/trailer/chrome-profile
 *   --no-post                  skip ffprobe / still / contact sheet / black-frame scan
 *   --dry                      validate the list and print the URLs, launch nothing
 *   --no-record                run every shot as a rehearsal only (boot, settle, setup, camera, timeline; no file)
 *
 * Per shot it writes, in --out: <id>.mp4 (the take), <id>.json (URL, flags found in the tree, timings, settle,
 * recorder, frame intervals, the game's perf window and long intervals, errors, ffprobe numbers, rejected takes),
 * <id>.events.jsonl (steps, keys, HUD, views, milestones; `t` = ms from the file's start, as edit.mjs reads),
 * <id>.png (a still from the middle of the recorded window) and <id>.contact.jpg (8 frames). A shot that fails
 * is logged and the list goes on. _summary.json lists every shot of the run.
 *
 * One Vite server (the worktree, hmr off, no watcher) and ONE browser with a PERSISTENT profile (the WebGPU
 * pipeline cache stays warm across shots and runs); a fresh tab per shot, closed after it. The machine's GPU
 * perf mutex is held for the whole run and the display is kept awake (the frame clock falls to 57.5 Hz without).
 * The capture is armed with F9 right after the boot (so the settle and the frame-clock check run with it on).
 *
 * Measured 2026-12-05 (Chrome 158, RTX 5090, 2560x1440): boot 10-19 s (qa-leo 10-17, lunar-direct pad 18,
 * shell lab 3 + 8-10 to its title), settle as configured (orbit calm by ~15 s, the pad by ~25 s), rAF 60.00 Hz
 * with no interval over 20 ms in orbit or at lift-off, files 60.06-60.09 fps HEVC + Opus 48 kHz. Known game-side
 * spikes the per-shot report shows: one dropped CAPTURE frame (a 26-32 ms timestamp gap) ~70 ms after the
 * LIFTOFF milestone in every take; the shell lab's 180-470 ms freezes after the title's click and as the hub's
 * hero arrives (every take, rehearsed or not: start such shots after the transition, or cut around them).
 *
 * ================================================================================== THE SHOT FORMAT (JSON)
 * The list: [shot, ...] or { "defaults": { ...any shot fields, merged under each shot (params/settle/record
 * merged key by key; setup/camera/timeline/page taken whole when the shot has none) }, "shots": [shot, ...] }.
 * A shot:
 * {
 *   "id": "s07-liftoff-low",          unique, [A-Za-z0-9._-]; the files are <id>.mp4/.json/.events.jsonl/.png
 *   "page": "app" | "shell-lab" | "<lab name>" | "/path/",   app = the game page "/?..."; shell-lab = "/labs/shell/?..."
 *   "params": { "scenario": "lunar-direct", "view": "chase", "hud": 0, "pilot": 1, "pilotwarp": 0, "fov": 40,
 *               "chasemax": 20000, "mapmax": 1e13, ... },     the URL query (true -> 1, false -> 0, null dropped).
 *               app pages always get scale=1&governor=off&pilotlabel=0&capturepill=0&calibrate=0 (a param of the
 *               shot overrides); other pages get governor=off only (on the shell lab `scale` is the UI's scale).
 *   "settle": { "minSeconds": 20 (lab 4), "maxSeconds": 120, "calmPolls": 3, "evTolerance": 0.15,
 *               "streamMax": 8, "idle": false, "postSeconds": 1.5, "postMaxSeconds": 30 },
 *        boot settle, polled every 0.5 s after __test.ready (and, on the shell lab, the title with its call to
 *        action): app = terrain resident to the wanted level, stream queued+loading+uploading < streamMax, no
 *        shader or texture load pending, the atmosphere's work done, no feature starting, |ev100-target| <
 *        evTolerance (or the exposure standing still: a pinned one), no view blend (and __test.isIdle() if idle: true); shell-lab = the hero neither gliding
 *        nor arriving and the exposure on target. Calm for calmPolls polls AND minSeconds elapsed; at
 *        maxSeconds it goes on anyway and says so (live flight may never be idle). After the setup and the
 *        camera's first key: a short settle (exposure, blends, loads, stream) of postSeconds..postMaxSeconds.
 *   "setup": [ step, ... ],            run before the take (after the boot settle)
 *   "camera": { "keys": [ key, ... ], "ease": "inOutSine", "interp": "eased" | "spline", "smooth": 0 },
 *        Played per frame in the page on requestAnimationFrame (setCameraOrbit snaps: it is written every frame).
 *        The camera stands at the first key from the end of the setup (held there, re-solved live) and the
 *        path's clock starts with the recording (+ record.preroll). Before the first key's t it holds the first
 *        key, after the last it holds the last. "eased": each segment eased on its own (the key's "ease", else
 *        the path's) - the camera rests at every key; "spline": one Hermite spline through all keys (no stop at
 *        inner keys), the path's "ease" applied to its time as a whole. "smooth": a low-pass of tau seconds
 *        over the result (0 = none). Eases: linear smoothstep inOutSine inSine outSine inOutQuad inOutCubic
 *        inOutQuint outCubic inCubic.
 *   key (chase rig; one path is all chase or all map):
 *        { "t": s, "az": deg, "el": deg, "dist": m, "fov"?: deg, "ease"?: name }
 *            in the chase rig's own frame (setCameraOrbit): up = the local vertical; az 0 = north in the
 *            navball's surface mode, = the horizontal velocity in orbit (and target) mode; az 90 = the
 *            direction up x X (west, or left of the track); el above the local horizontal (+-89); dist from
 *            the centre of mass, clamped by the game to [the craft's min, 3000 m or chasemax / setCinema].
 *            az values are taken as given (0 -> 360 = a whole turn round the craft).
 *        { "t": s, "rel": true, "az": ddeg, "el"?: deg, "dist"?: m }
 *            az TURNED FROM the camera's azimuth when the path is loaded (the game's default framing - on the
 *            pad 70 deg off the trench on the sunlit side, clear of the tower - unless the setup moved it);
 *            el / dist absolute, else the camera's at load.
 *        { "t": s, "look": "sun"|"earth"|"moon"|<bodyId>|"prograde"|"retrograde"|"surfacePrograde"|"nadir"|"zenith",
 *          "dazDeg": 0, "delDeg": 0, "dist": m }
 *            the eye on the far side of the vessel from that direction, so it lies BEHIND the vessel in the
 *            frame, offset by dazDeg (about the local vertical) and delDeg (positive: the eye higher, the thing
 *            higher in the frame); re-solved from __test.state() every frame (camera.geoEveryMs, ms; default 0).
 *        Left out: az/el/dist inherit from the key before (the first key from the camera as it stands);
 *        fov inherits too. fov needs __test.setCinema (else ignored with a warning). A chase path with a dist
 *        over 3000 m raises the chase limit through setCinema({ chaseMax }) by itself.
 *   key (map rig): { "t": s, "mapAz": deg, "mapEl": deg, "mapDist": m, "fov"?: deg }  ROOT axes (az about +Z,
 *        el above the ROOT equator), distance from the focus surface (1e5 .. 2e9 m, or mapmax / setCinema).
 *   A key with no field of either rig ({"t": 0}, {"t": 2, "fov": 30}) takes the rig of the path's other keys.
 *        A path only writes the rig it is for: a chase path does nothing while the map or cockpit is shown.
 *   "timeline": [ { "t": s, ...step }, ... ],   steps at t seconds of the path's clock (= the recording's
 *        start + preroll), in order; a step that takes time (a mouse glide, a wait) delays those after it,
 *        and a step more than 0.25 s late is reported. { "optional": true } on a step: its failure is a warning.
 *   "record": { "seconds": 10, "preroll": 0, "postroll": 0.4, "startWhen": "<JS predicate>", "startTimeout": 600,
 *               "mbps"?: n, "codec"?: "auto"|"hevc"|"h264", "bitrateMode"?: "constant"|"variable" },
 *        the file holds preroll + seconds + postroll; startWhen (polled every frame) holds the start until true;
 *        mbps / codec / bitrateMode override the command line's for this shot.
 *   "notes": "what the shot must show"
 * }
 * step (setup or timeline):
 *   {"eval": "<JS expression in the page>"}  awaited if a promise; its value is logged; { ok: false } -> warning
 *   {"waitFor": "<JS predicate>", "timeout": 60}             {"wait": seconds}
 *   {"key": "KeyC"} (a Playwright key press: real input)     {"key": "KeyE", "hold": 2.0} (held 2 s)
 *   {"text": "PLOVER-7", "delay": 70} (typed)                {"view": "chase"|"cockpit"|"map"} (__test.setView)
 *   {"warp": <WARP_LEVELS index 0..12>}                      {"pilot": "start"|"stop"}
 *   {"hud": true|false} (a real F2 press when the HUD differs; 0.7 s apart at least)
 *   {"cinema": {"fov": 30, "chaseMax": 20000, "mapMax": 1e13, "flare": true, "mapFlare": false}} (__test.setCinema)
 *   {"pictureStop": {...} | [...]} (__app.setPictureStops)   {"resume": true} (__app.resumeFromPictureStop)
 *   {"camera": { keys... }} a new camera path from this moment (its key times count from the step)
 *   {"fakeCursor": true | {"x":..,"y":..,"size":30}}  a visible DOM cursor following the page's mouse events
 *   {"mouse": {"move": [x, y] | "to": "<css selector>", "ax": 0.5, "ay": 0.5, "seconds": 0.8, "steps": 30,
 *              "down": true, "up": true, "click": true, "dblclick": true, "wheel": dy, "wheelSteps": 1,
 *              "wheelSeconds": 0, "button": "left"}}   (CSS px; the move glides eased over `seconds`; order:
 *              down, move, up, click, dblclick, wheel - a drag is {"down":true,"move":[..],"up":true})
 *   {"settle": { ...settle fields, "post": true|false }}    {"screenshot": "name"} (setup only: <id>-name.png)
 *   {"note": "..."}
 * ==================================================================================
 */
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { createServer } from 'vite';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const arg = (name, def) => {
  const a = process.argv.find((x) => x === `--${name}` || x.startsWith(`--${name}=`));
  if (!a) return def;
  return a.includes('=') ? a.slice(a.indexOf('=') + 1) : true;
};
const SHOTS_FILE = arg('shots', null);
const ONLY = arg('only', null) ? String(arg('only')).split(',').map((s) => s.trim()).filter(Boolean) : null;
const FROM = arg('from', null);
const REHEARSE = Boolean(arg('rehearse', false));
const RETAKE_ARG = arg('retake-on-hitch', null);
const RETAKES = RETAKE_ARG === null ? 0 : RETAKE_ARG === true ? 2 : Math.max(0, Number(RETAKE_ARG));
// A missed vsync shows as a 33.3 ms interval: anything over 30 ms is a repeated frame.
const HITCH_MS = Number(arg('hitch-ms', 30));
const RETRIES = Number(arg('retries', 1));
const MBPS = arg('mbps', null) === null ? null : Number(arg('mbps'));
const CODEC = String(arg('codec', 'auto'));
const BITRATE_MODE = String(arg('bitrate-mode', 'constant'));
const W = Number(arg('width', 2560));
const H = Number(arg('height', 1440));
const OUT = path.resolve(repoRoot, String(arg('out', 'out/trailer/shots')));
const PROFILE = path.resolve(repoRoot, String(arg('profile', 'out/trailer/chrome-profile')));
const POST = !arg('no-post', false);
const DRY = Boolean(arg('dry', false));
const NO_RECORD = Boolean(arg('no-record', false));
const FFDIR = process.env.FFMPEG_DIR ?? 'C:/Users/Shriv/AppData/Local/Microsoft/WinGet/Packages/Gyan.FFmpeg_Microsoft.Winget.Source_8wekyb3d8bbwe/ffmpeg-8.1.1-full_build/bin';
const FFMPEG = path.join(FFDIR, process.platform === 'win32' ? 'ffmpeg.exe' : 'ffmpeg');
const FFPROBE = path.join(FFDIR, process.platform === 'win32' ? 'ffprobe.exe' : 'ffprobe');

const tRun = Date.now();
const say = (...m) => console.log(`[${((Date.now() - tRun) / 60000).toFixed(1)} min]`, ...m);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const secs = (ms) => +(ms / 1000).toFixed(2);

if (!SHOTS_FILE) {
  console.error('usage: node tools/footage/trailer.mjs --shots=<file.json> [--only=a,b] [--from=id] [--rehearse] [--retake-on-hitch[=N]] [--mbps=24] [--width=2560 --height=1440]');
  process.exit(2);
}

// ------------------------------------------------------------------------------------------ the list
const listRaw = JSON.parse(fs.readFileSync(path.resolve(repoRoot, SHOTS_FILE), 'utf8'));
const listDefaults = Array.isArray(listRaw) ? {} : (listRaw.defaults ?? {});
const allShots = (Array.isArray(listRaw) ? listRaw : listRaw.shots).map((s) => normalise(s, listDefaults));
const ids = new Set();
for (const s of allShots) {
  if (ids.has(s.id)) throw new Error(`duplicate shot id ${s.id}`);
  ids.add(s.id);
}
let shots = allShots;
if (FROM) {
  const i = shots.findIndex((s) => s.id === FROM);
  if (i < 0) throw new Error(`--from: no shot ${FROM}`);
  shots = shots.slice(i);
}
if (ONLY) {
  for (const id of ONLY) if (!ids.has(id)) throw new Error(`--only: no shot ${id}`);
  shots = shots.filter((s) => ONLY.includes(s.id));
}

/** A shot with its defaults filled in (the list's `defaults` are merged under each shot). */
function normalise(s0, d) {
  const s = { ...d, ...s0, params: { ...(d.params ?? {}), ...(s0.params ?? {}) }, settle: { ...(d.settle ?? {}), ...(s0.settle ?? {}) }, record: { ...(d.record ?? {}), ...(s0.record ?? {}) } };
  if (!s.id || !/^[A-Za-z0-9._-]+$/.test(s.id)) throw new Error(`bad shot id ${JSON.stringify(s0.id)}`);
  s.page = s.page ?? 'app';
  const lab = s.page !== 'app';
  s.settle = { minSeconds: lab ? 4 : 20, maxSeconds: 120, calmPolls: 3, evTolerance: 0.15, streamMax: 8, idle: false, postSeconds: 1.5, postMaxSeconds: 30, ...s.settle };
  s.record = { seconds: 10, preroll: 0, postroll: 0.4, startTimeout: 600, ...s.record };
  s.setup = s.setup ?? [];
  s.timeline = (s.timeline ?? []).map((x, i) => ({ ...x, _i: i })).sort((a, b) => (a.t ?? 0) - (b.t ?? 0) || a._i - b._i);
  return s;
}

function urlOf(s, base) {
  const p = new URLSearchParams();
  const pathOf = s.page === 'app' ? '/' : s.page === 'shell-lab' ? '/labs/shell/' : s.page.startsWith('/') ? s.page : `/labs/${s.page}/`;
  // The clean-footage switches. (On the shell lab `scale` is the UI's scale and there is no pilot label: governor only.)
  const fixed = s.page === 'app' ? { scale: 1, governor: 'off', pilotlabel: 0, capturepill: 0, calibrate: 0 } : { governor: 'off' };
  const all = { ...fixed, ...s.params };
  for (const [k, v] of Object.entries(all)) {
    if (v === null || v === undefined || v === false && k === 'pilot') continue;
    p.set(k, v === true ? '1' : v === false ? '0' : String(v));
  }
  return `${base}${pathOf}?${p.toString()}`;
}

// ------------------------------------------------------------------------------------------ the tree
/** The footage flags another agent adds to the tree, found in its sources (URL params) — the page is asked at runtime too. */
function detectFlags() {
  const read = (rel) => {
    try {
      return fs.readFileSync(path.join(repoRoot, rel), 'utf8');
    } catch {
      return '';
    }
  };
  const walk = (dir, out = []) => {
    for (const e of fs.readdirSync(path.join(repoRoot, dir), { withFileTypes: true })) {
      const rel = path.join(dir, e.name);
      if (e.isDirectory()) walk(rel, out);
      else if (/\.(ts|js)$/.test(e.name)) out.push(read(rel));
    }
    return out;
  };
  const appText = [...walk('src/app'), ...walk('src/camera'), ...walk('src/pilot')].join('\n');
  const q = (name) => new RegExp(`['"\`]${name}['"\`]`).test(appText);
  return { pilotwarp: q('pilotwarp'), chasemax: q('chasemax'), mapmax: q('mapmax'), fov: /\.get\(\s*['"`]fov['"`]\s*\)|['"`]fov['"`]\s*[,)\]]/.test(appText), setCinema: /setCinema/.test(appText) };
}
const git = (...a) => spawnSync('git', a, { cwd: repoRoot, encoding: 'utf8' }).stdout?.trim() ?? '';
const TREE = { head: git('rev-parse', '--short', 'HEAD'), dirty: git('status', '--porcelain', '--', 'src', 'data/defs', 'tools/footage').split('\n').filter(Boolean) };
const FLAGS = detectFlags();
say(`tree ${TREE.head} (${TREE.dirty.length} changed under src, data/defs, tools/footage); footage flags in the sources: ${JSON.stringify(FLAGS)}`);
say(`${shots.length} shot(s): ${shots.map((s) => s.id).join(', ')}${REHEARSE ? '; rehearsed' : ''}${RETAKES ? `; up to ${RETAKES} retake(s) on a hitch over ${HITCH_MS} ms` : ''}`);

function flagWarnings(s) {
  const w = [];
  const p = s.params ?? {};
  if ('pilotwarp' in p && !FLAGS.pilotwarp) w.push('pilotwarp is not in this tree: the pilot flies with its physics warp');
  if ('chasemax' in p && !FLAGS.chasemax) w.push('chasemax is not in this tree: the chase camera stops at 3000 m');
  if ('mapmax' in p && !FLAGS.mapmax) w.push('mapmax is not in this tree: the map stops at 2e9 m');
  if ('fov' in p && !FLAGS.fov) w.push('fov is not in this tree: the stock field of view');
  return w;
}

if (DRY) {
  for (const s of shots) {
    console.log(`${s.id}\n  ${urlOf(s, 'http://127.0.0.1:PORT')}\n  setup ${s.setup.length}, camera keys ${s.camera?.keys?.length ?? 0}, timeline ${s.timeline.length}, record ${s.record.seconds} s${flagWarnings(s).map((x) => `\n  WARNING ${x}`).join('')}`);
  }
  process.exit(0);
}
fs.mkdirSync(OUT, { recursive: true });
fs.mkdirSync(PROFILE, { recursive: true });

// ------------------------------------------------------------------------------------------ GPU lock + display
const lockFile = path.join(os.tmpdir(), 'fable-gpu-perf.lock');
async function takeGpuLock() {
  for (;;) {
    try {
      const fd = fs.openSync(lockFile, 'wx');
      fs.writeSync(fd, String(process.pid));
      fs.closeSync(fd);
      return;
    } catch (e) {
      if (e.code !== 'EEXIST' && e.code !== 'EPERM') throw e;
      let stale = false;
      try {
        const pid = parseInt(fs.readFileSync(lockFile, 'utf8'), 10);
        if (!pid) stale = Date.now() - fs.statSync(lockFile).mtimeMs > 5000;
        else process.kill(pid, 0);
      } catch (k) {
        stale = k.code === 'ESRCH';
      }
      if (stale) {
        try {
          fs.unlinkSync(lockFile);
        } catch {}
        continue;
      }
      await sleep(500);
    }
  }
}
const releaseGpuLock = () => {
  try {
    if (fs.readFileSync(lockFile, 'utf8') === String(process.pid)) fs.unlinkSync(lockFile);
  } catch {}
};
// The display's vertical blank is the frame clock; asleep it falls to ~57.5 Hz (record.mjs, harness keepDisplayAwake).
const KEEP_AWAKE_PS = `
$ErrorActionPreference = 'Stop'
Add-Type -Namespace Fable -Name Power -MemberDefinition @'
[DllImport("kernel32.dll")] public static extern uint SetThreadExecutionState(uint esFlags);
[DllImport("kernel32.dll")] public static extern uint GetTickCount();
[DllImport("user32.dll")] public static extern void mouse_event(uint dwFlags, int dx, int dy, uint dwData, System.UIntPtr dwExtraInfo);
[DllImport("user32.dll")] public static extern bool GetLastInputInfo(ref LASTINPUTINFO plii);
[StructLayout(LayoutKind.Sequential)] public struct LASTINPUTINFO { public uint cbSize; public uint dwTime; }
'@
$lii = New-Object Fable.Power+LASTINPUTINFO
$lii.cbSize = [System.Runtime.InteropServices.Marshal]::SizeOf($lii)
[void][Fable.Power]::GetLastInputInfo([ref]$lii)
$idle = [int](([Fable.Power]::GetTickCount() - $lii.dwTime) / 1000)
[Fable.Power]::mouse_event(1, 1, 0, 0, [System.UIntPtr]::Zero)
[Fable.Power]::mouse_event(1, -1, 0, 0, [System.UIntPtr]::Zero)
[void][Fable.Power]::SetThreadExecutionState([uint32]2147483651)
if ($idle -gt 60) { Start-Sleep -Milliseconds 3000 }
[Console]::Out.WriteLine("awake idle=$idle")
[Console]::Out.Flush()
while ($null -ne [Console]::In.ReadLine()) { }
`;
async function keepDisplayAwake() {
  if (process.platform !== 'win32') return () => undefined;
  const child = spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-EncodedCommand', Buffer.from(KEEP_AWAKE_PS, 'utf16le').toString('base64')], { stdio: ['pipe', 'pipe', 'pipe'], windowsHide: true });
  const release = () => {
    try {
      child.stdin.end();
    } catch {}
    setTimeout(() => {
      if (child.exitCode === null) child.kill();
    }, 2000).unref();
  };
  const ready = await new Promise((resolve) => {
    let out = '';
    const timer = setTimeout(() => resolve(null), 20_000);
    child.stdout.on('data', (d) => {
      out += d.toString('utf8');
      const m = /awake idle=(\d+)/.exec(out);
      if (m) {
        clearTimeout(timer);
        resolve(m[1]);
      }
    });
    child.on('error', () => resolve(null));
    child.on('exit', () => resolve(null));
  });
  if (ready === null) {
    say('WARNING: the display could not be kept awake (the frame clock may run at 57.5 Hz)');
    release();
    return () => undefined;
  }
  say(`display kept awake (it had been idle ${ready} s)`);
  return release;
}

// ------------------------------------------------------------------------------------------ server
// The private Vite server: no HMR and no watcher (an edit by someone else cannot reload a take), one route that
// appends the recorder's chunks to a file in OUT.
const uploadPlugin = {
  name: 'trailer-upload',
  configureServer(server) {
    server.middlewares.use((req, res, next) => {
      if (!req.url || !req.url.startsWith('/__trailer/')) return next();
      const u = new URL(req.url, 'http://local');
      const file = (u.searchParams.get('file') ?? '').replace(/[^a-zA-Z0-9._-]/g, '');
      if (req.method !== 'POST' || u.pathname !== '/__trailer/chunk' || !file) {
        res.statusCode = 400;
        return res.end('bad request');
      }
      const ws = fs.createWriteStream(path.join(OUT, file), { flags: 'a' });
      req.pipe(ws);
      ws.on('finish', () => res.end('ok'));
      ws.on('error', (e) => {
        res.statusCode = 500;
        res.end(String(e));
      });
    });
  },
};
const server = await createServer({
  root: repoRoot,
  configFile: path.join(repoRoot, 'vite.config.ts'),
  logLevel: 'error',
  plugins: [uploadPlugin],
  server: { port: 0, strictPort: false, host: '127.0.0.1', hmr: false, watch: null },
});
await server.listen();
const BASE = `http://127.0.0.1:${server.httpServer.address().port}`;
say(`vite on ${BASE} serving ${repoRoot}`);

const HELPER = fs.readFileSync(path.join(repoRoot, 'tools', 'footage', 'trailerCam.js'), 'utf8');

// ------------------------------------------------------------------------------------------ browser
await takeGpuLock();
const releaseDisplay = await keepDisplayAwake();
let context = null;
let anchor = null;
let current = null; // { page, recording }
const ARGS = [
  '--disable-background-timer-throttling',
  '--disable-renderer-backgrounding',
  '--disable-backgrounding-occluded-windows',
  '--disable-features=CalculateNativeWinOcclusion',
  '--force_high_performance_gpu',
  '--autoplay-policy=no-user-gesture-required',
  '--enable-webgpu-developer-features',
  '--auto-accept-this-tab-capture',
  `--window-size=${W},${H}`,
];
async function launch() {
  const t0 = Date.now();
  context = await chromium.launchPersistentContext(PROFILE, {
    channel: 'chrome',
    headless: true,
    // Playwright mutes headless audio by default; the tab's audio is captured (and suppressed locally) instead.
    ignoreDefaultArgs: ['--mute-audio'],
    args: ARGS,
    viewport: { width: W, height: H },
    deviceScaleFactor: 1,
  });
  // The persistent context's first tab stays open and blank (the browser lives while a tab does); shots get their own.
  anchor = context.pages()[0] ?? (await context.newPage());
  context.on('close', () => {
    context = null;
  });
  say(`chrome (persistent profile ${path.relative(repoRoot, PROFILE)}) up in ${secs(Date.now() - t0)} s`);
}
const cleanup = async () => {
  try {
    await context?.close();
  } catch {}
  releaseDisplay();
  releaseGpuLock();
  try {
    await server.close();
  } catch {}
};
let interrupted = false;
process.on('SIGINT', async () => {
  if (interrupted) process.exit(130);
  interrupted = true;
  say('SIGINT: finishing the open file and closing');
  try {
    if (current?.recording) await current.page.evaluate(() => window.__trailer.rec.end());
  } catch {}
  await cleanup();
  process.exit(130);
});

// ------------------------------------------------------------------------------------------ ffmpeg
function run(cmd, args) {
  const r = spawnSync(cmd, args, { encoding: 'utf8', maxBuffer: 256 * 1024 * 1024, windowsHide: true });
  if (r.status !== 0) throw new Error(`${path.basename(cmd)} failed (${r.status}): ${(r.stderr || '').slice(-800)}`);
  return r.stdout;
}
const haveFfmpeg = fs.existsSync(FFMPEG) && fs.existsSync(FFPROBE);
if (POST && !haveFfmpeg) say(`WARNING: no ffmpeg at ${FFDIR} (FFMPEG_DIR): no probe, stills or contact sheets`);

/** What the file holds: codecs, size, duration, rate, and the video's timestamp gaps (dropped or doubled frames). */
function probeFile(file) {
  const j = JSON.parse(run(FFPROBE, ['-v', 'error', '-show_entries', 'format=duration,bit_rate,size:stream=index,codec_type,codec_name,profile,width,height,avg_frame_rate,r_frame_rate,sample_rate,channels', '-of', 'json', file]));
  const v = (j.streams ?? []).find((s) => s.codec_type === 'video');
  const a = (j.streams ?? []).find((s) => s.codec_type === 'audio');
  const pts = run(FFPROBE, ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'packet=pts_time', '-of', 'csv=p=0', file])
    .split(/\r?\n/)
    .map(Number)
    .filter((x) => Number.isFinite(x))
    .sort((x, y) => x - y);
  const d = pts.slice(1).map((x, i) => x - pts[i]);
  const gaps = [];
  for (let i = 0; i < d.length; i++) if (d[i] > 1.5 / 60) gaps.push({ t: +pts[i].toFixed(3), ms: +(d[i] * 1000).toFixed(1) });
  const sd = d.slice().sort((x, y) => x - y);
  return {
    duration: Number(j.format?.duration ?? 0),
    mbps: +((Number(j.format?.bit_rate ?? 0) || 0) / 1e6).toFixed(1),
    bytes: Number(j.format?.size ?? 0),
    video: v ? { codec: v.codec_name, profile: v.profile, width: v.width, height: v.height, avgFrameRate: v.avg_frame_rate, rFrameRate: v.r_frame_rate } : null,
    audio: a ? { codec: a.codec_name, sampleRate: Number(a.sample_rate), channels: a.channels } : null,
    frames: pts.length,
    fps: pts.length > 1 ? +((pts.length - 1) / (pts[pts.length - 1] - pts[0])).toFixed(3) : 0,
    frameMsP50: sd.length ? +(sd[sd.length >> 1] * 1000).toFixed(2) : 0,
    frameMsMax: sd.length ? +(sd[sd.length - 1] * 1000).toFixed(1) : 0,
    gaps: gaps.length,
    gapList: gaps.slice(0, 30),
  };
}
/** The still from the middle, an 8-frame contact sheet, and the black stretches of the file. */
function postProcess(file, id, mid, duration) {
  const out = {};
  const still = path.join(OUT, `${id}.png`);
  run(FFMPEG, ['-v', 'error', '-y', '-ss', mid.toFixed(3), '-i', file, '-frames:v', '1', still]);
  out.still = path.relative(repoRoot, still);
  const n = 8;
  const contact = path.join(OUT, `${id}.contact.jpg`);
  const inputs = [];
  const labels = [];
  for (let i = 0; i < n; i++) {
    const t = Math.max(0, Math.min(duration - 0.05, (duration * (i + 0.5)) / n));
    inputs.push('-ss', t.toFixed(3), '-i', file);
    labels.push(t);
  }
  const font = 'C\\:/Windows/Fonts/consola.ttf';
  const parts = labels.map((t, i) => `[${i}:v]scale=640:-2,drawtext=fontfile='${font}':text='${t.toFixed(2)}s':x=6:y=6:fontsize=20:fontcolor=yellow:box=1:boxcolor=black@0.6[v${i}]`);
  const filter = `${parts.join(';')};${labels.map((_, i) => `[v${i}]`).join('')}xstack=inputs=${n}:layout=0_0|w0_0|w0+w1_0|w0+w1+w2_0|0_h0|w0_h0|w0+w1_h0|w0+w1+w2_h0[o]`;
  run(FFMPEG, ['-v', 'error', '-y', ...inputs, '-filter_complex', filter, '-map', '[o]', '-frames:v', '1', '-q:v', '3', contact]);
  out.contact = path.relative(repoRoot, contact);
  // Black stretches (>= 2 frames, 98% of pixels under 10% luma), on a small copy of every frame.
  const r = spawnSync(FFMPEG, ['-v', 'info', '-hide_banner', '-i', file, '-an', '-vf', 'scale=320:-2,blackdetect=d=0.03:pix_th=0.10:pic_th=0.98', '-f', 'null', '-'], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, windowsHide: true });
  out.black = [...(r.stderr ?? '').matchAll(/black_start:([\d.]+) black_end:([\d.]+) black_duration:([\d.]+)/g)].map((m) => ({ start: Number(m[1]), end: Number(m[2]), dur: Number(m[3]) }));
  return out;
}

// ------------------------------------------------------------------------------------------ settling
const PROBE_APP = (opt) => {
  const A = window.__app;
  const T = window.__test;
  const r = A.terrainResidency();
  const s = A.terrainStats().stream;
  const l = A.renderLoads();
  const e = A.exposure();
  return {
    terrain: !r || (r.resident >= r.wanted && r.residentLevel >= r.wantedLevel),
    residency: r,
    stream: (s.queued ?? 0) + (s.loading ?? 0) + (s.uploading ?? 0),
    shaders: l.shaders.pending,
    tex: l.textures.pending,
    atmo: l.atmosphere.done >= l.atmosphere.total,
    starting: A.starting(),
    dEv: Math.abs(e.ev100 - e.targetEv100),
    ev: e.ev100,
    blending: A.viewBlending(),
    idle: T.isIdle(),
    busy: opt.verbose ? A.busyFeatures() : undefined,
    arriving: opt.verbose ? A.arriving() : undefined,
  };
};
const PROBE_LAB = () => {
  const S = window.__shell;
  const T = window.__test;
  const out = { idle: T.isIdle() };
  if (S) {
    const h = S.hero();
    const e = S.exposure();
    Object.assign(out, { state: S.hooks().state, gliding: h.gliding, arriving: h.arriving, dEv: Math.abs(e.ev100 - e.targetEv100), ev: e.ev100 });
  }
  return out;
};
/** Wait until the picture is calm (see the format doc); `post` = after the setup: the exposure, blends and loads only. */
async function settle(page, shot, o, post = false) {
  const minS = post ? Number(o.postSeconds ?? 1.5) : Number(o.minSeconds);
  const maxS = post ? Number(o.postMaxSeconds ?? 30) : Number(o.maxSeconds);
  const lab = shot.page !== 'app';
  const t0 = Date.now();
  let calm = 0;
  let last = null;
  let reason = '';
  let prevEv = null;
  for (;;) {
    await sleep(500);
    last = await page.evaluate(lab ? PROBE_LAB : PROBE_APP, { verbose: false });
    // The exposure is calm on its target, or standing still: a camera that pins it (the menu's EV 14) never
    // meets the meter's target.
    const evStill = prevEv !== null && last.ev !== undefined && Math.abs(last.ev - prevEv) < 0.01;
    prevEv = last.ev ?? null;
    if (last.dEv !== undefined && evStill) last.dEv = Math.min(last.dEv, 0);
    let ok;
    if (lab) {
      ok = last.gliding !== true && last.arriving !== true && (last.dEv === undefined || last.dEv < o.evTolerance) && (!o.idle || last.idle);
      reason = `gliding ${last.gliding} arriving ${last.arriving} dEv ${last.dEv?.toFixed(3)} idle ${last.idle}`;
    } else if (post) {
      ok = last.dEv < o.evTolerance && !last.blending && last.shaders === 0 && last.tex === 0 && last.stream < o.streamMax;
      reason = `dEv ${last.dEv.toFixed(3)} blending ${last.blending} shaders ${last.shaders} tex ${last.tex} stream ${last.stream}`;
    } else {
      ok = last.terrain && last.stream < o.streamMax && last.shaders === 0 && last.tex === 0 && last.atmo && last.starting.length === 0 && last.dEv < o.evTolerance && !last.blending && (!o.idle || last.idle);
      reason = `terrain ${last.terrain} stream ${last.stream} shaders ${last.shaders} tex ${last.tex} atmo ${last.atmo} starting ${last.starting.join('|')} dEv ${last.dEv.toFixed(3)} blending ${last.blending} idle ${last.idle}`;
    }
    calm = ok ? calm + 1 : 0;
    const waited = (Date.now() - t0) / 1000;
    if (waited >= minS && calm >= (post ? 2 : o.calmPolls)) return { ok: true, seconds: +waited.toFixed(1), last };
    if (waited >= maxS) {
      const v = await page.evaluate(lab ? PROBE_LAB : PROBE_APP, { verbose: true });
      return { ok: false, seconds: +waited.toFixed(1), last: v, reason };
    }
  }
}

// ------------------------------------------------------------------------------------------ steps
/** Run one step (setup or timeline). ctx: { page, shot, events, log, mouse, hudPressAt, phase, t() }. */
async function runStep(ctx, step) {
  const { page } = ctx;
  const ev = (type, data) => ctx.events.push({ wall: Date.now(), type, ...data });
  const name = Object.keys(step).find((k) => !['t', '_i', 'timeout', 'hold', 'steps', 'delay', 'seconds', 'optional'].includes(k)) ?? '?';
  ev('step', { step: name, phase: ctx.phase, spec: JSON.stringify(step).slice(0, 300) });
  if ('eval' in step) {
    const r = await page.evaluate(async (code) => {
      const v = await (0, eval)(code);
      try {
        return JSON.parse(JSON.stringify(v ?? null));
      } catch {
        return String(v);
      }
    }, step.eval);
    if (r !== null && r !== undefined) {
      ctx.log(`  eval -> ${JSON.stringify(r).slice(0, 300)}`);
      ev('evalResult', { result: JSON.stringify(r).slice(0, 1000) });
    }
    if (r && typeof r === 'object' && r.ok === false) ctx.warnings.push(`eval refused: ${step.eval} -> ${JSON.stringify(r).slice(0, 200)}`);
    return r;
  }
  if ('waitFor' in step) {
    const timeout = Number(step.timeout ?? 60) * 1000;
    try {
      await page.waitForFunction(step.waitFor, undefined, { timeout, polling: 100 });
    } catch (e) {
      if (step.optional) {
        ctx.warnings.push(`waitFor timed out (optional): ${step.waitFor}`);
        return;
      }
      throw new Error(`waitFor timed out after ${timeout / 1000} s: ${step.waitFor}`);
    }
    return;
  }
  if ('wait' in step) return sleep(Number(step.wait) * 1000);
  if ('key' in step) {
    if (step.hold) {
      await page.keyboard.down(step.key);
      ev('key', { code: step.key, action: 'down' });
      await sleep(Number(step.hold) * 1000);
      await page.keyboard.up(step.key);
      ev('key', { code: step.key, action: 'up' });
    } else {
      await page.keyboard.press(step.key);
      ev('key', { code: step.key });
    }
    return;
  }
  if ('text' in step) {
    await page.keyboard.type(String(step.text), { delay: Number(step.delay ?? 70) });
    return;
  }
  if ('view' in step) {
    await page.evaluate((m) => window.__test.setView(m), step.view);
    if (ctx.phase === 'setup') await page.waitForFunction((m) => window.__app.viewMode() === m && !window.__app.viewBlending(), step.view, { timeout: 10_000, polling: 50 }).catch(() => ctx.warnings.push(`view ${step.view} not reached`));
    return;
  }
  if ('warp' in step) {
    const r = await page.evaluate((i) => {
      const x = window.__test.commands.setWarpLevel(i);
      try {
        return JSON.parse(JSON.stringify(x ?? null));
      } catch {
        return String(x);
      }
    }, Number(step.warp));
    ev('warp', { level: step.warp, result: r });
    if (r && r.ok === false) ctx.warnings.push(`warp ${step.warp} refused: ${JSON.stringify(r)}`);
    return;
  }
  if ('pilot' in step) {
    if (step.pilot === 'start') await page.evaluate(() => window.__test.pilot.start());
    else await page.evaluate(() => window.__test.pilot.stop());
    return;
  }
  if ('hud' in step) {
    const want = Boolean(step.hud);
    const has = await page.evaluate(() => (window.__app ? window.__app.hudVisible() : null));
    if (has === null) return ctx.warnings.push('hud: this page has no game HUD');
    if (has === want) return;
    const since = Date.now() - ctx.hudPressAt;
    if (since < 700) await sleep(700 - since);
    ctx.hudPressAt = Date.now();
    await page.keyboard.press('F2');
    ev('key', { code: 'F2', why: want ? 'HUD on' : 'HUD off' });
    ev('hudWant', { hud: want });
    if (ctx.phase === 'setup') await page.waitForFunction((w) => window.__app.hudVisible() === w, want, { timeout: 3000, polling: 50 }).catch(() => ctx.warnings.push('hud did not toggle'));
    return;
  }
  if ('cinema' in step) {
    const ok = await page.evaluate((c) => {
      if (typeof window.__test.setCinema !== 'function') return false;
      window.__test.setCinema(c);
      return true;
    }, step.cinema);
    if (!ok) ctx.warnings.push(`cinema ${JSON.stringify(step.cinema)}: __test.setCinema is not in this tree`);
    return;
  }
  if ('pictureStop' in step) {
    await page.evaluate((s) => window.__app.setPictureStops(Array.isArray(s) ? s : [s]), step.pictureStop);
    return;
  }
  if ('resume' in step) {
    await page.evaluate(() => window.__app.resumeFromPictureStop());
    return;
  }
  if ('fakeCursor' in step) {
    if (step.fakeCursor) await page.evaluate((o) => window.__trailer.cursor.install(o), typeof step.fakeCursor === 'object' ? step.fakeCursor : { x: ctx.mouse.x, y: ctx.mouse.y });
    return;
  }
  if ('mouse' in step) return mouseStep(ctx, step.mouse);
  if ('settle' in step) {
    const r = await settle(page, ctx.shot, { ...ctx.shot.settle, ...(typeof step.settle === 'object' ? step.settle : {}) }, step.settle?.post ?? false);
    ctx.log(`  settle (step) ${r.ok ? 'calm' : 'NOT calm'} after ${r.seconds} s${r.ok ? '' : `: ${r.reason}`}`);
    return;
  }
  if ('camera' in step) {
    // A new camera path from here on (its key times count from this step).
    await page.evaluate((c) => {
      window.__trailer.cam.load(c);
      window.__trailer.cam.play(performance.now());
    }, step.camera);
    return;
  }
  if ('screenshot' in step) {
    const f = path.join(OUT, `${ctx.shot.id}-${String(step.screenshot).replace(/[^a-zA-Z0-9._-]/g, '')}.png`);
    await page.screenshot({ path: f });
    return;
  }
  if ('note' in step) return;
  throw new Error(`unknown step ${JSON.stringify(step)}`);
}

/** Mouse moves are eased over time so that the (fake) cursor glides; clicks, double clicks, drags, the wheel. */
async function mouseStep(ctx, m) {
  const { page } = ctx;
  const ev = (type, data) => ctx.events.push({ wall: Date.now(), type, ...data });
  let target = null;
  const sel = m.to ?? m.hover;
  if (sel) {
    const box = await page.locator(sel).first().boundingBox({ timeout: Number(m.timeout ?? 10) * 1000 });
    if (!box) throw new Error(`mouse: ${sel} has no box`);
    target = [box.x + box.width * (m.ax ?? 0.5), box.y + box.height * (m.ay ?? 0.5)];
  } else if (m.move) target = m.move;
  if (m.down) {
    await page.mouse.down({ button: m.button ?? 'left' });
    ev('mouse', { action: 'down' });
  }
  if (target) {
    const steps = Math.max(1, Number(m.steps ?? 30));
    const dur = Number(m.seconds ?? Math.min(1.2, 0.35 + Math.hypot(target[0] - ctx.mouse.x, target[1] - ctx.mouse.y) / 1600));
    const x0 = ctx.mouse.x;
    const y0 = ctx.mouse.y;
    const t0 = Date.now();
    for (let i = 1; i <= steps; i++) {
      const u = i / steps;
      const e = 0.5 - 0.5 * Math.cos(Math.PI * u);
      const x = x0 + (target[0] - x0) * e;
      const y = y0 + (target[1] - y0) * e;
      await page.mouse.move(x, y);
      const due = t0 + dur * 1000 * u;
      const wait = due - Date.now();
      if (wait > 0) await sleep(wait);
    }
    ctx.mouse.x = target[0];
    ctx.mouse.y = target[1];
    ev('mouse', { action: 'move', x: Math.round(target[0]), y: Math.round(target[1]) });
  }
  if (m.up) {
    await page.mouse.up({ button: m.button ?? 'left' });
    ev('mouse', { action: 'up' });
  }
  if (m.click) {
    await page.mouse.down({ button: m.button ?? 'left' });
    await sleep(70);
    await page.mouse.up({ button: m.button ?? 'left' });
    ev('mouse', { action: 'click' });
  }
  if (m.dblclick) {
    await page.mouse.dblclick(ctx.mouse.x, ctx.mouse.y, { delay: 60 });
    ev('mouse', { action: 'dblclick' });
  }
  if (m.wheel) {
    const n = Math.max(1, Number(m.wheelSteps ?? 1));
    const per = Number(m.wheel) / n;
    const gap = (Number(m.wheelSeconds ?? 0) * 1000) / n;
    for (let i = 0; i < n; i++) {
      await page.mouse.wheel(0, per);
      if (gap > 0) await sleep(gap);
    }
    ev('mouse', { action: 'wheel', dy: m.wheel });
  }
}

// ------------------------------------------------------------------------------------------ one attempt
/**
 * One run of a shot in a fresh tab: boot, settle, setup, camera placed, settle again, (record), camera path and
 * timeline, stop. `take` = 0 for a rehearsal (nothing recorded), else the take number (file <id>.take<n>.tmp).
 */
async function attempt(shot, take) {
  const label = take === 0 ? 'rehearsal' : `take ${take}`;
  const log = (m) => say(`[${shot.id} ${label}] ${m}`);
  const res = { take, rehearsal: take === 0, timings: {}, warnings: [...flagWarnings(shot)], errors: [], console: [], events: [] };
  const T0 = Date.now();
  const mark = (k, since) => (res.timings[k] = secs(Date.now() - since));
  if (!context) await launch();
  const page = await context.newPage();
  current = { page, recording: false };
  const tmpName = `${shot.id}.take${take}.tmp`;
  let crashed = false;
  page.on('console', (m) => {
    if ((m.type() === 'error' || m.type() === 'warning') && res.console.length < 200) res.console.push(`${m.type()}: ${m.text().slice(0, 400)}`);
  });
  page.on('pageerror', (e) => res.console.length < 200 && res.console.push(`pageerror: ${e.message}`));
  page.on('crash', () => {
    crashed = true;
    log('PAGE CRASHED');
  });
  page.on('dialog', (d) => d.accept().catch(() => undefined));
  const ctx = { page, shot, events: res.events, log, warnings: res.warnings, mouse: { x: W / 2, y: H * 0.62 }, hudPressAt: 0, phase: 'setup' };
  try {
    await page.bringToFront();
    // ---- boot
    res.url = urlOf(shot, BASE);
    log(`open ${res.url}`);
    let t = Date.now();
    await page.goto(res.url, { waitUntil: 'domcontentloaded', timeout: 180_000 });
    await page.waitForFunction(() => window.__test !== undefined, undefined, { timeout: 180_000 });
    const ok = await page.evaluate(async () => {
      const r = await Promise.race([window.__test.ready, new Promise((res) => setTimeout(() => res('timeout'), 300_000))]);
      return { ready: r, errors: window.__test.errors.slice(), adapter: window.__test.adapter, cinema: typeof window.__test.setCinema === 'function', page: window.__test.page };
    });
    mark('boot', t);
    res.adapter = ok.adapter ? { vendor: ok.adapter.vendor, description: ok.adapter.description, fallback: ok.adapter.isFallbackAdapter } : null;
    res.cinema = ok.cinema;
    log(`ready ${ok.ready} in ${res.timings.boot} s; adapter ${ok.adapter?.vendor} ${ok.adapter?.description ?? ''}; setCinema ${ok.cinema}; errors ${JSON.stringify(ok.errors).slice(0, 300)}`);
    if (ok.ready !== true || ok.errors.length) throw new Error(`page failed to initialise: ready ${ok.ready}, errors ${JSON.stringify(ok.errors).slice(0, 500)}`);
    if (ok.adapter && (ok.adapter.vendor !== 'nvidia' || ok.adapter.isFallbackAdapter)) throw new Error(`not the discrete NVIDIA adapter: ${JSON.stringify(ok.adapter)}`);
    if (shot.page === 'shell-lab') {
      t = Date.now();
      await page.waitForFunction(() => window.__shell && window.__shell.hooks().state === 'title' && document.querySelector('[data-testid="begin"]')?.hidden === false, undefined, { timeout: 600_000, polling: 250 });
      mark('title', t);
      log(`shell title after ${res.timings.title} s`);
    }
    await page.addScriptTag({ content: HELPER });
    const rc = await page.evaluate((o) => window.__trailer.rec.configure(o), { codec: shot.record.codec ?? CODEC, mbps: shot.record.mbps ?? MBPS, w: W, h: H, bitrateMode: shot.record.bitrateMode ?? BITRATE_MODE });
    res.recorderConfig = rc;
    // The capture is armed at once (F9 is the gesture; it also resumes the game's AudioContext), so the frame
    // clock is measured and the audio runs with the capture already on.
    await page.keyboard.press('F9');
    await page.waitForFunction(() => window.__trailer.rec.state !== 'idle' && window.__trailer.rec.state !== 'requesting', undefined, { timeout: 30_000 });
    const cap = await page.evaluate(() => ({ state: window.__trailer.rec.state, errors: window.__trailer.rec.errors.slice(), settings: window.__trailer.rec.settings, audio: window.__test.audio ? window.__test.audio()?.contextState ?? null : null }));
    res.capture = cap;
    if (cap.state !== 'capturing') throw new Error(`capture did not start: ${JSON.stringify(cap)}`);
    // ---- settle
    t = Date.now();
    const st = await settle(page, shot, shot.settle, false);
    mark('settle', t);
    res.settle = st;
    log(`settle ${st.ok ? 'calm' : 'NOT calm (max reached)'} after ${st.seconds} s${st.ok ? '' : `: ${st.reason}; ${JSON.stringify(st.last).slice(0, 400)}`}`);
    if (!st.ok) res.warnings.push(`boot settle not calm after ${st.seconds} s: ${st.reason}`);
    // ---- setup
    t = Date.now();
    for (const step of shot.setup) await runStep(ctx, step);
    mark('setup', t);
    // ---- the camera at its first key, then calm again
    if (shot.camera?.keys?.length) {
      const c = await page.evaluate((spec) => {
        const r = window.__trailer.cam.load(spec);
        window.__trailer.cam.hold();
        return r;
      }, shot.camera);
      res.cameraPath = c;
      await sleep(100);
    }
    t = Date.now();
    const ps = await settle(page, shot, shot.settle, true);
    mark('postSettle', t);
    res.postSettle = ps;
    if (!ps.ok) res.warnings.push(`post-setup settle not calm after ${ps.seconds} s: ${ps.reason}`);
    res.clock = await page.evaluate(() => window.__trailer.raf.clock(120));
    log(`placed; calm ${ps.ok} after ${ps.seconds} s; frame clock ${res.clock.hz.toFixed(2)} Hz (p50 ${res.clock.p50.toFixed(2)}, max ${res.clock.max.toFixed(1)} ms)`);
    if (res.clock.hz < 59.0) res.warnings.push(`frame clock ${res.clock.hz.toFixed(2)} Hz before the take`);
    // ---- wait for the moment
    if (shot.record.startWhen) {
      t = Date.now();
      log(`waiting for ${shot.record.startWhen}`);
      await page.waitForFunction(shot.record.startWhen, undefined, { timeout: Number(shot.record.startTimeout) * 1000, polling: 'raf' });
      mark('startWait', t);
    }
    // ---- roll
    res.briefAtStart = await page.evaluate(() => {
      window.__test.resetPerf();
      window.__trailer.drain();
      if (!window.__app) return null;
      const b = window.__app.brief();
      return { met: b.met, altitudeAsl: b.altitudeAsl, warpFactor: b.warpFactor, situation: b.situation, viewMode: b.viewMode };
    });
    const errs0 = await page.evaluate(() => window.__test.errors.length);
    t = Date.now();
    let clock;
    const preroll = Number(shot.record.preroll ?? 0);
    if (take > 0) {
      clock = await page.evaluate(({ f, preroll }) => window.__trailer.rec.begin(f, { preroll }), { f: tmpName, preroll });
      current.recording = true;
    } else {
      clock = await page.evaluate((preroll) => {
        const now = performance.now();
        window.__trailer.raf.start(now);
        window.__trailer.cam.play(now + preroll * 1000);
        return { t0: now, camT0: now + preroll * 1000, now };
      }, preroll);
    }
    // Node's clock against the page's: the page time `clock.now` is (about) now.
    const nodeAtPageNow = Date.now();
    const nodeOf = (pageMs) => nodeAtPageNow + (pageMs - clock.now);
    const shotT = () => (Date.now() - nodeOf(clock.camT0)) / 1000;
    ctx.phase = 'timeline';
    if (take === 0) res.events.push({ wall: nodeOf(clock.t0), type: 'rehearsalStart' });
    log(`${take > 0 ? 'RECORDING' : 'rehearsing'} ${shot.record.seconds} s (+${preroll} pre, +${shot.record.postroll} post)`);
    for (const step of shot.timeline) {
      const due = nodeOf(clock.camT0) + Number(step.t ?? 0) * 1000;
      const wait = due - Date.now();
      if (wait > 0) await sleep(wait);
      const late = shotT() - Number(step.t ?? 0);
      if (late > 0.25) res.warnings.push(`timeline step at ${step.t} s ran ${late.toFixed(2)} s late`);
      try {
        await runStep(ctx, step);
      } catch (e) {
        if (step.optional) res.warnings.push(`step at ${step.t} s failed (optional): ${e.message}`);
        else throw e;
      }
      if (crashed) throw new Error('the page crashed');
    }
    const endAt = nodeOf(clock.camT0) + (Number(shot.record.seconds) + Number(shot.record.postroll ?? 0)) * 1000;
    while (Date.now() < endAt) {
      await sleep(Math.min(500, endAt - Date.now()));
      if (crashed) throw new Error('the page crashed');
    }
    mark('record', t);
    // ---- stop
    t = Date.now();
    let fin = null;
    if (take > 0) {
      fin = await page.evaluate(() => window.__trailer.rec.end());
      current.recording = false;
    }
    const after = await page.evaluate(
      ({ errs0 }) => {
        const TR = window.__trailer;
        const raf = TR.raf.stop();
        TR.cam.stop();
        const perf = window.__test.perf();
        const t0 = TR.rec.t0 || TR.raf.from;
        const t1 = TR.rec.t1 || performance.now();
        const longs = window.__app ? window.__app.longIntervals().filter((x) => x.at >= t0 && x.at <= t1 + 50).map((x) => ({ t: +((x.at - t0) / 1000).toFixed(3), ms: +x.ms.toFixed(1), shaders: x.shaders?.pending, tex: x.textures?.pending, prevFrameMs: +(x.previousFrameMs ?? 0).toFixed(1) })) : [];
        return {
          raf,
          perf: perf ? { raf: perf.raf, gpu: perf.gpu, cpu: perf.cpu, qualityScale: perf.qualityScale, renderScale: perf.renderScale } : null,
          longIntervals: longs.slice(0, 40),
          appErrors: window.__test.errors.slice(errs0),
          helperErrors: TR.errors.slice(),
          helperWarnings: TR.warnings.slice(),
          cam: { applied: TR.cam.applied, skipped: TR.cam.skipped, last: TR.cam.last },
          events: TR.drain().map((e) => ({ ...e, at: e.at })),
          rec: { t0: TR.rec.t0, t1: TR.rec.t1, mimeType: TR.rec.mimeType, mbps: TR.rec.mbps, errors: TR.rec.errors.slice() },
          brief: window.__app ? (({ met, altitudeAsl, situation, warpFactor, viewMode, milestones }) => ({ met, altitudeAsl, situation, warpFactor, viewMode, milestones }))(window.__app.brief()) : null,
          phase: window.__test.pilot?.phase ? window.__test.pilot.phase() : null,
        };
      },
      { errs0 },
    );
    mark('finalize', t);
    Object.assign(res, { raf: after.raf, perf: after.perf, longIntervals: after.longIntervals, cam: after.cam, brief: after.brief, pilotPhase: after.phase, recorder: { ...after.rec, ...(fin ?? {}) } });
    for (const e of after.events) res.events.push({ wall: nodeOf(e.at), ...e });
    if (after.appErrors.length) res.errors.push(...after.appErrors.map((x) => `app: ${x}`));
    if (after.helperErrors.length) res.errors.push(...after.helperErrors.map((x) => `helper: ${x}`));
    if (after.rec.errors.length) res.errors.push(...after.rec.errors.map((x) => `recorder: ${x}`));
    res.warnings.push(...after.helperWarnings);
    res.recT0Wall = nodeOf(clock.t0);
    res.camOffset = preroll;
    log(`done: rAF ${after.raf.hz.toFixed(2)} Hz, p99 ${after.raf.p99.toFixed(1)} ms, max ${after.raf.max.toFixed(1)} ms, over20 ${after.raf.over20}, over33 ${after.raf.over33}; ${fin ? `${(fin.bytes / 1e6).toFixed(1)} MB in ${fin.chunks} chunks` : 'not recorded'}; camera ${after.cam.applied} frames applied, ${after.cam.skipped} skipped`);
  } catch (e) {
    res.errors.push(`FAILED: ${e?.stack ?? e}`);
    res.failed = true;
    log(`FAILED: ${e?.message ?? e}`);
    try {
      if (current?.recording) await page.evaluate(() => window.__trailer.rec.end());
    } catch {}
  } finally {
    current = null;
    try {
      await page.close({ runBeforeUnload: false });
    } catch {}
    if (crashed) {
      try {
        await context?.close();
      } catch {}
      context = null;
    }
  }
  res.timings.total = secs(Date.now() - T0);
  // The file of a take: rename the finished recording.
  if (take > 0) {
    const tmp = path.join(OUT, tmpName);
    const fin = path.join(OUT, `${shot.id}.take${take}.mp4`);
    if (fs.existsSync(tmp)) {
      try {
        fs.rmSync(fin, { force: true });
        fs.renameSync(tmp, fin);
        res.file = fin;
      } catch (e) {
        res.errors.push(`rename: ${e}`);
      }
    }
  }
  return res;
}

// ------------------------------------------------------------------------------------------ one shot
async function filmShot(shot) {
  const T0 = Date.now();
  say(`==== ${shot.id}${shot.notes ? `: ${shot.notes.slice(0, 160)}` : ''}`);
  for (const f of fs.readdirSync(OUT)) if (f.startsWith(`${shot.id}.take`) && (f.endsWith('.tmp') || f.endsWith('.mp4'))) fs.rmSync(path.join(OUT, f), { force: true });
  const meta = { id: shot.id, page: shot.page, tree: TREE, flagsInTree: FLAGS, shot, takes: [], rehearsal: null, startedAt: new Date().toISOString() };
  if (NO_RECORD) {
    const r = await attempt(shot, 0);
    meta.rehearsal = summariseAttempt(r);
    Object.assign(meta, { url: r.url, timings: r.timings, settle: r.settle, postSettle: r.postSettle, clock: r.clock, raf: r.raf, perf: r.perf, longIntervals: r.longIntervals, cam: r.cam, cameraPath: r.cameraPath, brief: r.brief, warnings: r.warnings, errors: r.errors, console: r.console, failed: !!r.failed, notRecorded: true });
    meta.totalSeconds = secs(Date.now() - T0);
    fs.writeFileSync(path.join(OUT, `${shot.id}.json`), JSON.stringify(meta, null, 1));
    return meta;
  }
  if (REHEARSE) {
    const r = await attempt(shot, 0);
    meta.rehearsal = summariseAttempt(r);
    if (r.failed) say(`[${shot.id}] the rehearsal failed; the takes go on`);
  }
  let takeNo = 0;
  let errorsLeft = RETRIES;
  const takes = [];
  for (;;) {
    takeNo++;
    const r = await attempt(shot, takeNo);
    takes.push(r);
    if (r.failed && !r.file) {
      if (errorsLeft-- > 0) {
        say(`[${shot.id}] take ${takeNo} failed; trying again (${errorsLeft} retr${errorsLeft === 1 ? 'y' : 'ies'} left after this)`);
        continue;
      }
      break;
    }
    const hitches = r.raf ? r.raf.long.filter((x) => x.ms > HITCH_MS).length : 0;
    if (RETAKES > 0 && hitches > 0 && takes.filter((x) => x.file).length <= RETAKES) {
      say(`[${shot.id}] take ${takeNo}: ${hitches} frame(s) over ${HITCH_MS} ms (${JSON.stringify(r.raf.long.filter((x) => x.ms > HITCH_MS).slice(0, 6))}): retake`);
      continue;
    }
    break;
  }
  // The best take: recorded, then the fewest hitches, then the smallest worst frame.
  const recorded = takes.filter((x) => x.file && fs.existsSync(x.file));
  const score = (x) => (x.raf ? x.raf.long.filter((l) => l.ms > HITCH_MS).length * 1e4 + x.raf.max : 1e9) + (x.failed ? 1e8 : 0);
  recorded.sort((a, b) => score(a) - score(b));
  const best = recorded[0] ?? null;
  const finalMp4 = path.join(OUT, `${shot.id}.mp4`);
  fs.rmSync(finalMp4, { force: true });
  if (best) {
    fs.renameSync(best.file, finalMp4);
    best.file = finalMp4;
    meta.chosenTake = best.take;
    meta.takes = takes.map(summariseAttempt);
    meta.file = path.relative(repoRoot, finalMp4);
    meta.url = best.url;
    Object.assign(meta, { timings: best.timings, settle: best.settle, postSettle: best.postSettle, clock: best.clock, recorder: best.recorder, capture: best.capture, raf: best.raf, perf: best.perf, longIntervals: best.longIntervals, cam: best.cam, cameraPath: best.cameraPath, brief: best.brief, briefAtStart: best.briefAtStart, pilotPhase: best.pilotPhase, warnings: best.warnings, errors: best.errors, console: best.console, adapter: best.adapter, cinema: best.cinema, prerollSeconds: best.camOffset });
    // Events on the file's clock (ms), for edit.mjs.
    const rows = best.events
      .filter((e) => e.wall !== undefined)
      .map(({ wall, at, ...e }) => ({ t: Math.round(wall - best.recT0Wall), ...e }))
      .sort((a, b) => a.t - b.t);
    // One 'shot' event where the path's clock starts (edit.mjs shots / contact / draft read shots from these).
    const t0Shot = Math.round(Number(best.camOffset ?? 0) * 1000);
    rows.splice(rows.findIndex((r) => r.t >= t0Shot) < 0 ? rows.length : rows.findIndex((r) => r.t >= t0Shot), 0, { t: t0Shot, type: 'shot', shot: shot.id, phase: 'trailer', alt: best.briefAtStart?.altitudeAsl ?? null, warp: best.briefAtStart?.warpFactor ?? null, met: best.briefAtStart?.met ?? null });
    fs.writeFileSync(path.join(OUT, `${shot.id}.events.jsonl`), rows.map((r) => JSON.stringify(r)).join('\n') + (rows.length ? '\n' : ''));
    if (POST && haveFfmpeg) {
      const tp = Date.now();
      try {
        meta.probe = probeFile(finalMp4);
        const mid = Number(best.camOffset ?? 0) + Number(shot.record.seconds) / 2;
        Object.assign(meta, postProcess(finalMp4, shot.id, Math.min(mid, Math.max(0, meta.probe.duration - 0.1)), meta.probe.duration));
      } catch (e) {
        meta.postError = String(e?.message ?? e);
      }
      meta.timings.post = secs(Date.now() - tp);
      say(`[${shot.id}] file ${meta.probe ? `${meta.probe.video?.codec} ${meta.probe.video?.width}x${meta.probe.video?.height} ${meta.probe.fps} fps, ${meta.probe.duration.toFixed(2)} s, ${meta.probe.mbps} Mbps, ${meta.probe.frames} frames, ${meta.probe.gaps} timestamp gap(s); audio ${meta.probe.audio?.codec ?? 'none'}` : 'not probed'}; black ${JSON.stringify(meta.black ?? null)}${meta.postError ? `; post error ${meta.postError}` : ''}`);
    }
    // Rejected takes keep their files as <id>.take<n>.mp4 for review.
  } else {
    meta.takes = takes.map(summariseAttempt);
    meta.failed = true;
    meta.errors = takes.flatMap((x) => x.errors);
    for (const f of fs.readdirSync(OUT)) if (f.startsWith(`${shot.id}.`) && !f.startsWith(`${shot.id}.take`)) fs.rmSync(path.join(OUT, f), { force: true });
  }
  meta.totalSeconds = secs(Date.now() - T0);
  fs.writeFileSync(path.join(OUT, `${shot.id}.json`), JSON.stringify(meta, null, 1));
  return meta;
}

function summariseAttempt(r) {
  return {
    take: r.take,
    rehearsal: r.rehearsal,
    failed: !!r.failed,
    file: r.file ? path.relative(repoRoot, r.file) : null,
    timings: r.timings,
    settleOk: r.settle?.ok ?? null,
    clockHz: r.clock ? +r.clock.hz.toFixed(2) : null,
    raf: r.raf ? { hz: +r.raf.hz.toFixed(2), p50: +r.raf.p50.toFixed(2), p99: +r.raf.p99.toFixed(2), max: +r.raf.max.toFixed(1), over20: r.raf.over20, over33: r.raf.over33, long: r.raf.long.slice(0, 12) } : null,
    gpuP99: r.perf?.gpu?.p99 ?? null,
    errors: r.errors.slice(0, 10),
    warnings: r.warnings.slice(0, 20),
  };
}

// ------------------------------------------------------------------------------------------ the run
const summary = { startedAt: new Date().toISOString(), shotsFile: SHOTS_FILE, tree: TREE, flags: FLAGS, options: { REHEARSE, RETAKES, HITCH_MS, MBPS, CODEC, BITRATE_MODE, W, H }, shots: [] };
let exitCode = 0;
try {
  await launch();
  for (const shot of shots) {
    if (interrupted) break;
    let meta;
    try {
      meta = await filmShot(shot);
    } catch (e) {
      meta = { id: shot.id, failed: true, errors: [String(e?.stack ?? e)] };
      say(`[${shot.id}] FAILED outside a take: ${e?.stack ?? e}`);
    }
    if (meta.failed) exitCode = 1;
    const row = { id: shot.id, ok: !meta.failed, file: meta.file ?? null, take: meta.chosenTake ?? null, takes: meta.takes?.length ?? 0, timings: meta.timings ?? null, raf: meta.raf ? { hz: +meta.raf.hz.toFixed(2), max: +meta.raf.max.toFixed(1), over20: meta.raf.over20, over33: meta.raf.over33 } : null, fps: meta.probe?.fps ?? null, gaps: meta.probe?.gaps ?? null, black: meta.black?.length ?? null, warnings: meta.warnings?.length ?? 0, errors: (meta.errors ?? []).slice(0, 3) };
    summary.shots.push(row);
    fs.writeFileSync(path.join(OUT, '_summary.json'), JSON.stringify(summary, null, 1));
  }
} catch (e) {
  exitCode = 1;
  say(`RUN FAILED: ${e?.stack ?? e}`);
} finally {
  await cleanup();
}
summary.finishedAt = new Date().toISOString();
fs.writeFileSync(path.join(OUT, '_summary.json'), JSON.stringify(summary, null, 1));
say('summary:');
for (const r of summary.shots) {
  const tm = r.timings ? `boot ${r.timings.boot}s settle ${r.timings.settle}s setup ${r.timings.setup}s post ${r.timings.postSettle}s${r.timings.startWait ? ` wait ${r.timings.startWait}s` : ''} rec ${r.timings.record}s fin ${r.timings.finalize}s` : '';
  console.log(`  ${r.ok ? 'OK  ' : 'FAIL'} ${r.id.padEnd(28)} ${r.file ?? '-'}  take ${r.take ?? '-'}/${r.takes}  ${r.raf ? `rAF ${r.raf.hz} Hz max ${r.raf.max} ms >33:${r.raf.over33}` : ''}  ${r.fps ? `file ${r.fps} fps gaps ${r.gaps} black ${r.black}` : ''}  ${tm}${r.errors.length ? `\n       ${r.errors.join('\n       ').slice(0, 600)}` : ''}`);
}
process.exit(exitCode);
