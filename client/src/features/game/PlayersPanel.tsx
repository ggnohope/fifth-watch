import { useState } from 'react';
import { PebbleFace } from '../../shared/CardFace';
import { cardGlyph, cardParts, Glyph } from '../../shared/glyphs';
import { t } from '../../shared/i18n';
import type { GameJ, HouseId, PlayerJ, SeatJ } from '../../shared/types';
import { cardName } from '../../shared/words';
import { knownHouses } from '../../table3d/state';
import { HouseTag } from './HouseTag';
import type { Marks } from './marks';
import { isClose, pointsOpen } from './points';

const GUESSES: (HouseId | null)[] = [null, 'moth', 'viper', 'stray'];

interface Props { game: GameJ; /** The last event the table has shown. */ seq: number; players: PlayerJ[]; seats: SeatJ[]; acting: number | null; next: number | null; waiting: number[]; marks: Marks; setMark: (seat: number, h: HouseId | null) => void }

/** Everybody at the table, clockwise from you: alive or not, Honor, what lies open, and your own guess. */
export function PlayersPanel({ game, seq, players, seats, acting, next, waiting, marks, setMark }: Props) {
  /** Whose guess is being changed. */
  const [guessing, setGuessing] = useState<number | null>(null);
  const known = knownHouses(game.log, seq, game.you), open = pointsOpen(players);
  const n = players.length, order = Array.from({ length: n }, (_, k) => players[(game.you - k + n) % n]);
  return (
    <section className="players" aria-label={t('p.players')}>
      <ul>
        {order.map((p) => {
          const total = p.total ?? 0, close = open && isClose(p, game.target);
          const s = seats[p.seat], you = p.seat === game.you, secret = you ? undefined : known.get(p.seat), mark = marks[p.seat];
          const state = acting === p.seat ? 'turn' : next === p.seat ? 'next' : waiting.includes(p.seat) ? 'thinking' : '';
          return (
            <li key={p.seat} className={`${p.alive ? 'alive' : 'dead'} ${state} ${s.online ? '' : 'away'}`}>
              <div className="player">
                <span className="lamp" role="img" aria-label={t(p.alive ? 'p.alive' : 'p.dead')} />
                <span className="player-name">
                  <b>{you ? t('You') : s.name}</b>
                  {(state || !s.online || p.played.length > 0) && <span className="player-more">{p.played.map((c) => <span key={c.card} className={`mini${c.acted ? ' acted' : ''}`} role="img" aria-label={cardName(c.card)} title={cardName(c.card)}><Glyph id={cardGlyph(c.card)} size={15} />{'role' in cardParts(c.card) && c.card.slice(-1)}</span>)}{(state || !s.online) && <small>{t(!state ? 'lobby.away' : state === 'next' ? 'p.next' : 'p.waiting')}</small>}</span>}
                </span>
                {open && <span className="player-points" title={close ? t('p.close') : undefined}>{t('p.points', { n: total })}</span>}
                {/* On a big screen they are counted on the table. */}
                <span className="player-pebbles" role="img" aria-label={t('p.pebbles', { n: p.pebbles })}>{Array.from({ length: p.pebbles }, (_, k) => <PebbleFace key={k} quiet />)}</span>
                {p.open && p.house ? <HouseTag house={p.house} short /> : secret ? <HouseTag house={secret} secret short /> : you ? <span className="guess" /> : (
                  <button type="button" className={`guess ${mark ?? ''}`} aria-expanded={guessing === p.seat} aria-label={`${t('p.mark', { p: s.name })}: ${mark ? t(`house.${mark}`) : t('p.mark.none')}`} title={t('p.mark', { p: s.name })} onClick={() => setGuessing(guessing === p.seat ? null : p.seat)}>
                    {mark ? <Glyph id={mark} size={20} /> : '?'}
                  </button>
                )}
              </div>
              {/* How far on the way to victory. */}
              {open && <span className={`player-way${close ? ' close' : ''}`} aria-hidden="true"><i style={{ width: `${Math.min(100, (100 * total) / game.target)}%` }} /></span>}
              {guessing === p.seat && (
                <div className="guesses" role="group" aria-label={t('p.mark', { p: s.name })}>
                  {GUESSES.map((h) => (
                    <button key={h ?? 'none'} type="button" className={h ?? ''} aria-pressed={(mark ?? null) === h} onClick={() => { setMark(p.seat, h); setGuessing(null); }}>
                      {h ? <Glyph id={h} size={20} /> : '?'}<span>{h ? t(`house.${h}`) : t('p.mark.none')}</span>
                    </button>
                  ))}
                </div>
              )}
            </li>
          );
        })}
      </ul>
      <p className="dim">{t('p.marks')}</p>
    </section>
  );
}
