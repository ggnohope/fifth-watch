import { PebbleFace } from '../../shared/CardFace';
import { cardParts, Glyph } from '../../shared/glyphs';
import { t } from '../../shared/i18n';
import type { CardId } from '../../shared/types';
import { cardKind, cardName } from '../../shared/words';
import { BAG, DECK_SIZE, KINDS } from './cards';
import './deck.css';

/** What you know about a card this round, strongest first: it is yours, lies open, somebody holds it, or it went through your hands. */
export interface Seen { how: 'mine' | 'open' | 'held' | 'passed'; who?: string }
const HOWS = ['mine', 'open', 'held', 'passed'] as const;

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
 * All 33 cards at a glance: how many there are of each kind, and in a game what you already know about each. Below
 * them the other pieces, counted. houses: also the scrolls this many players make.
 */
export function Deck({ players, seen, houses = true }: { players: number; seen?: Map<CardId, Seen>; houses?: boolean }) {
  const each = players >> 1, scrolls = ([['moth', each], ['viper', each], ['stray', players % 2]] as const).filter(([, n]) => n > 0);
  return (
    <div className="deck">
      {seen ? <ul className="deck-legend">{HOWS.map((h) => <li key={h}><i className={`is-${h}`} aria-hidden="true" />{t(`deck.legend.${h}`)}</li>)}</ul> : <p>{t('deck.dealt', { d: 3 * players, n: DECK_SIZE })}</p>}
      <ul className="deck-kinds">
        {KINDS.map(({ id, cards }) => (
          <li key={id}>
            <p>{id === 'special' ? <b>{t('deck.specials')}</b> : <><Glyph id={id} size={20} /><b>{t(`role.${id}`)}</b></>}<span>{t('deck.count', { n: cards.length })}</span></p>
            <ul className="deck-cards">{cards.map((c) => <CardChip key={c} id={c} seen={seen?.get(c)} />)}</ul>
          </li>
        ))}
      </ul>
      <div className="deck-more">
        {houses && <ul>{scrolls.map(([h, n]) => <li key={h} className={h} title={t(`house.${h}`)}><Glyph id={h} size={24} label={t(`house.${h}`)} />×{n}</li>)}</ul>}
        <ul title={t('deck.bag')}>{BAG.map((b) => <li key={b.value}><PebbleFace value={b.value} />×{b.count}</li>)}</ul>
      </div>
    </div>
  );
}
