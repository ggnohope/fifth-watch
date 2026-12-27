/** The small events round a killing, played on the table without taking the camera: a card's turn comes, somebody answers, is spared, or loses his card. */
import { M, PI, rng } from '../math';
import type { Decal, EventAnims, Stage, Vec } from '../stage';
import { actor, atHome } from './acting';
import { KILLER } from './foresee';
import { spotOf, wrap } from './ground';
import { arch, axes, between, canvas, clamp, DESK, ease, empty, facing, frameOf, held, lerp, matrix, moved, puffs, put, qy, seatOf, span, spot, swell, turn as turned, warmer, type Pose } from './motion';
import { glow, paints, sashes } from './props';

/** A change of pose has weight: a dip and up again. */
const dip = (s: number, t0: number) => 1 - 0.06 * arch(span(s, t0, 0.34));

/* ------------------------------------------------------------------ a card's turn */
export const turn: NonNullable<EventAnims['turn']> = (st, ev, before, after) => {
  const seat = seatOf(before, ev.seat),
    k = seat.played.findIndex((c) => c.card === ev.card);
  if (k < 0) return null;
  const key = `played:${ev.seat}:${k}`,
    a = spot(st, before, key),
    b = spot(st, after, key),
    piece = st.pieces.card(ev.card),
    kills = /^(sleeper|shade)|^masker6$/.test(ev.card),
    // A killer's poses take a moment to draw; the choice of a victim gives us the time.
    warm = warmer(kills ? [() => void paints(st), () => void sashes(st), ...KILLER(ev.card).map((p) => () => void st.figure(ev.seat, p))] : []);
  return {
    len: 0.9,
    frame(s, view) {
      warm();
      const out = empty(),
        c = st.homeCam,
        up = swell(s, 0, 0.3, 0.5, 0.76),
        // it rises and leans towards your chair, so that everybody reads whose card it is
        show = held(c, 0, 0, 0.2, { near: 0.2 }),
        top: Pose = { p: [a.p[0], a.p[1] + 0.62, a.p[2]], q: show.q, s: a.s * 1.3 };
      out.pieces.push(key);
      put(st, out, piece, between(s < 0.5 ? a : b, top, up), 0.92 * clamp(up * 1.6));
      if (up > 0.05) out.lamps.push({ p: [a.p[0], a.p[1] + 0.9, a.p[2] + 0.3], r: 1.6, c: [2.2, 0.5, 0.16], k: up });
      puffs(st, out, b.p, s - 0.72, view, { n: 4, size: 0.5, life: 0.18, seed: ev.seat + 2 });
      return frameOf(out);
    },
  };
};

/* ------------------------------------------------------------------ Mirror and Martyr */
/** A thin round light, for the glint of the Mirror. */
const halo = (st: Stage): Decal =>
  st.once('ev-halo', () =>
    st.R.decal(
      canvas(256, 256, (c) => {
        const g = c.createRadialGradient(128, 128, 84, 128, 128, 127);
        g.addColorStop(0, 'rgba(228,238,255,0)');
        g.addColorStop(0.62, 'rgba(236,243,255,.95)');
        g.addColorStop(0.75, 'rgba(228,238,255,.35)');
        g.addColorStop(1, 'rgba(228,238,255,0)');
        c.fillStyle = g;
        c.fillRect(0, 0, 256, 256);
      }),
      1, 1,
    ),
  );
export const answered: NonNullable<EventAnims['answered']> = (st, ev, before, after) => {
  const mine = ev.seat === st.you,
    had = seatOf(before, ev.seat),
    from = mine ? Math.max(0, before.me.hand.indexOf(ev.card)) : Math.max(0, had.hand - 1),
    fromKey = `hand:${ev.seat}:${from}`,
    toKey = `played:${ev.seat}:${Math.max(0, seatOf(after, ev.seat).played.length - 1)}`,
    a = spot(st, before, fromKey),
    b = spot(st, after, toKey),
    face = st.pieces.card(ev.card),
    shut = st.pieces.card(null),
    { p } = spotOf(st.stand(ev.seat)),
    martyr = ev.card === 'martyr',
    kneels = actor(st, (s) => atHome(st, ev.seat, s < 0.26 ? '' : 'kneel', { sq: dip(s, 0.3) }), 1.5),
    /** The other cards of the hand close up. */
    rest = Array.from({ length: mine ? before.me.hand.length : had.hand }, (_, k) => k).filter((k) => k !== from).map((old, k) => ({ a: spot(st, before, `hand:${ev.seat}:${old}`), b: spot(st, after, `hand:${ev.seat}:${k}`), piece: st.pieces.card(mine ? before.me.hand[old] : null) })),
    warm = warmer([...['ready', 'run', 'run2', 'leap', 'strike', 'slash', 'sheathe'].map((q) => () => void st.figure(ev.by, q)), () => void paints(st)]);
  return {
    len: 1.5,
    frame(s, view) {
      if (!martyr) warm();
      const out = empty(),
        A = axes(st.homeCam),
        // held out before him towards your eye, so that he does not stand in front of it
        show: Pose = { p: [0, 1, 2].map((i) => p[i] + A.e[i] * 0.8 + (i === 1 ? 0.95 : 0)), q: A.q, s: 1.6 },
        up = ease(span(s, 0.06, 0.42)),
        down = ease(span(s, 1.06, 0.4)),
        q = between(between(a, show, up, { lift: 0.25 }), b, down, { lift: 0.15 }),
        seen = mine || up > 0.45;
      out.pieces.push(`hand:${ev.seat}`, toKey);
      for (const c of rest) put(st, out, c.piece, between(c.a, c.b, ease(span(s, 0.5, 0.5))), mine ? DESK : 0);
      put(st, out, seen ? face : shut, q, seen ? lerp(mine ? DESK : 0.5, 0.96, up) * (1 - down) : 0);
      if (martyr) {
        // he goes down on his knee and stays there: the blow comes next
        out.actors.push(kneels(s)!);
        puffs(st, out, p, s - 0.26, view, { n: 8, size: 0.9, life: 0.7, seed: 6 });
        out.lamps.push({ p: [p[0], 1.6, p[2] + 0.4], r: 2, c: [1.5, 1.2, 0.8], k: swell(s, 0.2, 0.6, 1.0, 1.45) });
        return frameOf(out, { hide: { figures: [ev.seat] } });
      }
      const g = s - 0.5,
        soft = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches ? 0.3 : 1;
      if (g > 0 && g < 0.75) {
        const u = g / 0.75,
          c: Vec = show.p;
        for (const [late, size] of [[0, 2.6], [0.16, 1.9]]) {
          const v = clamp((u - late) / (1 - late));
          if (v > 0 && v < 1) out.halos.push(facing(halo(st), c, view, 0.5 + size * (1 - (1 - v) ** 2.4), { lit: 1.4, op: 0.85 * soft * (1 - v) ** 1.3, add: true }));
        }
        out.halos.push(facing(glow(st, '226,236,255', 0.2), c, view, 2.2, { lit: 1.3, op: 0.6 * soft * (1 - u) ** 2, add: true }));
        out.lamps.push({ p: [c[0], 1.4, c[2] + 0.3], r: 3.2, c: [2.2, 2.4, 2.8], k: soft * (1 - u) ** 2 });
      }
      return frameOf(out);
    },
  };
};

/* ------------------------------------------------------------------ the Shade looks, and lets him live */
export const spared: NonNullable<EventAnims['spared']> = (st, ev) => {
  const a = spotOf(st.stand(ev.seat)),
    b = spotOf(st.stand(ev.target)),
    towards = wrap(Math.atan2(b.p[0] - a.p[0], b.p[2] - a.p[2]) - a.h),
    look = clamp(towards, -1.1, 1.1),
    // hand on the sword, a breath, the sword stays where it is
    shade = actor(st, (s) => (s < 0.05 || s >= 0.76 ? atHome(st, ev.seat, '') : s < 0.44 ? atHome(st, ev.seat, 'ready', { by: look, sq: dip(s, 0.08) }) : atHome(st, ev.seat, 'sheathe', { by: look * 0.6 })), 1),
    target = actor(st, (s) => atHome(st, ev.target, s > 0.1 && s < 0.56 ? 'startled' : '', { sq: dip(s, 0.12) }), 1);
  return {
    len: 1,
    frame(s, view) {
      const out = empty();
      out.actors.push(shade(s)!, target(s)!);
      puffs(st, out, a.p, s - 0.05, view, { n: 6, size: 0.7, life: 0.5, seed: 3 });
      puffs(st, out, b.p, s - 0.1, view, { n: 5, size: 0.6, life: 0.5, seed: 9 });
      return frameOf(out, { hide: { figures: [ev.seat, ev.target] } });
    },
  };
};

/* ------------------------------------------------------------------ a card that will do nothing any more */
const soot = (st: Stage): Decal =>
  st.once('ev-soot', () =>
    st.R.decal(
      canvas(174, 246, (c) => {
        const r = rng(4);
        c.fillStyle = 'rgba(14,12,12,.94)';
        c.beginPath();
        c.roundRect(2, 2, 170, 242, 8);
        c.fill();
        for (let k = 0; k < 60; k++) {
          c.fillStyle = `rgba(${k % 3 ? '60,56,56' : '230,90,30'},${0.5 * r()})`;
          c.beginPath();
          c.arc(r() * 174, r() * 246, 1 + 9 * r() ** 3, 0, 7);
          c.fill();
        }
      }),
      0.58, 0.82, true,
    ),
  );
const ash = (st: Stage): Decal =>
  st.once('ev-ash', () =>
    st.R.decal(
      canvas(32, 32, (c) => {
        c.fillStyle = '#17161a';
        c.beginPath();
        c.moveTo(3, 12);
        c.lineTo(17, 2);
        c.lineTo(29, 14);
        c.lineTo(22, 28);
        c.lineTo(8, 25);
        c.fill();
      }),
      1, 1,
    ),
  );
/** Its edge catches fire, soot runs over it, flakes of ash go with the wind; what is left lies there dead. */
export const lost: NonNullable<EventAnims['lost']> = (st, ev, before) => {
  const k = seatOf(before, ev.seat).played.findIndex((c) => c.card === ev.card);
  if (k < 0) return null;
  const key = `played:${ev.seat}:${k}`,
    a = spot(st, before, key),
    r = rng(k * 7 + ev.seat * 13 + 2),
    flakes = Array.from({ length: 26 }, () => ({ at: r() * 0.3, u: r() - 0.5, v: r() - 0.5, up: 0.7 + 1.1 * r(), side: r() - 0.3, spin: 4 + 9 * r(), size: 0.04 + 0.07 * r(), life: 0.3 + 0.12 * r() })),
    m0 = matrix(a);
  return {
    len: 0.7,
    frame(s, view) {
      const out = empty(),
        u = clamp(s / 0.7),
        lift = 0.1 * arch(u),
        pose = { ...moved(a, 0, lift, 0), q: turned(qy(0.05 * Math.sin(s * 30) * arch(u)), a.q) },
        m = matrix(pose),
        burn = ease(span(s, 0.04, 0.26)) * (1 - ease(span(s, 0.4, 0.28))),
        fire = swell(s, 0, 0.14, 0.24, 0.5);
      out.pieces.push(key);
      put(st, out, st.pieces.card(ev.card), pose);
      if (burn > 0.01) out.decals.push({ d: soot(st), model: M.chain(m, M.t(0, 0.026, 0)), op: 0.9 * burn });
      for (let i = 0; i < 10; i++) {
        // embers along its edges
        const w = (i / 10) * 2 * PI + 0.4,
          e = M.pt(m, [clamp(Math.cos(w) * 0.42, -0.29, 0.29), 0.03, clamp(Math.sin(w) * 0.58, -0.41, 0.41)]);
        if (fire > 0.02) out.halos.push(facing(glow(st, '255,98,40', 0.1), e, view, 0.3 + 0.12 * Math.sin(s * 40 + i * 2), { lit: 2, op: 0.8 * fire, add: true }));
      }
      if (fire > 0.02) out.lamps.push({ p: [a.p[0], a.p[1] + 0.3, a.p[2]], r: 1.4, c: [3.2, 0.6, 0.12], k: fire });
      for (const f of flakes) {
        const t = (s - 0.06 - f.at) / f.life;
        if (t <= 0 || t >= 1) continue;
        const p = M.pt(m0, [f.u * 0.58, 0.04, f.v * 0.82]);
        out.decals.push({ d: ash(st), model: M.chain(M.t(p[0] + (0.5 * f.side + 0.35 * t) * t, p[1] + f.up * 0.55 * t, p[2] + 0.15 * t), M.ry(view.yaw), M.rx(-view.pitch), M.rz(f.spin * t), M.s(f.size)), lit: 0.9, op: 1 - t * t });
      }
      return frameOf(out);
    },
  };
};
