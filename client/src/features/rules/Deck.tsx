import { PebbleFace } from '../../shared/CardFace';
import { cardParts, Glyph } from '../../shared/glyphs';
import { getLang, t } from '../../shared/i18n';
import type { CardId } from '../../shared/types';
import { cardKind, cardName } from '../../shared/words';
import { BAG, dealFor, DECK_SIZE, KINDS } from './cards';
import './deck.css';

/** What you know about a card this round, strongest first: it is yours, lies open, somebody holds it, or it went through your hands. */
export interface Seen { how: 'mine' | 'open' | 'held' | 'passed'; who?: string }
const HOWS = ['mine', 'open', 'held', 'passed'] as const;

const decimal = (x: number) => x.toLocaleString(getLang(), { maximumFractionDigits: 1 });

function CardChip({ id, seen }: { id: CardId; seen?: Seen }) {
  const p = cardParts(id), special = 'special' in p;
  // The six Maskers each do something else, so their number alone says too little.
  const known = seen && t(`deck.${seen.how}`, { p: seen.who ?? '' }), name = `${cardName(id)}${known ? `: ${known}` : ''}`;
  return (
    <li className={`${special ? 'special ' : ''}${seen ? `is-${seen.how}` : ''}`} title={name}>
      <span aria-hidden="true">{special ? <><Glyph id={p.special} size={15} />{cardKind(id)}</> : p.n}</span>
      <span className="sr-only">{name}</span>
    </li>
  );
}

/**
 * All 33 cards at a glance: how many there are of each kind, how likely one is dealt, and in a game what you already
 * know about each. houses: also which scrolls this many players make.
 */
export function Deck({ players, seen, houses = true }: { players: number; seen?: Map<CardId, Seen>; houses?: boolean }) {
  const { dealt, held, middle, away, chance } = dealFor(players), each = players >> 1;
  const dealtText = t(away ? 'deck.dealt' : 'deck.dealt.all', { n: players, d: dealt, h: held, m: middle, r: away });
  const words = <p>{t('deck.d', { n: DECK_SIZE })} {dealtText} {away > 0 && t('deck.chance', { x: decimal(6 * chance), p: Math.round(100 * chance) })}</p>;
  return (
    <div className="deck">
      {seen ? <ul className="deck-legend">{HOWS.map((h) => <li key={h}><i className={`is-${h}`} aria-hidden="true" />{t(`deck.legend.${h}`)}</li>)}</ul> : words}
      <ul className="deck-kinds">
        {KINDS.map(({ id, cards }) => (
          <li key={id}>
            <p>{id === 'special' ? <b>{t('deck.specials')}</b> : <><Glyph id={id} size={20} /><b>{t(`role.${id}`)}</b></>}<span>{t('deck.count', { n: cards.length })}</span></p>
            <ul className="deck-cards">{cards.map((c) => <CardChip key={c} id={c} seen={seen?.get(c)} />)}</ul>
          </li>
        ))}
      </ul>
      {seen && words}
      <div className="deck-more">
        {houses && <p><span className="deck-houses" aria-hidden="true"><Glyph id="moth" size={22} /><Glyph id="viper" size={22} />{players % 2 === 1 && <Glyph id="stray" size={22} />}</span>{t(players % 2 ? 'deck.houses.stray' : 'deck.houses', { n: each })}</p>}
        <p><span className="deck-bag">{BAG.map((b) => <span key={b.value}><PebbleFace value={b.value} quiet /><i>×{b.count}</i></span>)}</span>{t('deck.bag')}</p>
      </div>
    </div>
  );
}
