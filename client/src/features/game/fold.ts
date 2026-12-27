import type { EventJ, PlayerJ } from '../../shared/types';

/**
 * What the table looks like part of the way through the news: the players as they were last shown, with some
 * events applied. The server only sends the final state, and showing that at once would give away who dies.
 */
export function foldPlayers(players: PlayerJ[], events: EventJ[]): PlayerJ[] {
  return events.reduce(step, players);
}

function step(players: PlayerJ[], ev: EventJ): PlayerJ[] {
  const change = (seat: number, f: (p: PlayerJ) => Partial<PlayerJ>) => players.map((p) => (p.seat === seat ? { ...p, ...f(p) } : p));
  switch (ev.e) {
    case 'round':
      return players.map((p) => ({ ...p, alive: true, hand: 0, played: [], open: false, house: null }));
    case 'kept':
      return change(ev.seat, (p) => ({ hand: p.hand + 1 }));
    case 'played':
      return players.map((p) => {
        const mine = ev.plays.filter((x) => x.seat === p.seat);
        return mine.length ? { ...p, hand: p.hand - mine.length, played: [...p.played, ...mine.map((x) => ({ card: x.card, acted: false }))] } : p;
      });
    case 'turn':
      // The card before it has done its work.
      return players.map((p) => ({ ...p, played: p.played.map((c) => (!c.acted && isBefore(c.card, ev.card) ? { ...c, acted: true } : c)) }));
    case 'dug':
      return change(ev.seat, (p) => (ev.now ? { played: [...p.played, { card: ev.now, acted: false }] } : { hand: p.hand + 1 }));
    case 'opened':
      return change(ev.seat, () => ({ open: true, house: { house: ev.house, rank: ev.rank } }));
    case 'answered':
      return change(ev.seat, (p) => ({ hand: p.hand - 1, played: [...p.played, { card: ev.card, acted: true }] }));
    case 'lost':
      return change(ev.seat, (p) => ({ played: p.played.map((c) => (c.card === ev.card ? { ...c, acted: true } : c)) }));
    case 'killed':
      return change(ev.seat, () => ({ alive: false }));
    case 'stole':
      return players.map((p) => (p.seat === ev.seat ? { ...p, pebbles: p.pebbles + 1 } : p.seat === ev.target ? { ...p, pebbles: p.pebbles - 1 } : p));
    case 'gained':
      return change(ev.seat, (p) => ({ pebbles: p.pebbles + 1 }));
    case 'dawn':
      return players.map((p) => {
        const h = ev.result.houses.find((x) => x.seat === p.seat);
        return h ? { ...p, open: true, house: { house: h.house, rank: h.rank } } : p;
      });
    default:
      return players;
  }
}

/** Whether a card acts before another one of the same watch. */
const isBefore = (a: string, b: string) => a.slice(0, -1) === b.slice(0, -1) && a < b;
