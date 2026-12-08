/**
 * EXACTLY AT ITS CRASH TOLERANCE A PART IS NOT DESTROYED (review 1 of contact-docking, finding 8; the lead's rule: no
 * contact destroys a part while the closing speed at the part is AT or under its tolerance). The ferry onto the
 * station's wall nose first, her docking port's tolerance 2.5 m/s: the speed the pass records is the stated closing
 * speed with the sub-steps' forces added (1.6e-7 m/s above it), so "at" is within `TOLERANCE_RELATIVE_ERROR` (one part
 * in a million) of the tolerance.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import type { SimEvent } from '@/core/contracts/sim';
import { TOLERANCE_RELATIVE_ERROR } from '@/sim/contact/damage';
import { loadLibrary, setup, type Setup } from '../sim-island/helpers';
import { approach } from './scenes';

let s: Setup;
beforeAll(async () => {
  s = setup(await loadLibrary());
});

function crash(closing: number): { relSpeed: number; destroyed: string[] } {
  const sc = approach(s, closing, 0.05);
  const destroyed: string[] = [];
  let relSpeed = NaN;
  for (let i = 0; i < 240; i++) {
    for (const e of sc.island.step().events as SimEvent[]) {
      if (e.type === 'partDestroyed') destroyed.push(e.partId);
      if (e.type === 'collision' && Number.isNaN(relSpeed)) relSpeed = e.relSpeed;
    }
  }
  return { relSpeed, destroyed };
}

describe('a part exactly at its crash tolerance', () => {
  it('the ferry at exactly 2.5 m/s (her port\'s tolerance) loses nothing; ten parts in a million above it, she loses the port', () => {
    expect(TOLERANCE_RELATIVE_ERROR).toBe(1e-6);
    const at = crash(2.5);
    const over = crash(2.5 * (1 + 1e-5));
    console.log(`at 2.5 m/s: recorded ${at.relSpeed}, destroyed [${at.destroyed.join(', ')}]; at 2.5 (1 + 1e-5): recorded ${over.relSpeed}, destroyed [${over.destroyed.join(', ')}]`);
    // (The scene is the one meant: the speed recorded is the stated one and a little more.)
    expect(at.relSpeed).toBeGreaterThan(2.5);
    expect(at.relSpeed).toBeLessThan(2.5 * (1 + TOLERANCE_RELATIVE_ERROR));
    expect(at.destroyed).toEqual([]);
    expect(over.destroyed).toEqual(['ferry/sc-port']);
  });
});
