export const REVEAL_SECONDS = 1.15;

// Invert the X coordinate of cubic-bezier(0, 0, .58, 1), not its parameter.
export function revealEase(progress: number): number {
  const x = Math.max(0, Math.min(1, progress));
  let low = 0;
  let high = 1;
  for (let i = 0; i < 32; i++) {
    const t = (low + high) / 2;
    const bx = 1.74 * (1 - t) * t * t + t * t * t;
    if (bx < x) low = t;
    else high = t;
  }
  const t = (low + high) / 2;
  return x === 0 || x === 1 ? x : 3 * (1 - t) * t * t + t * t * t;
}

export function revealAt(seconds: number) {
  return {
    opacity: revealEase(seconds / 0.24),
    amount: -22 * (1 - revealEase((seconds - 0.12) / 1.03)) * 10,
    dispersion: 4 * (1 - revealEase((seconds - 0.12) / 0.88)) / 100 * 0.25,
  };
}

export const REFRACTION = {
  angle: -Math.PI / 4,
  size: 20 + 8.15999984741211 / 100 * 980,
  seamlessness: 0.001,
} as const;
