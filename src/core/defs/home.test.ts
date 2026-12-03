import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import type { BodyDef, DefLibrary } from '../contracts/defs';
import { fsDefSource } from './fsSource';
import { homeBodyId, homeMoonId, moonsOf, starBodyId } from './home';
import { loadDefs, overlayDefSource } from './loader';

const body = (id: string, parent: string | null, more: Partial<BodyDef> = {}): BodyDef => ({ id, parent, gravityRole: 'attractor', emission: null, ...more }) as BodyDef;
const library = (bodies: BodyDef[], siteBodies: Record<string, string>): DefLibrary =>
  ({
    bodies: Object.fromEntries(bodies.map((b) => [b.id, b])),
    rootBodyId: bodies.find((b) => b.parent === null)!.id,
    sites: Object.fromEntries(Object.entries(siteBodies).map(([id, bodyId]) => [id, { id, bodyId }])),
  }) as unknown as DefLibrary;

describe('bodies by role', () => {
  it('the home body is the body of the launch sites, whatever the root of the tree is', () => {
    const star = body('star', null, { emission: {} as BodyDef['emission'] });
    const planet = body('planet', 'star');
    const lib = library([star, planet, body('zeta', 'planet'), body('alpha', 'planet'), body('lamp', 'planet', { gravityRole: 'lightOnly' }), body('other', 'star')], { b: 'other', a: 'planet' });
    expect(lib.rootBodyId).toBe('star');
    // The first site IN ID ORDER, as `launchBodyOf` of the simulation has it.
    expect(homeBodyId(lib)).toBe('planet');
    expect(moonsOf(lib, 'planet')).toEqual(['alpha', 'zeta']);
    expect(homeMoonId(lib)).toBe('alpha');
    expect(moonsOf(lib, 'alpha')).toEqual([]);
    expect(starBodyId(lib)).toBe('star');
  });

  it('a library without a site has no home by role: the root of its tree stands in; one without a light has no star', () => {
    const lib = library([body('rock', null), body('pebble', 'rock')], {});
    expect(homeBodyId(lib)).toBe('rock');
    expect(homeMoonId(lib)).toBe('pebble');
    expect(starBodyId(lib)).toBeNull();
    expect(homeMoonId(library([body('rock', null)], {}))).toBeNull();
  });

  it('on the shipped library and on the staged bodies laid over it the home body is one body with the sites, the sea and the air, its moon and the star the same', async () => {
    const root = path.resolve(process.cwd(), 'data');
    const live = await loadDefs(fsDefSource(path.join(root, 'defs')));
    const libs: DefLibrary[] = [live];
    // (The staged tree is there until its bodies are the shipped ones for good; then the shipped library is the Sun-rooted one by itself.)
    if (fs.existsSync(path.join(root, 'staged', 'bodies'))) libs.push(await loadDefs(overlayDefSource(fsDefSource(path.join(root, 'defs')), fsDefSource(path.join(root, 'staged')))));
    for (const lib of libs) {
      const home = homeBodyId(lib);
      for (const site of Object.values(lib.sites)) expect(site.bodyId, site.id).toBe(home);
      const def = lib.bodies[home]!;
      expect(def.ocean, 'the sea').not.toBeNull();
      expect(def.atmosphere, 'the air').not.toBeNull();
      expect(def.terrain, 'the ground').not.toBeNull();
      expect(def.emission).toBeNull();
      const star = starBodyId(lib)!;
      expect(lib.bodies[star]!.emission).not.toBeNull();
      expect(star).not.toBe(home);
      const moon = homeMoonId(lib)!;
      expect(lib.bodies[moon]!.parent).toBe(home);
      expect(lib.bodies[moon]!.terrain).not.toBeNull();
    }
    expect(new Set(libs.map(homeBodyId)).size).toBe(1);
    expect(new Set(libs.map(homeMoonId)).size).toBe(1);
    expect(new Set(libs.map(starBodyId)).size).toBe(1);
  });
});
