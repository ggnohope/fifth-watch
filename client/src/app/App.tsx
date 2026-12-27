import { useEffect } from 'react';
import GameScreen from '../features/game/GameScreen';
import Home from '../features/home/Home';
import Lobby from '../features/lobby/Lobby';
import RulesPage from '../features/rules/RulesPage';
import { t, useLang } from '../shared/i18n';
import { hasSeat, roomFromUrl, useStore } from '../shared/net';
import { Notices } from './Notices';
import { useHash } from './useHash';

/** One page after the other: start, lobby, table. The server's last message decides which. */
function Page() {
  const { state, at, error } = useStore();
  const hash = useHash();
  if (state?.game) return <GameScreen key={state.room.code} state={{ ...state, game: state.game }} at={at} />;
  if (hash === '#rules') return <RulesPage target={state?.room.settings.target} players={state?.room.seats.length} />;
  if (state) return <Lobby state={state} />;
  const code = roomFromUrl();
  // A seat is waiting for us: say nothing until the server has sat us down or refused.
  if (code && hasSeat(code) && !error) return <main className="page-wait"><i className="spinner" /><p>{t('home.offline')}</p></main>;
  return <Home invited={code} />;
}

export default function App() {
  const lang = useLang();
  useEffect(() => { document.title = t('title'); }, [lang]);
  return <><Page /><Notices /></>;
}
