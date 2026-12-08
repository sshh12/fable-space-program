/**
 * 'probe.bus': a small robotic spacecraft built round a prism of honeycomb panels (`sides` faces), from its
 * definition: the launch-adapter interface ring at the bottom node, an aft deck carried on struts over it with the
 * main engine's mount plate at the engine node, a forward deck under the top node. Each face is a body-mounted
 * solar array (cells in a grid of silver interconnects) or an equipment panel under a gold blanket; aluminium
 * longerons stand at the corners. On the forward deck: a high-gain dish on a short mast (with an antenna module),
 * the science camera where the command module's sensor camera looks from (a baffled tube with its lens), two star
 * trackers and two low-gain antennas. Under the aft deck the feed lines run down to the engine.
 */
import type { Vec3Tuple } from '@/core/math';
import { xf } from '../geom/builder';
import { Profile, TAU, ball, bolt, boltCircle, box, frustum, lathe, ngon, pipe, radialFrame, ringSolid, rod, extrude } from '../geom/prims';
import { isMatId, type MatId } from '../materials';
import { buildModel, parseList } from './common';
import { Params, staticPose, type PartGenerator } from './types';

const mat = (id: string, where: string): MatId => {
  if (!isMatId(id)) throw new Error(`${where}: unknown material "${id}"`);
  return id;
};

export const probeBus: PartGenerator = ({ def, params }) => {
  const where = `visuals/parts/${def.id}`;
  const P = new Params(params, where);
  const R = def.bounds.radius;
  const H = def.bounds.yMax;
  const n = P.num('sides', 8);
  const rc = P.num('cornerRadius', R - 0.025);
  const ap = rc * Math.cos(Math.PI / n);
  const faceW = 2 * rc * Math.sin(Math.PI / n);
  const bottom = def.attachNodes.find((x) => x.id === 'bottom');
  const rB = bottom ? bottom.size / 2 : R;
  const engine = def.attachNodes.find((x) => x.id.startsWith('engine'));
  const yLo = P.num('aftDeck', 0.16);
  const yHi = P.num('fwdDeck', H - 0.32);
  const solar = new Set(parseList(P.str('solarFaces', '')).flatMap((e) => e.n));
  const cells = mat(P.str('cells', 'paint-navy'), where);
  const blanket = mat(P.str('blanket', 'mli-gold'), where);
  const cmd = def.modules.find((m) => m.type === 'command');
  const camera = cmd && cmd.type === 'command' ? cmd.sensorCamera : undefined;
  const hasAntenna = def.modules.some((m) => m.type === 'antenna');
  const dishR = P.num('dishRadius', 0.3);
  const dishAt = parseList(P.str('dish', '-0.1,-0.12'))[0]!.n;
  // The prism's corners: counter-clockwise in (x, z), a face's normal at every eighth of a turn from +Z.
  const rot = Math.PI / n;
  const corners = ngon(n, rc, rot);
  const faces = corners.map((c, k) => {
    const d = corners[(k + 1) % n]!;
    return { phi: Math.atan2((c[0] + d[0]) / 2, (c[1] + d[1]) / 2), k };
  });

  const body = buildModel(`${def.id}.body`, (b) => {
    // ---- the interface ring on the adapter, its bolts and the separation springs' pads
    b.mat('alu-machined').masks(0.25, 1, 0.2, 0);
    ringSolid(b, rB - 0.06, rB, 0, 0.05, b.pick(72, 36, 16), 'interface-ring');
    // ---- the decks and the prism of panels between them
    b.mat('alu-machined').masks(0.2, 1, 0.2, 0);
    extrude(b, corners, yLo - 0.025, yLo, false, 'aft-deck');
    extrude(b, corners, yHi, yHi + 0.025, false, 'fwd-deck');
    b.mat('steel-dark').masks(0.1, 0.7, 0.1, 0);
    extrude(b, ngon(n, rc - 0.02, rot), yLo, yHi, false, 'core');
    for (const f of faces) {
      const yc = (yLo + yHi) / 2;
      const h = yHi - yLo - 0.03;
      const w = faceW - 0.05;
      b.at(radialFrame(ap - 0.022, f.phi, yc), () => {
        if (solar.has(f.k)) {
          b.mat('alu-machined').masks(0.2, 1, 0.1, 0);
          box(b, h + 0.012, 0.016, w + 0.012, [0, 0.008, 0], 'array-frame');
          b.mat(cells).masks(0.02, 1, 0.05, 0);
          box(b, h, 0.02, w, [0, 0.01, 0], 'array');
          if (b.lod === 0) {
            // Interconnects between the rows and columns of cells.
            b.mat('tape-silver').masks(0, 1, 0, 0);
            const rows = Math.max(2, Math.round(h / 0.09));
            const cols = Math.max(2, Math.round(w / 0.11));
            for (let i = 1; i < rows; i++) box(b, 0.006, 0.002, w - 0.01, [-h / 2 + (h * i) / rows, 0.021, 0], 'interconnect');
            for (let j = 1; j < cols; j++) box(b, h - 0.01, 0.002, 0.005, [0, 0.021, -w / 2 + (w * j) / cols], 'interconnect');
          }
        } else {
          b.mat(blanket).masks(0.05, 1, 0.1, 0);
          box(b, h, 0.026, w, [0, 0.013, 0], 'blanket');
          if (b.lod === 0) {
            b.mat('tape-kapton').masks(0, 1, 0, 0);
            box(b, 0.03, 0.003, w, [0.12 - h / 2, 0.027, 0], 'tape');
            box(b, 0.03, 0.003, w, [h / 2 - 0.12, 0.027, 0], 'tape');
            box(b, h, 0.003, 0.03, [0, 0.027, 0], 'tape');
          }
        }
      });
    }
    // Longerons at the corners, flush with the panels.
    b.mat('alu-machined').masks(0.3, 1, 0.1, 0);
    for (const c of corners) rod(b, [c[0] * 0.985, yLo - 0.02, c[1] * 0.985], [c[0] * 0.985, yHi + 0.02, c[1] * 0.985], 0.016, b.pick(8, 6, 4), 'longeron');
    if (b.lod === 2) return;
    // ---- struts from the interface ring to the aft deck, the engine's mount plate and its struts
    b.mat('alu-machined').masks(0.2, 0.9, 0.3, 0);
    for (let k = 0; k < n; k++) {
      const a = corners[k]!;
      const phiA = Math.atan2(a[0], a[1]);
      for (const s of [-1, 1]) {
        const phi = phiA + s * 0.16;
        rod(b, [(rB - 0.03) * Math.sin(phi), 0.05, (rB - 0.03) * Math.cos(phi)], [a[0] * 0.92, yLo - 0.025, a[1] * 0.92], 0.012, b.pick(8, 6, 4), 'strut');
      }
    }
    if (engine) {
      const ye = engine.pos[1];
      const rp = engine.size / 2 + 0.04;
      b.mat('steel-dark').masks(0.2, 0.8, 0.6, 0);
      frustum(b, rp, rp, ye, ye + 0.025, b.pick(24, 16, 8), 'mount-plate');
      b.mat('alu-machined');
      for (let k = 0; k < 4; k++) {
        const phi = (k / 4) * TAU + Math.PI / 4;
        rod(b, [rp * 0.8 * Math.sin(phi), ye + 0.02, rp * 0.8 * Math.cos(phi)], [0.3 * Math.sin(phi), yLo - 0.025, 0.3 * Math.cos(phi)], 0.012, 6, 'mount-strut');
      }
      // Feed lines from the tanks' outlets in the aft deck to the engine's valves.
      b.mat('steel-brushed').masks(0.2, 1, 0.4, 0);
      for (const phi of [0.6, 0.6 + Math.PI]) {
        pipe(b, [[0.26 * Math.sin(phi), yLo - 0.02, 0.26 * Math.cos(phi)], [0.22 * Math.sin(phi), ye + 0.06, 0.22 * Math.cos(phi)], [(rp - 0.02) * Math.sin(phi + 0.5), ye + 0.03, (rp - 0.02) * Math.cos(phi + 0.5)]], 0.012, 0.04, { segs: 8, tag: 'feed-line' });
      }
    }
    // ---- on the forward deck
    const yd = yHi + 0.025;
    if (camera) {
      // The science camera: a baffled tube whose lens is where the sensor camera looks from.
      const [cx, cy, cz] = camera.pos as Vec3Tuple;
      b.at(xf.translate(cx, 0, cz), () => {
        b.mat('anodised').masks(0.1, 1, 0, 0);
        frustum(b, 0.072, 0.072, yd, cy - 0.06, b.pick(24, 14, 8), 'camera');
        frustum(b, 0.075, 0.09, cy - 0.06, cy - 0.015, b.pick(24, 14, 8), 'camera-hood');
        b.mat('glass').masks(0, 1, 0, 0);
        frustum(b, 0.05, 0.05, cy - 0.04, cy - 0.025, b.pick(20, 12, 8), 'lens');
      });
    }
    if (hasAntenna) {
      // High-gain dish on a short mast, facing up, with its feed on a tripod.
      const [dx, dz] = [dishAt[0] ?? 0, dishAt[1] ?? 0];
      b.at(xf.translate(dx, 0, dz), () => {
        b.mat('alu-machined').masks(0.2, 1, 0, 0);
        frustum(b, 0.05, 0.04, yd, yd + 0.07, b.pick(16, 10, 6), 'dish-mast');
        const depth = dishR * 0.2;
        const y0 = yd + 0.07;
        b.mat('paint-white').masks(0.1, 1, 0, 0);
        const dp = Profile.at(0, y0);
        const k = b.pick(10, 6, 4);
        for (let i = 1; i <= k; i++) dp.to((dishR * i) / k, y0 + depth * (i / k) ** 2);
        dp.hard().corner(dishR - 0.004, y0 + depth + 0.016);
        for (let i = k - 1; i >= 0; i--) dp.to((dishR * i) / k, y0 + 0.016 + depth * (i / k) ** 2);
        lathe(b, dp.outward(), { segs: b.pick(36, 18, 10), tag: 'dish' });
        if (b.lod === 0) {
          b.mat('steel-dark');
          const focus = y0 + depth + dishR * 0.42;
          for (let i = 0; i < 3; i++) {
            const a = (i / 3) * TAU;
            rod(b, [dishR * 0.82 * Math.sin(a), y0 + 0.016 + depth * 0.67, dishR * 0.82 * Math.cos(a)], [0, focus, 0], 0.005, 6, 'feed-strut');
          }
          b.mat('alu-machined');
          frustum(b, 0.025, 0.035, focus - 0.02, focus + 0.03, 10, 'feed');
        }
      });
      // Low-gain antennas at two corners of the deck.
      b.mat('paint-white').masks(0.1, 1, 0, 0);
      for (const k of [1, 5]) {
        const c = corners[k % n]!;
        b.at(xf.translate(c[0] * 0.86, 0, c[1] * 0.86), () => {
          frustum(b, 0.022, 0.022, yd, yd + 0.07, 10, 'lga-mast');
          frustum(b, 0.045, 0.012, yd + 0.07, yd + 0.13, 12, 'lga');
        });
      }
    }
    // Star trackers: boxes with baffles looking up and out.
    for (const k of [3, 7]) {
      const c = corners[k % n]!;
      const phi = Math.atan2(c[0], c[1]);
      b.at(xf.mul(xf.translate(c[0] * 0.78, yd, c[1] * 0.78), xf.rotY(phi)), () => {
        b.mat('anodised').masks(0.15, 1, 0, 0);
        box(b, 0.1, 0.08, 0.1, [0, 0.04, 0], 'tracker');
        b.at(xf.mul(xf.translate(0, 0.08, 0.02), xf.rotX(0.45)), () => {
          frustum(b, 0.03, 0.05, 0, 0.09, b.pick(16, 10, 6), 'baffle');
          b.mat('glass');
          frustum(b, 0.022, 0.022, 0.005, 0.012, 10, 'tracker-lens');
        });
      });
    }
    if (b.lod === 0) {
      b.mat('steel-bare').masks(0.3, 1, 0.2, 0);
      boltCircle(b, rB - 0.03, 0.05, Math.round((TAU * rB) / 0.08), 0.007, 0.005);
      for (const c of corners) b.at(xf.translate(c[0] * 0.93, yd, c[1] * 0.93), () => bolt(b, 0.008, 0.006));
      b.mat('steel-dark');
      for (const f of faces) b.at(radialFrame(ap - 0.03, f.phi, yHi - 0.02), () => ball(b, 0.012, 0.02, 8, 5, 0.012, 'lift-point'));
    }
  });
  return { models: { body }, pose: staticPose };
};
