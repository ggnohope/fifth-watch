/** Tools shared by the card animations: timing, poses that tumble from one hold to the next, a held-up fan, brush work. */
import { M, PI, rng, vnoise } from '../math';
import type { Cam, Decal, Frame, Mat, Picture, Piece, Stage, TableState, Vec } from '../stage';

/* ------------------------------------------------------------------ time */
export const clamp = (x: number, a = 0, b = 1) => Math.max(a, Math.min(b, x));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
/** Slow start, slow end. */
export const ease = (x: number) => {
  const t = clamp(x);
  return t * t * t * (t * (t * 6 - 15) + 10);
};
/** Quick start, long settling. */
export const glide = (x: number) => 1 - (1 - clamp(x)) ** 3.2;
/** Arrives a little too far and comes back. */
export const settle = (x: number) => {
  const t = clamp(x);
  return t === 1 ? 1 : 1 - Math.exp(-6.2 * t) * Math.cos(t * 7.4) * (1 - t ** 4);
};
/** How far second s is into a movement that starts at a and takes d seconds, 0..1. */
export const span = (s: number, a: number, d: number) => clamp((s - a) / d);
/** 0, up between a and b, 1, down between c and d. */
export const swell = (s: number, a: number, b: number, c: number, d: number) => ease(span(s, a, b - a)) * (1 - ease(span(s, c, d - c)));
/** Half a wave over 0..1: for arcs and hops. */
export const arch = (x: number) => Math.sin(clamp(x) * PI);

/* ------------------------------------------------------------------ poses */
export type Quat = [number, number, number, number];
/** Place, turn and size of something loose. */
export interface Pose {
  p: Vec;
  q: Quat;
  s: number;
}
const about = (axis: 0 | 1 | 2) => (a: number): Quat => {
  const q: Quat = [0, 0, 0, Math.cos(a / 2)];
  q[axis] = Math.sin(a / 2);
  return q;
};
export const qx = about(0),
  qy = about(1),
  qz = about(2);
const times = (a: Quat, b: Quat): Quat => [
  a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1],
  a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
  a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3],
  a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2],
];
/** Turns one after another; the last one happens first, as in M.chain. */
export const turn = (...q: Quat[]): Quat => q.reduce(times);
function slerp(a: Quat, b: Quat, t: number): Quat {
  let d = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3],
    k = 1;
  if (d < 0) {
    d = -d;
    k = -1;
  }
  const w = Math.acos(Math.min(1, d)),
    s = Math.sin(w),
    p = s < 1e-4 ? 1 - t : Math.sin((1 - t) * w) / s,
    q = (s < 1e-4 ? t : Math.sin(t * w) / s) * k;
  return [a[0] * p + b[0] * q, a[1] * p + b[1] * q, a[2] * p + b[2] * q, a[3] * p + b[3] * q];
}
export const matrix = ({ p, q: [x, y, z, w], s }: Pose): Mat => [
  (1 - 2 * (y * y + z * z)) * s, 2 * (x * y + z * w) * s, 2 * (x * z - y * w) * s, 0,
  2 * (x * y - z * w) * s, (1 - 2 * (x * x + z * z)) * s, 2 * (y * z + x * w) * s, 0,
  2 * (x * z + y * w) * s, 2 * (y * z - x * w) * s, (1 - 2 * (x * x + y * y)) * s, 0,
  p[0], p[1], p[2], 1,
];
/** The pose behind a matrix made of a place, turns and one size. */
export function poseOf(m: Mat): Pose {
  const s = Math.hypot(m[0], m[1], m[2]) || 1,
    r = m.map((v) => v / s),
    tr = r[0] + r[5] + r[10];
  let q: Quat;
  if (tr > 0) {
    const k = Math.sqrt(tr + 1) * 2;
    q = [(r[6] - r[9]) / k, (r[8] - r[2]) / k, (r[1] - r[4]) / k, k / 4];
  } else if (r[0] > r[5] && r[0] > r[10]) {
    const k = Math.sqrt(1 + r[0] - r[5] - r[10]) * 2;
    q = [k / 4, (r[4] + r[1]) / k, (r[8] + r[2]) / k, (r[6] - r[9]) / k];
  } else if (r[5] > r[10]) {
    const k = Math.sqrt(1 + r[5] - r[0] - r[10]) * 2;
    q = [(r[4] + r[1]) / k, k / 4, (r[9] + r[6]) / k, (r[8] - r[2]) / k];
  } else {
    const k = Math.sqrt(1 + r[10] - r[0] - r[5]) * 2;
    q = [(r[8] + r[2]) / k, (r[9] + r[6]) / k, k / 4, (r[1] - r[4]) / k];
  }
  return { p: [m[12], m[13], m[14]], q, s };
}
export interface Way {
  /** Raises the middle of the way. */
  lift?: number;
  /** How far the turn has come, if not as far as the place. */
  turnT?: number;
  /** An extra turn, 0 at both ends. */
  spin?: (h: number) => Quat;
}
export function between(a: Pose, b: Pose, t: number, { lift = 0, turnT = t, spin }: Way = {}): Pose {
  const q = slerp(a.q, b.q, turnT);
  return { p: [lerp(a.p[0], b.p[0], t), lerp(a.p[1], b.p[1], t) + arch(t) * lift, lerp(a.p[2], b.p[2], t)], q: spin ? turn(q, spin(arch(t))) : q, s: lerp(a.s, b.s, t) };
}
/** The same place with the other side up. */
export const flipped = (a: Pose): Pose => ({ ...a, q: turn(a.q, qz(PI)) });
/** A pose moved in the world. */
export const moved = (a: Pose, x: number, y: number, z: number): Pose => ({ ...a, p: [a.p[0] + x, a.p[1] + y, a.p[2] + z] });

/* ------------------------------------------------------------------ in front of a camera */
/** Towards the eye, to the right, up; and the turn that shows a lying piece's face to the camera, its top up. */
export function axes(cam: Pick<Cam, 'yaw' | 'pitch'>) {
  const p = (cam.pitch * PI) / 180,
    y = (cam.yaw * PI) / 180;
  return {
    e: [Math.sin(y) * Math.cos(p), Math.sin(p), Math.cos(y) * Math.cos(p)],
    r: [Math.cos(y), 0, -Math.sin(y)],
    u: [-Math.sin(y) * Math.sin(p), Math.cos(p), -Math.cos(y) * Math.sin(p)],
    q: turn(qy(y), qx(PI / 2 - p)),
  };
}
/**
 * A pose held up before a camera. x and y: from the camera's axis, 1 = half the picture's height. That is the middle of
 * the part no panel covers, because the player's camera is shifted so that the table stands there. big: how much of the
 * picture's height a card takes (0..1). near: from the point the camera looks at (0) towards its eye (1).
 */
export function held(cam: Cam, x: number, y: number, big: number, { near = 0.48, tilt = 0 } = {}): Pose {
  const A = axes(cam),
    half = cam.dist * (1 - near) * Math.tan((cam.fov * PI) / 360);
  return { p: [0, 1, 2].map((i) => cam.at[i] + A.e[i] * cam.dist * near + (A.r[i] * x + A.u[i] * y) * half), q: turn(A.q, qy(-tilt)), s: (big * 2 * half) / 0.82 };
}
export const mixCam = (a: Cam, b: Cam, t: number): Cam => ({
  yaw: lerp(a.yaw, b.yaw, t), pitch: lerp(a.pitch, b.pitch, t), dist: lerp(a.dist, b.dist, t), fov: lerp(a.fov, b.fov, t), at: a.at.map((v, i) => lerp(v, b.at[i], t)),
  shift: [0, 1].map((i) => lerp(a.shift?.[i] ?? 0, b.shift?.[i] ?? 0, t)),
});
/** The camera from still to still: [from, to, camera]; it rests between from and to and always breathes a little. */
export function film(s: number, keys: [number, number, Cam][], calm = 1): Cam {
  let k = keys.length - 1;
  while (k > 0 && s < keys[k][0]) k--;
  const [, end, a] = keys[k],
    next = keys[k + 1],
    c = next ? mixCam(a, next[2], ease(span(s, end, next[0] - end))) : { ...a };
  return { ...c, yaw: c.yaw + 0.7 * calm * Math.sin(s * 0.42), pitch: c.pitch + 0.35 * calm * Math.sin(s * 0.31) };
}

/* ------------------------------------------------------------------ frames */
export type Out = Required<Pick<Frame, 'actors' | 'decals' | 'halos' | 'lamps' | 'labels'>> & { pieces: string[] };
export const empty = (): Out => ({ actors: [], decals: [], halos: [], lamps: [], labels: [], pieces: [] });
/** Draws a loose piece. lit > 0: it shows its own light instead of the night's, for things held up to be read. */
export const put = (st: Stage, out: Out, piece: Piece, pose: Pose | Mat, lit = 0) => st.pieces.put(out, piece, Array.isArray(pose) ? pose : matrix(pose), lit > 0 ? { lit } : {});
export const frameOf = ({ pieces, ...f }: Out, more: Partial<Frame> = {}): Frame => ({ ...f, ...more, hide: { ...more.hide, pieces: [...pieces, ...(more.hide?.pieces ?? [])] } });
/** The pose of a piece as the table draws it. */
export const spot = (st: Stage, state: TableState, key: string): Pose => poseOf(st.spot(state, key));
export const seatOf = (state: TableState, seat: number) => state.seats.find((x) => x.seat === seat)!;
/** How bright a piece of yours is when it stands on your desk. */
export const DESK = 0.8;
export const ground = (p: Vec): Vec => [p[0], 0.02, p[2]];
/** A picture that faces the camera. */
export const facing = (d: Decal, p: Vec, view: { yaw: number; pitch: number }, s: number, more: Partial<Picture> = {}): Picture => ({ d, model: M.chain(M.t(p[0], p[1], p[2]), M.ry(view.yaw), M.rx(-view.pitch), M.s(s)), ...more });

/* ------------------------------------------------------------------ brush */
export function canvas(w: number, h: number, draw: (c: CanvasRenderingContext2D) => void): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d')!);
  return c;
}
export interface Brush {
  hairs?: number;
  dry?: number;
  /** The part of the way to paint, 0..1. */
  from?: number;
  to?: number;
  n?: number;
  op?: number;
}
/** A worn brush drawn along at(t) = [x, y, width]: many hairs, each running dry at its own place. */
export function brush(c: CanvasRenderingContext2D, at: (t: number) => number[], rgb: string, seed: number, { hairs = 60, dry = 0.5, from = 0, to = 1, n = 120, op = 1 }: Brush = {}) {
  const X = rng(seed),
    P = Array.from({ length: n + 1 }, (_, k) => at(k / n)),
    N = P.map((_, k) => {
      const a = P[Math.max(0, k - 1)],
        b = P[Math.min(n, k + 1)],
        l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l];
    });
  c.lineCap = 'round';
  for (let h = 0; h < hairs; h++) {
    const o = (h + 0.5) / hairs - 0.5,
      load = X(),
      fat = 1.3 + X() * 1.5,
      a0 = X() * 0.03 + Math.abs(o) * 0.05,
      a1 = 1 - X() * 0.07 - Math.abs(o) * 0.07;
    c.strokeStyle = `rgba(${rgb},${op * (0.72 + 0.28 * X())})`;
    let on = false;
    for (let k = Math.max(0, Math.floor(from * n)); k <= Math.min(n, Math.ceil(to * n)); k++) {
      const t = k / n,
        [x, y, w] = P[k],
        gap = t < a0 || t > a1 || vnoise(h * 0.55 + seed, t * 15) + load * 0.22 < dry * (0.12 + t * t),
        px = x + N[k][0] * o * w,
        py = y + N[k][1] * o * w;
      if (gap) {
        if (on) c.stroke();
        on = false;
      } else if (on) c.lineTo(px, py);
      else {
        c.lineWidth = (w / hairs) * fat;
        c.beginPath();
        c.moveTo(px, py);
        on = true;
      }
    }
    if (on) c.stroke();
  }
}
/** A flurry of loose snow, as a picture. */
export const flurry = (st: Stage): Decal =>
  st.once('cards-flurry', () =>
    st.R.decal(
      canvas(128, 128, (c) => {
        const r = rng(8);
        for (let k = 0; k < 18; k++) {
          const x = 64 + (r() - 0.5) * 66,
            y = 64 + (r() - 0.5) * 66,
            q = 10 + r() * 20,
            g = c.createRadialGradient(x, y, 0, x, y, q);
          g.addColorStop(0, 'rgba(236,240,247,.5)');
          g.addColorStop(0.7, 'rgba(236,240,247,.25)');
          g.addColorStop(1, 'rgba(236,240,247,0)');
          c.fillStyle = g;
          c.fillRect(0, 0, 128, 128);
        }
      }),
      1, 1,
    ),
  );
/** Snow thrown up at p, age seconds ago. */
export function puffs(st: Stage, out: Out, p: Vec, age: number, view: { yaw: number; pitch: number }, { n = 7, size = 1, life = 0.9, seed = 1 } = {}) {
  if (age < 0 || age > life) return;
  const r = rng(seed * 31 + 7),
    u = age / life;
  for (let k = 0; k < n; k++) {
    const w = r() * PI * 2,
      d = (0.25 + 0.75 * r()) * size * (1 - Math.exp(-4 * u)) * 0.6,
      h = (0.55 * u - 0.5 * u * u) * (0.4 + r()) * size;
    out.decals.push(facing(flurry(st), [p[0] + Math.sin(w) * d, p[1] + 0.08 * size + h, p[2] + Math.cos(w) * d], view, (0.22 + 0.5 * u) * (0.7 + 0.5 * r()) * size, { lit: 0.6, op: 0.85 * (1 - u) ** 1.4 }));
  }
}
/** Things that take a moment to make, a few a frame while nothing much happens, instead of all of them where they are first needed. */
export function warmer(jobs: (() => void)[]) {
  let k = 0;
  return () => {
    // What was made earlier costs nothing; after the first real piece of work the frame has done enough.
    for (const t = performance.now(); k < jobs.length && performance.now() - t < 2; ) jobs[k++]();
  };
}
