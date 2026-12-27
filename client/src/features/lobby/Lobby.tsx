import { useState } from 'react';
import { CardBack, CardFace, HouseFace, PebbleFace } from '../../shared/CardFace';
import { t } from '../../shared/i18n';
import { Icon } from '../../shared/Icon';
import { leaveRoom, startGame } from '../../shared/net';
import { PrefsDialog } from '../../shared/PrefsDialog';
import type { StateMsg } from '../../shared/types';
import { Deck } from '../rules/Deck';
import court from './img/court.webp';
import { GameSettings } from './GameSettings';
import { Seats } from './Seats';
import './lobby.css';

const MIN = 4;

/** Shares the link where the device has a share sheet (phones), otherwise copies it. */
function Invite({ code }: { code: string }) {
  const [copied, setCopied] = useState(false);
  const url = `${location.origin}${location.pathname}?room=${code}`;
  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      // No clipboard on plain http: select the link so it can be copied by hand.
      const box = document.getElementById('invite-link') as HTMLInputElement;
      box.select();
      if (!document.execCommand('copy')) return;
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  }
  return (
    <div className="lobby-invite">
      <input id="invite-link" readOnly value={url} aria-label={t('lobby.link')} onFocus={(e) => e.target.select()} />
      <button type="button" className="btn" onClick={copy}><Icon id={copied ? 'check' : 'copy'} /><span aria-live="polite">{t(copied ? 'lobby.copied' : 'lobby.copy')}</span></button>
    </div>
  );
}

const STEPS = [
  <HouseFace key="1" house={{ house: 'viper', rank: 1 }} quiet />,
  <CardFace key="2" id="shade2" quiet />,
  <CardBack key="3" quiet />,
  <PebbleFace key="4" value={3} quiet />,
];

/** The table before the game: who plays, by which settings, and the way in for friends. */
export default function Lobby({ state }: { state: StateMsg }) {
  const [prefs, setPrefs] = useState(false);
  const { you, room } = state;
  const host = you === room.host, lacks = Math.max(0, MIN - room.seats.length);
  return (
    <main className="lobby">
      <img className="lobby-picture" src={court} alt="" />
      <header className="lobby-head">
        <div><p>{t('lobby.room')}</p><h1>{room.code}</h1></div>
        <Invite code={room.code} />
        <nav>
          <a className="btn-icon" href="#rules" aria-label={t('home.rules')} title={t('home.rules')}><Icon id="book" /></a>
          <button type="button" className="btn-icon" aria-label={t('ui.settings')} title={t('ui.settings')} onClick={() => setPrefs(true)}><Icon id="sliders" /></button>
          <button type="button" className="btn-icon" aria-label={t('lobby.leave')} title={t('lobby.leave')} onClick={leaveRoom}><Icon id="door" /></button>
        </nav>
      </header>
      <div className="lobby-cols">
        <Seats state={state} />
        <div className="lobby-side">
          <GameSettings settings={room.settings} host={host} players={room.seats.length} />
          <div className="lobby-start">
            {host && <button type="button" className="btn big" disabled={lacks > 0} onClick={startGame}>{t('lobby.start')}</button>}
            <p role="status">{lacks > 0 ? t('lobby.need', { n: lacks }) : !host && t('lobby.wait')}</p>
          </div>
        </div>
      </div>
      <section className="panel lobby-how">
        <h2>{t('lobby.how')}</h2>
        <ol>{STEPS.map((picture, k) => <li key={k}><span className="lobby-how-picture">{picture}</span><span><b>{t(`lobby.how.${k + 1}`)}</b>{t(`lobby.how.${k + 1}.d`)}</span></li>)}</ol>
      </section>
      <section className="panel lobby-deck">
        <h2>{t('deck.title')}</h2>
        <Deck players={Math.max(MIN, room.seats.length)} houses={false} />
      </section>
      {prefs && <PrefsDialog onClose={() => setPrefs(false)} />}
    </main>
  );
}
