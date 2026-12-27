import { t } from '../../shared/i18n';
import type { GameJ, PlayerJ } from '../../shared/types';

/** What one pebble can be worth. */
const LEAST = 2, MOST = 4;

/** What you can tell about somebody's points: the sum itself, or between which two numbers it lies. */
export interface Points { lo: number; hi: number }

export function pointsOf(p: PlayerJ, game: Pick<GameJ, 'you' | 'me'>): Points {
  const sum = p.seat === game.you ? game.me.total : p.total;
  return sum == null ? { lo: p.pebbles * LEAST, hi: p.pebbles * MOST } : { lo: sum, hi: sum };
}
export const pointsText = ({ lo, hi }: Points) => (lo === hi ? t('p.points', { n: lo }) : t('p.points.range', { a: lo, b: hi }));
/** One more pebble could be enough to win. */
export const isClose = ({ lo }: Points, target: number) => lo + MOST >= target;
