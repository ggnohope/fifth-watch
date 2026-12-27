// @ts-nocheck -- drawing code full of loose number lists; types would double its length without catching a mistake.
/** Everything round the table. Greys only: the sharp blacks stand near, the pale ones far. Fronts face +z. */
import { lod } from '../geo';
import { fbm, M, mixc, PI, TAU, vnoise, rng } from '../math';
import { glyph } from '../glyphs';
import { canvas } from './brush';
import { beam, blade, bx, DRY, heap, icicles, IRON, mt, PALE, post, ROCK, ROPE, SNOW, snowBar, STRAW, TILE, TIMBER, WET } from './tools';
import { bamboo, grass, pine, plum } from './trees';

/**
 * A tiled roof under snow. The ridge runs along x at height H over the eaves; round tiles in courses show below the snow.
 * W: length, D: depth over both slopes, lift: how far the corners curl up.
 */
function roof(g, W, D, H, { lift = 0.2, snow = 0.17, step = 0.25, r = 0.058, bare = 0.13, seed = 1, seg = 7, rows = 13, ends = true, ice = 0 } = {}) {
  if (lod() < 1) { step *= 1.45; r *= 1.32; rows = Math.min(rows, 9); } // phones: fewer, wider rows of tiles
  const P = (x, s, e) => [x, H * (1 - s) ** 1.32 + lift * s * s * Math.abs((2 * x) / W) ** 5, (e * s * D) / 2];
  for (const e of [1, -1]) {
    mt(g, TILE, 'tile', 0.5).surf((u, v) => P((u - 0.5) * W, v, e), 26, 9, { two: true });
    mt(g, '#2c2f36', 'wood', 0.5).surf((u, v) => { const p = P((u - 0.5) * W, 1, e); return [p[0], p[1] - 0.11 * v, p[2] - e * 0.02 * v]; }, 26, 1, { two: true });
    const n = Math.round(W / step);
    for (let k = 0; k <= n; k++) {
      const x = -W / 2 + 0.03 + ((W - 0.06) * k) / n, sh = mixc(TILE, k % 3 ? '#5a5f69' : '#2b2e35', vnoise(k * 1.7, seed));
      mt(g, sh, 'tile', 0.4).tube(Array.from({ length: rows }, (_, q) => { const p = P(x, 0.02 + (0.99 * q) / (rows - 1), e); return [p[0], p[1] + 0.022, p[2]]; }), (v) => r * (0.9 + 0.22 * ((v * rows * 0.75) % 1)), seg);
      const p = P(x, 1, e);
      g.at([M.t(p[0], p[1] + 0.015, p[2] - e * 0.012), M.rx((e * PI) / 2)], () => g.cyl(r * 1.24, 0.035, 9, 0.008));
    }
  }
  if (ends) for (const e of [1, -1]) {
    mt(g, TILE, 'tile', 0.4).at(M.t((e * W) / 2 - e * 0.04, H - 0.05, 0), () => {
      g.at([M.t(0, 0.12, 0), M.rz((-e * PI) / 2)], () => g.cyl(0.15, 0.1, 14));
      g.box(0.13, 0.26, 0.24, 0.03).tube([[0, 0.2, 0], [e * 0.08, 0.36, 0], [e * 0.22, 0.46, 0]], (t) => 0.055 * (1 - t * 0.8), 7);
    });
    mt(g, TIMBER, 'wood', 0.5); // barge boards under the gable edge
    for (const q of [1, -1]) g.surf((u, v) => { const p = P((e * W) / 2 - e * 0.03, u, q); return [p[0], p[1] - 0.03 - 0.17 * v, p[2]]; }, 10, 1, { two: true });
  }
  // The snow: one thick blanket over the ridge, torn along its lower edge.
  mt(g, SNOW, 'snow', 0.8, 0.8).surf((u, v) => {
    const x = (u - 0.5) * W * 0.992, q = (v - 0.5) * 2, e = q < 0 ? -1 : 1, a = Math.abs(q), m = 1 - bare * (0.55 + 0.9 * vnoise(x * 2.1 + seed, e * 3 + 4)) - 0.05 * vnoise(x * 7, seed + e), p = P(x, a * m, e);
    const th = (snow * (1 - a ** 9) * (0.72 + 0.6 * fbm(x * 0.9 + seed, q * 2.2 + 3, 2)) - (a > 0.99 ? 0.03 : 0)) * Math.min(1, (1 - Math.abs((2 * x) / W)) * 26 + 0.12);
    return [p[0], p[1] + 0.05 + th + 0.13 * Math.exp(-((a * D * 1.7) ** 2)), p[2]];
  }, Math.round(W * (ends ? 7 : 3)), ends ? 26 : 10);
  if (ice) for (const e of [1, -1]) icicles(g, -W / 2, W / 2, -0.1, (e * D) / 2, Math.round(W * ice), 0.42, seed + e + 1);
}

/** The long hall at the back. Only the low part (g) throws a shadow, so the courtyard stays white; the rest goes to up. */
function hall(g, up) {
  const W = 12.4, D = 4.4, F = D / 2, fl = 0.78, top = 3.05;
  mt(g, ROCK, 'stone', 0.9).at(M.t(0, -0.4, 0.3), () => g.box(W + 2.6, 0.62, D + 3, 0.04));
  mt(g, '#51555f', 'wood', 0.5); bx(g, 0, 0.22, 0, W, 0.5, D);
  for (let k = 0; k < 44; k++) { mt(g, mixc(TIMBER, k % 2 ? PALE : '#33363d', 0.35 * vnoise(k, 2)), 'wood', 0.5); bx(g, -W / 2 - 0.9 + ((W + 1.8) * (k + 0.5)) / 44, fl - 0.07, F + 0.72, (W + 1.8) / 44 - 0.015, 0.07, 1.62, 0.008); }
  const low = g; g = up;
  mt(g, PALE, 'plaster', 0.9); bx(g, 0, fl, 0, W - 0.1, top - fl + 0.4, D - 0.1, 0.02);
  const bays = 8, bw = W / bays;
  for (let k = 0; k <= bays; k++) for (const z of [F, F + 1.42]) {
    const x = -W / 2 + k * bw, out = z > F;
    mt(g, TIMBER, 'wood', 0.7); post(g, x, out ? 0.22 : fl, z, 0.12, top - (out ? 0.22 : fl), 12);
    if (out) { mt(g, ROCK, 'stone', 0.5); post(g, x, 0.16, z, 0.21, 0.14, 12); }
    mt(g, '#585d67', 'wood', 0.5); // brackets: three stacked arms
    bx(g, x, top, z, 0.3, 0.13, 0.3, 0.02); bx(g, x, top + 0.13, z, 0.74, 0.11, 0.17, 0.02); bx(g, x, top + 0.13, z + 0.12, 0.17, 0.11, 0.62, 0.02);
    for (const e of [-0.3, 0, 0.3]) bx(g, x + e, top + 0.24, z, 0.16, 0.08, 0.17, 0.015);
  }
  mt(g, TIMBER, 'wood', 0.7);
  for (const z of [F, F + 1.42]) { beam(g, 0, top - 0.14, z, W + 1, 0.24, 0.2); beam(g, 0, top + 0.42, z, W + 1.4, 0.2, 0.2); }
  // Sliding doors: paper behind a lattice. One stands a hand's width open.
  for (let k = 0; k < bays; k++) for (let q = 0; q < 2; q++) {
    const x = -W / 2 + (k + 0.25 + q * 0.5) * bw, w = bw / 2 - 0.13, h = 1.72, z = F + 0.03 + q * 0.05, open = k === 3 && q === 1 ? -0.42 : 0;
    if (open) { mt(g, '#07080a', null); bx(g, x + 0.1, fl + 0.05, F - 0.02, w, h, 0.03); }
    g.at(M.t(x + open, fl + 0.05, z), () => {
      mt(g, '#c4c9d1', 'paper', 0.7); bx(g, 0, 0.42, 0, w, h - 0.42, 0.02, 0.004);
      mt(g, '#51555f', 'wood', 0.4); bx(g, 0, 0, 0, w, 0.42, 0.045); for (const e of [-1, 1]) bx(g, (e * w) / 2, 0, 0.012, 0.055, h, 0.055); for (const y of [0, 0.4, h - 0.05]) bx(g, 0, y, 0.012, w, 0.05, 0.055);
      for (let c = 1; c < 4; c++) bx(g, -w / 2 + (w * c) / 4, 0.42, 0.018, 0.018, h - 0.45, 0.022, 0.004);
      for (let c = 1; c < 6; c++) bx(g, 0, 0.42 + ((h - 0.45) * c) / 6, 0.018, w, 0.018, 0.022, 0.004);
    });
  }
  // Rail, steps, paper lanterns that nobody lit, rafters.
  g = low;
  for (const [a, b] of [[-W / 2 - 0.8, -1.25], [1.25, W / 2 + 0.8]]) {
    mt(g, TIMBER, 'wood', 0.5);
    const n = Math.round((b - a) / 0.55);
    for (let k = 0; k <= n; k++) bx(g, a + ((b - a) * k) / n, fl, F + 1.46, k % n ? 0.045 : 0.1, k % n ? 0.46 : 0.6, k % n ? 0.045 : 0.1, 0.008);
    for (const y of [0.24, 0.45]) beam(g, (a + b) / 2, fl + y, F + 1.46, b - a, 0.055, 0.07);
    snowBar(g, a, fl + 0.53, F + 1.46, b, 0.055, a + 9);
  }
  for (let k = 0; k < 4; k++) { mt(g, mixc(TIMBER, PALE, 0.2 * k), 'wood', 0.5); bx(g, 0, 0.05 + 0.17 * k, F + 2.62 - 0.27 * k, 2.4, 0.08, 0.34, 0.01); heap(g, 0.6 - k * 0.4, F + 2.7 - 0.27 * k, 0.75, 0.12, 0.05, k + 2, 0.13 + 0.17 * k); }
  g = up;
  for (const x of [-4.65, -1.55, 1.55, 4.65]) {
    mt(g, '#2b2e35', 'rope', 0.2); post(g, x, top - 0.45, F + 1.42, 0.012, 0.5, 5);
    mt(g, '#aeb3bc', 'paper', 0.5).at(M.t(x, top - 1.02, F + 1.42), () => g.lathe([[0.08, 0], [0.15, 0.06], [0.2, 0.2], [0.2, 0.36], [0.15, 0.5], [0.08, 0.56]], 16));
    mt(g, '#1c1e23', null); post(g, x, top - 1.05, F + 1.42, 0.09, 0.05, 12); post(g, x, top - 0.48, F + 1.42, 0.09, 0.05, 12);
  }
  mt(g, '#585d67', 'wood', 0.4);
  for (let k = 0; k < 62; k++) for (const e of [1, -1]) g.at([M.t(-W / 2 - 0.75 + ((W + 1.5) * k) / 61, top + 0.42, e * 4.12), M.rx(e * 0.3), M.t(0, 0, e * -0.34)], () => g.box(0.075, 0.09, 0.68, 0.01, 1));
  g.at(M.t(0, top + 0.55, 0), () => roof(g, W + 2.2, 8.7, 2.05, { lift: 0.42, snow: 0.22, seed: 4, ice: 2.4, bare: 0.19, r: 0.075, step: 0.3, rows: 11, seg: 6 }));
  mt(g, '#9da2ac', 'plaster', 0.8);
  for (const e of [1, -1]) g.at([M.t((e * (W + 0.3)) / 2, top + 0.45, 0), M.ry(PI / 2)], () => g.prism([[-3.1, 0], [3.1, 0], [1.4, 0.8], [0, 1.75], [-1.4, 0.8]], 0.12));
}
/** The gate under the moon: two thick posts, a tiled cap, one leaf standing open. */
function gate(g) {
  for (const e of [-1, 1]) {
    mt(g, ROCK, 'stone', 0.5); bx(g, e * 1.55, -0.1, 0, 0.62, 0.32, 0.62, 0.04, 2); bx(g, e * 1.55, -0.1, -0.95, 0.42, 0.26, 0.42, 0.04, 2);
    mt(g, '#5c616c', 'wood', 0.8); post(g, e * 1.55, 0.2, 0, 0.2, 3.1, 16, 0.185); bx(g, e * 1.55, 0.14, -0.95, 0.2, 2.6, 0.2);
    for (const y of [0.9, 2.1]) bx(g, e * 1.55, y, -0.48, 0.13, 0.16, 1.1);
    mt(g, IRON, 'metal', 0.3); for (const y of [0.32, 2.5]) post(g, e * 1.55, y, 0, 0.212, 0.1, 16);
  }
  mt(g, '#5c616c', 'wood', 0.8);
  beam(g, 0, 2.88, 0, 4.3, 0.32, 0.34); beam(g, 0, 2.44, 0, 3.2, 0.16, 0.2);
  for (let k = 0; k < 7; k++) bx(g, -1.8 + 0.6 * k, 3.04, 0, 0.13, 0.16, 1.7);
  bx(g, 0, 2.5, 0.2, 0.9, 0.5, 0.07);
  const leaf = (dir) => {
    for (let k = 0; k < 6; k++) { mt(g, mixc('#646974', '#868b95', vnoise(k, dir + 3)), 'wood', 0.7); bx(g, dir * (0.12 + 0.225 * (k + 0.5)), 0.12, 0, 0.215, 2.2, 0.07); }
    mt(g, IRON, 'metal', 0.3); for (const y of [0.45, 1.75]) { g.at(M.t(dir * 0.8, y, 0.035), () => g.box(1.3, 0.1, 0.03, 0.01, 1)); for (let k = 0; k < 6; k++) g.at(M.t(dir * (0.23 + 0.225 * k), y + 0.05, 0.06), () => g.ball(0.032, 0.032, 0.02, 8)); }
  };
  g.at([M.t(-1.42, 0, 0.05), M.ry(-0.12)], () => leaf(1));
  g.at([M.t(1.42, 0, 0.05), M.ry(1.15)], () => leaf(-1));
  g.at(M.t(0, 3.2, 0), () => roof(g, 5.0, 2.5, 0.95, { lift: 0.3, snow: 0.24, seed: 7, ice: 3, bare: 0.15 }));
}
/** A plastered wall with a tiled cap, w long, along x. */
function wall(g, w, seed) {
  mt(g, ROCK, 'stone', 0.7); bx(g, 0, -0.35, 0, w, 0.62, 0.5, 0.03);
  mt(g, '#a4a9b3', 'plaster', 1.1); bx(g, 0, 0.26, 0, w, 1.02, 0.34, 0.01);
  mt(g, '#5c616c', 'wood', 0.6);
  const n = Math.max(1, Math.round(w / 1.9));
  for (let k = 0; k <= n; k++) for (const e of [1, -1]) bx(g, -w / 2 + (w * k) / n, 0.2, e * 0.165, 0.13, 1.1, 0.06);
  for (const e of [1, -1]) beam(g, 0, 1.2, e * 0.17, w, 0.12, 0.07);
  g.at(M.t(0, 1.32, 0), () => roof(g, w, 1.12, 0.34, { lift: 0, snow: 0.2, step: 0.36, r: 0.064, seg: 5, rows: 4, bare: 0.24, seed, ends: false, ice: 0.8 }));
  for (let x = -w / 2 + 0.6; x < w / 2; x += 1.3) heap(g, x, 0.36, 0.9, 0.3, 0.2 + 0.12 * vnoise(x + 50, seed), Math.round(x * 3) + seed + 90, -0.06);
}
function bell(g) {
  mt(g, ROCK, 'stone', 0.7); bx(g, 0, -0.1, 0, 2.5, 0.28, 1.7, 0.05, 2);
  mt(g, TIMBER, 'wood', 0.7);
  for (const e of [-1, 1]) {
    for (const f of [-1, 1]) g.at([M.t(e * 0.98, 0.18, f * 0.58), M.rz(e * 0.075), M.rx(-f * 0.1)], () => g.box(0.17, 2.3, 0.17, 0.02));
    bx(g, e * 0.88, 1.95, 0, 0.12, 0.15, 1.2); bx(g, e * 0.93, 0.62, 0, 0.09, 0.12, 1.15);
  }
  beam(g, 0, 2.2, 0, 2.5, 0.22, 0.22);
  g.at(M.t(0, 2.42, 0), () => roof(g, 2.9, 2.0, 0.72, { lift: 0.22, snow: 0.2, seed: 9, ice: 3, step: 0.22, bare: 0.17 }));
  g.at(M.t(0, 0.86, 0), () => {
    mt(g, '#6d737e', 'metal', 0.5, 1, WET).lathe([[0.36, 0.0], [0.42, 0, 1], [0.425, 0.05], [0.395, 0.09, 1], [0.385, 0.3], [0.375, 0.32, 1], [0.375, 0.37, 1], [0.36, 0.39], [0.35, 0.7], [0.3, 0.9], [0.18, 1.0], [0, 1.03]], 30);
    for (let k = 0; k < 8; k++) g.at([M.ry((k / 8) * TAU), M.t(0, 0.37, 0.36), M.rx(-0.05)], () => g.box(0.03, 0.44, 0.03, 0.006, 1));
    for (let k = 0; k < 24; k++) for (let q = 0; q < 2; q++) g.at([M.ry(((k + 0.5) / 24) * TAU), M.t(0, 0.6 + q * 0.09, 0.355 - q * 0.012)], () => g.ball(0.017, 0.017, 0.02, 6));
    g.tube([[-0.1, 1.0, 0], [-0.07, 1.12, 0], [0, 1.16, 0], [0.07, 1.12, 0], [0.1, 1.0, 0]], 0.03, 7);
  });
  mt(g, TIMBER, 'bark', 0.4).at([M.t(0.1, 1.1, 0.72), M.rx(PI / 2)], () => g.cyl(0.075, 0.95, 12));
  mt(g, ROPE, 'rope', 0.1); for (const z of [0.9, 1.45]) g.tube([[0.1, 1.17, z], [0.06, 2.1, z * 0.55]], 0.014, 5);
  heap(g, 0, 0.9, 1.3, 0.3, 0.16, 3); heap(g, -1.1, 0, 0.4, 0.8, 0.2, 5);
}
function drum(g) {
  mt(g, TIMBER, 'wood', 0.4);
  for (const e of [-1, 1]) for (const a of [-0.62, 0.62]) g.at([M.t(e * 0.34, 0.55, 0), M.rx(a), M.t(0, -0.68, 0)], () => g.box(0.07, 1.25, 0.09, 0.012, 1));
  g.at([M.t(0, 0.98, 0), M.rz(PI / 2), M.t(0, -0.44, 0)], () => {
    mt(g, '#33363d', 'wood', 0.5, 1, WET).lathe([[0.36, 0], [0.4, 0.06], [0.46, 0.44], [0.4, 0.82], [0.36, 0.88]], 28);
    for (const y of [0, 0.88]) { mt(g, '#d3d6db', 'leather', 0.6).at(M.t(0, y - 0.012, 0), () => g.cyl(0.372, 0.024, 28, 0.006)); mt(g, '#1a1b20', null, 1, 0, WET); for (let k = 0; k < 26; k++) g.at([M.ry((k / 26) * TAU), M.t(0.372, y + (y ? -0.05 : 0.05), 0)], () => g.ball(0.016, 0.016, 0.016, 6)); }
  });
  heap(g, 0, 0, 0.36, 0.24, 0.12, 4, 1.4);
  heap(g, 0, 0.35, 0.8, 0.35, 0.14, 8);
}
function well(g) {
  for (let row = 0; row < 3; row++) for (let k = 0; k < 12; k++) { mt(g, mixc(ROCK, '#5d626c', vnoise(k * 3, row + 1)), 'stone', 0.4); g.at([M.ry(((k + row * 0.5) / 12) * TAU), M.t(0, row * 0.2 - 0.06, 0.6)], () => g.box(0.315, 0.195, 0.2, 0.035, 2)); }
  mt(g, '#0b0c0f', null).at(M.t(0, 0.3, 0), () => g.cyl(0.52, 0.02, 20));
  for (let k = 0; k < 9; k++) g.at([M.ry(k * 0.71), M.t(0, 0, 0.6)], () => heap(g, 0, 0, 0.27, 0.13, 0.1, k + 9, 0.53));
  mt(g, TIMBER, 'wood', 0.6); for (const e of [-1, 1]) bx(g, e * 0.72, -0.1, 0, 0.13, 2.05, 0.13);
  beam(g, 0, 1.66, 0, 1.7, 0.12, 0.12);
  mt(g, IRON, 'metal', 0.2).at([M.t(0.1, 1.52, 0), M.rz(PI / 2)], () => g.lathe([[0.03, 0], [0.15, 0, 1], [0.12, 0.05], [0.15, 0.1, 1], [0.03, 0.1]], 18));
  g.at(M.t(0, 1.92, 0), () => roof(g, 2.1, 1.5, 0.5, { lift: 0.12, snow: 0.19, seed: 13, step: 0.2, bare: 0.17, ice: 3 }));
  mt(g, ROPE, 'rope', 0.1).tube([[0.05, 1.62, 0.12], [0.06, 1.1, 0.13], [0.05, 0.82, 0.12]], 0.016, 6).tube([[0.05, 1.62, -0.12], [-0.3, 1.0, -0.4], [-0.62, 0.62, -0.32], [-0.95, 0.1, 0.1], [-0.8, 0.02, 0.45], [-0.5, 0.02, 0.8]], 0.016, 6);
  const bucket = () => {
    for (let k = 0; k < 12; k++) { mt(g, mixc(TIMBER, PALE, vnoise(k, 7)), 'wood', 0.3); g.at([M.ry((k / 12) * TAU), M.t(0, 0, 0.15), M.rx(0.09)], () => g.box(0.083, 0.27, 0.02, 0.006, 1)); }
    mt(g, IRON, 'metal', 0.2); for (const [y, r] of [[0.05, 0.163], [0.18, 0.176]]) g.at(M.t(0, y, 0), () => g.lathe([[r - 0.012, 0], [r, 0.003], [r, 0.018], [r - 0.012, 0.021]], 20));
    mt(g, '#111216', null); post(g, 0, 0.03, 0, 0.14, 0.15, 14); g.tube([[-0.17, 0.24, 0], [-0.1, 0.4, 0], [0.1, 0.4, 0], [0.17, 0.24, 0]], 0.012, 5);
  };
  g.at(M.t(0.05, 0.45, 0.12), bucket);
  g.at([M.t(1.15, 0.12, 0.5), M.ry(0.6), M.rx(1.45)], bucket);
  heap(g, 1.2, 0.6, 0.35, 0.3, 0.1, 6); heap(g, -0.3, 0.75, 0.7, 0.3, 0.16, 2);
}
/** Rice barrels wrapped in straw and rope, stacked three, two, one. */
function barrels(g) {
  const one = (seed) => {
    mt(g, mixc(STRAW, '#7f8288', 0.4 * vnoise(seed, 3)), 'straw', 0.35).lathe([[0, 0], [0.33, 0, 1], [0.375, 0.06], [0.4, 0.33], [0.375, 0.6], [0.33, 0.66, 1], [0, 0.66]], 24);
    mt(g, ROPE, 'rope', 0.12); for (const y of [0.09, 0.33, 0.57]) for (const d of [0, 0.035]) g.at(M.t(0, y + d - 0.015, 0), () => g.lathe([[0.37, 0], [0.418, 0.006], [0.422, 0.018], [0.412, 0.03], [0.37, 0.036]], 24));
    for (let k = 0; k < 6; k++) g.at(M.ry((k / 6) * TAU + seed), () => g.tube([[0, 0.02, 0.36], [0.12, 0.33, 0.405], [0, 0.65, 0.36]], 0.012, 5));
  };
  mt(g, ROCK, 'stone', 0.6); bx(g, 0, -0.12, 0, 2.9, 0.1, 1.1);
  [[-0.86, 0, 0], [0, 0, 0.05], [0.86, 0, -0.03], [-0.43, 0.66, 0], [0.43, 0.66, 0.03], [0, 1.32, 0], [0.3, 0, 0.92]].forEach(([x, y, z], k) => { g.at([M.t(x, y, z), M.ry(k)], () => one(k + 1)); if (k > 2 || k === 0) heap(g, x, z, 0.38, 0.38, 0.16, k + 3, y + 0.6); });
  heap(g, 0, 0.55, 1.5, 0.35, 0.18, 4);
}
function weapons(g) {
  mt(g, TIMBER, 'wood', 0.5);
  for (const e of [-1, 1]) { bx(g, e * 1.15, -0.1, 0, 0.12, 1.75, 0.12); bx(g, e * 1.15, 0, 0, 0.14, 0.12, 0.8); g.at([M.t(e * 1.15, 0.06, 0.33), M.rx(-0.5)], () => g.box(0.07, 0.6, 0.07, 0.01, 1)); }
  for (const y of [0.47, 1.3]) beam(g, 0, y, 0, 2.64, 0.11, 0.1);
  for (const y of [0.47, 1.3]) snowBar(g, -1.3, y + 0.075, 0, 1.3, 0.05, y * 9);
  const steel = () => mt(g, '#ccd0d7', 'metal', 0.4, 0.8, WET), wood = (c = '#3a3d45') => mt(g, c, 'wood', 0.4);
  const edge = (h, w, curve) => g.surf((u, v) => [curve * v * v + (u - 0.5) * w * (1 - v ** 5), h * v, 0], 2, 12, { two: true }).surf((u, v) => [curve * v * v - w * 0.1 * (1 - v ** 5), h * v, (u - 0.5) * 0.03 * (1 - v ** 5)], 1, 12, { two: true });
  const tools = [
    () => { wood(); post(g, 0, 0, 0, 0.022, 2.0, 8); steel(); g.at(M.t(0, 2.0, 0), () => edge(0.36, 0.075, 0)); mt(g, IRON, 'metal', 0.2); post(g, 0, 1.94, 0, 0.032, 0.09, 8); mt(g, '#d7d9dd', 'cloth', 0.2); for (let k = 0; k < 9; k++) blade(g, [0, 1.93, 0], [Math.cos(k * 0.7) * 0.07, 1.68, Math.sin(k * 0.7) * 0.07], 0.012); },
    () => { wood('#555963'); post(g, 0, 0, 0, 0.026, 1.7, 8); steel(); g.at(M.t(0, 1.7, 0), () => edge(0.62, 0.085, 0.17)); mt(g, IRON, 'metal', 0.2); post(g, 0, 1.64, 0, 0.05, 0.05, 10); },
    () => { mt(g, '#8f949d', 'bamboo', 0.5); post(g, 0, 0, 0, 0.03, 2.1, 9); },
    () => { wood(); post(g, 0, 0, 0, 0.022, 1.85, 8); steel(); g.at(M.t(0, 1.85, 0), () => edge(0.3, 0.065, 0)); for (const e of [-1, 1]) g.tube([[e * 0.02, 1.88, 0], [e * 0.16, 1.93, 0], [e * 0.19, 2.08, 0]], (t) => 0.018 * (1 - t) + 0.004, 6); },
    () => { mt(g, '#24262c', 'leather', 0.2, 1, WET).tube(Array.from({ length: 8 }, (_, k) => [0.002 * k * k, 0.1 * k + 0.42, 0]), 0.026, 8); mt(g, '#c9ccd2', 'cloth', 0.08); post(g, 0.1, 1.2, 0, 0.028, 0.32, 8); mt(g, IRON, 'metal', 0.2); post(g, 0.1, 1.17, 0, 0.065, 0.02, 14); },
  ];
  [-0.92, -0.55, -0.2, 0.2, 0.52, 0.76, 0.98].forEach((x, k) => g.at([M.t(x, 0, 0.1), M.rx(-0.055), M.rz((vnoise(k * 5, 2) - 0.5) * 0.1), M.ry(k === 1 ? 0.6 : 0)], tools[[0, 4, 1, 3, 2, 4, 0][k]]));
  g.at([M.t(1.6, 0.03, 0.75), M.ry(0.5), M.rz(PI / 2 - 0.03)], tools[2]);
  for (const e of [-1, 1]) heap(g, e * 1.15, 0.1, 0.35, 0.4, 0.15, 6 + e);
}
const STAR = Array.from({ length: 16 }, (_, k) => { const q = [1, 0.3, 0.2, 0.3][k % 4] * 0.085, a = (k / 16) * TAU; return [Math.cos(a) * q, Math.sin(a) * q]; });
const shuriken = (g, p, ...turn) => mt(g, '#30333a', 'metal', 0.2, 1, WET).at([M.t(...p), ...turn], () => g.prism(STAR, 0.014));
function trainingPost(g, h, seed, arms) {
  mt(g, '#6b707a', 'bark', 0.5).at(M.t(0, -0.2, 0), () => g.cyl(0.13, h + 0.2, 14, 0.02, 0.12));
  mt(g, ROPE, 'rope', 0.09); for (let k = 0; k < 9; k++) g.at([M.t(0, h * 0.42 + k * 0.045, 0), M.rz(0.05 * Math.sin(k * 2 + seed))], () => g.lathe([[0.115, 0], [0.155, 0.01], [0.16, 0.024], [0.15, 0.04], [0.115, 0.045]], 16));
  g.tube([[0.1, h * 0.42, 0.11], [0.17, h * 0.3, 0.14], [0.13, h * 0.16, 0.18]], (t) => 0.016 - t * 0.006, 5);
  if (arms) { mt(g, TIMBER, 'wood', 0.3); for (const [y, a] of [[0.86, 0.35], [0.76, 2.6], [0.3, 1.3]]) g.at([M.t(0, h * y, 0), M.ry(a), M.rx(PI / 2)], () => g.cyl(0.036, 0.55, 9, 0.01, 0.024)); }
  heap(g, 0, 0, 0.16, 0.15, 0.12, seed, h - 0.03); heap(g, 0.02, 0.05, 0.4, 0.36, 0.16, seed + 4);
}
const arrow = (g, p, ...turn) => g.at([M.t(...p), ...turn], () => { mt(g, '#9a9ea7', 'wood', 0.3); post(g, 0, 0, 0, 0.011, 0.72, 5); mt(g, '#e0e3e8', 'cloth', 0.1); for (let k = 0; k < 3; k++) g.at([M.ry((k * TAU) / 3), M.t(0, 0.54, 0)], () => g.surf((u, v) => [u * 0.045 * (1 - 0.6 * v), v * 0.16, 0], 1, 1, { two: true })); });
/** Facing +z, feet on y = 0. */
function crow(g, look = 0) {
  const feathers = () => mt(g, '#0d0e11', 'brush', 0.15, 0.8, WET);
  feathers().at([M.t(0, 0.19, 0), M.rx(-0.8)], () => g.ball(0.068, 0.066, 0.145, 14));
  g.at([M.t(0, 0.325, 0.085), M.ry(look)], () => { g.ball(0.05, 0.05, 0.056, 12); g.at([M.t(0, -0.004, 0.035), M.rx(PI / 2 + 0.22)], () => g.lathe([[0.026, 0], [0.022, 0.05], [0.012, 0.09], [0.002, 0.125]], 8)); mt(g, '#e8ebef', null); for (const e of [-1, 1]) g.at(M.t(e * 0.041, 0.014, 0.03), () => g.ball(0.008, 0.008, 0.008, 6)); });
  feathers().tube([[0, 0.22, 0.05], [0, 0.29, 0.075]], 0.05, 9).at([M.t(0, 0.12, -0.07), M.rx(-0.6), M.t(0, 0, -0.12)], () => g.box(0.06, 0.018, 0.22, 0.006, 1));
  for (const e of [-1, 1]) { g.at([M.t(e * 0.058, 0.18, -0.035), M.rx(-0.9), M.rz(e * 0.12)], () => g.ball(0.02, 0.058, 0.17, 10)); g.tube([[e * 0.028, 0.12, 0.01], [e * 0.03, 0, 0.03]], 0.008, 4); blade(g, [e * 0.03, 0.006, 0.0], [e * 0.045, 0.006, 0.08], 0.008); }
}
function umbrella(g, seed, open = 1) {
  const R0 = 0.82, n = 28, h = 0.34, ribs = (a) => 1 - 0.028 * Math.abs(Math.sin((a * n) / 2));
  mt(g, '#c3c7ce', 'paper', 0.4).surf((u, v) => { const a = u * TAU, r = 0.02 + R0 * open * v; return [Math.sin(a) * r * ribs(a), h * (1 - v ** 1.3), Math.cos(a) * r * ribs(a)]; }, n * 4, 12, { closeU: true, two: true, colf: (u, v) => (v > 0.5 && v < 0.6 ? '#2b2d33' : v > 0.95 || v < 0.1 ? '#2b2d33' : vnoise(u * 30, v * 5 + seed) > 0.8 ? '#8a8f98' : '#c9cdd4') });
  mt(g, '#3a3d45', null); for (let k = 0; k < n; k++) { const a = ((k + 0.5) / n) * TAU; blade(g, [0, h - 0.03, 0], [Math.sin(a) * R0 * 0.97, -0.012, Math.cos(a) * R0 * 0.97], 0.008, 0.02); }
  mt(g, '#3a3d45', 'bamboo', 0.3); post(g, 0, -0.95, 0, 0.018, 1.35, 7);
}
/** A torn banner on a bamboo pole, with a house's symbol brushed on it. */
function banner(g, sym, seed) {
  const X = 30, Y = 100, img = canvas(X, Y, (c) => { c.fillStyle = '#000'; c.fillRect(0, 0, X, Y); c.fillStyle = '#fff'; glyph(c, sym, X / 2, 28, 26); c.fillRect(0, 49, X, 4); c.fillRect(0, 57, X, 2); }).getContext('2d').getImageData(0, 0, X, Y).data;
  mt(g, '#70757f', 'bamboo', 0.6); post(g, 0, -0.2, 0, 0.045, 4.5, 9, 0.032); g.at([M.t(-0.05, 4.1, 0), M.rz(-PI / 2)], () => g.cyl(0.022, 1.02, 7));
  mt(g, '#c9cdd4', 'cloth', 0.35).surf((u, v) => {
    const sway = 0.34 * v * v, wave = 0.09 * Math.sin(v * 6 + u * 3 + seed) * v, rip = v > 0.86 ? 0.16 * vnoise(u * 8 + seed, 3) : 0;
    return [0.08 + u * (0.84 - 0.12 * v) + sway * 0.8, 4.06 - (3.05 + rip * 2) * v + 0.05 * Math.sin(u * 3), wave + 0.12 * sway + 0.05 * Math.sin(u * 7 + v * 9)];
  }, X - 1, Y - 1, { two: true, colf: (u, v) => { const k = img[(Math.min(Y - 1, Math.round(v * (Y - 1))) * X + Math.min(X - 1, Math.round(u * (X - 1)))) * 4] / 255, d = vnoise(u * 26 + seed, v * 5) * 0.5; return mixc(v > 0.8 && vnoise(u * 9, v * 30) > 0.6 ? '#8a8f99' : '#c9cdd4', '#17181c', k * (1 - d * 0.7)); } });
  heap(g, 0, 0, 0.3, 0.28, 0.2, seed);
}
function rock(g, x, z, s, seed, sy = 0.7) {
  mt(g, mixc('#5b606a', ROCK, vnoise(seed, 1)), 'stone', 0.55, 1.2).at([M.t(x, s * sy * 0.3 - 0.05, z), M.ry(seed), M.s(1, 1, 0.8)], () => g.blob(s, 0.34, seed, { det: 3, sy, freq: 1.1, flat: true }));
  heap(g, x - s * 0.06, z - s * 0.04, s * 0.74, s * 0.6, s * 0.4, seed + 3, s * sy * 0.98);
  heap(g, x + s * 0.3, z + s * 0.7, s * 1.0, s * 0.4, s * 0.2, seed + 6);
}
/** Where everything stands. near takes the moon's shadow, far only its light. */
export function courtyard(near, far) {
  const put = (g, x, z, ry, f, ...a) => g.at([M.t(x, 0, z), M.ry(ry)], () => f(g, ...a));
  const HALL = M.t(4.4, 0, -14.0); near.push(HALL); far.push(HALL); hall(near, far); near.pop(); far.pop();
  put(near, -6.3, -10.2, 0.12, gate);
  put(near, -13.6, -10.3, 0, wall, 10.2, 3);
  put(near, -3.4, -10.4, 0, wall, 1.4, 5);
  put(far, -13.4, -2.6, PI / 2, wall, 15, 8);
  put(far, 14.6, -4.0, PI / 2, wall, 15, 11);
  put(near, 6.6, -6.5, -0.32, bell);
  put(near, 1.0, -8.4, -0.75, drum);
  put(near, -3.3, -7.9, 0.3, well);
  put(near, 9.6, -5.2, -0.5, barrels);
  put(near, -7.1, -0.9, PI / 2 - 0.35, weapons);
  put(near, 9.0, -1.4, 0, pine);
  plum(near, -7.9, -4.5);
  put(near, -1.7, -9.3, 0, banner, 'moth', 2); put(near, 11.3, -8.9, 0, banner, 'viper', 6);
  put(near, 6.4, -2.9, -0.5, trainingPost, 1.75, 2, true); put(near, 7.3, -3.9, 0.3, trainingPost, 1.5, 4, false); put(near, 5.6, -4.3, 0.2, trainingPost, 1.35, 7, false);
  // someone has been practising
  arrow(near, [6.33, 1.32, -2.78], M.ry(-0.5), M.rx(1.35)); arrow(near, [6.46, 1.12, -2.75], M.ry(-0.3), M.rx(1.5)); arrow(near, [6.9, 0.02, -1.7], M.ry(0.4), M.rx(0.7)); arrow(near, [5.35, 0.0, -2.6], M.ry(-0.7), M.rx(0.55));
  shuriken(near, [5.52, 1.0, -4.15], M.ry(1.2), M.rz(0.4)); shuriken(near, [5.62, 0.8, -4.13], M.ry(1.5), M.rz(0.9)); shuriken(near, [7.22, 1.2, -3.74], M.ry(1.35));
  for (const [x, z, a] of [[4.9, -3.3, 0.5], [5.2, -3.75, 1.4], [6.0, -3.5, 2.4], [5.7, -1.9, 0.9]]) shuriken(near, [x, 0.02, z], M.ry(a), M.rx(PI / 2 - 0.35));
  put(near, -6.3, 2.6, 0, (g) => { g.at([M.t(0, 0.44, 0), M.ry(0.7), M.rx(0.5)], () => umbrella(g, 3)); heap(g, 0.2, 0.42, 0.8, 0.45, 0.24, 4); heap(g, -0.5, 0.1, 0.5, 0.4, 0.22, 7); });
  put(near, -7.3, 1.35, 0, (g) => { g.at([M.t(0, 0.3, 0), M.ry(-0.7), M.rx(1.3)], () => umbrella(g, 8, 0.24)); heap(g, 0, 0.1, 0.6, 0.4, 0.2, 9); });
  // stepping stones from the gate and from the hall
  for (const [x, z, s, k] of [[-6.1, -8.6, 0.42, 1], [-5.8, -7.5, 0.36, 2], [-5.3, -6.5, 0.4, 3], [-4.6, -5.6, 0.34, 4], [4.3, -8.9, 0.5, 5], [3.9, -7.8, 0.4, 6], [3.3, -6.8, 0.38, 7], [3.2, -5.7, 0.42, 8]]) { mt(near, '#7b808a', 'stone', 0.4, 1.1).at([M.t(x, -0.045, z), M.ry(k)], () => near.cyl(s, 0.1, 9, 0.03)); heap(near, x + s * 0.5, z - s * 0.5, s * 0.7, s * 0.45, 0.09, k + 20); }
  for (const [x, z, s, k, y] of [[-9.6, -2.6, 0.75, 3], [-9.0, -1.6, 0.4, 5], [10.4, -2.9, 0.8, 8], [7.9, 0.4, 0.42, 12], [-10.2, 3.4, 0.9, 15], [8.6, 2.9, 0.7, 17], [9.3, 3.7, 0.4, 18], [-8.9, -8.4, 0.5, 21], [4.9, -7.2, 0.3, 23, 0.5]]) rock(near, x, z, s, k, y);
  put(near, 6.4, -2.9, 0, (g) => g.at([M.t(0, 1.84, 0), M.ry(-2.2)], () => crow(g, 0.5)));
  put(near, 5.3, 1.1, 0, (g) => g.at([M.ry(-2.0), M.s(1.25)], () => crow(g, -0.4)));
  put(near, -10.2, -10.3, 0, (g) => g.at([M.t(0, 1.92, 0.05), M.ry(0.5), M.s(1.3)], () => crow(g)));
  put(near, -5.6, -10.2, 0, (g) => g.at([M.t(0, 4.42, 0.1), M.ry(-0.6), M.s(1.4)], () => crow(g, 0.6)));
  // the sharp black layer at the edge of the frame
  rock(near, 5.3, 5.6, 0.62, 31, 0.8); grass(near, 5.0, 5.0, 1.7, 17, 32, 0.34); grass(near, -5.1, 4.9, 1.8, 20, 33, 0.4); rock(near, -5.7, 5.5, 0.5, 35, 0.7);
  grass(near, -9.3, 0.7, 1.5, 22, 36); grass(near, 8.2, 1.2, 1.4, 20, 37); grass(near, 10.2, -4.0, 1.2, 16, 38);
  // bamboo: a grove on the left, more behind the walls
  const r = rng(9), few = (k) => lod() === 1 || k % 5 < 3;
  for (let k = 0; k < 15; k++) few(k) && bamboo(far, -12.6 + r() * 2.7, -8.4 + r() * 8.6, 4.4 + r() * 2.6, 0.5 + r() * 0.8, k + 100, 0.045 + r() * 0.025);
  for (let k = 0; k < 20; k++) { const s = k % 3; if (few(k)) bamboo(far, s ? -17 + r() * 8 : 13.0 + r() * 6, s ? -11.8 - r() * 3 : -9 + r() * 4, 5 + r() * 3.2, (r() - 0.3) * 1.3, k + 200, 0.05 + r() * 0.03); }
}

