/**
 * A killing between any two seats. Told like brush animation: strong poses held, changed in one fast move, and the
 * bodies travel on smooth arcs between. The four ways differ in how the killer comes:
 *   shade    a dash and a leap before the moon, one cut
 *   sleeper  a slow blind walk, one strike in the dark
 *   judge    a formal step forward, an execution
 *   mirror   the attack comes, its target is gone in snow and leaves, and stands behind the attacker
 * No blood: the cut is a stroke of red ink, and what rolls out over the snow is a sash.
 */
import { night } from '../light';
import { M, PI, rng, smooth, TAU } from '../math';
import type { Anim, Cam, EventAnims, Frame, Look, Picture, Solid, Stage, Vec } from '../stage';
import { actor, into, type Act } from './acting';
import { answered, lost, spared, turn } from './answers';
import { KILLER, STRUCK } from './foresee';
import { aim, eyeOf, ground, nearest, room, spotOf, steady, things, towards, widened, wrap, type Ground } from './ground';
import { arch, between, clamp, ease, facing, lerp, matrix, mixCam, poseOf, qx, qy, qz, span, turn as turned, warmer, type Pose } from './motion';
import { burst, flock, glow, leaves, paints, SASH, sashes, smeared, type View } from './props';

/* ------------------------------------------------------------------ tracks */
const EASE = { io: ease, out: (x: number) => 1 - (1 - x) ** 3, in: (x: number) => x ** 2.4, line: (x: number) => x, back: (x: number) => 1 + 2.2 * (x - 1) ** 3 + 1.2 * (x - 1) ** 2 };
type Key<T> = readonly [number, T, (keyof typeof EASE)?];
function mixed<T extends number | number[]>(a: T, b: T, t: number): T {
  return (Array.isArray(a) ? a.map((x, i) => lerp(x, (b as number[])[i], t)) : lerp(a as number, b as number, t)) as T;
}
/** Value at s of a track [[second, value, ease into it], ...]. */
function at<T extends number | number[]>(s: number, K: Key<T>[]): T {
  if (s <= K[0][0]) return K[0][1];
  for (let i = 1; i < K.length; i++) if (s < K[i][0]) return mixed(K[i - 1][1], K[i][1], EASE[K[i][2] ?? 'io']((s - K[i - 1][0]) / (K[i][0] - K[i - 1][0])));
  return K[K.length - 1][1];
}
/** 0, up between a and b, down again between c and d. */
const pulse = (s: number, a: number, b: number, c: number, d: number) => smooth(a, b, s) * (1 - smooth(c, d, s));

/* ------------------------------------------------------------------ actors */
const shifted = (p: Vec, h: number, d: number, y = 0): Vec => [p[0] + Math.sin(h) * d, p[1] + y, p[2] + Math.cos(h) * d];

/** Seconds of everything that follows the cut: the cut, back to the night, on his knees, going over, down, the killer leaves, is home, the camera leaves. */
interface Beats { hit: number; cut: number; knees: number; slump: number; fall: number; gone: number; back: number; home: number; len: number }
const LONG: Beats = { hit: 2, cut: 2.46, knees: 2.66, slump: 3.0, fall: 3.17, gone: 3.42, back: 3.74, home: 3.46, len: 4.5 },
  LONG_MIRROR: Beats = { hit: 2.42, cut: 2.8, knees: 2.94, slump: 3.2, fall: 3.34, gone: 3.52, back: 3.8, home: 3.56, len: 4.5 },
  SHORT: Beats = { hit: 0.95, cut: 1.16, knees: 1.28, slump: 1.48, fall: 1.6, gone: 1.72, back: 1.98, home: 1.6, len: 2.5 },
  SHORT_MIRROR: Beats = { hit: 1.24, cut: 1.44, knees: 1.52, slump: 1.68, fall: 1.79, gone: 1.86, back: 2.08, home: 1.74, len: 2.5 };

/** What differs from one way of killing to the next: everything up to the cut. */
interface Script {
  beats: Beats;
  /** The ground on which the cut falls. */
  G: Ground;
  /** Where the killer stands as the blade comes down. */
  from: { p: Vec; h: number };
  killer(s: number): Act | null;
  victim(s: number): Act | null;
  cam(s: number): Cam;
  look?(s: number, cam: Cam): Look;
  extra?(s: number, out: Drawn, view: View, cam: Cam): void;
  /** paper: black on white with a red stroke. ink: in the dark, a white stroke with a red edge. */
  flash: 'paper' | 'ink';
  /** He does not run through his victim but strikes from where he stands. */
  stands?: boolean;
  /** Slant of the stroke. */
  tilt: number;
  /** Where he lands or steps up stands the dish of this seat: it is out of the picture from the cut to there until the next one. */
  clear?: { seat: number; from: number; to: number };
}
interface Drawn { actors: Solid[]; decals: Picture[]; halos: Picture[]; lamps: NonNullable<Frame['lamps']> }

const calm = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ------------------------------------------------------------------ camera places */
/** From the player's own camera a short way towards somebody. */
const lean = (st: Stage, to: Vec, u: number): Cam => {
  const c = st.homeCam;
  return mixCam(c, { ...c, dist: c.dist * 0.5, at: [to[0], 0.9, to[2]], shift: [0, 0] }, u);
};
/** Low before the feet of a runner, who comes at the picture. */
function facingRun(G: Ground, f: number, u: number, p: Vec): Cam {
  const ahead = lerp(2.1, 0.86, ease(u)),
    eye = G.way(Math.min(0.97, f + ahead / G.length));
  eye[1] = lerp(1.0, 0.36, ease(clamp(u * 1.3)));
  const there = G.way(f);
  return aim(eye, [lerp(there[0], p[0], 0.8), lerp(0.7, 0.98, u ** 2.4), lerp(there[2], p[2], 0.8)], lerp(42, 57, u));
}
/** Over the shoulder of the one who is about to be struck, looking up. */
function overShoulder(G: Ground, u: number): Vec {
  return G.place === 0 ? mixed(G.by(-1.3, 0.62, 0.3), G.by(-1.05, 0.7, 0.42), u) : mixed(G.by(-0.92, 0.36, 1.24), G.by(-0.58, 0.5, 1.45), u);
}
/** From the side, level with the blade. */
const beside = (G: Ground, u: number): Cam => (G.place === 0 ? aim(G.by(-0.9 + 0.1 * u, 1.35, 2.5), G.by(0.5, 0.86, -0.15), 56) : aim(G.by(-2.2 + 0.2 * u, 1.05, 2.55 + 0.1 * u), G.by(0.72, 0.88, 0.55), 50));
/** The fallen one from your side of the courtyard, as far as nothing stands before him. */
function after(st: Stage, G: Ground, lie: Vec, wide: number, u: number): Cam {
  const th = wrap(st.L.angle(G.place)),
    far = Math.abs(th) > PI / 2 - 0.05,
    yaw = far ? wrap(th - PI) * 0.62 : th * 0.36,
    c: Cam = {
      yaw: (yaw * 180) / PI + lerp(2.5, -1, u), pitch: (far ? 11 : 17) + 2 * u, dist: lerp(3.6, 3.95, u) + (far ? 0 : 0.5), fov: 46,
      at: [lerp(lie[0], G.end[0], 0.3), 0.72, lerp(lie[2], G.end[2], 0.3)], shift: [0, 0],
    };
  // You lie between your board and your desk: only from above does the desk not hide you.
  if (G.place === 0) return widened({ ...c, pitch: 61 + 2 * u, dist: lerp(4.7, 5.0, u), at: [lerp(lie[0], G.end[0], 0.35), 0.3, lie[2] - 0.1] }, wide);
  return c;
}

/* ------------------------------------------------------------------ the four ways */
/** Dash and leap along a ground: shared by the Shade and by the one who runs into a Mirror. */
function assault(st: Stage, seat: number, G: Ground, T: { ready: number; go: number; jump: number; hit: number }) {
  const RUN = 0.42,
    leapLen = G.length * (1 - RUN),
    high = 0.74 + 0.08 * leapLen,
    step = 0.1;
  const runAt = (s: number): Vec => G.way(RUN * clamp((s - T.go) / (T.jump - T.go)) ** 1.3),
    leapAt = (s: number): Vec => {
      const q = clamp((s - T.jump) / (T.hit - T.jump)),
        // fast off the ground, almost still before the moon, fast down
        u = 0.5 + 0.5 * Math.sign(q - 0.5) * Math.abs(2 * q - 1) ** 1.35,
        p = G.way(RUN + (1 - RUN) * u);
      p[1] = high * 4 * u * (1 - u) * (1 - 0.14 * u) + 0.16 * u;
      return p;
    };
  const act = (s: number): Act => {
    const h0 = G.heading(0.05);
    if (s < T.ready) return { seat, pose: '', p: G.A.p, h: G.A.h };
    if (s < T.go) {
      const u = at(s, [[T.ready, 0], [Math.min(T.go, T.ready + 0.14), 1, 'back']]),
        wind = clamp((s - T.ready) / (T.go - T.ready));
      return { seat, pose: 'ready', p: shifted(G.A.p, h0, -0.12 * wind), h: h0, sq: lerp(0.86, 1, u) - 0.06 * wind, lean: -0.05 * wind };
    }
    if (s < T.jump) {
      const f = (s - T.go) / step,
        x = RUN * clamp((s - T.go) / (T.jump - T.go)) ** 1.3,
        p = runAt(s);
      p[1] = 0.09 * Math.abs(Math.sin(f * PI)) * smooth(T.go, T.go + 0.15, s);
      return { seat, pose: Math.floor(f) % 2 ? 'run2' : 'run', p, h: G.heading(x), lean: 0.08 * smooth(T.go, T.go + 0.2, s), sq: 1 + 0.03 * Math.sin(f * TAU) };
    }
    const q = clamp((s - T.jump) / (T.hit - T.jump));
    return { seat, pose: q > 0.8 ? 'strike' : 'leap', p: leapAt(s), h: G.heading(RUN + (1 - RUN) * q), lean: lerp(-0.14, 0.3, smooth(0.1, 0.95, q)), sq: 1 + 0.05 * Math.sin(q * PI) };
  };
  const steps = Array.from({ length: Math.ceil((T.jump - T.go) / step) }, (_, k) => {
    const s = T.go + (k + 0.5) * step,
      x = RUN * clamp((s - T.go) / (T.jump - T.go)) ** 1.3,
      p = G.way(x),
      h = G.heading(x),
      side = k % 2 ? 0.1 : -0.1;
    return { s, h, p: [p[0] + side * Math.cos(h), 0.02, p[2] - side * Math.sin(h)], r: Math.hypot(p[0], p[2]) - st.L.o };
  });
  const extra = (s: number, out: Drawn, view: View, cam: Cam) => {
    const D = out.decals,
      P = paints(st),
      eye = eyeOf(cam),
      to = (p: Vec) => {
        const d = eye.map((v, i) => v - p[i]),
          l = Math.hypot(...d) || 1;
        return d.map((v) => v / l);
      },
      add = (x: Picture | null) => x && D.push(x),
      up = (p: Vec, y: number): Vec => [p[0], p[1] + y, p[2]];
    // prints in the snow, not on the boards, and what the feet throw up
    for (const q of steps) {
      const dir = [Math.sin(q.h) * -0.3, Math.cos(q.h) * -0.3];
      if (s > q.s + 0.03 && (q.r > 3.32 || q.r < 2.2)) D.push({ d: P.print, model: M.chain(M.t(q.p[0], 0.02, q.p[2]), M.ry(q.h + PI)), op: 0.9, lit: 0.5 });
      burst(st, D, view, s, q.s, [q.p[0], 0.05, q.p[2]], { n: 6, seed: 90 + Math.round(q.s * 40), size: 0.34, spread: 0.24, up: 0.42, life: 0.5, dir });
    }
    const h = G.heading(0.05),
      j = G.way(RUN);
    burst(st, D, view, s, T.go - 0.03, shifted(G.A.p, h, -0.2, 0.05), { n: 14, seed: 5, size: 0.55, spread: 0.45, up: 0.6, life: 0.7, dir: [-Math.sin(h) * 0.6, -Math.cos(h) * 0.6] });
    burst(st, D, view, s, T.jump - 0.02, [j[0], 0.05, j[2]], { n: 16, seed: 6, size: 0.5, spread: 0.6, up: 0.7, life: 0.65 });
    // smears: where the body has just been, in one pull of a dry brush
    if (s > T.jump + 0.02 && s < T.hit) {
      const p = leapAt(s),
        q = leapAt(Math.max(T.jump, s - 0.24)),
        o = 0.75 * pulse(s, T.jump, T.jump + 0.06, T.jump + 0.2, T.jump + 0.42) + 0.9 * smooth(T.hit - 0.18, T.hit - 0.08, s);
      add(smeared(P.smear, up(q, 1.2), up(p, 1.3), to(p), 2.6, o));
      add(smeared(P.smear2, up(q, 1.8), up(p, 1.75), to(p), 1.3, o * 0.8));
    }
    if (s > T.go && s < T.go + 0.26) {
      const p = runAt(s);
      add(smeared(P.smear, up(G.A.p, 0.8), up(p, 0.85), to(p), 2.4, 0.7 * (1 - smooth(T.go + 0.08, T.go + 0.26, s))));
    }
  };
  /** Streaks of speed round the runner, for a camera that stands before him. */
  const speed = (s: number, out: Drawn) => {
    if (s < T.go + 0.05 || s >= T.jump) return;
    const p = runAt(s),
      h = G.heading(RUN * 0.8),
      r = rng(Math.floor(s * 14) + 3),
      o = smooth(T.go + 0.05, T.go + 0.25, s),
      d = paints(st).dart;
    for (let q = 0; q < 22; q++) {
      const a = r() * TAU,
        w = 0.8 + 1.1 * r(),
        z = -0.7 + 1.6 * r(),
        o1 = 0.75 * o * (0.4 + 0.6 * r()),
        l = 1.3 + 1.6 * r(),
        t = 0.32 + 0.3 * r();
      if (Math.sin(a) < -0.35) continue;
      out.decals.push({ d, op: o1, lit: 0.7, model: M.chain(M.t(p[0], 0.85, p[2]), M.ry(h), M.t(Math.cos(a) * w, Math.sin(a) * w * 0.85, z), M.rz(a), M.ry(PI / 2), M.s(l, t, 1)) });
    }
  };
  return { act, extra, speed, leapAt, runAt, RUN };
}
/** The night of the leap: a huge moon behind it, whatever the hour. */
const moonlit = (eye: Vec, p: Vec, size = 0.28): Look => ({
  sky: { h: [0.15, 0.17, 0.215], m: [0.036, 0.042, 0.058], z: [0.008, 0.009, 0.014], moonC: [1.6, 1.62, 1.64], ridge: [0.018, 0.02, 0.028], moon: [p[0] - eye[0], p[1] - eye[1], p[2] - eye[2], size] },
});
/** The camera under a leap: it looks past the shoulder of the target at the one in the air. */
function underLeap(G: Ground, u: number, p: Vec): Cam {
  const v = ease(u);
  return aim(overShoulder(G, v), [lerp(p[0], G.B.p[0], 0.26 + 0.14 * v), 1.05 + 0.84 * p[1] - 0.12 * v + 0.55 * smooth(0.45, 0.8, u) * (1 - smooth(0.93, 1, u)), lerp(p[2], G.B.p[2], 0.2 + 0.1 * v)], lerp(54, 58, v));
}

/** The one to be killed until the blade comes: on guard, startled as the shadow falls on him, or already on his knees as a Martyr. */
const waiting = (seat: number, B: Ground['B'], alarm: number, martyr: boolean) => (s: number): Act => {
  if (martyr) return { seat, pose: 'kneel', p: B.p, h: B.h };
  if (s < alarm) return { seat, pose: '', p: B.p, h: B.h };
  const back = at(s, [[alarm, 0], [alarm + 0.16, 0.12, 'out']]);
  return { seat, pose: 'startled', p: shifted(B.p, B.h, -back, 0.05 * pulse(s, alarm, alarm + 0.05, alarm + 0.07, alarm + 0.15)), h: B.h + at(s, [[alarm, -0.25], [alarm + 0.14, 0, 'back']]), sq: at(s, [[alarm, 0.93], [alarm + 0.14, 1, 'back']]) };
};

function shade(st: Stage, by: number, seat: number, short: boolean, martyr: boolean): Script {
  const beats = short ? SHORT : LONG,
    G = ground(st, by, seat),
    T = short ? { ready: 0.08, go: 0.22, jump: 0.56, hit: beats.hit } : { ready: 0.16, go: 0.46, jump: 1.2, hit: beats.hit },
    A = assault(st, by, G, T),
    around = things(st, [by, seat]),
    top = A.leapAt((T.jump + T.hit) / 2),
    run = steady((s) => facingRun(G, A.RUN, clamp((s - T.go) / (T.jump - T.go)), A.runAt(s)), T.go, T.jump, around, 0.9),
    leap = steady((s) => underLeap(G, clamp((s - T.jump) / (T.hit - T.jump)), A.leapAt(s)), T.jump, T.hit, around, 1);
  return {
    beats, G, flash: 'paper', tilt: -0.24, clear: { seat, from: T.go, to: beats.cut },
    from: { p: A.leapAt(T.hit), h: G.heading(1) },
    killer: A.act,
    victim: waiting(seat, G.B, T.jump + 0.2, martyr),
    cam: (s) => {
      if (short) return st.homeCam;
      if (s < T.go) return lean(st, G.A.p, 0.8 * ease(s / T.go));
      return s < T.jump ? run(s) : leap(s);
    },
    look: (s) => (!short && s >= T.jump ? moonlit(overShoulder(G, 0.5), [top[0], top[1] + 1.32, top[2]]) : {}),
    extra: (s, out, view, cam) => {
      A.extra(s, out, view, cam);
      if (!short) A.speed(s, out);
    },
  };
}

function sleeper(st: Stage, by: number, seat: number, short: boolean, martyr: boolean): Script {
  const beats = short ? SHORT : LONG,
    G = ground(st, by, seat),
    around = things(st, [by, seat]),
    // He walks the whole way, but only his last steps are shown: the cut between the pictures makes them slow.
    leave = short ? 0.14 : 0.62,
    near = short ? 0.08 : Math.max(0.12, 1 - 2.7 / G.length),
    walk = (s: number) => lerp(near, 0.97, clamp((s - leave) / (beats.hit - 0.12 - leave)) ** 0.9),
    pace = short ? 0.14 : 0.25,
    glide = (s: number): Act => {
      const f = walk(s),
        p = G.way(f);
      p[1] = 0.03 * Math.abs(Math.sin(((s - leave) / pace) * PI));
      return { seat: by, pose: Math.floor((s - leave) / pace) % 2 ? 'walk2' : 'walk', p, h: G.heading(f) + 0.05 * Math.sin(s * 3.1), lean: 0.03 * Math.sin(s * 6) };
    },
    // past the ear of one who hears nothing
    watched = (from: Vec) => (s: number): Cam => {
      const u = clamp((s - leave) / (beats.hit - leave)),
        p = glide(Math.min(s, beats.hit - 0.12)).p,
        eye = from.map((v, i) => v + (i === 1 ? 0.06 : 0.12 * (v - G.B.p[i])) * u);
      return aim(eye, [lerp(p[0], G.B.p[0], 0.42), lerp(1.02, 1.06, u), lerp(p[2], G.B.p[2], 0.42)], lerp(50, 52, ease(u)));
    },
    /** From where he can best be seen coming: not behind his victim, nor behind a lantern. */
    seen = (from: Vec) => Math.min(...[0.15, 0.35, 0.55, 0.75].map((u) => {
      const s = lerp(leave, beats.hit, u),
        p = glide(s).p,
        off = Math.abs(wrap(Math.atan2(p[0] - from[0], p[2] - from[2]) - Math.atan2(G.B.p[0] - from[0], G.B.p[2] - from[2])));
      return Math.min(off, 0.5) + 0.5 * room(watched(from)(s), around, 1);
    })),
    places = G.place === 0 ? [G.by(1.5, 1.15, 0.5), G.by(-1.5, 1.15, 0.5), G.by(1.7, 1.1, -1.5), G.by(-1.7, 1.1, -1.5)] : [G.by(1.32, 1, 1.42), G.by(-1.32, 1, 1.42), G.by(2, 1, 0.8), G.by(1.8, 1, -1.5), G.by(-1.8, 1, -1.5)],
    comes = steady(watched(places.reduce((a, b) => (seen(b) > seen(a) + 0.08 ? b : a))), leave, beats.hit, around, 1);
  return {
    beats, G, flash: 'ink', tilt: 0.12, clear: { seat, from: leave, to: beats.cut },
    from: { p: G.way(0.97), h: G.heading(0.97) },
    killer: (s) => {
      const first = short ? 0.06 : 0.2;
      if (s < first) return { seat: by, pose: '', p: G.A.p, h: G.A.h };
      if (s < leave) {
        const u = ease(span(s, first, leave - first));
        return { seat: by, pose: 'walk2', p: mixed(G.A.p, G.way(0.08), u), h: G.A.h + wrap(G.heading(0.05) - G.A.h) * u, lean: 0.03 * u };
      }
      return s < beats.hit - 0.12 ? glide(s) : { ...glide(s), pose: 'strike', p: shifted(G.way(0.97), 0, 0, 0.12), lean: 0.1 };
    },
    victim: waiting(seat, G.B, beats.hit - 0.14, martyr),
    cam: (s) => {
      if (short) return st.homeCam;
      if (s < leave) return lean(st, G.A.p, 0.85 * ease(s / leave));
      return comes(s);
    },
    look: (s) => {
      // the night closes in on the two of them
      const u = short ? 0.4 * smooth(0, 0.5, s) : smooth(0.3, 1.2, s);
      return { exp: lerp(1.03, 0.78, u), vig: lerp(1.2, 1.7, u) };
    },
    extra: (s, out, view) => {
      const P = paints(st);
      burst(st, out.decals, view, s, leave - 0.06, [G.A.p[0], 0.1, G.A.p[2]], { n: 10, seed: 4, size: 0.5, spread: 0.5, up: 0.4 });
      burst(st, out.decals, view, s, leave - 0.02, G.way(near), { n: 10, seed: 14, size: 0.5, spread: 0.5, up: 0.35 });
      // one line of prints, close together, dead straight on his way
      for (let k = 0; k < 9; k++) {
        const f = lerp(near, 0.95, k / 8),
          p = G.way(f),
          h = G.heading(f),
          side = k % 2 ? 0.07 : -0.07,
          r = Math.hypot(p[0], p[2]) - st.L.o;
        if (s > leave && walk(s) > f + 0.02 && (r < 2.2 || r > 3.32)) out.decals.push({ d: P.print, model: M.chain(M.t(p[0] + side * Math.cos(h), 0.02, p[2] - side * Math.sin(h)), M.ry(h + PI)), op: 0.8, lit: 0.5 });
      }
    },
  };
}

function judge(st: Stage, by: number, seat: number, short: boolean): Script {
  const beats = short ? SHORT : LONG,
    G = ground(st, by, seat),
    around = things(st, [by, seat]),
    step = short ? 0.42 : 1.1,
    // beside and a little behind the condemned
    post = G.place === 0 ? G.by(1.05, 0, 0.05) : G.by(1.15, 0, 0.35),
    face = Math.atan2(G.B.p[0] - post[0], G.B.p[2] - post[2]) - 0.35 * G.e,
    mid = G.way(0.22),
    forward = steady((s) => {
      const u = clamp((s - 0.56) / (step - 0.56)),
        eye = G.way(Math.min(0.9, 0.22 + 2.5 / G.length));
      eye[1] = 0.55;
      return aim(eye, [lerp(G.A.p[0], mid[0], 0.6 * u), 0.98, lerp(G.A.p[2], mid[2], 0.6 * u)], lerp(47, 43, u));
    }, 0.56, step, around, 1.4),
    // low before the condemned, his judge against the sky
    verdict = steady((s) => {
      const u = clamp((s - step) / (beats.hit - step));
      return aim(mixed(G.by(0.3, 0.42, -2.9), G.by(0.42, 0.38, -2.55), ease(u)), G.by(0.6, lerp(0.98, 1.16, ease(u)), 0.2), 48);
    }, step, beats.hit, around, 1.7);
  const bow = short ? 0.05 : 0.12,
    off = short ? 0.16 : 0.5,
    pace = short ? 0.13 : 0.27,
    lift = short ? step + 0.1 : step + 0.22;
  return {
    beats, G, flash: 'paper', tilt: -1.22, stands: true,
    from: { p: post, h: face },
    killer: (s) => {
      if (s < bow) return { seat: by, pose: '', p: G.A.p, h: G.A.h };
      if (s < off) return { seat: by, pose: 'bow', p: G.A.p, h: G.A.h, lean: 0.08 * arch(span(s, bow, off - bow)) };
      if (s < step) {
        const u = span(s, off, step - off),
          p = mixed(G.A.p, mid, 0.85 * u);
        p[1] = 0.03 * Math.abs(Math.sin(((s - off) / pace) * PI));
        return { seat: by, pose: Math.floor((s - off) / pace) % 2 ? 'walk2' : 'walk', p, h: G.A.h + wrap(G.heading(0.15) - G.A.h) * ease(u * 1.6) };
      }
      // beside the condemned he stands a moment, then the blade goes up and stays there for a breath
      const up = smooth(lift, beats.hit - 0.1, s);
      return { seat: by, pose: s < lift ? 'rise' : 'raised', p: post, h: face, lean: -0.05 * up, sq: 1 + 0.03 * up };
    },
    // he goes down while the picture is still with his judge
    victim: (s) => (s < step - 0.18 ? { seat, pose: '', p: G.B.p, h: G.B.h } : { seat, pose: 'knees', p: G.B.p, h: G.B.h, lean: 0.04 + 0.1 * smooth(step, beats.hit, s) }),
    cam: (s) => {
      if (short) return st.homeCam;
      if (s < 0.56) return lean(st, G.A.p, 0.85 * ease(s / 0.56));
      return s < step ? forward(s) : verdict(s);
    },
    look: (s) => {
      if (short || s < step) return {};
      return moonlit(G.by(0.36, 0.4, -2.7), [post[0], 2.05, post[2]], 0.3);
    },
    extra: (s, out, view) => {
      if (short) for (const [t, p] of [[step - 0.04, G.A.p], [step, post]] as [number, Vec][]) burst(st, out.decals, view, s, t, [p[0], 0.2, p[2]], { n: 14, seed: 21, size: 0.55, spread: 0.6, up: 0.7 });
      else burst(st, out.decals, view, s, 0.62, G.way(0.05), { n: 9, seed: 21, size: 0.4, spread: 0.4, up: 0.3 });
    },
  };
}

/** seat attacked `by`, who held up a Mirror: now seat is the one who dies. */
function mirror(st: Stage, by: number, seat: number, short: boolean): Script {
  const beats = short ? SHORT_MIRROR : LONG_MIRROR,
    there = ground(st, seat, by), // the attack
    G = ground(st, by, seat), // the answer, at the attacker's own place
    T = short ? { ready: 0.04, go: 0.14, jump: 0.42, hit: 0.76 } : { ready: 0.1, go: 0.34, jump: 0.88, hit: 1.42 },
    A = assault(st, seat, there, T),
    around = things(st, [by, seat]),
    top = A.leapAt((T.jump + T.hit) / 2),
    cut = short ? 0.94 : 1.76, // the picture changes to the attacker's own place
    rise = cut + (short ? 0.06 : 0.12),
    behind = G.place === 0 ? G.by(1.1, 0, -0.1) : G.by(1.0, 0, 0.92),
    face = Math.atan2(G.B.p[0] - behind[0], G.B.p[2] - behind[2]),
    run = steady((s) => facingRun(there, A.RUN, clamp((s - T.go) / (T.jump - T.go)), A.runAt(s)), T.go, T.jump, around, 0.9),
    leap = steady((s) => underLeap(there, clamp((s - T.jump) / (T.hit - T.jump)), A.leapAt(Math.min(s, T.hit))), T.jump, T.hit, around, 1),
    reply = steady((s) => {
      const u = clamp((s - cut) / (beats.hit - cut));
      return aim(mixed(G.by(-0.25, 0.75, -2.9), G.by(-0.05, 0.8, -2.5), ease(u)), G.by(lerp(0.15, 0.4, ease(u)), 0.98, 0.3), 46);
    }, cut, beats.hit, around, 1.7);
  return {
    beats, G, flash: 'paper', tilt: 0.3, clear: { seat: by, from: T.go, to: cut },
    from: { p: behind, h: face },
    killer: (s) => {
      if (s < T.hit) return waiting(by, there.B, T.jump + 0.12, false)(s);
      if (s < rise) return null;
      const u = at(s, [[rise, 0.7], [rise + 0.14, 1, 'back']]);
      return { seat: by, pose: 'rise', p: behind, h: face, sq: u, lean: -0.08 * smooth(beats.hit - 0.2, beats.hit, s) };
    },
    victim: (s) => {
      if (s < T.hit) return A.act(s);
      if (s < cut) {
        const u = at(s, [[T.hit, 0], [T.hit + 0.12, 1, 'out']]);
        return { seat, pose: 'slash', p: mixed(shifted(there.way(1), 0, 0, 0.16), there.end, u), h: there.heading(1) };
      }
      // back at his place, he puts the sword away
      const land = cut + (short ? 0.1 : 0.26);
      if (s < land) return { seat, pose: 'slash', p: shifted(G.B.p, 0, 0, 0.5 * (1 - EASE.in(clamp((s - cut) / 0.1)))), h: G.B.h, sq: at(s, [[cut + 0.1, 0.86], [cut + 0.24, 1, 'back']]) };
      if (s < beats.hit - 0.14) return { seat, pose: 'sheathe', p: G.B.p, h: G.B.h, sq: at(s, [[land, 0.96], [land + 0.12, 1, 'back']]) };
      return { seat, pose: 'startled', p: G.B.p, h: G.B.h, sq: at(s, [[beats.hit - 0.14, 0.95], [beats.hit, 1, 'back']]) };
    },
    cam: (s) => {
      if (short) return s < cut ? lean(st, there.B.p, 0.5 * ease(s / 0.5)) : mixCam(lean(st, there.B.p, 0.5), lean(st, G.B.p, 0.6), ease((s - cut) / 0.26));
      if (s < T.go) return lean(st, there.A.p, 0.8 * ease(s / T.go));
      if (s < T.jump) return run(s);
      if (s < cut) {
        const c = leap(s);
        return s < T.hit ? c : { ...c, dist: c.dist * lerp(1, 1.12, ease((s - T.hit) / (cut - T.hit))) };
      }
      return reply(s);
    },
    look: (s) => (!short && s >= T.jump && s < cut ? moonlit(overShoulder(there, 0.5), [top[0], top[1] + 1.32, top[2]]) : {}),
    extra: (s, out, view, cam) => {
      if (s < cut) A.extra(s, out, view, cam);
      if (!short) A.speed(s, out);
      const v = there.B.p;
      burst(st, out.decals, view, s, T.hit - 0.03, [v[0], 0.75, v[2]], { n: 26, seed: 41, size: 0.75, spread: 0.7, up: 0.6, life: 0.7, hole: 0.12 });
      leaves(st, out.decals, s, T.hit - 0.02, [v[0], 0.8, v[2]], { n: 22, seed: 8, life: 1.3 });
      burst(st, out.decals, view, s, cut + 0.08, [G.B.p[0], 0.05, G.B.p[2]], { n: 12, seed: 43, size: 0.45, spread: 0.6, up: 0.45 });
      burst(st, out.decals, view, s, rise - 0.05, [behind[0], 0.4, behind[2]], { n: 12, seed: 44, size: 0.5, spread: 0.7, up: 0.5, life: 0.4, hole: 0.35 });
      leaves(st, out.decals, s, rise - 0.04, [behind[0], 0.7, behind[2]], { n: 18, seed: 9, life: 1.4 });
      // a round glint where the mirror was
      const g = span(s, T.hit - 0.03, 0.34);
      if (g > 0 && g < 1) out.halos.push(facing(glow(st, '226,236,255', 0.2), [v[0], 1.1, v[2]], view, 0.6 + 2.2 * g, { lit: 1.5, op: (1 - g) * (calm() ? 0.25 : 0.7), add: true }));
    },
  };
}

/* ------------------------------------------------------------------ the cut and all that follows it */
const killed: NonNullable<EventAnims['killed']> = (st, ev, before) => {
  // In a big game the deaths of others take less of everybody's time.
  const short = st.n >= 8 && ev.seat !== st.you && ev.by !== st.you,
    martyr = before.seats.some((x) => x.seat === ev.seat && x.played.some((c) => c.card === 'martyr')),
    Q = ev.how === 'mirror' ? mirror(st, ev.by, ev.seat, short) : ev.how === 'judge' ? judge(st, ev.by, ev.seat, short) : ev.how === 'sleeper' ? sleeper(st, ev.by, ev.seat, short, martyr) : shade(st, ev.by, ev.seat, short, martyr),
    { beats: T, G } = Q,
    still = calm(),
    flash = still ? 'ink' : Q.flash,
    L = st.L;
  const lie = spotOf(st.lie(ev.seat)),
    home = spotOf(st.stand(ev.by)),
    around = things(st, [ev.by, ev.seat]),
    away = Math.atan2(G.end[0] - G.B.p[0], G.end[2] - G.B.p[2]) + 0.25 * G.e,
    thrust = Math.atan2(G.end[0] - Q.from.p[0], G.end[2] - Q.from.p[2]),
    // he ends turned the other way: he has looked round for who struck him
    down = lie.h + 0.4 * G.e,
    /** Where the killer is when it is done, and how he stands there. */
    end = Q.stands ? shifted(Q.from.p, Q.from.h, 0.12) : G.end,
    kneel = shifted(lie.p, lie.h, -0.42),
    base = night(L, before.watch) as { light: { sun: number[]; fog: number[]; fogD: number; fogK: number }; exp: number };
  kneel[1] = 0;

  /* the headgear, knocked off: slow while time stands still, then away, to where the table has it lie from now on */
  const hat = st.hasHat(ev.seat),
    fly = T.fall - 0.06,
    lies = poseOf(hat ? st.hatLies(ev.seat) : M.id()),
    worn: Pose = { p: [G.B.p[0], 1.55, G.B.p[2]], q: qy(G.B.h), s: lies.s };
  const helmet = (s: number): Solid | null => {
    if (!hat || s < T.hit + 0.03) return null;
    if (s >= fly + 0.3) return { mesh: st.hat(ev.seat), model: st.hatLies(ev.seat) };
    const u = at(s, [[T.hit, 0], [T.cut - 0.06, 0.12, 'out'], [fly - 0.08, 0.94, 'line'], [fly, 1, 'out']]),
      hop = 0.14 * arch((s - fly) / 0.24),
      // it tumbles once over and rocks to rest
      left = 1 - at(s, [[T.hit, 0], [T.cut - 0.06, 0.3, 'out'], [fly, 0.95, 'line'], [fly + 0.3, 1, 'out']]),
      way = between(worn, lies, u);
    return { mesh: st.hat(ev.seat), model: matrix({ ...way, p: [way.p[0], way.p[1] + 3.2 * u * (1 - u) + hop, way.p[2]], q: turned(way.q, qz(-TAU * left * G.e), qx(0.6 * arch(left))) }) };
  };

  /* the killer after the cut */
  const killer = (s: number): Act | null => {
    if (s < T.hit) return Q.killer(s);
    if (Q.stands && s < T.gone) return { seat: ev.by, pose: s < T.gone - 0.4 ? 'chop' : 'sheathe', p: at(s, [[T.hit, Q.from.p], [T.hit + 0.09, end, 'out']]), h: Q.from.h };
    if (s < T.gone - 0.32) return { seat: ev.by, pose: 'slash', p: at(s, [[T.hit, shifted(Q.from.p, 0, 0, 0.16)], [T.hit + 0.07, mixed(Q.from.p, G.end, 0.72), 'out'], [T.cut, mixed(Q.from.p, G.end, 0.85), 'out'], [T.cut + 0.3, G.end, 'out']]), h: thrust, sq: at(s, [[T.hit, 0.84], [T.hit + 0.1, 1, 'back']]) };
    if (s < T.gone) return { seat: ev.by, pose: 'sheathe', p: G.end, h: away, sq: at(s, [[T.gone - 0.32, 0.94], [T.gone - 0.16, 1, 'back']]) };
    // gone in a puff of snow, and at his own place again
    if (s < T.back) return null;
    return { seat: ev.by, pose: '', p: home.p, h: home.h, sq: at(s, [[T.back, 0.82], [T.back + 0.18, 1, 'back']]) };
  };
  /* and the victim */
  const victim = (s: number): Act | null => {
    const seat = ev.seat;
    if (s < T.hit) return Q.victim(s);
    // the condemned is on his knees already
    if (Q.stands && s < T.cut) return { seat, pose: 'knees', bare: true, p: G.B.p, h: G.B.h, lean: at(s, [[T.hit, 0.14], [T.cut, 0.26, 'out']]) };
    if (Q.stands && s < T.slump) return { seat, pose: 'knees', bare: true, p: kneel, h: down, lean: at(s, [[T.cut, 0.1], [T.slump, 0.2, 'in']]) };
    if (s < T.cut) return { seat, pose: 'struck', bare: true, p: shifted(G.B.p, G.B.h, -at(s, [[T.hit, 0.1], [T.cut, 0.2]]), 0.03 * pulse(s, T.hit, T.hit + 0.08, T.cut - 0.1, T.cut)), h: G.B.h + G.e * at(s, [[T.hit, 0.1], [T.cut, 0.3]]), lean: at(s, [[T.hit, 0.05], [T.cut, -0.1]]) };
    if (s < T.knees) return { seat, pose: 'struck', bare: true, p: kneel, h: down + 0.15 * G.e, lean: at(s, [[T.cut, -0.06], [T.knees, 0.22, 'in']]), sq: at(s, [[T.cut, 1], [T.knees, 0.84, 'in']]) };
    if (s < T.slump) return { seat, pose: 'knees', bare: true, p: shifted(kneel, 0, 0, at(s, [[T.knees, 0.06], [T.knees + 0.07, 0, 'in']])), h: down, sq: at(s, [[T.knees, 1.05], [T.knees + 0.08, 0.93, 'out'], [T.knees + 0.2, 1]]), lean: at(s, [[T.knees + 0.2, 0], [T.slump, 0.16, 'in']]) };
    if (s < T.fall) return { seat, pose: 'slump', bare: true, p: kneel, h: at(s, [[T.slump, down], [T.fall, lie.h + 0.1 * G.e, 'in']]), lean: at(s, [[T.slump, 0], [T.fall, 0.34, 'in']]), sq: at(s, [[T.slump, 1], [T.fall, 0.9, 'in']]) };
    return null; // from here on he lies as the table draws him
  };

  /* his paper lamp flickers and tips over */
  const hot = st.lamp(ev.seat, true),
    cold = st.lamp(ev.seat, false),
    lampA = poseOf(hot.model!),
    lampB = poseOf(cold.model!),
    light = st.lampAt(ev.seat),
    tip = T.fall - 0.08;
  const shroud = st.shroud(ev.seat),
    lieM = st.lie(ev.seat),
    ribbon = st.sashLies(ev.seat);

  /* the camera after the cut */
  const looks = (s: number) => after(st, { ...G, end }, lie.p, around.wide, clamp((s - T.cut) / (T.home - T.cut))),
    // you lie too low between board and desk for anything to stand in the way
    rests = G.place === 0 ? looks : steady(looks, T.cut, T.home, around, 2.4),
    blow = steady((s) => beside(G, at(s, [[T.hit, 0], [T.cut, 1, 'out']])), T.hit, T.cut, around, 2.4);
  const closing = (s: number) => lean(st, G.B.p, 0.62 * ease(s / (T.hit - 0.15)));
  const film = (s: number): Cam => {
    if (s < T.hit - 0.02) return Q.cam(s);
    if (!short && s < T.cut) return blow(s);
    const last = rests(s);
    let c = last;
    // the short form knows no cuts: from where the lens was as the blade fell
    if (short) c = mixCam(ev.how === 'mirror' ? Q.cam(T.hit - 0.02) : closing(T.hit - 0.02), { ...last, dist: last.dist * 1.4, pitch: Math.max(last.pitch, 27) }, ease(span(s, T.hit - 0.02, T.cut - T.hit)));
    const u = ease(span(s, T.home, T.len - 0.05 - T.home)),
      own = st.homeCam;
    return u > 0 ? mixCam({ ...c, yaw: nearest(c.yaw, own.yaw) }, own, u) : c;
  };
  /** The small cameraman's trick of the short form: in from home while the killer runs. */
  const lens = (s: number): Cam => {
    if (!short) return film(s);
    if (ev.how === 'mirror' || s >= T.hit - 0.02) return film(s);
    return closing(s);
  };

  /* the light */
  const flashing = (s: number) => s >= T.hit - 0.02 && s < T.cut;
  const look = (s: number, c: Cam): Look => {
    if (s < T.hit - 0.02) return Q.look?.(s, c) ?? {};
    const black = [0.004, 0.004, 0.006],
      none = [0, 0, 0];
    if (s < T.hit + 0.05 && !still) return { light: { sun: none, sky: [0.004, 0.004, 0.005], gnd: none, fog: black, fogD: 0, fogK: 0.5 }, sky: { h: black, m: black, z: black, moonC: none, ridge: none }, mist: [], vig: 0 };
    if (s < T.cut) {
      if (flash === 'ink') return { light: { sun: [0.3, 0.33, 0.4], sky: [0.03, 0.034, 0.045], gnd: none, fog: black, fogD: c.dist + 0.8, fogK: 1.1 }, sky: { h: black, m: black, z: black, moonC: none, ridge: none }, mist: [], vig: 0.6, bloom: 0.1 };
      const page = [1.3, 1.3, 1.28];
      return { light: { sun: [2.6, 2.6, 2.6], sky: [1.7, 1.7, 1.7], gnd: [0.7, 0.7, 0.7], fog: [1.25, 1.25, 1.24], fogD: c.dist + 1.0, fogK: 1.6 }, sky: { h: page, m: page, z: page, moonC: none, ridge: [1.6, 1.6, 1.6] }, mist: [], vig: 0, bloom: 0, line: 0.7 };
    }
    // the courtyard sinks into pale mist and the two of them stand out black; it clears as the camera goes home
    const u = ease(span(s, T.home, T.len - 0.05 - T.home)),
      w = short ? 0.4 : 1,
      m = (a: number[], b: number[]) => mixed(b, a, w * (1 - u));
    return { exp: lerp(base.exp, 1.06, w * (1 - u)), light: { sun: m([0.92, 0.98, 1.07], base.light.sun), fog: m([0.27, 0.3, 0.365], base.light.fog), fogD: lerp(base.light.fogD, c.dist + 2.9, w * (1 - u)), fogK: lerp(base.light.fogK, 0.42, w * (1 - u)) } };
  };

  /* the stroke itself */
  const stroke = (s: number, c: Cam, out: Drawn) => {
    if (!flashing(s)) return;
    const P = paints(st),
      eye = eyeOf(c),
      right = [Math.cos((c.yaw * PI) / 180), -Math.sin((c.yaw * PI) / 180)],
      dir = (G.end[0] - Q.from.p[0]) * right[0] + (G.end[2] - Q.from.p[2]) * right[1] >= 0 ? 1 : -1,
      mid = G.by(0.32, 0.98, G.place === 0 ? 0.05 : 0.25),
      d = [eye[0] - mid[0], eye[1] - mid[1], eye[2] - mid[2]],
      l = Math.hypot(...d),
      // as wide as the picture wherever the camera stands; the red one hangs further back and has to be wider still
      wide = 3.1 * l * Math.tan((c.fov * PI) / 360) * (Math.abs(Q.tilt) > 1 ? 0.8 : 1),
      red = (1.36 * wide * (l + 1.75)) / l,
      g = at(s, [[T.hit - 0.02, 0.25], [T.hit + 0.07, 1, 'out']]),
      gone = smooth(T.cut - 0.12, T.cut, s),
      behind = mid.map((v, i) => v - (d[i] / l) * 1.75);
    if (s >= T.hit + 0.05 || still) out.decals.push({ d: P.slash, lit: flash === 'ink' ? 0.8 : 1.05, op: flash === 'ink' ? 0.85 : 1, model: towards(eye, behind, Q.tilt * dir, red * g * dir, red * (flash === 'ink' ? 0.5 : 0.9) * (1 - 0.28 * gone), (-dir * red * (1 - g)) / 2) });
    const early = s < T.hit + 0.05,
      thin = early ? 1 : 1 - smooth(T.cut - 0.3, T.cut - 0.08, s);
    if (thin > 0.01) out.decals.push({ d: P.white, over: true, lit: flash === 'ink' ? 0.95 : early ? 1.5 : 1.2, op: thin * (still ? 0.6 : 1), model: towards(eye, [G.B.p[0], 1.05, G.B.p[2]], (Q.tilt - 0.06) * dir, wide * g * dir, wide * (early ? 0.8 : 0.34), (-dir * wide * (1 - g)) / 2) });
  };

  // Most of it was made while the table rested (foresee.ts); what is missing comes a little a frame while nothing much happens.
  const warm = warmer([
    ...(ev.how === 'mirror' ? [] : KILLER(ev.how === 'judge' ? 'masker6' : ev.how).map((p) => () => void st.figure(ev.by, p))),
    ...(ev.how === 'mirror' ? KILLER('shade').map((p) => () => void st.figure(ev.seat, p)) : []),
    () => void paints(st),
    ...(ev.how === 'mirror' ? ['startled', 'rise', 'slash', 'sheathe'].map((p) => () => void st.figure(ev.by, p)) : []),
    () => void sashes(st),
    () => void (hat && st.hat(ev.seat)),
    ...(ev.how === 'judge' ? [() => void st.figure(ev.seat, 'knees')] : martyr ? [() => void st.figure(ev.seat, 'kneel')] : []),
    ...STRUCK.map(([p, bare]) => () => void st.figure(ev.seat, p, bare)),
  ]);


  const by = actor(st, killer, T.len),
    struck = actor(st, victim, T.fall + 0.01),
    /** The last moment before he lies. */
    going = victim(T.fall - 1e-3)!;
  const anim: Anim = {
    len: T.len,
    frame(s, own) {
      warm();
      const shot = lens(s),
        // the scene plays in the part of the picture that no panel covers
        c: Cam = { ...shot, shift: [st.homeCam.shift?.[0] ?? 0, shot.shift?.[1] ?? 0] },
        view: View = { yaw: (c.yaw * PI) / 180, pitch: (c.pitch * PI) / 180 },
        out: Drawn = { actors: [], decals: [], halos: [], lamps: [] },
        D = out.decals,
        a = by(s),
        v = struck(s),
        h = helmet(s);
      if (a) out.actors.push(a);
      if (v) out.actors.push(v);
      if (h) out.actors.push(h);
      if (s < T.cut) Q.extra?.(s, out, view, c);
      stroke(s, c, out);

      // the killer's feet, his going and his coming home
      burst(st, D, view, s, T.cut - 0.08, [end[0], 0.05, end[2]], { n: 11, seed: 8, size: 0.5, spread: 0.5, up: 0.5 });
      burst(st, D, view, s, T.gone - 0.03, [end[0], 0.7, end[2]], { n: 22, seed: 51, size: 0.7, spread: 0.6, up: 0.6, life: 0.62, hole: 0.12 });
      burst(st, D, view, s, T.back - 0.05, [home.p[0], 0.6, home.p[2]], { n: 18, seed: 52, size: 0.65, spread: 0.6, up: 0.6, life: Math.min(0.62, (T.len - T.back) / 1.6), hole: 0.12 });

      // down
      const lying = s >= T.fall;
      if (lying) {
        const u = s - T.fall;
        out.actors.push(into(st, going, st.figure(ev.seat, 'fallen', true), M.chain(lieM, M.s(1, at(u, [[0.1, 1], [0.17, 0.9, 'out'], [0.32, 1]]), 1)), EASE.in(clamp(u / 0.13)) ));
        // The sash rolls out; then the snow settles on him, and his blade stands in it as the table has it.
        const roll = clamp(u / (short ? 0.4 : 0.62)),
          k = Math.min(SASH, Math.floor(EASE.out(roll) * (SASH + 0.99))),
          settle = ease(span(u, short ? 0.36 : 0.56, 0.3));
        if (k > 0 && settle < 1) out.actors.push({ mesh: sashes(st)[k - 1], model: ribbon, noShadow: true });
        if (settle > 0) out.actors.push({ ...shroud, model: M.chain(M.t(0, -0.02 * (1 - settle), 0), shroud.model ?? M.id(), M.s(1, Math.max(0.02, settle), 1)) });
      }
      const knee = [kneel[0], 0.05, kneel[2]];
      burst(st, D, view, s, T.knees + 0.02, knee, { n: 16, seed: 11, size: 0.45, spread: 0.6, up: 0.42, life: 0.7, hole: 0.3 });
      burst(st, D, view, s, T.fall + 0.03, [lie.p[0], 0.05, lie.p[2]], { n: short ? 20 : 30, seed: 17, size: 0.6, spread: 0.95, up: 0.6, life: Math.min(0.9, (T.len - T.fall) / 1.6), hole: 0.4 });
      if (hat) burst(st, D, view, s, fly, [lies.p[0], 0.05, lies.p[2]], { n: 10, seed: 13, size: 0.4, spread: 0.4, up: 0.5, life: 0.5 });

      // his lamp
      const lit = s < T.cut + 0.1 ? 1 : s < tip ? 0.55 * (Math.sin(s * 71) > 0 && !still ? 1 : 0.35) : 0;
      if (lit > 0) out.actors.push(hot);
      else {
        const u = span(s, tip, 0.3);
        out.actors.push({ ...cold, model: u < 1 ? matrix(between(lampA, lampB, EASE.in(u), { lift: 0.08 })) : cold.model });
      }
      if (lit > 0 && !flashing(s)) {
        out.lamps.push({ p: light, r: 1.7, c: [1.15, 1.0, 0.78], k: lit * (1 + 0.07 * Math.sin(own.t * 7)) });
        out.halos.push(facing(glow(st, '255,236,205', 0.12), light, view, 0.95, { lit: 1, op: 0.3 * lit, add: true }));
      }
      // crows that sat behind him, if the camera does not stand there itself, and a little light for those the camera looks at from the dark side
      if (Math.abs(wrap(L.angle(G.place))) > PI / 2 - 0.05) flock(st, out.actors, s, T.cut - 0.05, [G.B.p[0], 0, G.B.p[2]], { n: short ? 5 : 9, until: T.len - 0.15 });
      if (!flashing(s) && s > T.cut && !short) {
        const e = eyeOf(c);
        out.lamps.push({ p: [e[0], 1.5, e[2]], r: 6, c: [0.5, 0.54, 0.62], k: 1 - ease(span(s, T.home, 0.7)) });
      }
      return {
        ...out, look: look(s, c), cam: s >= T.len - 0.02 ? null : c,
        hide: { figures: [ev.by, ev.seat], lamps: [ev.seat], rings: s > 0.1 && s < T.home + 0.3, pieces: !short && Q.clear && s >= Q.clear.from && s < Q.clear.to ? [`pebble:${Q.clear.seat}`] : [] },
      };
    },
  };
  return anim;
};

export const killAnims: EventAnims = { killed, answered, spared, turn, lost };
