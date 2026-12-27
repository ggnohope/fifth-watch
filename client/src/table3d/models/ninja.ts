// @ts-nocheck -- drawing code full of loose number lists; types would double its length without catching a mistake.
/* A jointed ninja, drawn with a Geo: a small skeleton (two-bone limbs that reach for their targets), limbs swept along
   it with folds, cloth that is pushed off the body, wound wrappings, and gear. Feet on y = 0, facing +z, about 1 tall
   when standing. The figure's right hand is at -x. */
import { lod, STRIDE } from '../geo';
import { clamp, cross, dot, fbm, lerp, M, mixc, norm, PI, smooth, sub, TAU, vnoise } from '../math';

const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const mix3 = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
const len = (a) => Math.hypot(a[0], a[1], a[2]);
const pt = (m, p) => M.pt(m, p).slice(0, 3);
const turn = (m, p) => sub(pt(m, p), pt(m, [0, 0, 0]));
const dark = (c, t) => mixc(c, '#0a0a10', t), pale = (c, t) => mixc(c, '#fff8ea', t);
/** How finely everything is cut: number of steps, for a wish of n at full detail. */
let detail = 0.55;
const cut = (n, least = 3) => Math.max(least, Math.round(n * detail));
/** A point on a smooth line through P, v in 0..1. */
const flow = (P, v) => {
  const s = clamp(v) * (P.length - 1), k = Math.min(P.length - 2, Math.floor(s)), t = s - k, a = P[Math.max(0, k - 1)], b = P[k], c = P[k + 1], d = P[Math.min(P.length - 1, k + 2)];
  return [0, 1, 2].map((q) => 0.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t * t + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t * t * t));
};
const line = (P, n = 14) => Array.from({ length: n + 1 }, (_, k) => flow(P, k / n));
/** Origin o, own y along y, own z as near z as it goes. */
const basis = (o, y, z) => { y = norm(y); const x = norm(cross(y, z)); z = cross(x, y); return [...x, 0, ...y, 0, ...z, 0, ...o, 1]; };
/** Where the elbow or knee goes, bending towards pole. */
function joint(a, b, l1, l2, pole) {
  const ab = sub(b, a), d = clamp(len(ab), 1e-3, (l1 + l2) * 0.999), u = norm(ab), x = (d * d + l1 * l1 - l2 * l2) / (2 * d), h = Math.sqrt(Math.max(0, l1 * l1 - x * x));
  return add(add(a, u, x), norm(sub(pole, u.map((q) => q * dot(pole, u)))), h);
}
/** Skin over a line P; side is a direction across it. sec(v, a) gives the reach to the front (a = 0) and to the side. */
function sweep(g, P, side, sec, nu, nv, { colf, cap = 3, exact } = {}) {
  if (!exact) { nu = cut(nu, 5); nv = cut(nv, 4); }
  const c0 = cap & 1, c1 = cap & 2 ? 1 : 0, rows = nv + c0 + c1;
  const fr = Array.from({ length: rows + 1 }, (_, j) => {
    const v = clamp((j - c0) / nv), k = (c0 && j === 0) || (c1 && j === rows) ? 0 : 1, T = norm(sub(flow(P, Math.min(1, v + 0.02)), flow(P, Math.max(0, v - 0.02)))), Y = norm(sub(side, T.map((q) => q * dot(side, T))));
    return [v, k, flow(P, v), cross(T, Y), Y];
  });
  return g.surf((u, w) => {
    const [v, k, C, X, Y] = fr[Math.round(w * rows)], a = u * TAU, [f, s] = k ? sec(v, a) : [0, 0], p = Math.cos(a) * f, q = Math.sin(a) * s;
    return [C[0] + X[0] * p + Y[0] * q, C[1] + X[1] * p + Y[1] * q, C[2] + X[2] * p + Y[2] * q];
  }, nu, rows, { exact: true, closeU: true, colf: colf && ((u, w) => colf(fr[Math.round(w * rows)][0], u * TAU)) });
}
const round = (r) => (v, a) => { const q = typeof r === 'function' ? r(v, a) : r; return [q, q]; };
/** Cloth with a thickness: f(s, t) is a point of the sheet, s across, t along. */
function cloth(g, f, th, ns, nt, colf) {
  ns = cut(ns, 2); nt = cut(nt, 2);
  const P = [], n = [];
  for (let j = 0; j <= nt; j++) for (let i = 0; i <= ns; i++) P.push(f(i / ns, j / nt));
  const at = (i, j) => P[clamp(j, 0, nt) * (ns + 1) + clamp(i, 0, ns)];
  for (let j = 0; j <= nt; j++) for (let i = 0; i <= ns; i++) n.push(norm(cross(sub(at(i + 1, j), at(i - 1, j)), sub(at(i, j + 1), at(i, j - 1)))));
  return g.surf((u, v) => {
    const k = Math.round(u * 2 * ns) % (2 * ns), out = k <= ns, i = out ? k : 2 * ns - k, j = Math.round(v * nt), q = j * (ns + 1) + i, e = (j === nt || i === 0 || i === ns ? 0.12 : 0.5) * th * (out ? 1 : -1);
    return add(P[q], n[q], e);
  }, 2 * ns, nt, { exact: true, closeU: true, flip: true, colf: colf && ((u, v) => { const k = Math.round(u * 2 * ns) % (2 * ns), out = k <= ns; return colf(out ? k / ns : 2 - k / ns, v, out); }) });
}
const loop = (r1, r2 = r1, wish = 18, n = cut(wish, 8)) => Array.from({ length: n + 1 }, (_, k) => { const a = (k / n) * TAU; return [Math.sin(a) * r1, 0, Math.cos(a) * r2]; });
const cord = (g, P, r, seg = 6, n = 14) => g.tube(line(P, cut(n, 6)), r, cut(seg, 4));

/* ------------------------------------------------------------------ stances */
export const FIT = { hood: 'stand', cone: 'lean', topknot: 'fallen', horns: 'guard', wide: 'draw', tail: 'crouch', ribbon: 'kneel', basket: 'flute', fox: 'stars', crest: 'plant', veil: 'brim' };
/**
 * D: lengths of the body. Every stance gives the hips, the lean of the trunk, the feet [x, z, turn, heel up, lift] (null: that
 * knee is on the ground, knee: how high the hips are over it) and the hands. gust: wind of its own movement; fall and flare:
 * how the cloak hangs and spreads; out: how far the blade is drawn from the scabbard.
 */
const STANCE = {
  stand: (D) => ({ hip: [0.01, D.ank + D.leg * 0.982, 0], twist: 0.24, lean: 0.03, head: [-0.42, 0.02], feet: [[D.hw * 1.6, D.leg * 0.16, 0.35], [-D.hw * 1.6, -D.leg * 0.12, -0.6]], sword: 'hip', hands: ['saya', { c: [-D.sw - 0.05, D.trunk * 0.02, 0.05], grip: 'rest' }] }),
  lean: (D) => ({ hip: [0.02, D.ank + D.leg * 0.955, -0.06], twist: -0.2, lean: 0.2, roll: 0.06, head: [0.3, 0.02], feet: [[D.hw * 1.8, D.leg * 0.05, 0.5], [-D.hw * 1.0, -D.leg * 0.34, -0.35, 0.3]], sword: 'back', staff: [-0.15, 0.2], hands: [{ staff: 0.6 }, { staff: 0.74 }] }),
  bow: (D) => ({ hip: [0, D.ank + D.leg * 0.97, -0.08], twist: 0, lean: 0.8, head: [0, -0.2], feet: [[D.hw * 1.3, 0, 0.25], [-D.hw * 1.3, 0, -0.25]], sword: 'back', hands: [{ c: [D.sw * 0.7, D.trunk * 0.1, 0.17], grip: 'rest' }, { c: [-D.sw * 0.7, D.trunk * 0.1, 0.17], grip: 'rest' }] }),
  draw: (D) => ({ hip: [0, D.ank + D.leg * 0.8, -0.03], twist: 0.5, lean: 0.36, head: [-0.48, -0.2], feet: [[D.leg * 0.36, -D.leg * 0.56, 0.95], [-D.leg * 0.28, D.leg * 0.46, -0.1]], sword: 'hip', hands: ['saya', 'hilt'] }),
  guard: (D) => ({ hip: [0, D.ank + D.leg * 0.85, -0.02], twist: -0.42, lean: 0.12, head: [0.36, 0.02], feet: [[D.leg * 0.26, D.leg * 0.44, 0.15], [-D.leg * 0.34, -D.leg * 0.46, -0.95]], sword: 'hands', blade: { at: [-0.02, D.trunk * 0.66, 0.2 + D.sw * 0.4], up: [0.4, 0.84, 0.3] }, hands: ['pommel', 'hilt'] }),
  crouch: (D) => ({ hip: [0, D.ank + D.leg * 0.47, -D.leg * 0.2], twist: -0.3, lean: 0.98, head: [0.24, -0.66], feet: [[D.leg * 0.38, D.leg * 0.3, 0.45], [-D.leg * 0.36, -D.leg * 0.44, -0.5, 0.7]], sword: 'back', short: 'hand', hands: [{ f: [D.leg * 0.1, D.leg * 0.66], grip: 'flat' }, { c: [-D.sw - D.arm * 0.66, D.trunk * 0.86, -D.arm * 0.4], grip: 'fist' }] }),
  kneel: (D) => ({ knee: 1, twist: -0.12, lean: 0.42, head: [0.12, -0.2], feet: [[D.hw * 1.6, D.leg * 0.42, 0.15], null], sword: 'back', hands: [{ knee: 0 }, { f: [-D.sw * 1.1, D.leg * 0.36], grip: 'fist' }] }),
  perch: (D) => ({ hip: [0, D.ank + D.leg * 0.42, -D.leg * 0.3], twist: 0.1, lean: 0.52, head: [-0.1, -0.38], feet: [[D.leg * 0.32, D.leg * 0.1, 0.5], [-D.leg * 0.32, 0, -0.5]], sword: 'back', hands: [{ knee: 0, in: 1 }, { knee: 1, in: 1 }] }),
  kneelDraw: (D) => ({ knee: 1, twist: 0.4, lean: 0.3, head: [-0.42, -0.12], feet: [[D.hw * 1.8, D.leg * 0.46, 0.3], null], sword: 'hip', hands: ['saya', 'hilt'] }),
  crouchGuard: (D) => ({ hip: [0, D.ank + D.leg * 0.54, -D.leg * 0.14], twist: -0.25, lean: 0.3, head: [0.2, -0.16], feet: [[D.leg * 0.44, D.leg * 0.24, 0.55], [-D.leg * 0.44, -D.leg * 0.22, -0.6]], sword: 'hands', blade: { at: [-0.05, D.trunk * 0.6, 0.17 + D.sw * 0.6], up: [0.62, 0.74, 0.12] }, hands: ['pommel', 'hilt'] }),
  flute: (D) => ({ hip: [0, D.ank + D.leg * 0.98, -0.02], twist: 0.1, lean: 0.1, head: [-0.05, 0.12], feet: [[D.hw * 1.1, D.leg * 0.12, 0.3], [-D.hw * 1.1, -D.leg * 0.06, -0.3]], sword: 'back', flute: 1, hands: [{ bar: 0.2 }, { bar: 0.31 }] }),
  stars: (D) => ({ hip: [0, D.ank + D.leg * 0.74, -0.03], twist: -0.7, lean: 0.22, head: [0.66, -0.12], feet: [[D.leg * 0.2, D.leg * 0.56, 0.05], [-D.leg * 0.3, -D.leg * 0.5, -1.1]], sword: 'back', star: 1, hands: [{ f3: [0.1, 0.72, 0.33], grip: 'flat' }, { c: [-D.sw - 0.13, D.trunk * 1.18, -0.06], grip: 'fist' }] }),
  plant: (D) => ({ hip: [0, D.ank + D.leg * 0.95, -0.03], twist: 0, lean: 0.06, head: [0, 0.08], feet: [[D.leg * 0.3, 0, 0.45], [-D.leg * 0.3, 0, -0.45]], sword: 'plant', hands: ['pommel', 'hilt'] }),
  brim: (D) => ({ hip: [0, D.ank + D.leg * 0.95, 0], twist: -0.2, lean: 0.1, head: [0.2, 0.16], feet: [[D.hw * 0.7, D.leg * 0.36, 0.1], [-D.hw * 0.7, -D.leg * 0.34, -0.2, 0.5]], sword: 'hip', hands: ['saya', { h: [-1.75, 0.62, 0.75], grip: 'rest' }] }),
  // the attack, picture by picture
  ready: (D) => ({ hip: [0, D.ank + D.leg * 0.6, -0.04], twist: 0.6, lean: 0.62, head: [-0.56, -0.42], feet: [[D.leg * 0.3, -D.leg * 0.7, 0.8, 0.35], [-D.leg * 0.26, D.leg * 0.5, -0.05]], sword: 'hip', hands: ['saya', 'hilt'] }),
  run: (D) => ({ hip: [0, D.ank + D.leg * 0.86, 0], twist: 0.12, lean: 0.82, head: [-0.08, -0.62], gust: [0, 0.1, -2.1], fall: 0.34, feet: [[D.hw * 0.8, -D.leg * 0.78, 0.1, 1.0, 0.02], [-D.hw * 0.9, D.leg * 0.6, 0, -0.35, D.leg * 0.2]], sword: 'hands', blade: { at: [-D.sw - 0.1, 0.16, -0.17], up: [-0.3, 0.12, -1] }, hands: [{ c: [D.sw + 0.07, D.trunk * 0.34, -0.2], grip: 'flat' }, 'hilt'] }),
  run2: (D) => ({ ...STANCE.run(D), feet: [[D.hw * 0.9, D.leg * 0.58, 0, -0.35, D.leg * 0.2], [-D.hw * 0.8, -D.leg * 0.78, -0.1, 1.0, 0.02]], twist: -0.1, head: [0.12, -0.62] }),
  leap: (D) => ({ hip: [0, 1.04, 0], twist: 0.16, lean: 0.42, head: [-0.12, -0.12], gust: [0, 0.16, -1.25], fall: 0.42, flare: 0.36, ankles: [[D.hw * 2.4, 1.04 - D.leg * 0.44, -D.leg * 0.34], [-D.hw * 1.6, 1.04 - D.leg * 0.66, D.leg * 0.26]], poles: [[0.5, 0.3, 1], [-0.3, 0.4, 1]], toes: [[0.3, 0.9], [-0.1, 0.7]], sword: 'hands', blade: { at: [-0.05, D.trunk + 0.18, 0.16], up: [-0.62, 0.78, -0.12] }, hands: ['pommel', 'hilt'] }),
  strike: (D) => ({ hip: [0, 0.74, 0], twist: -0.1, lean: 0.74, head: [0.05, -0.55], gust: [0, 0.7, -1.5], fall: 0.3, ankles: [[D.hw * 2.0, 0.74 - D.leg * 0.32, -D.leg * 0.62], [-D.hw * 1.4, 0.74 - D.leg * 0.74, D.leg * 0.5]], poles: [[0.4, -0.2, 1], [-0.2, 0.4, 1]], toes: [[0.2, 1.1], [0, 0.1]], sword: 'hands', blade: { at: [-D.sw - 0.14, 0.24, 0.2], up: [-0.86, 0.42, 0.28] }, hands: [{ c: [D.sw + 0.16, D.trunk * 0.7, -0.12], grip: 'flat' }, 'hilt'] }),
  slash: (D) => ({ hip: [0, D.ank + D.leg * 0.52, 0.02], twist: -0.42, lean: 0.72, head: [0.2, -0.5], gust: [0.1, 0.2, -0.85], fall: 0.75, feet: [[D.leg * 0.22, -D.leg * 0.86, 0.5, 0.6], [-D.leg * 0.14, D.leg * 0.66, -0.05]], sword: 'hands', blade: { at: [-D.sw - 0.17, 0.12, 0.23], up: [-0.8, -0.1, 0.6] }, hands: ['saya', 'hilt'] }),
  rise: (D) => ({ hip: [0, D.ank + D.leg * 0.95, 0], twist: 0.08, lean: 0.05, head: [-0.05, 0.2], feet: [[D.leg * 0.16, -D.leg * 0.24, 0.5], [-D.leg * 0.16, D.leg * 0.26, -0.1]], sword: 'hands', blade: { at: [-D.sw - 0.13, 0.03, 0.1], up: [-0.42, -0.34, 0.84] }, hands: ['saya', 'hilt'] }),
  // a slow walk with the blade out, and an execution
  walk: (D) => ({ hip: [0, D.ank + D.leg * 0.95, 0], twist: 0.16, lean: 0.12, head: [-0.12, 0.06], gust: [0, 0, -0.35], feet: [[D.hw * 1.1, -D.leg * 0.38, 0.15, 0.65], [-D.hw * 1.1, D.leg * 0.36, -0.05, -0.12]], sword: 'hands', blade: { at: [-D.sw - 0.12, 0.05, 0.06], up: [-0.36, -0.42, 0.8] }, hands: [{ c: [D.sw + 0.05, D.trunk * 0.16, 0.12], grip: 'rest' }, 'hilt'] }),
  walk2: (D) => ({ ...STANCE.walk(D), twist: -0.1, head: [0.12, 0.06], feet: [[D.hw * 1.1, D.leg * 0.36, 0.05, -0.12], [-D.hw * 1.1, -D.leg * 0.38, -0.15, 0.65]], hands: [{ c: [D.sw + 0.05, D.trunk * 0.1, -0.05], grip: 'rest' }, 'hilt'] }),
  raised: (D) => ({ hip: [0, D.ank + D.leg * 0.94, -0.02], twist: -0.1, lean: -0.08, head: [0.12, 0.22], feet: [[D.leg * 0.2, D.leg * 0.24, 0.2], [-D.leg * 0.24, -D.leg * 0.26, -0.6]], sword: 'hands', blade: { at: [-0.03, D.trunk + 0.3, 0.05], up: [-0.12, 0.62, -0.78] }, hands: ['pommel', 'hilt'] }),
  chop: (D) => ({ hip: [0, D.ank + D.leg * 0.74, 0.05], twist: 0.06, lean: 0.62, head: [-0.05, -0.1], gust: [0, 0.5, -0.6], feet: [[D.leg * 0.22, D.leg * 0.46, 0.15], [-D.leg * 0.26, -D.leg * 0.44, -0.5, 0.35]], sword: 'hands', blade: { at: [-0.04, 0.1, 0.34], up: [-0.1, -0.42, 0.9] }, hands: ['pommel', 'hilt'] }),
  sheathe: (D) => ({ hip: [0, D.ank + D.leg * 0.965, 0], twist: 0.24, lean: 0.14, head: [-0.16, 0.44], feet: [[D.hw * 1.2, -D.leg * 0.12, 0.45], [-D.hw * 1.2, D.leg * 0.12, -0.2]], sword: 'hip', out: 0.2, hands: ['saya', 'hilt'] }),
  sheathed: (D) => ({ ...STANCE.sheathe(D), out: 0, head: [-0.1, 0.5] }),
  // and who it is meant for
  startled: (D) => ({ hip: [0, D.ank + D.leg * 0.88, 0], twist: -0.75, lean: -0.05, head: [0.95, 0.02], feet: [[D.leg * 0.32, D.leg * 0.16, 0.3], [-D.leg * 0.3, -D.leg * 0.22, -1.1]], sword: 'hip', hands: [{ c: [D.sw + 0.1, D.trunk * 0.8, 0.2], grip: 'flat', d: [0.2, 0.75, 0.5], n: [0, -0.5, 1] }, { c: [0.0, D.trunk * 0.3, 0.2], grip: 'rest' }] }),
  struck: (D) => ({ hip: [0, D.ank + D.leg * 0.86, 0.05], twist: 0.2, lean: -0.62, head: [0.1, -0.5], feet: [[D.leg * 0.24, D.leg * 0.12, 0.35], [-D.leg * 0.2, -D.leg * 0.34, -0.4, 0.6]], sword: 'hip', hands: [{ c: [D.sw + 0.24, D.trunk * 0.98, -0.08], grip: 'rest' }, { c: [-D.sw - 0.13, D.trunk * 1.5, 0.02], grip: 'rest' }] }),
  knees: (D) => ({ knee: 0.72, twist: 0.12, lean: 0.4, roll: 0.08, head: [0.1, 0.5], feet: [null, null], sword: 'hip', hands: [{ c: [D.sw + 0.02, -0.02, 0.05], grip: 'rest' }, { c: [-D.sw - 0.02, 0.0, 0.03], grip: 'rest' }] }),
  slump: (D) => ({ ...STANCE.knees(D), knee: 0.62, lean: 0.86, roll: 0.34, head: [0.2, 0.55], hands: [{ c: [D.sw + 0.02, -0.03, 0.12], grip: 'rest' }, { f: [-D.sw * 1.9, D.leg * 0.5], grip: 'flat' }] }),
  fallen: (D) => ({ lying: 1, hip: [0, 0.078 * D.b, 0], twist: 0, lean: PI / 2 + 0.03, head: [1.15, 0], drop: [0.1, -0.35, -1], ankles: [[D.leg * 0.24, 0.05 * D.b, -D.leg * 0.9], [-D.leg * 0.42, 0.05 * D.b, -D.leg * 0.52]], poles: [[0.3, 0.2, -0.2], [-1, 0.05, 0.4]], sword: 'none', hands: [{ w: [D.sw + D.arm * 0.42, 0.035, D.trunk * 0.52], pole: [1, 0.2, -0.2], grip: 'flat' }, { w: [-D.sw - 0.03, 0.035, D.trunk + D.arm * 0.72], pole: [-1, 0.2, -0.2], grip: 'flat' }] }),
};

/**
 * look: head (its height; 0.155 is lean and grown-up, 0.31 a toy), bulk, colours (cloth, cloth2, wrap, skin, hatCol, hair,
 * metal, gold), cloak 0..1, snow, wind [x, y, z] in the figure's own space, ink, glow (own light of scarf and face),
 * weave (texture of the cloth). floor(x, z): height of what it stands on.
 */
export function ninja(g, { hat = 'hood', sash = '#8a6ea6', pose, look = {}, seed = hat.length * 3 + hat.charCodeAt(1), floor = () => 0, bare = false, only = false } = {}) {
  const paper = g; if (only) g = new g.constructor(); // for a hat alone, the body goes to a sheet that is thrown away
  const K = { head: 0.155, bulk: 1, cloth: '#2b2f45', cloth2: '#1c1f30', wrap: '#b9b3a6', skin: '#e8b98c', hatCol: '#cfa765', hair: '#1b1820', metal: '#c3cad6', gold: '#d9a845', cloak: 0, snow: false, wind: [0.3, 0, -0.5], glow: 0, weave: 'cloth', eye: '#120f16', scarf: 1, ...look };
  const ch = clamp((K.head - 0.155) / 0.155), b = K.bulk, breeze = typeof K.wind === 'number' ? [K.wind * 0.6, 0, -K.wind] : K.wind, big = lerp(1, 1.24, ch);
  const D = { b, neck: lerp(0.032, 0.004, ch), trunk: lerp(0.315, 0.285, ch), ank: lerp(0.044, 0.06, ch), ua: lerp(0.168, 0.138, ch), fa: lerp(0.15, 0.125, ch), hand: lerp(0.078, 0.112, ch) };
  D.leg = 1 - K.head - D.neck - D.trunk - D.ank; D.th = D.leg * 0.515; D.sh = D.leg * 0.485; D.arm = D.ua + D.fa; D.sw = 0.118 * lerp(1, 0.82, ch) * b; D.hw = 0.052 * b;
  // It has its own cutting; on a phone that alone gets coarser.
  const fine = lod();
  detail = (K.detail ?? 0.55) * (fine < 1 ? 0.64 : 1);
  const S = STANCE[pose ?? FIT[hat] ?? 'stand'](D), wind = S.gust ? add(S.gust, breeze, 0.45) : breeze, drop = norm(S.drop ?? [0, -1, 0]), fs = lerp(1, 1.42, ch) * lerp(1, 1.06, b - 1);
  /**
   * Something only some stances show. All of them draw it, those that do without it shrunk to a point: so every stance of
   * a figure has the same corners in the same order, and the table can blend one into the next (Renderer.pair).
   */
  const slot = (shown, draw) => {
    const from = g.v.length; draw();
    if (!shown) for (let i = from; i < g.v.length; i += STRIDE) for (let q = 0; q < 3; q++) g.v[i + q] = g.v[from + q];
  };
  const kit = STANCE[FIT[hat] ?? 'stand'](D); // what this figure carries when nothing happens
  /* what things are made of */
  const I = !!K.ink, m = {
    cloth: I ? [0.95, 0, 0.2, 0] : [0.9, 0, 0.22, 0.04], lit: I ? [0.95, K.glow, 0.2, 0] : [0.85, K.glow, 0.28, 0.05], hide: I ? [0.8, 0, 0, 0.1] : [0.55, 0, 0.02, 0.35],
    steel: I ? [0.8, 0, 0, 0.1] : [0.32, 0, -0.7, 0.75], gold: I ? [0.8, 0, 0, 0.1] : [0.36, 0, -0.6, 0.7], rim: I ? [0.95, K.glow * 0.8, 0.2, 0] : [0.9, 0, 0.2, 0], skin: I ? [0.9, K.glow * 1.3, 0, 0] : [0.6, 0, 0.3, 0.15], gloss: [0.24, 0, 0, 0.9], straw: [0.85, 0, 0.12, 0.05],
  };
  const use = (c, mat, tex, size = 0.25, amt = 1) => g.set(c, m[mat]).tex(tex ?? null, size, amt);
  const suit = () => use(K.cloth, 'cloth', K.weave, 0.24, 0.9), suit2 = () => use(K.cloth2, 'cloth', K.weave, 0.24, 0.9), wraps = () => use(K.wrap, 'cloth', K.weave, 0.16, 0.8);
  const hide = (c = dark(K.cloth2, 0.35)) => use(c, 'hide', 'leather', 0.25, 0.9), steel = () => use(K.metal, 'steel', 'metal', 0.3, 0.8), gilt = () => use(K.gold, 'gold', 'metal', 0.3, 0.6);
  const rim = (c = I ? '#c6ccd8' : pale(K.cloth2, 0.32)) => use(c, 'rim'); // a thin edge that catches the moon, so black cloth never closes up
  const scarfy = (c = sash) => use(c, 'lit', K.weave, 0.2, 0.9), snowy = () => use('#f1f3f6', 'cloth', 'snow', 0.3, 0.6);

  /* ---------------- the skeleton */
  const kr = 0.046 * b; // how high a knee on the ground is
  const kneel = S.knee === 1 ? 0.965 : S.knee ?? 0;
  if (kneel) S.hip = [0, floor(0, 0.02) + kr + D.th * kneel, 0.02 - D.th * 0.2];
  else if (S.feet) {
    S.hip[1] += Math.min(floor(S.feet[0][0], S.feet[0][1]), floor(S.feet[1][0], S.feet[1][1]));
    S.feet.forEach(([x, z, , p = 0, lift = 0], k) => { const y = floor(x, z) + lift + D.ank * Math.cos(p) + 0.1 * fs * Math.sin(Math.max(0, p)), far = (D.leg * 0.985) ** 2 - (S.hip[0] + (k ? -1 : 1) * D.hw - x) ** 2 - (S.hip[2] - z) ** 2; S.hip[1] = Math.min(S.hip[1], y + Math.sqrt(Math.max(0.01, far))); }); // no foot out of reach
  }
  const roll = S.roll ?? 0, HM = M.chain(M.t(...S.hip), M.ry(S.twist * 0.35), M.rx(S.lying ? S.lean : S.lean * 0.45), M.rz(roll * 0.5));
  const spine = [0, 0.33, 0.66, 1].map((v) => ({ r: M.chain(M.ry(S.twist * (0.35 + 0.65 * v)), M.rx(S.lying ? S.lean : S.lean * (0.45 + 0.55 * v)), M.rz(roll * v)) }));
  spine.forEach((q, k) => { q.p = k ? add(spine[k - 1].p, turn(q.r, [0, 1, 0]), D.trunk / 3) : S.hip; });
  const CM = M.chain(M.t(...spine[3].p), spine[3].r), chest = (x, y, z) => pt(CM, [x, y - D.trunk, z]); // the chest's own space, y counted from the hips
  const legs = [0, 1].map((k) => {
    const s = k ? -1 : 1, f = S.feet?.[k], H = pt(HM, [s * D.hw, 0, 0]);
    if (S.ankles) { const A = S.ankles[k], [yaw, pitch] = S.toes?.[k] ?? [0, 0]; return { H, N: joint(H, A, D.th, D.sh, S.poles[k]), A, s, yaw, pitch, lying: S.lying }; }
    if (!f) { // the kneeling leg: knee under the hip, shin along the ground, toes tucked in
      const z = H[2] + D.th * Math.sqrt(1 - Math.min(0.999, kneel) ** 2), x = H[0] - 0.02 * s + (k || S.feet[1] ? 0 : 0.03), N = [x, floor(x, z) + kr, z], az = z - D.sh * 0.94, ax = x + s * 0.01, p = 0.8;
      return { H, N, A: [ax, floor(ax, az - 0.06) + 0.1 * fs * Math.sin(p) + D.ank * Math.cos(p), az], s, yaw: 0, pitch: p };
    }
    const [x, z, yaw, p = 0, lift = 0] = f, y = floor(x, z) + lift, e = (floor(x, z + 0.05) - floor(x, z - 0.05)) / 0.1, A = [x, y + D.ank * Math.cos(p) + 0.1 * fs * Math.sin(Math.max(0, p)), z];
    return { H, N: joint(H, A, D.th, D.sh, [Math.sin(yaw) * 0.9 + s * 0.1, 0.2, Math.cos(yaw)]), A, s, yaw, pitch: p - Math.atan(e) };
  });
  /* the long sword: at the hip, over the back, or in both hands. Its own y runs from the guard to the point. */
  const LONG = lerp(0.6, 0.46, ch), HILT = 0.17;
  let sword = null;
  if (S.sword === 'hip') sword = basis(pt(HM, [D.hw * 1.3, 0.06, 0.125 * b + 0.02]), turn(HM, [0.34, -0.3, -0.95]), turn(HM, [0, 1, 0]));
  if (S.sword === 'back') sword = basis(chest(-D.sw * 0.98, D.trunk * 1.04, -0.09 * b - 0.014), turn(CM, [0.62, -0.78, 0]), turn(CM, [0, 0, -1]));
  if (S.sword === 'hands') sword = basis(pt(M.chain(M.t(...S.hip), M.ry(S.twist * 0.4)), S.blade.at), S.blade.up, [0, 0.2, 1]);
  if (S.sword === 'plant') sword = basis([0, floor(0, 0.2) + LONG * big + 0.012, 0.2], [0, -1, 0.05], [0, 0, 1]);
  const naked = S.sword === 'hands' || S.sword === 'plant', gone = (S.out ?? 0) / big, sy = sword && norm(sword.slice(4, 7)), so = sword && sword.slice(12, 15);
  const bar = S.flute && { at: chest(0, D.trunk * 0.93, 0.115), up: turn(CM, [0, -0.8, 0.6]) };
  /** A fist round a bar at p that runs along k; the thumb points along k (or against it); the arm comes from `from`. */
  const grasp = (s, p, k, from, thumb = 1) => {
    k = norm(k); let d = sub(p, from); d = norm(sub(d, k.map((q) => q * dot(d, k))));
    const x = k.map((q) => q * thumb * -s), n = cross(x, d);
    return { w: add(add(p, d, -0.66 * D.hand), n, -0.17 * D.hand), d, n, grip: 'fist' };
  };
  const HO0 = () => add(add(spine[3].p, turn(spine[3].r, [0, 1, 0]), D.neck * 0.7), [0, 1, 0], K.head * 0.45 + D.neck * 0.3);
  const arms = [0, 1].map((k) => {
    const s = k ? -1 : 1, A = chest(s * D.sw, D.trunk * 0.87, -0.004), q = S.hands[k];
    let r;
    if (q === 'hilt') r = grasp(s, add(so, sy, -(0.055 + gone) * big), sy, add(A, [s * 0.12, -0.12, -0.05]));
    else if (q === 'pommel') r = grasp(s, add(so, sy, -0.13 * big), sy, add(A, [s * 0.12, -0.12, -0.05]));
    else if (q === 'saya') r = grasp(s, add(so, sy, 0.075 * big), sy, add(A, [s * 0.2, -0.1, -0.06]), -1);
    else if (q.bar) r = grasp(s, add(bar.at, norm(bar.up), q.bar), bar.up, add(A, [s * 0.16, -0.1, -0.02]), -1);
    else if (q.h) { const c = M.chain(M.t(...HO0()), M.ry(S.twist + S.head[0]), M.rx(S.lean * 0.5 + S.head[1])), w = pt(c, q.h.map((x) => (x * K.head) / 2)); r = { w, d: turn(c, [0.35, 0.8, 0.1]), n: turn(c, [0.8, -0.3, -0.3]), grip: 'rest' }; }
    else if (q.f3) r = { w: q.f3, d: norm([0, 0.12, 1]), n: [-1, 0, 0], grip: q.grip };
    else if (q.staff) r = grasp(s, [S.staff[0], q.staff, S.staff[1]], [0, 1, 0], add(A, [s * 0.1, -0.1, -0.05]));
    else if (q.knee != null) {
      const L = legs[q.knee], T = norm(sub(L.N, L.H));
      r = q.in ? { w: add(L.N, [-s * 0.012, 0.056 * b, 0.03]), d: norm([-s * 0.55, -0.62, 0.55]), n: norm([-s * 0.3, -0.6, -0.6]), grip: 'rest' } : { w: add(add(L.N, [0, 0.062 * b, 0]), T, -0.06), d: norm(add(T, [0, -0.3, 0])), n: [0, -1, 0], grip: 'flat' };
    } else if (q.f) {
      const [x, z] = q.f, y = floor(x, z);
      r = q.grip === 'fist' ? { w: [x, y + D.hand * 0.9, z - 0.012], d: norm([0, -1, 0.12]), n: [0, 0, -1], grip: 'fist' } : { w: [x, y + 0.03 * lerp(1, 1.5, ch), z - D.hand * 0.5], d: norm([-s * 0.12, -0.1, 1]), n: [0, -1, 0], grip: 'flat' };
    } else if (q.w) r = { w: q.w, d: norm([-s * 0.2, -0.02, 1]), n: [0, -1, 0], grip: q.grip, pole: q.pole };
    else r = { w: chest(...q.c), grip: q.grip, n: turn(CM, q.n ?? [-s, 0, 0]), d: q.d && norm(turn(CM, q.d)) };
    let W = r.w; const reach = len(sub(W, A)); if (reach > D.arm * 0.985) W = add(A, norm(sub(W, A)), D.arm * 0.985);
    const E = joint(A, W, D.ua, D.fa, r.pole ?? turn(CM, [s * 0.75, -0.55, -0.6])), d = r.d ?? norm(add(norm(sub(W, E)), [0, -0.1, 0.12]));
    return { A, E, W, d, n: r.n, grip: r.grip, s };
  });
  const HR = K.head / 2, hw = lerp(0.82, 0.98, ch), hd = lerp(0.94, 0.98, ch), up = turn(spine[3].r, [0, 1, 0]);
  const HO = S.lying ? (() => { const p = add(spine[3].p, up, D.neck + HR * 0.8); return [p[0], HR * 0.92, p[2]]; })() : S.lean < -0.3 ? add(add(spine[3].p, up, D.neck + HR * 0.6), [0, 1, 0], HR * 0.3) : HO0();
  let HEAD = M.chain(M.t(...HO), ...(S.lying ? [M.rx(PI / 2 - 0.25), M.ry(S.head[0])] : [M.ry(S.twist + S.head[0]), M.rx(S.lean * 0.5 + S.head[1] + 0.02), M.rz(roll * 0.5)]), M.s(HR * hw, HR, HR * hd));

  /* what cloth must stay off */
  const caps = [...legs.flatMap((l) => [[l.H, l.N, 0.064 * b], [l.N, l.A, 0.046 * b]]), ...arms.flatMap((a) => [[a.A, a.E, 0.048 * b], [a.E, a.W, 0.034 * b]]), [S.hip, spine[2].p, 0.082 * b], [spine[2].p, spine[3].p, 0.086 * b]];
  const off = (p, gap, list = caps) => {
    for (const [a, c, r] of list) { const ac = sub(c, a), t = clamp(dot(sub(p, a), ac) / dot(ac, ac)), q = add(a, ac, t), d = sub(p, q), l = len(d) || 1e-3; if (l < r + gap) p = add(q, d, (r + gap) / l); }
    const y = floor(p[0], p[2]) + 0.008; return p[1] < y ? [p[0], y + 0.006 * vnoise(p[0] * 30, p[2] * 30), p[2]] : p;
  };

  /* ---------------- trunk */
  const tw = [[0, 0.092, 0.078], [0.14, 0.09, 0.074], [0.3, 0.078, 0.064], [0.46, 0.086, 0.068], [0.68, 0.108, 0.08], [0.84, 0.112, 0.074], [0.94, 0.078, 0.058], [1.03, 0.044, 0.046]];
  const girth = (v) => { let k = 0; while (k < tw.length - 2 && v > tw[k + 1][0]) k++; const p = tw[k], q = tw[k + 1], t = smooth(0, 1, (v - p[0]) / (q[0] - p[0])); return [lerp(p[1], q[1], t) * b, lerp(p[2], q[2], t) * b]; };
  const mid = (v) => { const s = clamp(v) * 3, k = Math.min(2, Math.floor(s)); return add(mix3(spine[k].p, spine[k + 1].p, s - k), up, Math.max(0, v - 1) * D.trunk); };
  const pw = (x) => Math.abs(x) ** 0.85 * Math.sign(x);
  /** A point on the trunk: v from hips to neck, a = 0 in front and growing to the figure's right (-x), o off the skin. */
  const on = (v, a, o = 0) => {
    const [w, d] = girth(v), s = clamp(v) * 3, k = Math.min(2, Math.floor(s)), f = s - k, ax = (q) => mix3(turn(spine[k].r, q), turn(spine[k + 1].r, q), f);
    return add(add(mid(v), ax([0, 0, 1]), pw(Math.cos(a)) * (d + o)), ax([-1, 0, 0]), pw(Math.sin(a)) * (w + o));
  };
  const crease = (v, a) => 0.0065 * b * (Math.sin(a * 5 + v * 16 + seed) * 0.6 + Math.sin(a * 9 - v * 21) * 0.4) * (0.35 + smooth(0.55, 0.3, v));
  suit();
  g.surf((u, v) => (v < 0.02 ? add(mid(0), up, -0.045 * b) : on(v * 1.03, u * TAU, crease(v, u * TAU))), 26, 14, { closeU: true, colf: (u, v) => dark(K.cloth, 0.1 + 0.2 * smooth(0.4, -0.5, Math.sin(u * TAU * 5 + v * 16 + seed))) });
  /** A strip laid along (v, a) points of the trunk, wide in world units. */
  const strip = (pts, wide, o, th, n, colf) => {
    const P = pts.map((q) => [q[0], q[1], 0]);
    cloth(g, (s, t) => { const p = flow(P, t), q = flow(P, Math.min(1, t + 0.02)), r = flow(P, Math.max(0, t - 0.02)), dv = (q[0] - r[0]) * D.trunk, da = (q[1] - r[1]) * 0.09 * b, l = Math.hypot(dv, da) || 1, w = (s - 0.5) * wide; return on(clamp(p[0] + ((da / l) * w) / D.trunk, 0, 1.03), p[1] - ((dv / l) * w) / (0.09 * b), o * (1 - 0.35 * (2 * s - 1) ** 2)); }, th, 4, n, colf);
  };
  const B = lerp(1, b, 0.7);
  // an under-collar, then the crossed edges of the jacket
  wraps(); for (const q of [-1, 1]) strip([[1.0, q * 2.6], [0.99, q * 1.4], [0.9, q * 0.62], [0.72, q * 0.02]], 0.03 * B, 0.007 + 0.002 * q, 0.007, 14);
  suit2(); strip([[0.99, 3.0], [0.96, 1.55], [0.82, 0.86], [0.6, 0.12], [0.4, -0.62]], 0.042 * B, 0.013, 0.012 * B, 20);
  suit2(); strip([[0.99, -3.0], [0.95, -1.6], [0.8, -0.95], [0.57, -0.2], [0.38, 0.62]], 0.042 * B, 0.02, 0.013 * B, 20);
  rim(); for (const [q, o] of [[-1, 0.028], [1, 0.021]]) g.tube(line([[0.9, q * 1.28], [0.78, q * 0.9], [0.56, q * 0.16], [0.4, -q * 0.58]].map(([v, a]) => on(v, a, o)), 14), 0.003 * B, 5);
  // strap for the sword, with its buckle
  slot(S.sword !== 'hip', () => {
    hide(); strip([[0.93, 1.3], [0.8, 0.8], [0.55, 0.1], [0.34, -0.75], [0.3, -1.6]], 0.027 * B, 0.034, 0.009, 18); strip([[0.93, 1.3], [0.84, 2.0], [0.6, 2.75], [0.38, 3.7], [0.3, 4.68]], 0.027 * B, 0.024, 0.009, 16);
    steel(); const e = 0.02 * B; g.at(basis(on(0.62, 0.28, 0.042), turn(CM, [0.55, 0.8, 0]), turn(CM, [0, 0, 1])), () => { for (const s of [-1, 1]) { g.at(M.t(0, s * e, 0), () => g.box(e * 2.2, 0.006, 0.007, 0.002, 1)); g.at(M.t(s * e, -e, 0), () => g.box(0.006, e * 2, 0.007, 0.002, 1)); } });
  });
  /* the jacket's skirt, falling over the thighs */
  const pleat = (a) => Math.sin(a * 8 + seed);
  suit(); cloth(g, (s, t) => {
    const a = -0.42 + s * (TAU + 0.84), Q = on(0.14, a, 0.006 + 0.012 * s), out = norm(sub(Q, mid(0.14))), l = 0.17 * lerp(1, 0.92, ch) * t * (0.86 + 0.14 * Math.abs(Math.sin(a * 6 + seed)) + 0.1 * vnoise(a * 5, seed)), fold = pleat(a) * 0.014 * t * b + Math.sin(a * 13 + seed * 2) * 0.007 * t;
    const p = add(add(add(Q, drop, l), out, l * 0.32 + fold), wind, S.lying ? 0 : 0.05 * t * t); return off(p, 0.012 + 0.006 * s + fold * 0.4, caps.slice(0, 4));
  }, 0.011 * B, 44, 9, (s, t, o) => (o ? (t > 0.9 ? pale(K.cloth, 0.12) : dark(K.cloth, 0.05 + 0.25 * smooth(0.2, -0.8, pleat(-0.42 + s * (TAU + 0.84))))) : dark(K.cloth, 0.45)));
  /* the wide belt, wound three times, its knot and ends */
  scarfy();
  for (const [v, o, tilt] of [[0.13, 0.011, 0.02], [0.2, 0.016, -0.025], [0.265, 0.012, 0.015]]) sweep(g, line(Array.from({ length: 13 }, (_, k) => { const a = (k / 12) * TAU; return on(v + tilt * Math.sin(a + v * 20), a, o * b); }), 28), up, (t) => [0.008 * b, 0.0155 * b * (1 + 0.12 * Math.sin(t * 40 + v * 90))], 8, 28, { cap: 0, colf: (t, a) => (Math.sin(a * 2 + 0.6) > 0.7 ? pale(sash, 0.15) : dark(sash, 0.1 + 0.12 * Math.sin(t * 31 + v * 50))) });
  const knot = on(0.19, -0.55, 0.032 * b), kn = norm(sub(knot, mid(0.19))), hip = (x, y = 0, z = 0) => turn(HM, [x, y, z]);
  g.at(M.t(...knot), () => g.blob(0.024 * b, 0.25, seed, { det: 2 }));
  for (const [q, l, w] of [[-1, 0.15, 0.026], [1, 0.19, 0.028]]) cloth(g, (s, t) => {
    const o = add(knot, kn, 0.024), P = [knot, add(o, hip(q * 0.022, -0.03)), add(o, add(hip(q * 0.03), drop, l * 0.55)), add(o, add(hip(q * 0.036), drop, l))], p = flow(P, t * (1 - 0.08 * Math.abs(Math.sin(s * 11))));
    return off(add(add(p, hip(1), (s - 0.5) * w * b * (1 + 0.4 * t)), kn, 0.008 * Math.sin(t * 9 + s * 3)), 0.02, caps.slice(0, 4));
  }, 0.007 * b, 4, 11, (s, t) => dark(sash, 0.15 * Math.abs(Math.sin(t * 9 + s * 4))));
  for (const q of [-1, 1]) cord(g, [knot, add(add(knot, hip(q * 0.034 * b, 0.02)), kn, 0.012), add(add(knot, hip(q * 0.044 * b, -0.004)), kn, 0.016), add(knot, kn, 0.006)], (t) => 0.011 * b * (0.6 + 0.5 * Math.sin(t * PI)), 7, 10);

  /* ---------------- legs: loose trousers gathered under the knee, wound shins, split-toe boots */
  /** Bands wound round a limb. */
  const wound = (P, side, r, turns, nu, per) => sweep(g, P, side, (v, a) => { const x = v * turns + a / TAU, f = x - Math.floor(x), q = r(v, a) + 0.0055 * b * (1 - f) ** 0.6 + 0.0015 * Math.sin(a * 7 + Math.floor(x) * 2.4); return [q, q]; }, nu, turns * per, { exact: 1, colf: (v, a) => { const x = v * turns + a / TAU, n = Math.floor(x), f = x - n; return f > 0.8 ? dark(K.wrap, 0.5) : mixc(K.wrap, dark(K.wrap, 0.3), 0.5 * vnoise(n * 5 + a * 2, seed) + 0.25 * f); } });
  const hoop = (C, X, Y, r, w, n = 15) => g.tube(Array.from({ length: n }, (_, k) => { const a = (k / (n - 1)) * TAU; return add(add(C, X, Math.cos(a) * r), Y, Math.sin(a) * r); }), w, 5);
  for (const L of legs) {
    let N = cross(sub(L.N, L.H), sub(L.A, L.N)); const X = hip(1); N = len(N) < 1e-5 ? X : norm(N); if (dot(N, X) < 0) N = N.map((q) => -q); if (!L.lying) N = norm(add(N, X, 0.25));
    const at = (t) => mix3(L.N, L.A, t), kick = add(L.N, norm(sub(L.N, mix3(L.H, L.A, 0.5))), 0.012), ph = seed + L.s, creases = (v, a) => Math.sin(v * 46 + 2.2 * Math.cos(a)) * smooth(0.45, 0.72, v);
    suit(); sweep(g, [mix3(L.H, L.N, -0.06), mix3(L.H, L.N, 0.5), kick, at(0.24)], N, (v, a) => {
      const base = lerp(0.071, 0.057, smooth(0, 0.5, v)) + 0.012 * smooth(0.5, 0.8, v) - 0.02 * smooth(0.86, 1, v), sag = 0.011 * (1 - Math.cos(a)) * smooth(0.35, 0.75, v) * smooth(1, 0.8, v);
      const q = b * (base + sag + 0.006 * Math.sin(a * 5 + v * 7 + ph) * smooth(0, 0.3, v) + 0.0055 * creases(v, a) + 0.004 * Math.sin(a * 11 - v * 9)); return [q * 1.04, q * 0.98];
    }, 22, 26, { colf: (v, a) => dark(K.cloth, 0.06 + 0.2 * smooth(0.3, -0.9, Math.sin(a * 5 + v * 7 + ph)) + 0.18 * smooth(0, -0.8, creases(v, a))) });
    wraps(); wound([at(0.12), at(0.5), at(0.98)], N, (v, a) => b * (lerp(0.041, 0.027, smooth(0.25, 1, v)) + 0.011 * Math.max(0, -Math.cos(a)) * smooth(0, 0.25, v) * smooth(0.75, 0.3, v)), 6, 11, 4);
    const F = cross(norm(sub(L.A, L.N)), N); scarfy(dark(sash, 0.15)); for (const v of [0.25, 0.3]) hoop(at(v), F, N, 0.051 * b, 0.0055 * b);
    // boot
    g.at([L.lying ? basis(L.A, [L.s * 0.3, -0.5, 0.8], [L.s * 0.35, -0.12, -1]) : M.chain(M.t(...L.A), M.ry(L.yaw), M.rx(L.pitch)), M.t(0, -D.ank, 0), M.s(fs)], () => {
      const h = D.ank / fs, s = L.s; hide(dark(K.cloth2, 0.25));
      sweep(g, [[0, h * 1.35, -0.012], [0, h * 0.85, -0.012], [0, 0.03, 0.006], [0, 0.026, 0.05], [0.002 * s, 0.02, 0.088]], [1, 0, 0], (v) => [lerp(lerp(0.026, 0.036, smooth(0, 0.45, v)), 0.0165, smooth(0.5, 1, v)), lerp(lerp(0.025, 0.028, v), 0.036, smooth(0.55, 1, v))], 16, 13);
      g.at(M.t(0, 0.019, -0.026), () => g.ball(0.026, 0.02, 0.026, 10));
      g.at(M.t(-s * 0.02, 0.0165, 0.108), () => g.ball(0.0165, 0.0155, 0.036, 10)); g.at([M.t(s * 0.0135, 0.0155, 0.1), M.ry(s * 0.2)], () => g.ball(0.0225, 0.0145, 0.034, 10)); // the split toe
      use(I ? '#8b8e95' : '#cdb283', 'straw', 'straw', 0.12, 0.8);
      g.at([M.t(0, -0.002, 0.036), M.s(1, 1, 2.3)], () => g.cyl(0.037, 0.009, 14, 0.003));
      cord(g, [[-0.037, 0.006, 0.03], [-0.029, 0.045, 0.034], [0, 0.058, 0.036], [0.029, 0.045, 0.034], [0.037, 0.006, 0.03]], 0.0042, 5, 10);
      cord(g, [[-0.036, 0.006, 0.075], [-0.021, 0.036, 0.06], [0, 0.045, 0.05], [0.021, 0.036, 0.06], [0.036, 0.006, 0.075]], 0.0042, 5, 10); cord(g, [[0, 0.045, 0.05], [-s * 0.003, 0.032, 0.09], [-s * 0.003, 0.004, 0.112]], 0.004, 5, 6);
    });
  }
  /* ---------------- arms */
  for (const A of arms) {
    let N = cross(sub(A.E, A.A), sub(A.W, A.E)); N = len(N) < 1e-5 ? turn(CM, [0, 0, 1]) : norm(N);
    const thin = lerp(1, 0.94, ch), wave = (v, a) => Math.sin(v * 40 + 2 * Math.sin(a + 1)) * smooth(0.35, 0.62, v), long = (v, a) => Math.sin(a * 5 + v * 8 + seed), T = norm(sub(A.E, A.A));
    suit(); sweep(g, [mix3(A.A, A.E, -0.16), mix3(A.A, A.E, 0.35), A.E, mix3(A.E, A.W, 0.34)], N, round((v, a) => b * thin * (lerp(0.053, 0.044, smooth(0, 0.6, v)) * smooth(-0.12, 0.12, v) ** 0.5 + 0.006 * smooth(0.55, 0.85, v) - 0.013 * smooth(0.9, 1, v) + 0.005 * wave(v, a) + 0.0045 * long(v, a))), 18, 20, { colf: (v, a) => dark(K.cloth, 0.05 + 0.22 * smooth(0.1, -0.8, wave(v, a)) + 0.12 * smooth(0, -1, long(v, a))) });
    wraps(); wound([mix3(A.E, A.W, 0.22), mix3(A.E, A.W, 0.6), add(A.W, A.d, 0.006)], N, (v) => b * lerp(0.034, 0.0215, v), 5, 9, 4);
    // guard plates along the back of the forearm
    const fa = norm(sub(A.W, A.E)), back = A.n.map((q) => -q), clear = Math.abs(dot(fa, back)) < 0.95, o = clear ? back : [fa[1], fa[2], fa[0]];
    slot(clear, () => { hide(I ? '#3a3d44' : dark(K.cloth2, 0.15)); const Q = basis(mix3(A.E, A.W, 0.55), fa, o); for (const x of [-1, 0, 1]) g.at([Q, M.ry(x * 0.58), M.t(0, -D.fa * 0.28, 0.033 * b)], () => g.box(0.0145 * b, D.fa * 0.56, 0.008 * b, 0.003, 1)); });
    // three curved plates lapped over the shoulder
    const Q = basis(A.A, T.map((q) => -q), norm(add(turn(CM, [A.s, 0.35, 0]), T, -0.1)));
    for (let k = 2; k >= 0; k--) { k === 1 ? suit2() : hide(K.cloth2); g.at(Q, () => cloth(g, (s, t) => { const a = (s - 0.5) * 2.7, r = b * (0.058 + 0.007 * t + 0.0035 * (2 - k)); return [Math.sin(a) * r, b * (0.036 - 0.027 * k - t * 0.04 - 0.008 * Math.cos(a * 1.1)), Math.cos(a) * r]; }, 0.007 * b, 11, 3, (s, t, out) => (t > 0.7 ? (I ? '#8d93a0' : pale(K.cloth2, 0.22)) : out ? pale(K.cloth2, 0.05) : dark(K.cloth2, 0.4)))); }
    hand(A);
  }
  function hand(A) {
    const h = D.hand, x = norm(cross(A.d, A.n)), ts = -A.s, glove = dark(K.cloth2, 0.05), C = { fist: [[0.5, 0], [0.78, 0], [0.9, 0.17], [0.76, 0.36], [0.5, 0.33]], flat: [[0.5, 0], [0.74, 0], [0.95, 0.03], [1.12, 0.07]], rest: [[0.5, 0], [0.76, 0.03], [0.94, 0.14], [0.98, 0.3]] }[A.grip ?? 'rest'];
    g.at([...x, 0, ...A.d, 0, ...cross(x, A.d), 0, ...A.W, 1], () => {
      const bone = (P, r, tip) => sweep(g, P, [1, 0, 0], round((v) => r * (1 - 0.22 * v)), 7, 8, { colf: (v) => (v > tip ? K.skin : glove) });
      use(glove, 'cloth', K.weave, 0.16, 0.6); g.at(M.t(0, 0.3 * h, 0), () => g.ball(0.3 * h, 0.36 * h, 0.155 * h, 10));
      wraps(); g.at([M.t(0, 0.3 * h, 0), M.rz(ts * 0.25), M.s(1.06, 1.15, 1), M.rx(PI / 2)], () => g.tube(loop(0.3 * h, 0.33 * h, 14), 0.03 * h, 5));
      g.at([M.t(0, 0.22 * h, 0), M.rz(ts * -0.12)], () => g.tube(loop(0.285 * h, 0.165 * h, 14), 0.045 * h, 6));
      g.set(K.skin, m.skin).tex(null);
      for (let k = 0; k < 4; k++) { const fx = (k - 1.5) * 0.158 * h, l = [0.93, 1.04, 1, 0.86][ts > 0 ? 3 - k : k]; bone(C.map(([y, z]) => [fx * (A.grip === 'flat' ? 1 + y * 0.35 : 1), y * h * lerp(1, l, clamp(y * 1.4 - 0.7)), z * h]), 0.088 * h, 0.42); }
      bone((A.grip === 'flat' ? [[0.2, 0.12, 0.02], [0.42, 0.34, 0.05], [0.55, 0.56, 0.06]] : [[0.2, 0.14, 0.05], [0.36, 0.4, 0.18], [0.24, 0.62, 0.36], [0.06, 0.74, 0.44]]).map(([a, y, z]) => [a * h * ts, y * h, z * h]), 0.1 * h, 0.4);
    });
  }

  /* ---------------- gear */
  const hilt = () => { // from the guard down: grip, crossed wrapping, pommel, guard
    use(I ? '#c9ccd2' : '#d9cfb8', 'hide'); g.at([M.t(0, -HILT, 0), M.s(1, 1, 1.35)], () => g.cyl(0.0112, HILT - 0.006, 8, 0.003));
    hide(I ? '#101114' : dark(sash, 0.5)); for (const s of [-1, 1]) for (const q of [0, 1]) g.tube(Array.from({ length: 15 }, (_, k) => { const t = k / 14, a = s * t * 3 * PI + q * PI; return [Math.cos(a) * 0.0128, -0.01 - t * (HILT - 0.024), Math.sin(a) * 0.0168]; }), 0.0048, 3);
    gilt(); g.at([M.t(0, -HILT - 0.006, 0), M.s(1, 1, 1.35)], () => g.cyl(0.0145, 0.014, 9, 0.004)); g.at([M.t(0, -0.004, 0), M.s(1, 1, 1.12)], () => g.cyl(0.034, 0.0075, 16, 0.0025));
    for (let k = 0; k < 4; k++) g.at(M.t(Math.cos((k * PI) / 2 + 0.785) * 0.028, 0.0005, Math.sin((k * PI) / 2 + 0.785) * 0.031), () => g.box(0.012, 0.005, 0.012, 0.0015, 1));
  };
  const bent = (l, z = 0.05) => [0, 0.33, 0.66, 1].map((v) => [0, v * l, z * l * v * v]);
  const saya = (l) => {
    const P = bent(l), ringAt = (v) => flow(P, v); g.set(I ? '#101114' : '#2a1c26', m.gloss).tex(null); sweep(g, P, [1, 0, 0], (v) => [0.0205 * (1 - 0.12 * v), 0.0135], 12, 12);
    gilt(); for (const v of [0.005, 0.19, 0.96]) g.at([M.t(...ringAt(v)), M.s(0.72, 1, 1.06)], () => g.cyl(0.0215, v > 0.9 ? 0.024 : 0.012, 9, 0.003));
    scarfy(dark(sash, 0.1)); for (let k = 0; k < 4; k++) g.at([M.t(...ringAt(0.225 + k * 0.02)), M.rz(k % 2 ? 0.15 : -0.15)], () => g.tube(loop(0.0165, 0.0235, 12), 0.0048, 4));
    const p = ringAt(0.25); cord(g, [[0.012, 0, -0.02], [0.03, 0.05, -0.05], [0.02, 0.1, -0.045], [0.03, 0.15, -0.07]].map((q) => add(p, q)), 0.0045, 5, 12);
  };
  const blade = (l) => {
    use(I ? '#eef0f3' : pale(K.metal, 0.35), 'steel', 'metal', 0.3, 0.3); if (I) g.set('#f6f8fb', [0.7, 0.55, 0, 0.2]).tex(null);
    const e = I ? 0.0195 : 0.0125, h = I ? 0.0072 : 0.0034, P = bent(l, 0.055), k = [[e, 0], [0.002, h], [-e, h * 0.7], [-e, -h * 0.7], [0.002, -h]]; // in ink a little broader, or its own outline would swallow it
    g.surf((u, v) => { const tip = v > 0.93 ? (1 - v) / 0.07 : 1, p = flow(P, v), q = k[Math.round(u * 5) % 5]; return [q[1] * Math.sqrt(tip), p[1], p[2] - (q[0] > 0 ? e * (2 * tip - 1) * (q[0] > 0.01 ? 1 : 0.16) : q[0])]; }, 5, 18, { closeU: true, two: true });
    gilt(); g.at(M.s(0.6, 1, 1.25), () => g.cyl(0.0115, 0.018, 10, 0.002));
  };
  const held = [sword ?? M.t(...S.hip), M.s(big)], drawn = [...held, M.t(0, -gone, 0)];
  slot(sword, () => g.at(drawn, hilt));
  slot(naked || gone, () => g.at(drawn, () => blade(naked ? LONG : gone + 0.03)));
  slot(sword, () => g.at(naked ? [basis(pt(HM, [D.hw * 1.5, 0.05, 0.03 * b]), hip(0.3, -0.42, -0.86), hip(0, 1, 0)), M.s(big)] : held, () => saya(LONG)));
  // the short sword: held low behind, or across the small of the back
  const low = S.short === 'hand', knife = low ? (() => { const A = arms[1], x = norm(cross(A.d, A.n)), z = cross(x, A.d), p = add(add(A.W, A.d, 0.66 * D.hand), z, 0.17 * D.hand); return [basis(add(p, x, 0.055 * big), x, [0, 1, 0]), M.s(big)]; })()
    : [basis(on(0.24, PI - 0.55, 0.036 * b), hip(0.96, -0.22), hip(0, 0, -1)), M.s(0.86 * big)];
  slot(!S.lying, () => g.at(knife, hilt));
  slot(low, () => g.at(knife, () => blade(0.34)));
  slot(!low && !S.lying, () => g.at(knife, () => saya(0.24)));
  /** Something hung on the belt line. */
  const by = (v, a, o, f) => { const p = on(v, a, o); g.at([basis(p, hip(0, 1), norm(sub(p, mid(v)))), M.s(lerp(1, 1.3, ch))], f); };
  by(0.06, 2.35, 0.03 * b, () => { hide(I ? '#3a3c42' : '#6a4a35'); g.at(M.t(0, -0.035, 0), () => g.box(0.062, 0.056, 0.03, 0.01, 1)); g.at([M.t(0, 0, 0.004), M.rx(0.06)], () => g.box(0.066, 0.026, 0.034, 0.008, 1)); gilt(); g.at(M.t(0, 0.004, 0.021), () => g.ball(0.006, 0.006, 0.004, 8)); });
  const starP = Array.from({ length: 16 }, (_, k) => { const a = (k / 16) * TAU, q = 0.026 * (k % 4 === 0 ? 1 : k % 4 === 2 ? 0.36 : 0.44); return [Math.cos(a) * q, Math.sin(a) * q]; });
  for (const [a, q] of [[0.62, 0.2], [0.98, 0.7]]) by(0.19, a, 0.03 * b, () => g.at(M.rz(q), () => { steel(); g.prism(starP, 0.005); g.set('#15151a').tex(null).at([M.t(0, 0, 0.0026), M.rx(PI / 2)], () => g.cyl(0.006, 0.0012, 10, 0.0003)); }));
  by(0.05, 1.5, 0.036 * b, () => {
    use(I ? '#a5a8ae' : '#b58d58', 'straw', 'rope', 0.08, 1); for (let k = 0; k < 4; k++) g.at([M.t(0, -0.04 + 0.002 * k, 0.004 * k - 0.004), M.rx(PI / 2), M.ry(k)], () => g.tube(loop(0.036 - 0.002 * k, 0.046 - 0.002 * k, 18), 0.0058, 6)); g.at([M.t(0, -0.006, 0.004), M.rz(PI / 2)], () => g.tube(loop(0.011, 0.014, 10), 0.0045, 5));
    steel(); for (let k = 0; k < 3; k++) g.at([M.t(0.008, -0.085, 0.004), M.ry((k / 3) * TAU)], () => cord(g, [[0, 0.01, 0], [0, -0.012, 0.006], [0, -0.012, 0.022], [0, 0.004, 0.026]], (t) => 0.0032 * (1 - 0.7 * t), 5, 8));
  });
  { // two throwing knives strapped to the right thigh
    const L = legs[1], T = norm(sub(L.N, L.H)), q = hip(-1, 0, 0.25), o = norm(sub(q, T.map((x) => x * dot(q, T)))), n = cross(T, o); hide();
    for (const v of [0.46, 0.66]) hoop(mix3(L.H, L.N, v), o, n, 0.068 * b, 0.0055 * b, 17);
    for (const x of [-1, 1]) g.at([basis(add(add(mix3(L.H, L.N, 0.44), o, 0.074 * b), n, x * 0.014 * b), T, o), M.s(lerp(1, 1.25, ch))], () => { hide(); g.box(0.018, 0.058, 0.01, 0.003, 1); steel(); g.at(M.t(0, -0.03, 0.001), () => g.box(0.007, 0.034, 0.006, 0.002, 1)); g.at([M.t(0, -0.037, 0.001), M.rx(PI / 2)], () => g.tube(loop(0.0085, 0.0085, 10), 0.0026, 5)); });
  }
  if (kit.staff) slot(S.staff, () => { const [x, z] = S.staff ?? kit.staff, Hh = 1.26, P = [[0, 0]]; for (let k = 0; k <= 48; k++) { const v = k / 48, n = v * 6.6 + 0.3, f = Math.abs(n - Math.round(n)); P.push([0.0125 * big * (f < 0.06 ? 1.22 : 1), v * Hh]); } P.push([0, Hh]); use(I ? '#7b7f87' : '#b28d55', 'straw', 'bamboo', 0.25, 1); g.at(M.t(x, floor(x, z), z), () => g.lathe(P, 10)); scarfy(); g.at(M.t(x, floor(x, z) + Hh * 0.9, z), () => { for (let k = 0; k < 4; k++) g.at([M.t(0, k * 0.012, 0), M.rz(k % 2 ? 0.2 : -0.2)], () => g.tube(loop(0.016 * big, 0.016 * big, 10), 0.007, 5)); }); });

  if (kit.flute) slot(bar, () => g.at(basis(bar ? bar.at : S.hip, bar ? bar.up : [0, 1, 0], [0, 0, 1]), () => { use(I ? '#c9ccd2' : '#c49a5a', 'straw', 'bamboo', 0.25, 1); g.lathe([[0, 0], [0.0125, 0], [0.012, 0.09], [0.0138, 0.1], [0.012, 0.11], [0.0125, 0.25], [0.0145, 0.26], [0.0125, 0.27], [0.0165, 0.4], [0, 0.4]], 10); g.set('#15151a').tex(null); for (let k = 0; k < 4; k++) g.at(M.t(0, 0.16 + k * 0.045, 0.0125), () => g.ball(0.0045, 0.0055, 0.002, 6)); }));
  if (kit.star) slot(S.star, () => { const A = arms[1], x = norm(cross(A.d, A.n)), z = cross(x, A.d); g.at([basis(add(add(A.W, A.d, 0.86 * D.hand), z, 0.2 * D.hand), A.d, x), M.s(1.5)], () => { steel(); if (I) g.set('#e6e9ee', m.rim); g.prism(starP, 0.005); }); });
  /* ---------------- neck and scarf */
  const nk = add(spine[3].p, up, D.neck * 0.25), nr = lerp(0.062, 0.088, ch) * lerp(1, b, 0.55), W = len(wind) > 0.02 ? norm(wind) : [0, 0, -1], ws = len(wind);
  /** A streamer in the wind, from p: cloth w wide and l long, with torn ends. */
  const streamer = (p0, l, w, lift, q, c, u0 = 0, mat = 'lit') => {
    const sd = norm(cross(W, [0, 1, 0])); use(c, mat, K.weave, 0.2, 0.9);
    cloth(g, (s, t) => {
      const sway = Math.sin(t * 7 + seed + q), far = l * t * (1 - 0.16 * Math.abs(Math.sin(s * 9.5 + q)) * smooth(0.6, 1, t)), rl = 0.9 * Math.sin(t * 4.6 + q + seed) * t, wd = (s - 0.5) * w * (0.55 + 0.75 * Math.sin(Math.min(1, t * 1.25 + 0.15) * PI * 0.62));
      if (S.lying) return [p0[0] + far * 0.8 + wd * 0.4, 0.022 + 0.01 * Math.sin(t * 9), p0[2] - far * 0.4 + 0.05 * sway * t + wd * 0.9];
      let p = add(add(p0, W, far + 0.01), [0, 1, 0], (u0 - 0.06) * t + lift * Math.sin(t * 2.2) + 0.05 * Math.sin(t * 8.5 + q) * t + wd * Math.cos(rl)); p = add(p, sd, 0.05 * sway * t + wd * Math.sin(rl) + 0.012 * Math.sin(s * 9 + t * 6)); p[1] = Math.max(p[1], floor(p[0], p[2]) + 0.01); return p;
    }, 0.0085, 6, 28, (s, t) => { const f = Math.sin(s * 9 + t * 6) * 0.5 + Math.sin(t * 7 + seed + q) * 0.5; return t > 0.95 ? pale(c, 0.2) : f < -0.25 ? dark(c, 0.25) : f > 0.6 ? pale(c, 0.14) : c; });
  };
  if (K.scarf) {
    scarfy(); const fat = lerp(1, 1.3, ch);
    for (const [y, r, q, w] of [[-0.012, 1.12, 0.3, 0.026], [0.012, 1.0, -0.35, 0.023], [0.034, 0.86, 0.12, 0.018]]) sweep(g, Array.from({ length: 13 }, (_, k) => { const a = (k / 12) * TAU; return add(nk, turn(CM, [Math.sin(a) * nr * r, y * lerp(1, 0.8, ch) + 0.012 * Math.sin(a + q * 9) - 0.012 * Math.max(0, Math.cos(a)), Math.cos(a) * nr * r * 0.95 + 0.004])); }), up, round((v, a) => w * fat * (1 + 0.16 * Math.sin(a * 4 + v * 22 + q * 7) + 0.09 * Math.sin(a * 7 - v * 31))), 11, 26, { cap: 0, colf: (v, a) => { const f = Math.sin(a * 4 + v * 22 + q * 7); return f < -0.3 ? dark(sash, 0.28) : f > 0.75 ? pale(sash, 0.12) : sash; } });
    const p = add(nk, turn(CM, [0.03, 0, -nr])), k = 0.35 + 0.95 * ws; S.lying ? streamer(p, 0.36, 0.05, 0, 0, sash) : streamer(p, 0.62 * k * K.scarf, 0.062 * fat, 0.1, 0, sash);
    slot(!S.lying, () => streamer(p, 0.42 * k * K.scarf, 0.05 * fat, -0.03, 2.1, sash));
  }
  /* ---------------- cloak */
  if (K.cloak > 0.02) {
    const L = lerp(0.18, 0.84, K.cloak) * (S.lying ? 0.9 : 1), spread = 4.35, pleats = (a, t) => Math.sin(a * 7 + seed) * 0.6 + Math.sin(a * 12.3 + seed * 1.7 + t * 1.5) * 0.4;
    use(K.cloth2, 'cloth', I ? 'brush' : 'cloth', I ? 0.4 : 0.26, 0.9); const sheet = (s, t) => {
      const a = PI + (s - 0.5) * spread, ca = Math.cos(a), sa = Math.sin(a), k = smooth(0, 0.16, t), q = clamp((t - 0.13) / 0.87), fold = pleats(a, t);
      let p = chest(-sa * lerp(nr * 1.02, D.sw + 0.05 * b, k), lerp(D.trunk + D.neck + 0.012, D.trunk * 0.9 - 0.01, k * k), ca * lerp(nr * 0.98, 0.088 * b, k));
      const l = L * q * (0.8 + 0.2 * Math.abs(Math.sin(a * 5.5 + seed)) ** 0.6 - 0.3 * smooth(0.72, 0.95, vnoise(a * 4.3 + seed, 3.3)) + 0.08 * vnoise(a * 19, seed)), out = turn(spine[3].r, [-sa, 0, ca]); out[1] *= 0.2; if (S.flare) { out[0] *= 1.5; out[1] += 0.25; }
      p = add(add(p, drop, l * (S.fall ?? 1)), out, l * (S.flare ?? 0.2) + fold * 0.03 * q ** 0.8 * lerp(1, b, 0.5)); if (!S.lying) p = add(p, wind, 0.5 * L * q ** (S.gust ? 1.35 : 1.9));
      return off(off(p, 0.016 + 0.008 * fold * q), 0.014);
    };
    cloth(g, sheet, 0.0125, 68, 26, (s, t, out) => { const a = PI + (s - 0.5) * spread, f = pleats(a, t); if (!out) return dark(K.cloth2, 0.5); return I && fbm(a * 9 + seed, t * 3, 2) > 0.63 && t > 0.1 ? pale(K.cloth2, 0.28) : f < -0.35 ? dark(K.cloth2, 0.4) : f > 0.6 ? pale(K.cloth2, 0.1) : K.cloth2; });
    rim(); slot(!S.lying, () => { for (const e of [0, 1]) g.tube(Array.from({ length: 16 }, (_, k) => sheet(e, 0.16 + (k / 15) * 0.82)), (t) => 0.0052 * B * (1 - 0.5 * t), 4); });
    gilt(); const c = [-0.055, 0, 0.055].map((x) => chest(x * b, D.trunk * (x ? 0.9 : 0.86), (x ? 0.088 : 0.1) * b)); for (const q of [c[0], c[2]]) g.at(M.t(...q), () => g.ball(0.012, 0.012, 0.008, 10)); cord(g, c, 0.004, 5, 8);
  }
  if (K.snow) slot(!S.lying, () => { snowy(); for (const A of arms) g.at([M.t(...add(A.A, up, 0.05 * b)), M.s(0.05 * b, 0.02 * b, 0.045 * b)], () => g.blob(1, 0.3, seed + A.s, { det: 2 })); });

  /* ---------------- the head, radius 1, looking along +z */
  const is = (...n) => n.includes(hat), P = (az, el, r) => [Math.sin(az) * Math.cos(el) * r, Math.sin(el) * r, Math.cos(az) * Math.cos(el) * r], hp = (p) => pt(HEAD, p);
  const wide = lerp(1.12, 1.0, ch), hi = lerp(0.36, 0.38, ch), lo = lerp(-0.08, -0.24, ch), eyeAt = lerp(0.1, 0.06, ch), arcOf = (az) => Math.sqrt(Math.max(0, 1 - Math.min(1, Math.abs(az) / wide) ** 2.6)), top = (az) => eyeAt + (hi - eyeAt) * arcOf(az), bot = (az) => eyeAt + (lo - eyeAt) * arcOf(az);
  const nose = (az, el) => 0.13 * Math.exp(-((az / 0.2) ** 2) - ((el + 0.12 - lo * 0.2) / 0.24) ** 2) + 0.05 * Math.exp(-((az / 0.5) ** 2) - ((el + 0.62) / 0.2) ** 2);
  const az0 = (u) => (u > 0.5 ? (u - 1) * TAU : u * TAU), skull = (f) => g.at(HEAD, f);
  const hooded = () => use(K.cloth, 'cloth', K.weave, 0.24, 0.9);
  skull(() => {
    // skin, seen through the slit
    g.set(K.skin, m.skin).tex(null).surf((u, v) => { const az = (u - 0.5) * 2 * wide * 1.04, el = lerp(bot(az) - 0.12, top(az) + 0.12, v); return P(az, el, 0.94 + 0.1 * Math.exp(-((az / 0.16) ** 2)) * smooth(0.22, -0.1, el) + 0.045 * Math.exp(-(((el - hi * 0.78) / 0.09) ** 2)) - 0.05 * Math.exp(-(((Math.abs(az) - 0.4) / 0.2) ** 2) - ((el - eyeAt) / 0.13) ** 2)); }, 18, 9, { two: true });
    for (const s of [-1, 1]) {
      const ex = lerp(0.36, 0.4, ch), sz = lerp(0.16, 0.19, ch), h = lerp(0.085, 0.125, ch);
      g.at([M.t(...P(s * ex, eyeAt, 0.925)), M.ry(s * ex), M.rz(s * lerp(0.18, 0.1, ch))], () => {
        g.set(I ? '#fbfcfd' : '#f7f0e2', [0.35, I ? K.glow : 0.05, 0, 0.6]).ball(sz, h, 0.05, 12);
        g.set(K.eye, [0.15, 0, 0, 1]).at(M.t(-s * 0.012, 0.004, 0.024), () => g.ball(lerp(0.074, 0.1, ch), lerp(0.08, 0.115, ch), 0.036, 10));
        g.set('#ffffff', [0.3, 0.55, 0, 0]).at(M.t(-0.026, 0.036, 0.06), () => g.ball(lerp(0.02, 0.03, ch), lerp(0.02, 0.03, ch), 0.008, 6));
        g.set(dark(K.skin, I ? 0.95 : 0.6), m.skin).tube(line([[-sz * 1.12, 0, 0], [-sz * 0.4, h * 0.94, 0.045], [sz * 0.4, h * 0.94, 0.045], [sz * 1.12, 0, 0]], 10), 0.022, 6);
      });
      g.set(I ? '#0e0f12' : K.hair, m.cloth).tube(line([P(s * 0.13, hi * 0.6, 0.985), P(s * 0.36, hi * 0.86, 1.0), P(s * 0.66, hi * 0.9, 0.99)], 10), (t) => 0.036 * (0.6 + Math.sin(t * PI) * 0.7), 7);
    }
    // the hood: cap above, mask below, both wound cloth, with a rolled edge round the slit
    const fc = (az, el) => 0.03 * Math.sin((el + 0.3 * Math.cos(az)) * 15 + seed) + 0.016 * Math.sin((el - 0.2 * Math.cos(az + 0.6)) * 27), fm = (az, el) => 0.03 * Math.sin((el * 1.1 - 0.42 * Math.abs(az)) * 15) + 0.016 * Math.sin((el + 0.3 * az) * 24 + seed);
    const cc = (f) => (f < -0.012 ? dark(K.cloth, 0.3) : f > 0.03 ? pale(K.cloth, 0.08) : K.cloth);
    hooded(); g.surf((u, v) => { const az = az0(u), el = lerp(top(az), PI / 2, v); return P(az, el, 1.045 + fc(az, el) * Math.min(1, (1 - v) * 4)); }, 30, 10, { closeU: true, flip: true, colf: (u, v) => cc(fc(az0(u), lerp(top(az0(u)), PI / 2, v))) });
    g.surf((u, v) => { const az = az0(u), el = lerp(-1.25, bot(az), v); return P(az, el, 1.05 + fm(az, el) + nose(az, el)); }, 30, 11, { closeU: true, flip: true, colf: (u, v) => cc(fm(az0(u), lerp(-1.25, bot(az0(u)), v))) });
    use(dark(K.cloth, 0.12), 'cloth', K.weave, 0.24, 0.9); g.tube(Array.from({ length: 37 }, (_, k) => { const t = (k / 36) * TAU, az = Math.sin(t) * wide * 0.99, el = Math.cos(t) > 0 ? top(az) : bot(az); return P(az, el, 1.06 + (Math.cos(t) < 0 ? nose(az, el) : 0)); }), 0.042, 5);
    if (!is('hood', 'cone', 'wide', 'veil', 'basket', 'crest')) { hooded(); g.at(M.t(0, 0.08, -1.08), () => g.blob(0.15, 0.2, seed, { det: 2 })); for (const s of [-1, 1]) cloth(g, (q, t) => [s * (0.05 + 0.34 * t) + (q - 0.5) * 0.14, 0.08 - 0.62 * t - 0.1 * Math.sin(t * 5), -1.12 - 0.22 * Math.sin(t * 2.6) + (q - 0.5) * 0.1 * s], 0.05, 3, 9); }
  });
  /* what each wears on it */
  /** A woven hat: radius r, height h, crown share c. */
  const woven = (r, h, crown, ribs, seedy) => {
    const y = (q) => (crown ? h * (q < 0.3 ? 1 - 0.18 * (q / 0.3) ** 2 : lerp(0.52, 0, ((q - 0.3) / 0.7) ** 1.1)) : h * (1 - q ** 1.06) + 0.05 * Math.sin(q * PI)), pr = Array.from({ length: 10 }, (_, k) => { const q = 1 - k / 9; return [r * q + 0.001, y(q)]; }), wob = (a) => 1 + 0.018 * Math.sin(a * 7 + seedy) + 0.012 * Math.sin(a * 17), c = K.hatCol, tint = (yy, a) => { const n = Math.sin(a * ribs * 2) * 0.5 + vnoise(a * 9, yy * 6); return n > 0.8 ? pale(c, 0.16) : n < 0.15 ? dark(c, 0.26) : c; };
    use(c, 'straw', 'straw', 0.28, 1.1); g.lathe(pr, 40, { wob, colf: tint });
    use(dark(c, 0.42), 'straw', 'straw', 0.28, 1); g.at(M.t(0, -0.05, 0), () => g.lathe(pr.slice().reverse().map(([q, yy]) => [q * 0.985, yy]), 28, { wob }));
    use(dark(c, 0.22), 'straw', 'straw', 0.2, 0.6); for (let k = 0; k < ribs; k++) { const a = (k / ribs) * TAU; g.tube(Array.from({ length: 6 }, (_, j) => { const q = lerp(0.06, 0.99, j / 5), w = wob(a); return [Math.sin(a) * r * q * w, y(q) + 0.022, Math.cos(a) * r * q * w]; }), 0.021, 4); }
    for (const q of [0.33, 0.56, 0.78]) g.at(M.t(0, y(q) + 0.018, 0), () => g.tube(loop(r * q, r * q, 36), 0.016, 4));
    use(pale(c, 0.06), 'straw', 'rope', 0.1, 0.9); g.tube(Array.from({ length: 41 }, (_, k) => { const a = (k / 40) * TAU, w = wob(PI / 2 - a) * r; return [Math.sin(a) * w, -0.012, Math.cos(a) * w]; }), 0.055, 6);
    use(dark(c, 0.1), 'straw'); for (let k = 0; k < 16; k++) { const a = k * 2.4 + seedy, q = r * (0.98 + 0.02 * Math.sin(k)); g.tube([[Math.sin(a) * q, -0.01, Math.cos(a) * q], [Math.sin(a + 0.03) * (q + 0.1), -0.06 - 0.05 * (k % 3), Math.cos(a + 0.03) * (q + 0.1)]], (t) => 0.016 * (1 - 0.7 * t), 4); }
    if (K.snow) { snowy(); g.at(M.t(0, 0.055, 0), () => g.lathe(pr.slice(2), 28, { wob: (a) => 0.93 + 0.13 * vnoise(a * 2.2 + seedy, 3) })); }
  };
  const chinCord = () => { scarfy(dark(sash, 0.1)); g.tube(line([P(1.45, 0.45, 1.12), P(1.25, -0.3, 1.13), P(0.7, -0.85, 1.16), P(0, -1.02, 1.17), P(-0.7, -0.85, 1.16), P(-1.25, -0.3, 1.13), P(-1.45, 0.45, 1.12)], 22), 0.036, 6); g.at(M.t(...P(0, -0.98, 1.22)), () => g.blob(0.085, 0.2, 3, { det: 1 })); };
  const strands = (from, spreadBy, n, l, w, c) => { // long tied hair, strand by strand
    use(c, 'cloth', I ? 'brush' : 'cloth', 0.25, 0.7); for (let k = 0; k < n; k++) { const a = k * 2.4, q = Math.sqrt((k + 0.5) / n), dx = Math.cos(a) * q * spreadBy, dy = Math.sin(a) * q * spreadBy, sd = norm(cross(W, [0, 1, 0])), L = l * (0.7 + 0.3 * vnoise(k * 3.1, seed)); g.tube(line([0, 0.12, 0.35, 0.65, 1].map((t) => { const wv = Math.sin(t * 5 + k * 0.35 + seed) * 0.035 * t; const p = add(add(add(from, W, S.lying ? 0 : L * t * (0.4 + 0.6 * ws * 1.4)), [0, 1, 0], S.lying ? -from[1] * t + 0.02 : 0.1 * Math.sin(t * 2.7) - 0.2 * t * t * l + dy * (1 + t * 1.6) + wv), sd, dx * (1 + t * 1.6) + wv + (S.lying ? L * t * 0.7 : 0)); p[1] = Math.max(p[1], floor(p[0], p[2]) + 0.012); return p; }), 10), (t) => w * (0.55 + 0.6 * Math.sin(Math.min(1, t * 1.1 + 0.1) * PI)) * (1 - 0.35 * t) + 0.001, 5, () => dark(c, 0.3 * (k % 3) * 0.5)); }
  };
  const band = (el, w, c, fold = 0.03) => { scarfy(c); g.surf((u, v) => { const az = az0(u), e = el + 0.1 * Math.cos(az) + (v - 0.5) * w; return P(az, e, 1.1 + 0.035 * Math.sin(v * PI) + fold * Math.sin(v * 9 + az * 2) * Math.sin(v * PI)); }, 26, 5, { closeU: true, flip: true, colf: (u, v) => (Math.sin(v * 9 + az0(u) * 2) < -0.4 ? dark(c, 0.28) : c) }); };
  const plate = (el) => { steel(); g.surf((u, v) => { const az = (u - 0.5) * 1.25, e = el + 0.1 * Math.cos(az) + (v - 0.5) * 0.36 * (1 - 0.18 * (2 * u - 1) ** 4); return P(az, e, 1.185 - 0.03 * (2 * v - 1) ** 4); }, 16, 6, { two: true }); g.set(I ? '#15161a' : dark(K.metal, 0.6)).tex(null); g.tube(Array.from({ length: 15 }, (_, k) => { const a = 0.5 + (k / 14) * 5.2; return P(Math.sin(a) * 0.12, el + 0.1 + Math.cos(a) * 0.12, 1.195); }), 0.018, 5); gilt(); for (const s of [-1, 1]) for (const q of [-0.11, 0.11]) g.at(M.t(...P(s * 0.52, el + 0.08 + q, 1.19)), () => g.ball(0.028, 0.028, 0.02, 8)); };
  const hairCap = (tie) => { // hair combed back to a tie
    use(K.hair, 'cloth', I ? 'brush' : 'cloth', 0.25, 0.6); g.surf((u, v) => { const az = az0(u), el = lerp(0.62 + 0.12 * Math.cos(az), PI / 2, v), p = P(az, el, 1.1 + 0.028 * Math.sin(az * 19) * (1 - v)); return mix3(p, tie, smooth(0.45, 1, v) * 0.9); }, 76, 7, { closeU: true, flip: true, colf: (u) => (Math.sin(az0(u) * 19) < -0.2 ? dark(K.hair, 0.4) : pale(K.hair, 0.1)) });
  };
  const HATS = {
    hood() {
      skull(() => {
        suit2(); cloth(g, (s, t) => { // a deep cowl with a hanging point
          const f = (s - 0.5) * 5.1, k = clamp((t - 0.34) / 0.66), r = lerp(1.2, 1.33, smooth(0, 0.3, t)) * Math.sqrt(Math.max(0.002, 1 - k ** 2.1)), c = Math.cos(f), sg = Math.sin(f), w = 0.045 * Math.sin(f * 6 + t * 5 + seed) * smooth(0, 0.2, t) * (1 - k), low = smooth(-0.3, -1, c);
          return [sg * (r + w) * (1 + 0.12 * low), c * (r + w) * (1 + 0.06 * low) + 0.1 + 0.2 * smooth(0.3, 1, t) + 0.1 * Math.max(0, c) * (1 - t), lerp(0.92, -1.32, t) + 0.1 * Math.max(0, c) * (1 - t) - 0.22 * low * (1 - t)];
        }, 0.085, 34, 15, (s, t, o) => (o ? (Math.sin((s - 0.5) * 30.6 + t * 5 + seed) < -0.4 ? dark(K.cloth2, 0.35) : K.cloth2) : dark(K.cloth2, 0.55)));
        use(pale(K.cloth2, 0.14), 'cloth', K.weave, 0.24, 0.8); g.tube(Array.from({ length: 27 }, (_, k) => { const f = (k / 26 - 0.5) * 5.1, c = Math.cos(f), low = smooth(-0.3, -1, c); return [Math.sin(f) * 1.2 * (1 + 0.12 * low), c * 1.2 * (1 + 0.06 * low) + 0.1 + 0.1 * Math.max(0, c), 0.92 + 0.1 * Math.max(0, c) - 0.22 * low]; }), 0.062, 7);
        plate(0.52); if (K.snow) { snowy(); g.at([M.t(0, 1.38, -0.2), M.s(0.7, 0.14, 0.85)], () => g.blob(1, 0.25, 4, { det: 2 })); }
      });
    },
    cone() { skull(() => { g.at([M.t(0, 0.5, -0.05), M.rx(-0.12)], () => woven(lerp(2.35, 1.72, ch), lerp(1.25, 0.98, ch), false, 14, 2)); chinCord(); }); },
    wide() { skull(() => { g.at([M.t(0, 0.66, -0.05), M.rx(-0.13)], () => woven(lerp(2.6, 1.95, ch), lerp(0.68, 0.62, ch), true, 18, 5)); chinCord(); band(0.5, 0.2, sash); }); },
    topknot() {
      const tie = [0, 1.12, -0.42]; skull(() => { band(0.5, 0.2, sash); hairCap(tie); g.at([M.t(...tie), M.rx(-0.35)], () => { scarfy(); for (let k = 0; k < 3; k++) g.at(M.t(0, 0.03 + k * 0.06, 0), () => g.tube(loop(0.2, 0.2, 14), 0.04, 6)); use(K.hair, 'cloth', I ? 'brush' : 'cloth', 0.25, 0.6); for (let k = 0; k < 7; k++) { const a = (k / 7) * TAU; g.tube(line([[Math.cos(a) * 0.08, 0.12, Math.sin(a) * 0.08], [Math.cos(a) * 0.2, 0.42, Math.sin(a) * 0.2], [Math.cos(a) * 0.17, 0.7, Math.sin(a) * 0.17 - 0.06], [Math.cos(a) * 0.05, 0.78, Math.sin(a) * 0.05 - 0.22]], 10), (t) => 0.105 * (1 - 0.6 * t), 7); } gilt(); g.at([M.t(-0.55, 0.22, 0), M.rz(-PI / 2 + 0.12)], () => g.cyl(0.026, 1.1, 8, 0.008, 0.014)); }); });
      strands(hp([0, 1.72, -0.72]), 0.013 * lerp(1, 1.6, ch), 7, 0.13 * lerp(1, 1.5, ch), 0.0075 * lerp(1, 1.6, ch), K.hair);
    },
    horns() {
      skull(() => {
        // a snarling half-mask
        const mk = I ? '#3b3e46' : mixc(K.cloth, '#8a2f2a', 0.55); use(mk, 'hide', 'leather', 0.25, 0.8);
        g.surf((u, v) => { const az = (u - 0.5) * 2.3, el = lerp(-0.98, bot(az) - 0.02, v), jaw = 0.1 * Math.exp(-((az / 0.55) ** 2) - ((el + 0.72) / 0.16) ** 2), cheek = 0.07 * Math.sin((el - 0.55 * Math.abs(az)) * 17) * smooth(0.25, 0.6, Math.abs(az)); return P(az, el, 1.16 + nose(az, el) * 1.5 + jaw + cheek - 0.09 * Math.exp(-((az / 0.42) ** 2) - ((el + 0.47) / 0.07) ** 2)); }, 26, 14, { two: true, colf: (u, v) => { const az = (u - 0.5) * 2.3, el = lerp(-0.98, bot(az), v); return Math.abs(el + 0.47) < 0.06 && Math.abs(az) < 0.5 ? dark(mk, 0.8) : Math.sin((el - 0.55 * Math.abs(az)) * 17) < -0.5 && Math.abs(az) > 0.4 ? dark(mk, 0.45) : mk; } });
        g.set(I ? '#e9ebee' : '#ece0c4', m.skin).tex(null); for (let k = -3; k <= 3; k++) g.at([M.t(...P(k * 0.13, -0.47, 1.17)), M.ry(k * 0.13), M.rx(PI)], () => g.cone(k === 2 || k === -2 ? 0.05 : 0.036, k === 2 || k === -2 ? 0.16 : 0.085, 7));
        // ribbed helmet, peak, neck plates
        use(I ? '#4a4e57' : mixc(K.cloth2, '#3b4468', 0.6), 'hide', 'metal', 0.3, 0.8); g.surf((u, v) => { const az = az0(u), el = lerp(0.5, PI / 2, v); return P(az, el, 1.15 + 0.03 * Math.abs(Math.sin(az * 8)) ** 6 * (1 - v)); }, 64, 6, { closeU: true, flip: true, colf: (u) => (Math.abs(Math.sin(az0(u) * 8)) > 0.95 ? (I ? '#b9bdc6' : dark(K.gold, 0.15)) : I ? '#4a4e57' : mixc(K.cloth2, '#3b4468', 0.6)) });
        cloth(g, (s, t) => P((s - 0.5) * 2.5, 0.52 - 0.14 * t, 1.16 + 0.3 * t * Math.cos((s - 0.5) * 2.2)), 0.05, 14, 3);
        for (let k = 0; k < 3; k++) cloth(g, (s, t) => P(PI + (s - 0.5) * 3.9, 0.46 - 0.24 * k - 0.27 * t, 1.17 + 0.09 * k + 0.13 * t), 0.045, 22, 2, (s, t) => (t > 0.8 ? (I ? '#9aa0aa' : dark(K.gold, 0.2)) : dark(K.cloth2, 0.05)));
        for (const s of [-1, 1]) { use(I ? '#eceef1' : '#eadfc4', 'hide', 'bark', 0.3, 0.35); const H = line([[s * 0.5, 0.92, 0.62], [s * 0.98, 1.28, 0.66], [s * 1.2, 1.85, 0.5], [s * 0.92, 2.5, 0.3]], 26); g.tube(H, (t) => 0.17 * (1 - 0.92 * t ** 1.15) * (1 + 0.09 * Math.sin(t * 50) * (1 - t)), 11, (u, v) => (Math.sin(v * 50) < -0.5 && v < 0.7 ? dark('#d6c9a8', I ? 0.5 : 0.3) : I ? '#eceef1' : mixc('#c9b68e', '#f6ecd4', v))); gilt(); g.at(basis(H[0], sub(H[2], H[0]), [0, 0, 1]), () => g.cyl(0.2, 0.11, 14, 0.03)); }
        gilt(); g.at([M.t(...P(0, 0.74, 1.22)), M.rx(PI / 2 - 0.7)], () => g.cyl(0.17, 0.05, 18, 0.015)); if (K.snow) { snowy(); g.at([M.t(0, 1.2, -0.2), M.s(0.5, 0.1, 0.5)], () => g.blob(1, 0.25, 6, { det: 2 })); }
      });
    },
    tail() {
      const tie = [0, 0.95, -0.82]; skull(() => { band(0.46, 0.24, sash); plate(0.46); hairCap(tie); g.at(basis(tie, [0, 0.55, -0.85], [0, 1, 0]), () => { scarfy(); for (let k = 0; k < 4; k++) g.at([M.t(0, -0.02 + k * 0.065, 0), M.rz(k % 2 ? 0.12 : -0.12)], () => g.tube(loop(0.22, 0.22, 14), 0.045, 6)); use(K.hair, 'cloth'); g.at(M.t(0, -0.05, 0), () => g.cyl(0.21, 0.42, 14, 0.06, 0.24)); }); });
      strands(hp([0, 1.16, -1.12]), 0.022 * lerp(1, 1.9, ch), 11, 0.5 * lerp(1, 1.05, ch), 0.015 * lerp(1, 1.9, ch), K.hair);
    },
    ribbon() {
      skull(() => { band(0.44, 0.34, sash, 0.045); plate(0.42); use(K.hair, 'cloth', I ? 'brush' : 'cloth', 0.25, 0.6); for (let k = 0; k < 13; k++) { const a = k * 2.4, q = 0.62 * Math.sqrt((k + 0.4) / 13), x = Math.cos(a) * q, z = Math.sin(a) * q - 0.12; g.tube(line([[x, 0.86, z], [x * 1.35, 1.24, z * 1.2 - 0.05], [x * 1.9 + 0.08, 1.42 + 0.12 * Math.sin(k), z * 1.5 - 0.3], [x * 2.1 + 0.12, 1.36 + 0.2 * Math.sin(k), z * 1.6 - 0.62]], 9), (t) => 0.2 * (1 - 0.97 * t ** 1.3), 7); } scarfy(); g.at([M.t(0.12, 0.42, -1.18)], () => g.blob(0.19, 0.22, 8, { det: 2 })); });
      const p = hp([0.12, 0.42, -1.25]), k = 0.35 + 0.95 * ws; streamer(p, 0.6 * k, 0.05 * lerp(1, 1.5, ch), 0.12, 1.1, sash, 0.05); streamer(p, 0.42 * k, 0.045 * lerp(1, 1.5, ch), 0.05, 3.4, sash, -0.05);
    },
  };
  Object.assign(HATS, {
    basket() { // the flute monk's: it hides the whole head
      skull(() => {
        const c = K.hatCol, at = (a, y, o = 0) => { const r = lerp(1.36, 1.2, smooth(-1.3, 1.1, y)) + o; return [Math.sin(a) * r, y, Math.cos(a) * r]; };
        use(c, 'straw', 'straw', 0.28, 1.1); g.lathe([[1.36, -1.32], [1.35, -0.9], [1.28, 0], [1.22, 0.8], [1.18, 1.08], [1.0, 1.24], [0.55, 1.34], [0, 1.37]], 34, { colf: (y, a) => { const n = Math.sin(a * 17) * Math.sin(y * 14); return n > 0.35 ? pale(c, 0.14) : n < -0.35 ? dark(c, 0.3) : c; } });
        use(dark(c, 0.75), 'straw'); g.lathe([[0, -0.9], [1.34, -1.31]], 24);
        use(dark(c, 0.3), 'straw', 'straw', 0.2, 0.6); for (let k = 0; k < 14; k++) { const a = ((k + 0.5) / 14) * TAU; g.tube([-1.3, -0.4, 0.5, 1.06].map((y) => at(a, y, 0.02)), 0.026, 4); }
        for (const y of [-0.85, -0.42, 0.72, 1.02]) g.tube(Array.from({ length: 29 }, (_, k) => at((k / 28) * TAU, y, 0.02)), 0.028, 4);
        use(pale(c, 0.12), 'straw', 'rope', 0.1, 0.9); g.tube(Array.from({ length: 33 }, (_, k) => at((k / 32) * TAU, -1.31, 0)), 0.07, 6);
        g.set('#08090b', m.hide).tex(null).surf((u, v) => at((u - 0.5) * 1.5, lerp(-0.12, 0.5, v), 0.03), 12, 3, { two: true });
        for (const s of [-1, 1]) g.set(I ? '#ffffff' : '#f7e9c8', [0.6, I ? 0.45 : 0.25, 0, 0]).at([M.t(...at(s * 0.3, 0.2, 0.035)), M.ry(s * 0.3), M.rz(s * 0.22)], () => g.ball(0.15, 0.055, 0.02, 9));
        use(c, 'straw'); for (let k = 0; k < 7; k++) g.tube([at(-0.72 + k * 0.24, -0.14, 0.07), at(-0.72 + k * 0.24, 0.52, 0.07)], 0.024, 4); for (const y of [-0.13, 0.51]) g.tube(Array.from({ length: 9 }, (_, k) => at(-0.76 + k * 0.19, y, 0.07)), 0.034, 5);
        if (K.snow) { snowy(); g.at([M.t(0, 1.34, 0), M.s(0.95, 0.15, 0.95)], () => g.blob(1, 0.24, 5, { det: 2 })); }
      });
    },
    fox() { // a smooth pale mask with long ears, painted in a few strokes
      const c = I ? '#eceef2' : '#f3ece0', snout = (az, el) => 0.62 * Math.exp(-((az / 0.36) ** 2) - ((el + 0.3) / 0.27) ** 2) + 0.1 * Math.exp(-(((Math.abs(az) - 0.75) / 0.3) ** 2) - ((el + 0.2) / 0.35) ** 2), at = (az, el, o = 0) => P(az, el, 1.17 + snout(az, el) + o), lit = [0.6, I ? K.glow * 0.7 : 0, 0.1, 0.4];
      skull(() => {
        g.set(c, lit).tex(null).surf((u, v) => { const az = (u - 0.5) * 2.7 * Math.sqrt(1 - 0.55 * (2 * v - 1) ** 4), el = lerp(-0.98, 0.98, v); return at(az, el); }, 28, 20, { two: true });
        for (const s of [-1, 1]) {
          g.set(c, lit).at([M.t(s * 0.62, 0.86, 0.42), M.rz(-s * 0.3), M.rx(-0.12), M.s(1, 1, 0.5)], () => g.lathe([[0.36, 0], [0.37, 0.25], [0.26, 0.72], [0.1, 1.1], [0, 1.22]], 12));
          g.set(I ? '#14151a' : '#9c3a2c', m.hide).at([M.t(s * 0.63, 0.98, 0.5), M.rz(-s * 0.3), M.rx(-0.06), M.s(1, 1, 0.5)], () => g.lathe([[0.2, 0], [0.22, 0.2], [0.14, 0.56], [0, 0.84]], 10));
          g.set('#0d0e11', m.hide).tube(line([at(s * 0.24, -0.0, 0.0), at(s * 0.4, 0.1, 0.012), at(s * 0.6, 0.16, 0.012), at(s * 0.86, 0.32, 0.01)], 9), (t) => 0.055 * Math.sin(clamp(t * 0.9 + 0.1) * PI) + 0.012, 6); // the eye, a long rising cut
          const paint = I ? '#5c616c' : '#b8402c'; g.set(paint, m.hide); for (const [a, b2, e, f, w] of [[0.62, 1.0, -0.12, -0.02, 0.026], [0.6, 0.98, -0.28, -0.24, 0.026], [0.2, 0.34, 0.46, 0.66, 0.05]]) g.tube(line([at(s * a, e, 0.008), at(s * (a + b2) * 0.5, (e + f) / 2 - 0.02, 0.012), at(s * b2, f, 0.006)], 6), (t) => w * (1 - 0.7 * t), 5);
        }
        g.set('#0d0e11', m.gloss).at(M.t(...at(0, -0.24, 0.0)), () => g.ball(0.1, 0.075, 0.07, 10)); g.set(I ? '#2a2c32' : '#7a2a20', m.hide).tube(line([at(-0.42, -0.5, 0.004), at(-0.16, -0.56, 0.01), at(0, -0.5, 0.012), at(0.16, -0.56, 0.01), at(0.42, -0.5, 0.004)], 12), 0.02, 5);
        scarfy(dark(sash, 0.1)); g.tube(Array.from({ length: 23 }, (_, k) => { const a = 1.2 + (k / 22) * (TAU - 2.4); return P(a, 0.16, 1.13); }), 0.05, 5); g.at(M.t(0, 0.18, -1.2), () => g.blob(0.12, 0.2, 3, { det: 1 }));
        if (K.snow) { snowy(); g.at([M.t(0, 1.06, -0.25), M.s(0.55, 0.1, 0.6)], () => g.blob(1, 0.25, 4, { det: 2 })); }
      });
    },
    crest() { // a light helmet that carries the moon
      skull(() => {
        const c = I ? '#3f434c' : mixc(K.cloth2, '#3b4468', 0.6); use(c, 'hide', 'metal', 0.3, 0.8);
        g.surf((u, v) => { const az = az0(u), el = lerp(0.44, PI / 2, v); return P(az, el, 1.15 + 0.03 * Math.abs(Math.sin(az * 5)) ** 8 * (1 - v)); }, 50, 7, { closeU: true, flip: true, colf: (u) => (Math.abs(Math.sin(az0(u) * 5)) > 0.96 ? (I ? '#aeb4c0' : K.gold) : c) });
        cloth(g, (s, t) => P((s - 0.5) * 2.7, 0.47 - 0.16 * t, 1.17 + 0.36 * t * Math.cos((s - 0.5) * 2.4)), 0.055, 15, 3, (s, t) => (t > 0.75 ? (I ? '#aeb4c0' : K.gold) : c));
        for (const s of [-1, 1]) cloth(g, (q, t) => P(s * (1.28 + (q - 0.5) * 0.62 * (1 - 0.35 * t)), 0.4 - 1.05 * t, 1.2 + 0.05 * t), 0.05, 5, 5, (q, t) => (t > 0.85 ? (I ? '#aeb4c0' : K.gold) : c));
        for (let k = 0; k < 2; k++) cloth(g, (s, t) => P(PI + (s - 0.5) * 3.6, 0.4 - 0.26 * k - 0.29 * t, 1.17 + 0.1 * k + 0.15 * t), 0.045, 20, 2, (s, t) => (t > 0.8 ? (I ? '#8d93a0' : K.gold) : dark(K.cloth2, 0.05)));
        chinCord();
        g.set(I ? '#f2f4f8' : '#f0cf7a', I ? [0.7, 0.24, 0, 0.2] : m.gold).tex(null); g.at([M.t(0, 1.62, 0.92), M.rx(-0.14)], () => cloth(g, (s, t) => { const f = (t - 0.5) * 4.75, w = 0.46 * Math.cos((t - 0.5) * PI * 0.985) ** 0.8, r = 1.08 - s * w; return [Math.sin(f) * r, -Math.cos(f) * r, 0.05 * Math.sin(s * PI)]; }, 0.09, 4, 42));
        gilt(); g.at([M.t(0, 0.62, 1.12), M.rx(-0.3)], () => g.box(0.2, 0.3, 0.1, 0.03, 1)); if (K.snow) { snowy(); g.at([M.t(0, 1.16, -0.3), M.s(0.6, 0.1, 0.55)], () => g.blob(1, 0.25, 6, { det: 2 })); }
      });
    },
    veil() { // a wide hat with torn gauze hanging from it
      skull(() => { g.at([M.t(0, 0.64, -0.05), M.rx(-0.06)], () => woven(lerp(2.35, 1.9, ch), 0.95, true, 16, 9)); band(0.5, 0.2, sash); });
      const c = I ? '#878d99' : mixc(sash, '#e9e2d6', 0.55), H0 = 0.215 * (K.head / 0.155), open = 0.46; use(c, 'lit', K.weave, 0.16, 0.8);
      cloth(g, (s, t) => {
        const a = open + s * (TAU - 2 * open), r = 1.6 + 0.09 * Math.sin(a * 11 + seed) * (0.3 + t) + 0.05 * Math.sin(a * 5), q = t * (0.8 + 0.2 * Math.abs(Math.sin(a * 4.5 + seed)) ** 0.5 - 0.26 * smooth(0.74, 0.95, vnoise(a * 3.7 + seed, 1.7)));
        const p = hp([Math.sin(a) * r, 0.72, Math.cos(a) * r]), o = norm(sub(p, HO)); return add(add(add(p, [0, -1, 0], H0 * 1.25 * q), wind, 0.13 * q ** 1.7 * lerp(1, 1.4, ch)), [o[0], 0, o[2]], 0.02 * q);
      }, 0.006, 62, 12, (s, t) => { const f = Math.sin((open + s * (TAU - 2 * open)) * 11 + seed); return t > 0.9 ? pale(c, 0.3) : f < -0.4 ? dark(c, 0.35) : f > 0.6 ? pale(c, 0.15) : c; });
    },
  });
  if (only) { g = paper; HEAD = M.s(HR * hw, HR, HR * hd); }
  // last, so that a bare head only lacks the end of the list
  if (!bare || is('topknot', 'tail', 'ribbon')) HATS[hat]?.();
  g.tex(null);
}
/** The headgear alone, centred on where the head would be: for a hat that flies off. */
export const hatOnly = (g, hat, sash, look) => ninja(g, { hat, sash, look, pose: 'stand', only: true });

/* ------------------------------------------------------------------ in ink */
/** Grown-up proportions, black cloth with moonlit edges, a pale face strip, snow where it settles. */
export const INK_LOOK = { ink: true, head: 0.155, bulk: 1, cloth: '#2c2f37', cloth2: '#191a20', wrap: '#a2a6af', skin: '#f2f3f4', hatCol: '#a9abae', hair: '#101115', metal: '#d3d6dc', gold: '#9aa0ab', cloak: 1, snow: true, glow: 0.16, wind: [0.94, 0, 0.34] };
export const INK_SIZE = 1.32;
const washed = (c, t = 0.8) => { const [r, g, b] = mixc(c, c, 0), l = r * 0.3 + g * 0.59 + b * 0.11; return mixc([r + (l - r) * t, g + (l - g) * t, b + (l - b) * t], '#b4b9c2', 0.4); };
/**
 * A player in ink: feet on y = 0, facing +z, wind [x, y, z] in the figure's own space. A dead player lies on y = 0, head
 * towards +z, the middle of the body over the origin. pose: a name from STANCE; bare: without the hat; floor(x, z) in the
 * figure's own units (one unit is INK_SIZE).
 */
export function inkNinja(g, p, seed, wind = INK_LOOK.wind, { pose, bare, floor, look } = {}) {
  const lie = (pose ?? (p.dead ? 'fallen' : '')) === 'fallen';
  return g.at([M.s(INK_SIZE), M.t(0, 0, lie ? -0.2 : 0)], () => ninja(g, { hat: p.hat, sash: washed(p.sash), pose: pose ?? (p.dead ? 'fallen' : undefined), seed, bare, floor, look: { ...INK_LOOK, wind, ...look } }));
}
