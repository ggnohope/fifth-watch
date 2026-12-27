import type { PlayerJ } from '../../shared/types';

/** The most one pebble can be worth. */
const MOST = 4;

/** Whether this page knows everybody's points: the host opened them, or the game is over. Otherwise the pebbles are counted. */
export const pointsOpen = (players: PlayerJ[]) => players.every((p) => p.total != null);
/** One more pebble could be enough to win. */
export const isClose = (p: PlayerJ, target: number) => (p.total ?? 0) + MOST >= target;
