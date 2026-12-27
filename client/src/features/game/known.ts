import type { GameJ, KnownJ } from '../../shared/types';
import { thisRound } from './beats';

const MASKERS_WATCH = 2;

/**
 * To whom a scroll you had seen was swapped afterwards, or null if it still lies where you saw it. There is only one
 * Shapeshifter and it acts before every other look in the third watch, so what you know from that watch on stays true.
 */
export function movedTo(k: KnownJ, game: GameJ): number | null {
  if (!k.house || k.watch >= MASKERS_WATCH) return null;
  const swap = thisRound(game).find((e) => e.e === 'swapped' && e.targets.includes(k.seat));
  return swap?.e === 'swapped' ? swap.targets.find((s) => s !== k.seat) ?? null : null;
}
