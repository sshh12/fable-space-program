/**
 * 'stage.tank': a launch-vehicle stage built from its definition: outer mould line from PartDef.bounds,
 * tank sections from PartDef.resources (tankBottomY / tankHeight), engine mount pads from the 'engine*'
 * attach nodes. One watertight shell (outer skin, skirt interiors, both domes) plus external detail:
 * stringer-stiffened or corrugated skirts and intertank, weld lands, systems tunnels, pressurisation
 * lines, propellant feedlines on brackets with bellows, blister fairings, umbilical plates, vents, access
 * doors, hold-down posts, base heat shield, framed skirt interiors and the forward-dome fittings (manhole,
 * lines, pressurant bottles, avionics shelf) seen inside the interstage after separation.
 *
 * Weathering is a function of where a vertex is: soot of the base flow (heavy at the base, reaching higher
 * on the lee side, in streaks) is applied to the skin and to everything that stands on it; the barrels of
 * the cryogenic tanks carry frost weights from frost line to frost line.
 */
import type { Vec3Tuple } from '@/core/math';
import { decalSheetOf } from '../decals';
import { MeshBuilder, add3, polar, scale3, xf } from '../geom/builder';
import { DEG, Profile, TAU, ball, beam, bolt, boltCircle, boltRing, box, frustum, lathe, phisWith, pipe, radialFrame, ringSolid, rod, torus, uniformPhis, type LatheRegion, type MaskOut } from '../geom/prims';
import { decalMat, decalMatKind, isMatId, type MatId } from '../materials';
import { accessDoor, band, bandRegion, blister, buildModel, decalRegion, flatAnnulus, noise2, parseList, raceway, regionBounds, regionHeights, seams, stringers, thruster, umbilicalPlate, ventPort } from './common';
import { Params, staticPose, type PartGenerator, type PartModel } from './types';

const mat = (id: string, where: string): MatId => {
  if (!isMatId(id)) throw new Error(`${where}: unknown material "${id}"`);
  return id;
};

export const stageTank: PartGenerator = ({ def, params, defs }) => {
  const sheet = decalSheetOf(defs);
  const where = `visuals/parts/${def.id}`;
  const P = new Params(params, where);
  const R = def.bounds.radius;
  const H = def.bounds.yMax - def.bounds.yMin;
  const wall = P.num('wall', 0.045);
  const Ri = R - wall;

  // Tank sections, bottom to top (small bottles such as RCS tanks are not sections).
  const tanks = (def.resources ?? [])
    .filter((r) => r.tankHeight > 1)
    .map((r) => ({ y0: r.tankBottomY, y1: r.tankBottomY + r.tankHeight }))
    .sort((a, b) => a.y0 - b.y0);
  if (tanks.length === 0) throw new Error(`${where}: stage.tank needs at least one tank resource`);
  const aftTop = P.num('aftSkirtTop', tanks[0]!.y0);
  const fwdBottom = P.num('fwdSkirtBottom', tanks[tanks.length - 1]!.y1);
  const skin = mat(P.str('skin', 'paint-white'), where);
  const skinAlt = mat(P.str('skinAlt', skin), where);
  const aftMat = mat(P.str('aftSkirt', skin), where);
  const fwdMat = mat(P.str('fwdSkirt', skin), where);
  const interMat = mat(P.str('intertank', 'paint-black'), where);
  const domeMat = mat(P.str('dome', 'alu-machined'), where);
  const innerMat = mat(P.str('inner', 'primer'), where);
  const ringStep = P.num('ringSpacing', 2.6);
  const frostW = P.num('frost', 1);
  const sootTop = P.num('sootTop', 7);
  /** Azimuth of the lee side in the ascent, where the base flow carries soot highest. */
  const sootLee = P.num('sootLeeAzimuthDeg', 200) * DEG;
  const baseY = P.num('baseShieldY', 0.3);
  const domeAft = P.num('domeAft', R * 0.5);
  const domeFwd = P.num('domeFwd', R * 0.5);
  const fwdApex = P.num('fwdDomeApex', H - 0.7);
  const aftStringers = P.num('aftStringers', 0);
  const fwdStringers = P.num('fwdStringers', 0);
  const interStyle = P.str('intertankStyle', 'corrugated');
  const interCount = P.num('intertankCount', 96);

  // Intertank gaps between consecutive tanks.
  const gaps: { y0: number; y1: number }[] = [];
  for (let i = 0; i + 1 < tanks.length; i++) if (tanks[i + 1]!.y0 - tanks[i]!.y1 > 0.4) gaps.push({ y0: tanks[i]!.y1, y1: tanks[i + 1]!.y0 });
  const inGap = (y: number): boolean => gaps.some((g) => y >= g.y0 - 1e-6 && y < g.y1 - 1e-6);

  // Livery.
  const regionsFull: LatheRegion[] = [];
  const regionsBands: LatheRegion[] = [];
  for (const e of parseList(P.str('bands', ''))) {
    const r = bandRegion(mat(e.name, where), e.n[0]!, e.n[1]!, e.n[2]!, e.n[3]!, ['skin0', 'skin1']);
    regionsFull.push(r);
    regionsBands.push(r);
  }
  const decalRegions: LatheRegion[] = [];
  for (const e of parseList(P.str('decals', ''))) decalRegions.push(decalRegion(sheet, e.name, R, e.n[0]!, e.n[1]!, e.n[2]!, e.flags.includes('rot'), ['skin0', 'skin1']));
  // (Markings are not cells of the skin: they are cut-out patches over it, in a model of their own, below.)
  /** Is a marking painted at this azimuth somewhere between two heights? (Stringers leave its panel smooth.) */
  const markedAt = (phi: number, y0: number, y1: number): boolean =>
    decalRegions.some((r) => {
      if (r.y1 < y0 || r.y0 > y1) return false;
      const d = ((((phi - (r.phi0 + r.phi1) / 2) % TAU) + TAU + Math.PI) % TAU) - Math.PI;
      return Math.abs(d) < (r.phi1 - r.phi0) / 2 + 0.06 / R;
    });

  const engineNodes = def.attachNodes.filter((n) => n.id.startsWith('engine'));
  /** Rings of a tank barrel (weld lands between them). */
  const ringsOf = (t: { y0: number; y1: number }): number => Math.max(1, Math.round((t.y1 - t.y0) / ringStep));
  /**
   * Frost weight of the skin: the barrels of the cryogenic tanks from frost line to frost line. The line is
   * not ruled: it stands a hand's breadth higher or lower from one place round the tank to the next (the
   * domes inside the skirts chill the skin a little past the weld, more where a frame conducts).
   */
  const frostAt = (y: number, phi = 0): number => {
    const wave = 0.11 * (noise2((phi * R) / 0.35, 7.5, 63) - 0.5) + 0.07 * (noise2((phi * R) / 1.3, 3.5, 65) - 0.5);
    let w = 0;
    for (const t of tanks) w = Math.max(w, Math.min(1, (y - t.y0 + 0.2 + wave) / 0.28, (t.y1 + 0.2 + wave - y) / 0.28));
    // The structure between two tanks is as cold as they are: an intertank frosts from end to end.
    if (inGap(y)) w = 1;
    return Math.max(0, w) * frostW;
  };
  /**
   * Thickness of the frost on a loaded tank between its frost lines (the mesh shader turns the weight into a
   * matte white coat): heavier low on a tank and on the weld lands, where rime builds up in rings, and gone
   * in vertical lanes a metre or so wide where a sheet has let go and slid off, showing the paint.
   */
  const frostFilm = (y: number, phi: number): number => {
    let low = 0;
    let land = 0;
    for (const t of tanks) {
      if (y < t.y0 - 0.3 || y > t.y1 + 0.3) continue;
      low = 1 - Math.min(1, (y - t.y0) / Math.max(1, t.y1 - t.y0));
      const n = ringsOf(t);
      const k = ((y - t.y0) / (t.y1 - t.y0)) * n;
      land = Math.max(0, 1 - (Math.abs(k - Math.round(k)) * ((t.y1 - t.y0) / n)) / 0.2);
    }
    // Lanes where sheets slid off: each starts somewhere up the tank and runs down to its foot.
    const lane = noise2((phi * R) / 1.1, 2.5, 61);
    const top = 0.25 + 0.9 * noise2((phi * R) / 1.1, 9.5, 67);
    const shed = Math.max(0, Math.min(1, (lane - 0.57) / 0.1)) * Math.max(0, Math.min(1, (top - (1 - low)) / 0.15 + 1));
    const coat = 0.78 + 0.22 * low + 0.2 * land + 0.3 * (noise2((phi * R) / 0.6, y / 5.5, 61) - 0.5);
    return Math.max(0.12, Math.min(1, coat * (1 - 0.85 * shed)));
  };
  /** How high the soot of the base flow reaches at an azimuth: highest on the lee side. */
  const sootReach = (phi: number): number => sootTop * (0.7 + 0.75 * (0.5 + 0.5 * Math.cos(phi - sootLee)));
  const sootMax = sootTop * 1.45;
  /**
   * Soot of the base flow on the aft end: heavy at the base, licking upward in streaks. A continuous function
   * of height and azimuth, used for the skin and for everything that stands on it.
   */
  const sootAt = (y: number, phi: number): number => {
    const t = Math.max(0, 1 - y / sootReach(phi));
    if (t <= 0) return 0.03;
    const streak = 0.5 + 0.5 * noise2((phi * R) / 0.5, y / 5, 71);
    const reach = Math.pow(t, 0.5 + 1.3 * (1 - streak));
    return Math.min(1, 0.03 + 0.97 * reach * (0.72 + 0.28 * streak));
  };

  const shell = (b: MeshBuilder): void => {
    const segs = b.pick(144, 64, 20);
    const regions = b.lod === 0 ? regionsFull : b.lod === 1 ? regionsFull : regionsBands;
    // Heights of the skin rings.
    const ys = new Set<number>([0, aftTop, fwdBottom, H]);
    for (const t of tanks) {
      ys.add(t.y0);
      ys.add(t.y1);
      if (b.lod < 2) {
        const n = Math.max(1, Math.round((t.y1 - t.y0) / ringStep));
        for (let i = 1; i < n; i++) ys.add(t.y0 + ((t.y1 - t.y0) * i) / n);
        // Frost lines at both ends of a frosting tank, and rings a metre apart for the patches of rime.
        if (frostW > 0) {
          for (const dy of [-0.34, -0.06, 0.22]) {
            ys.add(Math.max(0, t.y0 + dy));
            ys.add(Math.min(H, t.y1 - dy));
          }
          for (let y = Math.ceil(t.y0 + 0.5); y < t.y1 - 0.5; y += 1) ys.add(y);
        }
      }
    }
    if (b.lod < 2) for (let y = 1; y < Math.min(sootMax, H); y += 1) ys.add(y);
    const sorted = [...ys].filter((y) => y >= 0 && y <= H).sort((a, c) => a - c);
    const matAt = (y: number): MatId => {
      if (y < aftTop - 1e-6) return aftMat;
      if (y >= fwdBottom - 1e-6) return fwdMat;
      let base = 0;
      for (const t of tanks) {
        const n = Math.max(1, Math.round((t.y1 - t.y0) / ringStep));
        // Barrel rings alternate between two slightly different paints (panel-to-panel variation).
        if (y >= t.y0 && y < t.y1) return (base + Math.floor(((y - t.y0) / (t.y1 - t.y0)) * n)) % 2 === 0 ? skin : skinAlt;
        base += n;
      }
      return inGap(y) ? interMat : skin;
    };

    const nd = b.pick(14, 8, 3);
    const aftEq = P.num('aftDomeEquator', aftTop + 0.6);
    const p = Profile.at(0, aftEq - domeAft);
    p.mat(domeMat);
    // Aft dome (convex downward), from its lowest point out to the skirt wall.
    for (let i = 1; i <= nd; i++) {
      const a = ((Math.PI / 2) * i) / nd;
      p.to(Ri * Math.sin(a), aftEq - domeAft * Math.cos(a));
    }
    p.hard().mat(innerMat);
    p.corner(Ri, 0).mat('alu-machined');
    p.corner(R, 0).mark('skin0');
    for (let i = 0; i + 1 < sorted.length; i++) {
      p.mat(matAt((sorted[i]! + sorted[i + 1]!) / 2));
      p.to(R, sorted[i + 1]!);
    }
    p.hard().mark('skin1').mat('alu-machined');
    p.corner(Ri, H).mat(innerMat);
    const eq = fwdApex - domeFwd;
    p.corner(Ri, eq).mat(domeMat);
    for (let i = 1; i <= nd; i++) {
      const a = ((Math.PI / 2) * i) / nd;
      p.to(Ri * Math.cos(a), eq + domeFwd * Math.sin(a));
    }
    p.splitAtY('skin0', 'skin1', regionHeights(regions));
    b.mat(skin);
    lathe(b, p, {
      phis: phisWith(segs, regionBounds(regions)),
      regions,
      tag: 'shell',
      mask: (y: number, _phi: number, r: number, m: MaskOut) => {
        // The mask callback sees every ring; only the outer skin frosts and soots.
        const outer = r > R - 1e-4;
        // Frost forms on the metal whatever is painted on it: one coat across the skin, markings or not.
        m.frost = outer ? frostAt(y, _phi) * frostFilm(y, _phi) : 0;
        m.soot = outer ? sootAt(y, _phi) : y < aftTop + 1 ? 0.6 : 0;
        // Inside: the skirts are dim; the forward dome is lit at its crown and dark in the gutter at the wall.
        const crown = y > fwdBottom - 0.5 && r < Ri - 1e-4 ? 0.5 + 0.45 * (1 - (r / Ri) ** 2) : 0.7;
        m.ao = outer ? 1 : y < aftTop + 1 ? 0.55 : crown;
        m.wear = outer && (y < 0.02 || y > H - 0.02) ? 0.5 : 0;
      },
    });
  };

  const detail = (b: MeshBuilder): void => {
    const segs = b.pick(144, 64, 20);
    const first = b.vertexCount;
    // ---- intertank
    for (const g of gaps) {
      if (b.lod === 2) continue;
      // (Rime on dark structure is what shows a loaded vehicle from afar: the intertank carries a patchy coat.)
      const rime = frostW * 0.85;
      if (interStyle === 'corrugated' && b.lod === 0) {
        b.mat(interMat).masks(0, 1, 0.15, rime);
        const amp = 0.014;
        const cp = Profile.at(R - 0.003, g.y0 + 0.02)
          .to(R + amp + 0.004, g.y0 + 0.07)
          .mark('c0')
          .to(R + amp + 0.004, g.y1 - 0.07)
          .mark('c1')
          .to(R - 0.003, g.y1 - 0.02);
        cp.pts[0]!.hard = false;
        lathe(b, cp, { segs: interCount * 6, corr: { n: interCount, amp, span: ['c0', 'c1'] }, closed: false, tag: 'corrugation' });
      } else {
        b.mat(interMat).masks(0.1, 1, 0.15, rime);
        stringers(b, R, g.y0 + 0.04, R, g.y1 - 0.04, b.pick(interCount, interCount / 2, 0), 0.06, 0.035);
      }
      b.mat('steel-bare').masks(0.2, 1, 0.15, frostW);
      band(b, R, g.y0, 0.07, 0.012, segs, 'frame');
      band(b, R, g.y1, 0.07, 0.012, segs, 'frame');
    }
    // ---- skirts
    if (b.lod < 2) {
      // (`clearPanels`: umbilical plates and doors on a skirt sit on smooth panels between its stringers.)
      const panels = P.bool('clearPanels', false)
        ? [...parseList(P.str('umbilicals', '')).map((e) => ({ phi: e.n[0]! * DEG, y: e.n[1]!, w: e.n[2]!, h: e.n[3]! })), ...parseList(P.str('doors', '')).map((e) => ({ phi: e.n[0]! * DEG, y: e.n[1]!, w: e.n[2]!, h: e.n[3]! }))]
        : [];
      const onPanel = (phi: number, y0: number, y1: number): boolean =>
        panels.some((q) => q.y + q.h / 2 > y0 && q.y - q.h / 2 < y1 && Math.abs(((((phi - q.phi) % TAU) + TAU + Math.PI) % TAU) - Math.PI) < (q.w / 2 + 0.06) / R);
      if (aftStringers > 0 && aftTop > 0.6) {
        b.mat(aftMat).masks(0.1, 1, 0.9, 0);
        stringers(b, R, 0.12, R, aftTop - 0.08, b.pick(aftStringers, aftStringers / 2, 0), 0.07, 0.04, 0, (phi) => markedAt(phi, 0.12, aftTop - 0.08) || onPanel(phi, 0.12, aftTop - 0.08));
      }
      if (fwdStringers > 0 && H - fwdBottom > 0.5) {
        b.mat(fwdMat).masks(0.1, 1, 0.1, 0);
        stringers(b, R, fwdBottom + 0.08, R, H - 0.12, b.pick(fwdStringers, fwdStringers / 2, 0), 0.07, 0.04, 0, (phi) => markedAt(phi, fwdBottom + 0.08, H - 0.12) || onPanel(phi, fwdBottom + 0.08, H - 0.12));
      }
      b.mat('steel-bare').masks(0.25, 1, 0.5, 0);
      band(b, R, 0.05, 0.1, 0.016, segs, 'frame');
      band(b, R, H - 0.05, 0.1, 0.016, segs, 'frame');
      // (Bare metal at the end of a cryogenic tank carries the thickest rime.)
      b.masks(0.25, 1, 0.5, frostW);
      if (aftTop > 0.6) band(b, R, aftTop, 0.08, 0.012, segs, 'frame');
      if (H - fwdBottom > 0.5) band(b, R, fwdBottom, 0.08, 0.012, segs, 'frame');
      // Foam is closed out by hand at every flange: a trowelled band of darker, older foam.
      if (skin.startsWith('foam')) {
        b.mat('foam-aged').masks(0, 1, 0.2, 0);
        for (const t of tanks) for (const y of [t.y0 + 0.16, t.y1 - 0.16]) band(b, R, y, 0.3, 0.014, segs, 'frame');
      }
    }
    // ---- weld lands and longitudinal seams on the tank barrels
    if (b.lod === 0) {
      let ringNo = 0;
      for (const t of tanks) {
        const n = Math.max(1, Math.round((t.y1 - t.y0) / ringStep));
        for (let i = 0; i < n; i++) {
          const y0 = t.y0 + ((t.y1 - t.y0) * i) / n;
          const y1 = t.y0 + ((t.y1 - t.y0) * (i + 1)) / n;
          const m = ringNo % 2 === 0 ? skin : skinAlt;
          b.mat(m).masks(0.15, 1, 0.12, frostAt((y0 + y1) / 2));
          if (i > 0) band(b, R, y0, 0.045, 0.004, segs, 'weld');
          seams(b, R, y0 + 0.03, y1 - 0.03, P.num('seamsPerRing', 6), 0.03, 0.003, (ringNo % 2) * (Math.PI / P.num('seamsPerRing', 6)));
          ringNo++;
        }
      }
    }
    // ---- flange fasteners
    if (b.lod === 0) {
      b.mat('steel-bare').masks(0.3, 1, 0.4, 0);
      const nb = Math.round((TAU * R) / 0.2);
      boltRing(b, R + 0.014, 0.05, nb, 0.014, 0.01);
      boltRing(b, R + 0.014, H - 0.05, nb, 0.014, 0.01);
    }
    // ---- systems tunnels and external lines
    for (const e of parseList(P.str('raceways', ''))) {
      if (b.lod === 2) continue;
      b.masks(0.1, 1, 0.2, 0);
      raceway(b, R, e.n[0]! * DEG, e.n[1]!, e.n[2]!, e.n[3] ?? 0.5, e.n[4] ?? 0.16, mat(e.name || 'paint-white', where));
    }
    for (const e of parseList(P.str('lines', ''))) {
      if (b.lod === 2) continue;
      const phi = e.n[0]! * DEG;
      const y0 = e.n[1]!;
      const y1 = e.n[2]!;
      const r = e.n[3] ?? 0.05;
      const off = R + r + 0.035;
      b.mat(mat(e.name || 'steel-brushed', where)).masks(0.1, 1, 0.2, 0);
      pipe(b, [polar(R - 0.05, phi, y0), polar(off, phi, y0), polar(off, phi, y1), polar(R - 0.05, phi, y1)], r, r * 2.2, { segs: b.pick(12, 8, 6), tag: 'line' });
      if (b.lod === 0) {
        b.mat('steel-bare');
        const n = Math.max(1, Math.round((y1 - y0) / 2.2));
        for (let i = 1; i < n; i++) b.at(radialFrame(R - 0.01, phi, y0 + ((y1 - y0) * i) / n), () => box(b, 0.06, r * 2 + 0.06, r * 2 + 0.05, [0, r + 0.03, 0], 'clamp'));
      }
    }
    // ---- propellant feedlines: a large insulated line down the outside of the barrel, standing off on
    // bracket frames, with bellows joints and an elbow into the skin at each end
    for (const e of parseList(P.str('feedlines', ''))) {
      if (b.lod === 2) continue;
      const phi = e.n[0]! * DEG;
      const y0 = e.n[1]!;
      const y1 = e.n[2]!;
      const r = e.n[3] ?? 0.075;
      // (The stand-off is small: the line, its brackets and bellows stay inside the part's bounding radius.)
      const off = R + r + (e.n[4] ?? 0.035);
      const m = mat(e.name || 'foam-orange', where);
      // (A cryogenic line: it frosts with the tank.)
      b.mat(m).masks(0.05, 1, 0.2, frostW);
      pipe(b, [polar(R - 0.08, phi, y0 - r * 1.6), polar(off, phi, y0), polar(off, phi, y1), polar(R - 0.08, phi, y1 + r * 1.6)], r, r * 2.6, { segs: b.pick(20, 12, 8), tag: 'line' });
      const nb = Math.max(2, Math.round((y1 - y0) / 2.4));
      for (let i = 0; i <= nb; i++) {
        const y = y0 + 0.5 + ((y1 - y0 - 1) * i) / nb;
        // Bracket: a clamp band round the line and two struts back to a foot on the skin.
        b.mat('alu-machined').masks(0.2, 1, 0.2, 0);
        b.at(xf.translate(...polar(off, phi, y)), () => band(b, r, 0, 0.07, 0.008, b.pick(20, 12, 8), 'strap'));
        if (b.lod === 0) {
          for (const side of [-1, 1]) {
            const foot = polar(R - 0.005, phi + (side * (r + 0.2)) / R, y);
            rod(b, foot, add3(polar(off, phi, y), scale3([Math.cos(phi), 0, -Math.sin(phi)], side * r * 0.9)), 0.022, 6, 'bracket');
            // The foot is closed out in the skin's own finish: a hand-sprayed pad of older foam on a foam
            // tank, a painted doubler on a painted one (never a bright plate standing on the insulation).
            b.mat(skin.startsWith('foam') ? 'foam-aged' : skin).masks(0.05, 1, 0.2, 0);
            b.at(radialFrame(R - 0.012, phi + (side * (r + 0.2)) / R, y), () => blister(b, 0.34, 0.26, 0.045));
            b.mat('alu-machined').masks(0.2, 1, 0.2, 0);
          }
        }
        // Bellows joint above every second bracket: a short stack of convolutions in bare steel.
        if (i % 2 === 1 && i < nb) {
          b.mat('steel-bare').masks(0.15, 0.9, 0.2, 0);
          for (let k = 0; k < b.pick(6, 3, 0); k++) b.at(xf.translate(...polar(off, phi, y + 0.5 + k * 0.045)), () => torus(b, r + 0.008, 0.018, 0, b.pick(20, 12, 8), b.pick(6, 4, 3), 'bellows'));
        }
      }
    }
    // ---- blister fairings over antennas, vent valves and sensor booms: half a teardrop on the skin
    for (const e of parseList(P.str('blisters', ''))) {
      if (b.lod === 2) continue;
      const phi = e.n[0]! * DEG;
      const y = e.n[1]!;
      const len = e.n[2] ?? 1.2;
      const wid = e.n[3] ?? 0.4;
      const hgt = e.n[4] ?? 0.18;
      b.mat(mat(e.name || skin, where)).masks(0.1, 1, 0.2, 0);
      b.at(radialFrame(R - 0.012, phi, y), () => blister(b, len, wid, hgt));
    }
    for (const e of parseList(P.str('umbilicals', ''))) {
      b.masks(0.2, 1, 0.3, 0);
      if (b.lod < 2) umbilicalPlate(b, R, e.n[0]! * DEG, e.n[1]!, e.n[2]!, e.n[3]!, e.n[4] ?? 4);
    }
    for (const e of parseList(P.str('vents', ''))) {
      b.masks(0.2, 1, 0.1, 0.6);
      if (b.lod < 2) ventPort(b, R, e.n[0]! * DEG, e.n[1]!, e.n[2] ?? 0.06, e.n[3] ?? 0.12);
    }
    for (const e of parseList(P.str('doors', ''))) {
      const y = e.n[1]!;
      // (Edge wear over a whole door panel reads as a pale rectangle on dark paint: `doorWear` sets it.)
      b.mat(y < aftTop ? aftMat : y > fwdBottom ? fwdMat : skin).masks(P.num('doorWear', 0.2), 1, 0.3, 0);
      accessDoor(b, R, e.n[0]! * DEG, y, e.n[2]!, e.n[3]!);
    }
    // ---- attitude thrusters of the stage's own rcs module: a block on the skin at each place, one small bell per
    // thruster along its direction (a stage without the module, or a file without `rcsBlocks`, has none)
    const rcs = def.modules.find((m) => m.type === 'rcs');
    if (rcs && rcs.type === 'rcs' && P.bool('rcsBlocks', false) && b.lod < 2) {
      const exitR = P.num('rcsExitRadius', 0.016);
      const len = P.num('rcsLength', 0.06);
      const places = new Map<string, Vec3Tuple>();
      for (const t of rcs.thrusters) places.set(t.pos.map((x) => x.toFixed(3)).join(','), t.pos as Vec3Tuple);
      for (const p of places.values()) {
        const phi = Math.atan2(p[0], p[2]);
        b.mat('steel-dark').masks(0.2, 1, 0.4, 0);
        b.at(radialFrame(R - 0.006, phi, p[1]), () => box(b, 0.16, 0.024, 0.16, [0, 0.012, 0], 'rcs-block'));
      }
      for (const t of rcs.thrusters) {
        const phi = Math.atan2(t.pos[0], t.pos[2]);
        const d = t.dir as Vec3Tuple;
        const c = polar(R + 0.02, phi, t.pos[1]);
        thruster(b, [c[0] + d[0] * 0.05, c[1] + d[1] * 0.05, c[2] + d[2] * 0.05], d, exitR, len);
      }
    }
    // ---- hold-down posts at the base ring
    const posts = P.num('holdDownPosts', 0);
    if (posts > 0 && b.lod < 2) {
      b.mat('steel-dark').masks(0.3, 1, 0.9, 0);
      // (Radial depth and width round the stage: a slender stage's posts are narrower, within its radius and a twentieth.)
      const postD = P.num('holdDownDepth', 0.2);
      const postW = P.num('holdDownWidth', 0.56);
      for (let i = 0; i < posts; i++) {
        const phi = P.num('holdDownPhase', 45) * DEG + (i / posts) * TAU;
        b.at(radialFrame(R - 0.02, phi, 0.25), () => {
          box(b, 0.5, postD, postW, [0, postD / 2, 0], 'post');
          if (b.lod === 0) {
            b.mat('steel-bare');
            for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.at(xf.translate(sx * 0.17, postD, sz * 0.2 * (postW / 0.56)), () => bolt(b, 0.03, 0.02));
            b.mat('steel-dark');
          }
        });
      }
    }
    // ---- base heat shield and engine mounts
    if (baseY > 0) {
      // Base close-out: blanket panels laid flat across the base (planar texture coordinates: seen from aft,
      // between the engines, nothing converges on the axis).
      b.mat('blanket-base').masks(0, 0.75, 1, 0);
      flatAnnulus(b, 0, Ri - 0.004, baseY - 0.025, false, b.pick(96, 48, 16), b.pick(8, 4, 1), 'closeout');
      flatAnnulus(b, 0, Ri - 0.004, baseY + 0.025, true, b.pick(48, 24, 16), b.pick(2, 1, 1), 'closeout');
      if (b.lod === 0) {
        b.mat('steel-dark').masks(0.1, 0.7, 1, 0);
        for (const rr of [0.33, 0.66]) ringSolid(b, Ri * rr - 0.03, Ri * rr + 0.03, baseY - 0.06, baseY - 0.02, 72, 'rib');
        for (let i = 0; i < 16; i++) {
          const phi = (i / 16) * TAU + Math.PI / 16;
          b.at(xf.along(polar(Ri * 0.36, phi, baseY - 0.04), polar(Ri - 0.02, phi, baseY - 0.04), [0, 1, 0]), () => box(b, 0.04, Ri * 0.64 - 0.02, 0.06, [0, (Ri * 0.64 - 0.02) / 2, 0], 'rib'));
        }
      }
    }
    if (b.lod === 0 && engineNodes.length > 0) {
      b.mat('steel-dark').masks(0.1, 0.6, 0.5, 0);
      let rMount = 0;
      for (const n of engineNodes) {
        const rp = n.size / 2 + 0.04;
        b.at(xf.translate(n.pos[0], n.pos[1], n.pos[2]), () => frustum(b, rp, rp * 0.8, 0, 0.3, 28, 'mount'));
        rMount = Math.max(rMount, Math.hypot(n.pos[0], n.pos[2]));
      }
      const yTop = engineNodes[0]!.pos[1] + 0.3;
      // Thrust beams: a ring over the outer engines and a cruciform to the skirt.
      if (rMount > 0.5) ringSolid(b, rMount - 0.2, rMount + 0.2, yTop, yTop + 0.35, 64, 'thrust');
      for (let i = 0; i < 8; i++) {
        const phi = (i / 8) * TAU + Math.PI / 8;
        b.at(xf.along(polar(0.15, phi, yTop + 0.18), polar(Ri - 0.01, phi, yTop + 0.18), [0, 1, 0]), () => box(b, 0.35, Ri - 0.16, 0.14, [0, (Ri - 0.16) / 2, 0], 'thrust'));
      }
    }
    // ---- the inside of the aft skirt: ring frames and stringers down to the base ring (seen from below and
    // after separation; without them the skirt is a painted tube)
    if (b.lod < 2 && aftTop > 1.2) {
      b.mat(innerMat).masks(0.1, 0.6, 0.5, 0);
      const top = Math.min(aftTop, P.num('aftDomeEquator', aftTop + 0.6)) - 0.15;
      const lo = Math.max(0.1, baseY + 0.1);
      if (top - lo > 0.6) {
        stringers(b, Ri - 0.04, lo, Ri - 0.04, top, b.pick(60, 30, 0), 0.05, 0.05);
        const nf = Math.max(2, Math.round((top - lo) / 0.9));
        for (let i = 0; i <= nf; i++) ringSolid(b, Ri - 0.12, Ri - 0.002, lo + ((top - lo) * i) / nf - 0.02, lo + ((top - lo) * i) / nf + 0.02, segs, 'frame');
      }
    }
    // ---- forward dome fittings and the inside of the forward skirt
    if (b.lod < 2 && H - fwdBottom > 0.3) {
      const eq = fwdApex - domeFwd;
      b.mat(innerMat).masks(0.1, 0.7, 0, 0);
      const nIn = b.pick(72, 36, 0);
      stringers(b, Ri - 0.045, eq + 0.25, Ri - 0.045, H - 0.08, nIn, 0.05, 0.045);
      b.mat('alu-machined');
      ringSolid(b, Ri - P.num('fwdFlange', 0.11), Ri - 0.002, H - 0.06, H, segs, 'flange');
      ringSolid(b, Ri - 0.09, Ri - 0.002, eq + 0.12, eq + 0.17, segs, 'frame');
      // Manhole cover at the apex with its bolt circle.
      b.mat('steel-brushed').masks(0.15, 0.85, 0, 0);
      lathe(b, Profile.at(0, fwdApex - 0.03).corner(0.42, fwdApex - 0.03).corner(0.42, fwdApex + 0.035).to(0.3, fwdApex + 0.06).to(0, fwdApex + 0.065), { segs: b.pick(40, 20, 8), tag: 'manhole' });
      if (b.lod === 0) {
        b.mat('steel-bare');
        boltCircle(b, 0.37, fwdApex + 0.035, 24, 0.014, 0.012);
        // Vent / relief line from the dome to the skirt wall, pressurisation line and a sensor conduit.
        b.mat('steel-brushed').masks(0.1, 0.8, 0, 0.5);
        const domeY = (r: number): number => eq + domeFwd * Math.sqrt(Math.max(0, 1 - (r / Ri) ** 2));
        const run = (phi: number, r0: number, rad: number): void => {
          const pts: Vec3Tuple[] = [polar(r0, phi, domeY(r0) - 0.02), polar(r0, phi, domeY(r0) + 0.22)];
          for (const f of [0.45, 0.65, 0.82, 0.93]) pts.push(polar(Ri * f, phi, Math.max(domeY(Ri * f) + 0.16, eq + 0.4)));
          pts.push(polar(Ri - 0.03, phi, Math.max(domeY(Ri * 0.93) + 0.16, eq + 0.4)));
          pipe(b, pts, rad, rad * 3, { segs: 10, tag: 'line' });
        };
        run(35 * DEG, 0.9, 0.06);
        run(170 * DEG, 1.3, 0.035);
        b.mat('steel-dark');
        run(260 * DEG, 0.6, 0.018);
        // Relief valve body on the vent line.
        b.mat('alu-cast');
        b.at(xf.translate(...polar(0.9, 35 * DEG, domeY(0.9) + 0.22)), () => frustum(b, 0.11, 0.11, -0.08, 0.14, 16, 'valve'));
      }
      // The dome's insulation is laid in gores: meridian seams from the manhole to the wall and two ring
      // seams; and helium bottles stand on it on tripods, plumbed to the manhole.
      {
        const domeY = (r: number): number => eq + domeFwd * Math.sqrt(Math.max(0, 1 - (r / Ri) ** 2));
        const gores = b.pick(16, 8, 0);
        b.mat(domeMat === 'foam-orange' ? 'foam-aged' : 'tape-silver').masks(0, 0.8, 0, 0);
        for (let g = 0; g < gores; g++) {
          const phi = ((g + 0.5) / gores) * TAU;
          const pts: Vec3Tuple[] = [];
          for (const f of [0.14, 0.3, 0.45, 0.6, 0.72, 0.82, 0.9, 0.955]) pts.push(polar(Ri * f, phi, domeY(Ri * f) - 0.012));
          pipe(b, pts, 0.03, 0.2, { segs: b.pick(6, 4, 4), tag: 'seam' });
        }
        for (const f of [0.45, 0.8]) b.at(xf.translate(0, domeY(Ri * f) - 0.014, 0), () => torus(b, Ri * f, 0.03, 0, b.pick(72, 36, 12), b.pick(6, 4, 3), 'seam'));
        const nb = P.num('domeBottles', 3);
        for (let i = 0; i < nb; i++) {
          const phi = ((i + 0.6) / nb) * TAU;
          const rb = Ri * 0.52;
          const cy = domeY(rb) + 0.52;
          b.mat('carbon').masks(0.05, 0.85, 0, 0.4);
          b.at(xf.translate(...polar(rb, phi, cy)), () => ball(b, 0.34, 0, b.pick(24, 12, 6), b.pick(14, 7, 4), 0.34, 'bottle'));
          if (b.lod === 0) {
            b.mat('alu-machined').masks(0.2, 0.8, 0, 0);
            const foot = polar(rb, phi, 0);
            for (let k = 0; k < 3; k++) {
              const a = phi + (k / 3) * TAU;
              const fx = foot[0] + 0.42 * Math.sin(a);
              const fz = foot[2] + 0.42 * Math.cos(a);
              rod(b, [fx, domeY(Math.hypot(fx, fz)) - 0.02, fz], [foot[0] + 0.2 * Math.sin(a), cy - 0.22, foot[2] + 0.2 * Math.cos(a)], 0.018, 6, 'strut');
            }
            b.at(xf.translate(...polar(rb, phi, cy)), () => band(b, 0.34, 0, 0.04, 0.006, 24, 'strap'));
            b.mat('steel-brushed').masks(0.1, 0.8, 0, 0);
            pipe(b, [polar(rb, phi, cy + 0.33), polar(rb, phi, cy + 0.46), polar(rb * 0.55, phi, domeY(rb * 0.55) + 0.2), polar(0.5, phi, fwdApex + 0.1), polar(0.36, phi, fwdApex + 0.02)], 0.014, 0.06, { segs: 6, tag: 'line' });
          }
        }
      }
      // Pressurant bottles strapped round the dome on a shelf ring, and avionics boxes between them with
      // their cable harness: what fills a real forward skirt.
      const shelfY = Math.min(H - 0.5, eq + Math.max(0.5, domeFwd * 0.45));
      const shelfR = Ri - 0.5;
      if (H - shelfY > 0.45 && shelfR > 1.2) {
        const nBottles = P.num('fwdBottles', 6);
        b.mat('alu-machined').masks(0.2, 0.75, 0, 0);
        ringSolid(b, shelfR - 0.28, Ri - 0.04, shelfY - 0.05, shelfY, segs, 'frame');
        for (let i = 0; i < nBottles * 2; i++) {
          const phi = ((i + 0.5) / (nBottles * 2)) * TAU;
          if (i % 2 === 0) {
            b.mat('carbon').masks(0.05, 0.8, 0, 0.4);
            b.at(xf.translate(...polar(shelfR, phi, shelfY + 0.28)), () => ball(b, 0.27, 0, b.pick(20, 10, 6), b.pick(12, 6, 4), 0.27, 'bottle'));
            if (b.lod === 0) {
              b.mat('steel-bare').masks(0.2, 0.8, 0, 0);
              b.at(xf.translate(...polar(shelfR, phi, shelfY + 0.28)), () => band(b, 0.27, 0, 0.035, 0.006, 20, 'strap'));
            }
          } else {
            b.mat('paint-grey').masks(0.2, 0.8, 0, 0);
            b.at(radialFrame(shelfR + 0.12, phi, shelfY + 0.14), () => box(b, 0.26, 0.34, 0.5, [0, 0, 0], 'avionics'));
            if (b.lod === 0) {
              b.mat('steel-dark');
              const a0 = polar(shelfR - 0.02, phi - 0.04, shelfY + 0.2);
              pipe(b, [a0, polar(shelfR - 0.16, phi - 0.04, shelfY + 0.2), polar(shelfR - 0.16, phi - TAU / (nBottles * 4), shelfY + 0.03), polar(shelfR - 0.16, phi - TAU / (nBottles * 2), shelfY + 0.03)], 0.014, 0.05, { segs: 6, tag: 'line' });
            }
          }
        }
      }
    }
    // ---- a forward deck (`topDeckRadius`): what stands on a tank's top node narrower than the tank (an avionics
    // ring) stands on a machined ring carried by a cone of ribbed sheet down to the tank's forward ring
    const deckR = P.num('topDeckRadius', 0);
    if (deckR > 0) {
      const drop = P.num('topDeckDrop', 0.9);
      b.mat('alu-machined').masks(0.2, 0.85, 0, 0);
      ringSolid(b, deckR - 0.12, deckR + 0.12, H - 0.08, H, segs, 'deck-ring');
      lathe(b, Profile.at(deckR + 0.1, H - 0.08).corner(Ri - 0.08, H - drop).corner(Ri - 0.02, H - drop).corner(deckR + 0.12, H - 0.08).close(), { segs, tag: 'deck-cone' });
      if (b.lod < 2) {
        const ribs = b.pick(24, 12, 0);
        const slope = Math.atan2(drop - 0.08, Ri - 0.02 - deckR - 0.12);
        for (let k = 0; k < ribs; k++) {
          const phi = ((k + 0.5) / ribs) * TAU;
          // (Under the cone's sheet: the ring's top stays the only face at the node.)
          const a = polar(deckR + 0.16, phi, H - 0.17);
          const c = polar(Ri - 0.1, phi, H - drop + 0.02);
          beam(b, a, c, 0.04, 0.08, [Math.cos(phi) * Math.sin(slope), Math.cos(slope), -Math.sin(phi) * Math.sin(slope)], 'deck-rib');
        }
      }
      if (b.lod === 0) {
        b.mat('steel-bare').masks(0.3, 1, 0, 0);
        // (The nuts under the ring: its top is the face the part above stands on.)
        boltCircle(b, deckR, H - 0.08, Math.round((TAU * deckR) / 0.1), 0.01, 0.006, true);
      }
    }
    // Everything on the outside of the aft end is as sooted as the skin it stands on.
    b.remask(first, (p, m) => {
      const r = Math.hypot(p[0], p[2]);
      if (r < R - 0.02 || p[1] > sootMax) return;
      m.soot = Math.max(m.soot, sootAt(p[1], Math.atan2(p[0], p[2])));
    });
  };

  // A stage is tens of metres long: LOD 0 (fasteners, weld seams, straps) only within about 45 m.
  const body = buildModel(
    `${def.id}.body`,
    (b) => {
      shell(b);
      detail(b);
    },
    [700, 110],
  );
  // Markings are painted on the skin: patches a hair above it of which only the ink is drawn, so the skin
  // under and between the letters weathers, soots and frosts as everywhere else. The ink itself takes the
  // base flow's soot and, under frost, a veil (the letters fade evenly instead of being cut by the coat's
  // cells). A model of their own: a cut-out casts through the slower per-material shadow path, and paint
  // casts no shadow.
  const models: Record<string, PartModel> = { body };
  if (decalRegions.length === 0) return { models, pose: staticPose };
  // A patch's columns are chords of its arc, 4 mm over the skin: a chord of c metres dips c^2 / (8 r) under the
  // arc between its ends, and where it dips under the skin the skin covers the ink (a column of 0.25 m dips 6.5
  // mm on a stage of 1.1 m radius: the lettering breaks into dashes, one at each column's edge). `markingsSag`
  // (m) is the most a column may dip, at every LOD; absent, the columns are 0.25, 0.5 and 1.5 m long by LOD.
  const markingsSag = P.num('markingsSag', 0);
  // `markingsFrost`: the most frost the ink takes as a veil (0.33 absent: a third, which on a dark or coloured ink
  // greys it toward the frosted skin; a family whose name must read on the pad states less).
  const markingsFrost = P.num('markingsFrost', 0.33);
  const markR = R + 0.004;
  const columnMax = markingsSag > 0 ? Math.sqrt(8 * markR * markingsSag) : Infinity;
  const markings = buildModel(`${def.id}.markings`, (b) => {
    b.mat('decal-cut').masks(0, 1, 0, 0);
    for (const r of decalRegions) {
      const arc = (r.phi1 - r.phi0) * R;
      const n = Math.max(2, Math.round(arc / b.pick(0.25, 0.5, 1.5)), Math.ceil(arc / columnMax));
      const rows = Math.max(1, Math.round((r.y1 - r.y0) / b.pick(1, 2, 8)));
      const p = Profile.at(markR, r.y0).mark('m0');
      for (let j = 1; j <= rows; j++) p.to(markR, r.y0 + ((r.y1 - r.y0) * j) / rows);
      p.mark('m1');
      lathe(b, p, {
        phis: uniformPhis(n, r.phi0, r.phi1),
        regions: [{ ...r, mat: decalMat('decal-cut', decalMatKind(r.mat)!.page), span: ['m0', 'm1'] }],
        closed: false,
        tag: 'placard',
        mask: (y: number, phi: number, _r: number, m: MaskOut) => {
          m.soot = sootAt(y, phi);
          m.frost = Math.min(markingsFrost, frostAt(y, phi) * frostFilm(y, phi));
        },
      });
    }
  });
  models['markings'] = markings;
  return {
    models,
    pose: (_input, emit) => {
      emit('body', null, null);
      emit('markings', null, null, { castShadow: false });
    },
  };
};
