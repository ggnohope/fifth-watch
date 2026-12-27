/**
 * Dawn: the living open their scrolls, then the dead; the best ranks are weighed against each other pair by pair; the
 * sign of the winning house is brushed on the snow; a pebble slides to everyone who has earned one. And the end of the
 * game: a seal comes down on the snow with the winning total, and the winners' names are written under it.
 */
import type { ResultJ } from '../../shared/types';
import { actor, atHome, modelOf } from './acting';
import { tall } from '../layout';
import { FONT } from '../models/brush';
import { lantern, lanternM, PANE, pane } from '../models/lanterns';
import { M, PI, rng, TAU } from '../math';
import type { Cam, Decal, EventAnims, Mesh, Solid, Stage, Vec } from '../stage';
import { arch, between, canvas, clamp, DESK, ease, empty, film, frameOf, held, lerp, matrix, mixCam, puffs, put, qy, qz, seatOf, settle, span, spot, swell, turn, warmer, type Out, type Pose } from './motion';
import { burst, fit, flock, mesh, RED, type View } from './props';
import { signOf, type Sign } from './signs';

/* ------------------------------------------------------------------ the middle of the table, cleared */
/** The burnt-down lanterns as one thing, so that they can go under the snow and leave the middle free for a sign. */
const burnt = (st: Stage): Mesh => st.once('ev-burnt-lanterns', () => mesh(st, (g) => { for (let k = 0; k < 5; k++) g.at(lanternM(st.L, k, 1), () => lantern(g, k, 'out')); }));
const panes = (st: Stage): Decal[] => st.once('ev-burnt-panes', () => Array.from({ length: 5 }, (_, k) => st.R.decal(pane(k, 'out'), 0.27, 0.265)));
/** down: 0 they stand, 1 they are gone; it goes down at t0 and comes up again at t1. */
function sunk(st: Stage, out: Out, down: number, s: number, t0: number, t1: number, view: View) {
  const drop = M.t(0, -1.5 * tall(st.L) * down, 0);
  if (down > 0 && down < 1) {
    out.actors.push({ mesh: burnt(st), model: drop });
    panes(st).forEach((d, k) => out.decals.push({ d, model: M.chain(drop, lanternM(st.L, k, 1), PANE), lit: 0.5 }));
  }
  for (let k = 0; k < 5; k++) {
    const m = lanternM(st.L, k, 1);
    for (const t of [t0, t1]) puffs(st, out, [m[12], 0, m[14] + 0.1], s - t - k * 0.05, view, { n: 7, size: 1 + st.L.o * 0.3, life: 0.8, seed: k + 3 });
  }
}
/** The free snow between the far boards and the trays with the piles: its middle and its size. */
const free = (st: Stage) => ({ z: -0.735 - 0.29 * st.L.o, size: 3.3 + 1.65 * st.L.o });

/* ------------------------------------------------------------------ dawn */
/** How far the player's own view must stand off, compared with the table these pictures were composed for. */
const standoff = (st: Stage) => {
  const h = st.homeCam;
  return clamp((h.dist * Math.tan((h.fov * PI) / 360)) / (12.8 * Math.tan((38 * PI) / 360)), 1, 2.6);
};
const views = (st: Stage) => {
  const k = standoff(st),
    o = st.L.o,
    shift = [st.homeCam.shift?.[0] ?? 0, 0]; // beside a panel, as the player's own
  return {
    open: { yaw: 3, pitch: 42, dist: 12.4 * k, fov: 38, at: [0, 0.2, 0.55], shift },
    weigh: { yaw: 0, pitch: 27, dist: 10.2 * k, fov: 38, at: [0, 0.85, 0.3], shift },
    sign: { yaw: -3, pitch: 61, dist: 11.2 * k, fov: 38, at: [0, 0, -0.1 - 0.2 * o], shift },
    pay: { yaw: -4, pitch: 46, dist: 12.9 * k, fov: 38, at: [0, 0.2, 0.9 + 0.2 * o], shift },
  } satisfies Record<string, Cam>;
};

interface Round { t: number; moth: number | null; viper: number | null; verdict: number }
/** When what happens. The more pairs have to be compared, the quicker each goes by. */
function plan(st: Stage, r: ResultJ) {
  const pairs = r.compare.length,
    WEIGH = 2.85,
    sign = r.mastermind !== null ? 6.1 : pairs ? Math.min(7, 4.9 + 0.75 * pairs) : 4.2,
    each = pairs ? (sign - WEIGH - 0.95) / pairs : 0,
    seatWith = (house: 'moth' | 'viper', rank: number | null) => (rank === null ? null : (r.houses.find((h) => h.house === house && h.rank === rank && h.alive)?.seat ?? null)),
    rounds = r.compare.map((c, k): Round => ({ t: WEIGH + k * each, moth: seatWith('moth', c.moth), viper: seatWith('viper', c.viper), verdict: WEIGH + k * each + Math.min(0.85, each * 0.62) }));
  const pay = sign + (r.winner ? 1.75 : 1.2),
    last = r.awards.length ? pay + 1.25 + 0.75 : pay + 0.4,
    len = Math.min(11, last + 1.3);
  return { WEIGH, sign, each, rounds, pay, last, len, k: st.n };
}

export const dawn: NonNullable<EventAnims['dawn']> = (st, ev, before, after) => {
  const r = ev.result,
    P = plan(st, r),
    V = views(st),
    f = fit(st),
    end = P.len,
    byRing = [...r.houses].sort((a, b) => st.place(a.seat) - st.place(b.seat)),
    living = byRing.filter((h) => h.alive),
    dead = byRing.filter((h) => !h.alive);

  /* every scroll: when it opens, where it lies before and after */
  const scrolls = [...living, ...dead].map((h, k) => {
    const was = seatOf(before, h.seat).open,
      mine = h.seat === st.you,
      late = k >= living.length,
      t = late ? 1.7 + ((k - living.length) / Math.max(1, dead.length)) * 0.45 : 0.25 + (k / Math.max(1, living.length)) * 1.35;
    return { ...h, mine, t: was ? -9 : t, slow: late, a: spot(st, before, `house:${h.seat}`), b: spot(st, after, `house:${h.seat}`), open: () => st.pieces.house({ house: h.house, rank: h.rank }), shut: st.pieces.house(mine ? before.me.house : null) };
  });
  const show = (x: number, y: number, big: number, tilt = 0) => held(V.weigh, x * f, y, big * f, { near: 0.36, tilt });
  /** Which pair a seat's scroll belongs to, and on which side. */
  const paired = new Map<number, { k: number; side: number }>();
  P.rounds.forEach((q, k) => {
    if (q.moth !== null) paired.set(q.moth, { k, side: -1 });
    if (q.viper !== null) paired.set(q.viper, { k, side: 1 });
  });
  const lastPair = P.rounds.length - 1,
    HOME = P.sign - 0.7;
  function lying(x: (typeof scrolls)[number], s: number): { pose: Pose; lit: number; open: boolean } {
    const u = span(s, x.t, x.slow ? 1 : 0.9);
    let pose = between(x.a, x.b, x.mine ? ease(u) : settle(u), { lift: x.slow ? 0.36 : 0.62, turnT: ease(u) }),
      lit = x.mine && u < 1 ? DESK * (1 - ease(u)) : 0;
    if (x.seat === r.mastermind && s > P.WEIGH) {
      // beside the Mastermind: the house it decides for
      const up = ease(span(s, P.WEIGH + 0.45, 0.75)),
        back = ease(span(s, HOME + 0.08, 0.8));
      pose = between(between(pose, show(0.42, 0.03 + 0.007 * Math.sin(s * 1.6 + 1), 0.4, 0.05), up, { lift: 0.25 }), x.b, back, { lift: 0.3 });
      return { pose, lit: back === 1 ? 0 : lerp(lit, 0.96, up) * (1 - 0.6 * back), open: true };
    }
    const q = paired.get(x.seat);
    if (!q || s < P.rounds[q.k].t) return { pose, lit, open: u > 0.02 };
    const { k, side } = q,
      R = P.rounds[k],
      breath = 0.007 * Math.sin(s * 1.6 + x.seat),
      late = side > 0 ? 0.1 : 0,
      up = ease(span(s, R.t + late, Math.min(0.85, P.each * 0.75)));
    let stand = show(side * 0.44, 0.05 + breath, 0.31, side * 0.03),
      glow = 0.95;
    if (k < lastPair) {
      // an even pair makes room for the next and waits at the edge
      const off = ease(span(s, P.rounds[k + 1].t - 0.12, Math.min(0.7, P.each * 0.7))),
        row = P.rounds.length > 3 ? 0.27 : 0.4;
      stand = between(stand, show(side, 0.42 - row * k + breath, P.rounds.length > 3 ? 0.13 : 0.17, side * 0.08), off);
      glow = lerp(0.95, 0.3, off);
    } else if (r.winner) {
      // the better one comes forward, the other falls back into the shade
      const v = ease(span(s, R.verdict, 0.45)),
        won = (side < 0 ? 'moth' : 'viper') === r.winner;
      stand = between(stand, won ? show(side * 0.32, 0.12 + breath, 0.4) : show(side * 0.52, -0.1 + breath, 0.25, side * 0.16), v);
      glow = won ? lerp(0.95, 1.06, v) : lerp(0.95, 0.24, v);
    }
    pose = between(pose, stand, up, { lift: 0.25 });
    lit = lerp(0.3, glow, up);
    const back = ease(span(s, HOME + late + k * 0.06, 0.85));
    if (back > 0) {
      pose = between(pose, x.b, back, { lift: 0.3 });
      lit = back === 1 ? 0 : lerp(glow, 0.45, back);
    }
    return { pose, lit, open: true };
  }

  /* the Mastermind's card, shown before all else */
  const mind = r.mastermind === null ? null : (() => {
    const seat = r.mastermind,
      mine = seat === st.you,
      from = mine ? Math.max(0, before.me.hand.indexOf('mastermind')) : Math.max(0, seatOf(before, seat).hand - 1),
      to = Math.max(0, seatOf(after, seat).played.length - 1),
      count = Math.max(seatOf(before, seat).hand, mine ? before.me.hand.length : 0),
      // the other cards of that hand close up
      rest = Array.from({ length: count }, (_, k) => k).filter((k) => k !== from).map((old, k) => ({ piece: st.pieces.card(mine ? (before.me.hand[old] ?? null) : null), a: spot(st, before, `hand:${seat}:${old}`), b: spot(st, after, `hand:${seat}:${k}`) }));
    return { rest, seat, mine, a: spot(st, before, `hand:${seat}:${from}`), b: spot(st, after, `played:${seat}:${to}`), card: st.pieces.card('mastermind'), back: st.pieces.card(null) };
  })();

  /* the sign on the snow */
  const where = free(st),
    kind = r.winner ?? (r.why === 'stray' ? 'stray' : r.why === 'tie' ? 'even' : null),
    sign: Sign | null = kind && signOf(st, kind, r.winner ? where.size : where.size * 0.72),
    PAINT = r.winner ? 1.5 : 0.9,
    clearing = P.sign - (kind ? 0.55 : -99);

  /* pebbles: from the sign to every seat that has earned one */
  const pay = r.awards.map((a, k) => {
    const mine = a.seat === st.you,
      had = mine ? Math.max(0, after.me.pebbles.findIndex((p) => !before.me.pebbles.some((q) => q.id === p.id))) : seatOf(before, a.seat).pebbles,
      key = `pebble:${a.seat}:${had}`,
      th = (k / r.awards.length) * TAU + 0.6,
      from: Pose = { p: [Math.cos(th) * 0.34, 0.035, where.z + Math.sin(th) * 0.34], q: turn(qy(k * 1.3), qz(PI)), s: 1 };
    // the Stray is paid last: his reward is a matter of its own
    return { mine, key, from, to: spot(st, after, key), t: P.pay + (k / Math.max(3, r.awards.length)) * 0.6 + (a.why === 'stray' ? 0.15 : 0), face: st.pieces.pebble(mine ? (a.value ?? null) : null), back: st.pieces.pebble(null) };
  });
  /** Your other pebbles make room for the new one. */
  const own = before.me.pebbles.map((p, k) => ({ key: `pebble:${st.you}:${k}`, a: spot(st, before, `pebble:${st.you}:${k}`), b: spot(st, after, `pebble:${st.you}:${Math.max(0, after.me.pebbles.findIndex((q) => q.id === p.id))}`), piece: st.pieces.pebble(p.value) })),
    paidToYou = pay.find((p) => p.mine);

  const warm = warmer([...scrolls.map((x) => () => void x.open()), () => void burnt(st), ...(sign ? [...(sign.wash ? [sign.wash] : []), ...Array.from({ length: sign.parts }, (_, k) => () => sign.part(k))].map((job) => () => void job()) : [])]);
  const keys: [number, number, Cam][] = [
    [1.0, r.mastermind !== null || P.rounds.length ? 2.45 : 3.1, V.open],
    ...(r.mastermind !== null || P.rounds.length ? ([[P.WEIGH + 0.45, HOME, V.weigh]] as [number, number, Cam][]) : []),
    [P.sign + 0.25, P.pay - 0.15, V.sign],
    ...(r.awards.length ? ([[P.pay + 0.85, P.last - 0.2, V.pay]] as [number, number, Cam][]) : []),
  ];

  return {
    len: end,
    frame(s) {
      warm();
      const own0 = st.homeCam,
        calm = swell(s, 0.2, 1.2, end - 1.2, end - 0.1),
        c = film(s, [[0, 0.05, own0], ...keys, [end - 0.06, end, own0]], calm),
        view: View = { yaw: (c.yaw * PI) / 180, pitch: (c.pitch * PI) / 180 },
        out = empty(),
        down = kind ? swell(s, clearing, clearing + 0.6, end - 1.15, end - 0.2) : 0;
      for (const x of scrolls) {
        const q = lying(x, s);
        out.pieces.push(`house:${x.seat}`);
        put(st, out, q.open ? x.open() : x.shut, q.pose, q.lit);
      }
      // the Mastermind: the card first, and beside it the house it wins for
      if (mind) {
        const up = ease(span(s, P.WEIGH, 0.7)),
          back = ease(span(s, HOME, 0.8)),
          pose = between(between(mind.a, show(-0.36, 0.05 + 0.007 * Math.sin(s * 1.6), 0.5, -0.03), up, { lift: 0.3 }), mind.b, back, { lift: 0.3 });
        out.pieces.push(`hand:${mind.seat}`);
        for (const c of mind.rest) put(st, out, c.piece, between(c.a, c.b, ease(span(s, P.WEIGH, 0.7))), mind.mine ? DESK : 0);
        put(st, out, mind.mine || up > 0.4 ? mind.card : mind.back, pose, mind.mine || up > 0.4 ? 0.96 * (1 - back) + (back < 1 ? 0.3 * back : 0) : 0);
      }
      // level pairs: two short strokes between them
      P.rounds.forEach((q, k) => {
        if (k === lastPair && r.why !== 'tie') return;
        const next = k < lastPair ? P.rounds[k + 1].t : HOME,
          op = swell(s, q.verdict - 0.18, q.verdict + 0.05, next - 0.2, next + 0.02);
        if (op > 0.01) out.decals.push({ d: signOf(st, 'even', 1).part(0), op, lit: 1, model: matrix({ ...show(0, 0.02, 0.2), s: show(0, 0, 0.2).s * 0.9 }) }, { d: signOf(st, 'even', 1).part(1), op, lit: 1, model: matrix({ ...show(0, 0.02, 0.2), s: show(0, 0, 0.2).s * 0.9 }) });
      });

      // the sign grows, stays, and the wind takes it away again
      if (kind) sunk(st, out, down, s, clearing, end - 1.05, view);
      if (sign) {
        const gone = 1 - ease(span(s, end - 1.35, 0.7)),
          at = (y: number) => M.t(0, y, where.z);
        if (sign.wash) out.decals.push({ d: sign.wash(), op: 0.9 * gone * ease(span(s, P.sign + 0.25, PAINT)), model: at(0.012) });
        for (let k = 0; k < sign.parts; k++) {
          const op = gone * ease(span(s, P.sign + (k / sign.parts) * PAINT, (1.5 * PAINT) / sign.parts + 0.05));
          if (op > 0.004) out.decals.push({ d: sign.part(k), op, model: at(0.015 + k * 0.0006) });
        }
      }
      if (r.why === 'nobody') {
        // nobody is left: only the wind, and the crows that come for the crumbs
        for (let k = 0; k < 14; k++) {
          const a = -2.4 + k * 0.9 + s * 0.8,
            d = 1.2 + st.L.o + (k % 3) * 0.6;
          puffs(st, out, [Math.sin(a) * d, 0, Math.cos(a) * d], s - 2.6 - k * 0.22, view, { n: 6, size: 1.2, life: 1.3, seed: k + 2 });
        }
        flock(st, out.actors, s, 3.4, [0, 0, -2.2 - st.L.o], { n: 7, seed: 12, until: end - 0.4 });
      }

      // honour
      const mineIn = paidToYou ? span(s, paidToYou.t, 1.2) : 0;
      for (const p of own) {
        out.pieces.push(p.key);
        put(st, out, p.piece, between(p.a, p.b, ease(span(mineIn, 0.35, 0.5))), DESK);
      }
      for (const p of pay) {
        out.pieces.push(p.key);
        const born = settle(span(s, P.pay - 0.4, 0.45));
        if (born <= 0) continue;
        const u = span(s, p.t, 1.2),
          v = ease(u),
          d = [p.to.p[0] - p.from.p[0], p.to.p[2] - p.from.p[2]],
          l = Math.hypot(...d),
          rim = 1.75 + st.L.o - Math.abs(where.z) * 0.4, // where the boards begin
          over = clamp((v * l - rim) / Math.max(0.3, l - rim)),
          pose = between({ ...p.from, s: Math.max(0.01, born) }, p.to, v, { spin: (h) => qy(h * 2.2), turnT: p.mine ? ease(span(u, 0.62, 0.36)) : v });
        // over the snow first, then with a hop up on the board, or on your desk with its face to you
        pose.p[1] = lerp(p.from.p[1], p.to.p[1], ease(over)) + (p.mine ? 0.7 : 0.42) * arch(over);
        const seen = p.mine && u > 0.68; // the value is yours alone, and only if the event told it
        put(st, out, seen ? p.face : p.back, pose, seen ? DESK : 0);
      }
      return frameOf(out, { cam: s >= end - 0.02 ? null : c, tags: s < P.WEIGH - 0.2 || s > P.sign, hide: { lanterns: down > 0.001 } });
    },
  };
};

/* ------------------------------------------------------------------ the end of the game */
const sealMark = (st: Stage, total: number) =>
  st.once(`ev-seal-${total}`, () =>
    st.R.decal(
      canvas(384, 384, (c) => {
        c.fillStyle = '#d42c12';
        c.beginPath();
        c.roundRect(14, 14, 356, 356, 34);
        c.fill();
        c.globalCompositeOperation = 'destination-out';
        c.lineWidth = 13;
        c.beginPath();
        c.roundRect(42, 42, 300, 300, 18);
        c.stroke();
        c.font = `400 ${total > 99 ? 160 : 236}px ${FONT}`;
        c.textAlign = 'center';
        c.fillText(String(total), 190, total > 99 ? 248 : 274);
        const X = rng(4); // where the paste did not take
        for (let k = 0; k < 260; k++) {
          c.globalAlpha = 0.25 + 0.6 * X();
          c.beginPath();
          c.arc(X() * 384, X() * 384, 0.8 + 4.5 * X() ** 4, 0, 7);
          c.fill();
        }
      }),
      1, 1, true,
    ),
  );
const sealStone = (st: Stage): Mesh =>
  st.once('ev-seal-stone', () =>
    mesh(st, (g) => {
      g.tex('stone', 0.5, 1.1).set('#a9aeb8', [0.95, 0, 0.2, 0]).box(0.98, 0.95, 0.98, 0.04, 2);
      g.tex(null).set('#d42c12', [0.95, 0, 0.2, 0]).at(M.t(0, -0.006, 0), () => g.box(0.94, 0.03, 0.94, 0.01, 1));
      // a ring for a handle
      g.tex('stone', 0.4, 1.1).set('#8f949f', [0.95, 0, 0.2, 0]);
      g.at(M.t(0, 0.93, 0), () => g.lathe([[0.36, 0], [0.33, 0.06], [0.16, 0.12], [0.13, 0.2]], 20));
      g.tube(Array.from({ length: 40 }, (_, k): Vec => { const a = (k / 39) * TAU; return [Math.sin(a) * 0.2, 1.3 + Math.cos(a) * 0.2, 0.05 * Math.sin(2 * a)]; }), 0.075, 10);
    }),
  );
/** A name brushed in one line, as wide as it needs. */
const brushedName = (st: Stage, name: string, k: number) =>
  st.once(`ev-name-${name}`, () => {
    const W = 1024,
      H = 176;
    return st.R.decal(
      canvas(W, H, (c) => {
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        let size = 150;
        do c.font = `400 ${size}px ${FONT}`;
        while (c.measureText(name).width > W - 60 && (size -= 8) > 40);
        c.fillStyle = RED;
        c.fillText(name, W / 2, H / 2 + 6);
        c.globalCompositeOperation = 'destination-out';
        const X = rng(name.length * 7 + k);
        for (let q = 0; q < 40; q++) {
          c.fillStyle = `rgba(0,0,0,${0.55 * X()})`;
          c.fillRect(X() * W, X() * H, 40 + 130 * X(), 0.8 + 2 * X() ** 2);
        }
      }),
      W / H, 1, true,
    );
  });

export const over: NonNullable<EventAnims['over']> = (st, ev, before) => {
  const HIT = 1.0,
    LEN = 4,
    where = free(st),
    size = where.size * 0.52,
    // the mark above, the names below it, between the far boards and the trays
    at: Vec = [0, 0, where.z - where.size * 0.11],
    total = Math.max(0, ...ev.winners.map((w) => ev.totals[w] ?? 0)),
    line = Math.min(0.86, 0.98 / Math.max(1, ev.winners.length)) * (where.size / 3.3),
    V = views(st),
    near: Cam = { ...V.pay, yaw: 0, pitch: 50, dist: V.pay.dist * 0.72, at: [0, 0.15, where.z + 0.75] },
    alive = before.seats.filter((x) => x.alive).map((x) => x.seat);
  const warm = warmer([() => void burnt(st), () => void sealStone(st), () => void sealMark(st, total), ...ev.winners.map((w, k) => () => void brushedName(st, st.names[w] ?? '', k)), ...ev.winners.filter((w) => alive.includes(w)).map((w) => () => void st.figure(w, 'rise'))]);
  const proud = new Map(ev.winners.map((seat) => [seat, actor(st, (s) => atHome(st, seat, s > HIT + 0.12 && s < LEN - 0.3 ? 'rise' : ''), LEN)]));
  /** Everybody bows to the winners, each a little after the other; the winners raise their swords. */
  const figure = (seat: number, s: number): Solid => {
    const late = ((seat * 3) % 5) * 0.07,
      bow = swell(s, HIT + 0.35 + late, HIT + 1.15 + late, LEN - 0.95, LEN - 0.2);
    return proud.get(seat)?.(s) ?? { mesh: st.figure(seat, ''), model: modelOf(atHome(st, seat, '', { lean: 0.46 * bow })) };
  };
  return {
    len: LEN,
    frame(s) {
      warm();
      const own = st.homeCam,
        go = ease(span(s, 0.05, 0.85)) * (1 - ease(span(s, LEN - 1.0, 0.95))),
        c = mixCam(own, near, go),
        view: View = { yaw: (c.yaw * PI) / 180, pitch: (c.pitch * PI) / 180 },
        out = empty(),
        down = swell(s, 0.1, 0.6, LEN - 0.95, LEN - 0.12),
        since = s - HIT,
        hit = since >= 0;
      if (hit) c.at = [c.at[0], c.at[1] + 0.035 * Math.exp(-since * 9) * Math.sin(since * 46), c.at[2]]; // the table shakes once
      sunk(st, out, down, s, 0.08, LEN - 0.85, view);
      const fall = span(s, HIT - 0.52, 0.52) ** 3,
        away = ease(span(s, HIT + 0.42, 1.0)),
        gone = 1 - ease(span(s, LEN - 0.95, 0.6));
      if (fall > 0 && away < 1) out.actors.push({ mesh: sealStone(st), model: M.chain(M.t(at[0], 0.012 + 4.6 * (1 - fall) + 5.4 * away, at[2]), M.ry(0.07 + 0.5 * (1 - fall)), M.rz(0.25 * (1 - fall) - 0.2 * away), M.s(size)) });
      if (hit) {
        out.decals.push({ d: sealMark(st, total), op: gone, lit: 0.95, model: M.chain(M.t(at[0], 0.022, at[2]), M.ry(0.07), M.s(size)) });
        burst(st, out.decals, view, s, HIT, [at[0], 0.06, at[2]], { n: 26, seed: 23, size: 0.6 * (size / 1.7), spread: 1.0 * (size / 1.7), up: 0.5, life: 0.8, hole: size * 0.5 });
        const red = Math.exp(-since * 1.6) * gone;
        if (red > 0.02) out.lamps.push({ p: [at[0], 0.8, at[2]], r: 3.2, c: [3.2, 0.5, 0.14], k: red });
      }
      ev.winners.forEach((w, k) => {
        const op = gone * ease(span(s, HIT + 0.55 + k * 0.18, 0.45)),
          z = at[2] + size * 0.5 + line * (0.5 + k);
        if (op > 0.01) out.decals.push({ d: brushedName(st, st.names[w] ?? '', k), op, lit: 0.85, model: M.chain(M.t(0, 0.02 + k * 0.001, z), M.s(line * lerp(1.06, 1, op))) });
      });
      for (const seat of alive) out.actors.push(figure(seat, s));
      return frameOf(out, { cam: s >= LEN - 0.02 ? null : c, tags: true, hide: { figures: alive, lanterns: down > 0.001 } });
    },
  };
};
