// @ts-nocheck -- drawing code full of loose number lists; types would double its length without catching a mistake.
/** The snow under the table, and what stands in the wide gaps when only four play. */
import { M, PI, rng, smooth, TAU } from '../math';
import { brushArc, canvas } from './brush';
import { blade, bx, drift, DRY, flow, heap, mt, post, ROPE, SNOW, WET } from './tools';
import { pad } from './trees';

/** Quiet things for the wide gaps between four boards: where each stands in its gap (sideways, outward). */
const GARDEN = [[[-0.42, 3.05], [0.2, 2.72], [0.36, 3.22]], [[0, 2.95]], [[0, 2.95]], [[0, 2.9]]];
/** Side of the square the picture covers, in world units. */
export const groundSize = (L) => 14 + 2 * L.o;
/** The snow in the middle, as a picture: swept rings, raked gaps, the way each player came. */
export function groundPicture(L) {
  const n = 2048, S = groundSize(L), px = n / S, P = (x, z) => [(x / S + 0.5) * n, (z / S + 0.5) * n];
  return canvas(n, n, (c) => {
    c.fillStyle = '#ffffff'; c.fillRect(0, 0, n, n);
    const R = rng(77);
    const soft = (x, y, r, rgb, a) => { const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, `rgba(${rgb},${a})`); g.addColorStop(0.7, `rgba(${rgb},${a * 0.8})`); g.addColorStop(1, `rgba(${rgb},0)`); c.fillStyle = g; c.fillRect(x - r, y - r, 2 * r, 2 * r); };
    for (let k = 0; k < 46; k++) { const a = R() * TAU, d = 1.2 + R() * (4.2 + L.o); soft(...P(Math.cos(a) * d, Math.sin(a) * d), (0.4 + R() * 1.1) * px, '70,82,104', 0.045 + 0.05 * R()); }
    // swept lines round the middle, as a broom leaves them
    for (const [r, s] of [[1.75, 3], [2.02, 8], [3.5 + L.o, 12]]) brushArc(c, n / 2, n / 2, r * px, 0.17 * px, '88,98,118', s, s + 5.6, s, { hairs: 16, dry: 0.95, wob: 0.004, op: 0.22 });
    if (L.o) brushArc(c, n / 2, n / 2, (2.5 + (L.o - 1.42) * 0.8) * px, 0.62 * px, '44,50,66', 0.9, 6.9, 5, { hairs: 80, dry: 0.75, wob: 0.012, op: 0.62 }); // a great circle brushed in the snow
    if (L.n < 6) for (let i = 0; i < L.n; i++) { // wide gaps between the boards are raked like a garden
      const a = L.angle(i + 0.5), w = PI / L.n - L.half - 0.05;
      for (let k = 0; k < 9; k++) { c.strokeStyle = `rgba(78,88,110,${0.34 - 0.012 * k})`; c.lineWidth = 0.026 * px; c.beginPath(); for (let q = 0; q <= 40; q++) { const b = a - w + (2 * w * q) / 40, rr = 2.3 + k * 0.125 + 0.03 * Math.sin(b * 9 + k * 0.4), [x, y] = P(Math.sin(b) * rr, Math.cos(b) * rr); q ? c.lineTo(x, y) : c.moveTo(x, y); } c.stroke(); }
      if (L.n === 4) for (const [dx, dr] of GARDEN[i]) for (let k = 1; k < 4; k++) { const [x, y] = P(Math.sin(a) * dr + Math.cos(a) * dx, Math.cos(a) * dr - Math.sin(a) * dx); c.strokeStyle = 'rgba(255,255,255,.9)'; c.lineWidth = 0.11 * px; c.beginPath(); c.arc(x, y, (0.16 + k * 0.115) * px, 0, 7); c.stroke(); c.strokeStyle = 'rgba(78,88,110,.36)'; c.lineWidth = 0.026 * px; c.beginPath(); c.arc(x, y, (0.16 + k * 0.115) * px, 0, 7); c.stroke(); }
    }
    // the way each player came
    for (let i = 0; i < L.n; i++) for (let k = 0; k < 9; k++) {
      const d = 4.35 + L.o + k * 0.33, a = L.angle(i) + 0.05 * Math.sin(k * 0.5 + i) + 0.012 * k * (i % 2 ? 1 : -1), side = k % 2 ? 0.085 : -0.085;
      const [x, y] = P(Math.sin(a) * d + Math.cos(a) * side, Math.cos(a) * d - Math.sin(a) * side);
      c.save(); c.translate(x, y); c.rotate(-a);
      c.fillStyle = 'rgba(52,60,80,.55)'; c.beginPath(); c.ellipse(0, 0, 0.055 * px, 0.115 * px, 0, 0, 7); c.fill();
      c.fillStyle = 'rgba(255,255,255,.9)'; c.beginPath(); c.ellipse(0.02 * px, 0.03 * px, 0.035 * px, 0.08 * px, 0, 0, 7); c.fill();
      c.restore();
    }
    // back to plain snow before the picture ends
    const e = c.createRadialGradient(n / 2, n / 2, n * 0.43, n / 2, n / 2, n * 0.5);
    e.addColorStop(0, 'rgba(255,255,255,0)'); e.addColorStop(1, '#ffffff'); c.fillStyle = e; c.fillRect(0, 0, n, n);
  });
}
/** Snow out to the horizon. */
export function ground(g, L) {
  g.tex(null).set(SNOW, [0.95, 0, 0, 2]).surf((u, v) => {
    const a = u * TAU, r = 48 * v ** 2.1, x = Math.sin(a) * r, z = Math.cos(a) * r;
    return [x, drift(x, z, L.o), z];
  }, 150, 90, { closeU: true });
}
export function gardens(g, L) {
  const place = (i, f) => g.at(M.ry(L.angle(i + 0.5)), () => f(GARDEN[i]));
  place(0, (at) => at.forEach(([x, z], k) => { mt(g, ['#6d727d', '#4c505a', '#868c97'][k], 'stone', 0.3, 1.3).at([M.t(x, 0.05, z), M.ry(k * 2)], () => g.blob([0.2, 0.13, 0.1][k], 0.3, k + 41, { det: 3, sy: [1.25, 0.8, 0.7][k], freq: 1.1, flat: true })); heap(g, x - 0.01, z, [0.14, 0.1, 0.08][k], [0.12, 0.09, 0.07][k], 0.05, k + 5, [0.25, 0.12, 0.09][k]); }));
  // a stone basin under a bamboo spout, its water black ice; a ladle across it
  place(1, ([[x, z]]) => g.at([M.t(x, 0, z), M.ry(2.4)], () => {
    mt(g, '#7c828d', 'stone', 0.4, 1.3).lathe([[0, 0], [0.3, 0, 1], [0.34, 0.1], [0.32, 0.27], [0.27, 0.3, 1], [0.22, 0.25], [0, 0.22]], 22, { wob: (a) => 1 + 0.05 * Math.sin(a * 3 + 1) + 0.03 * Math.sin(a * 7) });
    mt(g, '#0d0f13', null).at(M.t(0, 0.255, 0), () => g.cyl(0.225, 0.008, 22, 0.002)); mt(g, '#c9ced8', null); for (const a of [0.4, 1.3, 2.9]) blade(g, [Math.cos(a) * 0.05, 0.266, Math.sin(a) * 0.05], [Math.cos(a) * 0.19, 0.266, Math.sin(a) * 0.17], 0.006);
    mt(g, '#8d929b', 'bamboo', 0.25).tube([[0.1, 0, -0.5], [0.1, 0.35, -0.5], [0.1, 0.72, -0.5]], 0.045, 10).tube([[0.1, 0.6, -0.56], [0.06, 0.55, -0.34], [0.03, 0.48, -0.1]], 0.03, 9); mt(g, ROPE, 'rope', 0.06); for (const y of [0.52, 0.55, 0.66]) post(g, 0.1, y, -0.5, 0.052, 0.025, 10);
    mt(g, '#aeb3bc', 'bamboo', 0.25).tube([[-0.34, 0.325, 0.16], [0, 0.32, 0.08], [0.3, 0.325, 0.0]], 0.012, 6).at([M.t(0.34, 0.29, -0.01), M.rz(0.3)], () => g.lathe([[0.03, 0], [0.05, 0.005], [0.055, 0.07], [0.046, 0.07], [0.042, 0.012]], 14));
    heap(g, 0.1, -0.5, 0.06, 0.06, 0.05, 3, 0.71); heap(g, -0.2, 0.12, 0.14, 0.1, 0.05, 4, 0.27); heap(g, 0, 0.1, 0.45, 0.4, 0.08, 6);
    for (const [a, b, q, k] of [[-0.42, -0.2, 0.13, 1], [0.44, 0.1, 0.1, 2], [-0.3, 0.4, 0.09, 3]]) { mt(g, '#5d626c', 'stone', 0.3, 1.2).at(M.t(a, 0.02, b), () => g.blob(q, 0.25, k + 60, { det: 2, sy: 0.6, flat: true })); heap(g, a, b, q * 0.75, q * 0.7, 0.04, k + 9, q * 0.45); }
  }));
  // a dwarf pine in a tray, on a low stand
  place(2, ([[x, z]]) => g.at([M.t(x, 0, z), M.ry(-2.4)], () => {
    mt(g, '#26282f', 'wood', 0.3, 1, [0.6, 0, 0, 0.15]); bx(g, 0, 0.13, 0, 0.74, 0.04, 0.46); for (const a of [-1, 1]) for (const b of [-1, 1]) g.tube([[a * 0.31, 0, b * 0.18], [a * 0.34, 0.07, b * 0.2], [a * 0.31, 0.14, b * 0.17]], 0.022, 7);
    mt(g, '#6a6f7b', 'tile', 0.3); bx(g, 0, 0.17, 0, 0.56, 0.1, 0.32, 0.02, 2); mt(g, SNOW, 'snow', 0.3, 0.8); g.at([M.t(0, 0.265, 0), M.s(0.26, 0.03, 0.145)], () => g.blob(1, 0.2, 5, { det: 2 }));
    mt(g, '#474b54', 'bark', 0.16, 1.3).tube(flow([[-0.1, 0.24, 0], [-0.03, 0.36, 0.02], [0.08, 0.44, 0.02], [0.04, 0.55, 0], [-0.06, 0.63, 0], [-0.02, 0.74, 0]]), (t) => 0.05 * (1 - t) ** 0.7 + 0.012, 9).tube([[0.06, 0.45, 0.02], [0.2, 0.5, 0.05], [0.33, 0.47, 0.07]], (t) => 0.024 * (1 - t * 0.6), 7).tube([[-0.04, 0.61, 0], [-0.18, 0.64, 0.02], [-0.28, 0.61, 0.03]], (t) => 0.02 * (1 - t * 0.6), 7);
    for (const [a, b, c, q, k] of [[0.33, 0.51, 0.07, 0.62, 1], [-0.27, 0.65, 0.03, 0.55, 2], [0.0, 0.78, 0, 0.66, 3], [0.12, 0.62, -0.08, 0.45, 4]]) g.at([M.t(a, b, c), M.s(0.3)], () => pad(g, 0, 0, 0, q, k + 80));
    heap(g, 0, 0.1, 0.55, 0.36, 0.07, 8);
  }));
  // an iron brazier with a kettle; the coals have gone grey
  place(3, ([[x, z]]) => g.at([M.t(x, 0, z), M.ry(0.7)], () => {
    mt(g, '#3c4049', 'metal', 0.3, 1.2, WET).lathe([[0.1, 0.08], [0.25, 0.12], [0.31, 0.24], [0.33, 0.34, 1], [0.36, 0.35, 1], [0.36, 0.385, 1], [0.29, 0.385, 1], [0.27, 0.3], [0, 0.3]], 26); for (let k = 0; k < 3; k++) { const a = (k / 3) * TAU; g.tube([[Math.cos(a) * 0.2, 0.14, Math.sin(a) * 0.2], [Math.cos(a) * 0.29, 0.08, Math.sin(a) * 0.29], [Math.cos(a) * 0.26, -0.02, Math.sin(a) * 0.26]], (t) => 0.04 - 0.012 * t, 8); }
    mt(g, '#8f949e', 'snow', 0.2).at([M.t(0, 0.3, 0), M.s(0.26, 0.05, 0.26)], () => g.blob(1, 0.3, 4, { det: 2 })); mt(g, '#1b1c21', 'bark', 0.1); for (let k = 0; k < 7; k++) g.at([M.t(Math.cos(k * 2.1) * 0.13, 0.335, Math.sin(k * 2.1) * 0.13), M.ry(k), M.rx(PI / 2 - 0.2)], () => g.cyl(0.026, 0.12, 7));
    mt(g, '#22242a', 'metal', 0.2, 1.3, WET).at(M.t(0, 0.39, 0), () => { g.lathe([[0.08, 0], [0.17, 0.04], [0.19, 0.12], [0.13, 0.21], [0.07, 0.23, 1], [0.075, 0.245], [0.02, 0.26], [0.022, 0.285], [0, 0.288]], 24); for (let k = 0; k < 26; k++) g.at([M.ry((k / 26) * TAU), M.t(0.188, 0.115 + 0.025 * (k % 2), 0)], () => g.ball(0.009, 0.009, 0.009, 6)); g.tube([[0.16, 0.11, 0], [0.23, 0.15, 0], [0.26, 0.21, 0]], (t) => 0.032 - 0.014 * t, 8); g.tube([[0, 0.19, -0.12], [0, 0.34, -0.12], [0, 0.4, 0], [0, 0.34, 0.12], [0, 0.19, 0.12]], 0.011, 7); });
    mt(g, '#8d929c', 'metal', 0.2, 1, WET); for (const d of [-0.012, 0.018]) g.at([M.t(0.4 + d, 0.02, 0.22), M.rx(PI / 2 - 0.05), M.rz(d * 6)], () => g.cyl(0.008, 0.46, 6)); // fire tongs
    heap(g, 0, 0, 0.42, 0.4, 0.06, 11); heap(g, -0.25, 0.12, 0.09, 0.07, 0.035, 12, 0.375);
  }));
}
