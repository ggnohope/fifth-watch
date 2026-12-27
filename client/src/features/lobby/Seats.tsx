import { t } from '../../shared/i18n';
import { Icon } from '../../shared/Icon';
import { addBot, kickPlayer, setBotLevel } from '../../shared/net';
import type { BotLevel, StateMsg } from '../../shared/types';

const MIN = 4, MAX = 11;
const LEVELS: BotLevel[] = ['easy', 'normal'];

/** Who sits at the table; the host adds and removes players here. */
export function Seats({ state: { you, room } }: { state: StateMsg }) {
  const host = you === room.host;
  // The table needs four, so that many seats are always drawn.
  const free = Math.max(0, MIN - room.seats.length);
  return (
    <section className="panel lobby-seats">
      <h2>{t('lobby.players')} <small>{room.seats.length}/{MAX}</small></h2>
      <ul>
        {room.seats.map((s, i) => {
          const tags = [i === you && t('lobby.you'), i === room.host && t('lobby.host'), s.bot && t('lobby.bot'), !s.online && t('lobby.away')].filter(Boolean);
          return (
            <li key={i} className={s.online ? undefined : 'away'}>
              <span className="lobby-number">{i + 1}</span>
              <span className="lobby-name"><b>{s.name}</b>{tags.length > 0 && <small>{tags.join(', ')}</small>}</span>
              {host && s.bot && (
                <select value={s.bot} aria-label={t('lobby.level', { p: s.name })} onChange={(e) => setBotLevel(i, e.target.value as BotLevel)}>
                  {LEVELS.map((l) => <option key={l} value={l}>{t(`lobby.${l}`)}</option>)}
                </select>
              )}
              {host && i !== you && <button type="button" className="btn-icon" aria-label={t('lobby.remove', { p: s.name })} title={t('lobby.remove', { p: s.name })} onClick={() => kickPlayer(i)}><Icon id="close" size={18} /></button>}
            </li>
          );
        })}
        {Array.from({ length: free }, (_, k) => <li key={`free${k}`} className="free"><span className="lobby-number">{room.seats.length + k + 1}</span><span className="lobby-name">{t('lobby.empty')}</span></li>)}
      </ul>
      {host && room.seats.length < MAX && <button type="button" className="btn ghost" onClick={() => addBot()}>{t('lobby.addBot')}</button>}
    </section>
  );
}
