import { useCallback, useEffect, useMemo, useState } from 'react';
import type { EventJ, GameJ, PlayerJ } from '../../shared/types';
import { beatOf, lastSeq } from './beats';
import { foldPlayers } from './fold';

/** The table gets this long to start on fresh news; if it does not, there is nothing it wants to play. */
const START_MS = 150;

export interface Playback {
  /** News is still being played on the table: no prompts now, and no spoilers in the panels. */
  busy: boolean;
  now: EventJ | null;
  /** The last state whose events have all been shown. */
  shown: GameJ;
  /** The number of the last event the player has seen. */
  seq: number;
  /** The players as the table shows them at this moment. */
  players: PlayerJ[];
  onQueue(busy: boolean, now: EventJ | null): void;
}

/** Keeps the panels in step with the table, which plays the news one event after the other. */
export function usePlayback(game: GameJ): Playback {
  // Busy until the table has loaded and says otherwise.
  const [queue, setQueue] = useState<{ busy: boolean; now: EventJ | null }>({ busy: true, now: null });
  const [shown, setShown] = useState(game);
  // Events without a scene of their own (somebody kept a card) must not make prompts flicker.
  const behind = game.log.some((e) => e.seq > lastSeq(shown) && beatOf(e) > 0);

  useEffect(() => {
    if (queue.busy) return;
    if (!behind) { setShown(game); return; }
    const id = setTimeout(() => setShown(game), START_MS);
    return () => clearTimeout(id);
  }, [game, behind, queue.busy]);

  const onQueue = useCallback((busy: boolean, now: EventJ | null) => {
    if (now && beatOf(now) === 0) return;
    setQueue((q) => (q.busy === busy && q.now?.seq === now?.seq ? q : { busy, now: busy ? now : null }));
  }, []);

  const busy = queue.busy || behind;
  const seq = !busy ? lastSeq(game) : queue.now?.seq ?? lastSeq(shown);
  const players = useMemo(
    // The event being played shows its outcome only when it is over.
    () => (busy ? foldPlayers(shown.players, game.log.filter((e) => e.seq > lastSeq(shown) && e.seq < seq)) : game.players),
    [busy, shown, game, seq],
  );
  return { busy, now: queue.now, shown: busy ? shown : game, seq, players, onQueue };
}
