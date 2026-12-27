import type { EventJ, GameJ } from '../../shared/types';

/** How long an event is on the table, in ms at normal speed (docs/contract.md, Events). */
export function beatOf(ev: EventJ): number {
  switch (ev.e) {
    case 'round': case 'discarded': return 1200;
    case 'dealt': return 2600;
    case 'passed': return 1800;
    case 'watch': return 2200;
    case 'turn': return 900;
    case 'peeked': return 1700;
    case 'swapped': return 2000;
    case 'opened': case 'stole': return 1600;
    case 'played': case 'dug': case 'looked': case 'traded': case 'answered': return 1500;
    case 'spared': return 1000;
    case 'killed': return 4500;
    case 'gained': return ev.why === 'martyr' ? 1200 : 0;
    case 'lost': return 700;
    case 'dawn': return 11000;
    case 'over': return 4000;
    case 'kept': return 0;
  }
}

export const lastSeq = (g: GameJ) => g.log[g.log.length - 1]?.seq ?? 0;

/** The number after the last watch: the night is over and all five are past. */
export const DAWN = 5;
export const watchOf = (g: GameJ) => (g.phase === 'dawn' || g.phase === 'over' ? DAWN : g.watch);

/** Round and watch at the moment of an event; the state itself is already further on while its news is being played. */
export function momentAt(g: GameJ, seq: number): { round: number; watch: number | null } {
  let round = g.round, watch: number | null = null;
  for (const e of g.log) {
    if (e.seq > seq) break;
    if (e.e === 'round') { round = e.round; watch = null; }
    else if (e.e === 'watch') watch = e.watch;
    else if (e.e === 'dawn') watch = DAWN;
  }
  return { round, watch };
}

/** The events of the present round. */
export function thisRound(g: GameJ): EventJ[] {
  let from = g.log.length - 1;
  while (from > 0 && g.log[from].e !== 'round') from--;
  return g.log.slice(Math.max(0, from));
}
