/**
 * The structures of a long-haul cruiser:
 *
 * 'structure.thrust': a short drum between the last propellant tank and the engines: a stringer-stiffened skin
 * with end flanges, and inside it a thrust cone from every engine mount (the 'engine*' nodes) up to a ring
 * frame, a radiation shadow shield over each engine (a tungsten and hydride disc in a machined rim), radial
 * beams from the cones to the skin and the propellant lines from the tank's sump down to each engine's pump.
 *
 * 'structure.truss': an open conical truss from a wide base ring (the bottom node) to a narrow top ring (the
 * top node): longerons and diagonals between ring frames, radiator panels on two faces, spherical tanks of the
 * part's small propellant resource and power boxes inside on a deck, mounting rings for ports that stand on its
 * cone (`ports`), brackets for thruster quads (`quads`), and a floodlight (with a light module).
 */
import type { Vec3Tuple } from '@/core/math';
import { norm3, polar, xf } from '../geom/builder';
import { DEG, Profile, TAU, ball, beam, bolt, boltCircle, boltRing, box, frustum, lathe, pipe, radialFrame, ringSolid, rod } from '../geom/prims';
import { isMatId, type MatId } from '../materials';
import { band, buildModel, curvedPanel, parseList, stringers, surfaceFrame } from './common';
import { Params, staticPose, type PartGenerator, type PoseInput, type PoseSink } from './types';

const mat = (id: string, where: string): MatId => {
  if (!isMatId(id)) throw new Error(`${where}: unknown material "${id}"`);
  return id;
};

export const structureThrust: PartGenerator = ({ def, params }) => {
  const where = `visuals/parts/${def.id}`;
  const P = new Params(params, where);
  const R = def.bounds.radius;
  const H = def.bounds.yMax;
  const wall = P.num('wall', 0.05);
  const skin = mat(P.str('skin', 'carbon'), where);
  const inner = mat(P.str('inner', 'primer'), where);
  const shieldR = P.num('shieldRadius', 1.3);
  const engines = def.attachNodes.filter((n) => n.id.startsWith('engine'));
  const yFrame = H - 0.22;

  const body = buildModel(`${def.id}.body`, (b) => {
    const segs = b.pick(144, 64, 24);
    // ---- skin with its end flanges (one closed ring section)
    b.mat(skin).masks(0.15, 1, 0.5, 0);
    const p = Profile.at(R - 0.14, 0).mat('alu-machined');
    p.corner(R, 0).mat(skin);
    p.corner(R, H).mat('alu-machined');
    p.corner(R - 0.14, H).mat(inner);
    p.corner(R - 0.14, H - 0.06);
    p.corner(R - wall, H - 0.06);
    p.corner(R - wall, 0.06);
    p.corner(R - 0.14, 0.06).mat('alu-machined');
    p.corner(R - 0.14, 0).close();
    lathe(b, p, { segs, tag: 'shell', mask: (y, _phi, r, m) => void ((m.ao = r > R - 1e-3 ? 1 : 0.55), (m.soot = r > R - 1e-3 ? Math.max(0, 0.5 - y) : 0.6)) });
    if (b.lod < 2) {
      b.mat(skin).masks(0.1, 1, 0.4, 0);
      stringers(b, R, 0.12, R, H - 0.12, b.pick(96, 48, 0), 0.06, 0.035);
      b.mat('steel-bare').masks(0.3, 1, 0.4, 0);
      band(b, R, 0.05, 0.08, 0.012, segs, 'frame');
      band(b, R, H - 0.05, 0.08, 0.012, segs, 'frame');
      // The ring frame the thrust beams end on.
      b.mat(inner).masks(0.1, 0.6, 0.4, 0);
      ringSolid(b, R - 0.32, R - wall + 0.002, yFrame - 0.08, yFrame + 0.08, segs, 'frame');
    }
    if (b.lod === 0) {
      b.mat('steel-bare').masks(0.3, 1, 0.4, 0);
      boltRing(b, R + 0.012, 0.05, Math.round((TAU * R) / 0.2), 0.012, 0.009);
      boltRing(b, R + 0.012, H - 0.05, Math.round((TAU * R) / 0.2), 0.012, 0.009);
    }
    // ---- per engine: thrust cone, shadow shield, beams, feed line
    for (const n of engines) {
      const c: Vec3Tuple = [n.pos[0], n.pos[1], n.pos[2]];
      const rm = n.size / 2 + 0.05;
      const phi = Math.atan2(c[0], c[2]);
      const yS0 = c[1] + 0.38;
      const yS1 = yS0 + 0.3;
      b.at(xf.translate(c[0], 0, c[2]), () => {
        // Thrust cone from the mount ring up to the shield's rim, and a second cone on to the ring frame.
        b.mat('alu-machined').masks(0.2, 0.8, 0.5, 0);
        ringSolid(b, rm - 0.08, rm + 0.04, c[1], c[1] + 0.06, b.pick(48, 24, 12), 'mount-ring');
        const cone = Profile.at(rm, c[1] + 0.05).corner(rm + 0.04, c[1] + 0.05).corner(shieldR - 0.02, yS0).corner(shieldR - 0.06, yS0).close();
        lathe(b, cone, { segs: b.pick(48, 24, 12), tag: 'thrust-cone' });
        // The shield: a thick disc in a machined rim.
        b.mat('steel-dark').masks(0.1, 0.7, 0.6, 0);
        frustum(b, shieldR, shieldR, yS0, yS1, b.pick(64, 32, 12), 'shadow-shield');
        if (b.lod < 2) {
          b.mat('alu-machined').masks(0.2, 0.8, 0.5, 0);
          band(b, shieldR, yS0 + 0.04, 0.06, 0.02, b.pick(64, 32, 12), 'band');
          band(b, shieldR, yS1 - 0.04, 0.06, 0.02, b.pick(64, 32, 12), 'band');
          b.mat('alu-machined').masks(0.2, 0.8, 0.3, 0);
          const top = Profile.at(shieldR - 0.1, yS1).corner(shieldR, yS1).corner(0.9, yFrame - 0.08).corner(0.8, yFrame - 0.08).close();
          lathe(b, top, { segs: b.pick(48, 24, 12), tag: 'upper-cone' });
        }
        if (b.lod === 0) {
          b.mat('steel-bare').masks(0.3, 1, 0.5, 0);
          boltRing(b, shieldR + 0.002, yS0 + 0.04, 40, 0.01, 0.007);
        }
      });
      if (b.lod === 2) continue;
      // Radial beams from the cone's top to the ring frame, three per engine.
      b.mat('alu-machined').masks(0.2, 0.7, 0.4, 0);
      for (const d of [-0.55, 0, 0.55]) {
        const a = phi + d;
        const from: Vec3Tuple = [c[0] + 0.9 * Math.sin(a), yFrame, c[2] + 0.9 * Math.cos(a)];
        const dir = norm3([from[0], 0, from[2]]);
        const to: Vec3Tuple = [dir[0] * (R - 0.3), yFrame, dir[2] * (R - 0.3)];
        beam(b, from, to, 0.12, 0.16, [0, 1, 0], 'thrust-beam');
      }
      // Propellant line from the sump at the axis, through the frame, down beside the shield to the pump inlet.
      b.mat('steel-brushed').masks(0.1, 0.9, 0.2, 0);
      const side = phi + Math.PI * 0.62;
      pipe(b, [[0, H + 0.02, 0], [0, H - 0.3, 0], [c[0] * 0.45, yFrame - 0.1, c[2] * 0.45], [c[0] + (shieldR + 0.12) * Math.sin(side), yS1, c[2] + (shieldR + 0.12) * Math.cos(side)], [c[0] + (shieldR + 0.12) * Math.sin(side), c[1] + 0.1, c[2] + (shieldR + 0.12) * Math.cos(side)], [c[0] + 0.85 * Math.sin(side), c[1] + 0.02, c[2] + 0.85 * Math.cos(side)]], 0.075, 0.25, { segs: b.pick(14, 10, 6), tag: 'feed-line' });
    }
    if (b.lod < 2) {
      // The hub at the axis that carries the beams' inner ends and the sump's outlet.
      b.mat('alu-machined').masks(0.2, 0.7, 0.4, 0);
      frustum(b, 0.42, 0.42, yFrame - 0.12, yFrame + 0.12, b.pick(32, 16, 8), 'hub');
      for (const n of engines) beam(b, [0, yFrame, 0], [n.pos[0] * 0.62, yFrame, n.pos[2] * 0.62], 0.1, 0.14, [0, 1, 0], 'thrust-beam');
    }
  });
  return { models: { body }, pose: staticPose };
};

export const structureTruss: PartGenerator = ({ def, params }) => {
  const where = `visuals/parts/${def.id}`;
  const P = new Params(params, where);
  const H = def.bounds.yMax;
  const R0 = (def.attachNodes.find((n) => n.id === 'bottom')?.size ?? 2 * def.bounds.radius) / 2;
  const R1 = (def.attachNodes.find((n) => n.id === 'top')?.size ?? def.bounds.radius) / 2;
  const rA = R0 - P.num('baseInset', 0.1);
  const rAt = (y: number): number => rA + ((R1 - rA) * y) / H;
  const longerons = P.num('longerons', 12);
  const strutMat = mat(P.str('struts', 'carbon'), where);
  const radMat = mat(P.str('radiator', 'paint-white'), where);
  const radiators = parseList(P.str('radiators', ''));
  const ports = parseList(P.str('ports', ''));
  const quads = parseList(P.str('quads', ''));
  const rings = parseList(P.str('frames', '')).flatMap((e) => e.n);
  const hasLight = def.modules.some((m) => m.type === 'light');
  const flood = parseList(P.str('floodlight', ''))[0]?.n;
  const tanks = (def.resources ?? []).filter((r) => r.capacity > 0);

  const body = buildModel(`${def.id}.body`, (b) => {
    const segs = b.pick(128, 56, 24);
    // ---- base and top rings, and the ring frames between them
    b.mat('alu-machined').masks(0.2, 1, 0.4, 0);
    // (The base ring stays inside the bottom node's edge: a fairing that stands on the same node encloses it.)
    ringSolid(b, R0 - 0.5, R0 - 0.12, 0, 0.14, segs, 'base-ring');
    ringSolid(b, R1 - 0.3, R1, H - 0.14, H, b.pick(96, 48, 20), 'top-ring');
    for (const y of rings) ringSolid(b, rAt(y) - 0.12, rAt(y) + 0.02, y - 0.06, y + 0.06, segs, 'frame');
    // ---- longerons and diagonals between the frames
    b.mat(strutMat).masks(0.15, 1, 0.3, 0);
    const levels = [0.14, ...rings, H - 0.14];
    for (let k = 0; k < longerons; k++) {
      const phi = ((k + 0.5) / longerons) * TAU;
      rod(b, polar(rAt(0.14) - 0.04, phi, 0.14), polar(rAt(H - 0.14) - 0.04, phi, H - 0.14), 0.065, b.pick(12, 8, 5), 'longeron');
      if (b.lod === 2) continue;
      for (let l = 0; l + 1 < levels.length; l++) {
        const ya = levels[l]!;
        const yb = levels[l + 1]!;
        const phi2 = ((k + 1.5) / longerons) * TAU;
        const a = l % 2 === 0 ? polar(rAt(ya) - 0.04, phi, ya) : polar(rAt(ya) - 0.04, phi2, ya);
        const c = l % 2 === 0 ? polar(rAt(yb) - 0.04, phi2, yb) : polar(rAt(yb) - 0.04, phi, yb);
        rod(b, a, c, 0.04, b.pick(10, 6, 4), 'diagonal');
      }
      if (b.lod === 0) {
        b.mat('alu-machined');
        for (const y of levels) b.at(radialFrame(rAt(y) - 0.04, phi, y), () => box(b, 0.12, 0.1, 0.16, [0, 0, 0], 'node-fitting'));
        b.mat(strutMat);
      }
    }
    if (b.lod === 2) return;
    // ---- radiator panels on the cone: "mat@phiDeg,y0,y1,width"
    for (const e of radiators) {
      const phi = e.n[0]! * DEG;
      const y0 = e.n[1]!;
      const y1 = e.n[2]!;
      const w = e.n[3]!;
      b.mat(e.name ? mat(e.name, where) : radMat).masks(0.05, 1, 0.2, 0);
      curvedPanel(b, (y: number) => rAt(y) + 0.09, phi, (y0 + y1) / 2, w, (y1 - y0) * Math.hypot(1, (R1 - rA) / H), 0.03, 'radiator');
      if (b.lod === 0) {
        b.mat('alu-machined').masks(0.2, 1, 0.2, 0);
        const ribs = Math.max(2, Math.round((y1 - y0) / 0.3));
        for (let k = 1; k < ribs; k++) {
          const y = y0 + ((y1 - y0) * k) / ribs;
          curvedPanel(b, (yy: number) => rAt(yy) + 0.12, phi, y, w - 0.08, 0.014, 0.006, 'radiator-rib');
        }
        b.mat('steel-brushed');
        // Coolant headers along the panel's edges.
        for (const s of [-1, 1]) {
          const a = phi + (s * (w / 2 + 0.04)) / rAt((y0 + y1) / 2);
          rod(b, polar(rAt(y0) + 0.12, a, y0), polar(rAt(y1) + 0.12, a, y1), 0.028, 8, 'header');
        }
      }
    }
    // ---- the propellant spheres and the power boxes on a deck inside
    const yDeck = P.num('deckY', 0.9);
    b.mat('alu-machined').masks(0.15, 0.7, 0.2, 0);
    ringSolid(b, 0.6, rAt(yDeck) - 0.1, yDeck - 0.04, yDeck, segs, 'deck');
    const nT = Math.max(2, Math.min(6, tanks.length * 4));
    for (let k = 0; k < nT; k++) {
      const phi = ((k + 0.5) / nT) * TAU;
      const rr = rAt(yDeck) * 0.55;
      b.mat('carbon').masks(0.05, 0.8, 0.1, 0);
      b.at(xf.translate(...polar(rr, phi, yDeck + 0.5)), () => ball(b, 0.45, 0, b.pick(24, 14, 8), b.pick(14, 8, 5), 0.45, 'tank'));
      if (b.lod === 0) {
        b.mat('steel-bare').masks(0.3, 1, 0.2, 0);
        b.at(xf.translate(...polar(rr, phi, yDeck + 0.5)), () => band(b, 0.45, 0, 0.05, 0.008, 24, 'strap'));
        for (let j = 0; j < 3; j++) {
          const a = phi + (j / 3) * TAU;
          rod(b, [polar(rr, phi, 0)[0] + 0.4 * Math.sin(a), yDeck, polar(rr, phi, 0)[2] + 0.4 * Math.cos(a)], polar(rr, phi, yDeck + 0.2), 0.02, 6, 'strut');
        }
      }
      b.mat('paint-grey').masks(0.2, 0.8, 0.2, 0);
      b.at(radialFrame(rr, phi + Math.PI / nT, yDeck + 0.2), () => box(b, 0.4, 0.3, 0.55, [0, 0, 0], 'power-box'));
    }
    // ---- mounting rings for ports on the cone: "phiDeg,y,radius,plane"
    for (const e of ports) {
      const [phiD, y, rad, plane] = e.n as [number, number, number, number];
      const phi = phiD * DEG;
      b.mat('alu-machined').masks(0.2, 1, 0.3, 0);
      b.at(radialFrame(plane - 0.08, phi, y), () => {
        ringSolid(b, rad - 0.2, rad + 0.04, 0, 0.08, b.pick(64, 32, 16), 'port-ring');
        if (b.lod === 0) {
          b.mat('steel-bare');
          for (let k = 0; k < 24; k++) {
            const a = (k / 24) * TAU;
            b.at(xf.translate((rad + 0.01) * Math.sin(a), 0.08, (rad + 0.01) * Math.cos(a)), () => bolt(b, 0.012, 0.008));
          }
        }
      });
      // Struts from the ring to the nearest longeron nodes above and below.
      b.mat(strutMat).masks(0.15, 1, 0.3, 0);
      const ringC = polar(plane - 0.04, phi, y);
      for (const [dy, dphi] of [[-1, -1], [-1, 1], [1, -1], [1, 1]] as const) {
        const yy = Math.max(0.2, Math.min(H - 0.2, y + dy * (rad + 0.25)));
        const a = phi + (dphi * (rad + 0.1)) / plane;
        const on = polar(rAt(yy) - 0.04, a, yy);
        const att: Vec3Tuple = [ringC[0] + (rad * 0.85 * dphi) * Math.cos(phi), ringC[1] + dy * rad * 0.6, ringC[2] - (rad * 0.85 * dphi) * Math.sin(phi)];
        rod(b, on, att, 0.045, b.pick(10, 6, 4), 'port-strut');
      }
    }
    // ---- brackets for thruster quads: "phiDeg,y,radial"
    for (const e of quads) {
      const [phiD, y, rq] = e.n as [number, number, number];
      const phi = phiD * DEG;
      const depth = rq - (rAt(y) - 0.04);
      b.mat('alu-machined').masks(0.2, 1, 0.4, 0);
      b.at(radialFrame(rAt(y) - 0.04, phi, y), () => box(b, 0.5, depth, 0.5, [0, depth / 2, 0], 'quad-bracket'));
    }
    if (hasLight && flood) {
      const [phiD, y] = flood as [number, number];
      b.at(surfaceFrame((yy: number) => rAt(yy) + 0.05, phiD * DEG, y, 0), () => {
        b.mat('steel-dark').masks(0.2, 1, 0.1, 0);
        box(b, 0.22, 0.12, 0.3, [0, 0.06, 0], 'flood-housing');
      });
    }
    if (b.lod === 0) {
      b.mat('steel-bare').masks(0.3, 1, 0.4, 0);
      boltCircle(b, R0 - 0.3, 0.14, Math.round((TAU * R0) / 0.25), 0.014, 0.01);
    }
  });
  const models: Record<string, ReturnType<typeof buildModel>> = { body };
  if (hasLight && flood) {
    const [phiD, y] = flood as [number, number];
    models['lamp'] = buildModel(`${def.id}.lamp`, (b) => {
      b.mat('lamp').masks(0, 1, 0, 0);
      b.at(surfaceFrame((yy: number) => rAt(yy) + 0.05, phiD * DEG, y, 0), () => box(b, 0.16, 0.02, 0.24, [0, 0.13, 0], 'flood-lens'));
    });
  }
  const pose = (input: PoseInput, emit: PoseSink): void => {
    emit('body', null, null);
    if (models['lamp']) emit('lamp', null, null, { emissive: input.anim.lamp * 0.4, castShadow: false, cold: true });
  };
  return { models, pose };
};
