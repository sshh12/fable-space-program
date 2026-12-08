/**
 * Orbital hardware of the crew ferry and the station (the fleet's docking wave):
 *
 * 'dock.port': an androgynous docking mechanism in the manner of the International Docking System Standard
 * (NASA's NDS / IDSS): a white housing on a base flange, a machined hard-capture collar whose face carries a
 * dark trough with the latch hooks and the seal, and a soft-capture ring at the inner edge of the face with
 * inward-leaning guide petals (one per allowed roll step: 3 on a type C port, 4 on a type H). Everything is
 * read from the part definition: the mating face is the dockingPort module's node (its height and the
 * collar's radius from the definition), the base is the other node, the petal count and their azimuths
 * follow the module's roll step so that two ports mated face to face put their petals BETWEEN each other's
 * (a port mated to another is the other turned half a turn about its roll reference: a petal at azimuth phi
 * lands at 180 - phi, so the petals start at 90 - 90 / n modulo 180 / n). The bore is open from the face down
 * to the hatch deeper than a petal is tall: the other port's petals reach into it when the two faces meet.
 * The hatch carries a black-and-white docking target. Models: 'body' and 'lamp' (indicator lamps on the
 * collar, lit while the port is armed and free or in soft capture).
 *
 * 'rcs.quad': a surface-mounted thruster quad: mounting plate, housing, one thruster per thruster of the
 * part's rcs module at its position and direction.
 *
 * 'module.service': a short cylindrical module (service module, avionics ring): a closed shell from the
 * base node to the top node with an aft closure that rises to the engine mount, ring frames, raised radiator
 * panels and raceways.
 *
 * 'module.hab': a pressurised station module: a barrel under micrometeoroid blankets between end cones, ring
 * frames, raised radiator and body-mounted solar panels, yellow handrails, windows, an antenna dish (with an
 * antenna module) and a floodlight (with a light module).
 */
import type { DockingPortModuleDef, PartDef } from '@/core/contracts/defs';
import type { QuatTuple, Vec3Tuple } from '@/core/math';
import { cross3, norm3, xf, type MeshBuilder } from '../geom/builder';
import { DEG, Profile, TAU, ball, bolt, boltCircle, boltRing, box, extrude, frustum, lathe, radialFrame, ringSolid, rod, torus } from '../geom/prims';
import { isMatId, type MatId } from '../materials';
import { band, buildModel, curvedPanel, parseList, raceway, seams, thruster, umbilicalPlate, ventPort } from './common';
import { Params, moduleOf, staticPose, type PartGenerator, type PartModel, type PoseInput, type PoseSink, type VisualParams } from './types';

const mat = (id: string, where: string): MatId => {
  if (!isMatId(id)) throw new Error(`${where}: unknown material "${id}"`);
  return id;
};

/** Petal count and the azimuth of the first petal (radians) for a port of roll step `stepDeg` (see the header). */
export function petalLayout(stepDeg: number): { count: number; phase: number } {
  const count = Math.max(3, Math.min(8, Math.round(360 / Math.max(1, stepDeg))));
  const period = 180 / count;
  const phase = (((90 - 90 / count) % period) + period) % period;
  return { count, phase: phase * DEG };
}

/** Brightness of the indicator lamps of a port (0 = off). */
export function portLampLevel(state: string | undefined): number {
  return state === 'ready' || state === 'soft' ? 0.3 : 0;
}

export const dockPort: PartGenerator = ({ def, params }) => {
  const where = `visuals/parts/${def.id}`;
  const P = new Params(params, where);
  const port = def.modules.find((m): m is DockingPortModuleDef => m.type === 'dockingPort');
  if (!port) throw new Error(`${where}: dock.port needs a dockingPort module`);
  const faceNode = def.attachNodes.find((n) => n.id === port.node);
  if (!faceNode) throw new Error(`${where}: the dockingPort module's node "${port.node}" is not an attach node`);
  const baseNode = def.attachNodes.find((n) => n.id !== port.node);
  const R = def.bounds.radius;
  const Hf = faceNode.pos[1];
  const Rb = Math.min(R, (baseNode?.size ?? 2 * R) / 2);
  const rB = P.num('bore', R * 0.52);
  const skirt = P.num('skirt', 0.08);
  const collarH = P.num('collarHeight', 0.2);
  const yC = Hf - collarH;
  const Rh = Math.min(R - 0.02, P.num('housingRadius', R - 0.08));
  const yFl = P.num('flangeHeight', 0.04);
  const yCone = Math.max(yFl + 0.02, Math.min(yC - 0.04, P.num('coneTop', yFl + (Rh - Rb) * 0.6)));
  const trough = P.num('troughDepth', 0.04);
  const land = P.num('outerLand', 0.06);
  const inner = P.num('innerLand', 0.07);
  const petalH = P.num('petalHeight', 0.26);
  const petalW = P.num('petalWidth', 0.3);
  const lean = P.num('petalLeanDeg', 16) * DEG;
  const pt = P.num('petalThickness', 0.022);
  // Clearance of the petals' edges from the bore wall at the face (they reach into the mated port's bore).
  const clear = P.num('petalClearance', 0.014);
  const post = P.num('targetPost', 0.08);
  const yH = P.num('hatchY', Hf - petalH - 0.04 - post);
  if (yH + post > Hf - petalH - 0.02) throw new Error(`${where}: the hatch's target stands where a mated port's petals reach`);
  const skin = mat(P.str('skin', 'paint-white-b'), where);
  const petalMat = mat(P.str('petal', 'paint-white-b'), where);
  const lamps = P.num('lamps', 2);
  const hooks = P.num('hooks', 12);
  const { count: nPetal, phase: petalPhase } = petalLayout(port.capture.rollStepDeg);
  // A flat petal whose edges stay `clear` inside the bore: its outer face's radius at the base.
  const hw = petalW / 2;
  const rP = Math.sqrt(Math.max(0.01, (rB - clear) * (rB - clear) - hw * hw));
  const segs = (b: MeshBuilder): number => b.pick(96, 48, 20);
  const lampY = Hf - Math.min(0.04, collarH * 0.3);

  const body = buildModel(`${def.id}.body`, (b) => {
    // One solid of revolution: skirt, base flange, housing, collar, the face (outer land, trough, inner land
    // with the seal), the bore down to the hatch.
    b.mat('alu-machined').masks(0.2, 1, 0.2, 0);
    const p = Profile.at(0, -skirt).mat('alu-machined');
    p.corner(Rb - 0.012, -skirt);
    p.corner(Rb - 0.012, 0);
    p.corner(Math.min(R, Rb + 0.035), 0);
    p.corner(Math.min(R, Rb + 0.035), yFl);
    p.corner(Math.min(Rb, Rh), yFl).mat(skin);
    p.corner(Rh, yCone);
    p.corner(Rh, yC).mat('alu-machined');
    p.corner(R, yC);
    p.corner(R, Hf);
    p.corner(R - land, Hf).mat('anodised');
    p.corner(R - land, Hf - trough);
    p.corner(rB + inner, Hf - trough);
    p.corner(rB + inner, Hf).mat('rubber');
    p.corner(rB + inner * 0.62, Hf).mat('alu-machined');
    p.corner(rB, Hf).mat('alu-cast');
    p.corner(rB, yH).mat(skin);
    p.corner(0, yH);
    lathe(b, p, { segs: segs(b), tag: 'port-body' });
    if (b.lod < 2) {
      // Hard-capture hooks in the trough (their drive housings sunk in it), below the mating plane.
      const rHook = (R - land + rB + inner) / 2;
      const wTrough = R - land - rB - inner;
      for (let i = 0; i < hooks; i++) {
        const phi = ((i + 0.5) / hooks) * TAU;
        b.at(xf.mul(xf.translate(rHook * Math.sin(phi), Hf - trough, rHook * Math.cos(phi)), xf.rotY(phi)), () => {
          b.mat('steel-dark').masks(0.3, 0.8, 0.1, 0);
          box(b, wTrough * 0.5, trough * 0.55, wTrough * 0.8, [0, trough * 0.27, 0], 'hook-housing');
          b.mat('steel-bare').masks(0.4, 1, 0.1, 0);
          box(b, wTrough * 0.22, trough * 0.88, wTrough * 0.3, [0, trough * 0.44, -wTrough * 0.12], 'hook');
        });
      }
      // Petal roots: brackets on the bore wall under each petal.
      for (let i = 0; i < nPetal; i++) {
        const phi = petalPhase + (i / nPetal) * TAU;
        const r0 = rP - pt - 0.004;
        const depth = rB + 0.004 - r0;
        b.mat('alu-machined').masks(0.3, 0.85, 0.1, 0);
        b.at(radialFrame(r0, phi, Hf - 0.05), () => box(b, 0.09, depth, petalW * 0.62, [-0.0, depth / 2, 0], 'petal-root'));
      }
      // Housing: seams of the thermal cover, actuator electronics boxes, a cable raceway.
      if (yC - yCone > 0.08) {
        b.mat('tape-silver').masks(0, 1, 0.2, 0);
        seams(b, Rh, yCone + 0.01, yC - 0.01, Math.max(4, nPetal * 2), 0.03, 0.0015, TAU / (nPetal * 4));
        for (let i = 0; i < nPetal; i++) {
          const phi = petalPhase + ((i + 0.5) / nPetal) * TAU;
          const h = Math.min(0.12, (yC - yCone) * 0.6);
          b.mat('mli-silver').masks(0.1, 0.9, 0.2, 0);
          b.at(radialFrame(Rh - 0.004, phi, (yCone + yC) / 2), () => box(b, h, 0.05, h * 1.6, [0, 0.025, 0], 'avionics'));
          b.mat('steel-dark').masks(0.2, 0.9, 0.2, 0);
          b.at(radialFrame(Rh - 0.004, phi + 0.3 / Rh, (yCone + yC) / 2), () => box(b, h * 0.7, 0.03, 0.05, [0, 0.015, 0], 'connector'));
        }
        raceway(b, Rh, petalPhase + Math.PI / nPetal + TAU / (nPetal * 4), yCone + 0.01, yC - 0.005, 0.07, 0.025, 'steel-brushed');
      }
      // Collar: a raised band at its foot and the lamp bezels.
      b.mat('steel-bare').masks(0.3, 1, 0.2, 0);
      band(b, R, yC + 0.018, 0.03, 0.006, segs(b), 'band');
      for (let i = 0; i < lamps; i++) {
        const phi = Math.PI / 2 + (i / lamps) * TAU;
        b.mat('anodised').masks(0.2, 1, 0.1, 0);
        b.at(radialFrame(R - 0.004, phi, lampY), () => frustum(b, 0.034, 0.03, 0, 0.018, b.pick(16, 10, 6), 'lamp-bezel'));
      }
      // The docking target on the hatch: a black disc with a white cross and a standoff cross on a post.
      b.mat('paint-black').masks(0, 1, 0, 0);
      frustum(b, rB * 0.42, rB * 0.42, yH - 0.002, yH + 0.004, b.pick(40, 20, 10), 'target');
      b.mat('paint-white').masks(0, 1, 0, 0);
      box(b, rB * 0.8, 0.003, rB * 0.06, [0, yH + 0.0055, 0], 'target-bar');
      box(b, rB * 0.06, 0.003, rB * 0.8, [0, yH + 0.0055, 0], 'target-bar');
      b.mat('steel-dark').masks(0.1, 1, 0, 0);
      rod(b, [0, yH + 0.004, 0], [0, yH + post - 0.006, 0], 0.012, b.pick(10, 6, 4), 'target-post');
      b.mat('paint-white').masks(0, 1, 0, 0);
      box(b, rB * 0.36, 0.006, 0.022, [0, yH + post - 0.003, 0], 'target-cross');
      box(b, 0.022, 0.006, rB * 0.36, [0, yH + post - 0.003, 0], 'target-cross');
      // Hatch: a rim and a handle.
      b.mat('alu-machined').masks(0.2, 0.8, 0, 0);
      ringSolid(b, rB - 0.05, rB - 0.012, yH - 0.001, yH + 0.018, b.pick(48, 24, 10), 'hatch-rim');
      b.mat('steel-dark');
      const hr = rB * 0.62;
      rod(b, [-0.09, yH + 0.05, hr], [0.09, yH + 0.05, hr], 0.01, 6, 'handle');
      for (const sx of [-1, 1]) rod(b, [sx * 0.09, yH - 0.001, hr], [sx * 0.09, yH + 0.055, hr], 0.009, 6, 'handle');
    }
    if (b.lod === 0) {
      b.mat('steel-bare').masks(0.3, 1, 0.2, 0);
      boltCircle(b, Math.min(R, Rb + 0.035) - 0.014, yFl, Math.max(16, Math.round((TAU * Rb) / 0.12)), 0.008, 0.005);
      boltRing(b, R, yC + 0.045, Math.max(24, Math.round((TAU * R) / 0.1)), 0.006, 0.004);
    }
    // Guide petals: flat plates leaning inward from the soft-capture ring, edges clear of the bore.
    b.mat(petalMat).masks(0.35, 1, 0.1, 0);
    const L = petalH / Math.cos(lean);
    const tw = petalW * 0.17;
    const poly: [number, number][] = [
      [-hw, -0.04],
      [hw, -0.04],
    ];
    const arcN = b.pick(8, 5, 3);
    for (let k = 0; k <= arcN; k++) {
      const a = (k / arcN) * Math.PI;
      poly.push([tw * Math.cos(a), L - tw + tw * Math.sin(a)]);
    }
    for (let i = 0; i < nPetal; i++) {
      const phi = petalPhase + (i / nPetal) * TAU;
      const er: Vec3Tuple = [Math.sin(phi), 0, Math.cos(phi)];
      const et: Vec3Tuple = [Math.cos(phi), 0, -Math.sin(phi)];
      const up: Vec3Tuple = norm3([-Math.sin(lean) * er[0], Math.cos(lean), -Math.sin(lean) * er[2]]);
      const yAx = cross3(up, et);
      const o: Vec3Tuple = [rP * er[0], Hf, rP * er[2]];
      // Local X along the ring, Z up the petal, Y = Z x X (inward): the polygon (x, z) extruded inward by the thickness.
      b.at(xf.fromAxes(o, et, yAx, up), () => extrude(b, poly, 0, pt, false, 'petal'));
    }
  });

  const lamp = buildModel(`${def.id}.lamp`, (b) => {
    b.mat('lamp').masks(0, 1, 0, 0);
    for (let i = 0; i < lamps; i++) {
      const phi = Math.PI / 2 + (i / lamps) * TAU;
      b.at(radialFrame(R + 0.012, phi, lampY), () => ball(b, 0.022, 0.0, b.pick(14, 8, 6), b.pick(8, 5, 3), 0.012, 'lamp-lens'));
    }
  });

  const pose = (input: PoseInput, emit: PoseSink): void => {
    emit('body', null, null);
    const st = moduleOf(input.modules, 'dockingPort');
    emit('lamp', null, null, { emissive: portLampLevel(st?.state), castShadow: false, cold: true });
  };
  return { models: { body, lamp }, pose };
};

/**
 * 'dock.adapter': a docking adapter between two port types, from a part with two dockingPort modules whose nodes
 * face opposite ways (the first at the bottom, facing down; the second at the top, facing up). Each face is the
 * whole 'dock.port' mechanism of its type (collar, hooks, soft-capture ring, petals phased by its roll step, lamps),
 * built from the parameters prefixed `low_` and `high_`; a ribbed conical pressure tunnel joins the two housings.
 */
export const dockAdapter: PartGenerator = ({ def, params, defs }) => {
  const where = `visuals/parts/${def.id}`;
  const P = new Params(params, where);
  const ports = def.modules.filter((m): m is DockingPortModuleDef => m.type === 'dockingPort');
  if (ports.length !== 2) throw new Error(`${where}: dock.adapter needs two dockingPort modules`);
  const nodeOf = (m: DockingPortModuleDef) => {
    const n = def.attachNodes.find((x) => x.id === m.node);
    if (!n) throw new Error(`${where}: the dockingPort module's node "${m.node}" is not an attach node`);
    return n;
  };
  const sorted = [...ports].sort((a, c) => nodeOf(a).pos[1] - nodeOf(c).pos[1]);
  const [low, high] = [sorted[0]!, sorted[1]!];
  const H = def.bounds.yMax;
  /** One port mechanism as its own part: base at y = 0, face at `height`, of radius `radius`. */
  const mechanism = (m: DockingPortModuleDef, prefix: string): { visual: ReturnType<PartGenerator>; height: number; radius: number } => {
    const sub: VisualParams = {};
    for (const [k, v] of Object.entries(params)) if (k.startsWith(prefix)) sub[k.slice(prefix.length)] = v;
    const height = P.num(`${prefix}height`);
    const radius = P.num(`${prefix}radius`);
    const face = nodeOf(m);
    const subDef: PartDef = {
      ...def,
      bounds: { radius, yMin: 0, yMax: height },
      attachNodes: [
        { id: 'base', pos: [0, 0, 0], dir: [0, -1, 0], size: 2 * (radius - 0.05) },
        { ...face, pos: [0, height, 0], dir: [0, 1, 0] },
      ],
      modules: [m],
    };
    return { visual: dockPort({ def: subDef, params: sub, defs }), height, radius };
  };
  const lo = mechanism(low, 'low_');
  const hi = mechanism(high, 'high_');
  const tunnelR0 = lo.radius - 0.12;
  const tunnelR1 = Math.min(hi.radius - 0.05, tunnelR0);
  const y0 = lo.height;
  const y1 = H - hi.height;
  if (!(y1 > y0)) throw new Error(`${where}: the two mechanisms are taller than the adapter`);
  const skin = mat(P.str('skin', 'paint-white-b'), where);
  const tunnel = buildModel(`${def.id}.tunnel`, (b) => {
    const segs = b.pick(96, 48, 20);
    b.mat(skin).masks(0.15, 1, 0.2, 0);
    const p = Profile.at(0, y0).mat('alu-machined');
    p.corner(tunnelR0 + 0.06, y0).mat(skin);
    p.corner(tunnelR0, y0 + 0.06);
    p.corner(tunnelR1, y1 - 0.06).mat('alu-machined');
    p.corner(tunnelR1 + 0.06, y1);
    p.corner(0, y1);
    lathe(b, p, { segs, tag: 'tunnel' });
    if (b.lod === 2) return;
    // Ring frames, longitudinal stiffeners and the transfer lines' feedthrough boxes.
    b.mat('alu-machined').masks(0.2, 1, 0.2, 0);
    const rAt = (y: number): number => tunnelR0 + ((tunnelR1 - tunnelR0) * (y - y0 - 0.06)) / (y1 - y0 - 0.12);
    for (const f of [0.3, 0.7]) band(b, rAt(y0 + (y1 - y0) * f), y0 + (y1 - y0) * f, 0.05, 0.016, segs, 'frame');
    const ribs = b.pick(16, 8, 0);
    for (let k = 0; k < ribs; k++) {
      const phi = ((k + 0.5) / ribs) * TAU;
      rod(b, [rAt(y0 + 0.08) * Math.sin(phi), y0 + 0.08, rAt(y0 + 0.08) * Math.cos(phi)], [rAt(y1 - 0.08) * Math.sin(phi), y1 - 0.08, rAt(y1 - 0.08) * Math.cos(phi)], 0.018, 6, 'rib');
    }
    b.mat('mli-silver').masks(0.1, 1, 0.2, 0);
    for (const phi of [0.4, 0.4 + Math.PI]) b.at(radialFrame(rAt((y0 + y1) / 2) - 0.004, phi, (y0 + y1) / 2), () => box(b, (y1 - y0) * 0.6, 0.07, 0.16, [0, 0.035, 0], 'feedthrough'));
  });
  const flip: QuatTuple = [1, 0, 0, 0];
  const named = (m: PartModel, name: string): PartModel => ({ ...m, name: `${def.id}.${name}` });
  const models = {
    lowBody: named(lo.visual.models['body']!, 'lowBody'),
    lowLamp: named(lo.visual.models['lamp']!, 'lowLamp'),
    highBody: named(hi.visual.models['body']!, 'highBody'),
    highLamp: named(hi.visual.models['lamp']!, 'highLamp'),
    tunnel,
  };
  const pose = (input: PoseInput, emit: PoseSink): void => {
    // The lower mechanism turned over about +X: its base up at the tunnel, its face down at y = 0.
    emit('lowBody', [0, lo.height, 0], flip);
    emit('lowLamp', [0, lo.height, 0], flip, { emissive: portLampLevel(moduleOf(input.modules, 'dockingPort', ports.indexOf(low))?.state), castShadow: false, cold: true });
    emit('tunnel', null, null);
    emit('highBody', [0, y1, 0], null);
    emit('highLamp', [0, y1, 0], null, { emissive: portLampLevel(moduleOf(input.modules, 'dockingPort', ports.indexOf(high))?.state), castShadow: false, cold: true });
  };
  return { models, pose };
};

export const rcsQuad: PartGenerator = ({ def, params }) => {
  const where = `visuals/parts/${def.id}`;
  const P = new Params(params, where);
  const rcs = def.modules.find((m) => m.type === 'rcs');
  if (!rcs || rcs.type !== 'rcs') throw new Error(`${where}: rcs.quad needs an rcs module`);
  const exitR = P.num('exitRadius', 0.032);
  const nozzleL = P.num('nozzleLength', 0.13);
  const half = P.num('housingHalf', 0.1);
  const housing = mat(P.str('skin', 'paint-white-b'), where);
  const H = def.bounds.yMax;
  const body = buildModel(`${def.id}.body`, (b) => {
    // Mounting plate on the skin (a hair under the part's base, so it sits on a curved hull), housing, cap.
    b.mat('steel-brushed').masks(0.25, 1, 0.5, 0);
    extrude(b, [
      [-half - 0.06, -half - 0.06],
      [half + 0.06, -half - 0.06],
      [half + 0.06, half + 0.06],
      [-half - 0.06, half + 0.06],
    ], -P.num('plateSink', 0.012), 0.025, false, 'plate');
    b.mat(housing).masks(0.2, 1, 0.6, 0);
    const yTop = Math.min(H, Math.max(...rcs.thrusters.map((t) => t.pos[1])) + half * 0.9);
    extrude(b, [
      [-half + 0.025, -half],
      [half - 0.025, -half],
      [half, -half + 0.025],
      [half, half - 0.025],
      [half - 0.025, half],
      [-half + 0.025, half],
      [-half, half - 0.025],
      [-half, -half + 0.025],
    ], 0.025, yTop - 0.02, false, 'housing');
    b.mat('mli-silver').masks(0.1, 1, 0.6, 0);
    extrude(b, [
      [-half + 0.03, -half + 0.005],
      [half - 0.03, -half + 0.005],
      [half - 0.005, -half + 0.03],
      [half - 0.005, half - 0.03],
      [half - 0.03, half - 0.005],
      [-half + 0.03, half - 0.005],
      [-half + 0.005, half - 0.03],
      [-half + 0.005, -half + 0.03],
    ], yTop - 0.02, yTop, false, 'cap');
    if (b.lod === 0) {
      b.mat('steel-bare').masks(0.3, 1, 0.5, 0);
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.at(xf.translate(sx * (half + 0.035), 0.025, sz * (half + 0.035)), () => bolt(b, 0.009, 0.006));
    }
    const seen = new Set<string>();
    for (const t of rcs.thrusters) {
      const d = norm3(t.dir as Vec3Tuple);
      const key = `${t.pos.map((x) => x.toFixed(3)).join(',')}|${d.map((x) => x.toFixed(2)).join(',')}`;
      if (seen.has(key)) continue;
      seen.add(key);
      thruster(b, t.pos as Vec3Tuple, d, exitR, nozzleL);
    }
  });
  return { models: { body }, pose: staticPose };
};

/** Radius of the attach node `id` of a part (half its size), or a fallback. */
const nodeR = (def: { attachNodes: readonly { id: string; size: number; pos: readonly number[] }[] }, id: string, fallback: number): number => {
  const n = def.attachNodes.find((x) => x.id === id);
  return n ? n.size / 2 : fallback;
};

export const moduleService: PartGenerator = ({ def, params }) => {
  const where = `visuals/parts/${def.id}`;
  const P = new Params(params, where);
  const R = def.bounds.radius;
  const H = def.bounds.yMax;
  const engine = def.attachNodes.find((n) => n.id.startsWith('engine'));
  const yE = engine ? engine.pos[1] : 0;
  const rE = engine ? engine.size / 2 + 0.04 : 0;
  const skin = mat(P.str('skin', 'mli-silver'), where);
  const aft = mat(P.str('aft', skin), where);
  const radMat = mat(P.str('radiator', 'paint-white'), where);
  const nRad = P.num('radiators', 4);
  const radW = P.num('radiatorWidth', 1.6);
  const radY0 = P.num('radiatorY0', 0.3);
  const radY1 = P.num('radiatorY1', H - 0.3);
  const radPhase = P.num('radiatorPhaseDeg', 0) * DEG;
  const frameW = P.num('frameWidth', 0.1);
  const body = buildModel(`${def.id}.body`, (b) => {
    const segs = b.pick(128, 56, 20);
    b.mat(skin).masks(0.1, 1, 0.4, 0);
    const p = Profile.at(0, yE).mat(aft);
    if (rE > 0) {
      p.corner(rE, yE).mat(aft);
      p.corner(R - 0.14, 0.0).mat('alu-machined');
    } else p.corner(R - 0.14, 0.0).mat('alu-machined');
    p.corner(R, 0.0).mat('alu-machined');
    p.corner(R, frameW).mat(skin);
    p.corner(R, H - frameW).mat('alu-machined');
    p.corner(R, H);
    p.corner(0, H);
    lathe(b, p, { segs, tag: 'module-shell' });
    if (engine && rE > 0) {
      // Engine mount: a thrust ring under the closure round the engine's flange (the flange itself is the
      // engine's: inside the node's size the closure is the mating face).
      b.mat('steel-dark').masks(0.3, 0.8, 0.8, 0);
      ringSolid(b, engine.size / 2 + 0.004, rE + 0.03, yE - 0.05, yE + 0.002, b.pick(32, 16, 8), 'mount');
    }
    if (b.lod === 2) return;
    // Radiator panels: raised, ribbed.
    for (let i = 0; i < nRad; i++) {
      const phi = radPhase + (i / nRad) * TAU;
      b.mat(radMat).masks(0.05, 1, 0.25, 0);
      curvedPanel(b, R, phi, (radY0 + radY1) / 2, radW, radY1 - radY0, 0.018, 'radiator');
      if (b.lod === 0) {
        b.mat('alu-machined').masks(0.2, 1, 0.3, 0);
        const ribs = Math.max(2, Math.round((radY1 - radY0) / 0.24));
        for (let k = 1; k < ribs; k++) {
          const y = radY0 + ((radY1 - radY0) * k) / ribs;
          curvedPanel(b, R + 0.018, phi, y, radW - 0.06, 0.012, 0.004, 'radiator-rib');
        }
        b.mat('steel-brushed');
        for (const s of [-1, 1]) curvedPanel(b, R, phi + (s * (radW / 2 + 0.03)) / R, (radY0 + radY1) / 2, 0.05, radY1 - radY0 + 0.04, 0.024, 'radiator-edge');
      }
    }
    b.mat('steel-bare').masks(0.3, 1, 0.4, 0);
    band(b, R, frameW, 0.03, 0.008, segs, 'frame');
    band(b, R, H - frameW, 0.03, 0.008, segs, 'frame');
    for (const e of parseList(P.str('raceways', ''))) raceway(b, R, e.n[0]! * DEG, e.n[1]!, e.n[2]!, e.n[3] ?? 0.12, e.n[4] ?? 0.05, mat(e.name || 'steel-brushed', where));
    for (const e of parseList(P.str('umbilicals', ''))) umbilicalPlate(b, R, e.n[0]! * DEG, e.n[1]!, e.n[2]!, e.n[3]!, e.n[4] ?? 4);
    for (const e of parseList(P.str('vents', ''))) ventPort(b, R, e.n[0]! * DEG, e.n[1]!, e.n[2]!, e.n[3]!);
    if (b.lod === 0) {
      b.mat('steel-bare').masks(0.3, 1, 0.4, 0);
      boltRing(b, R, frameW * 0.5, Math.round((TAU * R) / 0.16), 0.01, 0.006);
      boltRing(b, R, H - frameW * 0.5, Math.round((TAU * R) / 0.16), 0.01, 0.006);
    }
  });
  return { models: { body }, pose: staticPose };
};

/**
 * A docking alcove of a station module (`module.hab` param `alcoves`: "phiDeg,y,plane,halfS,halfT,band;..."): round
 * a port stood on the barrel's side with its flat base `plane` m from the axis, at azimuth phiDeg and height y, a
 * flat LAND in the port's base plane, halfS m to either side across the barrel and halfT m along it, and round it a
 * radiused BAND `band` m wide in which the surface goes from the land to the hull: down into the land where the
 * barrel stands over it (the alcove's walls), up to it where the barrel falls away under the land's sides (its
 * shoulders: a port 2 x halfS wide on a barrel of radius R stands off the skin beyond sqrt(R^2 - plane^2) to either
 * side). The barrel is open over the alcove's outer rectangle (halfS + band across, halfT + band along).
 */
export interface HabAlcove {
  phi: number;
  y: number;
  plane: number;
  halfS: number;
  halfT: number;
  band: number;
}

/** The alcoves of a station module's visual parameters (none: empty). */
export function habAlcoves(params: VisualParams, where: string): HabAlcove[] {
  const P = new Params(params, where);
  return parseList(P.str('alcoves', '')).map((e) => {
    const [phiD, y, plane, halfS, halfT, band] = e.n as [number, number, number, number, number, number];
    if (e.n.length !== 6 || !(plane > 0 && halfS > 0 && halfT > 0 && band > 0)) throw new Error(`${where}: an alcove is "phiDeg,y,plane,halfS,halfT,band" with positive sizes`);
    return { phi: phiD * DEG, y, plane, halfS, halfT, band };
  });
}

/** How far from the barrel's axis an alcove's land reaches (its side edges, in the port's base plane), m. */
export function habAlcoveReach(a: HabAlcove): number {
  return Math.hypot(a.plane, a.halfS);
}

export const moduleHab: PartGenerator = ({ def, params }) => {
  const where = `visuals/parts/${def.id}`;
  const P = new Params(params, where);
  // The barrel's blankets lie at `hullRadius` (default: the part's radius); what stands on them (rails,
  // panels, the stowed dish) keeps within the part's radius and a twentieth.
  const R = Math.min(def.bounds.radius, P.num('hullRadius', def.bounds.radius));
  const H = def.bounds.yMax;
  const rAft = Math.min(R, nodeR(def, 'bottom', R));
  const rFwd = Math.min(R, nodeR(def, 'top', R * 0.7) + 0.05);
  const aftCone = P.num('aftCone', 0.3);
  const fwdCone = P.num('fwdCone', 0.6);
  const alcoves = habAlcoves(params, where);
  for (const a of alcoves) {
    const S0 = a.halfS + a.band;
    const T0 = a.halfT + a.band;
    if (!(S0 < R * 0.95 && a.y - T0 > aftCone && a.y + T0 < H - fwdCone)) throw new Error(`${where}: an alcove must lie on the barrel (across ${S0} of ${R}, along ${a.y - T0} .. ${a.y + T0} inside ${aftCone} .. ${H - fwdCone})`);
  }
  const sortedAlcoves = [...alcoves].sort((p, q) => p.y - q.y);
  for (let i = 1; i < sortedAlcoves.length; i++) {
    const p = sortedAlcoves[i - 1]!;
    const q = sortedAlcoves[i]!;
    if (p.y + p.halfT + p.band > q.y - q.halfT - q.band) throw new Error(`${where}: two alcoves overlap along the barrel`);
  }
  const skin = mat(P.str('skin', 'blanket'), where);
  const ends = mat(P.str('ends', skin), where);
  const frames = parseList(P.str('frames', '')).flatMap((e) => e.n);
  const panels = parseList(P.str('panels', ''));
  const rails = parseList(P.str('handrails', ''));
  const windows = parseList(P.str('windows', ''));
  const hasAntenna = def.modules.some((m) => m.type === 'antenna');
  const hasLight = def.modules.some((m) => m.type === 'light');
  const antenna = P.str('antenna', '');
  const flood = P.str('floodlight', '');
  const floodDepth = P.num('floodDepth', 0.12);
  /**
   * "phiDeg,boom,dishRadius": a high-gain dish on a boom hinged near the top of the forward cone. Stowed (the
   * antenna module retracted) the boom lies down the cone and the dish faces out along the cone's normal, a
   * hand's breadth off it; deployed the boom stands out along that normal with the dish at its end.
   */
  const dish = hasAntenna && antenna
    ? (() => {
        const [phiD, boom, dr] = parseList(antenna)[0]!.n as [number, number, number];
        const phi = phiD * DEG;
        const y0 = H - fwdCone;
        const y1 = H - 0.06;
        const len = Math.hypot(R - rFwd, y1 - y0);
        const mr = (R - rFwd) / len;
        const my = -(y1 - y0) / len;
        const nr = (y1 - y0) / len;
        const ny = (R - rFwd) / len;
        const er: Vec3Tuple = [Math.sin(phi), 0, Math.cos(phi)];
        const t: Vec3Tuple = [Math.cos(phi), 0, -Math.sin(phi)];
        const sH = Math.min(0.06, len * 0.08);
        const hinge: Vec3Tuple = [er[0] * (rFwd + mr * sH + nr * 0.045), y1 + my * sH + ny * 0.045, er[2] * (rFwd + mr * sH + nr * 0.045)];
        return { phi, y: y1 + my * sH, boom, dr, er, t, m: [er[0] * mr, my, er[2] * mr] as Vec3Tuple, n: [er[0] * nr, ny, er[2] * nr] as Vec3Tuple, hinge };
      })()
    : null;
  // An alcove's barrel is open between the two ring frames round it (their bands cover the cut and the seam of
  // the blankets' texture there); no ring may cross the alcove's walls.
  const rings = [aftCone, H - fwdCone, ...frames].sort((x, y) => x - y);
  const cuts = sortedAlcoves.map((a) => {
    const y0 = Math.max(...rings.filter((r) => r <= a.y - a.halfT - a.band));
    const y1 = Math.min(...rings.filter((r) => r >= a.y + a.halfT + a.band));
    if (rings.some((r) => r > y0 && r < y1)) throw new Error(`${where}: a ring frame crosses the alcove at ${a.y}`);
    return { a, y0, y1, half: Math.asin((a.halfS + a.band) / R) };
  });
  /** The surface of an alcove along its port's axis, m from the barrel's axis, at s across and t along it. */
  const alcoveH = (a: HabAlcove, s: number, t: number): number => {
    const hull = Math.sqrt(Math.max(0, R * R - s * s));
    const qs = Math.min(1, Math.max(0, (Math.abs(s) - a.halfS) / a.band));
    const qt = Math.min(1, Math.max(0, (Math.abs(t) - a.halfT) / a.band));
    const q = Math.min(1, Math.sqrt(Math.sqrt(qs ** 4 + qt ** 4)));
    return a.plane + (hull - a.plane) * (0.5 - 0.5 * Math.cos(Math.PI * q));
  };
  /** Samples over [-land - band, land + band]: the land at most `step` apart, the band in `nBand` steps. */
  const axisSamples = (land: number, bandW: number, step: number, nBand: number): number[] => {
    const nLand = Math.max(2, Math.ceil((2 * land) / step));
    const out: number[] = [];
    for (let i = 0; i <= nLand; i++) out.push(-land + (2 * land * i) / nLand);
    for (let k = 1; k <= nBand; k++) out.push(land + (bandW * k) / nBand, -land - (bandW * k) / nBand);
    return out.sort((x, y) => x - y);
  };
  /** The barrel with its alcoves: lathes round them, each alcove a grid over its opening. */
  const shellWithAlcoves = (b: MeshBuilder, segs: number): void => {
    const nBand = b.pick(8, 4, 2);
    const columns = cuts.map((c) => axisSamples(c.a.halfS, c.a.band, (TAU * R) / segs, nBand));
    // Azimuths: the uniform ones outside every opening, each opening's columns inside it.
    const norm = (phi: number): number => ((phi % TAU) + TAU) % TAU;
    const off = (phi: number, c: (typeof cuts)[number]): number => Math.abs(norm(phi - c.a.phi + Math.PI) - Math.PI);
    const all = [...Array(segs).keys()].map((i) => (i / segs) * TAU).filter((phi) => cuts.every((c) => off(phi, c) > c.half + 1e-9));
    cuts.forEach((c, i) => all.push(...columns[i]!.map((s) => norm(c.a.phi + Math.asin(s / R)))));
    all.sort((x, y) => x - y);
    const full = [...all, all[0]! + TAU];
    /** The azimuths round an opening, ascending from its one edge column to the other (the columns' own values). */
    const outside = (c: (typeof cuts)[number]): number[] => {
      const start = norm(c.a.phi + c.half);
      const rel = (phi: number): number => {
        const r = norm(phi - start);
        return r > TAU - 1e-9 ? 0 : r;
      };
      return all
        .filter((phi) => rel(phi) <= TAU - 2 * c.half + 1e-9)
        .sort((x, y) => rel(x) - rel(y))
        .map((phi) => (phi + 1e-9 < start ? phi + TAU : phi));
    };
    // Rows of each opening: the two cut rings and the samples of the land and its band between them.
    const rowsOf = cuts.map((c) => [c.y0, ...axisSamples(c.a.halfT, c.a.band, (TAU * R) / segs, nBand).map((t) => c.a.y + t).filter((y) => y > c.y0 + 1e-6 && y < c.y1 - 1e-6), c.y1]);
    // ONE closed shell: the aft end up to the first cut, the barrel round each opening (its rows the opening's, so
    // that its edges meet the alcove's), the barrel between the cuts, the forward end from the last cut, and the
    // alcoves.
    b.begin(true, 'hab-shell');
    const aft = Profile.at(0, 0).mat('alu-machined');
    aft.corner(rAft, 0);
    aft.corner(rAft, 0.08).mat(ends);
    aft.corner(R, aftCone).mat(skin);
    if (cuts[0]!.y0 > aftCone) aft.to(R, cuts[0]!.y0);
    lathe(b, aft, { phis: full, join: true, tag: 'hab-shell' });
    cuts.forEach((c, i) => {
      const round = Profile.at(R, c.y0).mat(skin);
      for (const y of rowsOf[i]!.slice(1)) round.to(R, y);
      lathe(b, round, { phis: outside(c), join: true, tag: 'hab-shell' });
      const next = i + 1 < cuts.length ? cuts[i + 1]!.y0 : H - fwdCone;
      if (next > c.y1) lathe(b, Profile.at(R, c.y1).mat(skin).to(R, next), { phis: full, join: true, tag: 'hab-shell' });
    });
    const fwd = Profile.at(R, H - fwdCone).mat(ends);
    fwd.corner(rFwd, H - 0.06).mat('alu-machined');
    fwd.corner(rFwd, H);
    fwd.corner(0, H);
    lathe(b, fwd, { phis: full, join: true, tag: 'hab-shell' });
    // Each alcove: a height field along its port's axis over its opening, the hull at its edges.
    cuts.forEach((c, i) => {
      const { a } = c;
      const n: Vec3Tuple = [Math.sin(a.phi), 0, Math.cos(a.phi)];
      const e: Vec3Tuple = [Math.cos(a.phi), 0, -Math.sin(a.phi)];
      const rows = rowsOf[i]!;
      b.mat(skin).masks(0.08, 1, 0.15, 0);
      const ids = rows.map((y) =>
        columns[i]!.map((s) => {
          const t = y - a.y;
          const h = alcoveH(a, s, t);
          const p: Vec3Tuple = [n[0] * h + e[0] * s, y, n[2] * h + e[2] * s];
          const d = 1e-4;
          const hs = (alcoveH(a, s + d, t) - alcoveH(a, s - d, t)) / (2 * d);
          const ht = (alcoveH(a, s, t + d) - alcoveH(a, s, t - d)) / (2 * d);
          // Normal of the field: n - e dh/ds - Y dh/dt; tangent along s.
          const nn = norm3([n[0] - e[0] * hs, -ht, n[2] - e[2] * hs]);
          const tt = norm3([e[0] + n[0] * hs, 0, e[2] + n[2] * hs]);
          // The land under the port is in its shadow: occlusion deepens toward the middle of the opening.
          const ao = 1 - 0.3 * (1 - Math.min(1, Math.max(Math.abs(s) / (a.halfS + a.band), Math.abs(t) / (a.halfT + a.band))));
          const idx = b.v(p[0], p[1], p[2], nn[0], nn[1], nn[2], tt[0], tt[1], tt[2], R * (Math.asin(s / R) - c.half), a.y + t);
          b.setMask(idx, 0.08, ao, 0.15, 0);
          return idx;
        }),
      );
      for (let j = 0; j + 1 < rows.length; j++) for (let k = 0; k + 1 < columns[i]!.length; k++) b.quad(ids[j]![k]!, ids[j]![k + 1]!, ids[j + 1]![k + 1]!, ids[j + 1]![k]!);
    });
  };
  const body = buildModel(`${def.id}.body`, (b) => {
    const segs = b.pick(144, 64, 24);
    b.mat(skin).masks(0.08, 1, 0.15, 0);
    if (cuts.length > 0) shellWithAlcoves(b, segs);
    else {
      const p = Profile.at(0, 0).mat('alu-machined');
      p.corner(rAft, 0);
      p.corner(rAft, 0.08).mat(ends);
      p.corner(R, aftCone).mat(skin);
      p.corner(R, H - fwdCone).mat(ends);
      p.corner(rFwd, H - 0.06).mat('alu-machined');
      p.corner(rFwd, H);
      p.corner(0, H);
      lathe(b, p, { segs, tag: 'hab-shell' });
    }
    if (b.lod === 2) return;
    b.mat('alu-machined').masks(0.2, 1, 0.2, 0);
    for (const y of [aftCone, H - fwdCone, ...frames]) band(b, R, y, 0.07, 0.012, segs, 'frame');
    if (b.lod === 0) {
      // Blanket seams: longitudinal tape every panel width between the frames (none over an alcove's opening).
      b.mat('tape-silver').masks(0, 1, 0.1, 0);
      const ys = [aftCone, ...frames, H - fwdCone].sort((x, y) => x - y);
      for (let i = 0; i + 1 < ys.length; i++) {
        const open = cuts.filter((c) => c.y0 < ys[i + 1]! && c.y1 > ys[i]!);
        const skip = open.length === 0 ? undefined : (phi: number): boolean => open.some((c) => Math.abs((((phi - c.a.phi + Math.PI) % TAU) + TAU) % TAU - Math.PI) < c.half + 0.03);
        seams(b, R, ys[i]! + 0.05, ys[i + 1]! - 0.05, Math.round((TAU * R) / 1.1), 0.035, 0.002, 0.13 * i, skip);
      }
    }
    // Raised panels: "mat@phiDeg,yCentre,width,height[,ribPitch]".
    for (const e of panels) {
      const m = mat(e.name, where);
      const [phiD, yc, w, h, pitch] = e.n as [number, number, number, number, number | undefined];
      const phi = phiD * DEG;
      b.mat(m).masks(0.04, 1, 0.1, 0);
      curvedPanel(b, R + 0.012, phi, yc, w, h, 0.02, 'panel');
      if (b.lod === 0 && pitch && pitch > 0) {
        b.mat(m === 'paint-navy' ? 'tape-silver' : 'alu-machined').masks(0.1, 1, 0.1, 0);
        const n = Math.max(2, Math.round(h / pitch));
        for (let k = 1; k < n; k++) curvedPanel(b, R + 0.032, phi, yc - h / 2 + (h * k) / n, w - 0.04, 0.012, 0.003, 'panel-rib');
      }
      b.mat('steel-brushed').masks(0.2, 1, 0.1, 0);
      for (const s of [-1, 1]) curvedPanel(b, R, phi + (s * (w / 2 + 0.025)) / R, yc, 0.045, h + 0.05, 0.04, 'panel-edge');
    }
    // Handrails: "phiDeg,y0,y1" yellow rails on standoffs.
    b.mat('paint-yellow').masks(0.3, 1, 0.1, 0);
    for (const e of rails) {
      const [phiD, y0, y1] = e.n as [number, number, number];
      const phi = phiD * DEG;
      const s = Math.sin(phi);
      const c = Math.cos(phi);
      const rr = R + P.num('railStandoff', 0.11);
      rod(b, [rr * s, y0, rr * c], [rr * s, y1, rr * c], 0.016, b.pick(8, 6, 4), 'handrail');
      const n = Math.max(2, Math.round((y1 - y0) / 0.6));
      for (let k = 0; k <= n; k++) {
        const y = y0 + 0.04 + ((y1 - y0 - 0.08) * k) / n;
        rod(b, [(R - 0.01) * s, y, (R - 0.01) * c], [(rr + 0.005) * s, y, (rr + 0.005) * c], 0.013, b.pick(8, 6, 4), 'standoff');
      }
    }
    // Windows: "phiDeg,y,radius": a frame and a dark pane.
    for (const e of windows) {
      const [phiD, y, wr] = e.n as [number, number, number];
      b.at(radialFrame(R - 0.01, phiD * DEG, y), () => {
        b.mat('alu-machined').masks(0.2, 1, 0.1, 0);
        ringSolid(b, wr, wr + 0.05, 0, 0.05, b.pick(32, 16, 8), 'window-frame');
        b.mat('glass').masks(0, 1, 0, 0);
        frustum(b, wr, wr, 0, 0.035, b.pick(32, 16, 8), 'window');
      });
    }
    // Systems on the barrel: raceways ("mat@phiDeg,y0,y1,width,depth"), umbilical plates ("phiDeg,y,w,h,ports":
    // a tanker's fill and drain couplings) and vents ("phiDeg,y,radius,length").
    for (const e of parseList(P.str('raceways', ''))) raceway(b, R, e.n[0]! * DEG, e.n[1]!, e.n[2]!, e.n[3] ?? 0.12, e.n[4] ?? 0.05, mat(e.name || 'steel-brushed', where));
    for (const e of parseList(P.str('umbilicals', ''))) umbilicalPlate(b, R, e.n[0]! * DEG, e.n[1]!, e.n[2]!, e.n[3]!, e.n[4] ?? 4);
    for (const e of parseList(P.str('vents', ''))) ventPort(b, R, e.n[0]! * DEG, e.n[1]!, e.n[2]!, e.n[3]!);
    // Port bosses: "phiDeg,y,radius,plane" - a machined collar standing out of the hull along its normal up to the
    // flat base plane (radial distance `plane`) of a port mounted on the side, so that the flat base meets metal
    // all round instead of a curved hull.
    for (const e of parseList(P.str('bosses', ''))) {
      const [phiD, y, rad, plane] = e.n as [number, number, number, number];
      b.mat('alu-machined').masks(0.2, 1, 0.1, 0);
      b.at(radialFrame(0, phiD * DEG, y), () => frustum(b, rad, rad, Math.sqrt(Math.max(0, R * R - rad * rad)) - 0.02, plane, b.pick(48, 24, 12), 'port-boss'));
      if (b.lod === 0) {
        b.mat('steel-bare').masks(0.3, 1, 0.1, 0);
        b.at(radialFrame(0, phiD * DEG, y), () => boltCircle(b, rad - 0.022, plane, Math.max(12, Math.round((TAU * rad) / 0.09)), 0.007, 0.004));
      }
    }
    if (dish) {
      // The boom's hinge on the cone: a base plate and a clevis (the boom and the dish are models of their own).
      const up: Vec3Tuple = [-dish.m[0], -dish.m[1], -dish.m[2]];
      const o: Vec3Tuple = [dish.hinge[0] - dish.n[0] * 0.05, dish.hinge[1] - dish.n[1] * 0.05, dish.hinge[2] - dish.n[2] * 0.05];
      b.at(xf.fromAxes(o, up, dish.n, cross3(up, dish.n)), () => {
        b.mat('steel-brushed').masks(0.2, 1, 0.1, 0);
        box(b, 0.16, 0.025, 0.16, [0, 0.0, 0], 'antenna-base');
        b.mat('steel-dark');
        for (const sz of [-1, 1]) box(b, 0.07, 0.07, 0.016, [0, 0.045, sz * 0.042], 'clevis');
      });
    }
    if (hasLight && flood) {
      const [phiD, y] = parseList(flood)[0]!.n as [number, number];
      b.at(radialFrame(R - 0.01, phiD * DEG, y), () => {
        b.mat('steel-dark').masks(0.2, 1, 0.1, 0);
        box(b, 0.2, floodDepth, 0.26, [0, floodDepth / 2, 0], 'flood-housing');
      });
    }
    if (b.lod === 0) {
      b.mat('steel-bare').masks(0.3, 1, 0.2, 0);
      boltCircle(b, rFwd - 0.03, H, Math.round((TAU * rFwd) / 0.15), 0.01, 0.006);
      torus(b, rAft - 0.03, 0.012, 0.04, segs, 6, 'seal');
    }
  });
  const models: Record<string, ReturnType<typeof buildModel>> = { body };
  if (hasLight && flood) {
    const [phiD, y] = parseList(flood)[0]!.n as [number, number];
    models['lamp'] = buildModel(`${def.id}.lamp`, (b) => {
      b.mat('lamp').masks(0, 1, 0, 0);
      b.at(radialFrame(R - 0.01, phiD * DEG, y), () => box(b, 0.14, 0.02, 0.2, [0, floodDepth + 0.01, 0], 'flood-lens'));
    });
  }
  /** Gimbal stand-off of the dish's back from the boom's axis. */
  const dishLift = 0.04;
  if (dish) {
    // The boom in the frame of its hinge, lying down the cone (the stowed direction): a tube with a hinge pin
    // across its root and the dish's gimbal block at its end.
    models['boom'] = buildModel(`${def.id}.boom`, (b) => {
      b.mat('steel-brushed').masks(0.2, 1, 0.1, 0);
      const tip: Vec3Tuple = [dish.m[0] * dish.boom, dish.m[1] * dish.boom, dish.m[2] * dish.boom];
      rod(b, [0, 0, 0], tip, 0.028, b.pick(12, 8, 6), 'antenna-boom');
      b.mat('steel-dark');
      rod(b, [-dish.t[0] * 0.034, 0, -dish.t[2] * 0.034], [dish.t[0] * 0.034, 0, dish.t[2] * 0.034], 0.022, b.pick(12, 8, 6), 'hinge-pin');
      b.at(xf.fromAxes(tip, [-dish.m[0], -dish.m[1], -dish.m[2]], dish.n, cross3([-dish.m[0], -dish.m[1], -dish.m[2]], dish.n)), () => box(b, 0.07, dishLift * 2, 0.07, [0, 0, 0], 'gimbal'));
    });
    // The dish about its own axis (+Y), its back at the origin: a closed shell, its concave face outward, with
    // the feed on a tripod over it.
    models['dish'] = buildModel(`${def.id}.dish`, (b) => {
      const dr = dish.dr;
      const depth = dr * 0.22;
      b.mat('paint-white').masks(0.1, 1, 0.1, 0);
      const dp = Profile.at(0, 0);
      const n = b.pick(10, 6, 4);
      for (let k = 1; k <= n; k++) dp.to((dr * k) / n, depth * (k / n) ** 2);
      dp.hard().corner(dr - 0.004, depth + 0.02);
      for (let k = n - 1; k >= 0; k--) dp.to((dr * k) / n, 0.02 + depth * (k / n) ** 2);
      lathe(b, dp.outward(), { segs: b.pick(32, 16, 8), tag: 'dish' });
      if (b.lod === 2) return;
      b.mat('steel-dark').masks(0.1, 1, 0.1, 0);
      const focus = depth + dr * 0.55;
      for (let k = 0; k < 3; k++) {
        const a = (k / 3) * TAU;
        const rr = dr * 0.8;
        rod(b, [rr * Math.sin(a), 0.02 + depth * 0.64, rr * Math.cos(a)], [0, focus, 0], 0.007, 6, 'feed-strut');
      }
      b.mat('alu-machined');
      frustum(b, 0.035, 0.05, focus - 0.03, focus + 0.04, b.pick(14, 10, 6), 'feed');
    });
  }
  const pose = (input: PoseInput, emit: PoseSink): void => {
    emit('body', null, null);
    if (models['lamp']) emit('lamp', null, null, { emissive: input.anim.lamp * 0.4, castShadow: false, cold: true });
    if (dish) {
      // Deploying turns the boom a quarter turn about the cone's tangent, from down the cone to its normal.
      const th = (-Math.PI / 2) * Math.max(0, Math.min(1, input.anim.antenna));
      const sh = Math.sin(th / 2);
      emit('boom', dish.hinge, [dish.t[0] * sh, 0, dish.t[2] * sh, Math.cos(th / 2)]);
      const c = Math.cos(th);
      const s = Math.sin(th);
      // The boom's end: m turned by th about t (t x m = e_r m_y - Y m_r).
      const dirX = dish.m[0] * c + dish.er[0] * dish.m[1] * s;
      const dirY = dish.m[1] * c - Math.hypot(dish.m[0], dish.m[2]) * s;
      const dirZ = dish.m[2] * c + dish.er[2] * dish.m[1] * s;
      const tip: Vec3Tuple = [dish.hinge[0] + dirX * dish.boom + dish.n[0] * dishLift, dish.hinge[1] + dirY * dish.boom + dish.n[1] * dishLift, dish.hinge[2] + dirZ * dish.boom + dish.n[2] * dishLift];
      // The dish faces along the cone's normal: +Y turned about t by atan2(n_r, n_y).
      const be = Math.atan2(Math.hypot(dish.n[0], dish.n[2]), dish.n[1]) / 2;
      emit('dish', tip, [dish.t[0] * Math.sin(be), 0, dish.t[2] * Math.sin(be), Math.cos(be)]);
    }
  };
  return { models, pose };
};
