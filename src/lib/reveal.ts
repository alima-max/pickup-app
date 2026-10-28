/**
 * Timing for the product image reveal (Figma spec "Product image reveal —
 * motion & shader handoff", node 15:74). Seconds from playback start.
 */

export type RevealState = {
  opacity: number;
  /** Pattern refraction "Strength" in UI units (−22 → 0). */
  amount: number;
  /** Pattern refraction "Dispersion" in UI units (4 → 0). */
  dispersion: number;
};

/** The reveal is clean from here on; the rest of the 2s Figma timeline holds. */
export const REVEAL_DURATION = 1.15;

const clamp01 = (x: number) => Math.max(0, Math.min(1, x));

const bezier = (t: number, p1: number, p2: number) =>
  3 * (1 - t) * (1 - t) * t * p1 + 3 * (1 - t) * t * t * p2 + t * t * t;

/** cubic-bezier(0, 0, 0.58, 1): solve X for normalized time, then evaluate Y. */
export function easeOut(x: number) {
  x = clamp01(x);
  if (x === 0 || x === 1) return x;
  let lo = 0;
  let hi = 1;
  for (let i = 0; i < 24; i++) {
    const mid = (lo + hi) / 2;
    if (bezier(mid, 0, 0.58) < x) lo = mid;
    else hi = mid;
  }
  return bezier((lo + hi) / 2, 0, 1);
}

export function sampleReveal(t: number): RevealState {
  t = Math.max(0, t);
  return {
    opacity: easeOut(t / 0.24),
    amount: -22 * (1 - easeOut((t - 0.12) / 1.03)),
    dispersion: 4 * (1 - easeOut((t - 0.12) / 0.88)),
  };
}

export function prefersReducedMotion() {
  return (
    typeof window !== "undefined" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

/**
 * Drives `draw` from elapsed real time until the reveal settles, then swaps
 * to the clean image and disposes the renderer in the same task. Reduced
 * motion, a hidden tab, or a draw error end it early. Returns a cancel
 * function for unmount, source change or GPU device loss.
 */
export function playReveal({
  draw,
  showCleanImage,
  dispose,
}: {
  draw: (state: RevealState) => void;
  showCleanImage: () => void;
  dispose: () => void;
}) {
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  let raf = 0;
  let start: number | undefined;
  let stopped = false;

  function finish() {
    if (stopped) return;
    stopped = true;
    cancelAnimationFrame(raf);
    reduced.removeEventListener("change", onReduced);
    document.removeEventListener("visibilitychange", onVisibility);
    try {
      showCleanImage();
    } finally {
      dispose();
    }
  }
  function onReduced() {
    if (reduced.matches) finish();
  }
  function onVisibility() {
    if (document.hidden) finish();
  }
  function frame(now: number) {
    if (stopped) return;
    if (start === undefined) start = now;
    const t = (now - start) / 1000;
    try {
      // Exact final zeros remove displacement; the shader has no early exit.
      draw(sampleReveal(Math.min(t, REVEAL_DURATION)));
    } catch {
      finish();
      return;
    }
    if (t >= REVEAL_DURATION) finish();
    else raf = requestAnimationFrame(frame);
  }

  reduced.addEventListener("change", onReduced);
  document.addEventListener("visibilitychange", onVisibility);
  if (reduced.matches || document.hidden) finish();
  else raf = requestAnimationFrame(frame);
  return finish;
}
