/**
 * The next watch: the flame leaps from the burnt-down lantern to the next one, a stroke of fire that thins behind its
 * head, and the old wick smokes. The lanterns themselves and the light of the night belong to the table.
 */
import { tall } from '../layout';
import { lanternM } from '../models/lanterns';
import { M, PI, rng, vnoise } from '../math';
import type { Decal, EventAnims, Mesh, Stage, Vec } from '../stage';
import { canvas, clamp, empty, facing, frameOf, lerp, puffs } from './motion';
import { glow, mesh } from './props';

/** Second at which the flame leaves, how long it flies, and when the next lantern catches. */
const OFF = 0.12,
  FLY = 0.74;
export const CATCH = OFF + FLY;
const LEN = 2.2,
  WIND = [0.94, 0, 0.34],
  FIRE = '255,98,40';

const smoke = (st: Stage): Decal =>
  st.once('ev-smoke', () =>
    st.R.decal(
      canvas(128, 128, (c) => {
        const r = rng(3);
        for (let k = 0; k < 16; k++) {
          const x = 64 + (r() - 0.5) * 58,
            y = 64 + (r() - 0.5) * 58,
            q = 16 + r() * 22,
            g = c.createRadialGradient(x, y, 0, x, y, q);
          g.addColorStop(0, 'rgba(66,70,82,.34)');
          g.addColorStop(0.75, 'rgba(66,70,82,.2)');
          g.addColorStop(1, 'rgba(66,70,82,0)');
          c.fillStyle = g;
          c.fillRect(0, 0, 128, 128);
        }
      }),
      1, 1,
    ),
  );
/** One hair of the burning stroke: a flat dab, long in x. */
const hair = (st: Stage): Mesh => st.once('ev-fire-hair', () => mesh(st, (g) => g.set('#e8401a', [0.9, 0.42, 0, 0]).at(M.s(1, 0.34, 0.5), () => g.ball(0.05, 0.05, 0.05, 8))));
const tongue = (st: Stage): Mesh => st.once('ev-fire-tongue', () => mesh(st, (g) => g.set('#ffb163', [0.9, 0.9, 0, 0]).lathe([[0, 0], [0.026, 0.012], [0.036, 0.045], [0.022, 0.1], [0.006, 0.15], [0, 0.17]], 12)));

export const watch: NonNullable<EventAnims['watch']> = (st, ev) => {
  const k = clamp(ev.watch, 0, 4),
    T = tall(st.L),
    mouth = (i: number): Vec => M.pt(lanternM(st.L, i, 0), [0, 0.56, 0.2]).slice(0, 3),
    b = mouth(k),
    // the first flame comes down out of the evening
    a = k ? mouth(k - 1) : [b[0] - 1.9, 2.7 * T, b[2] + 1.1],
    top = (k ? 0.72 : 0.25) * T;
  const way = (u: number): Vec => [lerp(a[0], b[0], u), lerp(a[1], b[1], u) + top * Math.sin(PI * u) + (k ? 0.05 * Math.sin(u * 9) : 0.1 * Math.sin(u * 7)), lerp(a[2], b[2], u) + 0.34 * T * Math.sin(PI * u)];
  const r = rng(k * 9 + 4),
    spark = Array.from({ length: 22 }, () => ({ at: r(), life: 0.35 + r() * 0.75, vx: (r() - 0.35) * 0.7, vy: r() * 0.7, z: (r() - 0.5) * 0.3, size: 0.05 + 0.08 * r() }));
  return {
    len: LEN,
    frame(s, view) {
      const out = empty(),
        light = glow(st, FIRE),
        u0 = (s - OFF) / FLY;
      // the stroke of fire
      if (u0 > 0 && u0 < 1.75) {
        const head = Math.min(1, u0) ** 1.35,
          tail = Math.max(0, u0 - 0.42) ** 1.25;
        for (let n = 0; n < 46; n++) {
          const u = n / 45;
          if (u > head || u < tail * 0.98) continue;
          const c = way(u),
            d = way(Math.min(1, u + 0.02)),
            e = way(Math.max(0, u - 0.02)),
            age = clamp((head - u) / Math.max(0.05, head - Math.min(head - 0.02, tail))),
            wd = Math.max(0.05, (1 - age) ** 0.8) * (0.55 + 0.9 * vnoise(n * 0.55 + k, 3));
          for (let h = 0; h < 2; h++) {
            const o = (h - 0.5) * 0.05 * wd + (vnoise(n * 0.9 + h * 7, k) - 0.5) * 0.045 * (0.4 + age);
            out.actors.push({ mesh: hair(st), noShadow: true, model: M.chain(M.t(c[0], c[1] + o * T, c[2]), M.rz(Math.atan2(d[1] - e[1], d[0] - e[0])), M.s(1.15 * T, wd * 1.1 * T, wd * 1.1 * T)) });
          }
        }
        if (u0 < 1.05) {
          const p = way(head);
          out.lamps.push({ p, r: 2.2 * T, c: [3.0, 0.5, 0.1], k: 0.9 });
          out.halos.push(facing(light, p, view, 0.95 * T, { lit: 1.3, op: 0.8, add: true }));
          out.actors.push({ mesh: tongue(st), noShadow: true, model: M.chain(M.t(p[0], p[1] - 0.05, p[2]), M.s(0.9 * T)) });
        }
      }
      // sparks shaken loose, falling and fading
      for (const q of spark) {
        const age = s - OFF - q.at ** (1 / 1.35) * FLY;
        if (age < 0 || age > q.life) continue;
        const c = way(q.at);
        out.halos.push(facing(light, [c[0] + q.vx * age + WIND[0] * age * age * 0.4, c[1] + q.vy * age - 1.5 * age * age, c[2] + q.z], view, q.size, { lit: 2.6, op: (1 - age / q.life) ** 1.5, add: true }));
      }
      // it catches: a burst of light, and snow jumps off the roof
      const lit = s - CATCH;
      if (lit > 0) {
        const flare = Math.max(0, 1 - lit / 0.55);
        if (flare > 0) {
          out.lamps.push({ p: [b[0], b[1], b[2] + 0.16], r: 3.4 * T, c: [3.6, 0.62, 0.12], k: flare });
          out.halos.push(facing(light, [b[0], b[1], b[2] + 0.04], view, (1.2 + 1.8 * flare) * T, { lit: 1.2, op: 0.7 * flare, add: true }));
        }
        puffs(st, out, [b[0], 0.72 * T, b[2] - 0.1], lit, view, { n: 6, size: 0.6 * T, life: 0.7, seed: k + 5 });
      }
      // what is left of the old flame: a thread of smoke that the wind takes, and a last red breath in the wick
      const g = s - OFF;
      if (k && g > 0) {
        const [x, y, z] = a;
        for (let n = 0; n < 12; n++) {
          const age = g - 0.05 - n * 0.09,
            life = Math.min(1.5, LEN - OFF - 0.05 - n * 0.09);
          if (age < 0 || age > life) continue;
          const u = age / life,
            w = 0.14 * Math.sin(age * 3.4 + n * 0.8) * u;
          out.decals.push({ d: smoke(st), model: M.chain(M.t(x + WIND[0] * age * age * 0.34 + w, y + 0.06 + 0.95 * age - 0.16 * age * age, z + WIND[2] * age * age * 0.3), M.ry(view.yaw), M.rx(-view.pitch), M.rz(n * 1.7 + age * 0.6), M.s((0.12 + 0.52 * u) * T)), lit: 0.75, op: 0.85 * Math.min(1, age * 6) * (1 - u) ** 1.3 * (1 - n * 0.05) });
        }
        if (g < 0.9) out.lamps.push({ p: [x, y - 0.1, z + 0.1], r: 0.9 * T, c: [1.2, 0.18, 0.04], k: (1 - g / 0.9) ** 2 });
      }
      return frameOf(out);
    },
  };
};
