import { useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { CardBack, CardFace, PebbleFace } from '../../shared/CardFace';
import { Glyph, type GlyphId } from '../../shared/glyphs';
import { t } from '../../shared/i18n';
import { ROLES, type EventJ, type House, type PlayerJ } from '../../shared/types';
import court from '../lobby/img/court.webp';
import { DAWN, momentAt, watchOf } from './beats';
import { Figure } from './Figure';
import { knownHouses } from '../../table3d/state';
import { HouseTag } from './HouseTag';
import type { TableProps } from './table';
import { useEventQueue } from './useEventQueue';
import './table2d.css';

interface Spot { x: number; y: number }

/** Who does something to whom in an event, drawn as a stroke from one figure to the other. */
function strokeOf(ev: EventJ | null): { from: number; to: number[]; red?: boolean; sign?: GlyphId } | null {
  switch (ev?.e) {
    case 'peeked': return { from: ev.seat, to: ev.targets, sign: 'lookout' };
    case 'swapped': return { from: ev.targets[0], to: [ev.targets[1]], sign: 'shapeshifter' };
    case 'looked': return { from: ev.seat, to: [ev.target], sign: 'lookout' };
    case 'traded': return ev.done ? { from: ev.seat, to: [ev.target], sign: 'merchant' } : null;
    case 'stole': return { from: ev.seat, to: [ev.target], sign: 'thief' };
    case 'killed': return { from: ev.by, to: [ev.seat], red: true, sign: 'shade' };
    default: return null;
  }
}

/**
 * The table drawn flat: a ring of paper figures in the snow, you at the near side. It stands in for the 3D
 * table where there is no WebGL2 and keeps to the same agreement (table.ts), so the page cannot tell them apart.
 */
export function Table2D({ names, game, picking, onPick, onQueue, speed, inset }: TableProps) {
  const box = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const { now, players } = useEventQueue(game, speed, onQueue);
  useLayoutEffect(() => {
    const el = box.current!, read = () => setSize({ w: el.clientWidth, h: el.clientHeight });
    read();
    const watch = new ResizeObserver(read);
    watch.observe(el);
    return () => watch.disconnect();
  }, []);

  const n = players.length, { top = 0, right = 0, bottom = 0, left = 0 } = inset ?? {};
  const w = Math.max(200, size.w - left - right), h = Math.max(160, size.h - top - bottom);
  // Figures shrink until the ring has room for all of them.
  const unit = Math.max(40, Math.min(112, h / 4.4, w / 4.4, (w + h) / (n * 1.25 + 3)));
  const cx = left + w / 2, cy = top + h / 2 + unit * 0.08;
  const rx = Math.min(w / 2 - Math.max(52, unit * 0.75), h * 1.05);
  // Seen a little from above; an upright phone has the height for a rounder ring.
  const ry = Math.min(h / 2 - unit * 0.86, rx * (w > h ? 0.62 : 1.15));
  // Going round to the right means passing to the left runs clockwise, as on the 3D table.
  const spot = (seat: number): Spot => { const a = (((seat - game.you + n) % n) / n) * Math.PI * 2; return { x: cx + Math.sin(a) * rx, y: cy + Math.cos(a) * ry }; };

  const watch = now ? momentAt(game, now.seq).watch : watchOf(game);
  const lit = watch != null && watch < DAWN ? ROLES[watch] : null;
  const turn = now ? (now.e === 'turn' ? now.seat : null) : game.acting?.seat ?? null;
  const next = now ? null : game.queue[0]?.seat ?? null;
  const stroke = strokeOf(now), known = knownHouses(game.log, now ? now.seq - 1 : Infinity, game.you);

  return (
    <div className={`table2d${unit < 60 ? ' tight' : ''}`} ref={box} style={{ '--unit': `${unit}px`, '--beat': `${1 / (speed || 4)}s` } as CSSProperties}>
      <img className="t2-yard" src={court} alt="" />
      {size.w > 0 && <>
        <svg className="t2-ground" width={size.w} height={size.h} aria-hidden="true">
          <defs>
            <radialGradient id="t2-snow"><stop offset="0" stopColor="#dfe4ec" /><stop offset=".7" stopColor="#aab2c0" /><stop offset="1" stopColor="#7c8494" /></radialGradient>
            <radialGradient id="t2-glow"><stop offset="0" stopColor="#dc3216" stopOpacity=".6" /><stop offset="1" stopColor="#dc3216" stopOpacity="0" /></radialGradient>
          </defs>
          <ellipse cx={cx} cy={cy} rx={rx + unit * 0.5} ry={ry + unit * 0.42} fill="#8a92a2" opacity=".35" />
          <ellipse cx={cx} cy={cy} rx={rx} ry={ry} fill="url(#t2-snow)" stroke="#15161a" strokeWidth={unit * 0.52} />
          <ellipse cx={cx} cy={cy} rx={rx - unit * 0.42} ry={Math.max(4, ry - unit * 0.42)} fill="none" stroke="#5b6372" strokeWidth="1.5" strokeDasharray="60 9 120 5" opacity=".6" />
          {lit && <ellipse cx={cx} cy={cy} rx={unit * 1.5} ry={unit * 1.15} fill="url(#t2-glow)" />}
        </svg>
        <div className="t2-centre" style={{ left: cx, top: cy }}>
          {lit && <span className="t2-lamp" key={lit}><Glyph id={lit} size={unit * 0.62} /></span>}
          {game.discards > 0 && <span className="t2-discards"><CardBack quiet /></span>}
        </div>
        {stroke && <Stroke {...stroke} spot={spot} unit={unit} size={size} seq={now!.seq} />}
        {players.map((p) => (
          <Seat
            key={p.seat} p={p} at={spot(p.seat)} name={names[p.seat]} you={p.seat === game.you} secret={p.seat === game.you ? undefined : known.get(p.seat)}
            turn={turn === p.seat} next={next === p.seat} thinking={!now && game.phase === 'draft' && game.waiting.includes(p.seat)}
            pickable={!!picking?.from.includes(p.seat)} chosen={!!picking?.chosen.includes(p.seat)} faded={!!picking && !picking.from.includes(p.seat)}
            onPick={() => onPick(p.seat)}
          />
        ))}
      </>}
    </div>
  );
}

function Stroke({ from, to, red, sign, spot, unit, size, seq }: { from: number; to: number[]; red?: boolean; sign?: GlyphId; spot: (s: number) => Spot; unit: number; size: { w: number; h: number }; seq: number }) {
  const a = spot(from);
  return (
    <div className={`t2-stroke${red ? ' red' : ''}`} key={seq}>
      <svg width={size.w} height={size.h} aria-hidden="true">
        {to.filter((s) => s !== from).map((s) => { const b = spot(s); return <path key={s} pathLength="1" d={`M${a.x} ${a.y}Q${(a.x + b.x) / 2} ${Math.min(a.y, b.y) - unit * 0.5} ${b.x} ${b.y}`} />; })}
      </svg>
      {sign && to.map((s) => { const b = spot(s); return <span key={s} style={{ left: b.x, top: b.y - unit * 0.5 }}><Glyph id={sign} size={unit * 0.42} /></span>; })}
    </div>
  );
}

function Seat({ p, at, name, you, secret, turn, next, thinking, pickable, chosen, faded, onPick }: {
  p: PlayerJ; at: Spot; name: string; you: boolean; secret?: House; turn: boolean; next: boolean; thinking: boolean; pickable: boolean; chosen: boolean; faded: boolean; onPick: () => void;
}) {
  const cls = ['t2-seat', p.alive ? 'alive' : 'dead', turn && 'turn', next && 'next', pickable && 'pickable', chosen && 'chosen', faded && 'faded'].filter(Boolean).join(' ');
  const inside = (
    <>
      <span className="t2-ring" />
      <Figure seat={p.seat} fallen={!p.alive} />
      {p.played.length > 0 && <span className="t2-cards">{p.played.map((c) => <span key={c.card} className={c.acted ? 'acted' : undefined}><CardFace id={c.card} /></span>)}</span>}
      <span className="t2-tag">
        <b>{you ? t('You') : name}</b>
        {p.open && p.house ? <HouseTag house={p.house} short /> : secret && <HouseTag house={secret} secret short />}
        {p.pebbles > 0 && <em aria-label={t('p.pebbles', { n: p.pebbles })}><PebbleFace quiet />{p.pebbles}</em>}
        {thinking && <i className="t2-dots" title={t('p.waiting')}><i /><i /><i /></i>}
      </span>
    </>
  );
  const style = { left: at.x, top: at.y, '--row': Math.max(1, Math.round(at.y)) } as CSSProperties;
  return pickable
    ? <button type="button" className={cls} style={style} aria-pressed={chosen} aria-label={name} onClick={onPick}>{inside}</button>
    : <div className={cls} style={style}>{inside}</div>;
}
