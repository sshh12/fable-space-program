/**
 * MFD 3's resource column (the systems page) never prints text over text or over a bar (the mission critic's fault 6:
 * "RESOURCES", "KESTREL CAPSULE" and the propellant rows printed over one another and over their bars). Every vehicle
 * of the library, with every run of its stage groups (all of them on the pad: the most rows; fewer as stages go),
 * laid out by the painter's own `layoutResources` at the page's size, with a font measure as wide as the widest
 * the page's typeface draws (a capital at 0.68 of its size): no two boxes overlap, every box stays in the column, every
 * text fits its box, and no text is drawn under the page's smallest size.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import type { DefLibrary } from '@/core/contracts/defs';
import { fsDefSource } from '@/core/defs/fsSource';
import { loadDefs } from '@/core/defs/loader';
import { fitText, layoutResources, resourceShortName, type ResourceBox } from '@/ui/mfd/mfdPainter';
import type { ResourceGroupView } from '@/ui/model';
import { formatPercent } from '@/ui/format';

let defs: DefLibrary;
beforeAll(async () => {
  defs = await loadDefs(fsDefSource());
});

/** A measure wider than the page's typeface draws (Bahnschrift's capitals are about 0.6 of the size; digits 0.55). */
const measure = (s: string, size: number, weight: number): number => s.length * size * (weight >= 700 ? 0.7 : 0.66);

/** The groups the systems page shows for a vehicle with all its stage groups, in the vehicle's order, full. */
function groupsOf(vehicleId: string): ResourceGroupView[] {
  const v = defs.vehicles[vehicleId]!;
  return v.stageGroups
    .map((g) => {
      const caps = new Map<string, number>();
      for (const p of v.parts.filter((x) => x.stageGroup === g.id)) for (const r of defs.parts[p.def]?.resources ?? []) caps.set(r.resource, (caps.get(r.resource) ?? 0) + r.capacity);
      return {
        id: g.id,
        label: g.label,
        bars: [...caps.keys()].map((rid) => ({ resourceId: rid, name: defs.resources[rid]?.name ?? rid, fraction: 1, amount: formatPercent(1), primary: rid !== 'Ablator' })),
      };
    })
    .filter((g) => g.bars.length > 0);
}

// The page: 1024 x 768 as the cockpit paints it (kestrel.json displays), the column as paintSystems places it.
const W = 1024;
const H = 768;
const pad = H * 0.03;
const top = Math.round(H * 0.085) + pad;
const bottom = H - Math.round(H * 0.062) - pad;
const leftW = W * 0.42;
const x = pad * 2.5 + leftW;
const w = W - x - pad;
const textPx = Math.round(Math.max(H * 0.032, H * 0.03));

function overlap(a: ResourceBox, b: ResourceBox): boolean {
  return a.x < b.x + b.w - 0.01 && b.x < a.x + a.w - 0.01 && a.y < b.y + b.h - 0.01 && b.y < a.y + a.h - 0.01;
}

function check(groups: ResourceGroupView[], what: string): 'bars' | 'groups' {
  const { mode, boxes } = layoutResources(groups, x, top, w, bottom, textPx, measure);
  for (const b of boxes) {
    expect(b.x, `${what}: ${b.kind} "${b.text}" left of the column`).toBeGreaterThanOrEqual(x - 1e-6);
    expect(b.x + b.w, `${what}: ${b.kind} "${b.text}" right of the column`).toBeLessThanOrEqual(x + w + 1e-6);
    expect(b.y, `${what}: ${b.kind} "${b.text}" above the column`).toBeGreaterThanOrEqual(top - 1e-6);
    expect(b.y + b.h, `${what}: ${b.kind} "${b.text}" under the column`).toBeLessThanOrEqual(bottom + 1e-6);
    if (b.kind !== 'bar') {
      expect(b.size, `${what}: "${b.text}" under the smallest text`).toBeGreaterThanOrEqual(H * 0.03 - 1e-6);
      expect(measure(b.text, b.size, b.weight), `${what}: "${b.text}" wider than its box`).toBeLessThanOrEqual(b.w + 1e-6);
      expect(b.text.length, `${what}: a ${b.kind} with no text`).toBeGreaterThan(0);
    }
  }
  for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) expect(overlap(boxes[i]!, boxes[j]!), `${what}: ${boxes[i]!.kind} "${boxes[i]!.text}" over ${boxes[j]!.kind} "${boxes[j]!.text}"`).toBe(false);
  return mode;
}

describe("MFD 3's resource column", () => {
  it('a name loses its closing parenthesis, and a text is fitted with an ellipsis, never squeezed', () => {
    expect(resourceShortName('RCS propellant (gaseous methane / oxygen)')).toBe('RCS propellant');
    expect(resourceShortName('Liquid oxygen')).toBe('Liquid oxygen');
    const m = (s: string): number => s.length * 10;
    expect(fitText('KESTREL CAPSULE', 1000, m)).toBe('KESTREL CAPSULE');
    const t = fitText('KESTREL CAPSULE', 80, m);
    expect(t.endsWith('…')).toBe(true);
    expect(m(t)).toBeLessThanOrEqual(80);
  });

  it('no box over another at any vehicle of the library, with every run of its stage groups', () => {
    const modes: string[] = [];
    let cases = 0;
    for (const id of Object.keys(defs.vehicles)) {
      const all = groupsOf(id);
      for (let i = 0; i < all.length; i++) {
        for (let j = i + 1; j <= all.length; j++) {
          const mode = check(all.slice(i, j), `${id} groups ${i}..${j - 1}`);
          if (i === 0 && j === all.length) modes.push(`${id}: ${all.length} groups, ${all.reduce((a, g) => a + g.bars.length, 0)} bars -> ${mode}`);
          cases++;
        }
      }
    }
    expect(cases).toBeGreaterThan(20);
    console.log(modes.join('\n'));
  });

  it('a stack too long for every bar shows one line per stage group, and counts the groups that do not fit', () => {
    const one = (k: number): ResourceGroupView => ({ id: `g${k}`, label: `Stage ${k} with a long name`, bars: [0, 1, 2].map((b) => ({ resourceId: `r${b}`, name: `Resource ${b}`, fraction: 0.5, amount: formatPercent(0.5), primary: true })) });
    const groups = Array.from({ length: 40 }, (_, k) => one(k));
    expect(check(groups, '40 groups')).toBe('groups');
    const { boxes } = layoutResources(groups, x, top, w, bottom, textPx, measure);
    expect(boxes.some((b) => b.kind === 'more')).toBe(true);
  });
});
