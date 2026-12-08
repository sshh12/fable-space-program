/**
 * THE IDS A WELD HAS ENDED, KEPT BY THE VESSELS THAT CAN DERIVE THEM AGAIN (way 2 of docs/handoff/contact-docking.md 17.3c,
 * the lead's decision of 2026-12-08; vessel codec version 5, island codec version 6).
 *
 * WHAT IS GUARDED: a division derives the id of a piece of one craft from its craft alone (`singleCraftVesselId`):
 * `<L>~<r>`, L the launched craft at the top of the piece craft's lineage, r the instance id of the part it is rooted at. A
 * weld ENDS such a piece (its craft ends; its parts become the base's), and the same `<L>~<r>` is derived again when a part
 * named r of a craft of lineage L roots a piece once more (islandBytes: the cover welded into the tower of its own wreck and
 * broken off again). The island then issues `<L>~<r>~2`, `~3`, ... (`IslandImpl.issuedId`).
 *
 * WHO CAN DERIVE IT AGAIN - THE RULE: ONLY A VESSEL THAT HOLDS A CRAFT OF LINEAGE L. A division derives `<L>~<r>` only from a
 * craft of lineage L; a craft of lineage L comes into being only by a division of one (a piece craft is `<parent>.<root>`,
 * a weld makes no craft, a dock joins craft that exist); and a part named r may come into such a craft later (a weld keeps
 * an absorbed part's name where the base's craft has none of it), so it is the lineage that can derive, whatever parts it
 * holds now. So: THE RECORD OF AN ENDED ID IS KEPT BY EVERY VESSEL THAT HOLDS A CRAFT OF ITS LINEAGE, goes with it (to
 * another island, through a checkpoint: its bytes), and goes away with the last of them - no vessel left can derive it.
 * An ended id that no division derives is not kept at all: a launched craft's own id (only that craft bears it, and it
 * ended) and an assembly's (`a~<id>~<tick>`, a function of a tick).
 *
 * THE FORM: one record a root, `{ lineage, root, through }` - the highest generation ended - so a piece welded and broken
 * off again N times costs one record whose count grows, not N ids. The records of a vessel are sorted (lineage, root), and
 * every function here returns new arrays of new records (a vessel never shares its records with another).
 */
import { ASSEMBLY_ID_PREFIX, launchedCraftId } from './ids';
import type { EndedRoot, Vessel } from './types';

/** The id a record's first generation is (`<lineage>~<root>`); `through` > 1 adds `~2` to `~through`. */
export const endedBase = (e: EndedRoot): string => `${e.lineage}~${e.root}`;

/**
 * The record of an ended vessel id: `<L>~<r>` (generation 1) or `<L>~<r>~<n>` (n >= 2). Null for an id no division derives
 * (a launched craft's own id, an assembly's) or of another form.
 */
export function endedOfId(id: string): EndedRoot | null {
  if (id.startsWith(ASSEMBLY_ID_PREFIX)) return null;
  const parts = id.split('~');
  if (parts.length === 2 && parts[0] !== '' && parts[1] !== '') return { lineage: parts[0]!, root: parts[1]!, through: 1 };
  if (parts.length === 3 && parts[0] !== '' && parts[1] !== '' && /^[1-9][0-9]*$/.test(parts[2]!) && Number(parts[2]) >= 2) return { lineage: parts[0]!, root: parts[1]!, through: Number(parts[2]) };
  return null;
}

/** The lineages of a vessel's craft (the launched craft at the top of each). */
export function lineagesOf(v: Vessel): Set<string> {
  const out = new Set<string>();
  for (const c of v.crafts) out.add(launchedCraftId(c.craftId));
  return out;
}

const order = (a: EndedRoot, b: EndedRoot): number => (a.lineage < b.lineage ? -1 : a.lineage > b.lineage ? 1 : a.root < b.root ? -1 : a.root > b.root ? 1 : 0);

/** The union of record lists: one record a (lineage, root), the highest `through`; sorted; new records. */
export function mergeEnded(...lists: readonly (readonly EndedRoot[])[]): EndedRoot[] {
  const by = new Map<string, EndedRoot>();
  for (const list of lists) {
    for (const e of list) {
      const key = `${e.lineage}\n${e.root}`;
      const had = by.get(key);
      if (!had) by.set(key, { lineage: e.lineage, root: e.root, through: e.through });
      else if (e.through > had.through) had.through = e.through;
    }
  }
  return [...by.values()].sort(order);
}

/** The records of `records` that `v` keeps - those of a lineage it holds a craft of - as new records. */
export function endedFor(records: readonly EndedRoot[], v: Vessel): EndedRoot[] {
  if (records.length === 0) return [];
  const mine = lineagesOf(v);
  return mergeEnded(records.filter((e) => mine.has(e.lineage)));
}

/** Two record lists say the same. */
export function sameEnded(a: readonly EndedRoot[], b: readonly EndedRoot[]): boolean {
  return a.length === b.length && a.every((e, i) => e.lineage === b[i]!.lineage && e.root === b[i]!.root && e.through === b[i]!.through);
}

/** Every ended id the records say, sorted: `<L>~<r>` and `<L>~<r>~2` to `~through`. */
export function endedIdsOf(records: readonly EndedRoot[]): string[] {
  const out: string[] = [];
  for (const e of records) {
    const base = endedBase(e);
    out.push(base);
    for (let n = 2; n <= e.through; n++) out.push(`${base}~${n}`);
  }
  return out.sort();
}
