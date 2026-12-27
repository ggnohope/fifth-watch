/**
 * What lies on the table. tableOf() reads it from a state the server sent; reduce() moves it on by one event, for the
 * moments in between that the server never sent. After the last event both must agree: that is what makes an animation
 * end where the table goes on.
 */
import type { CardId, EventJ, GameJ, House } from '../shared/types';
import { ROLES } from '../shared/types';
import type { SeatState, TableState } from './stage';

export const CARDS = 33;
/** The table before the first deal. */
export const bare = (n: number, you: number): TableState => ({
  seats: Array.from({ length: n }, (_, seat) => ({ seat, alive: true, played: [], hand: 0, house: null, open: false, pebbles: 0 })),
  you, me: { house: null, masked: false, hand: [], pebbles: [] }, watch: -1, acting: null, next: null, discards: 0, deck: CARDS, round: 0,
});

/** The watch a card belongs to; the three special cards have none. */
export const watchOf = (card: CardId) => ROLES.findIndex((r) => card.startsWith(r));
const numberOf = (card: CardId) => +card.slice(-1) || 0;

/** Who comes after the card at work: the lowest number of this watch that still lies there unused. */
function nextOf(seats: SeatState[], watch: number, acting: TableState['acting']): number | null {
  const open = seats.flatMap((s) => s.played.filter((c) => !c.acted && watchOf(c.card) === watch && !(acting && acting.seat === s.seat && acting.card === c.card)).map((c) => ({ seat: s.seat, n: numberOf(c.card) })));
  return open.sort((a, b) => a.n - b.n)[0]?.seat ?? null;
}

export function tableOf(g: GameJ): TableState {
  const draft = g.phase === 'draft',
    offered = g.task?.type === 'keep' ? g.task.cards : [];
  return {
    // While cards are drafted everybody holds three: what he has kept, and what he chooses from or is about to pass on.
    seats: g.players.map((p) => ({ seat: p.seat, alive: p.alive, played: p.played, hand: draft ? 3 : p.hand, house: p.open ? p.house : null, open: p.open, pebbles: p.pebbles })),
    you: g.you,
    me: { house: g.me.house, masked: g.me.masked, hand: draft ? [...g.me.hand, ...offered] : g.me.hand, pebbles: g.me.pebbles },
    watch: draft ? -1 : g.phase === 'night' ? (g.watch ?? 0) : 5,
    acting: g.acting,
    next: g.queue[0]?.seat ?? null,
    discards: g.discards,
    deck: g.deck,
    round: g.round,
  };
}

/** The events of one round in a log of two. */
const ofRound = (log: EventJ[], round: number) => {
  const from = log.findIndex((e) => e.e === 'round' && e.round === round),
    to = log.findIndex((e) => e.e === 'round' && e.round === round + 1);
  return from < 0 ? [] : log.slice(from, to < 0 ? undefined : to);
};

/**
 * What of your own secrets can be told for an earlier moment of this round. The events do not say which cards you were
 * dealt, but the newest state shows what you hold now and the log what you have used since.
 */
function handAfterDraft(g: GameJ): CardId[] {
  let hand = [...g.me.hand];
  for (const e of ofRound(g.log, g.round).reverse()) {
    if (e.e === 'played') hand.push(...e.plays.filter((p) => p.seat === g.you).map((p) => p.card));
    else if (e.e === 'answered' && e.seat === g.you) hand.push(e.card);
    else if (e.e === 'dug' && e.seat === g.you && !e.now) hand = hand.filter((c) => c !== e.card);
    else if (e.e === 'dawn' && e.result.mastermind === g.you) hand.push('mastermind');
  }
  return hand;
}
/** The house you were dealt: known if nobody has touched your scroll since. */
function houseDealt(g: GameJ): House | null {
  const moved = ofRound(g.log, g.round).some((e) => e.e === 'swapped' && e.targets.includes(g.you));
  return moved ? null : g.me.house;
}
/** Two of your pebbles of the same value are alike to you, so any that is no longer there will do. */
function repebble(s: TableState['me']['pebbles'], g: GameJ, gave: number | undefined, got: number | undefined) {
  const list = [...s],
    fresh = g.me.pebbles.find((p) => p.value === got && !s.some((q) => q.id === p.id)) ?? (got ? { id: -1 - s.length, value: got } : null);
  if (gave === undefined) return fresh ? [...list, fresh] : list;
  const lost = list.findIndex((p) => p.value === gave && !g.me.pebbles.some((q) => q.id === p.id)),
    at = lost >= 0 ? lost : list.findIndex((p) => p.value === gave);
  if (at >= 0) list.splice(at, 1, ...(fresh ? [fresh] : []));
  return list;
}

/** The table after one more event. g: the newest state, for what only it knows of your own hand. */
export function reduce(s: TableState, ev: EventJ, g: GameJ): TableState {
  const you = s.you,
    same = g.round === s.round || ev.e === 'round',
    patch = (seat: number, f: (x: SeatState) => Partial<SeatState>) => s.seats.map((x) => (x.seat === seat ? { ...x, ...f(x) } : x)),
    all = (f: (x: SeatState) => Partial<SeatState>) => s.seats.map((x) => ({ ...x, ...f(x) })),
    /** The card at work is done as soon as something else begins. */
    done = (seats: SeatState[]) => (s.acting ? seats.map((x) => (x.seat === s.acting!.seat ? { ...x, played: x.played.map((c) => (c.card === s.acting!.card ? { ...c, acted: true } : c)) } : x)) : seats);
  switch (ev.e) {
    case 'round':
      return { ...s, seats: all(() => ({ alive: true, open: false, house: null, played: [], hand: 0 })), me: { ...s.me, house: null, masked: false, hand: [] }, watch: -1, acting: null, next: null, discards: 0, deck: CARDS, round: ev.round };
    case 'dealt': {
      const now = tableOf(g);
      return { ...s, seats: all(() => ({ hand: 3 })), deck: CARDS - 3 * s.seats.length, me: { ...s.me, house: same ? houseDealt(g) : null, hand: same && g.phase === 'draft' && g.task?.type === 'keep' && g.task.step === 1 ? now.me.hand : [] } };
    }
    case 'kept':
      return ev.seat === you && same && g.phase === 'draft' ? { ...s, me: { ...s.me, hand: tableOf(g).me.hand } } : s;
    case 'passed': {
      const now = tableOf(g);
      return { ...s, me: { ...s.me, hand: same && g.phase === 'draft' ? now.me.hand : s.me.hand } };
    }
    case 'discarded':
      return { ...s, seats: all(() => ({ hand: 2 })), discards: s.discards + s.seats.length, me: { ...s.me, hand: same ? handAfterDraft(g) : [] } };
    case 'watch':
      return { ...s, seats: done(s.seats), watch: ev.watch, acting: null, next: null };
    case 'played': {
      const seats = s.seats.map((x) => {
        // Two by one player lie in the order in which he picked them, which only the newest state tells.
        const lie = same ? (g.players[x.seat]?.played.map((c) => c.card) ?? []) : [],
          cards = ev.plays.filter((p) => p.seat === x.seat).map((p) => ({ card: p.card, acted: false })).sort((a, b) => lie.indexOf(a.card) - lie.indexOf(b.card));
        return cards.length ? { ...x, played: [...x.played, ...cards], hand: Math.max(0, x.hand - cards.length) } : x;
      });
      return { ...s, seats, me: { ...s.me, hand: s.me.hand.filter((c) => !ev.plays.some((p) => p.seat === you && p.card === c)) }, next: nextOf(seats, s.watch, null) };
    }
    case 'turn': {
      const acting = { seat: ev.seat, card: ev.card },
        // a card the Gravedigger has just played is at work already
        seats = s.acting?.seat === ev.seat && s.acting.card === ev.card ? s.seats : done(s.seats);
      return { ...s, seats, acting, next: nextOf(seats, s.watch, acting) };
    }
    case 'swapped': {
      const [a, b] = ev.targets,
        mine = ev.targets.includes(you);
      if (!mine) return s;
      const known = ev.seat === you,
        later = ofRound(g.log, g.round).some((e) => e.e === 'swapped' && e.seq > ev.seq && e.targets.includes(you)),
        other = [...g.log].reverse().find((e) => e.e === 'peeked' && e.seq < ev.seq && e.seat === you && e.targets.includes(a) && e.targets.includes(b)),
        got = other?.e === 'peeked' ? other.houses?.find((h) => h.seat !== you) : undefined;
      return { ...s, me: { ...s.me, masked: !known, house: !known ? null : got ? { house: got.house, rank: got.rank } : later ? null : g.me.house } };
    }
    case 'dug': {
      const seats = done(patch(ev.seat, (x) => (ev.now ? { played: [...x.played, { card: ev.now, acted: false }] } : { hand: x.hand + 1 })));
      return { ...s, seats, discards: Math.max(0, s.discards - 1), acting: ev.now ? { seat: ev.seat, card: ev.now } : s.acting, me: { ...s.me, hand: ev.seat === you && !ev.now && ev.card ? [...s.me.hand, ev.card] : s.me.hand } };
    }
    case 'opened': {
      const house = { house: ev.house, rank: ev.rank };
      return { ...s, seats: patch(ev.seat, () => ({ open: true, house })), me: ev.seat === you ? { ...s.me, house, masked: false } : s.me };
    }
    case 'traded':
      return ev.done && (ev.seat === you || ev.target === you) ? { ...s, me: { ...s.me, pebbles: repebble(s.me.pebbles, g, ev.gave, ev.got) } } : s;
    case 'stole': {
      const seats = s.seats.map((x) => (x.seat === ev.target ? { ...x, pebbles: Math.max(0, x.pebbles - 1) } : x.seat === ev.seat ? { ...x, pebbles: x.pebbles + 1 } : x)),
        me = ev.seat === you ? repebble(s.me.pebbles, g, undefined, ev.value) : ev.target === you ? repebble(s.me.pebbles, g, ev.value, undefined) : s.me.pebbles;
      return { ...s, seats, me: { ...s.me, pebbles: me } };
    }
    case 'answered':
      return { ...s, seats: patch(ev.seat, (x) => ({ hand: Math.max(0, x.hand - 1), played: [...x.played, { card: ev.card, acted: true }] })), me: ev.seat === you ? { ...s.me, hand: s.me.hand.filter((c) => c !== ev.card) } : s.me };
    case 'killed':
      return { ...s, seats: patch(ev.seat, () => ({ alive: false })) };
    case 'lost': {
      const seats = patch(ev.seat, (x) => ({ played: x.played.map((c) => (c.card === ev.card ? { ...c, acted: true } : c)) })),
        own = s.acting?.seat === ev.seat && s.acting.card === ev.card;
      return { ...s, seats, acting: own ? null : s.acting, next: nextOf(seats, s.watch, s.acting) };
    }
    case 'gained':
      // Only a Martyr's comes on its own: dawn has given out the others.
      if (ev.why !== 'martyr') return s;
      return { ...s, seats: patch(ev.seat, (x) => ({ pebbles: x.pebbles + 1 })), me: ev.seat === you ? { ...s.me, pebbles: repebble(s.me.pebbles, g, undefined, ev.value) } : s.me };
    case 'dawn': {
      const { houses, awards, mastermind } = ev.result,
        seats = done(s.seats).map((x) => {
          const h = houses.find((q) => q.seat === x.seat),
            won = awards.filter((a) => a.seat === x.seat).length,
            master = mastermind === x.seat;
          return { ...x, open: true, house: h ? { house: h.house, rank: h.rank } : x.house, pebbles: x.pebbles + won, ...(master ? { hand: Math.max(0, x.hand - 1), played: [...x.played, { card: 'mastermind' as const, acted: true }] } : {}) };
        }),
        mine = awards.find((a) => a.seat === you);
      return {
        ...s, seats, watch: 5, acting: null, next: null,
        me: { house: seats.find((x) => x.seat === you)?.house ?? s.me.house, masked: false, hand: mastermind === you ? s.me.hand.filter((c) => c !== 'mastermind') : s.me.hand, pebbles: mine ? repebble(s.me.pebbles, g, undefined, mine.value) : s.me.pebbles },
      };
    }
    default:
      // peeked, looked, spared, over: something is seen, nothing moves
      return s;
  }
}

/** Houses only you know, from the events you were shown up to seq. A scroll you have seen is still known after it is moved: you see it go. */
export function knownHouses(log: EventJ[], seq: number, you: number): Map<number, House> {
  const known = new Map<number, House>();
  for (const e of log) {
    if (e.seq > seq) break;
    if (e.e === 'round') known.clear();
    else if (e.e === 'peeked' && e.seat === you) for (const h of e.houses ?? []) known.set(h.seat, { house: h.house, rank: h.rank });
    else if (e.e === 'looked' && e.seat === you && e.house) known.set(e.target, e.house);
    else if (e.e === 'swapped') {
      const [a, b] = e.targets,
        [x, y] = [known.get(a), known.get(b)];
      if (y) known.set(a, y);
      else known.delete(a);
      if (x) known.set(b, x);
      else known.delete(b);
    }
  }
  return known;
}
