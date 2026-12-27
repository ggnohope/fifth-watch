import { useEffect, useMemo, useState } from 'react';
import { t } from '../../shared/i18n';
import type { CardId, GameJ } from '../../shared/types';
import type { Seen } from '../rules/Deck';

/** Cards that went through your hands this round, kept on this device: the server forgets what you passed on. */
interface Saved { room: string; round: number; cards: CardId[] }
const KEY = 'fw.seen';

function load(room: string, round: number): CardId[] {
  try {
    const s = JSON.parse(sessionStorage.getItem(KEY) ?? 'null') as Saved | null;
    return s && s.room === room && s.round === round ? s.cards : [];
  } catch {
    return [];
  }
}

/** What you may know about each card this round: your own, the open ones, those you saw with others, and those you let go. */
export function useSeenCards(room: string, game: GameJ, names: string[]): Map<CardId, Seen> {
  const { round, task, me } = game;
  const [saved, setSaved] = useState<Saved>(() => ({ room, round, cards: load(room, round) }));
  const now = [...me.hand, ...(task?.type === 'keep' || task?.type === 'dig' ? task.cards : [])].join(' ');
  useEffect(() => {
    setSaved((old) => {
      const before = old.room === room && old.round === round ? old.cards : [];
      const cards = [...new Set([...before, ...(now ? now.split(' ') as CardId[] : [])])];
      if (cards.length === before.length && old.round === round) return old;
      const next = { room, round, cards };
      try {
        sessionStorage.setItem(KEY, JSON.stringify(next));
      } catch {
        /* private mode: lasts until the page closes */
      }
      return next;
    });
  }, [room, round, now]);

  return useMemo(() => {
    const seen = new Map<CardId, Seen>();
    if (saved.round === round && saved.room === room) for (const c of saved.cards) seen.set(c, { how: 'passed' });
    for (const k of game.known) if (k.card) seen.set(k.card, { how: 'held', who: k.seat === game.you ? t('you') : names[k.seat] });
    for (const p of game.players) for (const c of p.played) seen.set(c.card, { how: 'open' });
    for (const c of me.hand) seen.set(c, { how: 'mine' });
    return seen;
  }, [saved, game, names, room, round, me.hand]);
}
