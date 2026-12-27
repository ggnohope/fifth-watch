/** What an event looks like when it has no animation of its own: things slide to their new places, somebody falls over. */
import type { EventJ } from '../../shared/types';
import { M } from '../math';
import type { Anim, Frame, Stage, TableState } from '../stage';
import { BEAT } from '../director';
import { between, DESK, ease, empty, flipped, frameOf, put, span, spot } from './motion';

export function plain(st: Stage, ev: EventJ, before: TableState, after: TableState): Anim | null {
  if (ev.e === 'kept' && ev.seat === st.you) return keeps(st, before, after);
  const len = BEAT[ev.e];
  if (!len) return null;
  if (ev.e === 'killed') return falls(st, ev.seat);
  if (ev.e === 'dawn' || ev.e === 'over') return { len: 2.5, frame: () => ({}) };
  // The table itself moves pieces, rings, lanterns and light from one state to the other.
  return { len, frame: () => ({}) };
}
/** Struck, on the knees, down; the lamp goes out as he falls. */
function falls(st: Stage, seat: number): Anim {
  const stand = st.stand(seat);
  return {
    len: 2.4,
    frame(s): Frame {
      const down = s > 1.5,
        tip = ease(span(s, 1.05, 0.45)) * 0.9,
        // the hat comes off with the blow
        mesh = st.figure(seat, s < 0.5 ? 'startled' : s < 0.95 ? 'struck' : down ? 'fallen' : 'knees', s >= 0.5);
      return {
        actors: down ? [{ mesh, model: st.lie(seat) }, st.shroud(seat), st.lamp(seat, false), ...(st.hasHat(seat) ? [{ mesh: st.hat(seat), model: st.hatLies(seat) }] : [])] : [{ mesh, model: M.chain(stand, M.rx(tip)) }, st.lamp(seat, true)],
        lamps: down ? [] : [{ p: st.lampAt(seat), r: 1.7, c: [1.15, 1, 0.78] }],
        hide: { figures: [seat], lamps: [seat] },
      };
    },
  };
}
/** The card you keep moves to the front of your hand; the rest turn their backs, ready to be passed on. */
function keeps(st: Stage, before: TableState, after: TableState): Anim | null {
  const had = before.me.hand,
    kept = after.me.hand,
    hand = after.seats[st.you].hand;
  if (!had.length || had.length < hand) return null;
  const rest = had.filter((c) => !kept.includes(c)),
    moves = [...kept, ...rest].slice(0, hand).map((card, k) => ({ card, shut: !kept.includes(card), a: spot(st, before, `hand:${st.you}:${had.indexOf(card)}`), b: spot(st, after, `hand:${st.you}:${k}`) }));
  return {
    len: 0.5,
    frame(s) {
      const out = empty(),
        u = ease(span(s, 0, 0.5));
      out.pieces.push(`hand:${st.you}`);
      for (const m of moves) {
        const closed = m.shut && u > 0.5;
        put(st, out, st.pieces.card(closed ? null : m.card), between(m.a, m.shut ? flipped(m.b) : m.b, u, { lift: m.shut ? 0.05 : 0.2 }), DESK);
      }
      return frameOf(out);
    },
  };
}
