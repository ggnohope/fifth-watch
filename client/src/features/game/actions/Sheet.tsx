import { createContext, useContext, useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { CardFace } from '../../../shared/CardFace';
import { t } from '../../../shared/i18n';
import { Icon } from '../../../shared/Icon';
import { sfx } from '../../../shared/sound';
import type { CardId, GameJ, TaskJ } from '../../../shared/types';
import { cardFx, cardName } from '../../../shared/words';
import { Countdown, type Deadline } from '../Countdown';
import { useSwipe } from '../useSwipe';

export type Send = (a: Record<string, unknown>) => void;
export type Of<T extends TaskJ['type']> = Extract<TaskJ, { type: T }>;
/** What every sheet gets besides its own task. */
export interface Ctx { game: GameJ; names: string[]; deadline: Deadline | null; send: Send }

/** On a phone the sheet lies over the table and folds down to its title. null: it does not fold (wide screens). */
export const Fold = createContext<{ folded: boolean; set: (folded: boolean) => void } | null>(null);

/**
 * The sheet itself: a question, what it means, something to choose from, and the buttons. On wide screens it is
 * kept low, to leave the table to the eye: the buttons stand beside the choices, or `below` them if those need the width.
 */
export function Sheet({ title, note, deadline, buttons, below, children }: { title: string; note?: ReactNode; deadline: Deadline | null; buttons?: ReactNode; below?: boolean; children?: ReactNode }) {
  const id = useId(), ref = useRef<HTMLElement>(null);
  const fold = useContext(Fold), swipe = useSwipe((way) => fold?.set(way === 'down')), [full, setFull] = useState(false);
  useEffect(() => {
    // Bring keyboard and screen reader here, but never out of a message somebody is writing.
    const a = document.activeElement;
    if (!a || a === document.body || !a.isConnected) ref.current?.focus({ preventScroll: true });
  }, []);
  return (
    <section className={`panel sheet${below ? ' below' : children ? '' : ' bare'}${fold?.folded ? ' folded' : ''}`} aria-labelledby={id} ref={ref} tabIndex={-1}>
      {fold ? (
        <header {...swipe} onClick={fold.folded ? () => fold.set(false) : undefined}>
          <h2 id={id}>{title}</h2>
          <Countdown deadline={deadline} />
          <button type="button" className="btn-icon" aria-expanded={!fold.folded} aria-label={t(fold.folded ? 'p.unfold' : 'p.fold')} onClick={() => fold.set(!fold.folded)}><Icon id="down" /></button>
          {/* One line is enough for who knows it; a tap shows the rest. */}
          {note && <p className={`sheet-note${full ? ' full' : ''}`} onClick={() => setFull(!full)}>{note}</p>}
        </header>
      ) : <header><h2 id={id}>{title}</h2>{note && <p className="sheet-note">{note}</p>}<Countdown deadline={deadline} /></header>}
      {children && <div className="sheet-body">{children}</div>}
      {buttons && <div className="buttons sheet-buttons">{buttons}</div>}
    </section>
  );
}

/** Cards to press, each with its name and what it does. A phone held sideways has no room for that: there only the pressed one tells. */
export function Cards({ ids, picked, onPick }: { ids: CardId[]; picked: CardId[]; onPick: (id: CardId) => void }) {
  return (
    <>
      <div className="pick-cards" data-n={ids.length}>
        {ids.map((id) => (
          <button key={id} type="button" className="pick-card" aria-pressed={picked.includes(id)} onClick={() => { sfx('clack'); onPick(id); }}>
            <CardFace id={id} quiet />
            <span><b>{cardName(id)}</b><small>{cardFx(id)}</small></span>
          </button>
        ))}
      </div>
      {ids.length > 1 && <p className="picked-fx" aria-hidden="true">{picked.map(cardFx).join(' ')}</p>}
    </>
  );
}
