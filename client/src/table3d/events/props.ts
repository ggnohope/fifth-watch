/** What the big moments are painted with: strokes, smears, thrown snow, flying hats, crows, leaves. Everything is made once and kept. */
import { Geo, type Material } from '../geo';
import { M, PI, rng, smooth, TAU, vnoise } from '../math';
import type { Decal, Mat, Mesh, Picture, Solid, Stage, Vec } from '../stage';
import { canvas, clamp, lerp } from './motion';

export const RED = '#dc3216';
const CLOTH: Material = [0.95, 0, 0.2, 0],
  DARK: Material = [0.9, 0, 0.1, 0];
export const mesh = (st: Stage, draw: (g: Geo) => void): Mesh => {
  const g = new Geo();
  draw(g);
  g.tex(null);
  return st.R.mesh(g);
};

/* ------------------------------------------------------------------ brush pictures */
interface Stroke { dry?: number; hairs?: number; fat?: number; splash?: number; taper?: number }
/** One pull of a wide worn brush, left to right, running dry towards the end. */
const pulled = (w: number, h: number, rgb: string, seed: number, { dry = 0.5, hairs = 90, fat = 0.62, splash = 0, taper = 0.12 }: Stroke = {}) =>
  canvas(w, h, (c) => {
    const R = rng(seed);
    c.lineCap = 'round';
    for (let k = 0; k < hairs; k++) {
      const o = (k + 0.5) / hairs - 0.5,
        load = R() * 0.34,
        n = 120,
        end = 1 - R() * 0.16 - Math.abs(o) * 0.1,
        from = R() * 0.02 + Math.abs(o) * 0.05;
      let on = false;
      c.strokeStyle = `rgba(${rgb},${0.7 + 0.3 * R()})`;
      c.lineWidth = ((h * fat) / hairs) * (1.2 + R() * 1.7);
      c.beginPath();
      for (let j = 0; j <= n; j++) {
        const u = lerp(from, end, j / n),
          press = Math.min(1, u / taper) ** 0.6 * (0.78 + 0.3 * Math.sin(u * 5.2 + seed)) * (1 - 0.45 * u ** 3),
          x = w * (0.02 + 0.96 * u),
          y = h * (0.5 + 0.045 * Math.sin(u * 3.4 + seed) + o * fat * press);
        if (vnoise(k * 0.5 + seed, u * 17) + load < dry * (0.1 + u * u * 1.05)) on = false;
        else if (on) c.lineTo(x, y);
        else {
          c.moveTo(x, y);
          on = true;
        }
      }
      c.stroke();
    }
    for (let k = 0; k < splash; k++) {
      const u = 0.2 + R() * 0.78,
        r = h * (0.004 + 0.022 * R() ** 4);
      c.fillStyle = `rgba(${rgb},${0.6 + 0.4 * R()})`;
      c.beginPath();
      c.ellipse(w * u, h * (0.5 + (R() - 0.5) * (0.6 + 0.4 * u)), r * (1 + 2 * R()), r, 0.1, 0, TAU);
      c.fill();
    }
  });
/** Speed: loose hairs of the brush, each its own length. */
const hairs = (w: number, h: number, rgb: string, seed: number, n: number, fat: number) =>
  canvas(w, h, (c) => {
    const R = rng(seed);
    c.fillStyle = `rgb(${rgb})`;
    for (let k = 0; k < n; k++) {
      const y = h * (0.04 + (0.92 * (k + R() * 0.8)) / n),
        a = w * 0.42 * R() ** 1.4,
        b = w * (1 - 0.4 * R() ** 1.6),
        t = fat * (0.35 + R() ** 2);
      c.globalAlpha = 0.55 + 0.45 * R();
      c.beginPath();
      c.moveTo(a, y);
      c.quadraticCurveTo((a + b) * 0.6, y - t * 1.3, b, y);
      c.quadraticCurveTo((a + b) * 0.6, y + t, a, y);
      c.fill();
    }
  });
/** A clump of thrown snow: round dabs of white, blue-grey underneath, crumbs around it. */
const dab = (seed: number) =>
  canvas(160, 160, (c) => {
    const R = rng(seed),
      B = Array.from({ length: 30 }, () => {
        const a = R() * TAU,
          q = 54 * R() ** 0.75;
        return [80 + Math.cos(a) * q * 1.2, 84 + Math.sin(a) * q * 0.7, (4 + 15 * R() ** 1.6) * (1 - q / 90)];
      });
    for (const [dx, dy, col, r0] of [[0, 2, '#7d879b', 1.2], [0, 1, '#b9c2d3', 0], [-1.5, -2, '#fafcff', -2.4]] as const) {
      c.fillStyle = col;
      for (const [x, y, r] of B) {
        c.beginPath();
        c.arc(x + dx, y + dy, Math.max(2, r + r0), 0, TAU);
        c.fill();
      }
    }
    for (let k = 0; k < 20; k++) {
      const a = R() * TAU,
        q = 50 + 26 * R();
      c.fillStyle = '#eef2fa';
      c.beginPath();
      c.arc(80 + Math.cos(a) * q, 80 + Math.sin(a) * q, 1 + 3.2 * R() ** 2, 0, TAU);
      c.fill();
    }
  });
const sole = () =>
  canvas(64, 128, (c) => {
    c.filter = 'blur(1.5px)';
    c.fillStyle = 'rgba(62,72,96,.85)';
    for (const [y, rx, ry] of [[44, 17, 32], [100, 13, 18]]) {
      c.beginPath();
      c.ellipse(32, y, rx, ry, 0, 0, TAU);
      c.fill();
    }
  });
/** A small leaf of the red plum by the wall. */
const leaf = () =>
  canvas(64, 32, (c) => {
    c.fillStyle = '#b8301a';
    c.beginPath();
    c.moveTo(3, 17);
    c.quadraticCurveTo(24, 0, 61, 14);
    c.quadraticCurveTo(28, 33, 3, 17);
    c.fill();
    c.strokeStyle = 'rgba(40,10,8,.7)';
    c.lineWidth = 1.6;
    c.beginPath();
    c.moveTo(4, 17);
    c.quadraticCurveTo(30, 13, 58, 14);
    c.stroke();
  });

export interface Paints {
  /** The red cut, the white edge of the blade in it, a black one for the quiet kill. */
  slash: Decal;
  white: Decal;
  smear: Decal;
  smear2: Decal;
  dart: Decal;
  dabs: Decal[];
  print: Decal;
  leaf: Decal;
}
export const paints = (st: Stage): Paints =>
  st.once('ev-paints', () => {
    const d = st.R.decal.bind(st.R);
    return {
      slash: d(pulled(1536, 384, '222,44,16', 4, { dry: 0.42, hairs: 130, fat: 0.66, splash: 60 }), 1, 0.25),
      white: d(pulled(1024, 128, '250,251,255', 9, { dry: 0.3, hairs: 40, fat: 0.42, taper: 0.4 }), 1, 0.125),
      smear: d(hairs(768, 288, '10,11,15', 7, 19, 7), 1, 0.375),
      smear2: d(hairs(768, 288, '240,244,252', 12, 9, 4), 1, 0.375),
      dart: d(hairs(512, 24, '240,244,252', 5, 1, 9), 1, 0.047),
      dabs: [1, 2, 3, 4].map((k) => d(dab(k * 7), 1, 1)),
      print: d(sole(), 0.13, 0.26, true),
      leaf: d(leaf(), 1, 0.5),
    };
  });
/** A soft round light. */
export const glow = (st: Stage, rgb: string, core = 0.1): Decal =>
  st.once(`ev-glow-${rgb}-${core}`, () =>
    st.R.decal(
      canvas(128, 128, (c) => {
        const g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
        g.addColorStop(0, `rgba(${rgb},1)`);
        g.addColorStop(core, `rgba(${rgb},.55)`);
        g.addColorStop(0.45, `rgba(${rgb},.12)`);
        g.addColorStop(1, `rgba(${rgb},0)`);
        c.fillStyle = g;
        c.fillRect(0, 0, 128, 128);
      }),
      1, 1,
    ),
  );

/* ------------------------------------------------------------------ snow and leaves in the air */
export interface View { yaw: number; pitch: number }
export interface Burst { n?: number; seed?: number; size?: number; spread?: number; up?: number; life?: number; dir?: number[]; hole?: number; lit?: number }
/** Snow flung from c at second t0: dabs that rise, spread, fall and thin out. */
export function burst(st: Stage, out: Picture[], view: View, s: number, t0: number, c: Vec, { n = 12, seed = 1, size = 0.5, spread = 0.7, up = 0.7, life = 0.8, dir = [0, 0], hole = 0.2, lit = 0.7 }: Burst = {}) {
  if (s < t0 || s > t0 + life * 1.5) return;
  const r = rng(seed),
    { dabs } = paints(st);
  for (let k = 0; k < n; k++) {
    const a = r() * TAU,
      q = 0.35 + 0.65 * r(),
      l = life * (0.7 + 0.6 * r()),
      u = (s - t0 - 0.05 * r()) / l,
      z = size * (0.45 + 0.8 * r()),
      kind = Math.floor(r() * 4),
      rise = r();
    if (u <= 0 || u >= 1) continue;
    const go = 1 - (1 - u) ** 2.6,
      p = [c[0] + Math.cos(a) * (hole + spread * q * go) + dir[0] * (0.5 + q) * go, Math.max(0.05, c[1] + up * (0.3 + rise) * 2.6 * (u - u * u) + 0.1 * u), c[2] + Math.sin(a) * (hole + spread * q * go) + dir[1] * (0.5 + q) * go];
    out.push({ d: dabs[kind], model: M.chain(M.t(p[0], p[1], p[2]), M.ry(view.yaw), M.rx(-view.pitch), M.s(z * 0.85 * (0.45 + 0.75 * go) * (1 - smooth(0.45, 1, u) * 0.92)), M.rz((a - PI) * 0.12)), lit, op: Math.min(1, u * 12) * (1 - smooth(0.8, 1, u)) });
  }
}
/** Red leaves whirled up from c at second t0. */
export function leaves(st: Stage, out: Picture[], s: number, t0: number, c: Vec, { n = 16, seed = 3, life = 1.5, spread = 1.1 } = {}) {
  if (s < t0 || s > t0 + life) return;
  const r = rng(seed),
    d = paints(st).leaf;
  for (let k = 0; k < n; k++) {
    const a = r() * TAU,
      q = 0.3 + 0.7 * r(),
      l = life * (0.65 + 0.35 * r()),
      z = 0.13 + 0.1 * r(),
      h = r(),
      w = 3 + 5 * r(),
      u = (s - t0) / l;
    if (u >= 1) continue;
    const go = 1 - (1 - u) ** 2.4,
      b = a + 1.6 * go,
      p = [c[0] + Math.cos(b) * spread * q * go + 0.5 * u * u, Math.max(0.04, c[1] + (0.4 + h) * 1.5 * (go - 0.95 * u * u)), c[2] + Math.sin(b) * spread * q * go];
    out.push({ d, model: M.chain(M.t(p[0], p[1], p[2]), M.ry(a + s * w), M.rx(s * w * 0.8 + h * 5), M.s(z)), lit: 0.75, op: Math.min(1, u * 14) * (1 - smooth(0.82, 1, u)) });
  }
}
/** A picture pulled from one point to another, facing along n: where a body has just been, in one stroke of a dry brush. */
export function smeared(d: Decal, from: Vec, to: Vec, n: Vec, wide: number, op: number, lit = 0.9): Picture | null {
  const x = to.map((v, i) => v - from[i]),
    l = Math.hypot(...x);
  if (l < 0.05 || op < 0.02) return null;
  const X = x.map((q) => q / l),
    z = [X[1] * n[2] - X[2] * n[1], X[2] * n[0] - X[0] * n[2], X[0] * n[1] - X[1] * n[0]],
    zl = Math.hypot(...z) || 1,
    Y = z.map((q) => q / zl),
    model: Mat = [X[0] * l, X[1] * l, X[2] * l, 0, Y[0] * wide, Y[1] * wide, Y[2] * wide, 0, n[0], n[1], n[2], 0, (from[0] + to[0]) / 2, (from[1] + to[1]) / 2, (from[2] + to[2]) / 2, 1];
  return { d, op, lit, model };
}

/* ------------------------------------------------------------------ things that fly */
/**
 * The red sash rolling out from under the fallen, in the lengths it unrolls through. The same ribbon as in the shroud
 * the table lays over him (shroud() in models/figures.ts), in the same space (Stage.sashLies), so that the one can give
 * way to the other.
 */
export const SASH = 9;
export const sashes = (st: Stage): Mesh[] =>
  st.once('ev-sash', () =>
    Array.from({ length: SASH }, (_, k) =>
      mesh(st, (g) => {
        const l = (k + 1) / SASH;
        g.set(RED, CLOTH);
        g.surf(
          (q, v) => {
            const u = q * l,
              w = 0.075 * (1 - 0.25 * u + 0.2 * Math.sin(u * 13));
            return [-0.02 - 1.0 * u + 0.1 * Math.sin(u * 5), 0.022 + 0.05 * Math.max(0, Math.sin(u * 14)) * (1 - u * 0.4) + 0.12 * (1 - smooth(0, 0.12, u)), 4.56 + 0.17 * Math.sin(u * 6.5 + 0.6) + 0.12 * u + (v - 0.5) * 2 * w];
          },
          8 + 4 * k, 4, { two: true },
        );
      }),
    ),
  );
/** A crow with its wings up, level and down. */
export const crows = (st: Stage): Mesh[] =>
  st.once('ev-crows', () =>
    [1.05, 0.1, -0.7].map((up) =>
      mesh(st, (g) => {
        g.tex('brush', 0.2, 0.7).set('#0c0d10', DARK);
        g.ball(0.055, 0.05, 0.15, 10);
        g.at(M.t(0, 0.02, 0.16), () => g.ball(0.04, 0.04, 0.05, 8));
        g.at([M.t(0, 0.015, 0.2), M.rx(PI / 2)], () => g.cone(0.016, 0.075, 6));
        g.surf((u, v) => [(u - 0.5) * (0.035 + 0.1 * v), 0.005, -0.11 - 0.15 * v - 0.02 * Math.cos((u - 0.5) * 5)], 3, 2, { two: true });
        for (const s of [-1, 1])
          g.surf(
            (u, v) => {
              const x = 0.03 + 0.4 * v,
                bend = up * (0.75 * v + 0.35 * v * v),
                chord = 0.115 * (1 - 0.42 * v) * (v > 0.55 ? 0.62 + 0.38 * Math.abs(Math.cos((v - 0.55) * 24)) : 1) * (1 - smooth(0.93, 1, v));
              return [s * x * Math.cos(bend * 0.8), 0.02 + x * Math.sin(bend), 0.07 - 0.13 * v * v + 0.05 * Math.sin(v * PI) - u * chord * 1.6];
            },
            3, 22, { two: true },
          );
      }),
    ),
  );
/** Crows startled at second t0: they rise from behind c, away from the middle of the table. */
export function flock(st: Stage, out: Solid[], s: number, t0: number, c: Vec, { n = 9, seed = 31, until = 9 } = {}) {
  if (s < t0 || s > until) return;
  const r = rng(seed),
    birds = crows(st),
    l = Math.hypot(c[0], c[2]) || 1,
    o = [c[0] / l, c[2] / l]; // outward
  for (let k = 0; k < n; k++) {
    const t = t0 + r() * 0.45,
      far = 1.9 + 1.5 * r(),
      side = (r() - 0.5) * 3.4,
      y = 0.2 + 1.5 * r(),
      v = [-0.9 - 1.5 * r(), 1.15 + 0.8 * r(), 0.9 * r()],
      f = r() * 3,
      size = 1 + 0.5 * r(),
      u = s - t;
    if (u <= 0) continue;
    const d = u * (0.55 + 0.45 * (1 - Math.exp(-u * 2.2))) * 1.5,
      p = [c[0] + o[0] * far - o[1] * side, y, c[2] + o[1] * far + o[0] * side],
      // sideways, up, and further out
      go = [-o[1] * v[0] + o[0] * v[2], v[1], o[0] * v[0] + o[1] * v[2]];
    out.push({ mesh: birds[[0, 1, 2, 1][Math.floor(u * 11 + f) % 4]], noShadow: true, model: M.chain(M.t(p[0] + go[0] * d, p[1] + go[1] * d + 0.05 * Math.sin(u * 22), p[2] + go[2] * d), M.ry(Math.atan2(go[0], go[2])), M.rx(-0.5), M.rz(0.25 * Math.sin(u * 3 + f)), M.s(size)) });
  }
}

/** Keeps things in the free part of the picture: 1 where that is wide, smaller where it is narrow. */
export const fit = (st: Stage, wide = 1.42) => {
  const { width: w, height: h } = st.R.canvas;
  return clamp((w * st.open) / Math.max(1, h) / wide, 0.34, 1);
};
