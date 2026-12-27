import type { CSSProperties } from 'react';
import { CardFace, HouseFace } from '../../shared/CardFace';
import { t } from '../../shared/i18n';
import type { GameJ } from '../../shared/types';

/** What is yours, as small as it can be read: always in sight on a phone. A tap opens it in full. */
export function Hand({ game, dealing, open, onOpen }: { game: GameJ; dealing: boolean; open: boolean; onOpen: () => void }) {
  const { me } = game, hand = dealing ? [] : me.hand;
  const pictures = [<HouseFace key="house" house={dealing ? null : me.house} quiet />, ...hand.map((id) => <CardFace key={id} id={id} quiet />)];
  return (
    <button type="button" className="hand" aria-expanded={open} aria-label={`${t('p.mine')}. ${t('p.points', { n: me.total })}`} onClick={onOpen}>
      {/* --k: how far from the middle, for the fan they make on a phone held sideways. */}
      <span className="hand-cards">{pictures.map((x, k) => <span key={x.key} style={{ '--k': k - (pictures.length - 1) / 2 } as CSSProperties}>{x}</span>)}</span>
      <span className="hand-words"><b>{t('p.points', { n: me.total })}</b><small>{t('p.mine')}</small></span>
    </button>
  );
}
