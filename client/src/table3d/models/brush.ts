// @ts-nocheck -- drawing code full of loose number lists; types would double its length without catching a mistake.
/** Brushwork on canvases: arcs and strokes of a worn brush, ink that bleeds, washes, paper. */
import { PI, rng, vnoise } from '../math';
import { flow } from './tools';

export const FONT = '"Protest Revolution", cursive';
export const canvas = (w, h, draw) => {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d'), w, h);
  return c;
};
/** A soft round light, for halos. */
export const glowFace = (rgb = '255,255,255', core = 0.12) =>
  canvas(128, 128, (c) => {
    const g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, `rgba(${rgb},1)`);
    g.addColorStop(core, `rgba(${rgb},.55)`);
    g.addColorStop(0.45, `rgba(${rgb},.13)`);
    g.addColorStop(1, `rgba(${rgb},0)`);
    c.fillStyle = g;
    c.fillRect(0, 0, 128, 128);
  });
/** An arc drawn by a worn brush: many hairs, each running dry at its own place. */
export function brushArc(c, x, y, r, w, rgb, a0, a1, seed, { hairs = 64, dry = 0.5, wob = 0.03, op = 1 } = {}) {
  const R = rng(seed);
  c.lineCap = 'round';
  for (let h = 0; h < hairs; h++) {
    const o = (h + 0.5) / hairs - 0.5, load = R(), s = a0 + R() * 0.05 + Math.abs(o) * 0.1, e = a1 - R() * 0.12 - Math.abs(o) * 0.12, n = 90;
    let on = false;
    c.strokeStyle = `rgba(${rgb},${op * (0.72 + 0.28 * R())})`;
    c.lineWidth = (w / hairs) * (1.3 + R() * 1.5);
    c.beginPath();
    for (let k = 0; k <= n; k++) {
      const u = k / n, a = s + (e - s) * u, press = 0.72 + 0.42 * Math.sin(u * PI * 0.92 + 0.35), rr = r * (1 + wob * Math.sin(a * 2 + seed)) + o * w * press;
      const gap = vnoise(h * 0.55 + seed, u * 13) + load * 0.22 < dry * (0.12 + u * u * 1.0);
      const px = x + Math.cos(a) * rr, py = y + Math.sin(a) * rr;
      if (gap) on = false;
      else if (on) c.lineTo(px, py);
      else { c.moveTo(px, py); on = true; }
    }
    c.stroke();
  }
  for (let k = 0; k < 16; k++) {
    const a = a1 - R() * 0.9, d = r + (R() - 0.3) * w * 2;
    c.fillStyle = `rgba(${rgb},${0.7 * op})`;
    c.beginPath();
    c.arc(x + Math.cos(a) * d, y + Math.sin(a) * d, w * (0.01 + 0.05 * R() ** 3), 0, 7);
    c.fill();
  }
}
/** Anything painted in ink: it bleeds a little into the paper and shows a few dry streaks. */
export function inked(c, w, h, paint, color, seed, { bleed = 7, dry = 0.35, tilt = -0.35 } = {}) {
  const f = c.getTransform().a || 1, layer = canvas(Math.round(w * f), Math.round(h * f), (x) => {
    x.scale(f, f);
    x.fillStyle = color;
    paint(x);
    x.globalCompositeOperation = 'destination-out';
    const R = rng(seed);
    x.translate(w / 2, h / 2);
    x.rotate(tilt);
    for (let k = 0; k < 90; k++) {
      x.fillStyle = `rgba(0,0,0,${dry * R()})`;
      x.fillRect((R() - 0.2) * w, (R() - 0.5) * h * 1.2, w * (0.1 + 0.34 * R()), 0.8 + 2.4 * R() ** 2);
    }
  });
  c.save();
  c.filter = `blur(${bleed}px)`;
  c.globalAlpha = 0.34;
  c.drawImage(layer, 0, 0, w, h);
  c.restore();
  c.drawImage(layer, 0, 0, w, h);
}
export const number = (x, n, px, py, size) => { x.font = `400 ${size}px ${FONT}`; x.textAlign = 'center'; x.textBaseline = 'alphabetic'; x.fillText(n, px, py); };
export function paper(c, x, y, w, h, r, tone, seed) {
  c.save();
  c.beginPath();
  c.roundRect(x, y, w, h, r);
  c.fillStyle = tone;
  c.fill();
  c.clip();
  const R = rng(seed);
  for (let k = 0; k < 60; k++) { c.strokeStyle = `rgba(90,92,100,${0.05 * R()})`; c.lineWidth = 1 + R(); const a = R() * w + x, b = R() * h + y; c.beginPath(); c.moveTo(a, b); c.lineTo(a + (R() - 0.5) * 60, b + (R() - 0.5) * 60); c.stroke(); }
  c.restore();
}
/** One wet stroke through points, thick in the middle, hairs parting where it runs dry. */
export function stroke(c, pts, w, rgb, op, seed, { hairs = 22, dry = 0.4 } = {}) {
  const R = rng(seed), P = flow(pts.map(([x, y]) => [x, y, 0]), 14), n = P.length - 1;
  c.lineCap = 'round';
  for (let h = 0; h < hairs; h++) {
    const o = (h + 0.5) / hairs - 0.5, load = R() * 0.3, e = 1 - R() * 0.12 - Math.abs(o) * 0.14;
    c.strokeStyle = `rgba(${rgb},${op * (0.6 + 0.4 * R())})`; c.lineWidth = (w / hairs) * (1.2 + R() * 1.6); c.beginPath();
    let on = false;
    for (let k = 0; k <= n * e; k++) {
      const u = k / n, a = P[Math.max(0, k - 1)], b = P[Math.min(n, k + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, q = o * w * Math.sin(PI * Math.min(1, 0.12 + u * 0.95)) ** 0.7, x = P[k][0] - ((b[1] - a[1]) / l) * q, y = P[k][1] + ((b[0] - a[0]) / l) * q;
      if (vnoise(h * 0.6 + seed, u * 11) + load < dry * (0.1 + u * u)) on = false; else if (on) c.lineTo(x, y); else { c.moveTo(x, y); on = true; }
    }
    c.stroke();
  }
}
/** A pale wash that dries with a darker rim. */
export function wash(c, x, y, r, rgb, op) {
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, `rgba(${rgb},${op * 0.55})`); g.addColorStop(0.86, `rgba(${rgb},${op * 0.7})`); g.addColorStop(0.95, `rgba(${rgb},${op})`); g.addColorStop(1, `rgba(${rgb},0)`);
  c.fillStyle = g; c.fillRect(x - r, y - r, 2 * r, 2 * r);
}
