/**
 * WARM ROOTS: DOM RASTERED ONCE BEFORE IT IS NEEDED (the rule of the shell's `warmAhead`, request shell-menu-12,
 * src/shell/shell.ts and src/shell/dom/kit.ts, taken over for the HUD by request flight-ui-12).
 *
 * Chrome's GPU process compiles a raster pipeline (Skia Graphite on D3D11) for each kind of paint the first time a
 * frame rasters it - a rounded box with a picture or a glow in it, a gradient in a rounded box, a layer drawn
 * through a rounded clip - and that frame's raster WAITS for the compile (33 to 77 ms in the mission's `tli:align`,
 * when the HUD first showed its burn panel and its maneuver hold). Chrome rasters what it DRAWS: nothing at an
 * opacity of 0, nor under `hidden` or `display: none`. So a copy of what will be shown later goes into the page
 * beside the live root, drawn at an opacity of WARM_OPACITY (0.001 of any colour moves a channel of the 8-bit frame
 * by at most 0.255 of a level, which rounds away), for WARM_FRAMES displayed frames, and is removed: its pipelines
 * are compiled then, where nothing moves, not when the flight first shows it.
 *
 * WHAT IS SHARED WITH THE SHELL: the rule and its numbers (opacity 0.001 with `will-change: opacity`,
 * `contain: strict`, `pointer-events: none` over the whole subtree, `inert`, `aria-hidden`, no id or test id,
 * three displayed frames counted by requestAnimationFrame, then removed). ADDED FOR THE HUD: `touch`, a change in
 * the later frames that Chrome rasters over what it has drawn (the HUD repaints parts of its tiles in flight - the
 * staging lock's tile, the panels after the key help - and those partial rasters load the tile's content into a
 * multisampled pass: Graphite's "w/ msaa load" pipelines, which a fresh tile never uses; the flight-ui lab's trace
 * of 822ee1cb named 13 of them). The code is not shared: src/shell and
 * src/ui may import only src/core and src/render/core, and the shell's warm-up is inside its own module; this
 * module has no dependency of the HUD's and can move to src/core/ui as it stands (docs/requests/shell-menu-*.md
 * of the flight-view round asks for it).
 */

/** The opacity a warm root is drawn at (the shell's `.sh-warm`). */
export const WARM_OPACITY = 0.001;
/** Displayed frames a warm root stays (the shell's WARM_FRAMES). */
export const WARM_FRAMES = 3;

/** Where a warm-up stands, for a test hook: its state, how many roots, and when (the page's clock, ms) they went in and out. */
export interface WarmState {
  state: 'off' | 'waiting' | 'shown' | 'done';
  roots: number;
  shownAt: number | null;
  removedAt: number | null;
}

/**
 * Make `r` a warm root: drawn at WARM_OPACITY, contained, taking no pointer, inert, hidden from assistive
 * technology, and with no id or test id anywhere in it (no query of the page can meet it).
 */
export function asWarmRoot(r: HTMLElement): HTMLElement {
  for (const e of [r, ...Array.from(r.querySelectorAll<HTMLElement>('*'))]) {
    e.removeAttribute('id');
    e.removeAttribute('data-testid');
    e.removeAttribute('tabindex');
  }
  r.inert = true;
  r.setAttribute('aria-hidden', 'true');
  r.style.opacity = String(WARM_OPACITY);
  r.style.willChange = 'opacity';
  r.style.contain = 'strict';
  r.style.pointerEvents = 'none';
  return r;
}

/**
 * Put `roots` (made warm roots) into `container` for WARM_FRAMES displayed frames, then take them out; `state` is
 * kept up to date. Returns a function that takes them out at once (a disposal before the frames have passed).
 */
export function showWarmRoots(
  container: HTMLElement,
  roots: readonly HTMLElement[],
  state: WarmState,
  /**
   * Called at each displayed frame after the first (n = 1, 2): a change of the roots' own that Chrome rasters over
   * what it has drawn of them (a live page repaints parts of its tiles over their content, with other pipelines -
   * Graphite's "w/ msaa load" passes - than a fresh tile's).
   */
  touch: ((n: number) => void) | null = null,
  raf: (cb: () => void) => void = (cb) => requestAnimationFrame(cb),
): () => void {
  for (const r of roots) container.append(asWarmRoot(r));
  state.state = 'shown';
  state.roots = roots.length;
  state.shownAt = performance.now();
  const end = (): void => {
    if (state.state !== 'shown') return;
    for (const r of roots) r.remove();
    state.state = 'done';
    state.removedAt = performance.now();
  };
  let n = 0;
  const next = (): void => {
    if (state.state !== 'shown') return;
    if (++n < WARM_FRAMES) {
      touch?.(n);
      raf(next);
    } else end();
  };
  raf(next);
  return end;
}
