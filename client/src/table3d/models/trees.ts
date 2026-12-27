// @ts-nocheck -- drawing code full of loose number lists; types would double its length without catching a mistake.
/** Trees round the table: the old pine, the plum in bud, bamboo bowed by snow, dry grass. */
import { lod } from '../geo';
import { M, mixc, PI, rng, TAU, vnoise } from '../math';
import { blade, DRY, drift, flow, heap, icicles, mt, RED, ridgeSnow, ROPE, SNOW, TIMBER, WIND, post } from './tools';

/** Dry winter grass, brushed upward, bowed by the wind. */
export function grass(g, x, z, h, n, seed, spread = 0.4) {
  const R = rng(seed);
  mt(g, '#1b1c21', null);
  for (let k = 0; k < n; k++) {
    const a = R() * TAU, d = R() * spread, b = [x + Math.cos(a) * d, -0.05, z + Math.sin(a) * d], l = h * (0.5 + 0.6 * R()), o = 0.08 + R() ** 2 * 0.5;
    const m = [b[0] + WIND[0] * l * o * 0.35 + (R() - 0.5) * 0.2, l * 0.65, b[2] + (R() - 0.5) * 0.3], t = [m[0] + WIND[0] * l * o * 0.7, l * (0.95 - o * 0.35), m[2] + WIND[2] * l * o * 0.4];
    blade(g, b, m, 0.013); blade(g, m, t, 0.011, 0.05);
    if (R() < 0.3) { g.set('#6d727b'); for (let q = 0; q < 7; q++) blade(g, [t[0] - q * 0.02, t[1] - q * 0.012, t[2]], [t[0] + 0.12 - q * 0.02, t[1] - 0.06 - 0.05 * R(), t[2] + (R() - 0.5) * 0.12], 0.006); g.set('#1b1c21'); }
  }
  heap(g, x, z, spread * 1.25, spread, 0.16, seed);
}

/** One cloud of a trained pine: needles below, a cap of snow above. */
export function pad(g, x, y, z, r, seed) {
  const R = rng(seed);
  g.at([M.t(x, y, z), M.rz((R() - 0.5) * 0.12)], () => {
    mt(g, '#1a1c20', 'brush', 0.3).at(M.s(1, 0.3, 0.82), () => g.blob(r * 0.92, 0.22, seed, { det: 2 }));
    const few = lod() < 1, n = Math.round((70 * r + 24) * (few ? 0.5 : 1));
    g.tex(null);
    for (let k = 0; k < n; k++) {
      const a = (k / n) * TAU + R() * 0.3, q = 0.55 + 0.42 * R(), b = [Math.cos(a) * r * q, -0.03 + (R() - 0.5) * r * 0.2, Math.sin(a) * r * q * 0.82];
      g.set(R() < 0.3 ? '#3c4049' : '#16171b');
      for (let f = 0; f < 6; f++) { const c = a + (f - 2.5) * 0.3, l = 0.13 + 0.09 * R(); blade(g, b, [b[0] + Math.cos(c) * l, b[1] + 0.045 - 0.09 * R(), b[2] + Math.sin(c) * l], few ? 0.011 : 0.0075); }
    }
    mt(g, SNOW, 'snow', 0.6, 0.8);
    for (const [px, pz, s, h, q] of [[0, 0, 0.93, 0.36, 0], [-0.34, 0.1, 0.5, 0.42, 1], [0.36, -0.06, 0.46, 0.38, 2]]) g.at([M.t(px * r, r * 0.13, pz * r), M.s(1, h, 0.8)], () => g.blob(r * s, 0.2, seed + q, { det: 2 }));
  });
}
/** The old pine on the right: a bent trunk, clouds of needles, one long arm over the courtyard on a prop. */
export function pine(g) {
  const T = [[0.1, -0.2, 0], [-0.12, 0.6, 0.05], [-0.55, 1.35, 0.12], [-0.5, 2.0, 0.22], [0.05, 2.6, 0.25], [0.2, 3.2, 0.12], [-0.2, 3.9, 0], [-0.55, 4.5, -0.05], [-0.4, 5.2, -0.15], [-0.05, 5.9, -0.2]];
  const bark = () => mt(g, '#474b54', 'bark', 0.6, 1.3);
  bark().tube(flow(T), (t) => 0.4 * (1 - t) ** 0.8 * (1 + 4 * Math.max(0, 0.12 - t)) + 0.07, 16);
  for (let k = 0; k < 6; k++) { const a = k * 1.05; g.tube([[Math.cos(a) * 0.2, 0.32, Math.sin(a) * 0.2], [Math.cos(a) * 0.5, 0.06, Math.sin(a) * 0.5], [Math.cos(a + 0.2) * 0.95, -0.12, Math.sin(a + 0.2) * 0.95]], (t) => 0.17 * (1 - t) + 0.04, 9); }
  const limb = (P, r, pads) => { const s = flow(P); bark().tube(s, (t) => r * (1 - 0.7 * t), 9); ridgeSnow(g, s.map((p) => [p[0], p[1] + r * 0.72, p[2]]), r * 0.62, Math.abs(P[1][0]) + 2); pads.forEach(([x, y, z, q], k) => pad(g, x, y, z, q, Math.round(Math.abs(P[1][0]) * 40) + 50 + k)); };
  limb([[-0.1, 3.7, 0], [-1.2, 4.35, 0.8], [-2.2, 4.3, 1.75], [-3.2, 4.65, 2.6], [-4.15, 4.75, 3.35]], 0.17, [[-2.5, 4.55, 1.5, 0.6], [-3.2, 4.85, 3.0, 0.72], [-4.35, 4.85, 3.4, 0.72], [-1.3, 4.65, 1.2, 0.55]]);
  icicles(g, -4.7, -3.0, 4.72, 3.2, 9, 0.4, 3);
  mt(g, TIMBER, 'wood', 0.6); post(g, -2.2, -0.1, 1.75, 0.06, 4.25, 9); g.at([M.t(-2.2, 4.12, 1.75), M.ry(0.7)], () => g.box(0.6, 0.1, 0.1, 0.01, 1)); mt(g, ROPE, 'rope', 0.1); for (let k = 0; k < 5; k++) post(g, -2.2, 3.86 + k * 0.045, 1.75, 0.078, 0.042, 10);
  limb([[-0.5, 1.75, 0.1], [-1.2, 2.2, 0.45], [-1.9, 2.15, 0.7]], 0.13, [[-1.45, 2.35, 0.5, 0.55], [-2.05, 2.3, 0.75, 0.55]]);
  limb([[0.05, 2.6, 0.2], [0.9, 3.0, 0.2], [1.8, 3.0, 0.4]], 0.14, [[1.1, 3.2, 0.2, 0.68], [1.9, 3.15, 0.4, 0.7]]);
  limb([[0.2, 3.1, 0], [0.5, 3.6, -1.0], [0.3, 3.7, -1.9]], 0.12, [[0.5, 3.8, -1.0, 0.65], [0.25, 3.9, -1.9, 0.7]]);
  limb([[-0.4, 4.3, 0], [-1.2, 4.9, -0.5], [-2.0, 5.0, -0.9]], 0.1, [[-1.2, 5.05, -0.5, 0.6], [-2.05, 5.12, -0.95, 0.66]]);
  limb([[-0.5, 4.8, 0], [0.4, 5.1, 0.4], [1.1, 5.2, 0.6]], 0.09, [[0.8, 5.3, 0.55, 0.72]]);
  pad(g, -0.1, 6.0, -0.2, 0.85, 71); pad(g, -0.7, 5.6, 0.2, 0.6, 72);
  heap(g, 0, 0.2, 1.2, 1.0, 0.3, 5);
}
/** The bare plum on the left, a few buds already open. */
export function plum(g, x0, z0) {
  const R = rng(21), buds = [];
  const limb = (p, d, len, r, depth) => {
    const n = depth > 2 ? 9 : depth > 0 ? 6 : 4, pts = [p];
    let q = p, v = d;
    for (let k = 0; k < n; k++) {
      v = [v[0] + (R() - 0.5) * 0.62, v[1] + (R() - 0.42) * 0.46, v[2] + (R() - 0.5) * 0.55];
      const l = Math.hypot(...v);
      v = v.map((e) => e / l);
      q = q.map((e, j) => e + (v[j] * len) / n);
      pts.push(q);
    }
    mt(g, depth > 2 ? '#3a3d45' : '#22242a', 'bark', depth > 2 ? 0.45 : 0.25, 1.2).tube(pts, (t) => r * (1 - 0.45 * t) * (depth > 2 ? 1 + 0.3 * (vnoise(t * 8, 2) - 0.4) : 1), depth > 2 ? 14 : depth > 0 ? 7 : 5);
    if (depth > 0 && v[1] < 0.8) ridgeSnow(g, pts.map((e) => [e[0], e[1] + r * 0.66, e[2]]), r * 0.62, len);
    if (depth <= 1) for (let k = 1; k <= n; k++) if (R() < 0.24) buds.push(pts[k]);
    if (!depth) return;
    const kids = depth === 3 ? 4 : 3;
    for (let k = 0; k < kids; k++) limb(pts[Math.min(n, Math.round(n * (0.42 + (0.58 * (k + 0.6)) / kids)))], [v[0] + (R() - 0.5) * 2.2 + 0.2, v[1] * 0.6 + (R() - 0.12) * 0.9, v[2] + (R() - 0.5) * 1.8], len * (0.55 + R() * 0.22), r * 0.5, depth - 1);
  };
  limb([x0, -0.15, z0], [0.35, 1, 0.1], 2.0, 0.3, 4);
  mt(g, '#3a3d45', 'bark', 0.45, 1.2); for (let k = 0; k < 5; k++) { const a = k * 1.3; g.tube([[x0 + Math.cos(a) * 0.14, 0.24, z0 + Math.sin(a) * 0.14], [x0 + Math.cos(a) * 0.4, 0.05, z0 + Math.sin(a) * 0.4], [x0 + Math.cos(a) * 0.75, -0.1, z0 + Math.sin(a) * 0.7]], (t) => 0.13 * (1 - t) + 0.03, 8); }
  mt(g, RED, null, 1, 0, [0.9, 0.05, 0.2, 0]);
  for (const b of buds) { const open = R() < 0.3, s = 0.034 + 0.014 * R(); g.at([M.t(b[0], b[1] + 0.02, b[2]), M.ry(R() * 6), M.rx(R() * 1.2)], () => { if (!open) g.ball(s, s * 1.1, s, 7); else for (let k = 0; k < 5; k++) g.at([M.ry((k * TAU) / 5), M.t(0, 0, 0.045), M.rx(-0.4)], () => g.ball(0.033, 0.01, 0.04, 7)); }); }
  heap(g, x0, z0, 0.9, 0.75, 0.26, 5);
}
/** Bamboo bowed by snow; leaves as a brush sets them, fans of long strokes falling from the end of each twig. */
export function bamboo(g, x, z, h, bend, seed, r = 0.055) {
  const R = rng(seed), y0 = drift(x, z) - 0.2, tone = mixc('#25272d', '#5a5f69', R() * 0.7), n = Math.round(h / 0.55), side = (R() - 0.5) * 0.6;
  const at = (t) => [x + bend * t ** 2.4 * h * 0.42, y0 + h * (t - 0.2 * Math.abs(bend) * t ** 3), z + side * t * t];
  for (let k = 0; k < n; k++) {
    mt(g, tone, 'bamboo', 0.5).tube([at(k / n), at((k + 0.5) / n), at((k + 0.97) / n)], (v) => r * (1 - ((k + v) / n) * 0.6) * (1 + 0.2 * (Math.abs(v - 0.5) * 2) ** 10), 7);
    if (k < n * 0.34) continue;
    const b = at((k + 0.97) / n);
    for (let q = 0; q < (k > n * 0.6 ? 2 : 1); q++) {
      const sd = R() < 0.5 + bend * 0.25 ? 1 : -1, len = (0.3 + R() * 0.7) * (1.25 - (0.6 * k) / n), tip = [b[0] + sd * len, b[1] + 0.26 * len, b[2] + (R() - 0.5) * 0.7], m = (lod() < 1 ? 3 : 5) + Math.floor(R() * 4);
      mt(g, tone, null).tube([b, [(b[0] + tip[0]) / 2, (b[1] + tip[1]) / 2 + 0.06, (b[2] + tip[2]) / 2], tip], 0.01, 4);
      for (let f = 0; f < m; f++) {
        const L = 0.42 + 0.42 * R(), a = 0.4 - (f / m) * 1.8 - R() * 0.25;
        mt(g, R() < 0.6 ? '#1c1e23' : '#4b4f59', 'brush', 0.3, 0.8).at([M.t(tip[0] - sd * R() * 0.15, tip[1], tip[2]), M.ry((sd < 0 ? PI : 0) + (R() - 0.5) * 1.1), M.rz(a)], () => g.surf((u, v) => { const w = 0.115 * Math.sin(PI * (0.08 + 0.92 * u) ** 0.62) * (1 - u * 0.25); return [u * L, (v - 0.5) * w - 0.16 * u * u * L, (Math.abs(v - 0.5) - 0.25) * w * 0.7]; }, 5, 2, { two: true }));
      }
      if (R() < 0.3) mt(g, SNOW, 'snow', 0.4, 0.7).at([M.t(tip[0] - sd * 0.02, tip[1] + 0.045, tip[2]), M.s(0.24, 0.07, 0.12)], () => g.blob(1, 0.3, seed + k, { det: 1 }));
    }
  }
}

