/**
 * Request shell-menu-11 (the trailer's B29): the transit intent carries the view the flight begins in - the
 * briefing's choice for a craft with a cabin (`VehicleDef.cockpit`), outside for every other craft, whatever was
 * chosen (the briefing offers such a craft no choice).
 */
import { describe, expect, it } from 'vitest';
import { fsDefSource } from '@/core/defs/fsSource';
import { loadDefs } from '@/core/defs/loader';
import { startViewFor } from '@/shell/screens';

describe('the view a launch begins in (shell-menu-11)', () => {
  it('is the choice for every craft with a cabin and outside for every craft without one, the Azimuth Pathfinder among them', async () => {
    const defs = await loadDefs(fsDefSource());
    const ids = Object.keys(defs.vehicles);
    const withCabin = ids.filter((id) => defs.vehicles[id]!.cockpit);
    const without = ids.filter((id) => !defs.vehicles[id]!.cockpit);
    expect(withCabin.length, 'the library has a craft with a cabin').toBeGreaterThan(0);
    expect(without).toContain('azimuth-pathfinder');
    for (const id of withCabin) {
      expect(startViewFor(defs, id, 'cockpit'), id).toBe('cockpit');
      expect(startViewFor(defs, id, 'chase'), id).toBe('chase');
    }
    for (const id of without) {
      expect(startViewFor(defs, id, 'cockpit'), id).toBe('chase');
      expect(startViewFor(defs, id, 'chase'), id).toBe('chase');
    }
  });
});
