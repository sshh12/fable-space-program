/**
 * THE CHANGE OF HERO IS A CROSS-FADE OF THE STAGE, NEVER A CUT (the lead's word on request app-integration-41).
 *
 * The menu's stage changes in one frame where something it was waiting for arrives: the turntable's craft (the
 * camera comes from the planet, where it waits while the craft's ground is on its way, to the craft on its pad), a
 * craft swapped on the turntable for another, the ground of a site or a pad. The shell's DOM lies over the canvas
 * and cannot hold the canvas's frames; this host can: while a change is pending, every frame is KEPT once it is
 * drawn (a copy of the canvas, taken in the frame's own task while it is the canvas's current picture, into a 2D
 * canvas laid between the scene and the shell), and in the frame that changed the stage the kept frame - the one
 * before the change - is shown over it and blended away over `seconds` (the compositor's animation of its opacity).
 * The kept frame and the changed one are presented together: the stage is never seen to cut.
 *
 * Nothing is copied while no change is pending (the menu says so: `MenuHost.stageMayChange`), and the overlay is
 * hidden and takes no pointer.
 */

export interface StageFadeStats {
  /** Frames kept (copies of the canvas) and fades begun since the page began. */
  kept: number;
  fades: number;
  /** True while a fade runs. */
  fading: boolean;
}

export interface StageFade {
  /** Keep the frame just drawn; call in the frame's own task, AFTER it is drawn (before, the canvas reads empty). */
  keep(): void;
  /** The frame just drawn changed the stage: the kept frame (the one before it) is laid over it and blended away. False when nothing was kept. */
  begin(): boolean;
  /** No change is pending: what was kept is let go (no copy is made until the next `keep`). */
  idle(): void;
  stats(): StageFadeStats;
  /** The mean luma (0..255) of the frame kept last, sampled small (a test's check that the copy holds the picture); null when none is kept. */
  keptLuma(): number | null;
  dispose(): void;
}

export function createStageFade(canvas: HTMLCanvasElement, opts: { seconds: number }): StageFade {
  const overlay = document.createElement('canvas');
  overlay.setAttribute('aria-hidden', 'true');
  overlay.dataset['stageFade'] = '';
  Object.assign(overlay.style, { position: 'fixed', inset: '0', width: '100vw', height: '100vh', display: 'block', pointerEvents: 'none', opacity: '0', visibility: 'hidden' });
  canvas.insertAdjacentElement('afterend', overlay);
  const ctx = overlay.getContext('2d', { alpha: false });
  if (!ctx) throw new Error('stageFade: the browser gives no 2D context for the stage\'s cross-fade');
  let held = false;
  let animation: Animation | null = null;
  const stats: StageFadeStats = { kept: 0, fades: 0, fading: false };

  return {
    keep() {
      // (A fade under way shows the kept frame: it is not written over until the fade is done.)
      if (stats.fading) return;
      if (overlay.width !== canvas.width || overlay.height !== canvas.height) {
        overlay.width = canvas.width;
        overlay.height = canvas.height;
      }
      ctx.drawImage(canvas, 0, 0, overlay.width, overlay.height);
      held = true;
      stats.kept++;
    },
    begin() {
      if (!held || stats.fading) return false;
      held = false;
      stats.fades++;
      stats.fading = true;
      overlay.style.visibility = 'visible';
      animation?.cancel();
      animation = overlay.animate([{ opacity: 1 }, { opacity: 0 }], { duration: opts.seconds * 1000, easing: 'ease-in-out', fill: 'forwards' });
      animation.finished.then(
        () => {
          stats.fading = false;
          overlay.style.visibility = 'hidden';
        },
        () => {
          stats.fading = false;
          overlay.style.visibility = 'hidden';
        },
      );
      return true;
    },
    idle() {
      held = false;
    },
    stats: () => ({ ...stats }),
    keptLuma() {
      if (!held && !stats.fading) return null;
      const probe = document.createElement('canvas');
      probe.width = 32;
      probe.height = 18;
      const p = probe.getContext('2d', { willReadFrequently: true });
      if (!p) return null;
      p.drawImage(overlay, 0, 0, probe.width, probe.height);
      const d = p.getImageData(0, 0, probe.width, probe.height).data;
      let sum = 0;
      for (let i = 0; i < d.length; i += 4) sum += 0.2126 * d[i]! + 0.7152 * d[i + 1]! + 0.0722 * d[i + 2]!;
      return sum / (d.length / 4);
    },
    dispose() {
      animation?.cancel();
      overlay.remove();
    },
  };
}
