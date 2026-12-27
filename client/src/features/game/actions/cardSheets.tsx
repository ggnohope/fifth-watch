import { useState } from 'react';
import { cardParts } from '../../../shared/glyphs';
import { t } from '../../../shared/i18n';
import { ROLES, type CardId } from '../../../shared/types';
import { cardName } from '../../../shared/words';
import { Cards, Sheet, type Ctx, type Of } from './Sheet';

/** The questions that are answered with a card: draft, play, dig, answer a killer. */

export function KeepSheet({ task, deadline, send }: Ctx & { task: Of<'keep'> }) {
  const [card, setCard] = useState<CardId | null>(null);
  return (
    <Sheet
      title={t(`do.keep${task.step}`)} note={t(`do.keep${task.step}.d`)} deadline={deadline} below={task.cards.length > 2}
      buttons={<button type="button" className="btn" disabled={!card} onClick={() => send({ type: 'keep', card })}>{card ? t('do.keep.ok', { c: cardName(card) }) : t('do.keep.pick')}</button>}
    >
      <Cards ids={task.cards} picked={card ? [card] : []} onPick={setCard} />
    </Sheet>
  );
}

/** Playing and staying silent weigh the same here, and with nothing to play the sheet looks as calm as ever. */
export function PlaySheet({ task, game, deadline, send }: Ctx & { task: Of<'play'> }) {
  const only = task.cards.length === 1 ? task.cards : [];
  const [cards, setCards] = useState<CardId[]>(only);
  const role = ROLES[game.watch ?? 0], none = task.cards.length === 0;
  const toggle = (id: CardId) => setCards((c) => (c.includes(id) ? c.filter((x) => x !== id) : [...c, id]));
  const playText = cards.length === 2 ? t('do.play.ok2') : cards.length > 2 ? t('do.play.okn', { n: cards.length }) : t('do.play.ok', { c: cards[0] ? cardName(cards[0]) : t(`role.${role}`) });
  return (
    <Sheet
      title={none ? t('do.play.none', { r: t(`role.${role}`) }) : t('do.play', { r: t(`role.${role}`) })} note={t(none ? 'do.play.none.d' : 'do.play.d')} deadline={deadline}
      buttons={<>
        {!none && <button type="button" className="btn" disabled={!cards.length} onClick={() => send({ type: 'play', cards })}>{playText}</button>}
        <button type="button" className="btn" onClick={() => send({ type: 'play', cards: [] })}>{t('do.silent')}</button>
      </>}
    >
      {!none && <Cards ids={task.cards} picked={cards} onPick={toggle} />}
    </Sheet>
  );
}

export function DigSheet({ task, game, deadline, send }: Ctx & { task: Of<'dig'> }) {
  const [card, setCard] = useState<CardId | null>(null);
  const p = card && cardParts(card);
  /** Kept, a card is worth something only if its watch is still to come. */
  const past = !!p && 'role' in p && ROLES.indexOf(p.role) <= (game.watch ?? 0);
  return (
    <Sheet
      title={t('do.dig')} note={past ? t('do.dig.past') : t('do.dig.d')} deadline={deadline}
      buttons={!card ? <button type="button" className="btn" disabled>{t('do.keep.pick')}</button> : <>
        {task.now.includes(card) && <button type="button" className="btn" onClick={() => send({ type: 'dig', card, now: true })}>{t('do.dig.now')}</button>}
        <button type="button" className={past ? 'btn ghost' : 'btn'} onClick={() => send({ type: 'dig', card, now: false })}>{t('do.dig.keep')}</button>
      </>}
    >
      <Cards ids={task.cards} picked={card ? [card] : []} onPick={setCard} />
    </Sheet>
  );
}

/** Somebody is about to kill you and you hold an answer. */
export function AnswerSheet({ task, names, deadline, send }: Ctx & { task: Of<'answer'> }) {
  const [card, setCard] = useState<CardId | null>(task.cards.length === 1 ? task.cards[0] : null);
  return (
    <Sheet
      title={t('do.answer', { p: names[task.by] })} note={t('do.answer.d')} deadline={deadline}
      buttons={<>
        <button type="button" className="btn" disabled={!card} onClick={() => send({ type: 'answer', card })}>{card ? t('do.answer.ok', { c: cardName(card) }) : t('do.keep.pick')}</button>
        <button type="button" className="btn danger" onClick={() => send({ type: 'answer', card: null })}>{t('do.answer.no')}</button>
      </>}
    >
      <Cards ids={task.cards} picked={card ? [card] : []} onPick={setCard} />
    </Sheet>
  );
}
