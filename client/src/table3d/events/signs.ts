/**
 * What the dawn brushes on the snow: the coiled viper, the moth, the Stray's open ring, or two even strokes when the
 * houses are level. Every sign is a row of pictures of the same size, each the next part of the brush's way.
 */
import { GLYPH } from '../glyphs';
import { PI, rng, TAU } from '../math';
import type { Decal, Stage } from '../stage';
import { brush, canvas } from './motion';

export interface Sign {
  /** Makes picture k (kept once made). */
  part(k: number): Decal;
  parts: number;
  wash: (() => Decal) | null;
}
type Pen = CanvasRenderingContext2D;
/** Pixels of a picture's side. */
const S = 640,
  K = S / 100;

const sign = (st: Stage, name: string, size: number, wash: string | null, draw: ((c: Pen) => void)[]): Sign => ({
  parts: draw.length,
  part: (k) => st.once(`ev-sign-${name}-${k}-${size.toFixed(2)}`, () => st.R.decal(canvas(S, S, draw[k]), size, size, true)),
  wash: wash === null ? null : () => st.once(`ev-sign-${name}-wash-${size.toFixed(2)}`, () => st.R.decal(canvas(384, 384, (c) => stain(c, wash)), size * 1.02, size * 1.02, true)),
});
/** Thin colour that has run into the snow round the strokes. */
function stain(c: Pen, rgb: string) {
  const X = rng(9);
  for (let k = 0; k < 26; k++) {
    const a = X() * TAU,
      d = X() * 90,
      r = 45 + X() * 52,
      x = 192 + Math.cos(a) * d,
      y = 200 + Math.sin(a) * d,
      g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgba(${rgb},.07)`);
    g.addColorStop(0.85, `rgba(${rgb},.055)`);
    g.addColorStop(1, `rgba(${rgb},0)`);
    c.fillStyle = g;
    c.fillRect(0, 0, 384, 384);
  }
}

/* ------------------------------------------------------------------ the viper, from the tail outwards in one long stroke */
const JADE = '16,116,97',
  JADE_DARK = '8,52,46';
const coil = (t: number) => {
  // t runs a little past 1, under the head
  const a = -PI * 0.62 - (1 - t) * PI * 3.55,
    r = (7 + 31 * t ** 0.85) * K;
  return [S / 2 + Math.cos(a) * r, S * 0.54 + Math.sin(a) * r, (1 + 5.6 * Math.min(1, t * 2.6)) * 1.75 * K];
};
const COILS = 8;
const body = (k: number) => (c: Pen) => {
  const way = { from: k / COILS, to: (k + 1) / COILS, n: 240 };
  brush(c, (t) => coil(t * 1.05), JADE, 12, { hairs: 58, dry: 0.42, ...way });
  brush(c, (t) => { const [x, y, w] = coil(t * 1.05); return [x, y, w * 1.04]; }, JADE_DARK, 31, { hairs: 40, dry: 1.05, op: 0.8, ...way });
};
function snakeHead(c: Pen) {
  const [x, y] = coil(1),
    X = rng(6);
  c.translate(x, y);
  c.rotate(-PI * 0.12 + 0.12);
  c.scale(K, K);
  const shape = () => {
    c.beginPath();
    c.moveTo(-5, -5.4);
    c.bezierCurveTo(2, -5.2, 4, -9.6, 10.5, -9);
    c.bezierCurveTo(17, -8.2, 22.5, -4.4, 23.5, -0.6);
    c.bezierCurveTo(23, 3.6, 17, 7.8, 10.5, 8.6);
    c.bezierCurveTo(4, 9.4, 2, 5.6, -5, 5.6);
    c.closePath();
  };
  c.strokeStyle = `rgb(${JADE})`;
  c.lineCap = 'round';
  c.lineWidth = 1.5;
  c.beginPath(); // the tongue
  c.moveTo(22, -0.4);
  c.quadraticCurveTo(27, -2.4, 30, -0.8);
  c.quadraticCurveTo(32, -3.4, 35.5, -5);
  c.moveTo(30, -0.8);
  c.quadraticCurveTo(33, 0.2, 36, 2.4);
  c.stroke();
  shape();
  c.fillStyle = `rgb(${JADE})`;
  c.fill();
  c.save();
  shape();
  c.clip();
  for (let k = 0; k < 34; k++) {
    const v = (X() - 0.5) * 18,
      u = X() * 14 - 6;
    c.strokeStyle = k % 3 ? `rgba(${JADE_DARK},${0.35 + 0.5 * X()})` : `rgba(214,228,226,${0.25 * X()})`;
    c.lineWidth = 0.15 + 0.5 * X();
    c.beginPath();
    c.moveTo(u, v);
    c.quadraticCurveTo(u + 8, v * 1.15, u + 11 + X() * 8, v * 0.5);
    c.stroke();
  }
  c.restore();
  for (const [col, x0, y0, rx, ry, turn] of [['#e9edf2', 13, 4.6, 2.5, 1.0, 0.42], ['#0b1a18', 13.4, 4.5, 0.75, 0.85, 0]] as const) {
    c.fillStyle = col;
    for (const e of [-1, 1]) {
      c.beginPath();
      c.ellipse(x0, e * y0, rx, ry, e * turn, 0, 7);
      c.fill();
    }
  }
}

/* ------------------------------------------------------------------ the moth, from its body out to the tips of the wings */
const AMBER = '204,128,20',
  UMBER = '92,50,8';
/** Pulls of the brush over the left wings, [x, y, width] in the glyph's box; the right side is their mirror. */
type Pull = (t: number) => number[];
const bow = (ax: number, ay: number, bx: number, by: number, cx: number, cy: number, w: number): Pull => (t) => {
  const u = 1 - t;
  return [(u * u * ax + 2 * u * t * bx + t * t * cx) * K, (u * u * ay + 2 * u * t * by + t * t * cy) * K, w * K * (0.55 + 0.6 * Math.sin(PI * (0.15 + 0.7 * t)))];
};
const UPPER = [bow(51, 45, 30, 14, 0, 17, 22), bow(51, 48, 30, 32, 2, 32, 24), bow(51, 50, 34, 52, 10, 52, 20)],
  LOWER = [bow(51, 52, 34, 58, 17, 76, 22), bow(51, 55, 42, 72, 22, 90, 22)];
const wings = (pulls: Pull[], from: number, to: number, rgb: string, dry: number, op = 1) => (c: Pen) => {
  const wing = new Path2D();
  wing.addPath(new Path2D(GLYPH.moth), new DOMMatrix().scale(K));
  for (const e of [1, -1]) {
    c.save();
    c.translate(S / 2, 0);
    c.scale(e, 1);
    c.translate(-S / 2, 0);
    c.clip(wing, 'evenodd');
    c.beginPath(); // this side only
    c.rect(0, 0, S / 2 + 3, S);
    c.clip();
    pulls.forEach((p, k) => brush(c, p, rgb, k * 5 + 3 + (e > 0 ? 0 : 40), { hairs: 46, dry, from, to, n: 90, op }));
    c.restore();
  }
};
const streaks = (c: Pen) => {
  wings([...UPPER, ...LOWER], 0, 1, UMBER, 1.15, 0.75)(c);
  // body and feelers
  brush(c, (t) => [50 * K, (36 + 34 * t) * K, 4.6 * K * Math.sin(PI * (0.12 + 0.8 * t))], '34,20,8', 7, { hairs: 22, dry: 0.2, n: 50 });
  for (const e of [-1, 1]) brush(c, (t) => [(50 + e * (1 + 14 * t ** 1.4)) * K, (35 - 25 * t + 3 * t * t) * K, (1.5 - 0.6 * t) * K], '34,20,8', 9 + e, { hairs: 9, dry: 0.15, n: 50 });
};
/** The eyes on its wings, and dust that has come off them. */
const dust = (c: Pen) => {
  const X = rng(12);
  for (const e of [-1, 1]) {
    for (const [r, col] of [[8.6, `rgb(${UMBER})`], [6, 'rgb(240,196,96)'], [3, 'rgb(26,16,8)']] as const) {
      c.fillStyle = col;
      c.beginPath();
      c.arc((50 + e * 26) * K, 33 * K, r * K, 0, 7);
      c.fill();
    }
  }
  for (let k = 0; k < 90; k++) {
    const a = X() * TAU,
      d = (30 + X() * 22) * K;
    c.fillStyle = `rgba(${AMBER},${0.3 + 0.5 * X()})`;
    c.beginPath();
    c.arc(S / 2 + Math.cos(a) * d, S * 0.48 + Math.sin(a) * d * 0.9, (0.2 + 0.8 * X() ** 3) * K, 0, 7);
    c.fill();
  }
};

/* ------------------------------------------------------------------ the quiet ones, in plain ink */
const GREY = '74,80,94';
const ring = (k: number) => (c: Pen) => brush(c, (t) => { const a = -0.55 + t * 5.35; return [(50 + Math.cos(a) * 36) * K, (50 + Math.sin(a) * 36) * K, 10 * K * (0.55 + 0.6 * Math.sin(t * PI))]; }, GREY, 14, { hairs: 46, dry: 0.6, n: 200, from: k / 4, to: (k + 1) / 4 });
const upright = (c: Pen) => brush(c, (t) => [(51 - 2 * t) * K, (24 + 54 * t) * K, 8 * K * (1.05 - 0.5 * t)], GREY, 5, { hairs: 34, dry: 0.45, n: 90 });
const level = (y: number, seed: number) => (c: Pen) => brush(c, (t) => [(14 + 72 * t) * K, (y + 1.6 - 5 * Math.sin(t * 2.6)) * K, 13 * K], GREY, seed, { hairs: 44, dry: 0.5, n: 90 });

export function signOf(st: Stage, which: 'viper' | 'moth' | 'stray' | 'even', size: number): Sign {
  if (which === 'viper') return sign(st, which, size, '30,150,125', [...Array.from({ length: COILS }, (_, k) => body(k)), snakeHead]);
  if (which === 'moth') return sign(st, which, size, '236,170,60', [wings(UPPER, 0, 0.5, AMBER, 0.4), wings(UPPER, 0.5, 1, AMBER, 0.4), wings(LOWER, 0, 0.5, AMBER, 0.4), wings(LOWER, 0.5, 1, AMBER, 0.4), streaks, dust]);
  if (which === 'stray') return sign(st, which, size, null, [ring(0), ring(1), ring(2), ring(3), upright]);
  return sign(st, which, size, null, [level(36, 3), level(64, 8)]);
}
