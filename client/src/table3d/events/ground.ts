/**
 * Where a killing happens: the way from one place of the ring to another round the stone lanterns, and camera places
 * that nothing stands in front of. All of it follows from the two ring places alone.
 */
import { tall } from '../layout';
import { lanternAt } from '../models/lanterns';
import { M, PI, smooth, TAU } from '../math';
import type { Cam, Stage, Vec } from '../stage';
import { clamp, lerp } from './motion';
import { fit } from './props';

export interface Spot { p: Vec; h: number }
/** Place and heading behind a matrix. */
export const spotOf = (m: number[]): Spot => ({ p: [m[12], m[13], m[14]], h: Math.atan2(m[8], m[10]) });
export const wrap = (a: number) => a - TAU * Math.round(a / TAU);
export const flat = (a: Vec, b: Vec) => Math.hypot(b[0] - a[0], b[2] - a[2]);

/** The row of lanterns as an ellipse on the ground, with room for a cloak: below 1 is inside. */
const lanterns = (st: Stage, x: number, z: number, room = 0) => Math.hypot(x / (1.78 * tall(st.L) + room), (z + 0.16 * tall(st.L)) / (0.62 * tall(st.L) + room));

export interface Ground {
  /** The killer's and the victim's places at the table. */
  A: Spot;
  B: Spot;
  /** Ring place of the victim. */
  place: number;
  /** The side of the victim (its own x) to which the killer passes: 1 or -1. */
  e: number;
  /** A point in the space of the victim's place, counted from where the victim stands: to the killer's passing side, up, out. */
  by(side: number, up: number, out: number): Vec;
  /** The way of the feet, 0..1 by length, and its heading there; it ends beside the victim. */
  way(f: number): Vec;
  heading(f: number): number;
  length: number;
  /** Where the killer comes to rest behind the victim. */
  end: Vec;
}
export function ground(st: Stage, killer: number, victim: number): Ground {
  const L = st.L,
    ia = st.place(killer),
    ib = st.place(victim),
    A = spotOf(st.stand(killer)),
    B = spotOf(st.stand(victim)),
    ta = L.angle(ia),
    tb = L.angle(ib);
  let turn = wrap(tb - ta);
  // straight across there are two ways: take the one that does not end between you and your lamp
  if (Math.abs(Math.abs(turn) - PI) < 0.01) turn = ib === 0 ? -PI : PI;
  const e = turn >= 0 ? 1 : -1,
    out = [Math.sin(tb), Math.cos(tb)],
    side = [Math.cos(tb) * e, -Math.sin(tb) * e],
    by = (s: number, y: number, o: number): Vec => [B.p[0] + side[0] * s + out[0] * o, y, B.p[2] + side[1] * s + out[1] * o];
  // coming from next door he passes close before the victim, from across beside him
  const across = clamp((Math.abs(turn) - 0.9) / 0.8),
    last = by(lerp(0.4, 0.82, across), 0, lerp(-0.72, -0.2, across)),
    // your desk stands where anybody else has free snow behind him
    end = ib === 0 ? by(1.35, 0, -0.35) : by(1.45, 0, 1.15);

  /* a bend through a point inside the ring, pushed outward until the lanterns are clear of it */
  const m = ta + turn / 2,
    u = [Math.sin(m), Math.cos(m)],
    chord = Math.hypot((A.p[0] + last[0]) / 2, (A.p[2] + last[2]) / 2),
    curve = (r: number) => {
      const C = [2 * u[0] * r - (A.p[0] + last[0]) / 2, 2 * u[1] * r - (A.p[2] + last[2]) / 2];
      return (t: number): Vec => {
        const a = (1 - t) ** 2,
          b = 2 * t * (1 - t),
          c = t * t;
        return [a * A.p[0] + b * C[0] + c * last[0], 0, a * A.p[2] + b * C[1] + c * last[2]];
      };
    };
  let r = Math.min(chord, 2.05 + L.o),
    f = curve(r);
  for (let k = 0; k < 24 && Array.from({ length: 21 }, (_, i) => f(i / 20)).some((p) => lanterns(st, p[0], p[2], 0.25) < 1); k++) f = curve((r += 0.12));

  // even steps along it
  const N = 40,
    pts = Array.from({ length: N + 1 }, (_, i) => f(i / N)),
    len = [0];
  for (let i = 1; i <= N; i++) len.push(len[i - 1] + flat(pts[i - 1], pts[i]));
  const length = len[N],
    way = (x: number): Vec => {
      const l = clamp(x) * length;
      let i = 1;
      while (i < N && len[i] < l) i++;
      const q = (l - len[i - 1]) / (len[i] - len[i - 1] || 1);
      return [lerp(pts[i - 1][0], pts[i][0], q), 0, lerp(pts[i - 1][2], pts[i][2], q)];
    },
    heading = (x: number) => {
      const a = way(clamp(x - 0.04)),
        b = way(clamp(x + 0.04));
      return Math.atan2(b[0] - a[0], b[2] - a[2]);
    };
  return { A, B, place: ib, e, by, way, heading, length, end };
}

/* ------------------------------------------------------------------ cameras */
/** The camera at eye that looks at p. */
export function aim(eye: Vec, p: Vec, fov: number): Cam {
  const d = [eye[0] - p[0], eye[1] - p[1], eye[2] - p[2]],
    l = Math.hypot(...d) || 1;
  return { yaw: (Math.atan2(d[0], d[2]) * 180) / PI, pitch: (Math.asin(d[1] / l) * 180) / PI, dist: l, fov, at: p, shift: [0, 0] };
}
export const eyeOf = (c: Cam): Vec => {
  const p = (c.pitch * PI) / 180,
    y = (c.yaw * PI) / 180;
  return [c.at[0] + Math.sin(y) * Math.cos(p) * c.dist, c.at[1] + Math.sin(p) * c.dist, c.at[2] + Math.cos(y) * Math.cos(p) * c.dist];
};
/** Big things of the courtyard near the ring, [x, z, radius]; it grows with the ring by the same factor as the courtyard. */
const YARD = [[-6.3, 2.6, 1.0], [-7.3, 1.35, 0.6], [6.4, -2.9, 0.6], [7.3, -3.9, 0.4], [5.6, -4.3, 0.4], [-7.1, -0.9, 1.2], [5.3, 5.6, 0.75], [5.0, 5.0, 0.7], [-5.1, 4.9, 0.8], [-5.7, 5.5, 0.6], [-9.3, 0.7, 0.5], [8.2, 1.2, 0.5]];
export interface Thing { x: number; z: number; r: number; top: number }
/** What a low camera has to reckon with: things in its way, and a picture that may be narrow (wide: how much more it has to see). */
export interface Around { list: Thing[]; wide: number }
/** Everything such a camera could hide behind, except the seats in `but`. */
export function things(st: Stage, but: number[]): Around {
  const big = 1 + st.L.o * 0.13,
    T = tall(st.L);
  const list = [
    ...Array.from({ length: 5 }, (_, k) => {
      const [x, z] = lanternAt(st.L, k);
      return { x, z, r: 0.34 * T, top: 1.02 * T };
    }),
    ...YARD.map(([x, z, r]) => ({ x: x * big, z: z * big, r, top: 2 })),
    ...Array.from({ length: st.n }, (_, s) => s).filter((s) => !but.includes(s)).map((s) => {
      const { p } = spotOf(st.stand(s));
      return { x: p[0], z: p[2], r: 0.62, top: 2 };
    }),
    ...(st.place(but[0]) === 0 || st.place(but[1]) === 0 ? [] : [{ x: 0, z: 4.9 + st.L.o, r: 1.6, top: 0.6 }]),
  ];
  return { list, wide: Math.min(1.65, 1 / fit(st, 1.25)) };
}
/** The same view through a wider lens, so that a tall narrow picture still holds two figures side by side. */
export const widened = (cam: Cam, by: number): Cam => (by === 1 ? cam : { ...cam, fov: Math.min(84, (Math.atan(Math.tan((cam.fov * PI) / 360) * by) * 360) / PI) });
/**
 * Brings the eye nearer to what it looks at until no thing stands between them or around it. The picture keeps its
 * size: the nearer the eye, the wider it sees.
 */
export const clear = (cam: Cam, around: Around, least = 1.7): Cam => closer(cam, room(cam, around, least), around.wide);
const closer = (cam: Cam, k: number, wide: number): Cam => (k >= 1 ? widened(cam, wide) : widened({ ...cam, dist: cam.dist * k }, Math.max(wide, 1 / Math.sqrt(k))));
/** The same for a whole shot: as near as its narrowest moment asks for, all the way, so that the camera never darts forward in the middle. */
export function steady(shot: (s: number) => Cam, from: number, to: number, around: Around, least?: number): (s: number) => Cam {
  let k = 0;
  return (s) => {
    k ||= Math.min(...Array.from({ length: 17 }, (_, i) => room(shot(lerp(from, to, i / 16)), around, least)));
    return closer(shot(s), k, around.wide);
  };
}
/** How near the eye has to come, as a part of its distance. */
export function room(cam: Cam, { list }: Around, least = 1.7): number {
  const e = eyeOf(cam),
    a = cam.at,
    L = flat(e, a) || 1;
  let k = 1;
  for (const t of list) {
    const dx = (e[0] - a[0]) / L,
      dz = (e[2] - a[2]) / L,
      along = (t.x - a[0]) * dx + (t.z - a[2]) * dz,
      off = Math.abs((t.x - a[0]) * dz - (t.z - a[2]) * dx),
      near = t.r + 0.3,
      soft = near + 0.4;
    if (along <= 0.2 || off >= soft) continue;
    const front = along - Math.sqrt(Math.max(0, near * near - off * off)),
      // Little by little, or the picture would jump when somebody walks past a thing: near its side and near its top.
      much = smooth(soft, near, off) * smooth(t.top + 0.35, t.top, lerp(a[1], e[1], clamp(front / L)));
    k = Math.min(k, lerp(1, Math.min(1, front / L), much));
  }
  return Math.max(k, least / cam.dist);
}
/** The turn of a camera nearest to another's, so that it does not go the long way round. */
export const nearest = (yaw: number, to: number) => to + (((((yaw - to) % 360) + 540) % 360) - 180);
/** A picture at p that faces the eye, turned by tilt, w wide and h high, moved along itself by `from`. */
export const towards = (eye: Vec, p: Vec, tilt: number, w: number, h: number, from = 0) => {
  const d = [eye[0] - p[0], eye[1] - p[1], eye[2] - p[2]],
    l = Math.hypot(...d) || 1;
  return M.chain(M.t(p[0], p[1], p[2]), M.ry(Math.atan2(d[0], d[2])), M.rx(-Math.asin(d[1] / l)), M.rz(tilt), M.t(from, 0, 0), M.s(w, h, 1));
};
