import { Dialog } from '../../shared/Dialog';
import { t } from '../../shared/i18n';
import { CardList } from './CardList';
import { Deck } from './Deck';
import './rules.css';

/** What one needs in the middle of a game: the goal, the round, every card. */
export function QuickRules({ target, players, onClose }: { target: number; players: number; onClose: () => void }) {
  return (
    <Dialog title={t('rules.quick')} onClose={onClose} className="wide">
      <div className="rules-text">
        <p>{t('rules.goal.d', { n: target })}</p>
        <h3>{t('rules.round')}</h3>
        <ol>{[1, 2, 3, 4, 5].map((k) => <li key={k}>{t(`rules.round.${k}`)}</li>)}</ol>
        <h3>{t('rules.dawn')}</h3>
        {[1, 2, 3].map((k) => <p key={k}>{t(`rules.dawn.${k}`)}</p>)}
        <h3>{t('deck.title')}</h3>
        <Deck players={players} />
        <h3>{t('rules.cards')}</h3>
        <p>{t('rules.cards.d')}</p>
        <CardList />
      </div>
    </Dialog>
  );
}
