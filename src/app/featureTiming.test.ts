import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { RenderFeature } from '@/core/contracts/render';
import type { TemporalFeature } from '@/render/core';
import { MEMBERS, rankedOrder, timedFeature } from './featureTiming';

type Contract = RenderFeature & TemporalFeature;

let now = 0;
beforeEach(() => {
  now = 0;
  vi.spyOn(performance, 'now').mockImplementation(() => now);
});
afterEach(() => vi.restoreAllMocks());

/** A feature with every member of the contract; each function notes its call (name, `this`, arguments). */
function fullFeature(calls: { name: string; self: unknown; args: unknown[] }[]): Contract {
  const feature: Record<string, unknown> = {
    id: 'thing',
    order: 7,
    quality: { levels: ['low', 'high'] },
    requires: ['scene.colorCopy'],
    // Not part of the contract: a package's own handle (the terrain's `debug`, the cockpit's `displays`).
    debug: { secret: true },
  };
  for (const [name, how] of Object.entries(MEMBERS)) {
    if (how === 'value') continue;
    feature[name] = function (this: unknown, ...args: unknown[]): unknown {
      calls.push({ name, self: this, args });
      if (how === 'timed') now += 2;
      return name === 'isIdle' ? false : name === 'init' ? Promise.resolve('started') : undefined;
    };
  }
  return feature as unknown as Contract;
}

describe('timedFeature', () => {
  it('exposes exactly the members of the contract that the bare feature has', () => {
    const bare = fullFeature([]);
    const wrapped = timedFeature(bare, () => undefined) as unknown as Record<string, unknown>;
    expect(Object.keys(wrapped).sort()).toEqual(Object.keys(MEMBERS).sort());
    // Nothing of the package's own leaks through the stand-in.
    expect('debug' in wrapped).toBe(false);
    for (const [name, how] of Object.entries(MEMBERS)) {
      expect(typeof wrapped[name], name).toBe(how === 'value' ? typeof (bare as unknown as Record<string, unknown>)[name] : 'function');
    }
  });

  it('leaves out what the bare feature does not have', () => {
    const calls: { name: string; self: unknown; args: unknown[] }[] = [];
    const bare = { id: 'bare', init: () => calls.push({ name: 'init', self: null, args: [] }), drawGBuffer: () => undefined } as unknown as RenderFeature;
    const wrapped = timedFeature(bare, () => undefined) as unknown as Record<string, unknown>;
    expect(Object.keys(wrapped).sort()).toEqual(['drawGBuffer', 'id', 'init']);
    // The core asks `if (f.drawShadow)`, `f.isIdle ? ... : true`, `f.resetTemporal?.()`: all absent as on the bare feature.
    for (const name of Object.keys(MEMBERS)) expect(wrapped[name] === undefined, name).toBe((bare as unknown as Record<string, unknown>)[name] === undefined);
  });

  it('reads the values through, also when the feature changes them', () => {
    const bare = fullFeature([]) as unknown as { id: string; order: number; quality: unknown; requires: unknown };
    const wrapped = timedFeature(bare as unknown as RenderFeature, () => undefined);
    expect(wrapped.id).toBe('thing');
    expect(wrapped.order).toBe(7);
    expect(wrapped.requires).toBe(bare.requires);
    expect(wrapped.quality).toBe(bare.quality);
    bare.order = 9;
    expect(wrapped.order).toBe(9);
  });

  it('forwards every call to the feature itself with its arguments and its result', async () => {
    const calls: { name: string; self: unknown; args: unknown[] }[] = [];
    const bare = fullFeature(calls);
    const wrapped = timedFeature(bare, () => undefined) as Contract;
    const [frame, pass, cascade] = [{ f: 1 }, { p: 2 }, { c: 3 }];
    await expect(wrapped.init({ ctx: true } as never)).resolves.toBe('started');
    expect(wrapped.isIdle!()).toBe(false);
    wrapped.resetTemporal!();
    wrapped.drawShadow!(frame as never, pass as never, cascade as never);
    wrapped.dispose!();
    expect(calls.map((c) => c.name)).toEqual(['init', 'isIdle', 'resetTemporal', 'drawShadow', 'dispose']);
    for (const c of calls) expect(c.self, c.name).toBe(bare);
    expect(calls[0]!.args[0]).toEqual({ ctx: true });
    expect(calls[3]!.args.slice(0, 3)).toEqual([frame, pass, cascade]);
  });

  it('times the frame hooks, and only them, also when a hook throws', () => {
    const sunk: [string, string, number][] = [];
    const bare = fullFeature([]);
    const wrapped = timedFeature(bare, (id, key, ms) => sunk.push([id, key, ms])) as Contract;
    for (const [name, how] of Object.entries(MEMBERS)) if (how !== 'value') (wrapped as unknown as Record<string, (...a: unknown[]) => unknown>)[name]!({}, {}, {});
    const hooks = Object.entries(MEMBERS)
      .filter(([, how]) => how === 'timed')
      .map(([name]) => name);
    expect(sunk.map(([, key]) => key)).toEqual(hooks.map((h) => `thing.${h}`));
    for (const [id, , ms] of sunk) {
      expect(id).toBe('thing');
      expect(ms).toBe(2);
    }
    const failing = timedFeature({ id: 'x', init: () => undefined, prepare: () => { now += 5; throw new Error('boom'); } } as unknown as RenderFeature, (id, key, ms) => sunk.push([id, key, ms]));
    expect(() => failing.prepare!({} as never)).toThrow('boom');
    expect(sunk[sunk.length - 1]).toEqual(['x', 'x.prepare', 5]);
  });
});

describe('when the core takes a start for over (the wrapper\'s `ended`)', () => {
  it('the wrapper\'s init resolves with what the host returns for the feature\'s own start; the start itself is called at once, with the context', async () => {
    const calls: string[] = [];
    let endOwn: () => void = () => undefined;
    const bare = {
      id: 'a',
      init(ctx: unknown) {
        calls.push(`init ${JSON.stringify(ctx)}`);
        return new Promise<void>((resolve) => (endOwn = resolve));
      },
    } as unknown as RenderFeature;
    let release: () => void = () => undefined;
    const gate = new Promise<void>((resolve) => (release = resolve));
    let ownOver = false;
    const wrapped = timedFeature(bare, () => undefined, {
      ended: (own) => {
        void own.then(() => (ownOver = true));
        return Promise.all([own, gate]).then(() => undefined);
      },
    });
    let over = false;
    const started = Promise.resolve(wrapped.init({ c: 1 } as never)).then(() => (over = true));
    expect(calls).toEqual(['init {"c":1}']);
    endOwn();
    for (let i = 0; i < 10; i++) await Promise.resolve();
    // The feature's own start is over; the core is not told before the host's promise resolves.
    expect(ownOver).toBe(true);
    expect(over).toBe(false);
    release();
    await started;
    expect(over).toBe(true);
  });

  it('a start that fails rejects the host\'s `own`, and the wrapper\'s init with what the host makes of it; a synchronous start is a resolved one', async () => {
    const failing = timedFeature({ id: 'x', init: () => Promise.reject(new Error('no device')) } as unknown as RenderFeature, () => undefined, { ended: (own) => own });
    await expect(Promise.resolve(failing.init({} as never))).rejects.toThrow('no device');
    let seen = false;
    const sync = timedFeature({ id: 'y', init: () => undefined } as unknown as RenderFeature, () => undefined, { ended: (own) => own.then(() => void (seen = true)) });
    await sync.init({} as never);
    expect(seen).toBe(true);
    // Without the option the start's own result is the wrapper's, as it was.
    expect(timedFeature({ id: 'z', init: () => 'as it is' } as unknown as RenderFeature, () => undefined).init({} as never)).toBe('as it is');
  });
});

describe('the registration order stated in `order` (rankedOrder)', () => {
  /** The game's features with their own orders, in the page's list order (src/app/features.ts). */
  const LIST: { id: string; order?: number }[] = [
    { id: 'terrain', order: -50 },
    { id: 'vessels', order: 0 },
    { id: 'site', order: 0 },
    { id: 'ocean', order: 1 },
    { id: 'sky', order: 0 },
    { id: 'atmosphere', order: 0 },
    { id: 'vfx' },
    { id: 'cockpit', order: 100 },
    { id: 'map', order: 100 },
  ];
  /** The core's rule (src/render/core/renderer.ts `sortFeatures`): ascending `order`, ties by the number given when the start ended. */
  const coreOrder = (added: { id: string; order?: number }[]): string[] =>
    added
      .map((f, seq) => ({ f, seq }))
      .sort((a, b) => (a.f.order ?? 0) - (b.f.order ?? 0) || a.seq - b.seq)
      .map((x) => x.f.id);
  /** The order of the hooks when the starts were one after the other: the list's order under the core's rule. */
  const sequential = coreOrder(LIST);

  it('one after the other, the ranks change nothing', () => {
    expect(sequential).toEqual(['terrain', 'vessels', 'site', 'sky', 'atmosphere', 'vfx', 'ocean', 'cockpit', 'map']);
    expect(coreOrder(LIST.map((f, rank) => ({ id: f.id, order: rankedOrder(f.order, rank) })))).toEqual(sequential);
  });

  it('whatever order the starts end in, the hooks run in the order of starts one after the other', () => {
    const ranked = LIST.map((f, rank) => ({ id: f.id, order: rankedOrder(f.order, rank) }));
    // The staged start: the title's picture first (ending in any order), the rest behind the first frame.
    const staged = ['atmosphere', 'sky', 'ocean', 'terrain', 'vessels', 'site', 'vfx', 'cockpit', 'map'];
    expect(coreOrder(staged.map((id) => ranked.find((f) => f.id === id)!))).toEqual(sequential);
    // Without the ranks that order of ends puts the sky's and the air's hooks before the craft's.
    expect(coreOrder(staged.map((id) => LIST.find((f) => f.id === id)!))).not.toEqual(sequential);
    // Every rotation and the reverse of the list.
    for (let k = 0; k < ranked.length; k++) expect(coreOrder([...ranked.slice(k), ...ranked.slice(0, k)])).toEqual(sequential);
    expect(coreOrder([...ranked].reverse())).toEqual(sequential);
  });

  it('never moves a feature past one of another order, at any rank', () => {
    expect(rankedOrder(0, 1023)).toBeLessThan(rankedOrder(1, 0));
    expect(rankedOrder(-50, 1023)).toBeLessThan(rankedOrder(-49, 0));
    expect(rankedOrder(undefined, 5)).toBe(5 / 1024);
    // The sum is exact: a rank is a multiple of 2^-10.
    expect(rankedOrder(100, 8) - 100).toBe(8 / 1024);
  });

  it('refuses an order that is not a whole number and a rank outside the list', () => {
    expect(() => rankedOrder(0.5, 0)).toThrow('whole number');
    expect(() => rankedOrder(0, 1024)).toThrow('rank');
    expect(() => rankedOrder(0, -1)).toThrow('rank');
    expect(() => rankedOrder(0, 1.5)).toThrow('rank');
  });

  it('the wrapper states the order it is given, also for a feature that has none; every other member is as without it', () => {
    const bare = { id: 'bare', init: () => undefined, drawGBuffer: () => undefined } as unknown as RenderFeature;
    const wrapped = timedFeature(bare, () => undefined, { order: rankedOrder(undefined, 6) });
    expect(wrapped.order).toBe(6 / 1024);
    expect(Object.keys(wrapped).sort()).toEqual(['drawGBuffer', 'id', 'init', 'order']);
    const full = fullFeature([]);
    expect(timedFeature(full, () => undefined, { order: 7.25 }).order).toBe(7.25);
    expect(timedFeature(full, () => undefined).order).toBe(7);
  });
});
