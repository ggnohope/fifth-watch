// @ts-nocheck -- drawing code full of loose number lists; types would double its length without catching a mistake.
/** Five stone lanterns in the middle, one for each watch. */
import { Geo } from '../geo';
import { glyph } from '../glyphs';
import { tall } from '../layout';
import { M, mixc, PI, rng, TAU, vnoise } from '../math';
import { ROLES } from '../../shared/types';
import { canvas, inked } from './brush';
import { bx, DRY, heap, mt, post, SNOW, WET } from './tools';

export const lanternAt = (L, k) => [(k - 2) * 0.76 * tall(L), (-0.42 + 0.13 * (k - 2) ** 2) * tall(L)];
/** Where lantern k stands; a burnt-down one has sunk and leans (sunk 0..1). */
export const lanternM = (L, k, sunk = 0) => M.chain(M.t(lanternAt(L, k)[0], (-0.07 - 0.03 * k) * sunk, lanternAt(L, k)[1]), M.ry((k - 2) * -0.09), M.rz((rng(k + 50)() - 0.5) * 0.13 * sunk), M.s(tall(L)));
/** The stone of a lantern, 0.86 high. box: the dark inside; window: the side windows' [colour, material]; jewel: the top is not yet under snow. */
function lanternStone(g, k, { base = '#888d97', box = '#33363c', window = ['#0f1013', DRY], jewel = true } = {}) {
  const stone = (c = base) => mt(g, c, 'stone', 0.35, 1.2);
  stone().cyl(0.24, 0.07, 6, 0.012); stone(mixc(base, '#33363d', 0.25)); post(g, 0, 0.065, 0, 0.18, 0.06, 6, 0.15);
  stone(); for (let q = 0; q < 6; q++) g.at([M.ry((q / 6) * TAU + 0.52), M.t(0, 0.075, 0.13)], () => g.ball(0.05, 0.035, 0.05, 8));
  post(g, 0, 0.12, 0, 0.085, 0.2, 8, 0.075); g.at(M.t(0, 0.2, 0), () => g.lathe([[0.08, 0], [0.105, 0.012], [0.105, 0.03], [0.08, 0.042]], 14));
  g.at(M.t(0, 0.305, 0), () => g.lathe([[0.07, 0], [0.13, 0.025], [0.215, 0.05, 1], [0.215, 0.08, 1], [0, 0.08]], 6));
  g.at(M.t(0, 0.38, 0), () => {
    mt(g, box, null).box(0.3, 0.32, 0.28, 0.01);
    stone(); for (const a of [-1, 1]) for (const b of [-1, 1]) bx(g, a * 0.155, 0, b * 0.145, 0.055, 0.32, 0.055, 0.01);
    for (const y of [0, 0.285]) { bx(g, 0, y, 0.15, 0.33, 0.035, 0.03, 0.006); for (const a of [-1, 1]) bx(g, a * 0.16, y, 0, 0.03, 0.035, 0.31, 0.006); }
    if (window) lanternWindows(g, ...window);
    stone(); for (const a of [-1, 1]) for (const b of [-0.035, 0.035]) bx(g, a * 0.164, 0.07, b, 0.012, 0.18, 0.014, 0.003);
  });
  // six-sided roof with curled corners and a jewel on top
  stone().at([M.t(0, 0.71, 0), M.s(0.84, 1, 0.84)], () => { g.lathe([[0, 0], [0.3, 0.0, 1], [0.31, 0.04], [0.2, 0.09], [0.11, 0.16], [0.07, 0.2], [0, 0.205]], 6); for (let q = 0; q < 6; q++) g.at([M.ry((q / 6) * TAU), M.t(0.3, 0.015, 0)], () => g.tube([[-0.05, 0, 0], [0.01, 0.02, 0], [0.035, 0.065, 0]], (t) => 0.026 * (1 - t * 0.6), 7)); });
  if (jewel) stone().at(M.t(0, 0.9, 0), () => g.lathe([[0.03, 0], [0.055, 0.03], [0.05, 0.07], [0.012, 0.12], [0, 0.125]], 12));
  const I = rng(k + 8); mt(g, '#e3e7ee', null, 1, 0, WET); for (let q = 0; q < 9; q++) { const a = I() * TAU, h = 0.05 + 0.13 * I() ** 2; g.at([M.t(Math.sin(a) * 0.245, 0.715, Math.cos(a) * 0.245), M.rx(PI)], () => g.lathe([[0.014, 0], [0.008, h * 0.5], [0.001, h]], 5)); }
}
function lanternWindows(g, c, m) { mt(g, c, null, 1, 0, m); for (const a of [-1, 1]) g.at([M.t(a * 0.151, 0.16, 0), M.rz((-a * PI) / 2)], () => g.cyl(0.085, 0.012, 16, 0.003)); }
/** Its snow cap, standing on y = 0.735 of the lantern; cap: how thick. */
const lanternCap = (g, k, cap) => mt(g, SNOW, 'snow', 0.4, 0.8).surf((u, v) => { const a = u * TAU, lob = 1 + 0.05 * Math.sin(a * 5 + k) + 0.05 * vnoise(a * 2.5, k), r = 0.258 * Math.sin((v * PI) / 2) ** 0.72 * lob, drip = v > 0.93 ? -0.02 - 0.035 * vnoise(a * 4 + k, 3) : 0; return [Math.sin(a) * r, 0.16 * cap * Math.cos((v * PI) / 2) ** 0.8 + 0.02 + drip + 0.018 * Math.sin(a * 3 + k) * v, Math.cos(a) * r]; }, 40, 12, { closeU: true, two: true });
/** The snow round its foot, thick (past) or thin; in the lantern's own space. */
function lanternFoot(g, k, past) {
  heap(g, 0.05, 0.08, 0.36, 0.28, past ? 0.24 : 0.08, k + 30); heap(g, -0.14, -0.05, 0.27, 0.22, past ? 0.21 : 0.07, k + 40);
  heap(g, 0, 0.0, 0.21, 0.19, past ? 0.05 : 0.03, k + 80, 0.13);
}
const FIRE = ['#ff8a3c', [0.9, 0.5, 0, 0]];
/** Lantern k as one shape, for scenes in which it only stands there: before its watch (off), burning (on), burnt down (out). */
export function lantern(g, k, state) {
  const past = state === 'out', now = state === 'on';
  lanternStone(g, k, { base: past ? '#6c717b' : '#888d97', box: past ? '#24262b' : now ? '#3a1c14' : '#33363c', window: now ? FIRE : undefined, jewel: !past });
  g.at(M.t(0, 0.735, 0), () => lanternCap(g, k, now ? 0.45 : past ? 1.05 : 0.75));
  if (!now) heap(g, 0, 0.17, 0.16, 0.05, 0.05, k + 70, 0.385);
  lanternFoot(g, k, past);
}
/**
 * All five in parts, so that they can be lit and snuffed: for lantern k { stone, windows, cap, foot, ledge }, meshes in
 * its own space (cap is 1 thick and stands at y 0.735), and its paper panes { off, on, out }.
 */
export function lanternParts(R) {
  return Array.from({ length: 5 }, (_, k) => {
    const one = (f) => { const g = new Geo(); f(g); return R.mesh(g); };
    return {
      stone: one((g) => lanternStone(g, k, { base: '#7d828c', window: null })), windows: one((g) => g.at(M.t(0, 0.38, 0), () => lanternWindows(g, '#0f1013', DRY))),
      cap: one((g) => lanternCap(g, k, 1)), foot: one((g) => lanternFoot(g, k, true)), ledge: one((g) => heap(g, 0, 0, 0.16, 0.05, 0.05, k + 70, 0)),
      panes: { off: R.decal(pane(k, 'off'), 0.27, 0.265), on: R.decal(pane(k, 'on'), 0.27, 0.265), out: R.decal(pane(k, 'out'), 0.27, 0.265) },
    };
  });
}
/** Where a lantern's paper pane sits. */
export const PANE = M.t(0, 0.54, 0.146);
/** The picture on a lantern's paper: unlit (off), burning (on), gone out (out). */
export const pane = (k, state) => canvas(224, 224, (c) => {
  const now = state === 'on', past = state === 'out';
  if (now) { const g = c.createRadialGradient(112, 130, 10, 112, 118, 146); g.addColorStop(0, '#ffd9a0'); g.addColorStop(0.45, '#ff8a3c'); g.addColorStop(1, '#d8300e'); c.fillStyle = g; } else c.fillStyle = past ? '#3d4149' : '#dfe3e8';
  c.fillRect(0, 0, 224, 224);
  inked(c, 224, 224, (x) => glyph(x, ROLES[k], 112, 112, 180), past ? '#8f95a0' : '#120d0c', k + 3, { bleed: 2, dry: past ? 0.7 : 0.2 });
});
