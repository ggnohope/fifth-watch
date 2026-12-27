/** Dry brush strokes as SVG path data: a bundle of thin hairs that lift off the paper here and there. */

type Point = [number, number];

/** Small seeded random numbers, so a card looks the same every time it is drawn. */
function random(seed: number) {
  let s = seed * 9301 + 49297;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

/** A point on a smooth line through the given ones (Catmull-Rom), u from 0 to 1. */
function along(pts: Point[], u: number): Point {
  const x = Math.min(u, 0.9999) * (pts.length - 1), i = Math.floor(x), f = x - i;
  const at = (k: number) => pts[Math.max(0, Math.min(pts.length - 1, k))];
  const mix = (d: 0 | 1) => {
    const a = at(i - 1)[d], b = at(i)[d], c = at(i + 1)[d], e = at(i + 2)[d];
    return 0.5 * (2 * b + (c - a) * f + (2 * a - 5 * b + 4 * c - e) * f * f + (3 * b - a - 3 * c + e) * f ** 3);
  };
  return [mix(0), mix(1)];
}

/** The hairs of one stroke, to be drawn as thin lines. dry: how often a hair leaves the paper, 0 to 1. */
export function hairs(pts: Point[], width: number, seed: number, dry = 0.35): string {
  const rnd = random(seed), count = Math.max(4, Math.round(width / 2.2)), steps = 22;
  let d = '';
  for (let h = 0; h < count; h++) {
    const side = (h / (count - 1) - 0.5) * width, from = rnd() * 0.1, to = 1 - rnd() * (0.08 + dry * 0.45);
    let down = false;
    for (let k = 0; k <= steps; k++) {
      const u = from + ((to - from) * k) / steps, [x, y] = along(pts, u), [x2, y2] = along(pts, u + 0.02);
      const len = Math.hypot(x2 - x, y2 - y) || 1, swell = side * Math.sin(Math.PI * Math.min(1, u * 1.15 + 0.12)) ** 0.5;
      // Dry patches come late in the stroke, when the brush runs out of ink.
      if (rnd() < dry * u * 0.5) { down = false; continue; }
      d += `${down ? 'L' : 'M'}${(x - ((y2 - y) / len) * swell).toFixed(1)} ${(y + ((x2 - x) / len) * swell).toFixed(1)}`;
      down = true;
    }
  }
  return d;
}
