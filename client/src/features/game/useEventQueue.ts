import { useEffect, useRef, useState } from 'react';
import type { EventJ, GameJ, PlayerJ } from '../../shared/types';
import { beatOf, lastSeq } from './beats';
import { foldPlayers } from './fold';

/** The flat table has less to show than the 3D one, so its longest scenes are cut shorter. */
const MOST_MS = 3400;

/** A game that has only just been dealt is played from its first event; one we come back to is shown as it stands. */
const isFresh = (g: GameJ) => g.round === 1 && g.phase === 'draft' && !g.log.some((e) => e.e === 'kept');

/** Plays the news of the flat table one after the other: what happens now, and how the players look meanwhile. */
export function useEventQueue(game: GameJ, speed: number, onQueue: (busy: boolean, now: EventJ | null) => void): { now: EventJ | null; players: PlayerJ[] } {
  const [done, setDone] = useState(() => (isFresh(game) ? 0 : lastSeq(game)));
  /** The players at the last quiet moment, from which the events are counted. */
  const quiet = useRef({ seq: done, players: game.players });
  const now = (speed > 0 && game.log.find((e) => e.seq > done && beatOf(e) > 0)) || null;

  useEffect(() => {
    if (now) {
      onQueue(true, now);
      const id = setTimeout(() => setDone(now.seq), Math.min(MOST_MS, beatOf(now)) / speed);
      return () => clearTimeout(id);
    }
    onQueue(false, null);
    return undefined;
    // The same event may arrive again inside a newer state: only its number counts.
  }, [now?.seq, speed, onQueue]);

  useEffect(() => {
    if (now) return;
    quiet.current = { seq: lastSeq(game), players: game.players };
    setDone(lastSeq(game));
  }, [game, now]);

  const players = now ? foldPlayers(quiet.current.players, game.log.filter((e) => e.seq > quiet.current.seq && e.seq <= now.seq)) : game.players;
  return { now, players };
}
