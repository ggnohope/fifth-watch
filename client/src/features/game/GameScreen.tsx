import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { t } from '../../shared/i18n';
import { act, useStore } from '../../shared/net';
import { speedOf, usePrefs } from '../../shared/prefs';
import { sfx } from '../../shared/sound';
import type { GameJ, StateMsg } from '../../shared/types';
import { useLayout } from '../../shared/useLayout';
import { Deck } from '../rules/Deck';
import { ActionSheet } from './actions/ActionSheet';
import type { Send } from './actions/Sheet';
import { momentAt } from './beats';
import { Chat, ChatPeek, useUnread } from './Chat';
import type { Deadline } from './Countdown';
import { Dawn } from './Dawn';
import { Hud } from './Hud';
import { Log } from './Log';
import { useMarks } from './marks';
import { Mine } from './Mine';
import { Notes } from './Notes';
import { PlayersPanel } from './PlayersPanel';
import type { Inset } from './table';
import { TableSlot } from './TableSlot';
import { Tabs, type Tab } from './Tabs';
import { TopBar } from './TopBar';
import { usePlayback } from './usePlayback';
import { useSeenCards } from './useSeenCards';
import { useHeight } from './useHeight';
import { useSounds } from './useSounds';
import './game.css';

type DockTab = 'table' | 'mine' | 'players' | 'chat' | 'log';
type SideTab = 'chat' | 'log' | 'notes' | 'deck';

/** An answer that got lost on the way may be given again after this. */
const RETRY_MS = 3000;
/** From this width on, the talk at the right edge starts open and still leaves room for a low sheet. */
const ROOMY = '(min-width: 1400px)';

/** The game: the table fills the picture, everything to read or press floats at its edges (or below it on phones). */
export default function GameScreen({ state, at }: { state: StateMsg & { game: GameJ }; at: number }) {
  const { game, room, chat } = state, you = game.you;
  const layout = useLayout(), prefs = usePrefs(), speed = speedOf(prefs.speed), { error } = useStore();
  const nameList = room.seats.map((s) => s.name).join('\n');
  const names = useMemo(() => nameList.split('\n'), [nameList]);
  const play = usePlayback(game);
  useSounds(play, game, speed);
  const [marks, setMark] = useMarks(room.code, game.round);

  // One question has one key: a new one clears what was picked for the last.
  const task = play.busy ? null : game.task, taskKey = task ? `${game.round} ${game.watch} ${JSON.stringify(task)}` : '';
  const [picked, setPicked] = useState<{ key: string; seats: number[] }>({ key: '', seats: [] });
  const [sent, setSent] = useState('');
  const chosen = picked.key === taskKey ? picked.seats : [];
  const asking = !!task && sent !== taskKey;
  useEffect(() => {
    if (!sent) return;
    const id = setTimeout(() => setSent(''), RETRY_MS);
    return () => clearTimeout(id);
  }, [sent]);
  useEffect(() => setSent(''), [error?.id]);

  const send: Send = (a) => { setSent(taskKey); act(a); };
  const pick = (seat: number) => {
    if (task?.type !== 'target') return;
    sfx('clack');
    // Pressing a third name replaces the older of the two.
    setPicked({ key: taskKey, seats: chosen.includes(seat) ? chosen.filter((s) => s !== seat) : [...chosen, seat].slice(-task.count) });
  };

  const left = room.left, limit = game.phase === 'dawn' ? 40 : room.settings.timer;
  const deadline = useMemo<Deadline | null>(() => (left == null || !limit ? null : { ends: at + left, total: limit * 1000 }), [left, at, limit]);

  const dawn = !play.busy && !!game.result && (game.phase === 'dawn' || game.phase === 'over');
  let prompt: ReactNode = null;
  if (dawn) prompt = <Dawn key="dawn" game={game} names={names} deadline={deadline} host={you === room.host} send={send} />;
  else if (task && asking) prompt = <ActionSheet key={taskKey} task={task} game={game} names={names} deadline={deadline} send={send} chosen={chosen} onPick={pick} marks={marks} />;
  else if (!play.busy && game.players[you].alive && (game.phase === 'draft' || game.stage === 'choose')) prompt = <p className="sent" role="status">{t('do.sent')}</p>;

  const mine = <Mine game={play.shown} dealing={play.shown.round !== game.round} />;
  const idle = !play.busy;
  const players = (
    <PlayersPanel
      game={game} seq={play.seq} players={play.players} seats={room.seats} marks={marks} setMark={setMark}
      acting={idle ? game.acting?.seat ?? null : play.now?.e === 'turn' ? play.now.seat : null} next={idle ? game.queue[0]?.seat ?? null : null} waiting={idle && game.phase !== 'dawn' ? game.waiting : []}
    />
  );
  const log = <Log game={game} names={names} seq={play.seq} />;
  const notes = <Notes game={play.shown} names={names} />;
  // Counted from what the table has shown, or the list would tell the news before it is played.
  const seen = useSeenCards(room.code, play.shown, names);
  const deck = <section className="deck-panel" aria-label={t('deck.title')}><h2>{t('deck.title')}</h2><Deck players={names.length} seen={seen} /></section>;
  const talk = <Chat chat={chat} names={names} you={you} />;

  // ---- wide screens: a side panel that can be folded away
  const [side, setSide] = useState<SideTab | null>(() => (matchMedia(ROOMY).matches ? 'chat' : null));
  // ---- phones: one dock with everything
  const [dock, setDock] = useState<DockTab>('table');
  const promptKind = dawn ? `dawn${game.round}` : taskKey;
  useEffect(() => {
    // A new question comes to the front, unless a message is being written: then only a dot tells.
    if (promptKind && !(document.activeElement instanceof HTMLInputElement)) setDock('table');
  }, [promptKind]);
  const dockBody = useRef<HTMLDivElement>(null);
  // How far one tab was scrolled says nothing about the next.
  useEffect(() => { if (dockBody.current) dockBody.current.scrollTop = 0; }, [dock, promptKind]);
  const unread = useUnread(chat, you, layout === 'desk' ? side === 'chat' : dock === 'chat');

  const sheetBox = useRef<HTMLDivElement>(null), sheetHeight = useHeight(sheetBox, layout);
  const inset = useMemo<Inset>(() => (layout === 'desk'
    ? { top: 116, left: 296, right: side ? 340 : 76, bottom: sheetHeight ? sheetHeight + 28 : 24 }
    : { top: layout === 'tall' ? 146 : 92, left: 0, right: 0, bottom: 10 }), [layout, side, sheetHeight]);

  const sideTabs: Tab<SideTab>[] = [
    { id: 'chat', icon: 'chat', label: t('p.chat'), badge: unread },
    { id: 'log', icon: 'log', label: t('p.log') },
    { id: 'notes', icon: 'eye', label: t('p.notes'), badge: side !== 'notes' && play.shown.known.length },
    { id: 'deck', icon: 'cards', label: t('deck.title') },
  ];
  const dockTabs: Tab<DockTab>[] = [
    { id: 'table', icon: 'table', label: t('p.table'), badge: dock !== 'table' && !!promptKind && (asking || dawn) },
    { id: 'mine', icon: 'hand', label: t('p.mine') },
    { id: 'players', icon: 'people', label: t('p.players') },
    { id: 'chat', icon: 'chat', label: t('p.chat'), badge: unread },
    { id: 'log', icon: 'log', label: t('p.log') },
  ];
  const topbar = <TopBar round={momentAt(game, play.seq).round} target={game.target} players={names.length} over={game.phase === 'over'} />;

  return (
    <main className={`game ${layout}${layout === 'desk' && side ? ' talking' : ''}`}>
      {/* The table keeps its place in the tree in every layout, so turning a phone does not build it anew. */}
      <div className="stage">
        <TableSlot names={names} game={game} picking={task?.type === 'target' && asking ? { from: task.from, chosen } : null} onPick={pick} onQueue={play.onQueue} speed={speed} tier={prefs.tier} inset={inset} />
        <Hud play={play} game={game} names={names} deadline={asking || dawn ? null : deadline} still={speed === 0} />
        {layout !== 'desk' && topbar}
        {(layout === 'desk' ? side : dock) !== 'chat' && <ChatPeek chat={chat} names={names} you={you} />}
      </div>
      {layout === 'desk' ? (
        <>
          <div className="left"><div className="panel">{topbar}</div><div className="panel scroll">{players}</div><div className="panel">{mine}</div></div>
          <div className="centre" ref={sheetBox}>{prompt}</div>
          <div className={`right${side ? ' open' : ''}`}>
            {side && <div className="panel side-body">{side === 'chat' ? talk : side === 'log' ? log : side === 'notes' ? notes : deck}</div>}
            <div className="panel"><Tabs tabs={sideTabs} active={side} onPick={(id) => setSide(side === id ? null : id)} /></div>
          </div>
        </>
      ) : (
        <div className="dock">
          <div className="dock-body" ref={dockBody}>
            {dock === 'table' && <>{prompt}{!asking && !dawn && <>{mine}{log}</>}</>}
            {dock === 'mine' && <>{mine}{notes}{deck}</>}
            {dock === 'players' && players}
            {dock === 'chat' && talk}
            {dock === 'log' && log}
          </div>
          <Tabs tabs={dockTabs} active={dock} onPick={setDock} />
        </div>
      )}
    </main>
  );
}
