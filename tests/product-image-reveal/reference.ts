// Independent CPU oracle for selected WGSL math, including linear edge sampling.
export function referencePixel(data: Uint8ClampedArray, w: number, h: number, x: number, y: number, amount: number, dispersion: number, alphaEtaOffset = 0) {
  const c = Math.cos(-Math.PI / 4), s = Math.sin(-Math.PI / 4);
  const height = (px: number, py: number) => {
    const p = (c * (px - w / 2) - s * (py - h / 2)) / (20 + 8.15999984741211 / 100 * 980);
    const value = Math.sin((p - Math.floor(p)) * Math.PI) ** 0.7;
    return value * value ** 0.001;
  };
  const sample = (px: number, py: number, channel: number) => {
    if (px < 0 || py < 0 || px > w || py > h) return 0;
    const tx = px - 0.5, ty = py - 0.5;
    const ix = Math.floor(tx), iy = Math.floor(ty);
    const fx = tx - ix, fy = ty - iy;
    const at = (a: number, b: number) => data[(Math.max(0, Math.min(h - 1, b)) * w + Math.max(0, Math.min(w - 1, a))) * 4 + channel];
    return (at(ix, iy) * (1 - fx) + at(ix + 1, iy) * fx) * (1 - fy) + (at(ix, iy + 1) * (1 - fx) + at(ix + 1, iy + 1) * fx) * fy;
  };
  const result = [0, 0, 0, 0];
  for (let i = 0; i < 6; i++) for (let j = 0; j < 6; j++) {
    const px = x + i / 6 - 5 / 12, py = y + j / 6 - 5 / 12;
    const z = height(px, py);
    const nx = z - height(px + 0.125, py), ny = z - height(px, py + 0.125);
    const length = Math.hypot(nx, ny, 0.0125);
    const normal = [nx / length, ny / length, 0.0125 / length];
    for (let channel = 0; channel < 4; channel++) {
      const eta = 1.333 + (channel === 0 ? dispersion : channel === 2 ? -dispersion : channel === 3 ? alphaEtaOffset : 0);
      const dot = -normal[2];
      const k = 1 - eta * eta * (1 - dot * dot);
      const factor = k < 0 ? 0 : -(eta * dot + Math.sqrt(k));
      result[channel] += sample(x + factor * normal[0] * amount, y + factor * normal[1] * amount, channel) / 36;
    }
  }
  return result;
}
