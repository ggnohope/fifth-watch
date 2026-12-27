import { CardFace } from '../../shared/CardFace';
import { t } from '../../shared/i18n';
import { ROLES, type CardId } from '../../shared/types';
import { MASKER_CARDS, SPECIALS } from './cards';
import { cardFx, cardKind } from '../../shared/words';

function CardRow({ id, when }: { id: CardId; when?: string }) {
  return (
    <li>
      <CardFace id={id} quiet />
      <span><b>{cardKind(id)}</b>{when && <small>{when}</small>}{cardFx(id)}</span>
    </li>
  );
}

/** Every kind of ninja card with its picture, how many there are and what it does, in the order of the night. */
export function CardList() {
  const watchOf = (k: number) => t('rules.watch.when', { w: t(`watch.${k}`) });
  return (
    <>
      <ul className="rules-cards">
        {ROLES.map((r, k) => r !== 'masker' && <CardRow key={r} id={`${r}${k + 1 as 1 | 2 | 4 | 5}`} when={`${watchOf(k)}, ${t('deck.six')}`} />)}
      </ul>
      <h3>{t('rules.maskers')} <small>{watchOf(2)}</small></h3>
      <ul className="rules-cards">{MASKER_CARDS.map((id, k) => <CardRow key={id} id={id} when={t('deck.one.number', { n: k + 1 })} />)}</ul>
      <h3>{t('rules.specials')}</h3>
      <ul className="rules-cards">{SPECIALS.map((id) => <CardRow key={id} id={id} when={t('deck.one')} />)}</ul>
    </>
  );
}
