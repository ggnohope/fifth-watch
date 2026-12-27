/** The light of a night: dusk, five watches, dawn. The moon crosses the sky and every shadow turns with it. */
import type { Layout } from './layout';
import { lerp, PI, type Vec } from './math';
import type { Light, Mist, Sky } from './renderer';
import type { Look } from './stage';

/** az, el: the moon that casts the shadows (degrees; az 0 is straight behind the hall, + to the right); sky: the moon that is seen. */
export interface Night {
  az: number; el: number; sky: Vec; sun: Vec; amb: Vec; gnd: Vec; fog: Vec; fogD: number; fogK: number;
  h: Vec; m: Vec; z: Vec; moon: Vec; ridge: Vec; stars: number;
  mist: number; snow: number; size: number; flake: number; exp: number; vig: number;
}
const GND = [0.05, 0.05, 0.06];
/** 0: dusk, before the night; 1 to 5: the watches; 6: dawn. */
const NIGHT: Night[] = [
  { az: -74, el: 24, sky: [-58, 8], sun: [0.62, 0.57, 0.6], amb: [0.262, 0.236, 0.292], gnd: [0.07, 0.066, 0.076], fog: [0.215, 0.186, 0.222], fogD: 17, fogK: 0.11, h: [0.6, 0.49, 0.53], m: [0.25, 0.21, 0.27], z: [0.085, 0.076, 0.112], moon: [0.72, 0.69, 0.74], ridge: [0.092, 0.078, 0.1], stars: 0, mist: 0.6, snow: 110, size: 0.045, flake: 0.9, exp: 1, vig: 0.75 },
  { az: -66, el: 25, sky: [-46, 9.5], sun: [0.58, 0.56, 0.62], amb: [0.215, 0.198, 0.262], gnd: GND, fog: [0.15, 0.133, 0.172], fogD: 17, fogK: 0.12, h: [0.44, 0.37, 0.45], m: [0.15, 0.128, 0.178], z: [0.04, 0.036, 0.06], moon: [1.05, 0.98, 1.02], ridge: [0.055, 0.046, 0.066], stars: 0.15, mist: 0.55, snow: 150, size: 0.045, flake: 0.9, exp: 1, vig: 0.85 },
  { az: -46, el: 33, sky: [-33, 9.8], sun: [0.82, 0.87, 0.96], amb: [0.135, 0.17, 0.245], gnd: GND, fog: [0.055, 0.066, 0.092], fogD: 19, fogK: 0.15, h: [0.13, 0.15, 0.2], m: [0.03, 0.037, 0.056], z: [0.006, 0.008, 0.014], moon: [1.7, 1.74, 1.8], ridge: [0.016, 0.018, 0.027], stars: 1, mist: 0.25, snow: 60, size: 0.04, flake: 0.9, exp: 1.02, vig: 0.95 },
  { az: -12, el: 43, sky: [-14, 14], sun: [0.52, 0.55, 0.6], amb: [0.225, 0.25, 0.3], gnd: GND, fog: [0.15, 0.165, 0.2], fogD: 13.5, fogK: 0.13, h: [0.2, 0.217, 0.25], m: [0.1, 0.11, 0.135], z: [0.045, 0.05, 0.066], moon: [0.62, 0.65, 0.7], ridge: [0.05, 0.056, 0.07], stars: 0, mist: 0.95, snow: 900, size: 0.062, flake: 0.9, exp: 1, vig: 0.8 },
  { az: 29, el: 34, sky: [13, 9], sun: [0.9, 0.93, 0.99], amb: [0.088, 0.108, 0.16], gnd: GND, fog: [0.03, 0.036, 0.052], fogD: 18, fogK: 0.2, h: [0.07, 0.08, 0.108], m: [0.016, 0.019, 0.03], z: [0.003, 0.004, 0.007], moon: [1.9, 1.92, 1.95], ridge: [0.008, 0.01, 0.015], stars: 0.7, mist: 0.3, snow: 260, size: 0.045, flake: 0.9, exp: 1.03, vig: 1.3 },
  { az: 42, el: 23, sky: [30, 8], sun: [0.64, 0.65, 0.68], amb: [0.285, 0.3, 0.335], gnd: GND, fog: [0.27, 0.285, 0.315], fogD: 16, fogK: 0.1, h: [0.66, 0.665, 0.68], m: [0.33, 0.345, 0.385], z: [0.13, 0.142, 0.18], moon: [1, 1, 1], ridge: [0.13, 0.14, 0.165], stars: 0, mist: 0.85, snow: 40, size: 0.04, flake: 0.9, exp: 1.04, vig: 0.6 },
  { az: 56, el: 30, sky: [42, 7], sun: [0.93, 0.92, 0.92], amb: [0.25, 0.27, 0.32], gnd: [0.1, 0.1, 0.11], fog: [0.25, 0.26, 0.29], fogD: 18, fogK: 0.11, h: [0.72, 0.68, 0.66], m: [0.4, 0.4, 0.44], z: [0.17, 0.185, 0.235], moon: [0.75, 0.77, 0.82], ridge: [0.16, 0.165, 0.19], stars: 0, mist: 0.6, snow: 26, size: 0.04, flake: 0.3, exp: 1.02, vig: 0.62 },
];

function mix<T>(a: T, b: T, t: number): T {
  if (typeof a === 'number') return lerp(a, b as number, t) as T;
  if (Array.isArray(a)) return a.map((x, i) => mix(x, (b as unknown[])[i], t)) as T;
  const o = {} as Record<string, unknown>;
  for (const k in a) o[k] = mix(a[k], b[k], t);
  return o as T;
}
/** The night at watch w: -1 dusk, 0 to 4, 5 dawn; any number between is on the way. */
export function nightAt(w: number): Night {
  const x = Math.max(0, Math.min(6, w + 1)),
    k = Math.min(5, Math.floor(x));
  return mix(NIGHT[k], NIGHT[k + 1], x - k);
}
/** From one watch straight to another: a new evening does not run back through the whole night. */
export const between = (from: number, to: number, t: number): Night => (t <= 0 ? nightAt(from) : t >= 1 ? nightAt(to) : mix(nightAt(from), nightAt(to), t));

const dirOf = (az: number, el: number): Vec => {
  const a = (az * PI) / 180,
    e = (el * PI) / 180;
  return [Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e)];
};
/** How far things reach grows with the ring. */
export const reach = (L: Layout) => 1 + L.o * 0.13;
/** All of the renderer's scene that is weather. cloud 0..1: how much of the moon a passing cloud takes away. */
export function weather(L: Layout, q: Night, cloud = 0) {
  const big = reach(L),
    dim = 1 - 0.55 * cloud,
    c = q.fog.map((x) => x * 1.7 + 0.03),
    light: Light = { dir: dirOf(q.az, q.el), ext: 14.5 * big, sun: q.sun.map((x) => x * dim), sky: q.amb.map((x) => x * (1 + 0.12 * cloud)), gnd: q.gnd, fog: q.fog, fogD: q.fogD * big, fogK: q.fogK, soft: 0.02 },
    sky: Sky = { h: q.h, m: q.m, z: q.z, moon: [...dirOf(q.sky[0], q.sky[1]), 0.112], moonC: q.moon.map((x) => x * dim), stars: q.stars, ridge: q.ridge },
    mist: Mist[] = [
      { y: 0.55, size: 30 * big, c, op: q.mist, hole: [6.5 * big, 12 * big], thin: 0 },
      { y: 1.5, size: 34 * big, c, op: q.mist * 0.8, hole: [9 * big, 15 * big], thin: 0 },
    ];
  return { light, sky, mist, bg: q.fog, exp: q.exp, vig: q.vig, dots: { at: [0, 3.2, 0], box: [19, 7.5, 19], vel: [0.75, -0.62, 0.2], size: q.size, c: [0.86, 0.9, 0.96], op: q.flake, n: Math.round(q.snow) } };
}
/** The same for an animation that carries the night itself, to spread into Frame.look. */
export const night = (L: Layout, w: number, cloud = 0): Look => weather(L, nightAt(w), cloud);
