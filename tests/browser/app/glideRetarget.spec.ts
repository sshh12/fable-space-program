/**
 * A MENU GLIDE WHOSE TARGET CHANGES ON ITS WAY IS FLOWN ON FROM WHERE THE CAMERA IS (builder 6's f6a1aad3, generalised
 * by builder 7 to every change of the target: the craft on the turntable, the pad, the turntable's pose; the lead's
 * item 2 of 2026-12-08). By keyboard on the game's page, as a player goes:
 *
 *   1. "Choose a craft" once (the first turntable of the page arrives under its cover), back to the hub, and "Choose a
 *      craft" again: the camera GLIDES from the planet to the turntable - and a third of the way the focus moves to the
 *      next craft (another height: another distance), so the glide's target changes under it;
 *   2. "Choose a pad": the camera glides to the pad the screen recommends - and a third of the way the focus moves to
 *      the next pad, so the glide's target changes under it again.
 *
 * Every frame the camera's eye and its forward direction are taken in the frame of the planet (body-fixed: the planet
 * turns and moves under the root frame). THE BOUND, STATED: no frame's step of the eye is more than JUMP_RATIO times
 * the larger of the steps of the frames before and after it (a step of under JUMP_FLOOR_M is no jump), and the same of
 * the forward direction's angle (JUMP_FLOOR_RAD). A target that changed under a glide was a jump of k times the change
 * in one frame (k: how far the glide had come), several times its neighbours' steps beside the pad. No time is asserted:
 * the steps are those of consecutive frames, whatever their length (class gpu-shared):
 *
 *   node tools/dev/heavy.mjs --class=gpu-shared -- npx playwright test tests/browser/app/glideRetarget.spec.ts --project=functional
 *
 * Pictures: out/screens/app-integration-1/glide-retarget-*.png (looked at); record out/app-integration-1/glide-retarget.json.
 */
import fs from 'node:fs';
import path from 'node:path';
import type { Page } from '@playwright/test';
import { assertDiscreteGpu, expect, expectNoErrors, openPage, saveScreenshot, test } from '../harness';
import { heroSettled, hooks, key, settle } from './menuDriver';

test.setTimeout(12 * 60_000);

const SHOTS = 'app-integration-1';
/** A step of the camera more than this many times the larger of its neighbours' is a jump. */
const JUMP_RATIO = 3;
/** Steps under these are no jump, whatever their neighbours (a camera at rest next to one that moves a hair). */
const JUMP_FLOOR_M = 0.05;
const JUMP_FLOOR_RAD = 0.0005;

interface Sample {
  eye: [number, number, number];
  fwd: [number, number, number];
  gliding: boolean;
  subject: string;
  vehicleId: string | null;
  padId: string | null;
}

/** Every frame from now on: the camera's eye and forward direction in the frame of the body nearest to it, and the menu's hero. */
async function record(page: Page): Promise<void> {
  await page.evaluate(() => {
    const out: unknown[] = [];
    (window as unknown as { __glidePath: unknown[]; __glideRecording: boolean }).__glidePath = out;
    (window as unknown as { __glideRecording: boolean }).__glideRecording = true;
    type V = { x: number; y: number; z: number };
    type Q = { x: number; y: number; z: number; w: number };
    // v rotated by the inverse of q (unit quaternion): q* v q.
    const rotInv = (q: Q, v: V): V => {
      const x = -q.x, y = -q.y, z = -q.z, w = q.w;
      const tx = 2 * (y * v.z - z * v.y), ty = 2 * (z * v.x - x * v.z), tz = 2 * (x * v.y - y * v.x);
      return { x: v.x + w * tx + (y * tz - z * ty), y: v.y + w * ty + (z * tx - x * tz), z: v.z + w * tz + (x * ty - y * tx) };
    };
    const rot = (q: Q, v: V): V => rotInv({ x: -q.x, y: -q.y, z: -q.z, w: q.w }, v);
    const tick = (): void => {
      if (!(window as unknown as { __glideRecording: boolean }).__glideRecording) return;
      const cam = window.__test!.camera!();
      const snap = window.__test!.state();
      if (!cam || !snap) {
        requestAnimationFrame(tick);
        return;
      }
      let body = snap.bodies[0]!;
      let best = Infinity;
      for (const b of snap.bodies) {
        const d = Math.hypot(cam.positionRoot.x - b.rRoot.x, cam.positionRoot.y - b.rRoot.y, cam.positionRoot.z - b.rRoot.z);
        if (d < best) {
          best = d;
          body = b;
        }
      }
      const rel = { x: cam.positionRoot.x - body.rRoot.x, y: cam.positionRoot.y - body.rRoot.y, z: cam.positionRoot.z - body.rRoot.z };
      const eye = rotInv(body.qFixedToRoot, rel);
      const fwd = rotInv(body.qFixedToRoot, rot(cam.qViewToRoot, { x: 0, y: 0, z: -1 }));
      const h = window.__menu!.hooks() as { hero: { subject: string; gliding: boolean; vehicleId: string | null; padId: string | null } };
      out.push({ eye: [eye.x, eye.y, eye.z], fwd: [fwd.x, fwd.y, fwd.z], gliding: h.hero.gliding, subject: h.hero.subject, vehicleId: h.hero.vehicleId, padId: h.hero.padId });
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
}

async function stop(page: Page): Promise<Sample[]> {
  return page.evaluate(() => {
    (window as unknown as { __glideRecording: boolean }).__glideRecording = false;
    return (window as unknown as { __glidePath: Sample[] }).__glidePath;
  });
}

/** Wait until the glide under way has gone `frames` frames, and say whether it was still under way then. */
async function intoGlide(page: Page, frames: number): Promise<boolean> {
  await page.waitForFunction(() => (window.__menu!.hooks() as { hero: { gliding: boolean } }).hero.gliding, undefined, { polling: 'raf', timeout: 30_000 });
  await settle(page, frames);
  return ((await hooks(page)).hero as { gliding: boolean }).gliding;
}

/** The steps of the eye (m) and of the forward direction (rad) between consecutive frames, and the jumps against the stated bound. */
function judge(samples: Sample[]): { steps: number[]; turns: number[]; jumps: { frame: number; what: string; step: number; before: number; after: number }[] } {
  const steps: number[] = [];
  const turns: number[] = [];
  for (let i = 1; i < samples.length; i++) {
    const a = samples[i - 1]!;
    const b = samples[i]!;
    steps.push(Math.hypot(b.eye[0] - a.eye[0], b.eye[1] - a.eye[1], b.eye[2] - a.eye[2]));
    const dot = Math.max(-1, Math.min(1, a.fwd[0] * b.fwd[0] + a.fwd[1] * b.fwd[1] + a.fwd[2] * b.fwd[2]));
    turns.push(Math.acos(dot));
  }
  const jumps: { frame: number; what: string; step: number; before: number; after: number }[] = [];
  const scan = (xs: number[], floor: number, what: string): void => {
    for (let i = 1; i < xs.length - 1; i++) {
      const s = xs[i]!;
      const near = Math.max(xs[i - 1]!, xs[i + 1]!);
      if (s > floor && s > JUMP_RATIO * near) jumps.push({ frame: i + 1, what, step: s, before: xs[i - 1]!, after: xs[i + 1]! });
    }
  };
  scan(steps, JUMP_FLOOR_M, 'eye (m)');
  scan(turns, JUMP_FLOOR_RAD, 'forward (rad)');
  return { steps, turns, jumps };
}

test('a menu glide whose target changes on its way (the craft, the pad) flies on from where the camera is: no frame-to-frame jump', async ({ page }) => {
  await openPage(page, '/?mute=1&calibrate=0', { timeoutMs: 300_000 });
  await assertDiscreteGpu(page);
  await key(page, 'Enter', 'hub/play');
  // The first turntable of the page arrives under its cover (menu.ts `cover`); then it has been seen whole.
  await key(page, 'Enter', 'deploy/vehicle');
  await heroSettled(page);
  await key(page, 'Escape', 'hub/play');
  await heroSettled(page);

  // 1. "Choose a craft" again: a glide to the turntable; a third of the way, the next craft.
  await record(page);
  await page.keyboard.press('Enter');
  const craftMid = await intoGlide(page, 30);
  const before = (await hooks(page)) as unknown as { focus: string | null };
  await page.keyboard.press('ArrowDown');
  await settle(page, 2);
  const after = (await hooks(page)) as unknown as { focus: string | null; hero: { vehicleId: string | null; gliding: boolean } };
  console.log(`glide-retarget: the craft changed ${craftMid ? 'while the glide was under way' : 'AFTER THE GLIDE HAD ENDED'}: ${before.focus} -> ${after.focus} (the hero's craft ${after.hero.vehicleId}, gliding ${after.hero.gliding})`);
  await saveScreenshot(page, SHOTS, 'glide-retarget-1-craft-changed-mid-glide');
  await heroSettled(page);
  await saveScreenshot(page, SHOTS, 'glide-retarget-2-craft-arrived');

  // 2. "Choose a pad": a glide to the recommended pad; a third of the way, the next pad.
  await page.keyboard.press('Enter');
  const padMid = await intoGlide(page, 30);
  const padBefore = (await hooks(page)) as unknown as { focus: string | null; hero: { padId: string | null } };
  await page.keyboard.press('ArrowDown');
  await settle(page, 2);
  const padAfter = (await hooks(page)) as unknown as { focus: string | null; state: string; hero: { padId: string | null; gliding: boolean } };
  console.log(`glide-retarget: on ${padAfter.state} the pad changed ${padMid ? 'while the glide was under way' : 'AFTER THE GLIDE HAD ENDED'}: ${padBefore.hero.padId} -> ${padAfter.hero.padId} (focus ${padBefore.focus} -> ${padAfter.focus}, gliding ${padAfter.hero.gliding})`);
  await saveScreenshot(page, SHOTS, 'glide-retarget-3-pad-changed-mid-glide');
  await heroSettled(page);
  await saveScreenshot(page, SHOTS, 'glide-retarget-4-pad-arrived');
  const samples = await stop(page);

  const j = judge(samples);
  const changes = samples.flatMap((s, i) => (i > 0 && (s.vehicleId !== samples[i - 1]!.vehicleId || s.padId !== samples[i - 1]!.padId || s.subject !== samples[i - 1]!.subject) ? [i] : []));
  for (const c of changes) {
    const w = (xs: number[]): string => xs.slice(Math.max(0, c - 4), c + 4).map((x) => x.toFixed(x < 1 ? 3 : 1)).join(' ');
    console.log(`glide-retarget: frame ${c} (${samples[c - 1]!.subject}/${samples[c - 1]!.vehicleId ?? '-'}/${samples[c - 1]!.padId ?? '-'} -> ${samples[c]!.subject}/${samples[c]!.vehicleId ?? '-'}/${samples[c]!.padId ?? '-'}, gliding ${samples[c]!.gliding}): eye steps (m) ${w(j.steps)}; turns (rad) ${w(j.turns)}`);
  }
  console.log(`glide-retarget: ${samples.length} frames, the largest eye step ${Math.max(...j.steps).toFixed(1)} m, the largest turn ${Math.max(...j.turns).toFixed(4)} rad; jumps over the bound (${JUMP_RATIO} x the neighbours'): ${j.jumps.length === 0 ? 'none' : j.jumps.map((x) => `frame ${x.frame} ${x.what} ${x.step.toFixed(3)} between ${x.before.toFixed(3)} and ${x.after.toFixed(3)}`).join('; ')}`);
  const out = path.resolve('out', 'app-integration-1');
  fs.mkdirSync(out, { recursive: true });
  fs.writeFileSync(path.join(out, 'glide-retarget.json'), JSON.stringify({ when: new Date().toISOString(), bound: { ratio: JUMP_RATIO, floorM: JUMP_FLOOR_M, floorRad: JUMP_FLOOR_RAD }, craftMid, padMid, changes, jumps: j.jumps, samples }, null, 1));

  expect(craftMid, 'the craft was changed while the glide to the turntable was under way').toBe(true);
  expect(padMid, 'the pad was changed while the glide to the pad was under way').toBe(true);
  expect(changes.length, 'the hero changed in the recording (the craft, the pad)').toBeGreaterThanOrEqual(3);
  expect(j.jumps, 'no frame-to-frame jump of the camera over the stated bound').toEqual([]);
  await expectNoErrors(page);
});
