/**
 * THE STAGED START (src/app/stagedStart.ts), in counts and in order, with starts that a test opens and ends by
 * hand: the first stage side by side (every start begun before any is over, each in a turn of its own, in the
 * registration order) or one after the other; the second stage behind `behind()`, one at a time with a frame
 * between two; what has started and what has not; a start that fails.
 */
import { describe, expect, it } from 'vitest';
import { stageStarts, type StartStage } from '@/app/stagedStart';

interface Fake {
  id: string;
  first: boolean;
}
const FEATURES: Fake[] = [
  { id: 'terrain', first: true },
  { id: 'vessels', first: false },
  { id: 'site', first: false },
  { id: 'ocean', first: true },
  { id: 'sky', first: true },
  { id: 'atmosphere', first: true },
  { id: 'vfx', first: false },
  { id: 'cockpit', first: false },
  { id: 'map', first: false },
];

/** A rig whose starts, turns and frames are ended by the test; `log` has every event in order. */
function rig(sideBySide: boolean) {
  const log: string[] = [];
  const open = new Map<string, { end(): void; fail(e: Error): void }>();
  const turns: (() => void)[] = [];
  const frames: (() => void)[] = [];
  const staged = stageStarts<Fake>({
    features: FEATURES,
    isFirst: (f) => f.first,
    sideBySide,
    start: (f, stage: StartStage) =>
      new Promise<void>((resolve, reject) => {
        log.push(`begin ${f.id} (${stage})`);
        open.set(f.id, {
          end: () => {
            log.push(`end ${f.id}`);
            open.delete(f.id);
            resolve();
          },
          fail: (e) => {
            open.delete(f.id);
            reject(e);
          },
        });
      }),
    turn: () =>
      new Promise<void>((resolve) => {
        log.push('turn');
        turns.push(resolve);
      }),
    frame: () =>
      new Promise<void>((resolve) => {
        log.push('frame');
        frames.push(resolve);
      }),
    onBegin: (f, stage, index, of) => log.push(`${stage} ${index + 1} of ${of}: ${f.id}`),
  });
  /** Let every promise job that is due run. */
  const settle = async (): Promise<void> => {
    for (let i = 0; i < 20; i++) await Promise.resolve();
  };
  return { log, open, turns, frames, staged, settle };
}

describe('the staged start of the render features', () => {
  it('side by side: every start of the first stage is begun before any is over, in the registration order, each in a turn of its own', async () => {
    const r = rig(true);
    await r.settle();
    expect(r.log).toEqual(['first 1 of 4: terrain', 'begin terrain (first)', 'turn']);
    // Each turn lets the next start begin; none has ended.
    for (let i = 0; i < 3; i++) {
      r.turns.shift()!();
      await r.settle();
    }
    expect(r.log.filter((l) => l.startsWith('begin'))).toEqual(['begin terrain (first)', 'begin ocean (first)', 'begin sky (first)', 'begin atmosphere (first)']);
    expect(r.log.filter((l) => l === 'turn')).toHaveLength(3);
    expect([...r.open.keys()]).toEqual(['terrain', 'ocean', 'sky', 'atmosphere']);
    expect(r.staged.starting()).toEqual(FEATURES.map((f) => f.id));

    // They end in any order; `first` resolves with the last.
    let firstOver = false;
    void r.staged.first.then(() => (firstOver = true));
    for (const id of ['sky', 'atmosphere', 'ocean']) {
      r.open.get(id)!.end();
      await r.settle();
      expect(firstOver).toBe(false);
    }
    expect(r.staged.started('ocean')).toBe(true);
    expect(r.staged.started('terrain')).toBe(false);
    r.open.get('terrain')!.end();
    await r.settle();
    expect(firstOver).toBe(true);
    // Nothing of the second stage has begun: nobody called `behind()`.
    expect(r.log.some((l) => l.includes('(behind)'))).toBe(false);
    expect(r.staged.starting()).toEqual(['vessels', 'site', 'vfx', 'cockpit', 'map']);
    expect(r.staged.complete).toBe(false);
  });

  it('behind the first frame: one start at a time, a frame between two, in the registration order', async () => {
    const r = rig(true);
    await r.settle();
    while (r.turns.length > 0) {
      r.turns.shift()!();
      await r.settle();
    }
    for (const id of ['terrain', 'ocean', 'sky', 'atmosphere']) r.open.get(id)!.end();
    await r.staged.first;
    r.log.length = 0;

    let over = false;
    const behind = r.staged.behind();
    void behind.then(() => (over = true));
    expect(r.staged.behind()).toBe(behind);
    await r.settle();
    // It waits for a frame before the first start, and no start begins without one.
    expect(r.log).toEqual(['frame']);
    for (const id of ['vessels', 'site', 'vfx', 'cockpit', 'map']) {
      r.frames.shift()!();
      await r.settle();
      expect([...r.open.keys()]).toEqual([id]);
      // A frame that comes while the start is under way begins nothing.
      expect(r.frames).toHaveLength(0);
      r.open.get(id)!.end();
      await r.settle();
    }
    expect(over).toBe(true);
    expect(r.staged.complete).toBe(true);
    expect(r.staged.starting()).toEqual([]);
    expect(r.log).toEqual([
      'frame',
      'behind 1 of 5: vessels',
      'begin vessels (behind)',
      'end vessels',
      'frame',
      'behind 2 of 5: site',
      'begin site (behind)',
      'end site',
      'frame',
      'behind 3 of 5: vfx',
      'begin vfx (behind)',
      'end vfx',
      'frame',
      'behind 4 of 5: cockpit',
      'begin cockpit (behind)',
      'end cockpit',
      'frame',
      'behind 5 of 5: map',
      'begin map (behind)',
      'end map',
    ]);
  });

  it('one after the other (the direct path): a start begins when the one before it is over, and no turn is asked for', async () => {
    const r = rig(false);
    await r.settle();
    expect([...r.open.keys()]).toEqual(['terrain']);
    r.open.get('terrain')!.end();
    await r.settle();
    expect([...r.open.keys()]).toEqual(['ocean']);
    for (const id of ['ocean', 'sky', 'atmosphere']) {
      r.open.get(id)!.end();
      await r.settle();
    }
    await r.staged.first;
    expect(r.log.filter((l) => l === 'turn')).toEqual([]);
    expect(r.log.filter((l) => l.startsWith('begin') || l.startsWith('end'))).toEqual(['begin terrain (first)', 'end terrain', 'begin ocean (first)', 'end ocean', 'begin sky (first)', 'end sky', 'begin atmosphere (first)', 'end atmosphere']);
  });

  it('a start that fails: the first stage rejects with its word; behind the first frame no later start is begun', async () => {
    const a = rig(true);
    await a.settle();
    while (a.turns.length > 0) {
      a.turns.shift()!();
      await a.settle();
    }
    a.open.get('ocean')!.fail(new Error('ocean: no device'));
    for (const id of ['terrain', 'sky', 'atmosphere']) a.open.get(id)!.end();
    await expect(a.staged.first).rejects.toThrow('ocean: no device');
    expect(a.staged.started('ocean')).toBe(false);

    const b = rig(false);
    await b.settle();
    for (const id of ['terrain', 'ocean', 'sky', 'atmosphere']) {
      b.open.get(id)!.end();
      await b.settle();
    }
    const behind = b.staged.behind();
    await b.settle();
    b.frames.shift()!();
    await b.settle();
    b.open.get('vessels')!.fail(new Error('vessels: no worker'));
    await expect(behind).rejects.toThrow('vessels: no worker');
    await b.settle();
    expect(b.log.some((l) => l.startsWith('begin site'))).toBe(false);
    expect(b.staged.starting()).toEqual(['vessels', 'site', 'vfx', 'cockpit', 'map']);
  });

  it('a page with nothing behind the first frame: `behind()` resolves at once and asks for no frame', async () => {
    const log: string[] = [];
    const staged = stageStarts({
      features: [{ id: 'a' }, { id: 'b' }],
      isFirst: () => true,
      sideBySide: false,
      start: async (f) => void log.push(f.id),
      turn: async () => void log.push('turn'),
      frame: async () => void log.push('frame'),
    });
    await staged.first;
    await staged.behind();
    expect(log).toEqual(['a', 'b']);
    expect(staged.complete).toBe(true);
  });
});
