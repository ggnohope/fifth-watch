import { useState } from 'react';
import { CardFace, HouseFace, PebbleFace } from '../../../shared/CardFace';
import { cardParts, Glyph } from '../../../shared/glyphs';
import { t } from '../../../shared/i18n';
import { sfx } from '../../../shared/sound';
import type { CardId } from '../../../shared/types';
import { cardFx, cardName, houseName, listOf } from '../../../shared/words';
import { knownHouses } from '../../../table3d/state';
import { HouseTag } from '../HouseTag';
import type { Marks } from '../marks';
import { Sheet, type Ctx, type Of } from './Sheet';

/** The questions about another player: whom, and what to do with what you saw. */

/** Which button words belong to the card somebody is picked for. */
function aimKey(card: CardId): string {
  const p = cardParts(card);
  if (!('role' in p)) return 'do.see.ok';
  if (p.role === 'masker') return ['do.swap.ok', '', 'do.see.ok', 'do.merchant.ok', 'do.steal.ok', 'do.kill.ok'][p.n - 1];
  return { lookout: 'do.see.ok', diviner: 'do.diviner.ok', sleeper: 'do.kill.ok', shade: 'do.shade.ok' }[p.role];
}

export function TargetSheet({ task, game, names, deadline, send, chosen, onPick, marks }: Ctx & { task: Of<'target'>; chosen: number[]; onPick: (seat: number) => void; marks: Marks }) {
  const who = (seat: number) => (seat === game.you ? t('you') : names[seat]);
  const known = knownHouses(game.log, Infinity, game.you);
  const key = aimKey(task.card), full = chosen.length === task.count;
  return (
    <Sheet
      title={t(task.count === 2 ? 'do.target2' : 'do.target')} note={t('do.target.hint')} deadline={deadline}
      buttons={<>
        <button type="button" className={`btn${key === 'do.kill.ok' && full ? ' danger' : ''}`} disabled={!full} onClick={() => send({ type: 'target', seats: chosen })}>
          {full ? t(key, { p: listOf(chosen.map(who)) }) : t(task.count === 2 ? 'do.target2' : 'do.target')}
        </button>
        {task.optional && <button type="button" className="btn ghost" onClick={() => send({ type: 'target', seats: [] })}>{t('do.target.none')}</button>}
      </>}
    >
      <div className="sheet-card"><CardFace id={task.card} quiet /><p><b>{cardName(task.card)}</b>{cardFx(task.card)}</p></div>
      <div className="names">
        {task.from.map((seat) => {
          const open = game.players[seat].house, secret = seat === game.you ? undefined : known.get(seat), mark = marks[seat];
          return (
            <button key={seat} type="button" className="name" aria-pressed={chosen.includes(seat)} onClick={() => onPick(seat)}>
              {seat === game.you ? t('You') : names[seat]}
              {open ? <HouseTag house={open} short /> : secret ? <HouseTag house={secret} secret short /> : mark && <span className={`mark ${mark}`}><Glyph id={mark} size={16} label={t(`house.${mark}`)} /></span>}
            </button>
          );
        })}
      </div>
    </Sheet>
  );
}

/** The Shade has seen a scroll: strike or not. */
export function KillSheet({ task, names, deadline, send }: Ctx & { task: Of<'kill'> }) {
  const p = names[task.seat], choose = (yes: boolean) => send({ type: 'choose', yes });
  return (
    <Sheet
      title={t('do.kill', { p })} deadline={deadline}
      buttons={<><button type="button" className="btn danger" onClick={() => choose(true)}>{t('do.kill.yes', { p })}</button><button type="button" className="btn" onClick={() => choose(false)}>{t('do.kill.no')}</button></>}
    >
      <div className="sheet-card big"><HouseFace house={task.house} quiet /><p><b>{t('p.note.house', { p, h: houseName(task.house) })}</b>{t('do.kill.d', { p })}</p></div>
    </Sheet>
  );
}

/** The Troublemaker has seen a scroll: show it to all or not. */
export function OpenSheet({ task, names, deadline, send }: Ctx & { task: Of<'open'> }) {
  const p = names[task.seat], choose = (yes: boolean) => send({ type: 'choose', yes });
  return (
    <Sheet
      title={t('do.open', { p })} deadline={deadline}
      buttons={<><button type="button" className="btn" onClick={() => choose(true)}>{t('do.open.yes')}</button><button type="button" className="btn" onClick={() => choose(false)}>{t('do.open.no')}</button></>}
    >
      <div className="sheet-card big"><HouseFace house={task.house} quiet /><p><b>{t('p.note.house', { p, h: houseName(task.house) })}</b>{t('do.open.d')}</p></div>
    </Sheet>
  );
}

export function LookSheet({ task, names, deadline, send }: Ctx & { task: Of<'look'> }) {
  return (
    <Sheet title={t('do.look', { p: names[task.seat] })} note={t('fx.merchant')} deadline={deadline} below>
      <div className="look">
        {task.options.map((o) => (
          <button key={o} type="button" className="pick-card" onClick={() => send({ type: 'choose', option: o })}>
            {o === 'house' ? <HouseFace house={null} quiet /> : <PebbleFace quiet />}
            <span><b>{t(`do.look.${o}`)}</b></span>
          </button>
        ))}
      </div>
    </Sheet>
  );
}

export function TradeSheet({ task, names, deadline, send }: Ctx & { task: Of<'trade'> }) {
  const [give, setGive] = useState<number | null>(null);
  const p = names[task.seat], mine = task.pebbles.find((x) => x.id === give);
  return (
    <Sheet
      title={t('do.trade', { p })} deadline={deadline}
      buttons={<>
        <button type="button" className="btn" disabled={!mine} onClick={() => send({ type: 'trade', give })}>{mine ? t('do.trade.ok', { n: mine.value }) : t('do.trade.pick')}</button>
        <button type="button" className="btn" onClick={() => send({ type: 'trade', give: null })}>{t('do.trade.no')}</button>
      </>}
    >
      <div className="sheet-card">
        {task.house ? <HouseFace house={task.house} quiet /> : <PebbleFace value={task.value} quiet />}
        <p>{task.house ? t('do.trade.house', { p, h: houseName(task.house) }) : t('do.trade.value', { p, n: task.value ?? '' })}</p>
      </div>
      <div className="pick-pebbles" role="group" aria-label={t('do.trade.pick')}>
        {task.pebbles.map((x) => <button key={x.id} type="button" aria-pressed={x.id === give} aria-label={t('pebble.value', { n: x.value })} onClick={() => { sfx('pebble'); setGive(x.id); }}><PebbleFace value={x.value} quiet /></button>)}
      </div>
    </Sheet>
  );
}
