// @ts-nocheck -- drawing code full of loose number lists; types would double its length without catching a mistake.
/** Pictures on cards, scrolls and pebbles, all brushed on a canvas. The table and the page use the same ones. */
import { PI, rng, TAU } from '../math';
import { glyph, MASKER_MARK } from '../glyphs';
import { t } from '../../shared/i18n';
import { brushArc, canvas, FONT, inked, number, paper, stroke, wash } from './brush';
import { WET } from './tools';

const WASH = { moth: '224,150,34', viper: '24,140,118', stray: '120,124,132' };
const W = 348, H = 492, FINE = 1.6; // pictures are drawn in a 348 x 492 box, FINE times as sharp
const sheet = (draw, w = W, h = H) => canvas(Math.round(w * FINE), Math.round(h * FINE), (c) => { c.scale(FINE, FINE); draw(c); });
const MIST = '92,100,118';
/** What stands behind each role's symbol: a small ink landscape, faint enough to leave the symbol alone. */
const BACK = {
  // a big moon over tiled eaves
  lookout(c) { wash(c, 196, 150, 122, MIST, 0.3); stroke(c, [[6, 282], [90, 262], [200, 286], [342, 246]], 20, '40,44,54', 0.5, 3); for (let k = 0; k < 9; k++) stroke(c, [[26 + k * 37, 276 - 9 * Math.sin(k)], [18 + k * 38, 306 - 8 * Math.sin(k)]], 6, '40,44,54', 0.4, k + 5, { hairs: 7 }); },
  // smoke that turns into signs
  diviner(c) { wash(c, 174, 196, 104, MIST, 0.24); stroke(c, [[74, 296], [44, 220], [98, 160], [52, 96], [88, 34]], 17, MIST, 0.6, 7); stroke(c, [[278, 296], [308, 226], [250, 172], [300, 108], [262, 30]], 14, MIST, 0.55, 9); stroke(c, [[174, 34], [206, 20], [198, 6]], 8, MIST, 0.5, 11, { hairs: 9 }); },
  // wind and leaves
  masker(c) { for (const [y, s, b] of [[62, 3, -26], [122, 5, 30], [214, 8, -24], [276, 9, 22]]) stroke(c, [[-6, y + 18], [90, y + b], [220, y - b], [354, y - 12]], 13, MIST, 0.46, s, { dry: 0.7 }); const R = rng(4); for (let k = 0; k < 11; k++) { const x = 20 + R() * 308, y = 24 + R() * 270, a = R() * 6; stroke(c, [[x, y], [x + 13 * Math.cos(a), y + 13 * Math.sin(a)]], 8, '40,44,54', 0.5, k + 30, { hairs: 7, dry: 0.1 }); } },
  // a thin moon, long clouds
  sleeper(c) { wash(c, 236, 92, 62, MIST, 0.38); wash(c, 214, 80, 54, '251,250,246', 1.3); for (const [y, x0, x1, s] of [[112, 10, 190, 2], [214, 150, 344, 4], [262, 4, 230, 6], [286, 170, 344, 7]]) stroke(c, [[x0, y], [(x0 + x1) / 2, y - 12], [x1, y + 3]], 20, MIST, 0.42, s, { dry: 0.8 }); },
  // one cut across the paper
  shade(c) { stroke(c, [[352, -6], [250, 116], [124, 226], [-16, 312]], 74, '48,52,63', 0.36, 6, { hairs: 60, dry: 1.05 }); const R = rng(8); for (let k = 0; k < 22; k++) { c.fillStyle = `rgba(48,52,63,${0.25 + 0.4 * R()})`; c.beginPath(); c.arc(20 + R() * 130, 190 + R() * 120, 1 + 5 * R() ** 3, 0, 7); c.fill(); } },
  moth(c) { const R = rng(12); for (let k = 0; k < 40; k++) { const a = R() * TAU, d = 70 + R() * 90; c.fillStyle = `rgba(150,96,14,${0.12 + 0.3 * R()})`; c.beginPath(); c.arc(174 + Math.cos(a) * d, 178 + Math.sin(a) * d * 0.95, 1.2 + 3.2 * R() ** 2, 0, 7); c.fill(); } },
  viper(c) { for (const [x, h, b, s] of [[62, 150, 26, 1], [84, 200, 16, 2], [282, 180, -22, 3], [300, 130, -30, 4], [264, 120, -8, 5]]) stroke(c, [[x, 330], [x + b * 0.2, 330 - h * 0.5], [x + b, 330 - h]], 9, '16,96,82', 0.42, s, { hairs: 9, dry: 0.5 }); },
  stray(c) { stroke(c, [[50, 320], [150, 306], [300, 326]], 14, MIST, 0.5, 2, { dry: 0.8 }); },
  // rings on still water
  mirror(c) { wash(c, 174, 190, 128, MIST, 0.26); for (const [r, s] of [[96, 3], [126, 6], [154, 9]]) brushArc(c, 174, 190, r, 9, MIST, 0.4 * s, 0.4 * s + 5, s, { hairs: 9, dry: 0.75, op: 0.6 }); },
  // rain that falls straight down
  martyr(c) { wash(c, 174, 176, 118, MIST, 0.26); const R = rng(17); for (let k = 0; k < 17; k++) { const x = 26 + k * 18.5, y = 18 + R() * 130; stroke(c, [[x, y], [x - 2, y + 60], [x - 1, y + 90 + 90 * R()]], 7, MIST, 0.5, k + 2, { hairs: 7, dry: 0.6 }); } },
  // threads that all lead to one hand
  mastermind(c) { for (let k = 0; k < 9; k++) { const a = -2.75 + k * 0.29; stroke(c, [[174, 330], [174 + Math.cos(a) * 120, 330 + Math.sin(a) * 130], [174 + Math.cos(a) * 340, 330 + Math.sin(a) * 320]], 6, MIST, 0.55, k + 3, { hairs: 6, dry: 0.55 }); } wash(c, 174, 170, 108, MIST, 0.24); },
};
/** A word along the edge; it gets smaller rather than longer than `room`. */
const small = (x, text, px, py, size, turn = 0, room = 210) => { x.save(); x.translate(px, py); x.rotate(turn); x.font = `400 ${size}px ${FONT}`; x.textAlign = 'center'; x.textBaseline = 'middle'; const w = x.measureText(text).width; if (w > room) x.scale(room / w, room / w); x.fillText(text, 0, 0); x.restore(); };
const DARK = '#101115', SOFT = '#4a4e58';
export const art = {
  /** A ninja card: symbol, number and as many dots; a Masker also shows what it does. The three special cards have a name instead. */
  card: (id) => sheet((c) => {
    const n = +id.slice(-1) || 0, role = n ? id.slice(0, -1) : id, mark = role === 'masker' ? MASKER_MARK[n - 1] : null;
    paper(c, 3, 3, W - 6, H - 6, 16, n ? '#fbfaf6' : '#eceef1', n);
    c.save(); c.beginPath(); c.roundRect(3, 3, W - 6, H - 6, 16); c.clip(); BACK[role](c); c.restore();
    c.strokeStyle = 'rgba(20,22,28,.55)'; c.lineWidth = 2; c.beginPath(); c.roundRect(13, 13, W - 26, H - 26, 9); c.stroke();
    if (!n) {
      c.lineWidth = 6; c.beginPath(); c.roundRect(22, 22, W - 44, H - 44, 6); c.stroke();
      inked(c, W, H, (x) => glyph(x, role, W / 2, 190, 236), DARK, role.length * 5);
      inked(c, W, H, (x) => small(x, t(`special.${role}`), W / 2, 400, 74, 0, W - 84), DARK, 5, { bleed: 2, dry: 0.25 });
      return;
    }
    inked(c, W, H, (x) => { glyph(x, role, W / 2, 166, 250); number(x, n, mark ? W / 2 - 42 : W / 2, 462, 196); if (mark) glyph(x, mark, W / 2 + 58, 398, 96); }, DARK, n * 7 + role.length);
    inked(c, W, H, (x) => small(x, t(mark ? `mask.${mark}` : `role.${role}`), W - 34, 372, 33, PI / 2), SOFT, 5, { bleed: 1, dry: 0.2 });
    inked(c, W, H, (x) => { for (let k = 0; k < n; k++) { x.beginPath(); x.arc(35, 450 - k * 23, 7.5, 0, 7); x.fill(); } }, SOFT, 8, { bleed: 1, dry: 0 });
  }),
  cardBack: () => sheet((c) => {
    paper(c, 3, 3, W - 6, H - 6, 16, '#1c1d22', 3);
    c.save(); c.beginPath(); c.roundRect(18, 18, W - 36, H - 36, 8); c.clip();
    for (let k = 0; k < 13; k++) stroke(c, [[-10, 26 + k * 40], [110, 10 + k * 40], [230, 40 + k * 40], [360, 20 + k * 40]], 9, '120,128,146', 0.2, k + 3, { hairs: 8, dry: 0.7 });
    c.restore();
    c.strokeStyle = 'rgba(240,242,246,.75)'; c.lineWidth = 7; c.beginPath(); c.roundRect(15, 15, W - 30, H - 30, 9); c.stroke();
    brushArc(c, W / 2, H / 2, 92, 46, '240,242,246', 0.7, 6.1, 4, { hairs: 60, dry: 0.55 });
  }),
  // A hanging scroll: black rollers with pale ends, narrower paper between them, its silk border and hanging tape.
  scroll(c, tone, seed) {
    paper(c, 34, 30, W - 68, H - 60, 0, tone, seed);
    for (const y of [46, H - 66]) { c.fillStyle = '#5b606b'; c.fillRect(34, y, W - 68, 20); c.fillStyle = 'rgba(240,242,246,.5)'; for (let k = 0; k < 14; k++) c.fillRect(38 + k * 20, y + 8, 11, 3.5); }
    c.fillStyle = '#5b606b'; for (const x of [100, W - 114]) c.fillRect(x, 60, 14, 44);
    for (const y of [4, H - 46]) {
      const g = c.createLinearGradient(0, y, 0, y + 42); g.addColorStop(0, '#0b0c0f'); g.addColorStop(0.3, '#3a3d46'); g.addColorStop(0.55, '#121317'); g.addColorStop(1, '#050608');
      c.fillStyle = g; c.beginPath(); c.roundRect(2, y, W - 4, 42, 21); c.fill();
      const e = c.createLinearGradient(0, y, 0, y + 42); e.addColorStop(0, '#8d929c'); e.addColorStop(0.3, '#e4e7ec'); e.addColorStop(1, '#6a6f7a');
      c.fillStyle = e; for (const x of [2, W - 26]) { c.beginPath(); c.roundRect(x, y, 24, 42, 10); c.fill(); }
    }
  },
  house: (house, n) => sheet((c) => {
    art.scroll(c, '#fbfaf6', 9);
    c.save(); c.beginPath(); c.rect(34, 66, W - 68, H - 132); c.clip();
    const R = rng(house.length * 5);
    for (let k = 0; k < 22; k++) { const x = W / 2 + (R() - 0.5) * 150, y = 186 + (R() - 0.5) * 150, r = 50 + R() * 74, g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, `rgba(${WASH[house]},.2)`); g.addColorStop(0.6, `rgba(${WASH[house]},.15)`); g.addColorStop(1, `rgba(${WASH[house]},0)`); c.fillStyle = g; c.fillRect(0, 0, W, H); }
    BACK[house](c);
    c.restore();
    inked(c, W, H, (x) => { glyph(x, house, W / 2, 188, 220); number(x, n, W / 2, 414, 138); }, '#101115', n + 40);
    inked(c, W, H, (x) => small(x, t(`house.${house}`).replace(/^the /, ''), W - 58, 356, 34, PI / 2, 170), `rgb(${WASH[house].split(',').map((v) => Math.round(v * 0.62)).join()})`, 5, { bleed: 1, dry: 0.2 });
  }),
  houseBack: () => sheet((c) => {
    art.scroll(c, '#a4a9b1', 12);
    const g = c.createLinearGradient(0, 66, 0, H - 66);
    g.addColorStop(0, 'rgba(40,44,54,.62)'); g.addColorStop(0.5, 'rgba(40,44,54,.08)'); g.addColorStop(1, 'rgba(40,44,54,.34)');
    c.fillStyle = g; c.fillRect(34, 66, W - 68, H - 132);
    c.save(); c.beginPath(); c.rect(34, 66, W - 68, H - 132); c.clip(); for (const [y, s] of [[150, 2], [330, 4], [392, 6]]) stroke(c, [[20, y], [130, y - 26], [230, y + 14], [330, y - 12]], 30, '40,44,54', 0.3, s, { hairs: 24, dry: 0.8 }); c.restore();
    inked(c, W, H, (x) => { x.beginPath(); x.roundRect(W / 2 - 66, H / 2 - 66, 132, 132, 14); x.moveTo(W / 2 + 40, H / 2 - 24); x.arc(W / 2, H / 2, 46, -0.55, 0.55, true); x.arc(W / 2 + 22, H / 2, 32, 0.8, -0.8, false); x.fill('evenodd'); }, '#17181c', 31, { dry: 0.6 });
  }),
  pebble: (paint, seed) => sheet((c) => {
    const g = c.createRadialGradient(62, 52, 8, 80, 80, 78);
    g.addColorStop(0, '#ffffff'); g.addColorStop(0.7, '#eceef1'); g.addColorStop(0.92, '#c9cdd5'); g.addColorStop(1, '#9da2ad');
    c.fillStyle = g; c.beginPath(); c.arc(80, 80, 77, 0, 7); c.fill();
    c.save(); c.clip(); for (const [y, s] of [[34, 1], [118, 5]]) stroke(c, [[2, y + 12], [60, y - 8], [110, y + 10], [160, y - 6]], 7, '130,137,152', 0.35, s + seed, { hairs: 7, dry: 0.7 }); c.restore();
    inked(c, 160, 160, paint, '#121317', seed, { bleed: 3, dry: 0.3 });
  }, 160, 160),
  /** An Honor pebble worth v. */
  token: (v) => art.pebble((x) => number(x, v, 80, 126, 128), v),
  tokenBack: () => art.pebble((x) => { x.beginPath(); x.ellipse(82, 80, 34, 25, -0.5, 0, 7); x.fill(); }, 8),
  /** Colours and material of their sides. */
  edge: '#e9e9e6', plaqueEdge: '#101114', tokenEdge: '#d9dce1', mat: WET,
};

