import { useEffect, type ReactNode, type RefObject } from 'react';
import { t } from '../../shared/i18n';
import { Icon } from '../../shared/Icon';
import type { GameJ } from '../../shared/types';
import { Hand } from './Hand';
import { Tabs, type Tab } from './Tabs';
import { useSwipe } from './useSwipe';
import './handheld.css';

export type DrawerId = 'mine' | 'players' | 'chat' | 'log';

interface Props {
  /** What the game asks right now, or a word that it does not. */
  prompt: ReactNode;
  /** The room the question takes from the table. */
  askBox: RefObject<HTMLDivElement>;
  game: GameJ; dealing: boolean;
  drawer: DrawerId | null; setDrawer: (d: DrawerId | null) => void;
  drawers: Record<DrawerId, ReactNode>;
  unread: number;
  /** A question waits behind the open drawer. */
  waiting: boolean;
  /** The last thing said, for a moment. */
  peek: ReactNode;
}

/**
 * Phones: the table has the whole screen. At its edge stands one narrow bar with your cards and the ways to everything
 * there is to read; a question lies over the table only as high as it must, and can be folded down to its title.
 */
export function Handheld({ prompt, askBox, game, dealing, drawer, setDrawer, drawers, unread, waiting, peek }: Props) {
  const close = () => setDrawer(null), swipe = useSwipe((way) => way === 'down' && close());
  useEffect(() => {
    if (!drawer) return;
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape' && !document.querySelector('dialog[open]')) setDrawer(null); };
    addEventListener('keydown', key);
    return () => removeEventListener('keydown', key);
  }, [drawer, setDrawer]);
  const tabs: Tab<DrawerId>[] = [
    { id: 'players', icon: 'people', label: t('p.players') },
    { id: 'chat', icon: 'chat', label: t('p.chat'), badge: unread },
    // Not the lines of the wide screens: beside the menu they would look like a second one.
    { id: 'log', icon: 'scroll', label: t('p.log') },
  ];
  const toggle = (id: DrawerId) => setDrawer(drawer === id ? null : id);
  const title = drawer && (drawer === 'mine' ? t('p.mine') : tabs.find((x) => x.id === drawer)!.label);
  return (
    <>
      {/* It keeps its place while a drawer lies over it: what was picked stays picked, and the table stands still. */}
      <div className={`ask${drawer ? ' behind' : ''}`} ref={askBox}>{prompt}{!drawer && peek}</div>
      {drawer && <button type="button" className="drawer-shade" aria-label={t('ui.close')} onClick={close} />}
      {drawer && (
        <section key={drawer} className={`drawer of-${drawer}`} aria-label={title!}>
          <header {...swipe}>
            <h2>{title}</h2>
            {waiting && <button type="button" className="drawer-back" onClick={close}>{t('p.yourturn')}</button>}
            <button type="button" className="btn-icon" aria-label={t('ui.close')} onClick={close}><Icon id="close" /></button>
          </header>
          <div className="drawer-body">{drawers[drawer]}</div>
        </section>
      )}
      <div className="bar">
        <Hand game={game} dealing={dealing} open={drawer === 'mine'} onOpen={() => toggle('mine')} />
        <Tabs tabs={tabs} active={drawer} onPick={toggle} />
      </div>
    </>
  );
}
