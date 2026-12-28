import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { t } from '../../shared/i18n';
import { act, useStore } from '../../shared/net';
import { speedOf, usePrefs } from '../../shared/prefs';
import { sfx } from '../../shared/sound';
import type { GameJ, StateMsg } from '../../shared/types';
import { useLayout } from '../../shared/useLayout';
import { Deck } from '../rules/Deck';
import { ActionSheet } from './actions/ActionSheet';
import { Fold, type Send } from './actions/Sheet';
import { momentAt } from './beats';
import { Chat, ChatPeek, useUnread } from './Chat';
import type { Deadline } from './Countdown';
import { Dawn } from './Dawn';
import { Handheld, type DrawerId } from './Handheld';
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
import { useNotch } from './useNotch';
import { usePlayback } from './usePlayback';
import { useSeenCards } from './useSeenCards';
import { useSize } from './useSize';
import { useSounds } from './useSounds';
import './game.css';

type SideTab = 'chat' | 'log' | 'notes' | 'deck';

/** An answer that got lost on the way may be given again after this. */
const RETRY_MS = 3000;
/** From this width on, the talk at the right edge starts open and still leaves room for a low sheet. */
const ROOMY = '(min-width: 1400px)';

/** The game: the table fills the picture, everything to read or press floats at its edges. */
export default function GameScreen({ state, at }: { state: StateMsg & { game: GameJ }; at: number }) {
  const { game, room, chat } = state, you = game.you;
  const layout = useLayout(), camera = useNotch(), prefs = usePrefs(), speed = speedOf(prefs.speed), { error } = useStore();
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
  /** The answer is on its way: for this moment the state still holds the old question. */
  const answered = !!task && !asking;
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

  const dealing = play.shown.round !== game.round, mine = <Mine game={play.shown} dealing={dealing} />;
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
  // ---- phones: one drawer over the table for all there is to read, and a question that can be folded away
  const [drawer, setDrawer] = useState<DrawerId | null>(null);
  const promptKind = dawn ? `dawn${game.round}` : taskKey;
  const [folded, setFolded] = useState('');
  const fold = useMemo(() => (layout === 'desk' ? null : { folded: !!promptKind && folded === promptKind, set: (on: boolean) => setFolded(on ? promptKind : '') }), [layout, folded, promptKind]);
  useEffect(() => {
    // A new question comes to the front, unless a message is being written: then only a button tells.
    if (promptKind && !(document.activeElement instanceof HTMLInputElement)) setDrawer(null);
  }, [promptKind]);
  const unread = useUnread(chat, you, (layout === 'desk' ? side : drawer) === 'chat');

  /** A sheet is up, not just a word that we wait. */
  const asked = asking || dawn;
  const askBox = useRef<HTMLDivElement>(null), ask = useSize(askBox, layout);
  /** As wide and as high as what the phone itself takes at the left and at the top. */
  const notchBox = useRef<HTMLElement>(null), notch = useSize(notchBox, layout);
  const inset = useMemo<Inset>(() => {
    if (layout === 'desk') return { top: 116, left: 296, right: side ? 340 : 76, bottom: ask.height ? ask.height + 28 : 24 };
    // The line that tells the news needs its place; a question says it all itself, unless nothing moves and the night is told in words.
    const line = !asked || (speed === 0 && game.phase === 'night') ? 36 : 0;
    if (layout === 'tall') return { top: notch.height + 54 + line, left: 0, right: 0, bottom: asked ? ask.height : 0 };
    // Without a question the ring stands in the middle of the screen; nothing at the sides reaches it there.
    const open = asked && !fold?.folded;
    return { top: notch.height + 42 + line, left: open ? notch.width : 0, right: open ? ask.width : 0, bottom: 4 };
  }, [layout, side, ask, asked, fold, speed, game.phase, notch]);

  const sideTabs: Tab<SideTab>[] = [
    { id: 'chat', icon: 'chat', label: t('p.chat'), badge: unread },
    { id: 'log', icon: 'log', label: t('p.log') },
    { id: 'notes', icon: 'eye', label: t('p.notes'), badge: side !== 'notes' && play.shown.known.length },
    { id: 'deck', icon: 'cards', label: t('deck.title') },
  ];
  const topbar = <TopBar round={momentAt(game, play.seq).round} target={game.target} players={names.length} over={game.phase === 'over'} compact={layout !== 'desk'} />;
  const peek = <ChatPeek chat={chat} names={names} you={you} />;

  return (
    <main className={`game ${layout}${layout === 'desk' ? (side ? ' talking' : '') : ` handheld${asked ? ' asked' : ''}${answered ? ' answered' : ''}${layout === 'wide' && camera ? ` camera-${camera}` : ''}`}`}>
      {/* The table keeps its place in the tree in every layout, so turning a phone does not build it anew. */}
      <div className="stage">
        <TableSlot names={names} game={game} picking={task?.type === 'target' && asking ? { from: task.from, chosen } : null} onPick={pick} onQueue={play.onQueue} speed={speed} tier={prefs.tier} inset={inset} handheld={layout !== 'desk'} />
        <Hud play={play} game={game} names={names} deadline={asked ? null : deadline} still={speed === 0} />
        {layout !== 'desk' && topbar}
        {layout === 'desk' && side !== 'chat' && peek}
      </div>
      {layout === 'desk' ? (
        <>
          <div className="left"><div className="panel">{topbar}</div><div className="panel scroll">{players}</div><div className="panel">{mine}</div></div>
          <div className="centre" ref={askBox}>{prompt}</div>
          <div className={`right${side ? ' open' : ''}`}>
            {side && <div className="panel side-body">{side === 'chat' ? talk : side === 'log' ? log : side === 'notes' ? notes : deck}</div>}
            <div className="panel"><Tabs tabs={sideTabs} active={side} onPick={(id) => setSide(side === id ? null : id)} /></div>
          </div>
        </>
      ) : (
        <Fold.Provider value={fold}>
          <i className="notch" ref={notchBox} />
          <Handheld
            prompt={prompt} askBox={askBox} game={play.shown} dealing={dealing} drawer={drawer} setDrawer={setDrawer} unread={unread} waiting={asked} peek={peek}
            drawers={{ mine: <>{mine}{notes}{deck}</>, players, chat: talk, log }}
          />
        </Fold.Provider>
      )}
    </main>
  );
}
