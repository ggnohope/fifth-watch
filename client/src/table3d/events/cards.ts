/**
 * What happens with cards, scrolls and pebbles: dealing, passing, opening, looking, swapping, stealing. Dawn and the end
 * of the game are in dawn.ts, the way of the flame in watch.ts.
 *
 * A face is drawn only if the event or the state brought it; everything else shows its back on both sides.
 */
import type { CardId, House } from '../../shared/types';
import { actor, atHome, into } from './acting';
import { PI, TAU } from '../math';
import type { Anim, EventAnims, Piece, Stage, TableState, Vec } from '../stage';
import { dawn, over } from './dawn';
import { arch, between, clamp, DESK, ease, empty, flipped, frameOf, glide, held, lerp, matrix, moved, poseOf, puffs, put, qx, qy, qz, seatOf, settle, span, spot, swell, turn, type Out, type Pose } from './motion';
import { fit, leaves } from './props';
import { watch } from './watch';

/* ------------------------------------------------------------------ small helpers */
/** The turn of a piece that stands at `from` and shows its face to `to`. */
const faceTo = (from: Vec, to: Vec, up = 0.12) => turn(qy(Math.atan2(to[0] - from[0], to[2] - from[2])), qx(PI / 2 - up));
/** Where the eyes of a seat are. */
const eyes = (st: Stage, seat: number): Vec => st.L.seatP(st.place(seat), 0, 1.45, 3.75);
/** Seats in ring order, beginning with the one after you. */
const ring = (st: Stage) => Array.from({ length: st.n }, (_, k) => (st.you + 1 + k) % st.n);
const middle = (st: Stage, x = 0): Vec => [x, 0.05, 1.05 + st.L.o * 0.5];
/** What of a scroll may be shown in this state. */
const known = (state: TableState, seat: number): House | null => (seat === state.you && state.me.house) || seatOf(state, seat).house;
/** Moves a hand from how it lies in one state to how it lies in the next. from: for each new place its old one. */
function rehand(st: Stage, a: TableState, b: TableState, seat: number, from: number[]) {
  return from.map((old, k) => ({ old, piece: st.pieces.card(cardOf(b, seat, k) ?? cardOf(a, seat, old)), a: spot(st, a, `hand:${seat}:${old}`), b: spot(st, b, `hand:${seat}:${k}`) }));
}
const cardOf = (state: TableState, seat: number, k: number): CardId | null => (seat === state.you ? (state.me.hand[k] ?? null) : null);
/**
 * The old place of every card that is still in the hand afterwards. Yours are told by name, others by count. Your old hand
 * may be out of date when several things happened at once: a card it does not know takes any place that is left.
 */
function stays(a: TableState, b: TableState, seat: number, gone: number[]): number[] {
  if (seat === a.you && b.me.hand.length) {
    const old = b.me.hand.map((c) => a.me.hand.indexOf(c)),
      left = Array.from({ length: Math.max(seatOf(a, seat).hand, a.me.hand.length) }, (_, k) => k).filter((k) => !old.includes(k));
    return old.map((k) => (k >= 0 ? k : left.shift())).filter((k): k is number => k !== undefined);
  }
  return Array.from({ length: seatOf(a, seat).hand }, (_, k) => k).filter((k) => !gone.includes(k)).slice(0, seatOf(b, seat).hand);
}
/** Lit like a thing on your desk while it is there, and brighter the nearer it comes to your eyes. */
const lit = (mine: boolean, up = 0) => (mine ? lerp(DESK, 0.96, clamp(up)) : 0);

/* ------------------------------------------------------------------ a new round */
const round: NonNullable<EventAnims['round']> = (st, _ev, before, after) => {
  const pile = spot(st, after, 'deck'),
    old: { piece: Piece; from: Pose; at: number; mine: boolean }[] = [];
  ring(st).forEach((seat, k) => {
    const x = seatOf(before, seat),
      mine = seat === st.you,
      at = 0.05 + (k / st.n) * 0.22;
    if (before.round > 0) old.push({ piece: st.pieces.house(known(before, seat)), from: spot(st, before, `house:${seat}`), at, mine });
    x.played.forEach((c, i) => old.push({ piece: st.pieces.card(c.card), from: spot(st, before, `played:${seat}:${i}`), at: at + 0.04, mine: false }));
    for (let i = 0; i < x.hand; i++) old.push({ piece: st.pieces.card(cardOf(before, seat, i)), from: spot(st, before, `hand:${seat}:${i}`), at: at + 0.07, mine });
  });
  const UP = 0.16,
    risen = after.seats.filter((x) => x.alive && !seatOf(before, x.seat).alive).map(({ seat }) => {
      const role = (s: number) => atHome(st, seat, s < 0.5 ? 'knees' : '');
      return { seat, role, stands: actor(st, role, 1.2) };
    });
  return {
    len: 1.2,
    frame(s, view) {
      const out = empty();
      out.pieces.push('house', 'hand', 'played');
      old.forEach((o, i) => {
        const u = span(s, o.at, 0.72);
        if (u >= 1) return;
        const end = moved({ ...flipped(pile), q: turn(pile.q, qy(((i * 7) % 5) * 0.12)) }, 0, 0.02, 0);
        put(st, out, o.piece, between(o.from, { ...end, s: end.s * (1 - 0.4 * ease(span(u, 0.8, 0.2))) }, ease(u), { lift: 0.5, turnT: glide(u * 1.2) }), o.mine ? lit(true) * (1 - u) : 0);
      });
      // those who fell rise out of the snow
      for (const { seat, role, stands } of risen) {
        const i = st.place(seat),
          p = st.L.seatP(i, 0, 0, 3.9);
        if (s < UP) {
          out.actors.push({ mesh: st.figure(seat, 'fallen', true), model: st.lie(seat) }, st.shroud(seat));
          if (st.hasHat(seat)) out.actors.push({ mesh: st.hat(seat), model: st.hatLies(seat) });
        } else if (s < UP + 0.24) out.actors.push(into(st, role(s), st.figure(seat, 'fallen', true), st.lie(seat), 1 - ease(span(s, UP, 0.24))));
        else out.actors.push(stands(s)!);
        const hot = st.lamp(seat, true),
          cold = st.lamp(seat, false),
          lift = ease(span(s, UP, 0.4)),
          on = s > 0.7;
        out.actors.push(on ? hot : { ...cold, model: matrix(between(poseOf(cold.model!), poseOf(hot.model!), lift, { lift: 0.06 })) });
        if (on) out.lamps.push({ p: st.lampAt(seat), r: 1.7, c: [1.15, 1, 0.78], k: ease(span(s, 0.7, 0.25)) });
        puffs(st, out, p, s - UP + 0.06, view, { n: 12, size: 1.5, life: 0.8, seed: seat + 3 });
        puffs(st, out, p, s - 0.5, view, { n: 9, size: 1.2, life: 0.7, seed: seat + 9 });
      }
      return frameOf(out, { hide: { figures: risen.map((x) => x.seat), lamps: risen.map((x) => x.seat) } });
    },
  };
};

/* ------------------------------------------------------------------ the draft */
/** Three before your eyes. m of them, k-th from the left; for the scroll beside them see SCROLL. */
const fan = (st: Stage, k: number, m: number, up = 0): Pose => {
  const f = k - (m - 1) / 2,
    F = fit(st);
  return held(st.homeCam, (f * 0.48 + (m === 3 ? 0.16 : 0)) * F, -0.34 - 0.025 * f * f + up, 0.37 * F, { near: 0.46 + k * 0.003, tilt: f * 0.1 });
};
/** The cards the server lets you choose from now, if you still have that choice. */
const offered = (game: Parameters<NonNullable<EventAnims['dealt']>>[4], step: 1 | 2) => (game.task?.type === 'keep' && game.task.step === step ? game.task.cards : []);

const dealt: NonNullable<EventAnims['dealt']> = (st, _ev, before, after, game) => {
  const order = ring(st),
    pile = spot(st, before, 'deck'),
    scrolls = { ...pile, p: [pile.p[0] - 0.8, pile.p[1], pile.p[2]] },
    three = offered(game, 1),
    houses = order.map((seat, k) => ({ seat, k, mine: seat === st.you, piece: st.pieces.house(seat === st.you ? after.me.house : null), end: spot(st, after, `house:${seat}`) }));
  const cards = order.flatMap((seat, k) => {
    const mine = seat === st.you,
      m = Math.max(1, seatOf(after, seat).hand);
    return Array.from({ length: m }, (_, i) => ({ seat, mine, i, m, at: 0.5 + ((i * st.n + k) / (m * st.n)) * 0.72, piece: st.pieces.card(mine ? (after.me.hand[i] ?? three[i] ?? null) : null), end: spot(st, after, `hand:${seat}:${i}`) }));
  });
  const down = 2.08;
  return {
    len: 2.6,
    frame(s) {
      const out = empty();
      out.pieces.push('house', 'hand');
      for (const h of houses) {
        const t0 = h.mine ? 0.02 : 0.02 + (h.k / st.n) * 0.4;
        if (!h.mine) {
          const u = span(s, t0, 0.8);
          put(st, out, h.piece, between(scrolls, h.end, settle(u), { lift: 0.4, turnT: ease(u) }));
          continue;
        }
        const up = span(s, t0, 0.62),
          big = held(st.homeCam, -0.9 * fit(st), -0.3, 0.42 * fit(st), { near: 0.46, tilt: -0.07 });
        put(st, out, h.piece, between(between(scrolls, big, ease(up), { turnT: ease(up * 1.15) }), h.end, ease(span(s, down, 0.5)), { lift: 0.1 }), up > 0.45 ? lit(true, 1 - span(s, down, 0.5)) : 0);
      }
      for (const c of cards) {
        const u = span(s, c.at, c.mine ? 0.6 : 0.52);
        if (u <= 0) continue;
        if (!c.mine) put(st, out, c.piece, between(pile, c.end, settle(u), { lift: 0.55, turnT: ease(u) }));
        else put(st, out, c.piece, between(between(pile, fan(st, c.i, c.m, 0.008 * Math.sin(s * 3 + c.i)), ease(u), { lift: 0.2, turnT: glide(u) }), c.end, ease(span(s, down + c.i * 0.03, 0.46)), { lift: 0.1 }), u > 0.4 ? lit(true, 1 - span(s, down, 0.5)) : 0);
      }
      return frameOf(out);
    },
  };
};

const passed: NonNullable<EventAnims['passed']> = (st, _ev, before, after, game) => {
  const n = st.n,
    two = offered(game, 2),
    kept = (seat: number) => (seat === st.you ? Math.max(0, before.me.hand.findIndex((c) => after.me.hand.includes(c))) : 0),
    still: { piece: Piece; a: Pose; b: Pose; mine: boolean }[] = [],
    birds: { i: number; k: number; from: Pose; to: Pose; out: Piece; in: Piece; mineOut: boolean; mineIn: boolean }[] = [];
  for (let seat = 0; seat < n; seat++) {
    const mine = seat === st.you,
      left = (seat + n - 1) % n,
      stay = kept(seat),
      have = seatOf(before, seat).hand,
      go = Array.from({ length: have }, (_, k) => k).filter((k) => k !== stay),
      // what you were passed: the cards you may choose from now that you did not keep before
      fresh = left === st.you ? (two.length ? two : after.me.hand.filter((c) => !before.me.hand.includes(c))) : [];
    if (have) still.push({ piece: st.pieces.card(cardOf(before, seat, stay) ?? cardOf(after, seat, 0)), a: spot(st, before, `hand:${seat}:${stay}`), b: spot(st, after, `hand:${seat}:0`), mine });
    go.forEach((old, k) => birds.push({ i: st.place(seat), k, from: spot(st, before, `hand:${seat}:${old}`), to: spot(st, after, `hand:${left}:${k + 1}`), out: st.pieces.card(cardOf(before, seat, old)), in: st.pieces.card(fresh[k] ?? null), mineOut: mine, mineIn: left === st.you }));
  }
  const apart = Math.min(TAU / (4 * n), 0.26),
    shut = st.pieces.card(null);
  return {
    len: 1.8,
    frame(s) {
      const out = empty();
      out.pieces.push('hand');
      for (const c of still) put(st, out, c.piece, between(c.a, c.b, ease(span(s, 0.1, 0.6))), lit(c.mine));
      for (const b of birds) {
        const t0 = 0.05 + b.k * 0.05 + 0.03 * Math.sin(b.i * 2.4),
          a0 = st.L.angle(b.i),
          a = lerp(a0, a0 - TAU / n, ease(span(s, t0 + 0.24, 1.2))) + (b.k ? apart : -apart),
          r = 1.94 + st.L.o + 0.2 * Math.sin(a) ** 2,
          low: Pose = { p: [Math.sin(a) * r, 0.42 + 0.06 * Math.sin(s * 5 + b.i * 1.8 + b.k), Math.cos(a) * r], q: turn(qy(a + PI / 2), qx(0.14 * Math.sin(s * 6 + b.i + b.k)), qz(PI + 0.24 * arch(span(s, t0 + 0.2, 1.3)))), s: 1.06 },
          out1 = ease(span(s, t0, 0.55)),
          in1 = span(s, t0 + 1.0, 0.7);
        const pose = between(between(b.from, low, out1, { lift: 0.25 }), b.to, ease(in1), { lift: b.mineIn ? 0.5 : 0.2, turnT: ease(in1 * 1.15) });
        const piece = b.mineOut && out1 < 0.5 ? b.out : b.mineIn && in1 > 0.3 ? b.in : shut;
        put(st, out, piece, pose, (b.mineOut && out1 < 0.5) || (b.mineIn && in1 > 0.3) ? lit(true, arch(in1)) : 0);
      }
      return frameOf(out);
    },
  };
};

const discarded: NonNullable<EventAnims['discarded']> = (st, _ev, before, after) => {
  const end = spot(st, after, 'discards'),
    shut = st.pieces.card(null),
    order = ring(st).map((seat, k) => {
      const have = seatOf(before, seat).hand,
        keep = stays(before, after, seat, [have - 1]);
      return { seat, k, mine: seat === st.you, hand: rehand(st, before, after, seat, keep), gone: Array.from({ length: have }, (_, i) => i).filter((i) => !keep.includes(i)).map((i) => ({ i, a: spot(st, before, `hand:${seat}:${i}`) })) };
    });
  return {
    len: 1.2,
    frame(s) {
      const out = empty();
      out.pieces.push('hand');
      for (const o of order) {
        for (const h of o.hand) put(st, out, h.piece, between(h.a, h.b, ease(span(s, 0.15, 0.6))), lit(o.mine));
        for (const g of o.gone) {
          const u = span(s, 0.04 + (o.k / st.n) * 0.4, 0.74);
          put(st, out, u < 0.45 ? st.pieces.card(cardOf(before, o.seat, g.i)) : shut, between(g.a, moved({ ...end, q: turn(end.q, qy(((o.k * 5) % 7) * 0.16 - 0.45)) }, 0, 0.012 * o.k, 0), ease(u), { lift: 0.6, turnT: glide(u * 1.3) }), u < 0.45 ? lit(o.mine) : 0);
        }
      }
      return frameOf(out);
    },
  };
};

/* ------------------------------------------------------------------ cards open */
const played: NonNullable<EventAnims['played']> = (st, ev, before, after) => {
  if (!ev.plays.length) {
    // nobody shows a card: only the wind goes round the table
    return {
      len: 1.5,
      frame(s, view) {
        const out = empty();
        for (let k = 0; k < 5; k++) {
          const a = -2.4 + k * 0.75 + s * 1.5,
            r = 1.7 + st.L.o + (k % 2) * 0.35;
          puffs(st, out, [Math.sin(a) * r, 0, Math.cos(a) * r], s - k * 0.16, view, { n: 6, size: 0.9, life: 0.85, seed: k + 2 });
          leaves(st, out.decals, s, k * 0.14, [Math.sin(a) * r, 0.1, Math.cos(a) * r], { n: 4, seed: k + 5, life: 0.95, spread: 0.7 });
        }
        return frameOf(out);
      },
    };
  }
  const number = (c: CardId) => +c.slice(-1) || 0,
    ranked = [...ev.plays].sort((a, b) => number(a.card) - number(b.card)),
    seats = [...new Set(ev.plays.map((p) => p.seat))],
    moves = seats.flatMap((seat) => {
      const mine = seat === st.you,
        cards = ev.plays.filter((p) => p.seat === seat).map((p) => p.card),
        had = seatOf(before, seat),
        from = cards.map((c, k) => (mine && before.me.hand.includes(c) ? before.me.hand.indexOf(c) : Math.max(0, had.hand - 1 - k))),
        base = seatOf(after, seat).played.length - cards.length;
      return cards.map((card, k) => ({ seat, mine, card, a: spot(st, before, `hand:${seat}:${from[k]}`), b: spot(st, after, `played:${seat}:${Math.max(0, seatOf(after, seat).played.findIndex((x, i) => i >= base && x.card === card))}`), rank: ranked.findIndex((r) => r.card === card) }));
    }),
    hands = seats.map((seat) => ({ seat, mine: seat === st.you, hand: rehand(st, before, after, seat, stays(before, after, seat, Array.from({ length: seatOf(before, seat).hand - seatOf(after, seat).hand }, (_, k) => seatOf(before, seat).hand - 1 - k))) }));
  const clack = 0.74;
  return {
    len: 1.5,
    frame(s, view) {
      const out = empty();
      for (const seat of seats) out.pieces.push(`hand:${seat}`);
      for (const h of hands) for (const c of h.hand) put(st, out, c.piece, between(c.a, c.b, ease(span(s, 0.2, 0.5))), lit(h.mine));
      for (const m of moves) {
        // all come up closed, turn over at the same moment and land together; then each nods in the order it will act
        const shut = flipped(m.b),
          top = moved(m.b, 0, 0.55, 0),
          up = ease(span(s, 0.02, 0.42)),
          over1 = ease(span(s, 0.44, 0.22)),
          fall = span(s, 0.58, clack - 0.58) ** 2,
          nod = 0.13 * arch(span(s, clack + 0.16 + (m.rank / Math.max(1, ranked.length)) * 0.42, 0.2)),
          hang = between(m.a, { ...top, q: shut.q }, up, { lift: 0.15 }),
          pose = between({ ...hang, q: between({ ...top, q: shut.q }, top, over1).q }, m.b, fall);
        put(st, out, st.pieces.card(m.card), s < 0.44 ? hang : moved(pose, 0, nod, 0), m.mine && up < 0.6 ? DESK : 0);
        if (s > clack) puffs(st, out, m.b.p, s - clack, view, { n: 4, size: 0.6, life: 0.5, seed: m.rank + 2 });
      }
      return frameOf(out, { hide: { pieces: moves.map((m) => `played:${m.seat}:${seatOf(after, m.seat).played.findIndex((x) => x.card === m.card)}`) } });
    },
  };
};

/** A scroll opens: it comes up rolled, spreads, is read by all, and lies down open. */
const opened: NonNullable<EventAnims['opened']> = (st, ev, before, after) => {
  const key = `house:${ev.seat}`,
    a = spot(st, before, key),
    b = spot(st, after, key),
    mine = ev.seat === st.you,
    piece = st.pieces.house({ house: ev.house, rank: ev.rank }),
    shut = st.pieces.house(mine ? before.me.house : null),
    // held above its owner's board, in the line of sight of your chair
    show = held(st.homeCam, 0, 0.12, 0.42, { near: 0.3 }),
    up: Pose = { ...show, p: [lerp(b.p[0], show.p[0], 0.45), Math.max(1.5, lerp(b.p[1], show.p[1], 0.6)), lerp(b.p[2], show.p[2], 0.45)] };
  return {
    len: 1.6,
    frame(s, view) {
      const out = empty();
      out.pieces.push(key);
      const rise = ease(span(s, 0, 0.5)),
        wide = lerp(0.16, 1, settle(span(s, 0.34, 0.5))),
        back = ease(span(s, 1.12, 0.46)),
        roll = s < 0.34 ? lerp(1, 0.16, ease(span(s, 0.04, 0.26))) : wide,
        pose = between(between(a, up, rise, { turnT: ease(span(s, 0.05, 0.36)) }), b, back);
      const m = matrix(pose);
      for (const k of [8, 9, 10]) m[k] *= roll; // the two rods move apart
      put(st, out, s < 0.3 ? shut : piece, m, s < 0.3 ? lit(mine) : 0.95 * (1 - back) + (back > 0.98 ? 0 : 0.5 * back));
      if (back === 1) puffs(st, out, b.p, s - 1.58, view, { n: 4, size: 0.6, seed: ev.seat });
      return frameOf(out);
    },
  };
};

/* ------------------------------------------------------------------ looks */
/** Up to two things of other players that somebody looks at: if it is you they come to your eyes, else they lean towards the one who looks. */
function look(st: Stage, state: TableState, by: number, len: number, things: { key: string; seat: number; seen: Piece; shut: Piece }[]): Anim {
  const me = by === st.you,
    at = eyes(st, by),
    list = things.map((x, k) => {
      const a = spot(st, state, x.key),
        lift = moved(a, 0, 0.75, 0),
        side = (k - (things.length - 1) / 2) * 0.86;
      return { ...x, a, up: me ? held(st.homeCam, side * fit(st), 0.02, 0.6 * fit(st, 1.3), { near: 0.5, tilt: side * 0.05 }) : { p: [lift.p[0], 0.86, lift.p[2]], q: faceTo(lift.p, at), s: Math.min(1.05, a.s) * (x.seen.kind === 'pebble' ? 1.35 : 1) } };
    });
  return {
    len,
    frame(s) {
      const out = empty();
      for (const [k, x] of list.entries()) {
        const u = swell(s, k * 0.08, 0.5 + k * 0.08, len - 0.48, len),
          big = me && x.seen.kind === 'pebble' ? { ...x.up, s: x.up.s * 1.5 } : x.up,
          pose = between(x.a, moved(big, 0, 0.02 * Math.sin(s * 3 + k), 0), u, { lift: me ? 0.2 : 0 });
        out.pieces.push(x.key);
        put(st, out, u > 0.3 ? x.seen : x.shut, pose, me ? (u > 0.3 ? 0.96 : 0) : lit(x.seat === st.you, 0));
      }
      return frameOf(out);
    },
  };
}
const peeked: NonNullable<EventAnims['peeked']> = (st, ev, before) => {
  const things = ev.targets.map((t) => {
    const h = ev.houses?.find((x) => x.seat === t),
      own = t === st.you ? before.me.house : seatOf(before, t).house;
    return { key: `house:${t}`, seat: t, seen: st.pieces.house(h ? { house: h.house, rank: h.rank } : own), shut: st.pieces.house(own) };
  });
  // a Diviner also draws one of the target's cards
  const [t] = ev.targets;
  if (ev.targets.length === 1 && seatOf(before, t).hand > 0 && (ev.card || seatOf(before, ev.seat).played.some((c) => c.card.startsWith('diviner') && !c.acted))) {
    const own = cardOf(before, t, 0);
    things.push({ key: `hand:${t}:0`, seat: t, seen: st.pieces.card(ev.card ?? null), shut: st.pieces.card(own) });
  }
  return look(st, before, ev.seat, 1.7, things);
};
const looked: NonNullable<EventAnims['looked']> = (st, ev, before) => {
  if (ev.what === 'house') return look(st, before, ev.seat, 1.5, [{ key: `house:${ev.target}`, seat: ev.target, seen: st.pieces.house(ev.house ?? (ev.target === st.you ? before.me.house : null)), shut: st.pieces.house(ev.target === st.you ? before.me.house : null) }]);
  const last = Math.max(0, seatOf(before, ev.target).pebbles - 1),
    k = ev.target === st.you && ev.value ? Math.max(0, before.me.pebbles.findIndex((p) => p.value === ev.value)) : last,
    own = ev.target === st.you ? (before.me.pebbles[k]?.value ?? null) : null;
  return look(st, before, ev.seat, 1.5, [{ key: `pebble:${ev.target}:${k}`, seat: ev.target, seen: st.pieces.pebble(ev.value ?? null), shut: st.pieces.pebble(own) }]);
};

/* ------------------------------------------------------------------ things change hands */
const swapped: NonNullable<EventAnims['swapped']> = (st, ev, before, after) => {
  const [x, y] = ev.targets,
    way = [[x, y, 1], [y, x, -1]].map(([from, to, side]) => {
      const a = spot(st, before, `house:${from}`),
        b = spot(st, after, `house:${to}`),
        d = [b.p[0] - a.p[0], b.p[2] - a.p[2]],
        l = Math.hypot(...d) || 1;
      return { a, b, side: [(d[1] / l) * side * 0.55, (-d[0] / l) * side * 0.55], own: from === st.you ? st.pieces.house(before.me.house) : null, new: to === st.you ? st.pieces.house(after.me.house) : null, mineA: from === st.you, mineB: to === st.you };
    }),
    shut = st.pieces.house(null);
  return {
    len: 2,
    frame(s) {
      const out = empty();
      out.pieces.push(`house:${x}`, `house:${y}`);
      for (const w of way) {
        const up = ease(span(s, 0, 0.42)),
          go = ease(span(s, 0.34, 1.12)),
          down = span(s, 1.42, 0.5),
          bend = arch(go),
          low = (p: Pose): Pose => ({ p: [p.p[0], 0.72, p.p[2]], q: turn(qy(Math.atan2(p.p[0], p.p[2])), qz(PI)), s: 1 }),
          mid = between(low(w.a), low(w.b), go, { spin: (h) => qz(0.35 * h) });
        mid.p[0] += w.side[0] * bend;
        mid.p[2] += w.side[1] * bend;
        const pose = between(between(w.a, mid, up), w.b, settle(down), { turnT: ease(down) });
        put(st, out, w.own && up < 0.45 ? w.own : w.new && down > 0.4 ? w.new : shut, pose, (w.mineA && up < 0.45) || (w.mineB && down > 0.4) ? lit(true) : 0);
      }
      return frameOf(out);
    },
  };
};

const dug: NonNullable<EventAnims['dug']> = (st, ev, before, after) => {
  const pile = spot(st, before, 'discards'),
    me = ev.seat === st.you,
    face = ev.now ?? ev.card ?? null,
    x = seatOf(after, ev.seat),
    key = ev.now ? `played:${ev.seat}:${Math.max(0, x.played.findIndex((c) => c.card === ev.now))}` : `hand:${ev.seat}:${Math.max(0, me && ev.card ? after.me.hand.indexOf(ev.card) : x.hand - 1)}`,
    end = spot(st, after, key),
    at = eyes(st, ev.seat),
    over1 = (k: number): Pose => (me ? held(st.homeCam, (k ? 0.42 : -0.42) * fit(st, 1.1), 0, 0.5 * fit(st, 1.1), { near: 0.44 }) : { p: [pile.p[0] + (k ? 0.34 : -0.34), 0.95, pile.p[2]], q: faceTo(pile.p, at), s: 1 }),
    old = ev.now ? [] : rehand(st, before, after, ev.seat, stays(before, after, ev.seat, [])),
    shut = st.pieces.card(null),
    chosen = st.pieces.card(face);
  return {
    len: 1.5,
    frame(s) {
      const out = empty();
      out.pieces.push(key);
      if (old.length) {
        out.pieces.push(`hand:${ev.seat}`);
        for (const c of old) put(st, out, c.piece, between(c.a, c.b, ease(span(s, 0.8, 0.5))), lit(me));
      }
      const up = ease(span(s, 0, 0.5)),
        take = ease(span(s, 0.88, 0.58));
      put(st, out, (me || ev.now) && s > 0.3 && (me || take > 0.35) ? chosen : shut, between(between(pile, over1(0), up), end, take, { lift: 0.25 }), me && s > 0.3 ? (ev.now ? (take > 0.96 ? 0 : lerp(0.96, 0.5, take)) : lit(true, 1 - take)) : 0);
      put(st, out, shut, between(between(pile, over1(1), up), pile, ease(span(s, 0.8, 0.5))), 0);
      return frameOf(out);
    },
  };
};

/** One pebble from a to b, over the snow and up on the board. face: what may be seen when it lies on your desk. */
function pebble(st: Stage, out: Out, a: Pose, b: Pose, u: number, { from = null as number | null, to = null as number | null, mineA = false, mineB = false, lift = 0.55 } = {}) {
  const t = ease(u),
    early = u < 0.3;
  put(st, out, st.pieces.pebble(early ? from : u > 0.55 ? to : null), between(a, b, t, { lift, spin: (h) => qy(h * 2.4), turnT: ease(clamp(u * 1.1 - 0.05)) }), (mineA && early) || (mineB && u > 0.55) ? lit(true, mineB ? arch(span(u, 0.55, 0.45)) : 0) : 0);
}
/** Your pebble that is new in this state, or the last one of a seat. */
const lastPebble = (a: TableState, b: TableState, seat: number) => (seat === b.you ? Math.max(0, b.me.pebbles.findIndex((p) => !a.me.pebbles.some((q) => q.id === p.id))) : Math.max(0, seatOf(b, seat).pebbles - 1));

/** Your pebbles that stay yours, each on its way to its new place in the dish: told by their numbers, since taking one away moves the others. */
function dish(st: Stage, a: TableState, b: TableState) {
  const list = a.me.pebbles.flatMap((p, k) => {
    const to = b.me.pebbles.findIndex((q) => q.id === p.id);
    return to < 0 ? [] : [{ piece: st.pieces.pebble(p.value), from: spot(st, a, `pebble:${st.you}:${k}`), to: spot(st, b, `pebble:${st.you}:${to}`) }];
  });
  return (out: Out, t: number) => {
    out.pieces.push(`pebble:${st.you}`);
    for (const p of list) put(st, out, p.piece, between(p.from, p.to, ease(t)), DESK);
  };
}

const traded: NonNullable<EventAnims['traded']> = (st, ev, before, after) => {
  if (!ev.done) {
    // the two put their heads together, and nothing changes
    const keys = [ev.seat, ev.target].filter((x) => seatOf(before, x).pebbles > 0).map((x) => ({ seat: x, key: `pebble:${x}:${seatOf(before, x).pebbles - 1}`, v: x === st.you ? (before.me.pebbles[seatOf(before, x).pebbles - 1]?.value ?? null) : null }));
    return {
      len: 1.5,
      frame(s) {
        const out = empty();
        keys.forEach((k, i) => {
          const a = spot(st, before, k.key),
            u = swell(s, i * 0.12, 0.5 + i * 0.12, 0.8, 1.4);
          out.pieces.push(k.key);
          put(st, out, st.pieces.pebble(k.v), { ...moved(a, 0, 0.3 * u, 0), q: turn(qy(0.35 * Math.sin(s * 9) * u), a.q) }, lit(k.seat === st.you));
        });
        return frameOf(out);
      },
    };
  }
  const leg = (from: number, to: number, value: number | undefined) => {
    const ka = lastPebble(after, before, from),
      kb = lastPebble(before, after, to);
    return { hide: `pebble:${from}:${ka}`, also: `pebble:${to}:${kb}`, a: spot(st, before, `pebble:${from}:${ka}`), b: spot(st, after, `pebble:${to}:${kb}`), from: from === st.you ? (value ?? before.me.pebbles[ka]?.value ?? null) : null, to: to === st.you ? (value ?? after.me.pebbles[kb]?.value ?? null) : null, mineA: from === st.you, mineB: to === st.you };
  };
  const give = leg(ev.seat, ev.target, ev.seat === st.you ? ev.gave : ev.got),
    take = leg(ev.target, ev.seat, ev.seat === st.you ? ev.got : ev.gave),
    rest = ev.seat === st.you || ev.target === st.you ? dish(st, before, after) : null;
  return {
    len: 1.5,
    frame(s) {
      const out = empty();
      out.pieces.push(give.hide, take.hide, give.also, take.also);
      rest?.(out, span(s, 0.4, 0.6));
      pebble(st, out, give.a, give.b, span(s, 0.08, 1.2), { ...give, lift: 0.85 });
      pebble(st, out, take.a, take.b, span(s, 0.22, 1.2), { ...take, lift: 0.5 });
      return frameOf(out);
    },
  };
};
const stole: NonNullable<EventAnims['stole']> = (st, ev, before, after) => {
  const ka = lastPebble(after, before, ev.target),
    kb = lastPebble(before, after, ev.seat),
    a = spot(st, before, `pebble:${ev.target}:${ka}`),
    b = spot(st, after, `pebble:${ev.seat}:${kb}`),
    mineA = ev.target === st.you,
    mineB = ev.seat === st.you,
    from = mineA ? (ev.value ?? before.me.pebbles[ka]?.value ?? null) : null,
    to = mineB ? (ev.value ?? null) : null,
    rest = mineA || mineB ? dish(st, before, after) : null;
  return {
    len: 1.6,
    frame(s) {
      const out = empty();
      out.pieces.push(`pebble:${ev.target}:${ka}`, `pebble:${ev.seat}:${kb}`);
      rest?.(out, span(s, 0.8, 0.6));
      // it trembles, is snatched, and lands
      const shake = swell(s, 0, 0.2, 0.34, 0.46),
        a1 = { ...moved(a, 0, 0.05 * shake, 0), q: turn(qz(0.22 * shake * Math.sin(s * 42)), a.q) };
      pebble(st, out, a1, b, span(s, 0.44, 0.95), { from, to, mineA, mineB, lift: 0.75 });
      return frameOf(out);
    },
  };
};
const gained: NonNullable<EventAnims['gained']> = (st, ev, before, after) => {
  if (ev.why !== 'martyr') return null; // dawn has shown these already
  const k = lastPebble(before, after, ev.seat),
    key = `pebble:${ev.seat}:${k}`,
    b = spot(st, after, key),
    mine = ev.seat === st.you,
    rest = mine ? dish(st, before, after) : null,
    from: Pose = { p: middle(st), q: qz(PI), s: 1 };
  return {
    len: 1.2,
    frame(s, view) {
      const out = empty();
      out.pieces.push(key);
      rest?.(out, span(s, 0.4, 0.6));
      puffs(st, out, from.p, s, view, { n: 6, size: 0.7, life: 0.6, seed: 4 });
      const born = settle(span(s, 0, 0.35));
      pebble(st, out, { ...from, s: Math.max(0.01, born) }, b, span(s, 0.18, 0.95), { to: mine ? (ev.value ?? null) : null, mineB: mine, lift: 0.4 });
      return frameOf(out);
    },
  };
};

export const cardAnims: EventAnims = { round, dealt, passed, discarded, watch, played, peeked, swapped, dug, opened, looked, traded, stole, gained, dawn, over };
