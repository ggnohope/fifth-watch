import { useState } from 'react';
import { HouseFace } from '../../shared/CardFace';
import { Choice } from '../../shared/Choice';
import { t } from '../../shared/i18n';
import type { HouseId } from '../../shared/types';
import { CardList } from './CardList';
import { Deck } from './Deck';
import './rules.css';

const HOUSES: HouseId[] = ['moth', 'viper', 'stray'], COUNTS = [4, 5, 6, 7, 8, 9, 10, 11];

/** All the rules on one page, readable before anybody has a room. */
export default function RulesPage({ target = 10, players = 6 }: { target?: number; players?: number }) {
  const [count, setCount] = useState(Math.max(COUNTS[0], players));
  return (
    <main className="rules-page">
      <p><a className="link" href="#">{t('rules.back')}</a></p>
      <h1>{t('rules.title')}</h1>
      <div className="rules-text">
        <h2>{t('rules.goal')}</h2>
        <p>{t('rules.goal.d', { n: target })}</p>
        <h2>{t('rules.houses')}</h2>
        <div className="rules-houses">
          <div>{HOUSES.map((h) => <HouseFace key={h} house={{ house: h, rank: 1 }} />)}</div>
          <p>{t('rules.houses.d')}</p>
        </div>
        <h2>{t('rules.round')}</h2>
        <ol>{[1, 2, 3, 4, 5].map((k) => <li key={k}>{t(`rules.round.${k}`)}</li>)}</ol>
        <h2>{t('deck.title')}</h2>
        <Choice label={t('deck.players')} value={count} options={COUNTS.map((n) => ({ value: n, text: n }))} onChange={setCount} />
        <Deck players={count} />
        <h2>{t('rules.cards')}</h2>
        <p>{t('rules.cards.d')}</p>
        <CardList />
        <h2>{t('rules.dawn')}</h2>
        {[1, 2, 3, 4].map((k) => <p key={k}>{t(`rules.dawn.${k}`, { n: target })}</p>)}
        <h2>{t('rules.dead')}</h2>
        {[1, 2].map((k) => <p key={k}>{t(`rules.dead.${k}`)}</p>)}
        <h2>{t('rules.talk')}</h2>
        <p>{t('rules.talk.d')}</p>
      </div>
      <p><a className="link" href="#">{t('rules.back')}</a></p>
    </main>
  );
}
