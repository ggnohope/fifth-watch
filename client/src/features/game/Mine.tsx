import { useState } from 'react';
import { CardFace, HouseFace, PebbleFace } from '../../shared/CardFace';
import { Dialog } from '../../shared/Dialog';
import { t } from '../../shared/i18n';
import type { CardId, GameJ } from '../../shared/types';
import { cardFx, cardName, scrollName } from '../../shared/words';

/** What is yours: scroll, unplayed cards, pebbles. A tap on a card tells what it does. */
export function Mine({ game, dealing }: { game: GameJ; dealing: boolean }) {
  const [card, setCard] = useState<CardId | null>(null);
  const { me } = game;
  // While a new round is being dealt, the old scroll and cards are already gone.
  const house = dealing ? null : me.house, hand = dealing ? [] : me.hand, open = !dealing && game.players[game.you].open;
  return (
    <section className="mine" aria-label={t('p.mine')}>
      <div className="mine-row">
        <figure className="mine-house"><HouseFace house={house} /><figcaption>{dealing ? '' : scrollName(house)}</figcaption></figure>
        {hand.map((id) => (
          <button key={id} type="button" className="mine-card" aria-label={t('p.card', { c: cardName(id), d: cardFx(id) })} title={cardFx(id)} onClick={() => setCard(id)}>
            <CardFace id={id} quiet /><span>{cardName(id)}</span>
          </button>
        ))}
        {!hand.length && !dealing && game.phase !== 'draft' && <p className="dim">{t('p.nocards')}</p>}
      </div>
      {!dealing && (me.masked || open) && <p className="mine-note">{t(me.masked ? 'p.masked' : 'p.openhouse')}</p>}
      <div className="mine-pebbles">
        <b>{t('p.honor')}</b>
        {me.pebbles.length ? <><span>{me.pebbles.map((p) => <PebbleFace key={p.id} value={p.value} />)}</span><em>{t('p.points', { n: me.total })}</em></> : <span className="dim">{t('p.nohonor')}</span>}
      </div>
      {card && <Dialog title={cardName(card)} onClose={() => setCard(null)} className="card-dialog"><CardFace id={card} quiet /><p>{cardFx(card)}</p></Dialog>}
    </section>
  );
}
