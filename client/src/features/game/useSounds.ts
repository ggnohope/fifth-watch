import { useEffect, useRef } from 'react';
import { sfx } from '../../shared/sound';
import type { EventJ, GameJ } from '../../shared/types';
import type { Playback } from './usePlayback';

/**
 * When the blade lands, in seconds after the scene of a kill begins: the times are those of table3d/events/kill.ts,
 * which tells a kill among others more shortly at a big table.
 */
function strike(ev: Extract<EventJ, { e: 'killed' }>, game: GameJ): number {
  const short = game.players.length >= 8 && ev.seat !== game.you && ev.by !== game.you;
  if (ev.how === 'mirror') return short ? 1.24 : 2.42;
  return short ? 0.95 : 2;
}

function sound(ev: EventJ, game: GameJ, speed: number) {
  switch (ev.e) {
    case 'watch': case 'dawn': return sfx('bell');
    case 'dealt': return [0, 0.35, 0.7].forEach((s) => sfx('brush', s / speed));
    case 'passed': case 'discarded': case 'swapped': case 'dug': return sfx('brush');
    case 'played': return ev.plays.length ? ev.plays.forEach((_, k) => sfx('clack', k * 0.07)) : sfx('brush');
    case 'peeked': case 'opened': return sfx('brush', 0.2);
    case 'answered': return sfx('clack');
    case 'looked': case 'stole': case 'traded': case 'gained': return sfx('pebble', 0.4 / speed);
    case 'killed': sfx('brush', (strike(ev, game) - 0.25) / speed); return sfx('drum', strike(ev, game) / speed);
    case 'over': return [0, 0.5, 1].forEach((s) => sfx('drum', s));
  }
}

/** Each event is heard when the table begins to show it; without animation only the weightiest of a batch. */
export function useSounds({ now, seq }: Playback, game: GameJ, speed: number) {
  const heard = useRef(seq);
  useEffect(() => {
    const fresh = game.log.filter((e) => e.seq > heard.current && e.seq <= seq);
    heard.current = seq;
    const ev = now ?? fresh.find((e) => e.e === 'killed') ?? fresh.reverse().find((e) => e.e !== 'kept');
    if (fresh.length && ev) sound(ev, game, speed || 4);
  }, [seq]);
}
