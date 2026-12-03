/**
 * The body an event of an island's advance is about (review finding 17): an explosion in the very tick of a
 * hand-over happened about the body the island left, and is shown from there.
 */
import { describe, expect, it } from 'vitest';
import type { SimEvent } from '@/core/contracts/sim';
import { eventBodies } from '@/sim/view/presenter';

const explosion = (ut: number): SimEvent => ({ type: 'explosion', ut, vesselId: 'a', posRoot: { x: 1, y: 2, z: 3 }, energy: 1, partId: 'a/p' }) as unknown as SimEvent;
const soi = (ut: number, from: string, to: string, vesselId: string): SimEvent => ({ type: 'soiChange', ut, vesselId, fromBodyId: from, toBodyId: to });

describe('the body of each event of an advance', () => {
  it('without a hand-over every event is about the island\'s body', () => {
    expect(eventBodies([explosion(1), explosion(2)], 'earth')).toEqual(['earth', 'earth']);
    expect(eventBodies([], 'earth')).toEqual([]);
  });

  it('what precedes the hand-over is about the body left, what follows about the body entered', () => {
    const events = [explosion(10), soi(10.004, 'earth', 'moon', 'a'), soi(10.004, 'earth', 'moon', 'b'), explosion(10.008)];
    expect(eventBodies(events, 'moon')).toEqual(['earth', 'moon', 'moon', 'moon']);
  });

  it('two hand-overs in one rails advance: each stretch has its body', () => {
    const events = [explosion(1), soi(2, 'moon', 'earth', 'a'), explosion(3), soi(4, 'earth', 'sun', 'a'), explosion(5)];
    expect(eventBodies(events, 'sun')).toEqual(['moon', 'earth', 'earth', 'sun', 'sun']);
  });
});
