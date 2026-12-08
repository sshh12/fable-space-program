/**
 * The warm roots' one mechanism (src/core/ui/warmRoots.ts; request shell-menu-14: the shell's `warmAhead` and the
 * HUD's `warm` both use it). A warm root is drawn at 0.001 with nothing findable in it, stays WARM_FRAMES displayed
 * frames, is touched in the frames after the first, and is taken out - at the end, or at once by its disposal.
 * (The unit runs without a DOM: the elements are the few members the module uses.)
 */
import { describe, expect, it } from 'vitest';
import { asWarmRoot, showWarmRoots, WARM_FRAMES, WARM_OPACITY, type WarmState } from '@/core/ui/warmRoots';

class FakeEl {
  attrs = new Map<string, string>();
  style: Record<string, string> = {};
  inert = false;
  kids: FakeEl[] = [];
  parent: FakeEl | null = null;
  constructor(attrs: Record<string, string> = {}, kids: FakeEl[] = []) {
    for (const [k, v] of Object.entries(attrs)) this.attrs.set(k, v);
    for (const k of kids) this.append(k);
  }
  setAttribute(k: string, v: string): void {
    this.attrs.set(k, v);
  }
  removeAttribute(k: string): void {
    this.attrs.delete(k);
  }
  append(e: FakeEl): void {
    e.parent = this;
    this.kids.push(e);
  }
  remove(): void {
    if (this.parent) this.parent.kids = this.parent.kids.filter((k) => k !== this);
    this.parent = null;
  }
  querySelectorAll(sel: string): FakeEl[] {
    if (sel !== '*') throw new Error(sel);
    return this.kids.flatMap((k) => [k, ...k.querySelectorAll('*')]);
  }
}
const asEl = (e: FakeEl): HTMLElement => e as unknown as HTMLElement;

describe('warm roots', () => {
  it('a warm root: drawn at 0.001, contained, inert, hidden from assistive technology, nothing findable in it', () => {
    const inner = new FakeEl({ id: 'x', 'data-testid': 't', tabindex: '-1', class: 'kept' });
    const r = new FakeEl({ id: 'root' }, [new FakeEl({}, [inner])]);
    asWarmRoot(asEl(r));
    expect(r.style).toMatchObject({ opacity: String(WARM_OPACITY), willChange: 'opacity', contain: 'strict', pointerEvents: 'none' });
    expect(r.inert).toBe(true);
    expect(r.attrs.get('aria-hidden')).toBe('true');
    for (const e of [r, inner]) for (const k of ['id', 'data-testid', 'tabindex']) expect(e.attrs.has(k)).toBe(false);
    expect(inner.attrs.get('class')).toBe('kept');
  });

  it(`in for ${WARM_FRAMES} displayed frames, touched in the frames after the first, then out; the state says so`, () => {
    const container = new FakeEl();
    const roots = [new FakeEl(), new FakeEl()];
    const state: WarmState = { state: 'waiting', roots: 0, shownAt: null, removedAt: null };
    const queue: (() => void)[] = [];
    const touched: number[] = [];
    let clock = 100;
    showWarmRoots(asEl(container), roots.map(asEl), state, (n) => touched.push(n), (cb) => queue.push(cb), () => clock);
    expect(container.kids).toHaveLength(2);
    expect(state).toEqual({ state: 'shown', roots: 2, shownAt: 100, removedAt: null });
    let frames = 0;
    while (queue.length > 0) {
      clock += 16;
      frames++;
      queue.shift()!();
      if (frames < WARM_FRAMES) expect(container.kids, `frame ${frames}`).toHaveLength(2);
    }
    expect(frames).toBe(WARM_FRAMES);
    expect(touched).toEqual(Array.from({ length: WARM_FRAMES - 1 }, (_, i) => i + 1));
    expect(container.kids).toHaveLength(0);
    expect(state).toEqual({ state: 'done', roots: 2, shownAt: 100, removedAt: 100 + 16 * WARM_FRAMES });
  });

  it('its disposal takes them out at once, and the frames still asked for do nothing', () => {
    const container = new FakeEl();
    const state: WarmState = { state: 'waiting', roots: 0, shownAt: null, removedAt: null };
    const queue: (() => void)[] = [];
    const touched: number[] = [];
    const end = showWarmRoots(asEl(container), [asEl(new FakeEl())], state, (n) => touched.push(n), (cb) => queue.push(cb), () => 5);
    end();
    expect(container.kids).toHaveLength(0);
    expect(state.state).toBe('done');
    while (queue.length > 0) queue.shift()!();
    expect(touched).toEqual([]);
  });
});
