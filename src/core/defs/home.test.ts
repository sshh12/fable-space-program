import path from 'node:path';
import { describe, expect, it } from 'vitest';
import type { BodyDef, DefLibrary } from '../contracts/defs';
import { fsDefSource } from './fsSource';
import { homeBodyId, homeMoonId, moonsOf, starBodyId } from './home';
import { loadDefs } from './loader';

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

  it('on the shipped library, and on the same library with its tree hung from the home body, the home body is one body with the sites, the sea and the air, its moon and the star the same', async () => {
    const live = await loadDefs(fsDefSource(path.join(path.resolve(process.cwd(), 'data'), 'defs')));
    // The other layout of the same bodies (the library of before the activation had it): the home body the
    // root, its moon and the star its children. The roles are read off the sites and the light, not the tree.
    const [home0, moon0, star0] = [homeBodyId(live), homeMoonId(live)!, starBodyId(live)!];
    const rehung: DefLibrary = { ...live, rootBodyId: home0, bodies: { [home0]: { ...live.bodies[home0]!, parent: null }, [moon0]: live.bodies[moon0]!, [star0]: { ...live.bodies[star0]!, parent: home0 } } };
    const libs: DefLibrary[] = [live, rehung];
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
