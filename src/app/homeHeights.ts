/**
 * THE HOME BODIES' HEIGHTS, HELD BEHIND THE FIRST FRAME (request app-integration-26, item 2).
 *
 * On the menu path the height authority is made with `preload: []`: nothing of any body is read at its creation
 * (the launch systems' pinned pyramids were 99.66 MB before the first frame of the scene, run c6). The menu's
 * universe is empty and its camera collides with nothing, so the first frames need no height. What a flight and
 * the turntable's craft need is asked for HERE, once the scene is drawn, and held for the page's life:
 *
 *   - the launch sites' own body FIRST (the planet the pads stand on): the title's key waits for it (game.ts
 *     `viewPending`: 'ground heights'), because from the hub on a craft stands on a pad of it (the turntable's
 *     display craft, a launch) and the camera code asks its heights synchronously;
 *   - then the other bodies of the launch systems (its moons with terrain), one after the other, behind Play: a
 *     flight to one of them finds it resident, as it did when the authority preloaded it.
 *
 * A slot holds ONE body (src/terrain/provider.ts: "a slot holds the body its latest successful request named"),
 * so each body has a slot of its own. A refusal (the authority's budget) is kept and said: the page reports it,
 * and the body is then loaded by the flight that first names it, as any away body is.
 */
import type { DefLibrary } from '@/core/contracts/defs';
import type { TerrainLoadResult } from '@/core/contracts/terrain';

/** The slot the menu holds a home body in. */
export const homeSlot = (bodyId: string): string => `app.home:${bodyId}`;

/**
 * The terrain bodies of the launch sites' planet systems, the sites' own bodies first (in the library's site
 * order), then the rest by id: the bodies a height authority of the whole library preloads by default.
 */
export function homeTerrainBodies(defs: DefLibrary): string[] {
  const siteBodies = [...new Set(Object.values(defs.sites).map((s) => s.bodyId))];
  const isStar = (id: string): boolean => (defs.bodies[id]?.emission ?? null) !== null;
  const systemOf = (id: string): string => {
    let cur = id;
    for (;;) {
      const p = defs.bodies[cur]?.parent ?? null;
      if (p === null || isStar(p)) return cur;
      cur = p;
    }
  };
  const systems = new Set(siteBodies.map(systemOf));
  const withTerrain = (id: string): boolean => (defs.bodies[id]?.terrain ?? null) !== null;
  const rest = Object.keys(defs.bodies)
    .filter((id) => !isStar(id) && withTerrain(id) && systems.has(systemOf(id)) && !siteBodies.includes(id))
    .sort();
  return [...siteBodies.filter(withTerrain), ...rest];
}

export interface HomeHeights {
  /** Resolves when the first body (the sites' own) is resident or was refused. */
  readonly first: Promise<void>;
  /** Resolves when every body was answered. */
  readonly all: Promise<void>;
  /** True when the first body is resident: the menu may show a craft on a pad of it. */
  ready(): boolean;
  /** Bodies resident of those asked for, and how many were asked (the status line). */
  progress(): { done: number; total: number };
  /** The first refusal in words; null when none. */
  failed(): string | null;
  /** Give the holds back (the page's end). */
  release(): void;
}

/** Ask for the home bodies' heights, the first of the list first, each in its own slot. */
export function holdHomeHeights(
  terrain: { loadBody(bodyId: string, slot: string): Promise<TerrainLoadResult>; release(slot: string): void },
  bodies: readonly string[],
): HomeHeights {
  let done = 0;
  let firstIn = bodies.length === 0;
  let failed: string | null = null;
  let released = false;
  const load = async (id: string): Promise<boolean> => {
    if (released) return false;
    try {
      const r = await terrain.loadBody(id, homeSlot(id));
      if (r.ok) {
        done++;
        return true;
      }
      failed ??= `the heights of ${id} were not taken: ${r.reason}`;
    } catch (e) {
      failed ??= `the heights of ${id}: ${e instanceof Error ? e.message : String(e)}`;
    }
    return false;
  };
  const first = bodies.length > 0 ? load(bodies[0]!).then((ok) => void (firstIn = ok)) : Promise.resolve();
  const all = first.then(async () => {
    for (const id of bodies.slice(1)) await load(id);
  });
  return {
    first,
    all,
    ready: () => firstIn,
    progress: () => ({ done, total: bodies.length }),
    failed: () => failed,
    release() {
      released = true;
      for (const id of bodies) terrain.release(homeSlot(id));
    },
  };
}
