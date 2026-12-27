import { has, t } from '../../shared/i18n';
import type { CardId, EventJ, HouseId } from '../../shared/types';
import { ROLES } from '../../shared/types';
import { cardParts } from '../../shared/glyphs';
import { capital, cardName, houseName, listOf } from '../../shared/words';

/** One thing that happened, in words. secret: the part only this player was told. */
export interface EventText { text: string; secret: string[]; house?: { house: HouseId; rank: number }; card?: CardId }

/** A sentence can be different when it is about you: `key.you` when you act, `key.me` when it is done to you. */
function pick(key: string, actor: number, target: number | null, you: number) {
  const own = actor === you ? `${key}.you` : target === you ? `${key}.me` : key;
  return has(own) ? own : key;
}

const watchRole = (watch: number) => t(`roles.${ROLES[watch]}`);
export const watchName = (watch: number) => t('ev.watch', { w: t(`watch.${watch}`), r: watchRole(watch) });

export function eventText(ev: EventJ, names: string[], you: number): EventText {
  const who = (seat: number) => (seat === you ? t('you') : names[seat]);
  /** A sentence with an actor {p} and perhaps somebody it is done to {t}. */
  const say = (key: string, actor: number, target: number | null = null, more: Record<string, string | number> = {}) =>
    t(pick(key, actor, target, you), { p: who(actor), ...(target == null ? {} : { t: who(target) }), ...more });
  const line = (text: string, ...secret: (string | 0 | false | undefined)[]): EventText => ({ text: capital(text), secret: (secret.filter(Boolean) as string[]).map(capital) });

  switch (ev.e) {
    case 'round': return line(t('ev.round', { n: ev.round }));
    case 'dealt': case 'passed': case 'discarded': case 'dawn': return line(t(`ev.${ev.e}`));
    case 'kept': return line('');
    case 'watch': return line(watchName(ev.watch));
    case 'played': return line(playedText(ev.plays, who, you));
    case 'turn': return line(say('ev.turn', ev.seat, null, { c: cardName(ev.card) }));
    case 'peeked': {
      const house = ev.houses?.[0];
      const text = say(ev.card ? 'ev.peeked.both' : 'ev.peeked', ev.seat, ev.targets.length === 1 ? ev.targets[0] : null, { t: listOf(ev.targets.map(who)) });
      return {
        ...line(text, ...(ev.houses ?? []).map((h) => t('ev.peeked.house', { t: who(h.seat), h: houseName(h) })), ev.card && t('ev.peeked.card', { t: who(ev.targets[0]), c: cardName(ev.card) })),
        house, card: ev.card,
      };
    }
    case 'swapped': return line(say('ev.swapped', ev.seat, null, { a: who(ev.targets[0]), b: who(ev.targets[1]) }));
    case 'dug':
      if (ev.now) return line(say('ev.dug.now', ev.seat, null, { c: cardName(ev.now) }));
      return { ...line(say('ev.dug', ev.seat), ev.card && t('ev.dug.card', { c: cardName(ev.card) })), card: ev.card };
    case 'opened': return line(say('ev.opened', ev.seat, null, { h: houseName(ev) }));
    case 'looked':
      return {
        ...line(say(`ev.looked.${ev.what}`, ev.seat, ev.target), ev.house && t('ev.peeked.house', { t: who(ev.target), h: houseName(ev.house) }), ev.value && t('ev.looked.value', { n: ev.value })),
        house: ev.house,
      };
    case 'traded': return line(say(ev.done ? 'ev.traded' : 'ev.traded.no', ev.seat, ev.target), ev.got && ev.gave && t('ev.traded.got', { a: ev.got, b: ev.gave }));
    case 'stole': return line(say('ev.stole', ev.seat, ev.target), ev.value && t('ev.stole.value', { n: ev.value }));
    case 'spared': return line(say('ev.spared', ev.seat, ev.target));
    case 'answered': return line(say('ev.answered', ev.seat, null, { c: cardName(ev.card) }));
    // Here {p} is the one who dies and {b} the one who did it.
    case 'killed': return line(t(pick(`ev.killed.${ev.how}`, ev.by, ev.seat, you), { p: who(ev.seat), b: who(ev.by) }));
    case 'gained': return line(say('ev.gained', ev.seat), ev.value && t('ev.gained.value', { n: ev.value }));
    case 'lost': return line(say('ev.lost', ev.seat, null, { c: cardName(ev.card) }));
    case 'over': return line(t('ev.over', { p: listOf(ev.winners.map(who)) }));
  }
}

/** One or two cards get a sentence each; more are listed by number, which is also the order they act in. */
function playedText(plays: { seat: number; card: CardId }[], who: (seat: number) => string, you: number): string {
  if (!plays.length) return t('ev.silent');
  if (plays.length <= 2) return plays.map((x) => capital(t(pick('ev.played.one', x.seat, null, you), { p: who(x.seat), c: cardName(x.card) }))).join('. ');
  const kinds = plays.map((x) => cardParts(x.card));
  const list = plays.map((x, k) => { const p = kinds[k]; return 'role' in p ? `${who(x.seat)} ${p.n}` : who(x.seat); });
  const first = kinds[0];
  return t('ev.played.many', { r: 'role' in first ? t(`roles.${first.role}`) : '', list: list.join(', ') });
}
