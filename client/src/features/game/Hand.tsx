import { CardFace, HouseFace } from '../../shared/CardFace';
import { t } from '../../shared/i18n';
import type { GameJ } from '../../shared/types';

/** What is yours, as small as it can be read: always in sight on a phone. A tap opens it in full. */
export function Hand({ game, dealing, open, onOpen }: { game: GameJ; dealing: boolean; open: boolean; onOpen: () => void }) {
  const { me } = game, hand = dealing ? [] : me.hand;
  return (
    <button type="button" className="hand" aria-expanded={open} aria-label={`${t('p.mine')}. ${t('p.points', { n: me.total })}`} onClick={onOpen}>
      <span className="hand-cards"><HouseFace house={dealing ? null : me.house} quiet />{hand.map((id) => <CardFace key={id} id={id} quiet />)}</span>
      <span className="hand-words"><b>{t('p.points', { n: me.total })}</b><small>{t('p.mine')}</small></span>
    </button>
  );
}
