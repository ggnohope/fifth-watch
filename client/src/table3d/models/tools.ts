// @ts-nocheck -- drawing code full of loose number lists; types would double its length without catching a mistake.
/** Small tools that all models are built with. */
import type { Material } from '../geo';
import { fbm, M, PI, rng, smooth, vnoise } from '../math';

export const INK = '#15161a', SNOW = '#f1f3f6', RED = '#dc3216';
/** Greys of the courtyard. */
export const TIMBER = '#6a6f7a', PALE = '#9a9fa9', ROCK = '#9aa0aa', TILE = '#4e535d', STRAW = '#b9bab8', ROPE = '#c6c7c5', IRON = '#5a5e67', LACQ = '#1d1e23';
/** Materials: glossy and matt. */
export const WET: Material = [0.8, 0, 0, 0.1], DRY: Material = [0.95, 0, 0.2, 0];
/** The wind blows across the courtyard, left to right and a little towards you. */
export const WIND = [0.94, 0, 0.34];
/** The wind in the own space of something turned by th. */
export const windAt = (th) => [WIND[0] * Math.cos(th) - WIND[2] * Math.sin(th), 0, WIND[0] * Math.sin(th) + WIND[2] * Math.cos(th)];

/** Height of the snow away from the table; o: how far the ring has grown. */
export const drift = (x, z, o = 0) => {
  const r = Math.hypot(x, z), far = smooth(5.7 + o, 10 + o, r);
  return far * (0.15 + 1.0 * (fbm(x * 0.22 + 3, z * 0.3 + 8) - 0.42) + 0.05 * Math.sin(x * 1.3 + z * 2.1) + 0.05 * Math.abs(Math.sin(x * 0.9 + z * 2.6 + 3 * fbm(x * 0.4, z * 0.4, 2)))) * (z > 4 ? 0.45 : 1) - 0.12 * smooth(30, 46, r);
};
/** A flat heap of snow that softens where something stands in it. */
export const heap = (g, x, z, rx, rz, h, seed, y = -0.01) => g.tex('snow', 0.6, 0.7).set(SNOW, DRY).at([M.t(x, y, z), M.s(rx, h, rz)], () => g.blob(1, 0.24, seed, { det: 2, sy: 1, freq: 1.4 }));
/** Colour, texture and material of everything drawn next. */
export const mt = (g, c, tex, size = 0.6, amt = 1, m = DRY) => g.tex(tex, size, amt).set(c, m);
export const bx = (g, x, y, z, w, h, d, r = 0.012, s = 1) => g.at(M.t(x, y, z), () => g.box(w, h, d, r, s));
export const post = (g, x, y, z, r, h, seg = 12, r2 = r) => g.at(M.t(x, y, z), () => g.cyl(r, h, seg, Math.min(0.012, r * 0.3, h * 0.3), r2));
/** A beam along x from the middle. */
export const beam = (g, x, y, z, w, h, d) => g.at([M.t(x, y, z), M.rz(PI / 2), M.t(0, -w / 2, 0)], () => g.box(h, w, d, 0.014, 1));
/** Two-sided sliver from a to b: needles, grass, straw. */
export function blade(g, a, b, w, bend = 0) {
  const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(d[0], d[2]), s = l > 0.02 ? [-d[2] / l, 0, d[0] / l] : [1, 0, 0], n = [d[0] * 0.3, 0.8, d[2] * 0.3 + 0.4], m = [0, 1, 2].map((k) => (a[k] + b[k]) / 2 + (k === 1 ? bend : 0));
  const v = [[a, w * 0.6], [m, w], [b, w * 0.1]].flatMap(([p, q]) => [-1, 1].map((e) => g.vert([p[0] + s[0] * q * e, p[1], p[2] + s[2] * q * e], n)));
  for (const k of [0, 2]) g.i.push(v[k], v[k + 1], v[k + 2], v[k + 1], v[k + 3], v[k + 2], v[k], v[k + 2], v[k + 1], v[k + 1], v[k + 2], v[k + 3]);
}
/** Snow lying along a line of points: on beams, rails, branches. */
export const ridgeSnow = (g, pts, r, seed = 1) => mt(g, SNOW, 'snow', 0.5, 0.7).tube(pts, (t) => r * (0.72 + 0.5 * vnoise(t * 9 + seed, seed)) * Math.max(0.05, Math.min(1, Math.min(t, 1 - t) * 6 + 0.1)) ** 0.6, 7);
export const snowBar = (g, x0, y, z, x1, r, seed) => ridgeSnow(g, Array.from({ length: 9 }, (_, k) => [x0 + ((x1 - x0) * k) / 8, y, z]), r, seed);
export const icicles = (g, x0, x1, y, z, n, len, seed) => { const R = rng(seed); mt(g, '#dfe4ec', null, 1, 0, WET); for (let k = 0; k < n; k++) { const h = len * (0.3 + R() ** 2); g.at([M.t(x0 + (x1 - x0) * R(), y, z), M.rx(PI)], () => g.lathe([[0.022 + h * 0.03, 0], [0.012 + h * 0.012, h * 0.5], [0.001, h]], 5)); } };
/** A smooth line through points. */
export const flow = (P, k = 5) => {
  const o = [];
  for (let i = 0; i + 1 < P.length; i++) for (let q = 0; q < k; q++) {
    const t = q / k, a = P[Math.max(0, i - 1)], b = P[i], c = P[i + 1], d = P[Math.min(P.length - 1, i + 2)];
    o.push([0, 1, 2].map((e) => 0.5 * (2 * b[e] + (c[e] - a[e]) * t + (2 * a[e] - 5 * b[e] + 4 * c[e] - d[e]) * t * t + (3 * b[e] - a[e] - 3 * c[e] + d[e]) * t ** 3)));
  }
  o.push(P[P.length - 1]);
  return o;
};
