// @ts-nocheck -- drawing code full of loose number lists; types would double its length without catching a mistake.
/** The players' benches round the middle, their paper lamps, dishes and the trays for the piles. */
import { LAMP } from '../layout';
import { M, mixc, PI, rng } from '../math';
import { bx, DRY, heap, LACQ, mt, WET } from './tools';

/** A flat piece of a ring round the middle, from height y0 to y1. */
function ringPart(g, a0, a1, r0, r1, y0, y1, nu = 6) {
  const at = (a, r, y) => [Math.sin(a) * r, y, Math.cos(a) * r], A = (u) => a0 + (a1 - a0) * u;
  g.surf((u, v) => at(A(u), r0 + (r1 - r0) * v, y1), nu, 3, { two: true });
  for (const r of [r0, r1]) g.surf((u, v) => at(A(u), r, y0 + (y1 - y0) * v), nu, 1, { two: true });
  for (const a of [a0, a1]) g.surf((u, v) => at(a, r0 + (r1 - r0) * u, y0 + (y1 - y0) * v), 3, 1, { two: true });
}
/** A low lacquered bench of seven planks, bound in worn metal. The planks run towards the middle. */
export function board(g, L, i) {
  const half = L.half, n = 7, w = (2 * half) / n, R = rng(i * 13 + 2);
  const sector = (g, a0, a1, r0, r1, ...q) => ringPart(g, a0, a1, r0 + L.o, r1 + L.o, ...q), M4 = M.ry(L.angle(i));
  g.at(M4, () => {
    mt(g, '#0c0d10', null); sector(g, -half, half, 2.25, 3.28, -0.02, 0.05, 18);
    for (let k = 0; k < n; k++) { const c = -half + w * (k + 0.5); g.at(M.ry(c), () => { mt(g, mixc(LACQ, '#3a3d45', 0.55 * R()), 'wood', 0.75, 1.25, [0.6, 0, 0, 0.15]); sector(g, -w / 2 + 0.0022, w / 2 - 0.0022, 2.24, 3.29, 0, 0.069 - R() * 0.004, 4); }); }
    mt(g, '#26282e', 'wood', 0.3, 1, [0.6, 0, 0, 0.15]); sector(g, -half, half, 3.225, 3.3, 0, 0.09, 18); sector(g, -half, half, 2.23, 2.29, 0, 0.09, 18);
    for (const e of [-1, 1]) { // metal corners with three studs
      const a = e * half, b = e * (half - 0.06), lo = Math.min(a, b), hi = Math.max(a, b);
      mt(g, '#b4b9c3', 'metal', 0.25, 1, WET); sector(g, lo, hi, 3.13, 3.31, 0, 0.096, 3); sector(g, e > 0 ? lo + 0.012 : lo, e > 0 ? hi : hi - 0.012, 2.22, 2.36, 0, 0.096, 3);
      for (const [q, r] of [[0.2, 3.27], [0.8, 3.27], [0.2, 3.17]]) g.at(M.t(Math.sin(a + (b - a) * q) * (r + L.o), 0.098, Math.cos(a + (b - a) * q) * (r + L.o)), () => g.ball(0.013, 0.008, 0.013, 6));
    }
    for (let k = 0; k < 9; k++) { const u = R(), out = R() < 0.62, a = -half + 2 * half * u, s = 0.1 + R() * 0.14; g.at([M.ry(a), M.t(0, 0, (out ? 3.36 : 2.2) + L.o)], () => heap(g, 0, 0, s * 2.4, s * 0.7, out ? 0.1 : 0.075, k + i, -0.016)); }
    const [x, z] = LAMP(L, i); // a little snow where its paper lamp stands
    heap(g, x, z + 0.14 + L.o, 0.26, 0.14, 0.09, i + 60);
  });
}
/** A paper lamp for the living; a dead man's has gone out and fallen. */
export function andon(g, hot, seed = 1) {
  mt(g, '#17181c', 'wood', 0.2); bx(g, 0, 0, 0, 0.27, 0.045, 0.27); bx(g, 0, 0.4, 0, 0.27, 0.035, 0.27);
  for (const a of [-1, 1]) for (const b of [-1, 1]) bx(g, a * 0.105, 0.03, b * 0.105, 0.028, 0.39, 0.028);
  for (const a of [-1, 1]) { bx(g, a * 0.106, 0.22, 0, 0.018, 0.018, 0.2); bx(g, 0, 0.22, a * 0.106, 0.2, 0.018, 0.018); }
  g.tube([[-0.09, 0.43, 0], [-0.05, 0.53, 0], [0.05, 0.53, 0], [0.09, 0.43, 0]], 0.009, 5);
  mt(g, hot ? '#fbf6ea' : '#7d828c', 'paper', 0.3, 0.6, hot ? [0.9, 0.36, 0.2, 0] : DRY); bx(g, 0, 0.045, 0, 0.196, 0.35, 0.196, 0.005);
  if (hot) heap(g, 0, 0, 0.14, 0.13, 0.05, seed + 3, 0.43);
}
/** Where a lamp stands in its place's space: upright and lit, or fallen and out. */
export const lampM = (L, i, hot) => { const [x, z] = LAMP(L, i); return hot ? M.chain(L.seatM(i, x, 0, z), M.ry(-0.3)) : M.chain(L.seatM(i, x - 0.05, 0.1, z + 0.05), M.ry(0.7), M.rx(1.42)); };
/** Black dish under a player's Honor. */
export const dish = (g) => mt(g, '#17181c', 'wood', 0.3, 1, WET).cyl(0.3, 0.05, 32, 0.014);
/** A lacquer tray for a pile of cards. */
export function pileTray(g, seed) {
  mt(g, '#1d1e23', 'wood', 0.6, 1.1, [0.6, 0, 0, 0.15]).at(M.t(0, -0.01, 0), () => g.box(0.7, 0.045, 0.95, 0.016));
  mt(g, '#b4b9c3', 'metal', 0.2, 1, WET);
  for (const a of [-1, 1]) for (const b of [-1, 1]) g.at(M.t(a * 0.315, 0.034, b * 0.44), () => g.box(0.07, 0.006, 0.07, 0.002, 1));
  heap(g, 0.2, 0.5, 0.26, 0.09, 0.06, seed);
}
/** Thin sheets, not quite straight: PILE cards high, LEAF each. A smaller pile is the same one pressed flat. */
export const PILE = 33, LEAF = 0.0125;
export function pile(g, w, h) {
  const r = rng(7);
  for (let k = 0; k < PILE; k++) g.tex(null).set(k % 2 ? '#e9e9e6' : '#c4c6ca', WET).at([M.t((r() - 0.5) * 0.025, k * LEAF, (r() - 0.5) * 0.025), M.ry((r() - 0.5) * 0.05)], () => g.box(w, LEAF * 0.86, h, 0.003, 1));
}
