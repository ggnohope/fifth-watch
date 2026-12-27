import { t } from '../../shared/i18n';
import type { GameJ, KnownJ } from '../../shared/types';
import { capital, cardName } from '../../shared/words';
import { HouseTag } from './HouseTag';
import { movedTo } from './known';

/** What only you know in this round. The server keeps this list, so it survives a reload. */
export function Notes({ game, names }: { game: GameJ; names: string[] }) {
  const who = (seat: number) => (seat === game.you ? t('You') : names[seat]);
  const moved = (k: KnownJ) => { const to = movedTo(k, game); return to == null ? '' : `. ${t('p.note.old', { p: to === game.you ? t('you') : names[to] })}`; };
  return (
    <section className="notes" aria-label={t('p.notes')}>
      <p className="dim">{t(game.known.length ? 'p.notes.d' : 'p.notes.empty')}</p>
      <ul>
        {game.known.map((k, i) => (
          <li key={i}>
            <span className="note-what"><b>{who(k.seat)}</b>{k.house && <HouseTag house={k.house} secret />}</span>
            {k.card && <span>{capital(t('p.note.card', { p: who(k.seat), c: cardName(k.card) }))}</span>}
            <small>{t('p.note.by', { w: t(`watch.${k.watch}`), c: cardName(k.by) })}{moved(k)}</small>
          </li>
        ))}
      </ul>
    </section>
  );
}
